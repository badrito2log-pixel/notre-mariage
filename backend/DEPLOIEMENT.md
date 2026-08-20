# Déployer la vraie base de données (Google Sheets + Apps Script)

Ceci connecte `index.html`, `admin.html` et `checkin.html` à **une seule base partagée**,
visible depuis n'importe quel appareil — c'est ce qu'il faut pour le vrai jour du mariage.

Le classeur Google Sheets a déjà été créé dans ton Drive : **« Mariage - Base de données invités »**.
Il ne reste que les étapes ci-dessous, que Google demande de faire à la main (aucune app,
y compris moi, ne peut déployer un service public sur ton compte sans ton accord explicite —
c'est une protection anti-abus de leur part).

## Étapes (5 minutes)

1. **Ouvre le classeur** « Mariage - Base de données invités » dans ton Google Drive.
2. Menu **Extensions → Apps Script**.
3. Supprime le code d'exemple qui apparaît (`function myFunction() {...}`) et colle à la place
   **tout le contenu du fichier `backend/Code.gs`** fourni avec ce projet.
4. Clique sur l'icône **💾 Enregistrer** (ou `Ctrl+S` / `Cmd+S`). Donne un nom au projet si demandé,
   par exemple « Backend Mariage ».
5. Clique sur **Déployer → Nouveau déploiement**.
6. À côté de « Sélectionner le type », clique sur l'icône ⚙️ et choisis **Application Web**.
7. Renseigne :
   - **Exécuter en tant que** : Moi (ton adresse Google)
   - **Qui a accès** : **Tout le monde**  ← important, sinon les invités ne pourront pas y accéder
8. Clique sur **Déployer**.
9. Google va demander une **autorisation** (c'est ton propre script, sur tes propres données —
   c'est normal et sûr). Clique sur **Autoriser l'accès**, choisis ton compte, puis
   « Paramètres avancés → Accéder à [nom du projet] (non sécurisé) » si Google affiche un
   avertissement (normal pour un script que tu viens de créer toi-même).
10. Une **URL** apparaît, de la forme :
    `https://script.google.com/macros/s/AKfycb.../exec`
    **Copie-la entièrement.**

## Connecter le site à cette URL

11. Ouvre `js/database.js` dans le projet.
12. Trouve la ligne (tout en haut du fichier) :
    ```js
    const API_URL = '';
    ```
13. Colle ton URL entre les guillemets :
    ```js
    const API_URL = 'https://script.google.com/macros/s/AKfycb.../exec';
    ```
14. Enregistre le fichier, réouvre `admin.html` — la bannière en haut de la page doit maintenant
    afficher « Base connectée » au lieu de « Mode local ».

C'est tout. À partir de là, `index.html`, `admin.html` et `checkin.html` lisent et écrivent tous
dans le même Google Sheet, quel que soit l'appareil sur lequel ils sont ouverts.

## Vérifier que ça marche

- Ouvre `admin.html` sur ton ordinateur → ajoute un invité de test.
- Ouvre `index.html` sur ton téléphone (données mobiles, pas le même wifi si tu veux vraiment
  tester deux réseaux différents) → connecte-toi avec cet invité → ça doit fonctionner.
- Le classeur Google Sheets lui-même se remplit automatiquement de 3 feuilles : `Guests`,
  `Settings`, `CheckinLog` — tu peux les ouvrir et les lire à tout moment, c'est ta base de
  données en clair.

## Si tu dois modifier le code du backend plus tard

Reviens dans Extensions → Apps Script, modifie `Code.gs`, enregistre, puis
**Déployer → Gérer les déploiements → ✏️ (modifier) → Nouvelle version → Déployer**.
Il faut redéployer une nouvelle version à chaque modification du code serveur — l'URL, elle,
ne change pas.

## Limites de ce backend "gratuit"

- Google Apps Script a des quotas d'utilisation gratuits très larges pour un mariage (des
  dizaines de milliers de requêtes/jour) — largement suffisant.
- Le Google Sheet doit rester dans ton Drive et ne pas être supprimé pendant l'utilisation du site.
- Si tu veux revenir en mode local à tout moment, remets `API_URL = '';` dans `database.js`.
