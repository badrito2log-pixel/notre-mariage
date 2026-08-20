/* ============================================================================
   DATABASE.JS
   Couche d'accès aux données — TOUTE fonction retourne une Promise (async),
   que le backend soit distant (Google Apps Script) ou local (localStorage).

   MODE ACTUEL : voir API_URL ci-dessous.
   - Si API_URL est vide/placeholder -> mode LOCAL (localStorage), les données
     ne sont visibles que dans CE navigateur. Pratique pour tester seul.
   - Si API_URL contient l'URL de ton déploiement Google Apps Script -> mode
     DISTANT, toutes les pages (index/admin/checkin), sur tous les appareils,
     lisent et écrivent la même base (le Google Sheet dans ton Drive).

   Pour activer le mode distant : déploie backend/Code.gs (voir
   backend/DEPLOIEMENT.md) et colle l'URL obtenue ci-dessous.
   ============================================================================ */

const DB = (function () {

  const API_URL = 'https://script.google.com/macros/s/AKfycbw4uecWAURX9P7apW6BTrYMZiON7p5-t5XW_52ku_YON71hQlCalbKCJtxiTlP94BpSuA/exec';

  const isRemote = () => !!API_URL && API_URL.indexOf('https://script.google.com/') === 0;

  /* ======================================================================
     MODE DISTANT — appels à l'API Google Apps Script
     ====================================================================== */
  async function apiGet(action, params) {
    const qs = new URLSearchParams(Object.assign({ action: action }, params || {}));
    const res = await fetch(API_URL + '?' + qs.toString());
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Erreur API');
    return json.data;
  }
  async function apiPost(action, payload) {
    // Content-Type text/plain volontaire : évite le preflight CORS (OPTIONS)
    // qu'Apps Script Web App ne gère pas nativement.
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, payload: payload || {} })
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Erreur API');
    return json.data;
  }

  /* ======================================================================
     MODE LOCAL — localStorage (fallback / test solo)
     ====================================================================== */
  const GUESTS_KEY = 'wedding_guests';
  const SETTINGS_KEY = 'wedding_settings';
  const CHECKIN_LOG_KEY = 'wedding_checkin_log';

  function readJSON(key, fallback) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
    catch (e) { return fallback; }
  }
  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function pad(n) { return String(n).padStart(4, '0'); }
  function localGenId() {
    const list = readJSON(GUESTS_KEY, []);
    return 'GUEST-' + pad(list.length + 1) + '-' + Math.random().toString(36).slice(2, 5).toUpperCase();
  }
  function localGenCode() { return 'WED-' + Math.random().toString(36).slice(2, 6).toUpperCase(); }
  function localGenToken() { return 'WEDTOKEN-' + Math.random().toString(36).slice(2, 10).toUpperCase(); }

  const DEFAULT_SETTINGS = {
    groomName: 'Ahmed', brideName: 'Sarah',
    weddingDateISO: '2026-10-24T15:00:00',
    dateLabelLine1: 'SAMEDI', dateLabelLine2: '24 OCTOBRE', dateLabelLine3: '2026',
    locationCity: 'PARIS', locationCountry: 'FRANCE',
    venueName: 'Domaine des Vignes Blanches', venueAddress: '12 route de Chevreuse, 78460 Chevreuse',
    generalGreeting: 'Nous sommes heureux de vous compter parmi nous pour ce jour si important.',
    dressCode: 'Élégant champêtre — tons ivoire, champagne et vert sauge. Évitez le blanc.',
    story: [
      { year: '2019', text: 'La rencontre' }, { year: '2022', text: 'Le début de notre histoire' },
      { year: '2025', text: 'La demande' }, { year: '2026', text: 'Le grand jour' }
    ],
    program: [
      { time: '15:00', title: 'Cérémonie' }, { time: '16:30', title: 'Cocktail' },
      { time: '19:00', title: 'Dîner' }, { time: '21:30', title: 'Ouverture de la soirée' }, { time: '00:00', title: 'Party' }
    ]
  };

  function localGetGuests() { return readJSON(GUESTS_KEY, []); }
  function localSaveGuests(list) { return writeJSON(GUESTS_KEY, list); }
  function localGetGuest(id) { return localGetGuests().find(g => g.id === id) || null; }

  function localAddGuest(data) {
    const guests = localGetGuests();
    const guest = {
      id: localGenId(), firstName: (data.firstName || '').trim(), lastName: (data.lastName || '').trim(),
      secretCode: (data.secretCode && data.secretCode.trim()) || localGenCode(),
      email: (data.email || '').trim(), phone: (data.phone || '').trim(), group: data.group || 'Amis',
      numberOfGuests: Number(data.numberOfGuests) || 1, personalMessage: (data.personalMessage || '').trim(),
      status: data.status || 'pending', qrToken: localGenToken(), checkedIn: false,
      checkInDate: null, checkInTime: null, checkedInCount: 0, createdAt: new Date().toISOString()
    };
    guests.push(guest); localSaveGuests(guests); return guest;
  }
  function localUpdateGuest(id, patch) {
    const guests = localGetGuests();
    const idx = guests.findIndex(g => g.id === id);
    if (idx === -1) return null;
    guests[idx] = Object.assign({}, guests[idx], patch);
    localSaveGuests(guests); return guests[idx];
  }
  function localDeleteGuest(id) { localSaveGuests(localGetGuests().filter(g => g.id !== id)); }

  function localFindGuestByCredentials(firstName, lastName, secretCode) {
    const fn = (firstName || '').trim().toLowerCase(), ln = (lastName || '').trim().toLowerCase(), code = (secretCode || '').trim().toUpperCase();
    if (!fn || !ln || !code) return null;
    return localGetGuests().find(g => g.firstName.trim().toLowerCase() === fn && g.lastName.trim().toLowerCase() === ln && g.secretCode.trim().toUpperCase() === code) || null;
  }
  function localFindGuestByToken(token) {
    if (!token) return null;
    return localGetGuests().find(g => g.qrToken === token) || null;
  }
  function localCheckInGuest(token) {
    const guest = localFindGuestByToken(token);
    if (!guest) return { status: 'invalid', guest: null };
    if (guest.checkedIn) return { status: 'already', guest: guest };
    const now = new Date();
    const updated = localUpdateGuest(guest.id, {
      checkedIn: true, checkInDate: now.toLocaleDateString('fr-FR'),
      checkInTime: now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      checkedInCount: guest.numberOfGuests
    });
    const log = readJSON(CHECKIN_LOG_KEY, []);
    log.unshift({ guestId: updated.id, name: updated.firstName + ' ' + updated.lastName, count: updated.checkedInCount, date: updated.checkInDate, time: updated.checkInTime });
    writeJSON(CHECKIN_LOG_KEY, log.slice(0, 200));
    return { status: 'ok', guest: updated };
  }
  function localResetCheckIn(id) { return localUpdateGuest(id, { checkedIn: false, checkInDate: null, checkInTime: null, checkedInCount: 0 }); }
  function localGetCheckinLog() { return readJSON(CHECKIN_LOG_KEY, []); }
  function localGetSettings() { return readJSON(SETTINGS_KEY, DEFAULT_SETTINGS); }
  function localSaveSettings(settings) { writeJSON(SETTINGS_KEY, settings); return settings; }
  function localStats() {
    const guests = localGetGuests();
    return {
      total: guests.length, confirmed: guests.filter(g => g.status === 'confirmed').length,
      present: guests.filter(g => g.checkedIn).length, pending: guests.filter(g => g.status === 'pending').length,
      declined: guests.filter(g => g.status === 'declined').length
    };
  }
  function localSeedDemoData() {
    if (localGetGuests().length > 0) return;
    const demo = [
      { firstName: 'Ahmed', lastName: 'Dupont', secretCode: 'WED-8392', group: 'Famille', numberOfGuests: 2, personalMessage: 'Ahmed, nous sommes particulièrement heureux de vous compter parmi nous pour cette journée si importante.', status: 'confirmed' },
      { firstName: 'Sarah', lastName: 'Martin', secretCode: 'WED-1928', group: 'Amis', numberOfGuests: 1, personalMessage: 'Nous avons hâte de partager ce moment avec vous.', status: 'confirmed' },
      { firstName: 'Thomas', lastName: 'Bernard', secretCode: 'WED-5831', group: 'Témoins', numberOfGuests: 2, personalMessage: "Merci d'être à nos côtés depuis le début — ce jour ne serait pas le même sans vous.", status: 'pending' }
    ];
    demo.forEach(localAddGuest);
    if (!localStorage.getItem(SETTINGS_KEY)) localSaveSettings(DEFAULT_SETTINGS);
  }

  /* ======================================================================
     API PUBLIQUE — toujours async, bascule automatiquement local/distant
     ====================================================================== */

  async function getGuests() { return isRemote() ? apiGet('getGuests') : localGetGuests(); }
  async function getGuest(id) {
    if (isRemote()) { const list = await apiGet('getGuests'); return list.find(g => g.id === id) || null; }
    return localGetGuest(id);
  }
  async function addGuest(data) { return isRemote() ? apiPost('addGuest', data) : localAddGuest(data); }
  async function updateGuest(id, patch) { return isRemote() ? apiPost('updateGuest', { id, patch }) : localUpdateGuest(id, patch); }
  async function deleteGuest(id) { return isRemote() ? apiPost('deleteGuest', { id }) : localDeleteGuest(id); }
  async function findGuestByCredentials(firstName, lastName, secretCode) {
    return isRemote() ? apiPost('login', { firstName, lastName, secretCode }) : localFindGuestByCredentials(firstName, lastName, secretCode);
  }
  async function findGuestByToken(token) {
    if (isRemote()) { const list = await apiGet('getGuests'); return list.find(g => g.qrToken === token) || null; }
    return localFindGuestByToken(token);
  }
  async function checkInGuest(token) { return isRemote() ? apiPost('checkin', { token }) : localCheckInGuest(token); }
  async function resetCheckIn(id) { return isRemote() ? apiPost('resetCheckin', { id }) : localResetCheckIn(id); }
  async function getCheckinLog() { return isRemote() ? apiGet('getCheckinLog') : localGetCheckinLog(); }
  async function getSettings() { return isRemote() ? apiGet('getSettings') : localGetSettings(); }
  async function saveSettings(settings) { return isRemote() ? apiPost('saveSettings', settings) : localSaveSettings(settings); }
  async function stats() { return isRemote() ? apiGet('stats') : localStats(); }
  async function seedDemoData() { return isRemote() ? apiPost('seed', {}) : localSeedDemoData(); }

  /**
   * Charge en un seul appel réseau tout ce qu'il faut pour admin.html
   * (paramètres + invités + historique + stats). En mode distant, ça
   * remplace 4 requêtes séparées par une seule — beaucoup plus rapide.
   */
  async function getAdminBootstrap() {
    if (isRemote()) return apiGet('bootstrap');
    return {
      settings: localGetSettings(),
      guests: localGetGuests(),
      checkinLog: localGetCheckinLog(),
      stats: localStats()
    };
  }

  function generateSecretCode() { return localGenCode(); } // usage UI uniquement (suggestion avant envoi du formulaire)

  function isRemoteMode() { return isRemote(); }

  return {
    getGuests, getGuest, addGuest, updateGuest, deleteGuest,
    findGuestByCredentials, findGuestByToken,
    checkInGuest, resetCheckIn, getCheckinLog, stats,
    getSettings, saveSettings, seedDemoData, getAdminBootstrap,
    generateSecretCode, isRemoteMode
  };
})();
