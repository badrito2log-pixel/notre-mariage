/* ============================================================================
   CHECKIN.JS — logique de checkin.html (asynchrone — voir database.js)
   ============================================================================ */

(async function () {
  const settings = await DB.getSettings();
  document.getElementById('checkinCoupleNames').textContent = settings.groomName + ' & ' + settings.brideName;

  let stopScanner = null;

  const video = document.getElementById('scanVideo');
  const canvas = document.getElementById('scanCanvas');
  const startBtn = document.getElementById('startScanBtn');
  const stopBtn = document.getElementById('stopScanBtn');
  const placeholder = document.getElementById('scanPlaceholder');
  const frame = document.getElementById('scanFrameOverlay');

  function startScan() {
    placeholder.style.display = 'none';
    frame.style.display = 'block';
    startBtn.style.display = 'none';
    stopBtn.style.display = 'inline-flex';
    stopScanner = QR.startScanner(video, canvas, onTokenScanned, onScanError);
  }
  function stopScan() {
    if (stopScanner) stopScanner();
    stopScanner = null;
    placeholder.style.display = 'flex';
    frame.style.display = 'none';
    startBtn.style.display = 'inline-flex';
    stopBtn.style.display = 'none';
  }
  function onScanError() {
    toast('Caméra indisponible — utilisez la recherche manuelle.');
    document.getElementById('manualBlock').classList.add('show');
    stopScan();
  }
  function onTokenScanned(token) {
    stopScan();
    resolveCheckIn(token);
  }
  startBtn.addEventListener('click', startScan);
  stopBtn.addEventListener('click', stopScan);

  /* ---------- Si la page est ouverte directement via ?token=... ---------- */
  const urlToken = new URLSearchParams(location.search).get('token');
  if (urlToken) resolveCheckIn(urlToken);

  /* ============================================================
     RÉSULTAT DU CHECK-IN
     ============================================================ */
  async function resolveCheckIn(token) {
    let result;
    try {
      result = await DB.checkInGuest(token);
    } catch (err) {
      toast('Connexion au serveur impossible.');
      return;
    }
    renderResult(result);
    renderHistory();
    renderStats();
  }

  const ICONS = {
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg>',
    no: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>'
  };

  function renderResult(result) {
    const banner = document.getElementById('resultBanner');
    const icon = document.getElementById('resultIcon');
    const title = document.getElementById('resultTitle');
    const sub = document.getElementById('resultSub');
    const overrideBtn = document.getElementById('overrideBtn');
    overrideBtn.style.display = 'none';
    overrideBtn.onclick = null;

    if (result.status === 'invalid') {
      banner.className = 'result-banner show no';
      icon.innerHTML = ICONS.no;
      title.textContent = 'QR code invalide';
      sub.textContent = "Cette invitation n'existe pas ou n'est plus valide.";
    } else if (result.status === 'already') {
      const g = result.guest;
      banner.className = 'result-banner show warn';
      icon.innerHTML = ICONS.warn;
      title.textContent = 'Déjà enregistré';
      sub.innerHTML = `${g.firstName} ${g.lastName}<br>Arrivé(e) à ${g.checkInTime} · ${g.checkedInCount} personne(s)`;
      overrideBtn.style.display = 'inline-flex';
      overrideBtn.onclick = async () => {
        await DB.resetCheckIn(g.id);
        const retry = await DB.checkInGuest(g.qrToken);
        renderResult(retry);
        renderHistory();
        renderStats();
      };
    } else {
      const g = result.guest;
      banner.className = 'result-banner show ok';
      icon.innerHTML = ICONS.ok;
      title.textContent = 'Accès autorisé';
      sub.innerHTML = `${g.firstName} ${g.lastName}<br>${g.numberOfGuests} personne(s) · invitation valide`;
    }
    clearTimeout(renderResult._t);
    renderResult._t = setTimeout(() => banner.classList.remove('show'), 6000);
  }

  /* ============================================================
     RECHERCHE MANUELLE
     ============================================================ */
  const manualToggle = document.getElementById('manualToggle');
  const manualBlock = document.getElementById('manualBlock');
  manualToggle.addEventListener('click', () => manualBlock.classList.toggle('show'));

  const manualSearch = document.getElementById('manualSearch');
  const manualResults = document.getElementById('manualResults');
  manualSearch.addEventListener('input', async () => {
    const q = manualSearch.value.trim();
    manualResults.innerHTML = '';
    if (!q) return;
    let guests;
    try { guests = await DB.getGuests(); }
    catch (err) { manualResults.innerHTML = '<p style="font-size:.85rem; padding:10px 0;">Connexion au serveur impossible.</p>'; return; }
    const matches = guests.filter(g => (g.firstName + ' ' + g.lastName).toLowerCase().includes(q.toLowerCase()));
    matches.slice(0, 8).forEach(g => {
      const row = document.createElement('div');
      row.className = 'manual-result-row';
      row.innerHTML = `<span>${g.firstName} ${g.lastName} <span style="color:var(--ink-faint);">· ${g.group}</span></span>
        <button class="btn btn-ghost" style="padding:8px 14px; font-size:.78rem;">Enregistrer l'arrivée</button>`;
      row.querySelector('button').addEventListener('click', () => resolveCheckIn(g.qrToken));
      manualResults.appendChild(row);
    });
    if (!matches.length) manualResults.innerHTML = '<p style="font-size:.85rem; padding:10px 0;">Aucun invité trouvé.</p>';
  });

  /* ============================================================
     HISTORIQUE + STATS
     ============================================================ */
  async function renderHistory() {
    let log;
    try { log = await DB.getCheckinLog(); } catch (err) { return; }
    const wrap = document.getElementById('checkinLog');
    wrap.innerHTML = '';
    if (!log.length) { wrap.innerHTML = '<p class="log-empty">Aucune arrivée enregistrée pour l\'instant.</p>'; return; }
    log.slice(0, 12).forEach(entry => {
      const initials = entry.name.split(' ').map(s => s[0]).slice(0, 2).join('').toUpperCase();
      const row = document.createElement('div');
      row.className = 'log-row';
      row.innerHTML = `<span class="log-avatar">${initials}</span><span class="log-name">${entry.name}</span><span class="log-meta">${entry.count} pers. · ${entry.time}</span>`;
      wrap.appendChild(row);
    });
  }
  async function renderStats() {
    let s;
    try { s = await DB.stats(); } catch (err) { return; }
    document.getElementById('checkinStatPresent').textContent = s.present;
    document.getElementById('checkinStatTotal').textContent = s.confirmed;
  }

  function toast(msg) {
    const t = document.getElementById('checkinToast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2400);
  }

  renderHistory();
  renderStats();
})();
