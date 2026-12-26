-- AquaSentinelle CI : schéma PostgreSQL + PostGIS (v3).
-- Idempotent : rejoué à chaque démarrage de l'API, il ne détruit rien.
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS zone (
  id            text PRIMARY KEY,
  nom           text NOT NULL,
  contour       geometry(MultiPolygon, 4326),
  centre        geometry(Point, 4326) NOT NULL,
  langue        text NOT NULL DEFAULT 'fr',
  telegram_chat text                               -- canal public de la zone (optionnel)
);

-- Point de contrôle : identifiant peint + QR, position fixe connue
CREATE TABLE IF NOT EXISTS point_controle (
  id            text PRIMARY KEY,                -- ex. ATT-023
  zone_id       text NOT NULL REFERENCES zone(id),
  position      geometry(Point, 4326) NOT NULL,
  description   text,                            -- repère peint, accès, tronçon
  actif         boolean NOT NULL DEFAULT true,
  demo          boolean NOT NULL DEFAULT false,  -- point fictif de démonstration
  cree_le       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS relais (
  id              serial PRIMARY KEY,
  zone_id         text REFERENCES zone(id),
  pseudo          text NOT NULL,
  contact_chiffre bytea,                          -- jamais en clair
  contact_empreinte text UNIQUE,                  -- HMAC du contact, pour retrouver un relais sans déchiffrer
  telegram_id     text UNIQUE,
  fiabilite       real NOT NULL DEFAULT 0.5,      -- 0 à 1, mise à jour par recoupement
  nb_observations integer NOT NULL DEFAULT 0,
  nb_confirmees   integer NOT NULL DEFAULT 0,
  nb_rejetees     integer NOT NULL DEFAULT 0,
  consentement    boolean NOT NULL DEFAULT false,
  cree_le         timestamptz NOT NULL DEFAULT now()
);

-- Observation : une photo cadrée sur le repère + 2 ou 3 réponses
CREATE TABLE IF NOT EXISTS observation (
  id               bigserial PRIMARY KEY,
  point_id         text NOT NULL REFERENCES point_controle(id),
  relais_id        integer REFERENCES relais(id),
  source           text NOT NULL DEFAULT 'relais' CHECK (source IN ('relais','operateur','capteur','demo')),
  recu_le          timestamptz NOT NULL DEFAULT now(),  -- horodatage du SERVEUR
  photo_chemin     text,
  eau_stagnante    boolean,
  dechets_visibles boolean,
  avis_relais      text CHECK (avis_relais IN ('propre','partiel','bouche')),
  classe_ia        text CHECK (classe_ia IN ('propre','partiel','bouche')),
  confiance_ia     real,
  classe           text CHECK (classe IN ('propre','partiel','bouche')),  -- classe retenue
  statut           text NOT NULL DEFAULT 'a_valider'
                   CHECK (statut IN ('a_valider','valide','rejete')),
  motif            text,                                 -- pourquoi validé / rejeté
  valide_par       text,
  valide_le        timestamptz
);
CREATE INDEX IF NOT EXISTS observation_point_idx ON observation (point_id, recu_le DESC);

-- Second regard d'un modèle de vision (Ollama, Gemma 4) sur les photos des points de contrôle
ALTER TABLE observation ADD COLUMN IF NOT EXISTS modele_ia text;
ALTER TABLE observation ADD COLUMN IF NOT EXISTS obstruction_pct_ia integer;
ALTER TABLE observation ADD COLUMN IF NOT EXISTS justification_ia text;
ALTER TABLE observation ADD COLUMN IF NOT EXISTS est_caniveau_ia boolean;
ALTER TABLE observation ADD COLUMN IF NOT EXISTS personne_visible_ia boolean;
ALTER TABLE observation ADD COLUMN IF NOT EXISTS ia_analyse_le timestamptz;
ALTER TABLE observation ADD COLUMN IF NOT EXISTS ia_tentatives integer NOT NULL DEFAULT 0;
-- Traçabilité d'une décision humaine, pour l'annuler exactement (DEC-26) : état d'avant la décision
ALTER TABLE observation ADD COLUMN IF NOT EXISTS classe_avant_decision text;
ALTER TABLE observation ADD COLUMN IF NOT EXISTS motif_avant_decision text;

-- Étiquetage à deux personnes pour constituer le jeu de photos (S24)
CREATE TABLE IF NOT EXISTS etiquette (
  observation_id bigint NOT NULL REFERENCES observation(id),
  etiqueteur     text NOT NULL,
  classe         text NOT NULL CHECK (classe IN ('propre','partiel','bouche','inutilisable')),
  le             timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (observation_id, etiqueteur)
);

CREATE TABLE IF NOT EXISTS mesure_pluie (
  id          bigserial PRIMARY KEY,
  zone_id     text NOT NULL REFERENCES zone(id),
  source      text NOT NULL,                      -- chirps_max, openmeteo, prevision_max, simulation...
  jour        date NOT NULL,
  pluie_mm    real NOT NULL,
  recu_le     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (zone_id, source, jour)
);

-- Relevés des pluviomètres de quartier tenus par les relais (pluviomètre gradué, relevé le matin)
CREATE TABLE IF NOT EXISTS releve_pluviometre (
  id          bigserial PRIMARY KEY,
  zone_id     text NOT NULL REFERENCES zone(id),
  relais_id   integer REFERENCES relais(id),
  jour        date NOT NULL,                      -- jour du relevé (pluie des 24 h précédentes)
  pluie_mm    real NOT NULL CHECK (pluie_mm >= 0 AND pluie_mm <= 400),
  recu_le     timestamptz NOT NULL DEFAULT now(),
  statut      text NOT NULL DEFAULT 'a_valider' CHECK (statut IN ('a_valider','valide','rejete')),
  motif       text,
  valide_par  text
);
CREATE INDEX IF NOT EXISTS releve_zone_jour_idx ON releve_pluviometre (zone_id, jour);
-- Moment de la décision et motif d'avant (annulation exacte, DEC-26)
ALTER TABLE releve_pluviometre ADD COLUMN IF NOT EXISTS decide_le timestamptz;
ALTER TABLE releve_pluviometre ADD COLUMN IF NOT EXISTS motif_avant_decision text;

-- Crues de fleuves : une station virtuelle par zone fluviale (cellule GloFAS), seuils issus de 40 ans de débits
CREATE TABLE IF NOT EXISTS riviere (
  zone_id       text PRIMARY KEY REFERENCES zone(id),
  nom           text NOT NULL,
  position      geometry(Point, 4326) NOT NULL,
  seuil_orange  real,                               -- crue annuelle : quantile 20 pour cent des maxima annuels (m³/s), pas de signe pourcent ici (lu comme paramètre)
  seuil_rouge   real,                               -- crue de période de retour 5 ans (m³/s)
  calibre_le    timestamptz
);

-- Débit journalier (m³/s) : prévision GloFAS (prevision = true) ou réanalyse (false)
CREATE TABLE IF NOT EXISTS mesure_debit (
  zone_id     text NOT NULL REFERENCES zone(id),
  jour        date NOT NULL,
  prevision   boolean NOT NULL,
  debit_m3s   real NOT NULL,
  recu_le     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (zone_id, jour, prevision)
);

ALTER TABLE zone ADD COLUMN IF NOT EXISTS region text;
ALTER TABLE zone ADD COLUMN IF NOT EXISTS type text NOT NULL DEFAULT 'urbaine';

-- Signalement libre d'un habitant, n'importe où : route inondée, endroit dangereux, caniveau hors point peint
CREATE TABLE IF NOT EXISTS signalement (
  id            bigserial PRIMARY KEY,
  type          text NOT NULL CHECK (type IN ('route_inondee','zone_inondee','danger','caniveau','autre')),
  description   text,
  position      geometry(Point, 4326) NOT NULL,
  precision_m   real,                               -- précision GPS annoncée par le téléphone
  zone_id       text REFERENCES zone(id),           -- zone la plus proche (calculée)
  photo_chemin  text,
  relais_id     integer REFERENCES relais(id),
  recu_le       timestamptz NOT NULL DEFAULT now(),
  expire_le     timestamptz NOT NULL,               -- une inondation signalée n'est plus affichée après 48 h
  statut        text NOT NULL DEFAULT 'a_valider' CHECK (statut IN ('a_valider','valide','rejete','resolu')),
  motif         text,
  valide_par    text
);
CREATE INDEX IF NOT EXISTS signalement_position_idx ON signalement USING gist (position);
-- Moment de la décision et état d'avant (« résolu » peut suivre « validé ») : annulation exacte (DEC-26)
ALTER TABLE signalement ADD COLUMN IF NOT EXISTS decide_le timestamptz;
ALTER TABLE signalement ADD COLUMN IF NOT EXISTS statut_avant_decision text;
ALTER TABLE signalement ADD COLUMN IF NOT EXISTS valide_par_avant_decision text;
ALTER TABLE signalement ADD COLUMN IF NOT EXISTS motif_avant_decision text;
ALTER TABLE signalement ADD COLUMN IF NOT EXISTS decide_le_avant_decision timestamptz;

-- Lieux sûrs : sites de regroupement, écoles, mairies… saisis par les opérateurs
CREATE TABLE IF NOT EXISTS lieu_sur (
  id          serial PRIMARY KEY,
  nom         text NOT NULL,
  type        text NOT NULL CHECK (type IN ('regroupement','ecole','mairie','sante','lieu_de_culte','autre')),
  zone_id     text REFERENCES zone(id),
  position    geometry(Point, 4326) NOT NULL,
  capacite    integer,
  description text,
  demo        boolean NOT NULL DEFAULT false,
  actif       boolean NOT NULL DEFAULT true,
  cree_le     timestamptz NOT NULL DEFAULT now()
);

-- Demande d'aide d'urgence : NE REMPLACE PAS le 180. Transmise aux opérateurs qui la relaient aux secours.
CREATE TABLE IF NOT EXISTS demande_aide (
  id            bigserial PRIMARY KEY,
  jeton         text UNIQUE NOT NULL,               -- permet au demandeur de suivre sa demande sans compte
  situation     text NOT NULL CHECK (situation IN ('eau_monte','bloque','blesse','glissement','autre')),
  nb_personnes  integer,
  description   text,
  position      geometry(Point, 4326),
  precision_m   real,
  lieu_texte    text,                               -- si pas de GPS : quartier, repère
  contact_chiffre bytea,
  zone_id       text REFERENCES zone(id),
  recu_le       timestamptz NOT NULL DEFAULT now(),
  statut        text NOT NULL DEFAULT 'recue' CHECK (statut IN ('recue','transmise','traitee','close')),
  traite_par    text,
  note          text,
  maj_le        timestamptz NOT NULL DEFAULT now()
);

-- Capteurs de niveau d'eau (option IoT) : une clé d'API par appareil, l'heure est celle du serveur
CREATE TABLE IF NOT EXISTS capteur (
  id            text PRIMARY KEY,                   -- ex. CAP-ATT-01
  nom           text NOT NULL,
  zone_id       text NOT NULL REFERENCES zone(id),
  position      geometry(Point, 4326) NOT NULL,
  cle_hash      text NOT NULL,
  seuil_orange_cm real NOT NULL,
  seuil_rouge_cm  real NOT NULL,
  simule        boolean NOT NULL DEFAULT false,
  actif         boolean NOT NULL DEFAULT true,
  dernier_signal timestamptz,
  cree_le       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS mesure_niveau (
  id          bigserial PRIMARY KEY,
  capteur_id  text NOT NULL REFERENCES capteur(id),
  le          timestamptz NOT NULL DEFAULT now(),
  niveau_cm   real NOT NULL,
  batterie_v  real
);
CREATE INDEX IF NOT EXISTS mesure_niveau_idx ON mesure_niveau (capteur_id, le DESC);

CREATE TABLE IF NOT EXISTS score_risque (
  id          bigserial PRIMARY KEY,
  zone_id     text NOT NULL REFERENCES zone(id),
  calcule_le  timestamptz NOT NULL DEFAULT now(),
  niveau      text NOT NULL CHECK (niveau IN ('vert','orange','rouge')),
  pluie_24h_mm real NOT NULL,
  source      text NOT NULL DEFAULT 'prevision',
  entrees     jsonb NOT NULL,                     -- explicabilité
  version_regles text NOT NULL
);
CREATE INDEX IF NOT EXISTS score_zone_idx ON score_risque (zone_id, calcule_le DESC);

-- Dernier niveau annoncé par zone (mémoire de la règle « envoyer seulement sur changement »)
CREATE TABLE IF NOT EXISTS etat_zone (
  zone_id     text PRIMARY KEY REFERENCES zone(id),
  niveau      text NOT NULL CHECK (niveau IN ('vert','orange','rouge')),
  maj_le      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS abonne (
  id          serial PRIMARY KEY,
  zone_id     text NOT NULL REFERENCES zone(id),
  contact_chiffre bytea NOT NULL,
  contact_empreinte text NOT NULL,
  canal       text NOT NULL CHECK (canal IN ('telegram','sms','whatsapp','voix','console')),
  langue      text NOT NULL DEFAULT 'fr',
  consentement_le timestamptz NOT NULL,
  actif       boolean NOT NULL DEFAULT true,
  desabonne_le timestamptz,
  UNIQUE (zone_id, canal, contact_empreinte)
);

CREATE TABLE IF NOT EXISTS alerte (
  id          bigserial PRIMARY KEY,
  zone_id     text NOT NULL REFERENCES zone(id),
  score_id    bigint REFERENCES score_risque(id),
  niveau      text NOT NULL,
  texte       text NOT NULL,
  statut      text NOT NULL DEFAULT 'envoyee'
              CHECK (statut IN ('en_attente','escaladee','envoyee','rejetee','annulee')),
  cree_le     timestamptz NOT NULL DEFAULT now(),
  validee_par text,                               -- obligatoire avant tout envoi rouge
  validee_le  timestamptz,
  escaladee_le timestamptz,
  envoyee_le  timestamptz,
  nb_destinataires integer,
  latence_ms  integer                             -- du calcul du score au dernier envoi réussi
);

-- Journal de chaque envoi, avec son statut de livraison (S17)
CREATE TABLE IF NOT EXISTS envoi (
  id          bigserial PRIMARY KEY,
  alerte_id   bigint NOT NULL REFERENCES alerte(id),
  abonne_id   integer REFERENCES abonne(id),
  canal       text NOT NULL,
  statut      text NOT NULL CHECK (statut IN ('ok','echec','bloque_doublon','bloque_plafond')),
  detail      text,
  le          timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS operateur (
  id          serial PRIMARY KEY,
  identifiant text UNIQUE NOT NULL,
  nom         text NOT NULL,
  mot_de_passe_hash text NOT NULL,
  role        text NOT NULL DEFAULT 'operateur' CHECK (role IN ('admin','operateur')),
  telegram_chat text,                             -- pour l'escalade des alertes rouges
  actif       boolean NOT NULL DEFAULT true,
  cree_le     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS journal (
  id    bigserial PRIMARY KEY,
  le    timestamptz NOT NULL DEFAULT now(),
  type  text NOT NULL,                            -- collecte, score, alerte, escalade, erreur...
  message text NOT NULL
);

-- Statut courant d'un point : dernière observation validée ; périmé après 30 jours
CREATE OR REPLACE VIEW statut_point AS
SELECT p.id AS point_id, p.zone_id, p.demo,
       ST_Y(p.position) AS lat, ST_X(p.position) AS lon, p.description,
       o.classe, o.recu_le, o.photo_chemin,
       CASE WHEN o.recu_le IS NULL THEN true
            ELSE (now() - o.recu_le) > interval '30 days' END AS perime
FROM point_controle p
LEFT JOIN LATERAL (
  SELECT classe, recu_le, photo_chemin FROM observation
  WHERE point_id = p.id AND statut = 'valide'
  ORDER BY recu_le DESC LIMIT 1
) o ON true
WHERE p.actif;

-- =====================================================================================================
-- Recadrage « prévention » (T17) : carte des zones à risque v0 du géomaticien, 13 communes du District.
-- Ces tables sont rechargées en bloc par scripts/importer_carte_v0.py (une version de carte à la fois).
-- Niveaux de susceptibilité : tres_eleve / eleve / faible. Une susceptibilité n'est pas une prévision.
-- =====================================================================================================

-- Métadonnées de chaque couche importée : source, licence, date, et VALIDATION (T55) encore à faire
CREATE TABLE IF NOT EXISTS couche_carte (
  nom           text PRIMARY KEY,                 -- communes, batiments, carreaux_100m...
  version       text NOT NULL,                    -- v0, v1...
  sources       text NOT NULL,
  licence       text NOT NULL,
  date_donnees  text NOT NULL,                    -- date des données d'origine, affichée sur la carte
  valide        boolean NOT NULL DEFAULT false,   -- false tant que la validation (T55) n'est pas faite
  nb_objets     integer NOT NULL,
  empreinte     text NOT NULL,                    -- SHA-256 des fichiers importés (reproductibilité)
  importe_le    timestamptz NOT NULL DEFAULT now()
);

-- Résultat de la validation de la carte (T55), écrit par scripts/valider_carte_t55.py.
-- Il est en base et non dans le code parce qu'aucune valeur numérique ne doit être écrite en dur
-- dans l'applicatif : la page, l'API et les exports lisent ce que le calcul a produit, à sa date.
-- Les lignes couvrent toutes les variantes du protocole ; l'application affiche la variante de
-- référence (positions distinctes, part la plus élevée entre carreaux superposés, seuil 50).
CREATE TABLE IF NOT EXISTS validation_carte (
  aleas            text NOT NULL,          -- ensemble, inondation, glissement
  seuil            smallint NOT NULL,      -- part_risque_pct à partir de laquelle un carreau est dit à risque
  base             text NOT NULL,          -- 'positions distinctes' ou 'observations'
  agregat          text NOT NULL,          -- max ou min entre carreaux superposés (100 m et 250 m)
  n                integer NOT NULL,
  detectees        integer NOT NULL,
  aire_a_risque    real NOT NULL,          -- le dénominateur, sans lequel la détection ne veut rien dire
  detection        real NOT NULL,
  non_detection    real NOT NULL,          -- publié avec la même visibilité que la détection (EP-21)
  rapport_attendu  real NOT NULL,          -- detection / aire_a_risque : le seul indicateur interprétable seul
  p_valeur         real NOT NULL,
  conclusion       text NOT NULL,          -- l'une des trois bandes arrêtées avant le calcul
  protocole        text NOT NULL,          -- commits du protocole, antérieurs au calcul
  calcule_le       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (aleas, seuil, base, agregat)
);

CREATE TABLE IF NOT EXISTS commune (
  id                   text PRIMARY KEY,          -- ex. port-bouet
  nom                  text NOT NULL UNIQUE,
  osm_id               bigint,
  methode              text NOT NULL CHECK (methode IN ('relief','plate')),  -- plate : zones basses sans relief marqué
  contour              geometry(MultiPolygon, 4326) NOT NULL,
  batiments            integer NOT NULL,
  batiments_risque     integer NOT NULL,          -- élevé + très élevé
  batiments_tres_eleve integer NOT NULL,
  part_risque_pct      real NOT NULL,
  population           integer NOT NULL,          -- WorldPop 2026, réparti sur les bâtiments
  population_risque    integer NOT NULL
);
CREATE INDEX IF NOT EXISTS commune_contour_idx ON commune USING gist (contour);

CREATE TABLE IF NOT EXISTS batiment (
  id                   bigserial PRIMARY KEY,
  commune_id           text NOT NULL REFERENCES commune(id),
  niveau               text NOT NULL CHECK (niveau IN ('tres_eleve','eleve','faible')),
  cause                text NOT NULL,             -- raison principale du classement (« pourquoi ici »)
  habitants            real,
  pente_deg            real,
  hauteur_cours_eau_m  real,                      -- hauteur au-dessus du cours d'eau le plus proche (HAND)
  bassin_amont_km2     real,
  hauteur_m            real,                      -- hauteur du bâtiment (2023)
  altitude_m           real,
  zone_debordement     boolean NOT NULL,
  construit_apres_2016 boolean,                   -- NULL : non mesuré
  contour              geometry(Polygon, 4326) NOT NULL
);
CREATE INDEX IF NOT EXISTS batiment_contour_idx ON batiment USING gist (contour);
CREATE INDEX IF NOT EXISTS batiment_commune_idx ON batiment (commune_id, niveau);

-- Carreaux de 100 m et 250 m : part des bâtiments à risque, population, cause principale
CREATE TABLE IF NOT EXISTS carreau_risque (
  id                 serial PRIMARY KEY,
  taille_m           smallint NOT NULL CHECK (taille_m IN (100, 250)),
  batiments          integer NOT NULL,
  part_risque_pct    smallint NOT NULL CHECK (part_risque_pct BETWEEN 0 AND 100),
  population         integer NOT NULL,
  population_risque  integer NOT NULL,
  cause              text NOT NULL,
  contour            geometry(MultiPolygon, 4326) NOT NULL
);
CREATE INDEX IF NOT EXISTS carreau_contour_idx ON carreau_risque USING gist (contour);

-- Zones de débordement des cours d'eau : niveau 2 = moins de 1 m au-dessus du cours d'eau, 1 = de 1 à 2 m
CREATE TABLE IF NOT EXISTS zone_debordement (
  id       serial PRIMARY KEY,
  niveau   smallint NOT NULL CHECK (niveau IN (1, 2)),
  contour  geometry(MultiPolygon, 4326) NOT NULL
);
CREATE INDEX IF NOT EXISTS zone_debordement_idx ON zone_debordement USING gist (contour);

-- Cours d'eau calculés sur le relief (bassin versant d'au moins 1 km²)
CREATE TABLE IF NOT EXISTS cours_eau (
  id          serial PRIMARY KEY,
  bassin_km2  real NOT NULL,
  trace       geometry(MultiLineString, 4326) NOT NULL
);
CREATE INDEX IF NOT EXISTS cours_eau_idx ON cours_eau USING gist (trace);

-- Sites où une inondation ou un glissement a été constaté (ONPC, État, District, presse) : sert à la validation
CREATE TABLE IF NOT EXISTS site_constate (
  id          serial PRIMARY KEY,
  site        text NOT NULL,
  commune_id  text REFERENCES commune(id),
  type        text NOT NULL CHECK (type IN ('inondation','glissement')),
  source      text NOT NULL,
  position    geometry(Point, 4326) NOT NULL
);

CREATE TABLE IF NOT EXISTS quartier (
  id          serial PRIMARY KEY,
  nom         text NOT NULL,
  type        text,
  rang        smallint,
  commune_id  text REFERENCES commune(id),
  osm         text,
  position    geometry(Point, 4326) NOT NULL
);
CREATE INDEX IF NOT EXISTS quartier_nom_idx ON quartier (lower(nom));
-- Recherche de quartier sans tenir compte des accents (« attecoube » trouve « Attécoubé ») : T26
CREATE EXTENSION IF NOT EXISTS unaccent;

-- ---------------------------------------------------------------------------------------------
-- Étage d'arrivée de la livraison v0 de M2 (T17, M4) : les attributs d'origine sont conservés en
-- JSONB, avant projection dans le modèle métier ci-dessus (commune, batiment, carreau_risque).
-- ---------------------------------------------------------------------------------------------
-- Livraison cartographique v0 de M2 (T17). Les attributs source restent en JSONB
-- afin de préserver les champs des couches v0 jusqu'au modèle de données T19.
CREATE TABLE IF NOT EXISTS t17_couche (
  id              text PRIMARY KEY,
  libelle         text NOT NULL,
  categorie       text NOT NULL CHECK (categorie IN ('coeur', 'second_plan')),
  format_source   text NOT NULL,
  type_geometrie  text,
  crs             integer NOT NULL DEFAULT 4326,
  resolution_m    integer,
  source_commit   text NOT NULL,
  chemins_source  jsonb NOT NULL DEFAULT '[]'::jsonb,
  dictionnaire    jsonb NOT NULL DEFAULT '{}'::jsonb,
  nb_entites      bigint NOT NULL DEFAULT 0,
  importee_le     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS t17_entite (
  id              bigserial PRIMARY KEY,
  couche_id       text NOT NULL REFERENCES t17_couche(id) ON DELETE CASCADE,
  source_id       text NOT NULL,
  commune         text,
  attributs       jsonb NOT NULL DEFAULT '{}'::jsonb,
  geom            geometry(Geometry, 4326) NOT NULL,
  source_commit   text NOT NULL,
  UNIQUE (couche_id, source_id)
);

CREATE INDEX IF NOT EXISTS t17_entite_geom_gist ON t17_entite USING gist (geom);
CREATE INDEX IF NOT EXISTS t17_entite_couche_commune_idx ON t17_entite (couche_id, commune);
CREATE INDEX IF NOT EXISTS t17_entite_attributs_gin ON t17_entite USING gin (attributs);
CREATE INDEX IF NOT EXISTS zone_contour_gist ON zone USING gist (contour);

-- ---------------------------------------------------------------------------------------------
-- Base d'événements datés et géolocalisés (T13, M3) : inondations et glissements constatés dans
-- le District, 2018-2026. Sert de jeu de validation de la carte de susceptibilité (T55) et de
-- calibrage des seuils de pluie (T29). Distincte de site_constate, qui est un repère sans date.
--
-- Noms francisés depuis le fichier de M3 (events_floods_abidjan.xlsx, feuille « events ») :
--   event_id -> ref · date_start/date_end -> debut/fin · commune -> commune_id + commune_libelle
--   quartier -> lieu · deaths/injured -> morts/blesses · rain_mm -> pluie_mm · lat/lon -> position
--
-- bilan_verifie : false tant que la source n'a pas URL, date de publication et copie archivée
-- (T08). Les bilans humains NON VÉRIFIÉS ne sont pas affichés : ni page publique, ni rapport.
-- localise : false pour un événement donné au centroïde du District, inexploitable en spatial.
-- ---------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS evenement (
  ref              text PRIMARY KEY,
  debut            date NOT NULL,
  fin              date,
  -- Pas de cle etrangere vers commune, DELIBEREMENT : la carte est rechargee en bloc par
  -- app/services/carte_v0.py (TRUNCATE des tables de la carte), alors que la base d'evenements
  -- a son propre cycle de vie. Une cle etrangere ferait echouer ce rechargement, et un CASCADE
  -- effacerait silencieusement les evenements a chaque reimport de la carte. Le rattachement est
  -- donc verifie a l'import (scripts/importer_evenements.py), qui signale toute commune inconnue.
  commune_id       text,
  commune_libelle  text NOT NULL,
  lieu             text,
  type             text NOT NULL CHECK (type IN ('inondation','glissement','mixte')),
  morts            integer,
  blesses          integer,
  bilan_verifie    boolean NOT NULL DEFAULT false,
  pluie_mm         real,
  source           text NOT NULL,
  source_url       text,
  source_consultee date,
  localise         boolean NOT NULL DEFAULT true,
  position         geometry(Point, 4326) NOT NULL,
  importe_le       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS evenement_position_idx ON evenement USING gist (position);
CREATE INDEX IF NOT EXISTS evenement_debut_idx ON evenement (debut DESC);
