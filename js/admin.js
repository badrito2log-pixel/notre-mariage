/* ============================================================================
   ADMIN.JS — logique de admin.html (asynchrone — voir database.js)
   ============================================================================ */

(async function () {
  if (!DB.isRemoteMode()) await DB.seedDemoData(); // en mode distant, l'ensemencement se fait dans le même appel que bootstrap
  let editingId = null;

  /* ============================================================
     NAVIGATION ENTRE PANNEAUX
     ============================================================ */
  document.querySelectorAll('.admin-nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.admin-nav-item').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.admin-panel').forEach(p => p.classList.remove('active'));
      document.getElementById('panel-' + btn.dataset.panel).classList.add('active');
      document.getElementById('adminSidebar').classList.remove('open');
    });
  });
  const burger = document.getElementById('adminBurger');
  if (burger) burger.addEventListener('click', () => document.getElementById('adminSidebar').classList.toggle('open'));

  function toast(msg) {
    const t = document.getElementById('adminToast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2400);
  }

  /* ============================================================
     BANNIÈRE DE MODE (local ou connecté)
     ============================================================ */
  (function renderModeBanner() {
    const note = document.getElementById('storageWarning');
    if (!note) return;
    if (DB.isRemoteMode()) {
      note.textContent = 'Base connectée : toutes les pages (invités, check-in) partagent les mêmes données, sur tous les appareils.';
    } else {
      note.textContent = "Mode local : les données ne sont visibles que dans CE navigateur. Pour une vraie utilisation multi-appareils, déployez backend/Code.gs et collez l'URL dans database.js.";
    }
  })();

  /* ============================================================
     PARAMÈTRES
     ============================================================ */
  const settingsForm = document.getElementById('settingsForm');
  async function fillSettingsForm(preloaded) {
    const s = preloaded || await DB.getSettings();
    settingsForm.groomName.value = s.groomName;
    settingsForm.brideName.value = s.brideName;
    settingsForm.weddingDateISO.value = s.weddingDateISO ? s.weddingDateISO.slice(0, 16) : '';
    settingsForm.dateLabelLine1.value = s.dateLabelLine1;
    settingsForm.dateLabelLine2.value = s.dateLabelLine2;
    settingsForm.dateLabelLine3.value = s.dateLabelLine3;
    settingsForm.locationCity.value = s.locationCity;
    settingsForm.locationCountry.value = s.locationCountry;
    settingsForm.venueName.value = s.venueName;
    settingsForm.venueAddress.value = s.venueAddress;
    settingsForm.generalGreeting.value = s.generalGreeting;
    settingsForm.dressCode.value = s.dressCode;
    settingsForm.musicUrl.value = s.musicUrl || '';
    renderStoryEditor(s.story || []);
    renderProgramEditor(s.program || []);
  }

  function renderStoryEditor(story) {
    const wrap = document.getElementById('storyEditor');
    wrap.innerHTML = '';
    story.forEach(item => addStoryRow(item.year, item.text));
  }
  function addStoryRow(year, text) {
    const wrap = document.getElementById('storyEditor');
    const row = document.createElement('div');
    row.className = 'repeat-row';
    row.innerHTML = `<input type="text" class="story-year-in" value="${year || ''}" placeholder="2026" style="max-width:80px;">
      <input type="text" class="story-text-in" value="${text || ''}" placeholder="Un souvenir...">
      <span class="repeat-remove">✕</span>`;
    wrap.appendChild(row);
  }
  document.getElementById('addStoryRow').addEventListener('click', () => addStoryRow('', ''));

  function renderProgramEditor(program) {
    const wrap = document.getElementById('programEditor');
    wrap.innerHTML = '';
    program.forEach(item => addProgramRow(item.time, item.title));
  }
  function addProgramRow(time, title) {
    const wrap = document.getElementById('programEditor');
    const row = document.createElement('div');
    row.className = 'repeat-row';
    row.innerHTML = `<input type="text" class="prog-time-in" value="${time || ''}" placeholder="18:00" style="max-width:80px;">
      <input type="text" class="prog-title-in" value="${title || ''}" placeholder="Cérémonie">
      <span class="repeat-remove">✕</span>`;
    wrap.appendChild(row);
  }
  document.getElementById('addProgramRow').addEventListener('click', () => addProgramRow('', ''));

  document.addEventListener('click', (e) => {
    if (e.target.classList.contains('repeat-remove')) e.target.closest('.repeat-row').remove();
  });

  settingsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const story = Array.from(document.querySelectorAll('#storyEditor .repeat-row')).map(row => ({
      year: row.querySelector('.story-year-in').value.trim(),
      text: row.querySelector('.story-text-in').value.trim()
    })).filter(s => s.text);
    const program = Array.from(document.querySelectorAll('#programEditor .repeat-row')).map(row => ({
      time: row.querySelector('.prog-time-in').value.trim(),
      title: row.querySelector('.prog-title-in').value.trim()
    })).filter(p => p.title);

    const current = await DB.getSettings();
    try {
      await DB.saveSettings({
        groomName: settingsForm.groomName.value.trim(),
        brideName: settingsForm.brideName.value.trim(),
        weddingDateISO: settingsForm.weddingDateISO.value || current.weddingDateISO,
        dateLabelLine1: settingsForm.dateLabelLine1.value.trim(),
        dateLabelLine2: settingsForm.dateLabelLine2.value.trim(),
        dateLabelLine3: settingsForm.dateLabelLine3.value.trim(),
        locationCity: settingsForm.locationCity.value.trim(),
        locationCountry: settingsForm.locationCountry.value.trim(),
        venueName: settingsForm.venueName.value.trim(),
        venueAddress: settingsForm.venueAddress.value.trim(),
        generalGreeting: settingsForm.generalGreeting.value.trim(),
        dressCode: settingsForm.dressCode.value.trim(),
        musicUrl: settingsForm.musicUrl.value.trim(),
        story, program
      });
      toast('Paramètres enregistrés.');
      renderOverview();
    } catch (err) {
      toast('Connexion au serveur impossible — modifications non enregistrées.');
    }
  });

  /* ============================================================
     FORMULAIRE INVITÉ (ajout + édition)
     ============================================================ */
  const guestForm = document.getElementById('guestForm');
  const guestFormTitle = document.getElementById('guestFormTitle');
  const guestSubmitBtn = document.getElementById('guestSubmitBtn');
  const cancelEditBtn = document.getElementById('cancelEditBtn');

  document.getElementById('genCodeBtn').addEventListener('click', () => {
    guestForm.secretCode.value = DB.generateSecretCode();
  });

  guestForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = {
      firstName: guestForm.firstName.value.trim(),
      lastName: guestForm.lastName.value.trim(),
      group: guestForm.group.value,
      numberOfGuests: guestForm.numberOfGuests.value,
      email: guestForm.email.value.trim(),
      phone: guestForm.phone.value.trim(),
      secretCode: guestForm.secretCode.value.trim(),
      personalMessage: guestForm.personalMessage.value.trim(),
      status: guestForm.status.value
    };
    if (!data.firstName || !data.lastName) { toast('Prénom et nom sont obligatoires.'); return; }

    guestSubmitBtn.disabled = true;
    try {
      if (editingId) {
        await DB.updateGuest(editingId, data);
        toast('Invité mis à jour.');
      } else {
        await DB.addGuest(data);
        toast(data.firstName + ' a été ajouté(e).');
      }
      resetGuestForm();
      await renderGuestTable();
      await renderOverview();
    } catch (err) {
      toast('Connexion au serveur impossible — invité non enregistré.');
    }
    guestSubmitBtn.disabled = false;
  });

  function resetGuestForm() {
    guestForm.reset();
    editingId = null;
    guestFormTitle.textContent = 'Ajouter un invité';
    guestSubmitBtn.textContent = 'CRÉER L\'INVITATION';
    cancelEditBtn.style.display = 'none';
  }
  cancelEditBtn.addEventListener('click', resetGuestForm);

  async function editGuest(id) {
    const g = await DB.getGuest(id);
    if (!g) return;
    editingId = id;
    guestForm.firstName.value = g.firstName;
    guestForm.lastName.value = g.lastName;
    guestForm.group.value = g.group;
    guestForm.numberOfGuests.value = g.numberOfGuests;
    guestForm.email.value = g.email || '';
    guestForm.phone.value = g.phone || '';
    guestForm.secretCode.value = g.secretCode;
    guestForm.personalMessage.value = g.personalMessage || '';
    guestForm.status.value = g.status;
    guestFormTitle.textContent = 'Modifier ' + g.firstName + ' ' + g.lastName;
    guestSubmitBtn.textContent = 'ENREGISTRER LES MODIFICATIONS';
    cancelEditBtn.style.display = 'inline-flex';
    document.getElementById('guestFormCard').scrollIntoView({ behavior: 'smooth' });
  }

  /* ============================================================
     TABLEAU DES INVITÉS
     ============================================================ */
  const STATUS_LABEL = { pending: 'En attente', confirmed: 'Confirmé', declined: 'Refusé' };

  async function renderGuestTable(preloadedGuests) {
    const search = document.getElementById('guestSearch').value.trim().toLowerCase();
    const groupFilter = document.getElementById('groupFilter').value;
    const body = document.getElementById('guestTableBody');

    let guests;
    if (preloadedGuests) {
      guests = preloadedGuests;
    } else {
      try { guests = await DB.getGuests(); }
      catch (err) { body.innerHTML = ''; document.getElementById('guestEmpty').textContent = 'Connexion au serveur impossible.'; document.getElementById('guestEmpty').style.display = 'block'; return; }
    }

    if (search) guests = guests.filter(g => (g.firstName + ' ' + g.lastName).toLowerCase().includes(search));
    if (groupFilter) guests = guests.filter(g => g.group === groupFilter);

    body.innerHTML = '';
    document.getElementById('guestEmpty').style.display = guests.length ? 'none' : 'block';

    guests.forEach(g => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${g.firstName} ${g.lastName}</td>
        <td>${g.group}</td>
        <td>${g.numberOfGuests}</td>
        <td><span class="code-chip">${g.secretCode}</span></td>
        <td><span class="status-pill st-${g.status}">${STATUS_LABEL[g.status] || g.status}</span></td>
        <td>${g.checkedIn ? '<span class="status-pill st-confirmed">Arrivé · ' + g.checkInTime + '</span>' : '<span class="status-pill st-pending">Attendu</span>'}</td>
        <td class="row-actions">
          <button class="icon-btn" data-edit="${g.id}" title="Modifier">✎</button>
          <button class="icon-btn" data-link="${g.id}" title="Copier le lien">🔗</button>
          <button class="icon-btn" data-del="${g.id}" title="Supprimer">✕</button>
        </td>`;
      body.appendChild(tr);
    });

    body.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => editGuest(b.dataset.edit)));
    body.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Supprimer cet invité ?')) return;
      await DB.deleteGuest(b.dataset.del);
      renderGuestTable();
      renderOverview();
    }));
    body.querySelectorAll('[data-link]').forEach(b => b.addEventListener('click', async () => {
      const g = await DB.getGuest(b.dataset.link);
      const link = location.origin + location.pathname.replace('admin.html', 'index.html') +
        '?p=' + encodeURIComponent(g.firstName) + '&n=' + encodeURIComponent(g.lastName);
      try { await navigator.clipboard.writeText(link); toast('Lien copié pour ' + g.firstName + '.'); }
      catch (e) { prompt('Copiez ce lien :', link); }
    }));
  }
  document.getElementById('guestSearch').addEventListener('input', renderGuestTable);
  document.getElementById('groupFilter').addEventListener('change', renderGuestTable);

  document.getElementById('exportCsvBtn').addEventListener('click', async () => {
    const guests = await DB.getGuests();
    const rows = [['Prénom', 'Nom', 'Groupe', 'Personnes', 'Code', 'Statut', 'Check-in', 'Heure']];
    guests.forEach(g => rows.push([g.firstName, g.lastName, g.group, g.numberOfGuests, g.secretCode, STATUS_LABEL[g.status], g.checkedIn ? 'Oui' : 'Non', g.checkInTime || '']));
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'invites-mariage.csv'; a.click();
    URL.revokeObjectURL(url);
  });

  /* ============================================================
     VUE D'ENSEMBLE / STATISTIQUES
     ============================================================ */
  async function renderOverview(preloadedStats) {
    let s;
    if (preloadedStats) { s = preloadedStats; }
    else { try { s = await DB.stats(); } catch (err) { return; } }
    document.getElementById('statTotal').textContent = s.total;
    document.getElementById('statConfirmed').textContent = s.confirmed;
    document.getElementById('statPresent').textContent = s.present;
    document.getElementById('statPending').textContent = s.pending;
    const pct = s.confirmed ? Math.round((s.present / s.confirmed) * 100) : 0;
    document.getElementById('progressLabel').textContent = s.present + ' / ' + s.confirmed + ' invités présents';
    document.getElementById('progressBarFill').style.width = pct + '%';
  }

  /* ============================================================
     HISTORIQUE CHECK-IN
     ============================================================ */
  async function renderCheckinHistory(preloadedLog) {
    let log;
    if (preloadedLog) { log = preloadedLog; }
    else { try { log = await DB.getCheckinLog(); } catch (err) { return; } }
    const body = document.getElementById('checkinHistoryBody');
    body.innerHTML = '';
    document.getElementById('checkinEmpty').style.display = log.length ? 'none' : 'block';
    log.forEach(entry => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${entry.name}</td><td>${entry.count}</td><td>${entry.time}</td><td><span class="status-pill st-confirmed">Présent</span></td>
        <td><button class="icon-btn" data-reset="${entry.guestId}" title="Annuler le check-in">↺</button></td>`;
      body.appendChild(tr);
    });
    body.querySelectorAll('[data-reset]').forEach(b => b.addEventListener('click', async () => {
      await DB.resetCheckIn(b.dataset.reset);
      renderCheckinHistory();
      renderGuestTable();
      renderOverview();
      toast('Check-in annulé — l\'invité peut re-scanner son QR code.');
    }));
  }

  /* ============================================================
     INIT — un seul appel réseau (bootstrap) charge tout ce qu'il
     faut d'un coup, au lieu de 4 requêtes séparées vers le backend
     ============================================================ */
  let boot = null;
  try { boot = await DB.getAdminBootstrap(); } catch (err) { /* on retombera sur le chargement individuel ci-dessous */ }

  if (boot) {
    await Promise.all([
      fillSettingsForm(boot.settings),
      renderGuestTable(boot.guests),
      renderOverview(boot.stats),
      renderCheckinHistory(boot.checkinLog)
    ]);
  } else {
    await Promise.all([
      fillSettingsForm(),
      renderGuestTable(),
      renderOverview(),
      renderCheckinHistory()
    ]);
  }
  // Rafraîchissement automatique de l'historique/stats — espacé pour ne pas
  // surcharger le backend en continu (chaque cycle = 2 appels réseau)
  setInterval(() => { renderCheckinHistory(); renderOverview(); }, 20000);
})();
