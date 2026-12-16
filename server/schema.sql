-- Schéma de la base d'Iris Launcher (MariaDB).
-- L'API crée ces tables toute seule au démarrage si elles n'existent pas ;
-- ce fichier sert de référence et permet de les créer à la main.

CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username      VARCHAR(24)  NOT NULL,
  email         VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(32)  NOT NULL DEFAULT 'membre',
  disabled      TINYINT(1)   NOT NULL DEFAULT 0,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login_at DATETIME     NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sessions (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED    NOT NULL,
  token_hash CHAR(64)        NOT NULL,
  created_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME        NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sessions_token (token_hash),
  KEY ix_sessions_expires (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- roles : liste de rôles séparés par des virgules ("admin,staff").
-- NULL ou vide = visible par tous les comptes. Le rôle "admin" voit toujours tout.
CREATE TABLE IF NOT EXISTS menus (
  id       INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name     VARCHAR(64)  NOT NULL,
  icon     VARCHAR(32)  NOT NULL DEFAULT 'link',
  show_all TINYINT(1)   NOT NULL DEFAULT 0,
  roles    VARCHAR(255) NULL,
  position INT          NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cards (
  id          INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  menu_id     INT UNSIGNED  NOT NULL,
  title       VARCHAR(120)  NOT NULL,
  description VARCHAR(255)  NOT NULL DEFAULT '',
  tag         VARCHAR(48)   NOT NULL DEFAULT '',
  url         VARCHAR(2048) NOT NULL,
  image       VARCHAR(512)  NULL,
  icon        VARCHAR(512)  NULL,
  roles       VARCHAR(255)  NULL,
  position    INT           NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY ix_cards_menu (menu_id, position),
  CONSTRAINT fk_cards_menu FOREIGN KEY (menu_id) REFERENCES menus (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Photo de profil : une image par compte, réduite par l'application avant l'envoi.
CREATE TABLE IF NOT EXISTS avatars (
  user_id    INT UNSIGNED NOT NULL,
  mime       VARCHAR(32)  NOT NULL,
  data       MEDIUMBLOB   NOT NULL,
  updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_avatars_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Rôles : « developpeur » voit tout et accède à l'administration ; « membre » est le rôle des nouveaux comptes.
-- Ces deux rôles sont créés par l'API au démarrage et ne peuvent pas être supprimés.
CREATE TABLE IF NOT EXISTS roles (
  slug       VARCHAR(32) NOT NULL,
  name       VARCHAR(48) NOT NULL,
  created_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
