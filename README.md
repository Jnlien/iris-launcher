# Iris Launcher

Application Windows : une grille de boutons qui ouvrent chacun un lien défini.
Les liens sont fixés dans `links.json` ; l'app affiche sa version et se met à jour seule depuis les releases GitHub.

## Modifier les liens

Éditez `links.json` :

```json
{ "name": "Panel de jeu", "url": "https://game.cloudgame.fr", "color": "#2447d6" }
```

### Logos

Chaque bouton affiche le logo du site, récupéré automatiquement au lancement (service d'icônes de Google, puis `favicon.ico` du site). Hors ligne, ou si aucun logo n'est trouvé, le bouton affiche l'initiale sur sa couleur.

Pour imposer un logo, déposez une image dans le dossier `icons/` et ajoutez `icon` au lien :

```json
{ "name": "CloudGame.fr", "url": "https://cloudgame.fr", "color": "#c96a12", "icon": "icons/cloudgame.png" }
```

`icon` accepte aussi une adresse `https://`.

Seules les adresses `http://` et `https://` sont acceptées. Un changement de liens se diffuse en publiant une nouvelle version.

## Lancer en développement

Il faut [Node.js](https://nodejs.org) 22 ou plus récent.

```
npm install
npm start
```

`npm run build` crée l'installateur dans `dist/` sans rien publier.

## Branches

| Branche | Rôle |
| --- | --- |
| `dev` | Travail en cours. Chaque push compile un installateur de test (onglet Actions, artefact `installateur-test`), sans rien publier. |
| `main` | Code publié. On n'y arrive que par fusion de `dev`, et chaque version y est étiquetée `vX.Y.Z`. |

## Publier une nouvelle version

1. Sur `dev`, faites vos changements et notez-les dans `CHANGELOG.md` sous « Non publié ».
2. Fusionnez `dev` dans `main` (pull request ou `git checkout main && git merge dev`).
3. Sur `main`, renommez « Non publié » avec le numéro et la date dans `CHANGELOG.md`, faites un commit, puis lancez l'une de ces commandes :

| Commande | Exemple | Quand |
| --- | --- | --- |
| `npm run release:beta` | 1.0.0-beta.1 → 1.0.0-beta.2 | version de test, publiée en pre-release |
| `npm run release:patch` | 1.0.0 → 1.0.1 | correction, changement de liens |
| `npm run release:minor` | 1.0.0 → 1.1.0 | nouvelle fonction |
| `npm run release:major` | 1.0.0 → 2.0.0 | changement incompatible |

La commande met à jour `package.json`, crée le commit et le tag `vX.Y.Z`, puis pousse le tout. GitHub Actions compile l'installateur et publie la release ; les apps déjà installées la téléchargent au prochain lancement (ou dans les 4 heures) et proposent « Redémarrer et installer ».

Une version avec suffixe (`1.0.0-beta.1`) est publiée en **pre-release** ; une version sans suffixe (`1.0.0`) en release normale. Les apps installées en bêta reçoivent les bêtas suivantes et les versions stables ; les apps en version stable ne reçoivent que les versions stables.

Autre possibilité, sans tag : changez la version dans `package.json`, poussez sur `main`, puis lancez le workflow « Release Windows » à la main depuis l'onglet Actions (bouton « Run workflow », branche `main`). La release et son tag sont créés automatiquement.

4. Ramenez `main` dans `dev` : `git checkout dev && git merge main && git push`.

## À savoir

- Le dépôt doit rester **public** : la mise à jour automatique ne lit pas les dépôts privés sans jeton.
- L'installateur n'est pas signé : Windows SmartScreen affiche un avertissement au premier lancement (« Informations complémentaires » puis « Exécuter quand même »). Un certificat de signature de code le supprime.
- Pour une icône personnalisée, placez un fichier `build/icon.ico` (256 × 256).
