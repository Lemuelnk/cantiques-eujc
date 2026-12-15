# Application Android - Cantiques EUJC

Application native **Kotlin 2.1 + Jetpack Compose + Material 3**, 100 % hors ligne pour la lecture, la recherche, les favoris, l’historique, la sauvegarde JSON (`schemaVersion: "2.0.0"`), le studio de partage PNG (`1:1` à `9:19`), et équipée d’un **lecteur audio natif Media3** avec cache hors ligne.

## Architecture & Synchronisation
- **Tokens partagés** : `platforms/android/shared-tokens/ThemeTokens.kt` (inclus directement dans `sourceSets.main.kotlin`, généré via `npm run platforms:sync`).
- **Assets synchronisés avant compilation** : `npm run android:sync` copie automatiquement :
  - `public/data/**` → `app/src/main/assets/data/`
  - `shared/i18n/*.json` → `app/src/main/assets/i18n/`
  - `public/assets/share/{themes,logo}/**` → `app/src/main/assets/share/`
- **Audio natif (`core/audio/` & `ui/AudioPlayerComponents.kt`)** :
  - `CantiquesAudioService` (`MediaSessionService` avec `FOREGROUND_SERVICE_MEDIA_PLAYBACK`) : lecture persistante en arrière-plan et contrôles écran verrouillé.
  - `AudioPlaybackController` + `AudioCacheManager` (ExoPlayer / OkHttp + SimpleCache) : streaming R2 (`audio.lnk-studio.com`), mise en cache automatique à l’écoute, téléchargement explicite hors ligne, vitesse (`0.85× / 1× / 1.25×`) et gestion du stockage dans *Paramètres*.
- **Flavors** :
  - `dev` : `com.eujc.cantiques.dev` (*Cantiques EUJC DEV*) → pointe vers `https://dev-cantiques-eujc.lnk-studio.com`
  - `prod` : `com.eujc.cantiques` (*Cantiques EUJC*) → pointe vers `https://cantiques-eujc.lnk-studio.com`
- **Signalements** : ouvre `/signaler` dans un Chrome Custom Tab avec contexte prérempli (`scope`, `category`, `hymn`, `version`, `source=android`).

---

## Générer les clés de signature (1 seule fois)

Exécute ces commandes sur ton poste (ou Termux avec OpenJDK) pour générer **2 keystores persistants** (DEV et PROD) :

```bash
# Keystore DEV
keytool -genkeypair -v -keystore cantiques-dev.jks -alias cantiques_dev \
  -keyalg RSA -keysize 2048 -validity 10000

# Keystore PROD
keytool -genkeypair -v -keystore cantiques-prod.jks -alias cantiques_prod \
  -keyalg RSA -keysize 2048 -validity 10000

# Convertir en Base64 (sans retour à la ligne) pour GitHub Secrets :
base64 -w 0 cantiques-dev.jks
base64 -w 0 cantiques-prod.jks
```

> Sauvegarde ces `.jks` et leurs mots de passe dans un endroit sûr hors ligne (ne jamais les commiter dans Git).

---

## Secrets GitHub Actions à configurer

Dans **Settings → Secrets and variables → Actions** de `Lemuelnk/cantiques-eujc` :

| Secret | Rôle |
| --- | --- |
| `ANDROID_DEV_KEYSTORE_BASE64` | Keystore DEV encodé en Base64 |
| `ANDROID_DEV_KEYSTORE_PASSWORD` | Mot de passe du keystore DEV |
| `ANDROID_DEV_KEY_ALIAS` | Alias (`cantiques_dev`) |
| `ANDROID_DEV_KEY_PASSWORD` | Mot de passe de la clé DEV |
| `ANDROID_PROD_KEYSTORE_BASE64` | Keystore PROD encodé en Base64 |
| `ANDROID_PROD_KEYSTORE_PASSWORD` | Mot de passe du keystore PROD |
| `ANDROID_PROD_KEY_ALIAS` | Alias (`cantiques_prod`) |
| `ANDROID_PROD_KEY_PASSWORD` | Mot de passe de la clé PROD |
| `SUPABASE_URL` | URL du projet Supabase (ex. `https://xxxx.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Clé `service_role` Supabase pour publier dans Storage |
| `SUPABASE_OTA_BUCKET` *(optionnel)* | Nom du bucket public (défaut : `cantiques-releases`) |

---

## Workflows CI/CD & OTA

1. **Build, Versionnement & Signature** (`.github/workflows/android-build-release.yml`) :
   - Incrémente `platforms/android/version.properties` (`VERSION_CODE` +1 et `VERSION_NAME`).
   - Synchronise les données canoniques + compile + signe l’APK (`dev` ou `prod`) et publie une GitHub Release avec `.apk`, `.sha256` et `version.json`.
   - Déclenché automatiquement en phase DEV (commentaire dans le fichier pour passer en manuel uniquement quand tu veux).
2. **Synchronisation OTA Supabase toutes les 24h** (`.github/workflows/android-ota-supabase.yml`) :
   - Scanne les dernières GitHub Releases (`dev` et `prod`) chaque jour à 03h00 UTC (ou manuellement).
   - Compare `versionCode` avec `${SUPABASE_URL}/storage/v1/object/public/<bucket>/<channel>/latest.json` et ne publie l’APK + `latest.json` que si une version supérieure existe.
   - L’application Android vérifie `latest.json` au démarrage (et depuis **Paramètres → Vérifier**), contrôle le SHA-256 de l’APK téléchargé et lance l’installeur système via `FileProvider`.
