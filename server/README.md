# API d'Iris Launcher

Petit serveur Node.js placé entre l'application et la base MariaDB. Il gère les comptes (inscription, connexion, sessions) et envoie à chaque compte les menus et cartes que son rôle a le droit de voir.

L'application ne parle jamais directement à MariaDB : le mot de passe de la base reste sur le serveur.

## Installation

Il faut Node.js 20.12 ou plus récent et une base MariaDB.

1. Créez la base et son utilisateur (dans MariaDB, en remplaçant le mot de passe) :

```sql
CREATE DATABASE iris_launcher CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'iris'@'localhost' IDENTIFIED BY 'UN_MOT_DE_PASSE_LONG';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, REFERENCES ON iris_launcher.* TO 'iris'@'localhost';
```

2. Dans ce dossier `server/` :

```
cp .env.example .env      # puis remplissez DB_PASSWORD et le reste
npm install
npm start
```

Les tables sont créées au premier démarrage (voir `schema.sql`).

3. Envoyez vos menus et cartes dans la base :

```
npm run import-links
```

Cette commande remplace tous les menus et cartes de la base par ceux du fichier `links.json`. L'API fait la même chose toute seule à chaque démarrage (`IMPORT_LINKS=0` dans `.env` pour l'en empêcher) : `links.json` reste la source, et une modification faite directement dans les tables `menus` et `cards` serait écrasée au redémarrage suivant. Les applications voient le changement à leur prochain lancement, sans nouvelle version.

## Installation sur un serveur Node.js Pterodactyl

1. Envoyez à la racine du serveur le contenu de ce dossier `server/` (sans `node_modules`) et le fichier `links.json` du dépôt.
2. Créez une base dans l'onglet « Bases de données » du panel.
3. Copiez `.env.example` en `.env` et renseignez `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` et `DB_NAME` avec les valeurs affichées par le panel. Laissez `PORT` commenté : l'API écoute sur le port attribué au serveur.
4. Réglez le fichier de démarrage sur `src/index.js`, puis démarrez.

Sans terminal, tout passe par les fichiers et un redémarrage : modifiez `links.json` pour changer les cartes, et `ADMIN_USERS` dans `.env` pour nommer un administrateur.

## HTTPS

L'application n'accepte qu'une adresse en `https://`. Placez l'API derrière votre Apache, sur un sous-domaine avec certificat, par exemple :

```apache
<VirtualHost *:443>
    ServerName api.exemple.fr
    # … directives SSL …
    ProxyPreserveHost On
    ProxyPass        / http://127.0.0.1:3000/
    ProxyPassReverse / http://127.0.0.1:3000/
    RequestHeader set X-Forwarded-Proto "https"
</VirtualHost>
```

Avec Nginx, l'équivalent est un bloc `location /` avec `proxy_pass http://127.0.0.1:3000;` et les en-têtes `X-Forwarded-For` et `X-Forwarded-Proto`. Prévoyez `client_max_body_size 512k;` : l'envoi d'une photo de profil dépasse la limite d'une requête ordinaire.

Modules nécessaires : `proxy`, `proxy_http`, `headers`. Gardez `TRUST_PROXY=1` dans `.env` et n'ouvrez pas le port 3000 vers l'extérieur.

Indiquez ensuite l'adresse dans `app.config.json`, à la racine du dépôt (`"api": "https://api.exemple.fr"`), puis publiez une nouvelle version de l'application.

## Rôles

Chaque nouveau compte a le rôle `membre`. Pour nommer un administrateur sans terminal, ajoutez son pseudo à `ADMIN_USERS` dans `.env` une fois le compte créé, puis redémarrez l'API. Avec un terminal :

```
npm run set-role -- julien admin
```

Dans `links.json`, un menu ou une carte peut porter `"roles": ["staff", "modo"]` : seuls ces rôles (et `admin`, qui voit tout) le reçoivent. Sans `roles`, tous les comptes le voient. Le filtrage est fait par le serveur : une carte réservée n'est jamais envoyée aux autres comptes.

## Adresses de l'API

| Méthode | Adresse | Rôle |
| --- | --- | --- |
| POST | `/auth/register` | Crée un compte (`username`, `email`, `password`) et le connecte |
| POST | `/auth/login` | Connecte (`identifier` = pseudo ou e-mail, `password`) |
| POST | `/auth/logout` | Ferme la session courante |
| GET | `/me` | Compte connecté |
| PATCH | `/me` | Modifie le pseudo et la photo de profil (`username`, `avatar`) |
| POST | `/me/security` | Modifie l'e-mail et le mot de passe (`currentPassword` obligatoire) |
| GET | `/catalog` | Menus et cartes visibles par le compte connecté |
| GET | `/health` | Vérifie que l'API répond |

`/auth/logout`, `/me`, `/me/security` et `/catalog` demandent l'en-tête `Authorization: Bearer <jeton>`, avec le jeton reçu à la connexion.

## Sécurité

- Mots de passe : seule une empreinte scrypt salée est stockée.
- Sessions : la base ne garde que l'empreinte du jeton ; il expire après `SESSION_DAYS` jours.
- Connexion et inscription sont limitées à 20 essais par quart d'heure et par adresse IP.
- Photos de profil : réduites à 256 px par l'application, stockées dans la table `avatars`, 200 Ko au maximum, JPEG, PNG ou WebP uniquement.
- Changer de mot de passe ferme toutes les autres sessions du compte.
- Pas encore de vérification d'e-mail ni de « mot de passe oublié » : pour dépanner un compte, il faut passer par la base.

## Essayer sans base

`DB_DRIVER=memory npm start` lance l'API avec des données en mémoire, perdues à l'arrêt, et les cartes du `links.json`. Côté application : `IRIS_API=http://127.0.0.1:3000 npm start` (uniquement en développement).
