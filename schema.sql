-- ============================================================
-- SCHEMA SQL — DIY Tracker ESTIA 2026
-- ============================================================

CREATE DATABASE IF NOT EXISTS tai_jonathan_elies_v2
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE tai_jonathan_elies_v2;

CREATE TABLE IF NOT EXISTS categories (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nom        VARCHAR(100) NOT NULL,
  icone      VARCHAR(50)  DEFAULT 'fa-tools',
  created_at DATETIME     DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS utilisateurs (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nom        VARCHAR(100) NOT NULL,
  email      VARCHAR(150) NOT NULL UNIQUE,
  password   VARCHAR(255) NOT NULL,
  role       ENUM('admin','manager','user') NOT NULL DEFAULT 'user',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS projets (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  titre        VARCHAR(200) NOT NULL,
  description  TEXT,
  statut       ENUM('idee','en_cours','termine','pause') NOT NULL DEFAULT 'idee',
  auteur_id    INT UNSIGNED NOT NULL,
  categorie_id INT UNSIGNED DEFAULT NULL,
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (auteur_id)    REFERENCES utilisateurs(id) ON DELETE CASCADE,
  FOREIGN KEY (categorie_id) REFERENCES categories(id)   ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS etapes (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  projet_id    INT UNSIGNED NOT NULL,
  titre        VARCHAR(200) NOT NULL,
  description  TEXT,
  est_terminee TINYINT(1)   NOT NULL DEFAULT 0,
  ordre        INT UNSIGNED NOT NULL DEFAULT 0,
  created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (projet_id) REFERENCES projets(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS materiaux (
  id        INT UNSIGNED  AUTO_INCREMENT PRIMARY KEY,
  projet_id INT UNSIGNED  NOT NULL,
  nom       VARCHAR(200)  NOT NULL,
  quantite  DECIMAL(10,2) NOT NULL DEFAULT 1,
  unite     VARCHAR(30)   DEFAULT 'pièce',
  prix      DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (projet_id) REFERENCES projets(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS commentaires (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  projet_id  INT UNSIGNED NOT NULL,
  user_id    INT UNSIGNED NOT NULL,
  contenu    TEXT         NOT NULL,
  created_at DATETIME     DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (projet_id) REFERENCES projets(id)      ON DELETE CASCADE,
  FOREIGN KEY (user_id)   REFERENCES utilisateurs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    INT UNSIGNED NOT NULL,
  type       ENUM('commentaire','etape','projet_modifie','projet_supprime','admin_action') NOT NULL,
  titre      VARCHAR(200) NOT NULL,
  message    TEXT         NOT NULL,
  lien       VARCHAR(255) DEFAULT NULL,
  est_lue    TINYINT(1)   NOT NULL DEFAULT 0,
  created_at DATETIME     DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES utilisateurs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS membres_projet (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  projet_id  INT UNSIGNED NOT NULL,
  user_id    INT UNSIGNED NOT NULL,
  statut     ENUM('pending','accepted') NOT NULL DEFAULT 'pending',
  invite_par INT UNSIGNED DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_membre (projet_id, user_id),
  FOREIGN KEY (projet_id)  REFERENCES projets(id)      ON DELETE CASCADE,
  FOREIGN KEY (user_id)    REFERENCES utilisateurs(id) ON DELETE CASCADE,
  FOREIGN KEY (invite_par) REFERENCES utilisateurs(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================
-- DONNÉES DE DÉMONSTRATION
-- Mot de passe : "password" pour tous
-- ============================================================

INSERT INTO categories (nom, icone) VALUES
  ('Menuiserie',   'fa-hammer'),
  ('Électronique', 'fa-bolt'),
  ('Couture',      'fa-scissors'),
  ('Jardinage',    'fa-seedling'),
  ('Peinture',     'fa-paint-brush'),
  ('Impression 3D','fa-cube');

INSERT INTO utilisateurs (nom, email, password, role) VALUES
  ('Admin ESTIA', 'admin@estia.fr',
   '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin'),
  ('Alice Martin', 'alice@estia.fr',
   '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'user'),
  ('Bob Dupont', 'bob@estia.fr',
   '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'manager');

INSERT INTO projets (titre, description, statut, auteur_id, categorie_id) VALUES
  ('Table basse en palettes', 'Fabrication d\'une table basse rustique.', 'en_cours', 2, 1),
  ('Lampe Arduino RGB', 'Lampe connectée avec LEDs RGB adressables.', 'termine', 3, 2),
  ('Jardinière suspendue', 'Jardinière verticale pour le balcon.', 'idee', 2, 4);

INSERT INTO etapes (projet_id, titre, est_terminee, ordre) VALUES
  (1,'Récupérer les palettes',1,1),(1,'Poncer et désinfecter',1,2),
  (1,'Découpe et assemblage',0,3),(1,'Finition et vernis',0,4),
  (2,'Commander les composants',1,1),(2,'Câblage du circuit',1,2),
  (2,'Programmation Arduino',1,3),(2,'Impression boîtier',1,4);

INSERT INTO materiaux (projet_id, nom, quantite, unite, prix) VALUES
  (1,'Palettes bois',3,'pièce',0.00),(1,'Vis 4x40mm',50,'pièce',3.50),
  (1,'Vernis mat',1,'pot',12.90),(2,'Arduino Nano',1,'pièce',8.99),
  (2,'LEDs WS2812B x60',1,'strip',14.50),(2,'Alimentation 5V 3A',1,'pièce',9.99);
