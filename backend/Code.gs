/* ============================================================================
   CODE.GS — Backend Google Apps Script pour "Mariage - Base de données invités"
   À coller dans Extensions > Apps Script du Google Sheet créé pour ce projet.
   Voir DEPLOIEMENT.md pour les étapes de déploiement.
   ============================================================================ */

const SHEET_GUESTS = 'Guests';
const SHEET_SETTINGS = 'Settings';
const SHEET_LOG = 'CheckinLog';

const GUEST_HEADERS = ['id','firstName','lastName','secretCode','email','phone','group','numberOfGuests','personalMessage','status','qrToken','checkedIn','checkInDate','checkInTime','checkedInCount','createdAt'];

const DEFAULT_SETTINGS = {
  groomName: 'Ahmed',
  brideName: 'Sarah',
  weddingDateISO: '2026-10-24T15:00:00',
  dateLabelLine1: 'SAMEDI',
  dateLabelLine2: '24 OCTOBRE',
  dateLabelLine3: '2026',
  locationCity: 'PARIS',
  locationCountry: 'FRANCE',
  venueName: 'Domaine des Vignes Blanches',
  venueAddress: '12 route de Chevreuse, 78460 Chevreuse',
  generalGreeting: 'Nous sommes heureux de vous compter parmi nous pour ce jour si important.',
  dressCode: 'Élégant champêtre — tons ivoire, champagne et vert sauge. Évitez le blanc.',
  story: [
    { year: '2019', text: 'La rencontre' },
    { year: '2022', text: 'Le début de notre histoire' },
    { year: '2025', text: 'La demande' },
    { year: '2026', text: 'Le grand jour' }
  ],
  program: [
    { time: '15:00', title: 'Cérémonie' },
    { time: '16:30', title: 'Cocktail' },
    { time: '19:00', title: 'Dîner' },
    { time: '21:30', title: 'Ouverture de la soirée' },
    { time: '00:00', title: 'Party' }
  ]
};

/* ---------- Initialisation des feuilles ---------- */

function getSheetOrCreate(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers) sheet.appendRow(headers);
  }
  return sheet;
}

function ensureInit() {
  const cache = CacheService.getScriptCache();
  if (cache.get('initialized') === 'true') return; // déjà vérifié récemment, on saute les contrôles
  getSheetOrCreate(SHEET_GUESTS, GUEST_HEADERS);
  const settingsSheet = getSheetOrCreate(SHEET_SETTINGS, ['key', 'value']);
  if (settingsSheet.getLastRow() < 2) {
    settingsSheet.appendRow(['data', JSON.stringify(DEFAULT_SETTINGS)]);
  }
  getSheetOrCreate(SHEET_LOG, ['guestId', 'name', 'count', 'date', 'time']);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet1 = ss.getSheetByName('Sheet1') || ss.getSheetByName('Feuille 1');
  if (sheet1 && ss.getSheets().length > 1 && sheet1.getLastRow() === 0) {
    try { ss.deleteSheet(sheet1); } catch (e) { /* ignore */ }
  }
  cache.put('initialized', 'true', 21600); // 6h — durée max de CacheService
}

/* ---------- Générateurs ---------- */

function genId() { return 'GUEST-' + Utilities.getUuid().slice(0, 8).toUpperCase(); }
function genCode() { return 'WED-' + Utilities.getUuid().slice(0, 4).toUpperCase(); }
function genToken() { return 'WEDTOKEN-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10).toUpperCase(); }

/* ---------- Invités ---------- */

function rowToGuest(headers, row) {
  const g = {};
  headers.forEach((h, i) => g[h] = row[i]);
  g.numberOfGuests = Number(g.numberOfGuests) || 1;
  g.checkedIn = (g.checkedIn === true || g.checkedIn === 'TRUE' || g.checkedIn === 'true');
  g.checkedInCount = Number(g.checkedInCount) || 0;
  return g;
}

function getAllGuests() {
  ensureInit();
  const sheet = getSheetOrCreate(SHEET_GUESTS, GUEST_HEADERS);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0];
  return values.slice(1).filter(r => r[0]).map(r => rowToGuest(headers, r));
}

function findGuestRowIndex(sheet, id) {
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === id) return i + 1;
  }
  return -1;
}

function addGuest(data) {
  ensureInit();
  const sheet = getSheetOrCreate(SHEET_GUESTS, GUEST_HEADERS);
  const guest = {
    id: genId(),
    firstName: data.firstName || '',
    lastName: data.lastName || '',
    secretCode: (data.secretCode && String(data.secretCode).trim()) || genCode(),
    email: data.email || '',
    phone: data.phone || '',
    group: data.group || 'Amis',
    numberOfGuests: Number(data.numberOfGuests) || 1,
    personalMessage: data.personalMessage || '',
    status: data.status || 'pending',
    qrToken: genToken(),
    checkedIn: false,
    checkInDate: '',
    checkInTime: '',
    checkedInCount: 0,
    createdAt: new Date().toISOString()
  };
  sheet.appendRow(GUEST_HEADERS.map(h => guest[h]));
  return guest;
}

function updateGuestById(id, patch) {
  const sheet = getSheetOrCreate(SHEET_GUESTS, GUEST_HEADERS);
  const rowIdx = findGuestRowIndex(sheet, id);
  if (rowIdx === -1) return null;
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const current = rowToGuest(headers, sheet.getRange(rowIdx, 1, 1, headers.length).getValues()[0]);
  const updated = Object.assign({}, current, patch);
  sheet.getRange(rowIdx, 1, 1, headers.length).setValues([headers.map(h => updated[h])]);
  return updated;
}

function deleteGuestById(id) {
  const sheet = getSheetOrCreate(SHEET_GUESTS, GUEST_HEADERS);
  const rowIdx = findGuestRowIndex(sheet, id);
  if (rowIdx !== -1) sheet.deleteRow(rowIdx);
}

function findGuestByCredentials(firstName, lastName, secretCode) {
  const fn = (firstName || '').trim().toLowerCase();
  const ln = (lastName || '').trim().toLowerCase();
  const code = (secretCode || '').trim().toUpperCase();
  if (!fn || !ln || !code) return null;
  return getAllGuests().find(g =>
    g.firstName.trim().toLowerCase() === fn &&
    g.lastName.trim().toLowerCase() === ln &&
    g.secretCode.trim().toUpperCase() === code
  ) || null;
}

function findGuestByToken(token) {
  if (!token) return null;
  return getAllGuests().find(g => g.qrToken === token) || null;
}

/* ---------- Check-in ---------- */

function checkinByToken(token) {
  const guest = findGuestByToken(token);
  if (!guest) return { status: 'invalid', guest: null };
  if (guest.checkedIn) return { status: 'already', guest: guest };
  const now = new Date();
  const updated = updateGuestById(guest.id, {
    checkedIn: true,
    checkInDate: Utilities.formatDate(now, 'Europe/Paris', 'dd/MM/yyyy'),
    checkInTime: Utilities.formatDate(now, 'Europe/Paris', 'HH:mm'),
    checkedInCount: guest.numberOfGuests
  });
  appendLog(updated);
  return { status: 'ok', guest: updated };
}

function resetCheckinById(id) {
  return updateGuestById(id, { checkedIn: false, checkInDate: '', checkInTime: '', checkedInCount: 0 });
}

function appendLog(guest) {
  const sheet = getSheetOrCreate(SHEET_LOG, ['guestId', 'name', 'count', 'date', 'time']);
  sheet.insertRowAfter(1);
  sheet.getRange(2, 1, 1, 5).setValues([[guest.id, guest.firstName + ' ' + guest.lastName, guest.checkedInCount, guest.checkInDate, guest.checkInTime]]);
}

function getLog() {
  ensureInit();
  const sheet = getSheetOrCreate(SHEET_LOG, ['guestId', 'name', 'count', 'date', 'time']);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  return values.slice(1).filter(r => r[0]).map(r => ({ guestId: r[0], name: r[1], count: r[2], date: r[3], time: r[4] }));
}

/* ---------- Paramètres ---------- */

function getSettingsData() {
  ensureInit();
  const sheet = getSheetOrCreate(SHEET_SETTINGS, ['key', 'value']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === 'data') return JSON.parse(values[i][1]);
  }
  return DEFAULT_SETTINGS;
}

function saveSettingsData(settings) {
  const sheet = getSheetOrCreate(SHEET_SETTINGS, ['key', 'value']);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    if (values[i][0] === 'data') {
      sheet.getRange(i + 1, 2).setValue(JSON.stringify(settings));
      return settings;
    }
  }
  sheet.appendRow(['data', JSON.stringify(settings)]);
  return settings;
}

/* ---------- Données de démonstration ---------- */

function seedIfEmpty() {
  ensureInit();
  if (getAllGuests().length > 0) return;
  const demo = [
    { firstName: 'Ahmed', lastName: 'Dupont', secretCode: 'WED-8392', group: 'Famille', numberOfGuests: 2, personalMessage: 'Ahmed, nous sommes particulièrement heureux de vous compter parmi nous pour cette journée si importante.', status: 'confirmed' },
    { firstName: 'Sarah', lastName: 'Martin', secretCode: 'WED-1928', group: 'Amis', numberOfGuests: 1, personalMessage: 'Nous avons hâte de partager ce moment avec vous.', status: 'confirmed' },
    { firstName: 'Thomas', lastName: 'Bernard', secretCode: 'WED-5831', group: 'Témoins', numberOfGuests: 2, personalMessage: "Merci d'être à nos côtés depuis le début — ce jour ne serait pas le même sans vous.", status: 'pending' }
  ];
  demo.forEach(addGuest);
}

/* ---------- Statistiques ---------- */

function computeStats() {
  const guests = getAllGuests();
  return {
    total: guests.length,
    confirmed: guests.filter(g => g.status === 'confirmed').length,
    present: guests.filter(g => g.checkedIn).length,
    pending: guests.filter(g => g.status === 'pending').length,
    declined: guests.filter(g => g.status === 'declined').length
  };
}

/**
 * Regroupe en un seul appel tout ce dont admin.html a besoin au chargement
 * (paramètres + invités + historique + stats), au lieu de 4 requêtes
 * séparées vers Apps Script — chaque requête a un coût fixe non négligeable,
 * donc les regrouper accélère nettement le chargement initial.
 */
function computeBootstrap() {
  seedIfEmpty(); // no-op si déjà des invités — évite un aller-retour séparé pour ça
  const guests = getAllGuests();
  return {
    settings: getSettingsData(),
    guests: guests,
    checkinLog: getLog(),
    stats: {
      total: guests.length,
      confirmed: guests.filter(g => g.status === 'confirmed').length,
      present: guests.filter(g => g.checkedIn).length,
      pending: guests.filter(g => g.status === 'pending').length,
      declined: guests.filter(g => g.status === 'declined').length
    }
  };
}

/* ---------- Points d'entrée HTTP ---------- */

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    ensureInit();
    const action = e.parameter.action;
    if (action === 'getGuests') return jsonOut({ ok: true, data: getAllGuests() });
    if (action === 'getSettings') return jsonOut({ ok: true, data: getSettingsData() });
    if (action === 'getCheckinLog') return jsonOut({ ok: true, data: getLog() });
    if (action === 'stats') return jsonOut({ ok: true, data: computeStats() });
    if (action === 'bootstrap') return jsonOut({ ok: true, data: computeBootstrap() });
    return jsonOut({ ok: false, error: 'Action inconnue : ' + action });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    ensureInit();
    const body = JSON.parse(e.postData.contents);
    const action = body.action;
    const p = body.payload || {};

    if (action === 'login') return jsonOut({ ok: true, data: findGuestByCredentials(p.firstName, p.lastName, p.secretCode) });
    if (action === 'addGuest') return jsonOut({ ok: true, data: addGuest(p) });
    if (action === 'updateGuest') return jsonOut({ ok: true, data: updateGuestById(p.id, p.patch) });
    if (action === 'deleteGuest') { deleteGuestById(p.id); return jsonOut({ ok: true }); }
    if (action === 'checkin') return jsonOut({ ok: true, data: checkinByToken(p.token) });
    if (action === 'resetCheckin') return jsonOut({ ok: true, data: resetCheckinById(p.id) });
    if (action === 'saveSettings') return jsonOut({ ok: true, data: saveSettingsData(p) });
    if (action === 'seed') { seedIfEmpty(); return jsonOut({ ok: true }); }
    return jsonOut({ ok: false, error: 'Action inconnue : ' + action });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}
