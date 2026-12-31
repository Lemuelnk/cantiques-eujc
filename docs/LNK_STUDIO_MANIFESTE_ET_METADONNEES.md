# Manifeste et Métadonnées - Livrables Cantiques EUJC pour LNK Studio

> Document de livraison conforme au contrat `docs/LNK_STUDIO_DELIVERABLES.md`.
> Date d'export et de mesure : **2026-12-31** (UTC).
> Version Web/PWA (`package.json`) : **2.0.0** · Version Android (`platforms/android/version.properties`) : **2.0.33** (`VERSION_CODE=35`).
> Données canoniques (`public/data/stats.json`) générées le `2026-12-11T15:34:48.482Z` (`schemaVersion: 2.0.0`).

---

## 1. Manifeste technique des exports (`public/assets/cantiques-eujc/`)

Tous les WebP ont été générés en espace colorimétrique **sRGB**, décodés et mesurés après export avec ImageMagick (`identify`). Le fichier `logo.svg` simplifié existant a été conservé tel quel conformément au choix validé.

| Fichier | Rôle / Usage LNK Studio | Source dans Cantiques EUJC | Destination canonique LNK Studio | Format | Dimensions mesurées | Ratio | Poids exact | Profil | Plateforme / Thème | Date |
|---|---|---|---|---|---|---|---|---|---|---|
| `logo.svg` | Logo simplifié (fiche `/dev/` et page détaillée) | `public/assets/cantiques-eujc/logo.svg` | `assets/images/pages/dev/cantiques-eujc/logo.svg` | SVG autonome | `512 × 512 px` (viewBox `0 0 512 512`) | `1:1` | `247` o (`0,24 Ko`) | Vectoriel (`#16428B` / `#C89B47`) | Universel (fond clair et sombre) | Conservé (existant) |
| `card.webp` | Couverture éditoriale `/dev/` (distincte de `mobile-2.webp`) | `public/assets/cantiques-eujc/card.webp` | `assets/images/pages/dev/cantiques-eujc/card.webp` | WebP (q86, method 6) | `1200 × 900 px` | `4:3` (`1,333`) | `50 180` o (`49,0 Ko`) | `sRGB` | Composition Web + Mobile (clair/sombre) | `2026-12-31` |
| `web-1.webp` | Capture desktop Accueil (`/`) | `public/assets/cantiques-eujc/web-1.webp` | `assets/images/pages/dev/cantiques-eujc/web-1.webp` | WebP (q85, method 6) | `1440 × 900 px` | `16:10` (`1,600`) | `54 322` o (`53,0 Ko`) | `sRGB` | Web PWA v2.0.0 · Thème clair (FR) | `2026-12-31` |
| `web-2.webp` | Capture desktop Lecture avec lecteur audio (`N° 114`) | `public/assets/cantiques-eujc/web-2.webp` | `assets/images/pages/dev/cantiques-eujc/web-2.webp` | WebP (q85, method 6) | `1440 × 900 px` | `16:10` (`1,600`) | `56 706` o (`55,4 Ko`) | `sRGB` | Web PWA v2.0.0 · Thème clair (FR) | `2026-12-31` |
| `mobile-1.webp` | Capture mobile Accueil (`/`) | `public/assets/cantiques-eujc/mobile-1.webp` | `assets/images/pages/dev/cantiques-eujc/mobile-1.webp` | WebP (q84, method 6) | `780 × 1688 px` | `0,462` (~`9:19,5`) | `62 962` o (`61,5 Ko`) | `sRGB` | Web PWA v2.0.0 · Thème clair (FR) | `2026-12-31` |
| `mobile-2.webp` | Capture mobile Lecture sombre (`N° 179`) - Slot **WORK-03** (`device-dark`) | `public/assets/cantiques-eujc/mobile-2.webp` | `assets/images/pages/dev/cantiques-eujc/mobile-2.webp` | WebP (q84, method 6) | `780 × 1688 px` | `0,462` (~`9:19,5`) | `63 812` o (`62,3 Ko`) <= 100 Ko | `sRGB` | Web PWA v2.0.0 · Thème sombre (FR) | `2026-12-31` |
| `hero-mobile.webp` | Capture dédiée au **Hero animé** (distincte de `mobile-2.webp`) | `public/assets/cantiques-eujc/hero-mobile.webp` | `assets/images/pages/home/scene/cantiques-hero-mobile.webp` | WebP (q84, method 6) | `780 × 1688 px` | `0,462` (~`9:19,5`) | `57 638` o (`56,3 Ko`) <= 120 Ko | `sRGB` | Web PWA v2.0.0 · Thème sombre (FR) | `2026-12-31` |

### Détails de cadrage et séparation des usages
- **`mobile-2.webp` (WORK-03)** : écran de lecture sombre du cantique `N° 179 - NJONI TWIMBE NA FURAHA` (`Swahili` / `Français`), couplet 1, refrain et barre d'actions basse. En-tête et contenu essentiel alignés dans la partie supérieure (`object-position: top center`). Aucun cadre téléphone, barre système ni notification.
- **`hero-mobile.webp` (Hero accueil)** : écran d'accueil sombre (`Le recueil dans votre poche · 1 131 cantiques · 37 recueils · 5 langues`, bouton `Installer la PWA`, recherche rapide et carte `Leçons du Chemin`). Totalement distinct de `mobile-2.webp`, immédiatement reconnaissable, et les 80 % supérieurs restent parfaitement lisibles sous recadrage CSS.
- **`card.webp` (Couverture `/dev/`)** : affiche éditoriale `1200 × 900 px` (4:3) intégrant le logo simplifié, les statistiques canoniques vérifiées (`1 131`, `37`, `5`), l'aperçu desktop `web-1.webp` et l'aperçu mobile sombre `mobile-2.webp`.
- **`web-2.webp` (Desktop lecture)** : met en valeur le cantique `N° 114 - MUSA MULIMANI MUNGU AKAMWAMBIA` avec le lecteur audio réellement intégré, le téléchargement hors ligne, le refrain, la note et le panneau latéral de confort de lecture.
- **Note version Android / Web** : sur l'environnement de capture local, le widget distant de mise à jour APK GitHub n'est pas affiché dans `web-1.webp` (évitant toute version obsolète figée). La capture reflète l'interface Web/PWA `v2.0.0` actuelle ; la version Android courante du dépôt est `2.0.33` (`VERSION_CODE=35`).
- **Sources maîtresses** : les captures PNG brutes temporaires (`.tmp-captures/`) ne sont pas versionnées dans le paquet public `public/assets/cantiques-eujc/` afin de garder `dist/` propre (ce dossier est exclu du précache Workbox). Les maquettes et logos sources restent conservés dans le dépôt (`public/assets/logo/`, `scripts/`, `docs/`).

---

## 2. Statistiques canoniques et langues vérifiées

### Statistiques du corpus (`public/data/stats.json`)
- **Cantiques uniques (`uniqueHymns`)** : `1 131`
- **Entrées par recueil (`totalEntries`)** : `1 174` (dont `43` occurrences en double entre recueils)
- **Versions linguistiques / variantes (`totalVersions`)** : `1 260`
- **Recueils actifs (`activeCategories`)** : `37` (`0` prévu)
- **Leçons du Chemin actives (`activeLessons`)** : `21` (`0` prévue)
- **Répartition par grande famille (`public/data/catalog.json` / UI)** :
  - `Leçons du Chemin` : `21` rubriques · `182` entrées
  - `Cantiques du Dimanche` : `7` rubriques · `107` entrées
  - `Cantiques de prière` : `4` rubriques · `76` entrées
  - `Autres recueils` : `5` rubriques · `809` entrées
- **Audio intégré vérifié (`public/data/search-index.json`)** : `1` cantique actuellement doté d'une piste audio intégrée (`N° 114 - MUSA MULIMANI MUNGU AKAMWAMBIA`, `Leçon 12`, Swahili). Ne pas annoncer la disponibilité audio sur l'ensemble du corpus.

### Séparation stricte des langues (paroles vs interface)
- **Langues de contenu / paroles (`public/data/stats.json`, `knownLanguagesCount: 5`)** :
  - Swahili (`sw`) : `545`
  - Tshiluba (`lua` / `tsh`) : `540`
  - Lingala (`ln` / `lin`) : `123`
  - Français (`fr`) : `35`
  - Autres langues (`autres`) : `17`
- **Langues d'interface / UI (`shared/i18n/languages.json`, `defaultLocale: fr`)** :
  - Français (`fr`)
  - English (`en`)
  - Kiswahili (`sw`)
  - Lingála (`ln`)
  - Kikongo (`kg`)

---

## 3. Métadonnées FR/EN prêtes pour `data/apps.json` (`cantiques-eujc`)

```json
{
  "id": "cantiques-eujc",
  "name": "Cantiques EUJC",
  "category": {
    "fr": "Recueil numérique · Culte & Louange",
    "en": "Digital Hymnal · Worship & Praise"
  },
  "subtitle": {
    "fr": "Le recueil dans votre poche",
    "en": "The hymnal in your pocket"
  },
  "tagline": {
    "fr": "1 131 cantiques et 37 recueils consultables hors ligne sur Web, PWA et Android.",
    "en": "1,131 hymns and 37 collections available offline on Web, PWA, and Android."
  },
  "access_note": {
    "fr": "Gratuit, sans publicité et utilisable hors ligne (PWA installable et APK Android).",
    "en": "Free, ad-free, and usable offline (installable PWA and Android APK)."
  },
  "description": {
    "fr": "Application officielle de consultation des cantiques de l'Église Universelle de Jésus-Christ : recherche rapide, lecture confortable, mode sombre, favoris locaux, partage en carte et écoute audio sur les cantiques dotés d'un enregistrement.",
    "en": "Official hymn-reading app for the Universal Church of Jesus Christ: fast search, comfortable reading, dark mode, local favorites, shareable lyric cards, and audio playback on hymns with an available recording."
  },
  "long_description": {
    "fr": "Cantiques EUJC rassemble 1 131 cantiques uniques (1 174 entrées réparties dans 37 recueils actifs et 1 260 versions) organisés par Leçons du Chemin, Cantiques du Dimanche, Cantiques de prière et Autres recueils. Conçue pour un usage fluide pendant le culte comme en déplacement, l'application fonctionne hors ligne sur Web/PWA et Android, propose un confort de lecture avancé (thèmes clair/sombre/système, taille et police réglables, maintien de l'écran allumé), la création de cartes de partage et un système de signalement communautaire modéré. Un premier enregistrement audio intégré est disponible sur le cantique n° 114, avec téléchargement hors ligne.",
    "en": "Cantiques EUJC gathers 1,131 unique hymns (1,174 entries across 37 active collections and 1,260 versions) organized into Lessons of the Way, Sunday Hymns, Prayer Hymns, and Other Collections. Built for smooth use during worship and on the move, the app works offline on Web/PWA and Android, offering customizable reading comfort (light/dark/system themes, font size and typeface controls, keep-screen-awake), shareable lyric cards, and a moderated community reporting workflow. An initial integrated audio recording is available for hymn #114, with offline download support."
  },
  "platforms": [
    "Web",
    "PWA",
    "Android"
  ],
  "status": "published",
  "url": "https://cantiques-eujc.lnk-studio.com",
  "repository_url": "https://github.com/Lemuelnk/cantiques-eujc",
  "logo": "assets/images/pages/dev/cantiques-eujc/logo.svg",
  "logo_surface": "light",
  "media": {
    "card": "assets/images/pages/dev/cantiques-eujc/card.webp",
    "web": [
      "assets/images/pages/dev/cantiques-eujc/web-1.webp",
      "assets/images/pages/dev/cantiques-eujc/web-2.webp"
    ],
    "mobile": [
      "assets/images/pages/dev/cantiques-eujc/mobile-1.webp",
      "assets/images/pages/dev/cantiques-eujc/mobile-2.webp"
    ],
    "hero_mobile": "assets/images/pages/home/scene/cantiques-hero-mobile.webp"
  },
  "versions": {
    "web_pwa": "2.0.0",
    "android": "2.0.33",
    "android_code": 35
  },
  "stats": {
    "unique_hymns": 1131,
    "total_entries": 1174,
    "duplicate_hymns": 43,
    "total_versions": 1260,
    "active_categories": 37,
    "active_lessons": 21,
    "content_languages_count": 5,
    "ui_languages_count": 5,
    "audio_enabled_hymns": 1
  },
  "content_languages": [
    { "code": "sw", "label_fr": "Swahili", "label_en": "Swahili", "count": 545 },
    { "code": "lua", "label_fr": "Tshiluba", "label_en": "Tshiluba", "count": 540 },
    { "code": "ln", "label_fr": "Lingala", "label_en": "Lingala", "count": 123 },
    { "code": "fr", "label_fr": "Français", "label_en": "French", "count": 35 },
    { "code": "autres", "label_fr": "Autres langues", "label_en": "Other languages", "count": 17 }
  ],
  "ui_languages": [
    { "code": "fr", "label": "Français" },
    { "code": "en", "label": "English" },
    { "code": "sw", "label": "Kiswahili" },
    { "code": "ln", "label": "Lingála" },
    { "code": "kg", "label": "Kikongo" }
  ],
  "features": [
    {
      "title": {
        "fr": "Recherche instantanée et filtres",
        "en": "Instant search and filters"
      },
      "description": {
        "fr": "Retrouvez un cantique par numéro, titre, couplet ou langue parmi les 1 131 cantiques uniques.",
        "en": "Find any hymn by number, title, verse, or language across all 1,131 unique hymns."
      }
    },
    {
      "title": {
        "fr": "Consultation hors ligne (PWA & Android)",
        "en": "Offline reading (PWA & Android)"
      },
      "description": {
        "fr": "Les textes et l'index sont embarqués ou mis en cache localement pour rester disponibles sans connexion.",
        "en": "Lyrics and search index are bundled or cached locally so they remain accessible without a connection."
      }
    },
    {
      "title": {
        "fr": "Confort de lecture et mode sombre",
        "en": "Reading comfort and dark mode"
      },
      "description": {
        "fr": "Thème clair, sombre ou système, choix de police (Open Sans, Lora, Atkinson, Système), taille ajustable et écran maintenu allumé.",
        "en": "Light, dark, or system theme, selectable typefaces (Open Sans, Lora, Atkinson, System), adjustable text size, and keep-screen-awake."
      }
    },
    {
      "title": {
        "fr": "Favoris, historique et cartes de partage",
        "en": "Favorites, history, and share cards"
      },
      "description": {
        "fr": "Enregistrez vos cantiques locaux, retrouvez vos lectures récentes et générez des cartes visuelles à partager.",
        "en": "Bookmark hymns locally, revisit recent readings, and generate visual lyric cards to share."
      }
    },
    {
      "title": {
        "fr": "Audio intégré progressif et signalements",
        "en": "Progressive audio and community reports"
      },
      "description": {
        "fr": "Lecteur audio avec mise en cache hors ligne sur les cantiques enregistrés (actuellement n° 114) et formulaire de correction ou proposition audio modéré.",
        "en": "Audio player with offline caching on recorded hymns (currently #114) and a moderated form for text corrections or audio submissions."
      }
    },
    {
      "title": {
        "fr": "Interface multilingue et responsive",
        "en": "Multilingual and responsive interface"
      },
      "description": {
        "fr": "Interface disponible en français, anglais, kiswahili, lingála et kikongo, adaptée du smartphone compact jusqu'aux tablettes, pliables et grands écrans.",
        "en": "Interface available in French, English, Kiswahili, Lingala, and Kikongo, adapted from compact phones to tablets, foldables, and large screens."
      }
    }
  ],
  "workflow": [
    {
      "step": 1,
      "title": {
        "fr": "Rechercher ou parcourir",
        "en": "Search or browse"
      },
      "description": {
        "fr": "Accédez aux cantiques par numéro, paroles, langue ou recueil (Leçons du Chemin, Dimanche, Prière, Autres).",
        "en": "Reach hymns by number, lyrics, language, or collection (Lessons, Sunday, Prayer, Others)."
      }
    },
    {
      "step": 2,
      "title": {
        "fr": "Lire et écouter confortablement",
        "en": "Read and listen comfortably"
      },
      "description": {
        "fr": "Ajustez la typographie, la taille et le thème sombre, changez de version linguistique et lancez l'audio lorsqu'il est disponible.",
        "en": "Adjust typeface, text size, and dark theme, switch language versions, and play audio when available."
      }
    },
    {
      "step": 3,
      "title": {
        "fr": "Conserver, partager et contribuer",
        "en": "Save, share, and contribute"
      },
      "description": {
        "fr": "Ajoutez aux favoris hors ligne, partagez une carte visuelle ou signalez une amélioration au comité éditorial.",
        "en": "Save to offline favorites, share a visual lyric card, or report improvements to the editorial team."
      }
    }
  ]
}
```

---

## 4. Checklist de livraison (section 7 de `docs/LNK_STUDIO_DELIVERABLES.md`)

- [x] Les six fichiers `/dev/` attendus (`logo.svg`, `card.webp`, `web-1.webp`, `web-2.webp`, `mobile-1.webp`, `mobile-2.webp`) plus le livrable complémentaire `hero-mobile.webp` sont présents et correctement nommés.
- [x] Le SVG (`logo.svg` simplifié existant) est autonome, propre et lisible sur fond clair et sombre.
- [x] Chaque WebP a été décodé et ses dimensions réelles mesurées après export.
- [x] Ratios, poids (`mobile-2.webp` : `62,3 Ko <= 100 Ko` ; `hero-mobile.webp` : `56,3 Ko <= 120 Ko`) et profils `sRGB` sont conformes.
- [x] `mobile-2.webp` est une capture sombre propre (`N° 179 NJONI TWIMBE NA FURAHA`).
- [x] `mobile-2.webp` respecte le cadrage supérieur (`object-position: top center`) et `hero-mobile.webp` garde l'essentiel dans les 80 % supérieurs.
- [x] `card.webp` reste une couverture 4:3 distincte de `mobile-2.webp`, et `hero-mobile.webp` est distinct de `mobile-2.webp`.
- [x] Les captures représentent l'interface réelle et actuelle (`v2.0.0` Web/PWA), sans erreurs, notifications ni données privées.
- [x] Les contenus affichés sont publics et issus du corpus Cantiques EUJC.
- [x] Les métadonnées FR/EN distinguent langues de paroles et langues d'interface, s'appuient sur les statistiques canoniques vérifiées et précisent exactement le périmètre audio actuel (`1` cantique intégré).
- [x] Les fichiers maîtres et documents de livraison restent séparés des exports finaux de `public/assets/cantiques-eujc/` (et les captures temporaires ont été supprimées après export).
