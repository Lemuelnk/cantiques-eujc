# Guide de configuration DEV, API, Audio R2, Admin & Bascule PROD

Ce document rassemble l’architecture opérationnelle et la configuration **DEV / PROD** de **Cantiques EUJC** (`Lemuelnk/cantiques-eujc`, branches `dev` et `main`), de son backend **LNK Studio** (`Lemuelnk/lnk-studio`, branches `dev` et `main`), du stockage audio **Cloudflare R2** et de la distribution **Android OTA**.

> **Règle de sécurité :** ne jamais commiter de secrets (`CANTIQUES_GITHUB_TOKEN`, `REVIEW_ADMIN_TOKEN`, `CANTIQUES_TURNSTILE_SECRET`, `TURNSTILE_SECRET`, `ADMIN_WEBHOOK_SECRET`, clés Android ou Supabase `SERVICE_ROLE_KEY`). Toutes ces valeurs résident uniquement dans Cloudflare Pages Secrets et GitHub Actions Secrets.

---

## 1. Cartographie des environnements (DEV vs PROD)

| Composant | Environnement **DEV (Tests)** | Environnement **PROD (Public)** |
| --- | --- | --- |
| **PWA - Dépôt & branche GitHub** | `Lemuelnk/cantiques-eujc` (branche `dev`) | `Lemuelnk/cantiques-eujc` (branche `main`) |
| **PWA - Projet Cloudflare Pages** | Projet DEV (ex. `dev-cantiques-eujc` / `cantiques-eujc-dev`) | Projet PROD (`cantiques-eujc`) |
| **PWA - Domaine** | `https://dev-cantiques-eujc.lnk-studio.com` | `https://cantiques-eujc.lnk-studio.com` |
| **Backend - Dépôt & branche GitHub** | `Lemuelnk/lnk-studio` (branche `dev`) | `Lemuelnk/lnk-studio` (branche `main`) |
| **Backend - Projet Cloudflare Pages** | Projet DEV (ex. `dev-lnk-studio` / `lnk-studio-dev`) | Projet PROD (`lnk-studio`) |
| **Backend - Domaine & API** | `https://dev.lnk-studio.com/api/cantiques-reports` | `https://lnk-studio.com/api/cantiques-reports` |
| **Base Cloudflare D1 (binding)** | `REVIEWS_DB` -> base D1 DEV dédiée | `REVIEWS_DB` -> base D1 PROD dédiée |
| **Stockage Audio R2 (binding & CDN)** | `AUDIO_BUCKET` -> `https://audio.lnk-studio.com` (préfixes `pending-reports/development/` & `cantiques/`) | `AUDIO_BUCKET` -> `https://audio.lnk-studio.com` (préfixes `pending-reports/production/` & `cantiques/`) |
| **Interface Admin** | `https://dev-cantiques-eujc.lnk-studio.com/admin/` | `https://cantiques-eujc.lnk-studio.com/admin/` |
| **Android OTA (Supabase Storage)** | `pvwtstuublcphlluonnx.supabase.co` -> `cantiques-releases/dev/` | `pvwtstuublcphlluonnx.supabase.co` -> `cantiques-releases/prod/` |
| **Indexation moteurs** | Bloquée automatiquement (`noindex, nofollow` sur branches non-`main` ou `VITE_APP_ENV=development`) | Autorisée (`sitemap.xml` + `robots.txt`) |

---

## 2. Configuration GitHub & Tokens

### 2.1 Autoriser Cloudflare Pages sur les dépôts
Dans **GitHub -> Settings -> Applications -> Cloudflare Pages -> Configure** : vérifiez l’accès aux dépôts `Lemuelnk/cantiques-eujc` et `Lemuelnk/lnk-studio` pour leurs projets Cloudflare Pages respectifs (DEV et PROD).

### 2.2 Token GitHub dédié à l’automatisation Admin (`CANTIQUES_GITHUB_TOKEN`)
Créez un **Fine-grained Personal Access Token** par environnement (ou scopé sur `Lemuelnk/cantiques-eujc` avec `Contents: Read and write`, `Pull requests: Read and write`, `Metadata: Read-only`) :
- **DEV** (`lnk-studio-admin-cantiques-dev`) : utilisé par le backend DEV avec `GITHUB_BASE_BRANCH=dev`.
- **PROD** (`lnk-studio-admin-cantiques-prod`) : utilisé par le backend PROD avec `GITHUB_BASE_BRANCH=main`.
- Ne jamais réutiliser `SITE_GITHUB_TOKEN` (réservé au site LNK Studio).

Côté backend (`functions/api/_lib/github-cantiques.js`), le garde-fou impose :
- `APP_ENV=development` -> uniquement `Lemuelnk/cantiques-eujc@dev` (branche configurée via `GITHUB_BASE_BRANCH=dev`)
- `APP_ENV=production` -> uniquement `Lemuelnk/cantiques-eujc@main` (branche configurée via `GITHUB_BASE_BRANCH=main`)

### 2.3 Secrets & Variables GitHub Actions (`Lemuelnk/cantiques-eujc`)
Configurez deux **GitHub Environments** (`development` et `production`) dans **Settings -> Environments** :
- **Par environnement (`development` / `production`)** :
  - Secret `ADMIN_WEBHOOK_SECRET` : secret correspondant au backend DEV ou PROD, envoyé par `.github/workflows/pr-merged-webhook.yml` (`X-Webhook-Secret`) vers `?action=pr_merged_webhook` lors du merge d’une PR sur `dev` ou `main`.
  - Secret `CLOUDFLARE_DEPLOY_HOOK` (ou secrets de dépôt `CLOUDFLARE_DEPLOY_HOOK_DEV` / `CLOUDFLARE_DEPLOY_HOOK_PROD`) : URL du Deploy Hook Cloudflare Pages déclenchée par `.github/workflows/ci-data-sync.yml` après un commit automatique `[skip ci]`.
  - Variable `REPORT_API_ENDPOINT` : `https://dev.lnk-studio.com/api/cantiques-reports` dans `development`, `https://lnk-studio.com/api/cantiques-reports` dans `production`.
  - Secrets Android (`ANDROID_SIGNING_KEYSTORE_BASE64`, `ANDROID_SIGNING_KEYSTORE_PASSWORD`, `ANDROID_SIGNING_KEY_ALIAS`, `ANDROID_SIGNING_KEY_PASSWORD`).
- **Secrets de dépôt** :
  - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_OTA_BUCKET` (`cantiques-releases`) : utilisés par `.github/workflows/android-ota-supabase.yml` et `android-build-release.yml`.

---

## 3. Configuration Cloudflare Pages - PWA (DEV & PROD `cantiques-eujc`)

### 3.1 Build Bun & Déploiement fiable depuis GitHub / AI Studio
Le dépôt inclut `.bun-version` (`1.4.5`), `"packageManager": "bun@1.4.5"` et `bun.lock` (`lockfileVersion: 2`).
Si Cloudflare Pages mélange `npm install` par-dessus `bun install --frozen-lockfile`, ou exécute une version de Bun différente de `1.4.5`, le déploiement échoue.

Dans **Cloudflare Dashboard -> Workers & Pages -> `<projet cantiques-eujc>` -> Settings -> Builds & deployments** :
1. **Build system version** : sélectionner la version la plus récente (**v3**).
2. **Production branch** : `dev` sur le projet DEV, `main` sur le projet PROD.
3. **Build output directory** : `dist`.
4. **Build command** (deux modes fiables) :
   - **Mode standard recommandé (avec `BUN_VERSION = 1.4.5`)** :
     - **Build command** : `bun run build` *(ne pas lancer `npm install` avant ; Cloudflare exécute déjà `bun install --frozen-lockfile` automatiquement lorsque `bun.lock` est présent)*.
   - **Mode autonome tolérant (recommandé si vous poussez souvent des changements de dépendances sans mise à jour manuelle du Dashboard)** :
     - Variable **`SKIP_DEPENDENCY_INSTALL`** = `true`
     - **Build command** : `bun install --frozen-lockfile && bun run build`
     *(Si une PR d’urgence modifie `package.json` sans `bun.lock` à jour, l’usage ponctuel de `bun install && bun run build` évite le blocage, puis régénérez `bun.lock` avec Bun `1.4.5`.)*
5. **Environment variables (Production & Preview)** :

| Variable | Valeur projet DEV (`dev`) | Valeur projet PROD (`main`) |
| --- | --- | --- |
| `NODE_VERSION` | `22` | `22` |
| `BUN_VERSION` | `1.4.5` | `1.4.5` |
| `VITE_APP_ENV` | `development` | `production` |
| `VITE_REPORT_API_ENDPOINT` | `https://dev.lnk-studio.com/api/cantiques-reports` | `https://lnk-studio.com/api/cantiques-reports` |
| `VITE_TURNSTILE_SITE_KEY` | `<SITE_KEY_DEV>` | `<SITE_KEY_PROD>` |

> **Notes importantes :**
> - `src/services/reportService.ts` et `src/ui/TurnstileWidget.tsx` n’ont aucun fallback vers la clé PROD : si `VITE_TURNSTILE_SITE_KEY` est absente, Turnstile passe proprement en erreur sans jamais mélanger DEV et PROD.
> - **Routage SPA Cloudflare Pages** : ne pas créer de `404.html` dans `public/` ni de redirection `/* /index.html 200` dans `_redirects`. Cloudflare Pages sert automatiquement `/index.html` sur les routes SPA (`/cantique/...`, `/signaler`, etc.).
> - **Isolation Admin** : `/admin/` est compilé via `admin/index.html` avec son propre `public/admin-sw.js` et exclu de l’indexation via `public/_headers` (`X-Robots-Tag: noindex, nofollow`) et `public/robots.txt`.

### 3.2 En-têtes HTTP & CSP (`public/_headers`)
`public/_headers` applique sur Cloudflare Pages :
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`.
- **CSP** autorisant explicitement :
  - `challenges.cloudflare.com` (Turnstile `script-src`, `frame-src`, `connect-src`)
  - `https://dev.lnk-studio.com` et `https://lnk-studio.com` (`connect-src` API signalements)
  - `https://audio.lnk-studio.com` (`media-src` et `connect-src` pour streaming & cache hors ligne)
  - `https://pvwtstuublcphlluonnx.supabase.co` (`connect-src` pour vérification de version Android APK)
  - `blob:` dans `media-src` et `img-src` (préécoute audio locale dans `/signaler` et rendu PNG Canvas).

---

## 4. Configuration Backend (DEV & PROD `lnk-studio`)

### 4.1 Endpoint unique & Routes Admin
Le backend Cloudflare Pages Functions expose l’endpoint `/api/cantiques-reports` :
- **Public (`POST`)** :
  - `application/json` : tous les signalements/propositions structurés (25 types).
  - `multipart/form-data` (`payload` JSON + `file`) : réservé exclusivement à `type === 'audio_melodie'` avec `audioMeta.rightsConfirmed === true`, limite stricte **25 Mo** (`26 214 400` octets, sinon HTTP `413`) et validation conjointe extension + MIME + signature binaire (`mp3`, `m4a`, `aac`, `ogg`, `opus`, `wav`, `flac`, `webm`, sinon HTTP `415`).
- **Admin (Bearer `REVIEW_ADMIN_TOKEN` ou Cloudflare Access JWT si activé)** :
  - `GET /api/cantiques-reports` : liste filtrée, compteurs et métadonnées audio (`audioUrl`, `audioR2Key`, `audioMeta`).
  - `PATCH /api/cantiques-reports?id=<uuid>` : édition des champs ou du statut.
  - `DELETE /api/cantiques-reports?id=<uuid>` : suppression en D1 (+ suppression automatique de l’objet R2 uniquement s’il est dans `pending-reports/...`).
  - `POST /api/cantiques-reports?action=audio_promote` : promeut un fichier audio de la quarantaine (`pending-reports/<env>/<reportId>.<ext>`) vers le catalogue public (`cantiques/<categoryId>/<hymnId>/<versionId>/<trackId>.<ext>`) après revalidation binaire R2 et met à jour la fiche D1.
  - `POST /api/cantiques-reports?action=apply` / `apply_direct` : crée une Pull Request sur le dépôt GitHub cible (`Lemuelnk/cantiques-eujc`, branche `dev` en DEV ou `main` en PROD) pour modifier `legacy-pwa/app/data/canonical/*.json`.
  - `POST /api/cantiques-reports?action=pr_merged_webhook` : authentifié par `X-Webhook-Secret` (`ADMIN_WEBHOOK_SECRET`), clôture les signalements liés à une PR fusionnée (`applied`).

### 4.2 Base D1 (`REVIEWS_DB`) & Migrations
- Chaque projet Cloudflare Pages `lnk-studio` (DEV et PROD) doit lier sa propre base D1 renommée sur le binding **`REVIEWS_DB`**.
- Exécuter les migrations D1 (dont `0005_cantiques_audio_melodie.sql` ajoutant `audio_url`, `audio_r2_key`, `audio_meta_json` sur `cantiques_reports`) sur **les deux bases** (DEV et PROD).

### 4.3 Stockage Cloudflare R2 (`AUDIO_BUCKET`) & Transform Rule
- **Quarantaine (`pending-reports/<env>/<reportId>.<ext>`)** :
  - Écrit uniquement après validation Turnstile, domaine autorisé, droits confirmés et signature binaire.
  - Métadonnées HTTP R2 : `Content-Type` maîtrisé, `Content-Disposition: attachment`, `Cache-Control: private, no-store`.
- **Transform Rule Cloudflare obligatoire sur `audio.lnk-studio.com`** :
  - Dans **Cloudflare Dashboard -> `lnk-studio.com` -> Rules -> Transform Rules -> Modify Response Header** :
    - Nom : `Audio Quarantine nosniff`
    - Condition : `(http.host eq "audio.lnk-studio.com" and starts_with(http.request.uri.path, "/pending-reports/"))`
    - Action : **Set static** `X-Content-Type-Options` = `nosniff`.
  - Cette règle complète R2 qui ne permet pas d’injecter arbitrairement `X-Content-Type-Options` dans `httpMetadata`.
- **Publication (`cantiques/<categoryId>/<hymnId>/<versionId>/<trackId>.<ext>`)** :
  - Écrite par `?action=audio_promote` ou upload Admin direct avec `Content-Disposition: inline`, `Cache-Control: public, max-age=31536000, immutable`.
  - L’objet source dans `pending-reports/...` n’est supprimé qu’après succès de l’écriture publique.

### 4.4 Variables et Secrets Cloudflare (`lnk-studio` DEV & PROD)
Important : lors de la création ou du renommage d’un projet Cloudflare Pages, les secrets et liaisons D1/R2 ne sont pas transférés automatiquement, et tout ajout de variable/secret impose un **redéploiement** pour prendre effet.
- **Plaintext** :
  - `APP_ENV` (`development` en DEV, `production` en PROD)
  - `CANTIQUES_ENV` (optionnel, ex. `development` / `production`)
  - `GITHUB_OWNER` (`Lemuelnk`)
  - `GITHUB_REPO` (`cantiques-eujc` en DEV comme en PROD)
  - `GITHUB_BASE_BRANCH` (`dev` en DEV, `main` en PROD)
  - `ALLOWED_ORIGINS` (`https://dev-cantiques-eujc.lnk-studio.com,...` en DEV ; `https://cantiques-eujc.lnk-studio.com` en PROD)
  - `REQUIRE_CF_ACCESS` (`true` recommandé si Cloudflare Zero Trust protège `/admin` et l’API admin)
- **Secrets** : `CANTIQUES_GITHUB_TOKEN`, `SITE_GITHUB_TOKEN`, `REVIEW_ADMIN_TOKEN`, `CANTIQUES_TURNSTILE_SECRET` (ou `TURNSTILE_SECRET`), `ADMIN_WEBHOOK_SECRET`, `IP_HASH_SALT`.

---

## 5. Turnstile & Cloudflare Access
- **Turnstile** :
  - Widget DEV autorisant `dev-cantiques-eujc.lnk-studio.com` (+ domaine `.pages.dev` DEV si besoin, `localhost` pour tests).
  - Widget PROD autorisant strictement `cantiques-eujc.lnk-studio.com`.
  - Le backend vérifie à la fois `success === true` et le `hostname` retourné par `siteverify` (HTTP `403` sinon).
- **Cloudflare Access (Zero Trust)** :
  - En complément du `REVIEW_ADMIN_TOKEN` (saisi en session dans `/admin/`), il est recommandé de placer Cloudflare Access devant `/admin` et les appels admin avec vérification `Cf-Access-Jwt-Assertion` (`REQUIRE_CF_ACCESS=true`).

---

## 6. Distribution Android & OTA Supabase
1. **Build & Signature (`android-build-release.yml`)** :
   - Sur modification Android / corpus / i18n / tokens (ou déclenchement manuel `dev` / `prod`), incrémente `platforms/android/version.properties`, compile l’APK signé (`assembleDevRelease` / `assembleProdRelease`), vérifie avec `apksigner`, calcule le SHA-256, produit `version.json` et publie la GitHub Release (`--prerelease` pour `dev`, stable pour `prod`).
2. **Synchronisation OTA Supabase (`android-ota-supabase.yml`)** :
   - Tous les jours à 03h00 UTC (ou manuellement), compare la dernière GitHub Release et `latest.json` dans `cantiques-releases/{dev,prod}/` sur Supabase, vérifie le SHA-256 de l’APK et met à jour `<channel>/<apk>` puis `<channel>/latest.json`.
3. **Bouton Web (`src/ui/AndroidDownloadButton.tsx` + `src/services/androidReleaseService.ts`)** :
   - S’affiche automatiquement pour les navigateurs Android en lisant `latest.json` sur Supabase selon le canal (`dev` / `prod`).

---

## 7. Checklist de validation et bascule DEV -> PROD

1. **Build & CI** : vérifier que `.bun-version` (`1.4.5`), `package.json`, `bun.lock` et `BUN_VERSION=1.4.5` sur Cloudflare Pages sont alignés et que `bun run data:validate && bun run test && bun run lint && bun run build` passe sans erreur.
2. **API & Turnstile** : tester un `POST` sans jeton (`403`), un signalement texte (`201`), puis une soumission `audio_melodie` en `multipart/form-data` (`<= 25 Mo`, `rightsConfirmed: true`) et vérifier la réponse `nosniff` sur `/pending-reports/*`.
3. **Modération & PR** : depuis `/admin/`, préécouter l’audio en quarantaine, promouvoir vers `cantiques/...` (`audio_promote`), appliquer le patch (`apply` / `apply_direct`), fusionner la PR générée dans GitHub, puis vérifier que `pr-merged-webhook.yml`, `ci-data-sync.yml` et le Deploy Hook Cloudflare Pages déploient la mise à jour sans erreur.
4. **Isolation PROD** : vérifier que `VITE_APP_ENV=production`, `APP_ENV=production`, `GITHUB_REPO=cantiques-eujc`, `GITHUB_BASE_BRANCH=main`, le binding D1 PROD `REVIEWS_DB` et Turnstile PROD ne partagent aucune clé ni domaine avec DEV.
