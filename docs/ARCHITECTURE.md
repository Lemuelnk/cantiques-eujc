# Architecture technique - Cantiques EUJC

Ce document décrit l’architecture multiplateforme de **Cantiques EUJC**, conçue pour partager une **source de vérité unique** (`shared/`) entre le **Web / PWA**, **Android (Kotlin)** et **iOS (Swift)**.

---

## 1. Vue d’ensemble du dépôt

```text
cantiques-eujc/
├── .bun-version                  # Version Bun épinglée (1.4.5) pour CI et Cloudflare Pages
├── .github/
│   ├── social-preview.png        # Bannière sociale GitHub (1280×640)
│   └── workflows/                # CI PR, data-sync, Android build/release, OTA Supabase & webhook PR
├── admin/                        # Point d'entrée HTML isolé pour la PWA Admin (/admin/)
├── docs/                         # Guides d'architecture, configuration DEV/PROD, Termux & droits
├── legacy-pwa/app/
│   ├── data/canonical/           # Source de vérité des 37 recueils JSON canoniques
│   └── assets/share/             # Source de synchronisation des visuels de partage
├── shared/                       # Socle commun Web / Android / iOS
│   ├── data/                     # catalog.json, stats.json, search-index.json (générés)
│   ├── i18n/                     # Dictionnaires UI (fr, en, sw, ln, kg) & guide de contribution
│   ├── schemas/                  # Schémas JSON (corpus, sauvegarde portable, signalements)
│   ├── specs/                    # Règles métier partagées (recherche, rendu, API)
│   └── tokens/design-tokens.json # Couleurs, typographie, formats et thèmes de partage
├── scripts/
│   ├── build-shared-data.mjs     # Compile shared/data/* et copie vers public/data/
│   ├── validate-shared.mjs       # Contrôle l'intégrité des corpus, index et tokens
│   ├── run-tests.mjs             # Exécute les tests unitaires Node/esbuild (tests/*.test.ts)
│   ├── sync-platforms.mjs        # Génère ThemeTokens.kt (Android) et ThemeTokens.swift (iOS)
│   └── sync-android-assets.mjs   # Synchronise données, i18n et visuels vers Android assets/
├── platforms/
│   ├── android/                  # App native Kotlin + Compose + Media3 + tokens générés
│   └── ios/SharedTokens/         # Tokens générés pour SwiftUI (socle préparatoire)
├── public/
│   ├── _headers                  # En-têtes de sécurité HTTP & CSP (Cloudflare Pages)
│   ├── assets/aistudio/          # Captures d'aperçu de l'application
│   ├── assets/cantiques-eujc/    # Visuels vitrine & cartes Web/Mobile (card.webp, web-*.webp, mobile-*.webp, logo.svg)
│   ├── assets/logo/              # Emblème EUJC SVG (variantes claire et sombre)
│   ├── assets/share/             # 4 thèmes × 8 formats JPG + sources + logos dédiés
│   ├── data/                     # Données JSON servies au runtime PWA
│   ├── favicon.* / pwa-*.png     # Icône minimaliste officielle & icône Apple Touch (180×180)
│   └── og-image.png              # Carte Open Graph / Twitter (1200×630)
├── tests/                        # Tests unitaires (core search/text, storage, audioService)
└── src/
    ├── core/                     # Logique pure TypeScript (recherche, texte, routage, Canvas, SEO)
    ├── services/                 # Contextes App/Audio, catalogue, stockage, audio Cache API, rapports, OTA, hooks PWA
    ├── ui/                       # Shell adaptatif, routeur SPA, lecteurs audio, modales/feuilles
    └── features/                 # Pages fonctionnelles (Accueil, Recueil, Cantique, Paramètres, Signaler, Admin...)
```

---

## 2. Pipeline de données canoniques

1. Les cantiques résident dans `legacy-pwa/app/data/canonical/*.json` (`37` recueils, `1 131` cantiques uniques et `1 260` versions).
2. `bun run data:build` (exécuté aussi automatiquement en `prebuild`) :
   - Normalise les codes langues (`fr`, `sw`, `lua`, `ln`, `autres`) et retire les diacritiques pour l’indexation (`normalizedTitle`, `normalizedLyrics`).
   - Calcule des clés de route stables (`routeKey`) et agrège les indicateurs audio (`hasAudio`, `audioCount`) par cantique et par version.
   - Produit `catalog.json`, `stats.json`, `search-index.json` dans `shared/data/` et `public/data/`, ainsi que `public/sitemap.xml`.
   - Synchronise `public/data/canonical/` et `public/assets/share/`.
3. `bun run data:validate` vérifie qu’aucun fichier actif ne manque et que les tokens sont complets.

---

## 3. Identité visuelle, Design Tokens & Visuels sociaux

Les couleurs reposent sur deux ambiances complémentaires inspirées de l’emblème EUJC :
- **Clair (Albâtre & Encre Lapis)** : fond `#F7F8FB`, surface `#FFFFFF`, accent lapis `#16428B`, laiton `#8E631F` / `#C89B47`.
- **Sombre (Sanctuaire Nocturne)** : fond `#0B111D`, surface `#172238`, accent ciel `#75A4FF`, or patiné `#E5BF73`.

`shared/tokens/design-tokens.json` alimente simultanément :
- Le Web (`src/index.css` & `src/core/shareCanvas.ts`)
- Android (`platforms/android/shared-tokens/ThemeTokens.kt`)
- iOS (`platforms/ios/SharedTokens/ThemeTokens.swift`)

Visuels sociaux et vitrine :
- **Open Graph & Twitter Cards** : `public/og-image.png` (`1200×630`, référencée dans `index.html`).
- **GitHub Social Preview** : `.github/social-preview.png` (`1280×640`).
- **Vitrines & captures** : `public/assets/cantiques-eujc/` et `public/assets/aistudio/` (servis dans `dist/` mais exclus du précache Workbox dans `vite.config.ts` pour préserver le poids du Service Worker).

---

## 4. Studio de partage PNG & Assets

- `src/core/shareCanvas.ts` génère côté client des cartes haute résolution (`width = 1080px`, `pixelRatio = 2` sur formats standards) dans **8 proportions** (`1:1` à `9:19`, avec extension verticale automatique si le cantique est très long).
- Quatre thèmes visuels (`Albâtre & Or`, `Sanctuaire`, `Cèdre`, `Lin & Laiton`) associent chacun leurs fonds recadrés (`themes/theme-<slug>-<format>.jpg`) et leur logo adapté (`logo/logo-cantiques-eujc-<slug>.png`), complétés par un voile de contraste calibré pour garantir la lisibilité des paroles.

---

## 5. Stratégie Hors Ligne (PWA & Audio)

- Configuration dans `vite.config.ts` via `vite-plugin-pwa` (Workbox `autoUpdate`, avec isolation dédiée pour `/admin/` via `admin/index.html` et `public/admin-sw.js`) :
  - **Précache installation** : bundle JS/CSS/HTML, `data/{catalog,stats,search-index}.json`, icônes et logos UI légers.
  - **Exclus du précache initial** : `assets/share/sources/**`, `assets/share/themes/**`, `assets/cantiques-eujc/**`, `assets/aistudio/**`, `og-image.png`, `/admin/**` pour préserver une installation rapide ; chaque fond de partage consulté est mis en cache à la demande (`CacheFirst`, 60 jours).
  - **Corpus canoniques** (`public/data/canonical/*.json`) : stratégie `StaleWhileRevalidate` + bouton *« Télécharger tout le recueil hors ligne »* dans **Paramètres**.
  - **Flux audio distants** (`https://audio.lnk-studio.com`) : règle Workbox `CacheFirst` (`cantiques-audio-stream-v1`, `rangeRequests: true`, plafond 60 entrées / 90 jours) complétée par le cache explicite `cantiques-audio-offline-v1` (Cache API, jusqu’à 50 Mo/piste) et le cache streaming borné (150 Mo FIFO) gérés dans `src/services/audioService.ts`.
- **Optimisation iOS** : `apple-touch-icon.png` (`180×180` opaque), `viewport-fit=cover`, `apple-mobile-web-app-status-bar-style="black-translucent"`, Wake Lock pendant la lecture, et navigation tactile sécurisée (`min-h-[44px]`).

---

## 6. Architecture Android & iOS (Phases 3 & 4)

Les applications natives consomment directement le dossier `shared/` sans serveur intermédiaire :
- **Android (`platforms/android/`)** : implémentée en Kotlin + Jetpack Compose + Material 3, lecture/recherche 100 % hors ligne depuis `assets/data/`, lecteur audio natif Media3 (`CantiquesAudioService`, `AudioPlaybackController`, `AudioCacheManager`), partage PNG (`ShareCardRenderer`), export/import JSON (`schemaVersion: "2.0.0"`) et mises à jour OTA via Supabase Storage (`OtaUpdateManager`).
- **iOS (`platforms/ios/`)** : socle préparatoire Swift / SwiftUI (`SharedTokens`), implémentation complète planifiée en Phase 4.
- **Signalement unifié** : les plateformes peuvent transmettre des signalements à un service backend configuré pour l’application, décrit dans `shared/specs/REPORT_API.md`. Les secrets propres aux environnements sont maintenus hors de la documentation publique.

---

## 7. Internationalisation (i18n) & Architecture Audio Hybride

- **Socle i18n (`shared/i18n/`)** :
  - 5 langues d’interface supportées : **Français (`fr`)** (référence et repli automatique), **English (`en`)**, **Kiswahili (`sw`)**, **Lingála (`ln`)** et **Kikongo (`kg`)**, plus le mode `system`.
  - Les paroles et titres des cantiques restent strictement dans leur langue d’origine afin de ne jamais altérer le texte chanté.
  - La préférence `uiLanguage` est stockée dans `UserPreferences` et exportée dans la sauvegarde JSON portable.
- **Architecture audio hybride (Cloudflare R2 + lecteurs natifs)** :
  - `shared/schemas/canonical-corpus.schema.json` définit `audio?: AudioTrack[]` sur `Hymn` et `HymnVersion` avec métadonnées complètes (`id`, `title`, `url`, `source_type`, `language_code`, `duration_sec`, `attribution`, `variant`, `mime_type`, `size_bytes`, `bitrate_kbps`, `license`, `rights_verified`, `uploaded_at`, `r2_key`).
  - Les pistes officielles sont stockées sur Cloudflare R2 sous `cantiques/<categoryId>/<hymnId>/<versionId>/<trackId>.<ext>` et servies via `https://audio.lnk-studio.com` (sans coût d’egress).
  - **Soumission communautaire & quarantaine** : depuis `/signaler` (`audio_melodie`), les contributeurs peuvent envoyer directement un fichier audio (`multipart/form-data`, max `25 Mo`, confirmation `rightsConfirmed` obligatoire). Le backend vérifie Turnstile, MIME, extension et signature binaire avant de placer le fichier en quarantaine dans R2 (`pending-reports/<env>/<reportId>.<ext>`), puis l’Admin (`/admin/`) peut le préécouter et le promouvoir vers `cantiques/...` (`?action=audio_promote`) avant d’ouvrir la Pull Request.
  - **Web PWA & Android** offrent la lecture persistante en arrière-plan/écran verrouillé, le choix de variante et vitesse (`0.85× / 1× / 1.25×`), le basculement vers une autre langue disposant d’un enregistrement, l’écoute hors ligne et la gestion du stockage dans *Paramètres*. Lorsqu’un cantique n’a pas encore d’audio, ses paroles restent accessibles sans encombrement visuel.
- **Droits des contenus** : voir [`docs/LICENCE-DU-CODE-ET-DROITS-DES-CONTENUS.md`](./LICENCE-DU-CODE-ET-DROITS-DES-CONTENUS.md).

