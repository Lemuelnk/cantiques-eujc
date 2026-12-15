# Guide de contribution - Cantiques EUJC

Merci de contribuer à Cantiques EUJC. Le projet vise à rendre le recueil accessible sur Web/PWA et Android, avec une expérience fiable et utilisable hors ligne.

Avant toute contribution, lisez également le [Code de conduite](./CODE_OF_CONDUCT.md), la [Politique de sécurité](./SECURITY.md) et la [note sur les licences et les droits des contenus](./docs/LICENCE-DU-CODE-ET-DROITS-DES-CONTENUS.md).

## 1. Domaines de contribution

- **Corrections du corpus** : orthographe, ponctuation, couplets, refrains, numérotation et classement.
- **Traductions** : Tshiluba (`lua`), Swahili (`sw`), Lingala (`ln`), Français (`fr`) et autres langues.
- **Mélodies & enregistrements audio** : soumission via le formulaire de l’application (`/signaler`, type `audio_melodie` : fichier audio `<= 25 Mo` ou lien HTTPS avec confirmation explicite des droits).
- **Développement Web/PWA** : `src/`, `admin/`, `shared/`, `scripts/` et `tests/`.
- **Android** : `platforms/android/` (Kotlin, Jetpack Compose et Media3).
- **iOS** : `platforms/ios/` (socle préparatoire).
- **Accessibilité** : contraste, navigation clavier, lecteurs d’écran et affichage sur petits écrans.

## 2. Installation locale

### Prérequis

- Node.js 22 ou supérieur (minimum Node 20)
- [Bun 1.4.5](https://bun.sh/) (aligné avec `.bun-version` et `bun.lock`) ou npm 10+

### Démarrage

```bash
git clone https://github.com/Lemuelnk/cantiques-eujc.git
cd cantiques-eujc
bun install
bun run dev
```

L’application est accessible sur `http://localhost:3000`. *(Vous pouvez également utiliser `npm install` et `npm run dev`.)*

## 3. Modifier le corpus

La source de vérité des corpus se trouve dans `legacy-pwa/app/data/canonical/`. Ne modifiez pas uniquement les fichiers générés dans `public/data/` ou `shared/data/`.

1. Modifiez le fichier JSON canonique concerné.
2. Respectez le format décrit dans `shared/specs/HYMN_RENDERING_AND_SHARE.md` et `shared/schemas/canonical-corpus.schema.json`.
3. Exécutez les commandes de génération et de validation :

```bash
bun run data:build
bun run data:validate
```

Pour les corrections de paroles ou de traductions, décrivez précisément le changement et fournissez une référence ou une source lorsque cela est possible. Les propositions de contenu sont soumises à relecture.

**Droits sur les contenus :** ne proposez que des textes, traductions, images ou enregistrements que vous êtes autorisé à soumettre (`rightsConfirmed`). La licence MIT du code ne donne pas automatiquement de droits sur les paroles, traductions ou audios. Consultez la [note sur les droits des contenus](./docs/LICENCE-DU-CODE-ET-DROITS-DES-CONTENUS.md) avant toute contribution de ce type.

## 4. Modifier les tokens, dépendances et ressources

- Les paramètres visuels sont centralisés dans `shared/tokens/design-tokens.json`.
- Après une modification des tokens, exécutez `bun run platforms:sync`.
- Pour les ressources de partage, vérifiez leur présence dans `legacy-pwa/app/assets/share/` puis relancez `bun run data:build`.
- Si vous ajoutez ou mettez à jour une dépendance dans `package.json`, mettez à jour `bun.lock` avec Bun `1.4.5` (voir `.bun-version`) afin que `bun install --frozen-lockfile` réussisse en CI et sur Cloudflare Pages.

## 5. Vérifications avant une Pull Request

Exécutez les contrôles adaptés à votre changement :

```bash
bun run data:build
bun run data:validate
bun run platforms:sync
bun run android:sync
bun run test
bun run lint
bun run build
```

Une Pull Request doit expliquer le problème, la solution, les fichiers concernés et les vérifications effectuées. N’incluez jamais de secrets, tokens, mots de passe, clés privées ou fichiers de signature.

## 6. Signaler un problème

- Ouvrez une [GitHub Issue](https://github.com/Lemuelnk/cantiques-eujc/issues) pour une anomalie non sensible ou une proposition d’amélioration.
- Pour une vulnérabilité de sécurité, suivez exclusivement la procédure de [SECURITY.md](./SECURITY.md).
- Pour une correction du corpus, indiquez le cantique concerné, la langue, le passage actuel, la correction proposée et sa source si disponible.
