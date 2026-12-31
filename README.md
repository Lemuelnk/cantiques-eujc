# Cantiques EUJC

> Le recueil numérique multilingue de l’Église Universelle de Jésus-Christ.

![Cantiques EUJC - Le recueil dans votre poche](./public/og-image.png)

Cantiques EUJC est une application de consultation, de recherche et de lecture de cantiques, conçue pour le Web/PWA et Android. L’application privilégie l’accessibilité, la lecture hors ligne et une expérience adaptée au culte.

**Langues :** Tshiluba, Swahili, Lingala et Français (interface disponible en `fr`, `en`, `sw`, `ln`, `kg`).

## Fonctionnalités

- Recherche par numéro, titre et paroles avec tolérance aux accents.
- Consultation des `37` recueils (`1 131` cantiques uniques / `1 260` versions linguistiques).
- Favoris, historique et préférences conservés localement (export/import JSON portable inter-plateformes).
- Lecture hors ligne des données et enregistrements téléchargés.
- Lecteur audio persistant sur Web/PWA et Android lorsque des enregistrements sont disponibles.
- Studio de partage de cantiques sous forme d’images PNG (4 thèmes, 8 formats) ou de texte.
- Signalement d’erreurs, propositions de corrections et soumission directe d’enregistrements audio (`audio_melodie`).
- Application Android native avec Kotlin, Jetpack Compose et Media3 (mises à jour OTA).

## Applications

- **Application Web :** https://cantiques-eujc.lnk-studio.com
- **Site du mainteneur :** https://lnk-studio.com

Les procédures internes de déploiement et secrets d’exploitation ne figurent pas dans ce dépôt public ; la documentation technique d’architecture et de configuration générale est disponible dans [`docs/`](./docs/).

Pour préparer ou actualiser les visuels de la fiche application sur LNK Studio, suivre le [contrat de livraison dédié](./docs/LNK_STUDIO_DELIVERABLES.md).

## Démarrage local

### Prérequis

- Node.js 22 ou supérieur (minimum Node 20)
- [Bun 1.4.5](https://bun.sh/) (recommandé, verrouillé via `.bun-version` et `bun.lock`) ou npm 10+

### Installation

```bash
git clone https://github.com/Lemuelnk/cantiques-eujc.git
cd cantiques-eujc
bun install
bun run dev
```

L’application de développement est disponible sur `http://localhost:3000`. *(Les scripts fonctionnent également avec `npm install` et `npm run <commande>`.)*

### Commandes utiles

| Commande | Description |
| --- | --- |
| `bun run dev` | Lance le serveur de développement (`http://localhost:3000`) |
| `bun run data:build` | Génère les données partagées et synchronise les ressources publiques |
| `bun run data:validate` | Vérifie l’intégrité des données, index et traductions |
| `bun run platforms:sync` | Synchronise les tokens Android et iOS |
| `bun run android:sync` | Synchronise les ressources pour Android |
| `bun run test` | Lance les tests unitaires |
| `bun run lint` | Vérifie le typage TypeScript |
| `bun run build` | Exécute `prebuild` (`data:build` + `data:validate`) puis construit l’application Web |

## Structure du projet

- `src/` : application Web et logique métier
- `admin/` : point d’entrée isolé de l’interface d’administration (`/admin/`)
- `legacy-pwa/app/data/canonical/` : corpus canoniques utilisés comme source de données
- `shared/` : données, schémas, spécifications et tokens partagés
- `platforms/android/` : application Android native (Kotlin / Compose / Media3)
- `platforms/ios/` : socle préparatoire iOS
- `scripts/` : génération, validation et synchronisation
- `tests/` : tests automatisés
- `public/` : ressources statiques PWA, en-têtes `_headers` et visuels (`og-image.png`, `assets/cantiques-eujc/`, `assets/share/`)
- `docs/` : documentation technique destinée aux contributeurs

## Contribuer

Consultez [CONTRIBUTING.md](./CONTRIBUTING.md) avant de proposer une modification. Les corrections du corpus doivent être précises, sourcées lorsque possible et soumises à relecture.

Consultez également le [Code de conduite](./CODE_OF_CONDUCT.md) et la [politique de sécurité](./SECURITY.md).

## Licence et contenus

Le code logiciel est proposé sous licence MIT, selon les conditions et le périmètre définis dans [LICENSE](./LICENSE). Consultez aussi la [note sur les droits des contenus](./docs/LICENCE-DU-CODE-ET-DROITS-DES-CONTENUS.md).

**Attention :** la licence du code ne doit pas être interprétée comme une autorisation automatique de reproduire ou redistribuer les paroles, traductions, enregistrements audio, logos ou autres contenus tiers. Les droits et autorisations de ces ressources doivent être vérifiés séparément avant toute réutilisation.

