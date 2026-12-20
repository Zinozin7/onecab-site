# OneCab : site local (chauffeur VTC, Lagny-sur-Marne et Île-de-France)

Site statique pensé pour les campagnes Google Ads : rapide sur mobile, boutons d'appel et WhatsApp partout, devis gratuit, suivi des conversions et bandeau cookies (Consent Mode v2).

## Modifier les coordonnées : un seul fichier

Tout se règle dans **`site.config.json`** :

| Clé | Rôle |
|---|---|
| `siteUrl` | **Nom de domaine** (balises canonical, sitemap.xml, robots.txt, données Google). Encore à choisir : `https://VOTRE-DOMAINE.fr`. |
| `email` | **E-mail affiché sur tout le site.** Pour l'instant `contact.balayo@gmail.com`, à remplacer par l'adresse OneCab dès qu'elle existe. |
| `phoneDisplay`, `phoneE164`, `whatsappNumber` | Téléphone et WhatsApp |
| `company.*` | Société (Flow Digital Resell), SIRET, siège, directeur de la publication |
| `host.*` | Hébergeur du site (obligatoire dans les mentions légales) |
| `vehicles.*` | Nombre de passagers par gamme |
| `tracking.*` | Identifiants Google Ads (`AW-...`), libellés de conversion et GA4 |

Après chaque modification :

```bash
node build.js
```

Le site complet est généré dans `dist/`. Le build affiche la liste de ce qui reste à compléter.

## Ce qui reste à compléter avant la mise en ligne

- `siteUrl` : le nom de domaine
- `company.publicationDirector` : le nom du président de la SASU
- `host.*` : l'hébergeur
- `tracking.*` : la balise Google Ads et les 3 conversions (appel, WhatsApp, formulaire)
- `email` : l'adresse propre à OneCab, dès qu'elle est créée

## Pages

| URL | Usage Google Ads |
|---|---|
| `/` | Page principale : « chauffeur VTC Lagny-sur-Marne », « chauffeur privé 77 » |
| `/chauffeur-vtc-lagny-sur-marne/` | Groupe d'annonces Lagny et communes voisines |
| `/chauffeur-vtc-marne-la-vallee/` | Groupe d'annonces Marne-la-Vallée (Torcy, Bussy, Noisiel...) |
| `/chauffeur-vtc-meaux/` | Groupe d'annonces Meaux |
| `/chauffeur-vtc-paris/` | Groupe d'annonces Paris et Île-de-France |
| `/vehicules/`, `/zones/`, `/devis/`, `/contact/` | Pages d'information |
| `/merci/` | Page affichée après une demande de devis (non indexée) |
| `/mentions-legales/`, `/confidentialite/` | Pages légales |

Les pages de zone viennent toutes du même gabarit (`src/templates/zone.html`) et de `src/data/zones.json`. Pour ajouter une ville, ajoutez une entrée dans ce fichier. La FAQ se trouve dans `src/data/faq.json`.

## Formulaire de devis

Le site n'a pas de serveur : le formulaire prépare un message WhatsApp (ou un e-mail) déjà rempli, que le client n'a plus qu'à envoyer. Aucune donnée n'est stockée sur le site.

## Suivi des conversions

Une fois `tracking.googleAdsId` et les libellés renseignés, ces actions sont comptées comme conversions :
- un clic sur un numéro de téléphone (`conversionCall`) ;
- un clic sur un bouton WhatsApp (`conversionWhatsapp`) ;
- l'envoi du formulaire de devis (`conversionForm`).

Les cookies Google ne sont déposés qu'après l'accord du visiteur dans le bandeau.

## Mise en ligne

Le dossier `dist/` contient le site complet, à déposer tel quel chez n'importe quel hébergeur statique (Netlify, Cloudflare Pages, OVH...). Avec Netlify ou Cloudflare Pages relié à ce dépôt, indiquez la commande de build `node build.js` et le dossier de publication `dist`.

## Arborescence

```
site.config.json     coordonnées et réglages (le seul fichier à modifier en général)
build.js             générateur (Node.js, aucune dépendance)
src/pages/           pages du site
src/templates/       gabarit des pages de zone
src/partials/        en-tête, pied de page, formulaire, blocs communs
src/data/            zones et FAQ
src/assets/          CSS, JavaScript, icônes, image de partage
dist/                site généré (ne pas modifier à la main)
```
