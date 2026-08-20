# Notre Mariage — Invitations digitales

Site autonome en **HTML5 / CSS3 / JavaScript vanilla**, sans framework, sans build.
Ouvrez simplement les fichiers dans un navigateur ou déposez le dossier sur n'importe quel hébergement statique.

## Architecture — 3 pages seulement

```
index.html    → page invité complète : porte d'entrée, authentification (Prénom/Nom/Code),
                 enveloppe animée, photo, détails du mariage, QR code (toujours visible), message personnel
checkin.html  → poste d'accueil le jour J (scan QR + recherche manuelle)
admin.html    → back-office (invités, paramètres, statistiques, historique)

css/
  style.css        → fondations partagées + porte d'entrée/authentification
  animations.css   → tous les @keyframes réutilisables
  invitation.css   → styles de la page invité (photo, détails, pass QR)
  admin.css        → styles du back-office
  checkin.css      → styles du poste de check-in

js/
  database.js   → COUCHE D'ACCÈS AUX DONNÉES (le seul fichier à remplacer pour un vrai backend)
  qr.js         → génération de QR code + lecture caméra
  guest.js      → logique complète de index.html (auth → enveloppe → invitation → QR)
  admin.js      → logique de admin.html
  checkin.js    → logique de checkin.html
```

`index.html` regroupe ce qui était avant trois pages séparées (porte d'entrée, carte, pass). Le
parcours reste le même pour l'invité — il ne voit jamais qu'une seule page qui se transforme
progressivement — mais tout tient maintenant dans un seul fichier. Le QR code fait partie du
défilement normal de la page (section « Mon pass »), il n'est plus caché derrière un geste de
swipe : il apparaît automatiquement une fois l'enveloppe ouverte. Le QR affiche aussi le nom et
prénom de l'invité en clair (lisible par n'importe quelle app de scan), avec un token sur une
ligne dédiée pour que la validation du check-in reste fiable.

## Base de données — deux modes

Le fichier `js/database.js` fonctionne dans l'un des deux modes suivants, selon que `API_URL` en
haut du fichier est renseignée ou non :

- **Mode local** (par défaut) : les données sont stockées dans `localStorage`, propres à chaque
  navigateur/appareil. Pratique pour tester seul, mais l'admin, les invités et le check-in ne
  partagent PAS les mêmes données sur des appareils différents.
- **Mode connecté** : toutes les pages lisent/écrivent la même base — un Google Sheet dans ton
  Drive, via un petit backend Google Apps Script fourni dans `backend/Code.gs`.
  **Voir `backend/DEPLOIEMENT.md` pour l'activer (5 minutes, aucune carte bancaire, gratuit).**

Le dossier `backend/` contient :
- `Code.gs` — le script serveur à coller dans Apps Script (Google Sheets → Extensions → Apps Script)
- `DEPLOIEMENT.md` — le guide pas-à-pas pour le déployer et connecter le site

Un classeur Google Sheets nommé **« Mariage - Base de données invités »** a déjà été créé dans
ton Drive pour cet usage.

## Démarrage rapide

1. Ouvrez `admin.html` → 3 invités de démonstration sont créés automatiquement au premier chargement :
   - Ahmed Dupont — code `WED-8392`
   - Sarah Martin — code `WED-1928`
   - Thomas Bernard — code `WED-5831`
2. Ouvrez `index.html`, cliquez sur « Ouvrir mon invitation », connectez-vous avec l'un des invités ci-dessus.
3. Ouvrez `checkin.html` sur un smartphone pour tester le scan (ou la recherche manuelle) une fois que l'invitation d'un invité vous a montré son QR code.

## ⚠️ Limite importante de cette version

`database.js` stocke tout dans `localStorage`, **propre à chaque navigateur et chaque appareil**.
Concrètement : les invités que vous ajoutez depuis `admin.html` sur votre ordinateur ne seront
**pas visibles** par un invité qui ouvre `index.html` sur son téléphone, ni par le poste de
`checkin.html` le jour du mariage sur une tablette différente.

Cette version est idéale pour :
- tester et valider entièrement le fonctionnement (parcours invité, animations, scan, admin) ;
- faire une démo ;
- développer/personnaliser le design.

Elle **n'est pas utilisable telle quelle pour le vrai jour du mariage**, où l'admin, les invités
et le poste de check-in sont sur des appareils différents et doivent voir la même base.

## Passer à une vraie base de données

Tout le reste du code (les 4 pages HTML, `app.js`, `invitation.js`, `admin.js`, `checkin.js`,
`qr.js`) ne parle **qu'à `database.js`**, jamais directement à `localStorage`. Pour brancher un
vrai backend, il suffit de réécrire le contenu des fonctions de `database.js` en appels `fetch()`,
sans changer leur nom ni leur signature — aucune autre page n'a besoin d'être modifiée.

Endpoints suggérés :

```
POST   /api/login                { firstName, lastName, secretCode }  → guest | 401
GET    /api/guests
GET    /api/guests/:id
POST   /api/guests
PUT    /api/guests/:id
DELETE /api/guests/:id
GET    /api/guests/by-token/:token
POST   /api/checkin               { token }   → { status: ok|already|invalid, guest }
POST   /api/checkin/:id/reset
GET    /api/checkin/log
GET    /api/settings
PUT    /api/settings
```

Table `guests` suggérée (SQL) :

```sql
CREATE TABLE guests (
  id               TEXT PRIMARY KEY,
  first_name       TEXT NOT NULL,
  last_name        TEXT NOT NULL,
  secret_code      TEXT NOT NULL,
  email            TEXT,
  phone            TEXT,
  group_name       TEXT,
  number_of_guests INTEGER DEFAULT 1,
  personal_message TEXT,
  status           TEXT DEFAULT 'pending', -- pending | confirmed | declined
  qr_token         TEXT UNIQUE NOT NULL,
  checked_in       BOOLEAN DEFAULT FALSE,
  check_in_date    TEXT,
  check_in_time    TEXT,
  checked_in_count INTEGER DEFAULT 0,
  created_at       TIMESTAMP DEFAULT now()
);
```

Une table `settings` (une seule ligne, ou clé/valeur) couvre les paramètres communs
(prénoms, date, lieu, dress code, histoire, programme, musique).

**Sécurité pour la vraie version** : validez `firstName/lastName/secretCode` côté serveur, ne
renvoyez jamais dans `/api/login` quel champ est incorrect, générez `qr_token` côté serveur avec
une source aléatoire cryptographique, et servez le site en HTTPS (obligatoire pour que la caméra
fonctionne sur `checkin.html` en dehors de `localhost`).

## Mode hors-ligne (PWA)

Non inclus dans cette version. Si l'accès Internet du lieu de réception est incertain, la piste
recommandée est un service worker + cache pour `checkin.html`, avec une file d'attente locale des
check-in à synchroniser dès que la connexion revient (à dédupliquer par `qr_token`).

## Sections volontairement non incluses dans cette version

Le brief mentionnait aussi l'hébergement, le transport et la liste de mariage : ces sections n'ont
pas été construites dans cette première version pour rester concentré sur les 5 priorités
absolues (carte animée, personnalisation, code secret, QR unique, check-in). Elles peuvent être
ajoutées en suivant exactement le même schéma que « Dress code » (un champ dans `settings`, un
bloc dans `invitation.html`/`invitation.css`).
