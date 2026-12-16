# Iris Launcher

Application Windows : des menus à gauche, et à droite des cartes avec image qui ouvrent chacune un lien défini.
Menus et cartes sont fixés dans `links.json` ; l'app affiche sa version et se met à jour seule depuis les releases GitHub.

## Comptes

L'application demande de se connecter avant d'afficher quoi que ce soit. Les comptes, les menus et les cartes sont dans une base MariaDB, servie par l'API du dépôt [iris-launcher-api](https://github.com/Jnlien/iris-launcher-api) (installation : son README).

L'adresse de l'API se règle dans `app.config.json` (`"api": "https://…"`). Tant qu'elle est vide, l'application reste sur l'écran de connexion avec un message d'erreur.

## Administration

Un compte au rôle Développeur voit une entrée « Administration » en bas du panneau de gauche. Il y gère les comptes (rôle, désactivation), les rôles, les menus et les cartes. Les changements s'appliquent tout de suite, sans nouvelle version.

## Premium et boutique

Un menu peut être réservé Premium ou Premium+ dans l'administration. Il reste visible par tous, en violet, mais verrouillé pour les comptes sans le rôle. La page Boutique vend ces rôles pour 30 jours par PayPal ; le paiement s'ouvre dans le navigateur et le rôle s'active en direct. Prix, durée et identifiants PayPal se règlent côté API.

## Modifier les menus et les cartes

Tout est défini dans `links.json` : une liste de menus (panneau de gauche), chacun avec ses cartes. Ce fichier n'est plus embarqué dans l'application : il ne sert qu'au premier remplissage de la base. Ensuite, menus et cartes se gèrent depuis l'administration.

```json
{
  "name": "Outils",
  "icon": "code",
  "cards": [
    {
      "title": "CloudGame.fr",
      "description": "Hébergement de serveurs de jeu.",
      "tag": "Hébergement",
      "url": "https://cloudgame.fr",
      "image": "images/cloudgame.png"
    }
  ]
}
```

- **Menu** : `name`, `icon` (le nom d'une icône [Lucide](https://lucide.dev/icons), par exemple `server` ou `gamepad-2` ; l'administration propose une grille pour la choisir) et `cards`. Un menu avec `"all": true` affiche ses propres cartes et celles de tous les autres menus.
- **Carte** : `title` et `url` sont obligatoires ; `description`, `tag`, `image` et `icon` sont facultatifs. Seules les adresses `http://` et `https://` sont acceptées pour `url`.
- **Image** : déposez un fichier dans `images/` (idéalement en 16:9) et indiquez `"image": "images/nom.png"`, ou donnez une adresse `https://`. Sans image, la carte affiche le logo du site, récupéré automatiquement (service d'icônes de Google, puis `favicon.ico` du site), ou à défaut l'initiale du titre. `"icon": "icons/nom.png"` impose un logo.

Un clic sur une carte affiche le site dans l'application, dans une vue isolée qui garde ses connexions d'une fois sur l'autre. Un bouton permet de l'ouvrir dans le navigateur. Certains sites refusent la connexion depuis une application de ce type (connexion Google notamment) : dans ce cas, utilisez ce bouton.

Un menu ou une carte peut aussi porter `"roles": ["staff"]` pour n'être visible que par certains rôles (voir le README de l'API).

Un changement de menus ou de cartes fait dans l'administration est visible au prochain lancement des applications : pas besoin de nouvelle version. Seules les images locales (`images/`, `icons/`) restent embarquées dans l'application ; préférez une adresse `https://` pour une image ajoutée entre deux versions.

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

La commande met à jour `package.json`, crée le commit et le tag `vX.Y.Z`, puis pousse le tout. GitHub Actions compile l'installateur et publie la release ; les apps déjà installées la détectent au lancement ou dans les 5 minutes et affichent un bouton « Mettre à jour » ; le téléchargement ne démarre qu'après validation, puis l'application redémarre.

Une version avec suffixe (`1.0.0-beta.1`) est publiée en **pre-release** ; une version sans suffixe (`1.0.0`) en release normale. Les apps installées en bêta reçoivent les bêtas suivantes et les versions stables ; les apps en version stable ne reçoivent que les versions stables.

**Ne dépassez pas `beta.9`.** GitHub classe les releases d'un même jour par ordre alphabétique : `beta.10` passerait derrière `beta.9` et la mise à jour automatique ne la proposerait pas. Après `beta.9`, passez à la version mineure suivante (`1.1.0-beta.9` → `1.2.0-beta.1`).

Autre possibilité, sans tag : changez la version dans `package.json`, poussez sur `main`, puis lancez le workflow « Release Windows » à la main depuis l'onglet Actions (bouton « Run workflow », branche `main`). La release et son tag sont créés automatiquement.

4. Ramenez `main` dans `dev` : `git checkout dev && git merge main && git push`.

## À savoir

- Le dépôt doit rester **public** : la mise à jour automatique ne lit pas les dépôts privés sans jeton.
- L'installateur n'est pas signé : Windows SmartScreen affiche un avertissement au premier lancement (« Informations complémentaires » puis « Exécuter quand même »). Un certificat de signature de code le supprime.
- L'icône de l'application est `build/icon.ico`, générée à partir de `build/icon.svg`.
