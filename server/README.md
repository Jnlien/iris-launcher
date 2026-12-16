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

Cette commande remplace tous les menus et cartes de la base par ceux du fichier `links.json`. Au démarrage, l'API ne fait cet import que si la base ne contient aucun menu ; ensuite, menus et cartes se gèrent depuis l'administration de l'application.

## Installation sur un serveur Node.js Pterodactyl

1. Envoyez à la racine du serveur le contenu de ce dossier `server/` (sans `node_modules`) et le fichier `links.json` du dépôt.
2. Créez une base dans l'onglet « Bases de données » du panel.
3. Copiez `.env.example` en `.env` et renseignez `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` et `DB_NAME` avec les valeurs affichées par le panel. Laissez `PORT` commenté : l'API écoute sur le port attribué au serveur.
4. Réglez le fichier de démarrage sur `src/index.js`, puis démarrez.

Sans terminal, le premier développeur se nomme avec `DEV_USERS` dans `.env` et un redémarrage ; tout le reste se gère depuis l'administration de l'application.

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

## Rôles et administration

Chaque nouveau compte a le rôle `membre`. Le rôle `developpeur` voit tous les menus et cartes et accède à l'administration de l'application : comptes, rôles, menus et cartes s'y gèrent sans toucher au serveur.

Pour nommer le premier développeur, créez le compte depuis l'application, ajoutez son pseudo à `DEV_USERS` dans `.env`, puis redémarrez l'API (l'ancien nom `ADMIN_USERS` est encore accepté). Avec un terminal : `npm run set-role -- pseudo developpeur`. Les suivants se nomment depuis l'administration.

- Un menu ou une carte sans rôle coché est visible par tous les comptes.
- Supprimer un rôle remet ses comptes en `membre`. Un menu ou une carte qui n'était visible que par ce rôle devient réservé aux développeurs.
- On ne peut pas retirer son propre accès développeur, ni désactiver le dernier développeur.
- `links.json` n'est importé qu'au démarrage d'une base sans aucun menu. Ensuite, la base fait foi.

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
| … | `/admin/…` | Administration (rôle `developpeur` uniquement) : `roles`, `users`, `menus`, `cards` |
| GET | `/events` | Flux en direct (Server-Sent Events) : signale les changements de menus, de cartes, de rôle et le verrouillage du compte |
| GET | `/health` | Vérifie que l'API répond |

`/auth/logout`, `/me`, `/me/security`, `/catalog` et `/events` demandent l'en-tête `Authorization: Bearer <jeton>`, avec le jeton reçu à la connexion.

## Mises à jour en direct

Chaque application ouverte garde une connexion sur `/events`. Quand un développeur modifie un menu, une carte ou un rôle, toutes les applications rechargent leur contenu dans la seconde. Quand un compte est verrouillé, son application est bloquée tout de suite.

L'API envoie l'en-tête `X-Accel-Buffering: no` et un signal toutes les 20 secondes : avec Nginx, aucun réglage supplémentaire n'est nécessaire. Si la connexion se coupe, l'application la rouvre seule et se resynchronise.

## Sécurité

- Mots de passe : seule une empreinte scrypt salée est stockée.
- Sessions : la base ne garde que l'empreinte du jeton ; il expire après `SESSION_DAYS` jours.
- Connexion et inscription sont limitées à 20 essais par quart d'heure et par adresse IP.
- Photos de profil : réduites à 256 px par l'application, stockées dans la table `avatars`, 200 Ko au maximum, JPEG, PNG ou WebP uniquement.
- Changer de mot de passe ferme toutes les autres sessions du compte.
- Pas encore de vérification d'e-mail ni de « mot de passe oublié » : pour dépanner un compte, il faut passer par la base.

## Essayer sans base

`DB_DRIVER=memory npm start` lance l'API avec des données en mémoire, perdues à l'arrêt, et les cartes du `links.json`. Côté application : `IRIS_API=http://127.0.0.1:3000 npm start` (uniquement en développement).
