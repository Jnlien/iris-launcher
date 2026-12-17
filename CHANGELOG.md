# Journal des modifications

Toutes les évolutions notables du projet sont notées ici.
Le format suit [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) et les numéros de version suivent [SemVer](https://semver.org/lang/fr/) :
MAJEUR (changement incompatible), MINEUR (nouveauté), CORRECTIF (correction ou changement de liens).

## [Non publié]

## [1.2.0-beta.7] - 2026-12-17

### Ajouté
- Aperçu d'un rôle : dans Administration > Rôles, « Aperçu » affiche l'application telle qu'un compte de ce rôle la voit (menus et cartes verrouillés compris), avec un bandeau « Quitter l'aperçu ». Demande l'API 1.5.0.
- Rôles : couleur de pastille, description et niveau d'accès (un rôle créé peut ouvrir le contenu Premium ou Premium+) ; chaque ligne indique le nombre de comptes, de menus et de cartes ; la fiche d'un rôle liste ses comptes, ses menus et ses cartes réservés.
- La couleur d'un rôle s'affiche sur le compte, en haut de la fenêtre, et dans la liste des comptes.

### Modifié
- Administration, section Comptes refaite : recherche par pseudo, e-mail ou adresse IP, filtres par rôle et par état, lignes compactes avec dernière activité et dernière adresse IP. « Détails » ouvre la fiche du compte : inscription et son adresse IP, dernière connexion, dernière activité, version de l'application, sessions ouvertes, adresses IP vues, autres comptes sur ces adresses, achats, activité récente, et le bouton « Fermer ses sessions ». Demande l'API 1.4.0.

## [1.2.0-beta.6] - 2026-12-17

### Ajouté
- Administration, section Journal : chaque connexion, changement de profil, action d'administration, achat et ouverture de carte y laisse une ligne (date, catégorie, compte, détail, adresse IP). Recherche, filtre par catégorie, arrivée automatique des nouvelles lignes, affichage par tranches de 100. Demande l'API 1.3.0.
- L'application signale au serveur les cartes ouvertes, les liens copiés, son ouverture et les mises à jour lancées.

## [1.2.0-beta.5] - 2026-12-17

### Modifié
- Administration, sections Rôles, Menus et Cartes refaites pour les grands volumes : recherche, lignes compactes, une seule fiche dépliée à la fois (« Modifier »), création par un bouton « Nouveau… ». Cartes : filtre par menu ou tous les menus, filtre par accès, affichage par tranches de 60. Le nombre de cartes d'un menu mène à ses cartes. Les confirmations s'affichent en bas de page et s'effacent seules.

## [1.2.0-beta.4] - 2026-12-17

### Modifié
- Boutons de la fenêtre (réduire, agrandir, fermer) dessinés par l'application, posés sur le fond au lieu du bloc sombre de Windows ; « fermer » passe au rouge au survol.

## [1.2.0-beta.3] - 2026-12-17

### Ajouté
- Mises à jour automatiques : interrupteur dans Mon profil, panneau Application (désactivé par défaut). Quand il est activé et qu'une version est disponible, une annonce en bas à droite laisse 30 secondes, avec « Mettre à jour maintenant » et « Annuler », puis installe la version.

## [1.2.0-beta.2] - 2026-12-17

### Modifié
- Cartes réservées verrouillées : toute la carte est floutée, sans nom, description, étiquette ni image ; seuls le cadenas, le niveau demandé et le bouton « Débloquer » restent lisibles. Avec l'API 1.2.1, ces informations ne sont plus envoyées du tout.
- Ordre des cartes fixe : d'abord les cartes ouvertes à tous, puis les Premium, puis les Premium+ ; dans chaque groupe, l'ordre des menus puis celui réglé dans l'administration.

## [1.2.0-beta.1] - 2026-12-16

### Ajouté
- Cartes réservées : une carte Premium ou Premium+ reste visible par tous les comptes, verrouillée (cadenas, « Réservé Premium »). Un clic mène à la boutique. Son adresse n'est pas envoyée aux comptes qui n'y ont pas droit. Demande l'API 1.2.0.

## [1.1.0-beta.9] - 2026-12-16

### Corrigé
- Pastilles des cartes : une carte réservée par ses rôles (« Visible par » Premium ou Premium+) porte maintenant la bonne pastille, même dans un menu ouvert à tous ; les rôles cochés sur la carte priment sur le niveau de son menu. Demande l'API 1.1.1.

## [1.1.0-beta.8] - 2026-12-16

### Ajouté
- Les cartes d'un menu Premium ou Premium+ portent automatiquement la pastille de leur niveau, dans tous les menus où elles s'affichent.

## [1.1.0-beta.7] - 2026-12-16

### Modifié
- Nouveau design de toute l'application : fond encre violette avec une lueur d'iris, panneau de gauche flottant, cartes teintées selon le site, boutons et champs arrondis, boutique et administration réhabillées.
- Polices Sora (titres) et Figtree (texte), embarquées dans l'application (licence OFL, voir `LICENSE-polices.txt`).
- Le titre d'un menu affiche son nombre de liens.

## [1.1.0-beta.6] - 2026-12-16

### Modifié
- Mises à jour : une version disponible s'annonce par un bouton dans la barre du haut ; la vérification manuelle est dans « Mon profil ». Le bas du panneau de gauche n'affiche plus que le numéro de version.

## [1.1.0-beta.5] - 2026-12-16

### Corrigé
- Administration → Menus : la liste ne s'affichait plus depuis la 1.1.0-beta.4.

## [1.1.0-beta.4] - 2026-12-16

### Ajouté
- Rôles Premium et Premium+ (Premium+ inclut Premium), valables 30 jours.
- Menus réservés Premium ou Premium+ : affichés en violet translucide, visibles par tous mais verrouillés pour les comptes sans le rôle requis.
- Boutique : achat ou prolongation de Premium et Premium+ par PayPal, avec activation du rôle en direct.
- Administration : niveau d'accès de chaque menu, date de fin des rôles, liste des paiements.

### Modifié
- Le bouton Administration est doré, avec un reflet animé.

## [1.1.0-beta.3] - 2026-12-16

### Ajouté
- Choix visuel de l'icône d'un menu : une grille de plus de 2 000 icônes (bibliothèque Lucide) avec recherche, à la place de la liste de dix noms.

## [1.1.0-beta.2] - 2026-12-16

### Ajouté
- Monitoring dans l'administration : état de la liaison application → API, API → base de données et du flux en direct, temps de réponse, version et durée de fonctionnement du serveur.

### Modifié
- Liste des comptes : l'état de connexion est une barre au bord gauche de la ligne, à la place du point.

### Ajouté
- Photos de profil dans l'administration : liste des comptes et tableau de bord.
- Les comptes développeurs définis dans le `.env` du serveur sont affichés comme protégés et ne peuvent pas être modifiés.

### Ajouté
- Icône Iris pour l'application, l'installateur et la fenêtre.
- Bouton « Vérifier les mises à jour ».

### Modifié
- Mises à jour : vérification au lancement puis toutes les 5 minutes ; une nouvelle version est annoncée avec un bouton « Mettre à jour », et rien n'est téléchargé avant validation.

## [1.1.0-beta.1] - 2026-12-16

Même contenu que la 1.0.0-beta.10, republié sous un numéro que GitHub classe correctement : sa liste de
releases trie les versions d'un même jour par ordre alphabétique, ce qui plaçait « beta.10 » derrière « beta.9 »
et empêchait la mise à jour automatique de la proposer.

## [1.0.0-beta.10] - 2026-12-16

### Retiré
- Le dossier `server/` : l'API a maintenant son propre dépôt, `iris-launcher-api`.

### Modifié
- L'administration devient une page à part : le panneau de gauche affiche son propre menu (Tableau de bord, Comptes, Rôles, Menus, Cartes) et un bouton de retour à l'application.

### Ajouté
- Tableau de bord de l'administration : nombre de comptes, comptes en ligne, comptes verrouillés, rôles, menus, cartes, derniers inscrits, dernières connexions et répartition par rôle.
- Indicateur « en ligne » et dernière connexion dans la liste des comptes.

## [1.0.0-beta.9] - 2026-12-16

### Ajouté
- Écran de démarrage : une petite fenêtre avec le logo animé s'affiche pendant le chargement, puis laisse place à l'application.

### Ajouté
- Mises à jour en direct : un menu, une carte ou un rôle modifié dans l'administration apparaît tout de suite chez tous les comptes connectés, sans se reconnecter.
- Verrouillage en direct : un compte verrouillé est bloqué immédiatement, avec une fenêtre qui l'en informe.

### Modifié
- « Désactivé » devient « Verrouillé » dans l'administration des comptes.

## [1.0.0-beta.8] - 2026-12-16

### Ajouté
- Administration dans l'application, réservée au rôle Développeur : comptes (rôle, désactivation), rôles (création, renommage, suppression), menus du panneau de gauche et cartes.

### Modifié
- Le rôle « admin » devient « Développeur ».
- `links.json` ne sert plus qu'au premier remplissage de la base : menus et cartes se gèrent ensuite depuis l'administration.

### Modifié
- Barre du haut repensée : recherche (raccourci Ctrl+K) et compte avec photo, pseudo et rôle sur une seule ligne.
- Barres de défilement fines et arrondies.

## [1.0.0-beta.7] - 2026-12-16

### Ajouté
- Page « Mon profil » : pseudo, photo de profil, e-mail, mot de passe, déconnexion.
- Les pseudos acceptent les caractères spéciaux et les lettres de toutes langues.

### Modifié
- Le compte connecté s'affiche dans une barre en haut de l'application, avec sa photo.

## [1.0.0-beta.6] - 2026-12-16

### Ajouté
- Comptes : connexion obligatoire, inscription depuis l'application, déconnexion.
- Menus et cartes selon le rôle du compte.
- API Node.js et schéma MariaDB dans `server/`.

### Modifié
- Les menus et cartes ne sont plus embarqués dans l'application : ils viennent de la base, via l'API.

## [1.0.0-beta.5] - 2026-12-15

### Ajouté
- Un clic sur une carte affiche le site directement dans l'application (retour, suivant, recharger, ouverture dans le navigateur).
- Carte OSINT Framework dans Accueil.

## [1.0.0-beta.4] - 2026-12-15

### Modifié
- Nouvelle interface sombre : menus prédéfinis à gauche, cartes avec image, description, étiquette et lien à droite.
- `links.json` décrit maintenant des menus contenant des cartes.

### Ajouté
- Recherche dans les cartes du menu affiché.
- Bouton pour copier le lien d'une carte.

## [1.0.0-beta.3] - 2026-12-15

### Modifié
- Barre de titre intégrée au thème de l'application (clair ou sombre).

## [1.0.0-beta.2] - 2026-12-15

### Ajouté
- Logo de chaque site sur son bouton (récupéré automatiquement, ou défini avec `icon` dans `links.json`).

## [1.0.0-beta.1] - 2026-12-15

Première version publique, en pre-release.

### Ajouté
- Grille de boutons ouvrant les liens définis dans `links.json`.
- Numéro de version affiché en bas de la fenêtre.
- Mise à jour automatique depuis les releases GitHub.
