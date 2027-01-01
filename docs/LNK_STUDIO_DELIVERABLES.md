# Livrables pour LNK Studio

> Contrat de préparation et de transmission des visuels Cantiques EUJC vers le site LNK Studio.
> Référentiel visuel : [Brand-kit - LNK Studio Asset Integration](https://github.com/Lemuelnk/Brand-kit/blob/main/docs/LNK-STUDIO-ASSET-INTEGRATION.md).
> Source de vérité de l'intégration : [LNK Studio](https://github.com/Lemuelnk/lnk-studio).
> Vérifié le 2027-01-01.

## 1. Périmètre

`public/assets/cantiques-eujc/` contient les exports web destinés à la fiche application Cantiques EUJC sur LNK Studio. Ce paquet est distinct des visuels du studio de partage de cantiques, des icônes PWA et des autres ressources internes.

Il concerne la fiche application et ses aperçus, pas une étude de cas. Une éventuelle case study Cantiques EUJC devra être livrée séparément selon le contrat des études de cas Brand-kit/LNK Studio.

Ne pas confondre ce dossier avec `public/assets/share/`, qui contient les ressources du studio de partage.

## 2. Correspondance des chemins

| Source dans Cantiques EUJC | Destination canonique LNK Studio |
|---|---|
| `public/assets/cantiques-eujc/logo.svg` | `assets/images/pages/dev/cantiques-eujc/logo.svg` |
| `public/assets/cantiques-eujc/card.webp` | `assets/images/pages/dev/cantiques-eujc/card.webp` |
| `public/assets/cantiques-eujc/web-1.webp` | `assets/images/pages/dev/cantiques-eujc/web-1.webp` |
| `public/assets/cantiques-eujc/web-2.webp` | `assets/images/pages/dev/cantiques-eujc/web-2.webp` |
| `public/assets/cantiques-eujc/mobile-1.webp` | `assets/images/pages/dev/cantiques-eujc/mobile-1.webp` |
| `public/assets/cantiques-eujc/mobile-2.webp` | `assets/images/pages/dev/cantiques-eujc/mobile-2.webp` |

Conserver exactement les noms et la casse. Ne pas déplacer les ressources de partage dans ce paquet.

## 3. Livrables et dimensions

| Fichier | Statut | Format et dimensions de référence | Usage |
|---|---|---|---|
| `logo.svg` | Obligatoire | SVG autonome, carré 1:1, 512 × 512 px minimum | Logo de la fiche et de la page détaillée |
| `card.webp` | Obligatoire | WebP sRGB, 1200 × 900 px, 4:3 | Carte /dev/ |
| `web-1.webp`, `web-2.webp` | Recommandé | WebP sRGB, 1440 × 900 px, 16:10 chacun | Captures desktop |
| `mobile-1.webp`, `mobile-2.webp` | Recommandé | WebP sRGB, 780 × 1688 px, proche de 9:19.5 chacun | Captures mobile/PWA |

Les dimensions sont celles des fichiers exportés, pas celles du cadre CSS. Ne pas étirer les captures ni incruster un faux cadre de navigateur ou de téléphone si le site ajoute déjà ce cadre.

## 4. Exigences pour l'accueil - WORK-03

Cantiques EUJC est référencé dans le slot `WORK-03` de `docs/VISUELS-ACCUEIL.md`.

- Fichier utilisé : `assets/images/pages/dev/cantiques-eujc/mobile-2.webp`.
- L'accueil utilise une entrée dédiée dans `DARK_STAGE_OVERRIDES` de `js/home-featured.js`.
- Mode attendu : `coverMode: "device-dark"`, dans un châssis smartphone sombre.
- Source : 780 × 1688 px, proche de 9:19.5.
- Poids cible : 100 Ko maximum.
- Fournir une capture en thème sombre si ce thème existe dans la version publiée.
- Le châssis CSS utilise un ratio 9:17.2 et `object-position: top center`. L'en-tête et le contenu essentiel doivent rester nets dans la partie supérieure.
- Éviter les barres système encombrées, notifications, bandeaux navigateur et éléments temporaires.

### Rôle distinct de card.webp

`card.webp` reste la couverture de la fiche /dev/ en 1200 × 900 px, 4:3. Elle ne doit pas être remplacée dans le paquet par la capture mobile du slot WORK-03. Un jour, si une nouvelle couverture sombre 4:3 est créée et intégrée à /dev/, l'override smartphone pourra être réévalué explicitement dans LNK Studio.

## 5. Métadonnées à transmettre

Les informations publiques sont intégrées dans `data/apps.json` de LNK Studio, sous l'identifiant `cantiques-eujc`. Lorsqu'une version de l'application change, transmettre les champs FR et EN actualisés :

- `name`, `category`, `subtitle`, `tagline`, `access_note` ;
- `description` concise et `long_description` ;
- `platforms`, `status`, `url`, `logo`, `logo_surface` ;
- `features` avec titres et descriptions FR/EN ;
- `workflow` en trois étapes FR/EN ;
- langues de contenu et langues d'interface, clairement distinguées ;
- statistiques du corpus vérifiées dans les données canoniques ;
- fonctions réellement disponibles sur Web, PWA et Android.

Ne pas confondre les langues de l'interface et les langues des paroles. Ne pas publier de statistiques sans contrôler les données canoniques actuelles. Ne pas annoncer une fonction, plateforme, disponibilité ou performance non vérifiée dans la version publiée. Si les capacités audio, hors ligne, contributions ou Android évoluent, mettre les textes FR/EN à jour.

## 6. Sources et manifeste

Distinguer les fichiers maîtres éditables, les exports web finaux du dossier `public/assets/cantiques-eujc/`, les métadonnées et les résultats de validation.

Joindre si possible un manifeste qui indique, pour chaque export : nom, rôle, chemin, dimensions réelles, ratio, format, poids, profil colorimétrique et date d'export. Mesurer les dimensions après export. Ne pas remplacer un export validé par un brouillon et conserver les sources maîtresses séparément.

## 7. Checklist de livraison

- [ ] Les six fichiers attendus sont présents et correctement nommés.
- [ ] Le SVG est autonome, propre et lisible sur fond clair et sombre.
- [ ] Chaque WebP a été décodé et ses dimensions réelles mesurées.
- [ ] Ratios, poids et profils colorimétriques sont conformes.
- [ ] `mobile-2.webp` est une capture sombre propre si le thème sombre existe.
- [ ] La capture mobile respecte le cadrage supérieur du châssis de l'accueil.
- [ ] `card.webp` reste une couverture 4:3 distincte de la capture mobile.
- [ ] Les captures représentent la version réelle et actuelle, sans erreurs, notifications ou données privées.
- [ ] Les contenus affichés sont autorisés à être présentés publiquement.
- [ ] Les métadonnées FR/EN, langues, statistiques et fonctionnalités sont exactes.
- [ ] Les sources maîtresses sont conservées séparément des exports.

## 8. Intégration côté LNK Studio

La livraison ne signifie pas que les fichiers sont déjà intégrés ou déployés. Après réception, l'intégrateur doit comparer les fichiers avec `assets/images/pages/dev/cantiques-eujc/`, vérifier dimensions/poids/rendu, mettre à jour `data/apps.json` si nécessaire, contrôler l'override `DARK_STAGE_OVERRIDES` dans `js/home-featured.js`, régénérer la page avec `python3 tools/generate-dev-apps.py` et exécuter `python3 tools/validate-site.py`. Vérifier visuellement la carte /dev/, la page détaillée et WORK-03 sur desktop et mobile.

Références :
- [Guide global des assets](https://github.com/Lemuelnk/lnk-studio/blob/main/ASSETS_GUIDE.md)
- [README des assets applications](https://github.com/Lemuelnk/lnk-studio/blob/main/assets/images/pages/dev/README.md)
- [Visuels de l'accueil](https://github.com/Lemuelnk/lnk-studio/blob/main/docs/VISUELS-ACCUEIL.md)
- [Contrat Brand-kit](https://github.com/Lemuelnk/Brand-kit/blob/main/docs/LNK-STUDIO-ASSET-INTEGRATION.md)


## 9. Livrable complémentaire - Hero de l'accueil LNK Studio

Le Hero animé de LNK Studio utilise une capture smartphone dédiée, distincte des captures de la fiche application et du slot WORK-03.

### Fichier demandé

- **Nom :** hero-mobile.webp.
- **Format :** WebP sRGB, qualité 82 à 86.
- **Dimensions :** 780 × 1688 px, proche de 9:19.5.
- **Poids cible :** <= 120 Ko.
- **Destination LNK Studio :** assets/images/pages/home/scene/cantiques-hero-mobile.webp.
- **Usage :** aperçu de l'application dans un châssis smartphone CSS, en bas à gauche de la scène.

### Capture attendue

- Capture directe de la version Web/PWA ou Android réellement disponible et actuelle.
- Préférer le thème sombre s'il existe dans la version publiée; ne pas inventer un thème ou modifier l'interface uniquement pour la capture.
- Montrer un écran immédiatement reconnaissable et lisible : liste de cantiques, lecture ou recherche, selon la version effectivement disponible.
- Nettoyer les notifications, barres système parasites, bandeaux navigateur, erreurs et données privées.
- Ne pas ajouter de faux téléphone, fausse barre système, badge promotionnel ou texte incrusté.
- Garder l'en-tête et le contenu essentiel dans les 80 % supérieurs pour tolérer le recadrage CSS.

### Séparation des usages

- mobile-2.webp reste le visuel utilisé pour WORK-03 et la fiche application selon le contrat existant.
- hero-mobile.webp est un export dédié au Hero; ne pas remplacer ni renommer mobile-2.webp.
- Le contenu affiché doit être autorisé à être présenté publiquement. Ne pas inclure de données privées ni de contenu dont les droits ne sont pas vérifiés.

Joindre au manifeste la version de l'application capturée, la plateforme, le thème, la date de capture, les dimensions mesurées, le poids, le profil sRGB et le chemin source.

État de destination au 2027-01-01 : `assets/images/pages/home/scene/cantiques-hero-mobile.webp` existe déjà dans le dépôt LNK Studio. Cela confirme la présence du fichier à destination, pas la provenance de l'export, sa conformité au présent contrat ni sa validation visuelle finale. Le producteur doit confirmer le fichier source, la version capturée et le manifeste avant de déclarer le livrable validé.
