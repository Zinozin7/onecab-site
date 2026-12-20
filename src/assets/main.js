/* OneCab : consentement cookies, suivi des conversions Google Ads, formulaire de devis. */
(function () {
  'use strict';

  var meta = document.querySelector('meta[name="onecab-tracking"]');
  var T = {};
  try { T = JSON.parse(meta ? meta.getAttribute('content') : '{}') || {}; } catch (e) { T = {}; }

  var CONSENT_KEY = 'onecab-consent';
  function readConsent() { try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; } }
  function saveConsent(v) { try { localStorage.setItem(CONSENT_KEY, v); } catch (e) { /* stockage indisponible */ } }

  /* ---------- Google tag + Consent Mode v2 (tout refusé par défaut) ---------- */
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;

  var tagId = T.googleAdsId || T.ga4Id;
  var stored = readConsent();
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    wait_for_update: 500
  });
  if (stored === 'granted') applyConsent('granted');

  if (tagId) {
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(tagId);
    document.head.appendChild(s);
    gtag('js', new Date());
    if (T.googleAdsId) gtag('config', T.googleAdsId);
    if (T.ga4Id) gtag('config', T.ga4Id);
  }

  function applyConsent(v) {
    gtag('consent', 'update', {
      ad_storage: v,
      ad_user_data: v,
      ad_personalization: v,
      analytics_storage: v
    });
  }

  /* Conversion Google Ads : "call", "whatsapp" ou "form" */
  function convert(kind) {
    var label = { call: T.conversionCall, whatsapp: T.conversionWhatsapp, form: T.conversionForm }[kind];
    if (T.googleAdsId && label) gtag('event', 'conversion', { send_to: T.googleAdsId + '/' + label });
    if (T.ga4Id) gtag('event', 'contact_' + kind);
  }

  /* ---------- bannière cookies ---------- */
  var banner = document.getElementById('consent');
  function showBanner() { if (banner) banner.hidden = false; }
  if (banner && tagId && !stored) showBanner();
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-consent]');
    if (btn) {
      var v = btn.getAttribute('data-consent') === 'granted' ? 'granted' : 'denied';
      saveConsent(v);
      applyConsent(v);
      banner.hidden = true;
      return;
    }
    if (e.target.closest('[data-consent-open]')) { showBanner(); return; }

    var link = e.target.closest('[data-track]');
    if (link) convert(link.getAttribute('data-track'));
  });

  /* ---------- formulaire de devis ---------- */
  // adresse de la page Merci, sous-dossier compris (le logo pointe vers l'accueil)
  var logo = document.querySelector('a.logo');
  var home = logo ? logo.getAttribute('href') : '/';
  var merciUrl = home.replace(/\/?$/, '/') + 'merci/';
  // numéro WhatsApp sans message déjà rempli (certains liens en ont un)
  var waNumber = ((document.querySelector('a[href^="https://wa.me/"]') || {}).href || '').split('?')[0];
  var mailLink = document.querySelector('a[href^="mailto:"]');
  var email = mailLink ? mailLink.getAttribute('href').replace(/^mailto:/, '') : '';

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function frDate(iso) {
    var p = (iso || '').split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso;
  }

  // Formulaires de devis : chaque champ porte data-label ; les champs « required » sont obligatoires.
  // Le message est construit dans l'ordre des champs, puis ouvert dans WhatsApp ou la messagerie.
  function fieldLabel(el) {
    if (el.dataset.label) return el.dataset.label;
    var l = el.closest('label');
    var span = l && l.querySelector('span');
    return span ? span.textContent.trim() : el.name;
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-quote-form]'), function (form) {
    Array.prototype.forEach.call(form.querySelectorAll('input[type="date"]'), function (d) { d.min = today(); });
    var error = form.querySelector('.quote__error');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var via = (e.submitter && e.submitter.value) || 'whatsapp';
      var ok = true;
      Array.prototype.forEach.call(form.querySelectorAll('[required]'), function (input) {
        var bad = !input.value.trim();
        var field = input.closest('.field');
        if (field) field.classList.toggle('is-invalid', bad);
        if (bad) ok = false;
      });
      error.hidden = ok;
      if (!ok) {
        var first = form.querySelector('.is-invalid input, .is-invalid select, .is-invalid textarea');
        if (first) first.focus();
        return;
      }

      var lines = [form.dataset.intro || 'Bonjour, je souhaite un devis OneCab :'];
      var groups = {};
      Array.prototype.forEach.call(form.querySelectorAll('input, select, textarea'), function (el) {
        if (!el.name || el.type === 'submit') return;
        if (el.type === 'checkbox') {
          if (!el.checked) return;
          var g = el.closest('[data-group-label]');
          var key = g ? g.dataset.groupLabel : el.name;
          if (!groups[key]) { groups[key] = []; lines.push({ group: key }); }
          groups[key].push(el.value);
          return;
        }
        var v = el.value.trim();
        if (!v) return;
        if (el.type === 'date') v = frDate(v);
        lines.push(fieldLabel(el) + ' : ' + v);
      });
      var text = lines.map(function (l) { return typeof l === 'string' ? l : l.group + ' : ' + groups[l.group].join(', '); }).join('\n');

      convert('form');

      if (via === 'email' && email) {
        window.location.href = 'mailto:' + email +
          '?subject=' + encodeURIComponent(form.dataset.subject || 'Demande de devis OneCab') +
          '&body=' + encodeURIComponent(text);
        setTimeout(function () { window.location.href = merciUrl; }, 900);
        return;
      }

      var url = waNumber + '?text=' + encodeURIComponent(text);
      // pas de 'noopener' ici : avec lui, window.open renvoie toujours null
      var win = window.open(url, '_blank');
      if (win) win.opener = null;
      if (!win) {
        // fenêtre bloquée : on ouvre WhatsApp dans l'onglet courant
        window.location.href = url;
      } else {
        window.location.href = merciUrl;
      }
    });
  });
})();
