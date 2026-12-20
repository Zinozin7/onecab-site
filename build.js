#!/usr/bin/env node
/*
 * Générateur du site OneCab, sans aucune dépendance.
 *   node build.js   ->  produit le site complet dans dist/
 *
 * Toutes les coordonnées (domaine, téléphone, e-mail, société...) viennent de
 * site.config.json : on les change là, une seule fois, puis on relance le build.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'dist');

const config = readJson(path.join(ROOT, 'site.config.json'));
const zones = readJson(path.join(SRC, 'data', 'zones.json'));
const faq = readJson(path.join(SRC, 'data', 'faq.json'));
const siteUrl = config.siteUrl.replace(/\/+$/, '');
// Sous-dossier éventuel : "/onecab-site" sur zinozin7.github.io/onecab-site, "" avec un vrai domaine.
const basePath = new URL(siteUrl).pathname.replace(/\/+$/, '');

// Préfixe les liens internes (href="/...", src="/...") par le sous-dossier.
function withBase(html) {
  return basePath ? html.replace(/\b(href|src)="\/(?!\/)/g, `$1="${basePath}/`) : html;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function lookup(ctx, key) {
  return key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), ctx);
}

// {{> partial}} insère src/partials/partial.html ; {{cle.sous_cle}} insère une valeur.
// Une clé inconnue arrête le build, pour ne jamais publier une page avec un trou.
function render(tpl, ctx, where, depth = 0) {
  if (depth > 10) throw new Error('Partials trop imbriqués dans ' + where);
  tpl = tpl.replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, name) =>
    render(fs.readFileSync(path.join(SRC, 'partials', name + '.html'), 'utf8'), ctx, where, depth + 1)
  );
  return tpl.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, key) => {
    const v = lookup(ctx, key);
    if (v === undefined) throw new Error('Variable inconnue {{' + key + '}} dans ' + where);
    return String(v);
  });
}

// En-tête de page : <!--page { ...json... } -->
function splitFrontMatter(raw, file) {
  const m = raw.match(/^<!--page\s*([\s\S]*?)-->\s*/);
  if (!m) throw new Error('En-tête <!--page {...} --> manquant dans ' + file);
  return { meta: JSON.parse(m[1]), body: raw.slice(m[0].length) };
}

/* ---------- blocs HTML générés à partir des données ---------- */

const zonesCards = zones
  .map(
    (z) => `<a class="zone-card" href="/${z.slug}/">
        <span class="zone-card__name">${esc(z.name)}</span>
        <span class="zone-card__sub">${esc(z.cardText)}</span>
      </a>`
  )
  .join('\n      ');

const faqHtml = faq
  .map(
    (q) => `<details class="faq__item">
        <summary>${esc(q.q)}</summary>
        <p>${esc(q.a)}</p>
      </details>`
  )
  .join('\n      ');

const faqSchema = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faq.map((q) => ({
    '@type': 'Question',
    name: q.q,
    acceptedAnswer: { '@type': 'Answer', text: q.a },
  })),
});

const businessSchema = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'LocalBusiness',
  '@id': siteUrl + '/#entreprise',
  name: config.brand,
  legalName: config.company.legalName,
  description:
    'Chauffeur privé VTC basé à ' + config.baseCity + ' : trajets en Seine-et-Marne, à Paris et dans toute l\'Île-de-France, 24h/24 et 7j/7.',
  url: siteUrl + '/',
  telephone: config.phoneE164,
  email: config.email,
  image: siteUrl + '/assets/og-image.png',
  // Entreprise sans accueil du public, comme la fiche Google OneCab : ville seulement, pas de rue.
  address: {
    '@type': 'PostalAddress',
    addressLocality: config.company.city,
    addressRegion: 'Île-de-France',
    addressCountry: 'FR',
  },
  areaServed: [{ '@type': 'Country', name: 'France' }, { '@type': 'AdministrativeArea', name: 'Île-de-France' }].concat(
    zones.map((z) => ({ '@type': 'City', name: z.name }))
  ),
  openingHoursSpecification: {
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    opens: '00:00',
    closes: '23:59',
  },
});

const listHtml = (items) => items.map((i) => `<li>${esc(i)}</li>`).join('\n          ');

/* ---------- construction des pages ---------- */

function pageContext(meta) {
  const p = meta.path;
  return Object.assign({}, config, {
    year: new Date().getFullYear(),
    siteUrl,
    whatsappUrl: 'https://wa.me/' + config.whatsappNumber,
    trackingJson: esc(JSON.stringify(config.tracking)),
    zonesCards,
    faqHtml,
    businessSchema,
    page: Object.assign({ robots: 'index, follow', extraHead: '' }, meta, {
      canonical: siteUrl + p,
      titleEsc: esc(meta.title),
      descriptionEsc: esc(meta.description),
      navActive: meta.nav || '',
    }),
    faqSchemaTag: meta.faqSchema ? `<script type="application/ld+json">${faqSchema}</script>` : '',
  });
}

function outFile(p) {
  if (p === '/') return path.join(OUT, 'index.html');
  if (p.endsWith('.html')) return path.join(OUT, p);
  return path.join(OUT, p, 'index.html');
}

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

// Met en avant le lien du menu de la page courante.
function markNav(html, active) {
  if (!active) return html;
  return html.replace(`data-nav="${active}"`, `data-nav="${active}" aria-current="page"`);
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, entry.name);
    const b = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(a, b);
    else fs.copyFileSync(a, b);
  }
}

fs.rmSync(OUT, { recursive: true, force: true });
copyDir(path.join(SRC, 'assets'), path.join(OUT, 'assets'));
// src/static (fichiers copiés tels quels à la racine) est facultatif : Git n'enregistre pas les dossiers vides.
if (fs.existsSync(path.join(SRC, 'static'))) copyDir(path.join(SRC, 'static'), OUT);

const built = [];

// Pages classiques : src/pages/*.html
for (const name of fs.readdirSync(path.join(SRC, 'pages')).sort()) {
  if (!name.endsWith('.html')) continue;
  const file = path.join(SRC, 'pages', name);
  const { meta, body } = splitFrontMatter(fs.readFileSync(file, 'utf8'), file);
  const ctx = pageContext(meta);
  ctx.content = render(body, ctx, file);
  const html = withBase(markNav(render('{{> layout}}', ctx, file), meta.nav));
  write(outFile(meta.path), html);
  built.push(meta);
}

// Pages zones : un gabarit, une page par ville de src/data/zones.json
const zoneTpl = fs.readFileSync(path.join(SRC, 'templates', 'zone.html'), 'utf8');
for (const z of zones) {
  const meta = { path: '/' + z.slug + '/', title: z.title, description: z.description, nav: 'zones' };
  const ctx = pageContext(meta);
  ctx.zone = Object.assign({}, z, {
    communesHtml: listHtml(z.communes),
    placesHtml: listHtml(z.places),
    otherZones: zones
      .filter((o) => o.slug !== z.slug)
      .map((o) => `<a href="/${o.slug}/">${esc(o.name)}</a>`)
      .join(' · '),
  });
  const where = 'zone ' + z.slug;
  ctx.content = render(zoneTpl, ctx, where);
  write(outFile(meta.path), withBase(markNav(render('{{> layout}}', ctx, where), 'zones')));
  built.push(meta);
}

// sitemap.xml et robots.txt, construits avec le domaine de site.config.json
const today = new Date().toISOString().slice(0, 10);
const indexable = built.filter((m) => !/noindex/.test(m.robots || '') && !m.path.endsWith('.html'));
write(
  path.join(OUT, 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    indexable
      .map((m) => `  <url><loc>${siteUrl}${m.path}</loc><lastmod>${today}</lastmod></url>`)
      .join('\n') +
    '\n</urlset>\n'
);
write(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`);

// Relevé des points à compléter, pour ne rien oublier avant la mise en ligne.
const todo = [];
if (siteUrl.includes('VOTRE-DOMAINE') || siteUrl.includes('github.io')) todo.push('siteUrl : nom de domaine pas encore choisi (adresse GitHub provisoire : ' + siteUrl + ')');
(function scan(obj, prefix) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? prefix + '.' + k : k;
    if (v && typeof v === 'object') scan(v, key);
    else if (typeof v === 'string' && v.includes('À COMPLÉTER')) todo.push(key);
  }
})(config, '');
if (!config.tracking.googleAdsId) todo.push('tracking.googleAdsId : balise Google Ads non renseignée (aucun suivi des conversions)');

console.log(`Site généré dans dist/ : ${built.length} pages.`);
if (todo.length) {
  console.log('\nÀ compléter dans site.config.json avant la mise en ligne :');
  todo.forEach((t) => console.log('  - ' + t));
}
