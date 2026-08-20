/* ============================================================================
   GUEST.JS — logique complète de la page invité unique (index.html)
   Correctif important : les boutons doivent être cliquables IMMÉDIATEMENT,
   sans attendre la fin d'un appel réseau (le backend peut prendre 1-2s).
   La récupération des paramètres se fait donc en tâche de fond, en parallèle
   de l'affichage — jamais en bloquant l'interface.
   ============================================================================ */

(function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  I18N.initSwitcher();

  // Démarré tout de suite, mais jamais attendu avant d'activer l'interface
  const settingsPromise = DB.getSettings();
  let settings = null;
  settingsPromise.then(s => {
    settings = s;
    const initials = s.groomName[0] + ' & ' + s.brideName[0];
    document.querySelectorAll('[data-initials]').forEach(el => el.textContent = initials);
  }).catch(() => { /* le formulaire affichera l'erreur au moment de la connexion */ });

  /* ---------- Particules ambiantes (n'attend rien) ---------- */
  if (!reduceMotion) {
    const wrap = document.getElementById('sparks');
    for (let i = 0; i < 14; i++) {
      const s = document.createElement('div');
      s.className = 'spark';
      s.style.left = Math.random() * 100 + 'vw';
      s.style.bottom = (Math.random() * 30) + 'vh';
      s.style.animationDuration = (8 + Math.random() * 10) + 's';
      s.style.animationDelay = (Math.random() * 10) + 's';
      wrap.appendChild(s);
    }
  }

  /* ---------- Pré-remplissage depuis un lien personnalisé index.html?p=&n= ---------- */
  const urlParams = new URLSearchParams(location.search);
  const prefP = urlParams.get('p');
  const prefN = urlParams.get('n');

  const landingStage = document.getElementById('landingStage');
  const landingGate = document.getElementById('landingGate');
  const authPanel = document.getElementById('authPanel');
  const firstNameInput = document.getElementById('authFirstName');
  const lastNameInput = document.getElementById('authLastName');
  const codeInput = document.getElementById('authCode');
  const authForm = document.getElementById('authForm');
  const authError = document.getElementById('authError');
  const authSubmitBtn = document.getElementById('authSubmitBtn');

  if (prefP) firstNameInput.value = prefP;
  if (prefN) lastNameInput.value = prefN;

  /* ---------- Ces boutons sont utilisables dès l'affichage de la page,
     avant même que les paramètres du mariage soient revenus du serveur ---------- */
  function showAuthPanel() {
    landingGate.classList.add('gate-hidden');
    authPanel.classList.add('panel-visible');
    document.getElementById('gatePhoto').classList.remove('visible');
    document.getElementById('authPhoto').classList.add('visible');
    setTimeout(() => (prefP ? codeInput : firstNameInput).focus(), reduceMotion ? 0 : 450);
  }
  document.getElementById('openInvitationBtn').addEventListener('click', showAuthPanel);
  document.getElementById('authBackBtn').addEventListener('click', () => {
    authPanel.classList.remove('panel-visible');
    landingGate.classList.remove('gate-hidden');
    document.getElementById('authPhoto').classList.remove('visible');
    document.getElementById('gatePhoto').classList.add('visible');
  });
  if (prefP || prefN) setTimeout(showAuthPanel, reduceMotion ? 0 : 900);

  /* ---------- Vérification des identifiants ---------- */
  authForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    authError.classList.remove('show');
    authSubmitBtn.disabled = true;
    authSubmitBtn.textContent = I18N.t('auth_verifying');

    let guest;
    try {
      guest = await DB.findGuestByCredentials(firstNameInput.value, lastNameInput.value, codeInput.value);
    } catch (err) {
      authSubmitBtn.disabled = false;
      authSubmitBtn.textContent = I18N.t('auth_submit');
      authError.textContent = I18N.t('auth_error_network');
      authError.classList.add('show');
      return;
    }

    authSubmitBtn.disabled = false;
    authSubmitBtn.textContent = I18N.t('auth_submit');

    if (!guest) {
      authError.textContent = I18N.t('auth_error_nomatch');
      authError.classList.add('show');
      authPanel.classList.add('shake');
      setTimeout(() => authPanel.classList.remove('shake'), 450);
      return;
    }

    sessionStorage.setItem('currentGuestId', guest.id);
    revealEnvelope(guest);
  });

  /* ============================================================
     ENVELOPPE puis INVITATION (sur la même page, sans redirection)
     ============================================================ */
  function revealEnvelope(guest) {
    landingStage.style.transition = 'opacity .5s ease';
    landingStage.style.opacity = '0';
    setTimeout(() => {
      landingStage.style.display = 'none';
      const envelopeScreen = document.getElementById('envelopeScreen');
      envelopeScreen.style.display = 'flex';
      document.body.style.overflow = 'hidden';

      const envelopeStage = document.getElementById('envelopeStage');
      envelopeStage.addEventListener('click', () => openEnvelope(guest), { once: true });
    }, reduceMotion ? 0 : 520);
  }

  function openEnvelope(guest) {
    const envelopeStage = document.getElementById('envelopeStage');
    const envelopeScreen = document.getElementById('envelopeScreen');
    const mainExperience = document.getElementById('mainExperience');

    envelopeStage.classList.add('open');
    const wait = reduceMotion ? 50 : 1300;
    setTimeout(async () => {
      envelopeScreen.classList.add('gone');
      // Par sécurité : si settingsPromise n'était toujours pas résolue
      // (réseau très lent), on l'attend seulement ici, au dernier moment.
      if (!settings) { try { settings = await settingsPromise; } catch (e) { settings = settings || {}; } }
      fillInvitation(guest);
      mainExperience.classList.add('visible');
      document.body.style.overflow = '';
      initRevealObserver();
      initPassSparks();
      setTimeout(() => envelopeScreen.remove(), 900);
    }, wait);
  }

  /* ---------- Remplissage du contenu de l'invitation ---------- */
  function fillInvitation(guest) {
    const initials = settings.groomName[0] + ' & ' + settings.brideName[0];
    document.getElementById('envInitials').textContent = initials;
    document.getElementById('cardPartner1').textContent = settings.groomName;
    document.getElementById('cardPartner2').textContent = settings.brideName;

    document.getElementById('cardDateMonth').textContent = settings.dateLabelLine2 || '';
    const dayMatch = (settings.dateLabelLine2 || '').match(/\d+/);
    document.getElementById('cardDateDay').textContent = dayMatch ? dayMatch[0] : '';
    document.getElementById('cardDateYear').textContent = settings.dateLabelLine3 || '';
    document.getElementById('cardDayLabel').textContent = settings.dateLabelLine1 || '';

    document.getElementById('detailsVenueName').textContent = settings.venueName;
    document.getElementById('detailsVenueAddress').textContent = settings.venueAddress;

    document.getElementById('greetName').textContent = I18N.t('personal_greet', { name: guest.firstName });
    document.getElementById('personalMessage').textContent = guest.personalMessage && guest.personalMessage.length
      ? guest.personalMessage
      : settings.generalGreeting;

    document.getElementById('passName').textContent = guest.firstName + ' ' + guest.lastName;
    document.getElementById('passCount').textContent = guest.numberOfGuests > 1
      ? I18N.t('pass_count_other', { n: guest.numberOfGuests })
      : I18N.t('pass_count_one');

    // QR code — librairie chargée en local (assets/js/qrcode.min.js), pas de CDN
    const qrContent = QR.buildGuestQrContent(guest);
    QR.render(document.getElementById('qrTarget'), qrContent, 168);

    // Particules flottantes sur la photo
    if (!reduceMotion) {
      const photoSparks = document.getElementById('photoSparks');
      for (let i = 0; i < 10; i++) {
        const s = document.createElement('div');
        s.className = 'spark';
        s.style.left = Math.random() * 100 + '%';
        s.style.bottom = (Math.random() * 20) + '%';
        s.style.animationDuration = (7 + Math.random() * 8) + 's';
        s.style.animationDelay = (Math.random() * 8) + 's';
        photoSparks.appendChild(s);
      }
    }

    // Compte à rebours (effet flip sur changement de valeur)
    startCountdown(settings.weddingDateISO);

    // Parallax réel sur la photo (appliqué au conteneur, jamais sur l'image
    // elle-même — qui porte déjà l'animation Ken Burns via CSS)
    initPhotoParallax();

    // Barre de progression de lecture
    initScrollProgress();

    // Musique
    const musicBtn = document.getElementById('musicToggle');
    const audioEl = document.getElementById('bgMusic');
    musicBtn.style.display = 'flex';
    if (settings.musicUrl) {
      audioEl.src = settings.musicUrl;
    } else {
      musicBtn.classList.add('disabled');
      musicBtn.setAttribute('aria-disabled', 'true');
    }
    let playing = false;
    musicBtn.addEventListener('click', () => {
      if (!settings.musicUrl) return;
      if (playing) { audioEl.pause(); } else { audioEl.play().catch(() => {}); }
      playing = !playing;
      musicBtn.classList.toggle('playing', playing);
    });

    // Partage
    document.getElementById('shareBtn').addEventListener('click', async () => {
      const link = location.origin + location.pathname +
        '?p=' + encodeURIComponent(guest.firstName) + '&n=' + encodeURIComponent(guest.lastName);
      if (navigator.share) {
        try { await navigator.share({ title: I18N.t('share_title'), text: I18N.t('share_text'), url: link }); }
        catch (e) { /* annulé */ }
      } else {
        try { await navigator.clipboard.writeText(link); alert(I18N.t('share_copied')); }
        catch (e) { prompt(I18N.t('share_prompt'), link); }
      }
    });

    // Déconnexion
    document.getElementById('logoutBtn').addEventListener('click', () => {
      sessionStorage.removeItem('currentGuestId');
      window.location.reload();
    });

    // Si l'invité change de langue après avoir vu sa carte, on retraduit
    // aussi les textes générés dynamiquement (le data-i18n générique ne les couvre pas)
    document.addEventListener('langchange', () => {
      document.getElementById('greetName').textContent = I18N.t('personal_greet', { name: guest.firstName });
      document.getElementById('passCount').textContent = guest.numberOfGuests > 1
        ? I18N.t('pass_count_other', { n: guest.numberOfGuests })
        : I18N.t('pass_count_one');
    });
  }

  /* ---------- Compte à rebours (effet flip léger sur changement) ---------- */
  function startCountdown(dateISO) {
    const target = new Date(dateISO);
    const els = {
      d: document.getElementById('cdDays'),
      h: document.getElementById('cdHours'),
      m: document.getElementById('cdMinutes'),
      s: document.getElementById('cdSeconds')
    };
    let prev = { d: null, h: null, m: null, s: null };

    function setFlip(el, value, key) {
      const str = String(value).padStart(key === 'd' ? 3 : 2, '0');
      if (prev[key] === str) return;
      prev[key] = str;
      if (reduceMotion) { el.textContent = str; return; }
      el.classList.add('flipping');
      setTimeout(() => { el.textContent = str; el.classList.remove('flipping'); }, 200);
    }

    function tick() {
      const diff = Math.max(0, target - new Date());
      setFlip(els.d, Math.floor(diff / 86400000), 'd');
      setFlip(els.h, Math.floor((diff % 86400000) / 3600000), 'h');
      setFlip(els.m, Math.floor((diff % 3600000) / 60000), 'm');
      setFlip(els.s, Math.floor((diff % 60000) / 1000), 's');
    }
    tick();
    setInterval(tick, 1000);
  }

  /* ---------- Parallax réel sur la photo (jamais sur l'image animée elle-même) ---------- */
  function initPhotoParallax() {
    if (reduceMotion) return;
    const wrap = document.getElementById('photoParallax');
    const visual = document.getElementById('photoVisual');
    if (!wrap || !visual) return;
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const rect = visual.getBoundingClientRect();
        const offset = rect.top * 0.15; // léger décalage, proportionnel à la position
        wrap.style.transform = 'translateY(' + offset + 'px)';
        ticking = false;
      });
    }, { passive: true });
  }

  /* ---------- Barre de progression de lecture ---------- */
  function initScrollProgress() {
    const bar = document.getElementById('scrollProgress');
    if (!bar) return;
    let ticking = false;
    function update() {
      const h = document.documentElement;
      const scrolled = h.scrollTop;
      const max = h.scrollHeight - h.clientHeight;
      bar.style.width = (max > 0 ? (scrolled / max) * 100 : 0) + '%';
      ticking = false;
    }
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    }, { passive: true });
    update();
  }

  /* ---------- Particules dorées autour du pass (une fois révélé) ---------- */
  function initPassSparks() {
    if (reduceMotion) return;
    const passSection = document.querySelector('.g-pass');
    const wrap = document.getElementById('passSparks');
    if (!passSection || !wrap) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          for (let i = 0; i < 12; i++) {
            const s = document.createElement('div');
            s.className = 'spark';
            s.style.left = Math.random() * 100 + '%';
            s.style.bottom = '0%';
            s.style.animationDuration = (6 + Math.random() * 6) + 's';
            s.style.animationDelay = (Math.random() * 4) + 's';
            wrap.appendChild(s);
          }
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.3 });
    io.observe(passSection);
  }

  /* ---------- Reveal au scroll ---------- */
  function initRevealObserver() {
    const els = document.querySelectorAll('.reveal-on-scroll');
    if (reduceMotion || !('IntersectionObserver' in window)) {
      els.forEach(el => el.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); }
      });
    }, { threshold: 0.15 });
    els.forEach(el => io.observe(el));
  }

  /* ---------- Si une session existe déjà (retour sur le lien), sauter directement à l'invitation ---------- */
  const existingGuestId = sessionStorage.getItem('currentGuestId');
  if (existingGuestId) {
    DB.getGuest(existingGuestId).then(guest => { if (guest) revealEnvelope(guest); }).catch(() => {});
  }
})();
