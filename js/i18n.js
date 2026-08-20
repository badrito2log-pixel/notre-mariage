/* ============================================================================
   I18N.JS — traduction de l'interface (Français / English / Soomaali)
   Traduit uniquement les textes fixes de l'interface (boutons, labels,
   messages). Les informations saisies par les mariés (prénoms, lieu, message
   personnel...) restent dans la langue où ils les ont écrites — les traduire
   automatiquement demanderait un champ par langue dans l'admin, ce qui n'est
   pas encore fait.
   ============================================================================ */

const I18N = (function () {
  const STORAGE_KEY = 'wedding_lang';

  const dict = {
    fr: {
      gate_welcome: 'Bienvenue',
      gate_title: 'Vous êtes cordialement invité(e).',
      gate_open_btn: 'OUVRIR MON INVITATION',
      auth_title: 'Votre invitation personnelle',
      auth_lede: 'Veuillez renseigner les informations indiquées sur votre invitation.',
      label_firstname: 'Prénom',
      label_lastname: 'Nom',
      label_code: 'Code secret',
      code_hint: 'Ce code figure sur le message que vous avez reçu.',
      auth_submit: 'ACCÉDER À MON INVITATION',
      auth_verifying: 'Vérification…',
      auth_back: '← Retour',
      auth_error_nomatch: "Les informations saisies ne correspondent pas à une invitation. Veuillez vérifier votre nom, prénom et code secret.",
      auth_error_network: 'Connexion au serveur impossible. Vérifiez votre connexion internet et réessayez.',
      scroll_cue: 'Faites défiler',
      card_tagline: 'vous invitent à célébrer leur mariage',
      countdown_eyebrow: 'Le grand jour approche',
      cd_days: 'Jours', cd_hours: 'Heures', cd_minutes: 'Minutes', cd_seconds: 'Secondes',
      details_eyebrow: 'En la célébration de leur',
      details_title: 'Mariage',
      details_reception: 'Réception à suivre',
      pass_eyebrow: 'Votre entrée',
      pass_title: 'Mon pass',
      pass_note: 'QR code unique et personnel — présentez-le à votre arrivée.',
      pass_count_one: '1 personne',
      pass_count_other: '{n} personnes',
      personal_greet: 'Cher(e) {name},',
      share_btn: 'Partager mon invitation',
      logout_btn: "Ce n'est pas vous ? Revenir en arrière",
      share_title: 'Notre mariage',
      share_text: 'Voici mon invitation',
      share_copied: 'Lien copié dans le presse-papiers.',
      share_prompt: 'Copiez ce lien :'
    },
    en: {
      gate_welcome: 'Welcome',
      gate_title: 'You are cordially invited.',
      gate_open_btn: 'OPEN MY INVITATION',
      auth_title: 'Your personal invitation',
      auth_lede: 'Please enter the details shown on your invitation.',
      label_firstname: 'First name',
      label_lastname: 'Last name',
      label_code: 'Secret code',
      code_hint: 'This code is on the message you received.',
      auth_submit: 'ACCESS MY INVITATION',
      auth_verifying: 'Checking…',
      auth_back: '← Back',
      auth_error_nomatch: "The details you entered don't match an invitation. Please check your first name, last name and secret code.",
      auth_error_network: 'Could not reach the server. Please check your connection and try again.',
      scroll_cue: 'Scroll down',
      card_tagline: 'invite you to celebrate their wedding',
      countdown_eyebrow: 'The big day is coming',
      cd_days: 'Days', cd_hours: 'Hours', cd_minutes: 'Minutes', cd_seconds: 'Seconds',
      details_eyebrow: 'In celebration of their',
      details_title: 'Wedding',
      details_reception: 'Reception to follow',
      pass_eyebrow: 'Your entry pass',
      pass_title: 'My pass',
      pass_note: 'Unique, personal QR code — please show it on arrival.',
      pass_count_one: '1 guest',
      pass_count_other: '{n} guests',
      personal_greet: 'Dear {name},',
      share_btn: 'Share my invitation',
      logout_btn: "Not you? Go back",
      share_title: 'Our wedding',
      share_text: 'Here is my invitation',
      share_copied: 'Link copied to clipboard.',
      share_prompt: 'Copy this link:'
    },
    so: {
      gate_welcome: 'Soo dhawoow',
      gate_title: 'Waa lagugu casuumay si sharaf leh.',
      gate_open_btn: 'FUR MARTIQAADKAYGA',
      auth_title: 'Martiqaadkaaga gaarka ah',
      auth_lede: 'Fadlan geli macluumaadka ku qoran martiqaadkaaga.',
      label_firstname: 'Magaca hore',
      label_lastname: 'Magaca dambe',
      label_code: 'Lambarka qarsoodiga ah',
      code_hint: 'Lambarkan wuxuu ku qoran yahay fariinta aad heshay.',
      auth_submit: 'GAL MARTIQAADKAYGA',
      auth_verifying: 'Hubinaya…',
      auth_back: '← Dib u noqo',
      auth_error_nomatch: 'Macluumaadka aad gelisay lama helin martiqaad la mid ah. Fadlan hubi magacaaga, magaca dambe iyo lambarka qarsoodiga.',
      auth_error_network: 'Xiriirka serverka waa la gaari waayay. Fadlan hubi internetkaaga oo isku day mar kale.',
      scroll_cue: 'Hoos u dhaadhac',
      card_tagline: 'waxay kugu casuumayaan aroosyadooda',
      countdown_eyebrow: 'Maalinta weyn ayaa soo dhowaanaysa',
      cd_days: 'Maalmo', cd_hours: 'Saacado', cd_minutes: 'Daqiiqado', cd_seconds: 'Ilbiriqsi',
      details_eyebrow: 'Xurmo u ah',
      details_title: 'Aroosku',
      details_reception: 'Xafladu way sii socon doontaa',
      pass_eyebrow: 'Tikidhkaaga gelitaanka',
      pass_title: 'Tikidhkayga',
      pass_note: 'Koodh QR gaar ah oo shakhsi ah — soo bandhig marka aad timaado.',
      pass_count_one: 'Qof 1 ah',
      pass_count_other: 'Waa {n} qof',
      personal_greet: '{name},',
      share_btn: 'La wadaag martiqaadkayga',
      logout_btn: 'Adiga ma tihid? Dib u noqo',
      share_title: 'Aroosyadeenna',
      share_text: 'Kani waa martiqaadkayga',
      share_copied: 'Linkiga waa la koobiyeeyay.',
      share_prompt: 'Koobiyee linkigan:'
    }
  };

  let current = localStorage.getItem(STORAGE_KEY) || 'fr';
  if (!dict[current]) current = 'fr';

  function t(key, vars) {
    let str = (dict[current] && dict[current][key]) || dict.fr[key] || key;
    if (vars) {
      Object.keys(vars).forEach(k => { str = str.replace('{' + k + '}', vars[k]); });
    }
    return str;
  }

  function applyStatic() {
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    document.documentElement.lang = current;
    document.querySelectorAll('.lang-btn').forEach(b => b.classList.toggle('active', b.dataset.lang === current));
  }

  function setLang(lang) {
    if (!dict[lang]) return;
    current = lang;
    localStorage.setItem(STORAGE_KEY, lang);
    applyStatic();
    document.dispatchEvent(new CustomEvent('langchange', { detail: { lang } }));
  }

  function getLang() { return current; }

  function initSwitcher() {
    document.querySelectorAll('.lang-btn').forEach(btn => {
      btn.addEventListener('click', () => setLang(btn.dataset.lang));
    });
    applyStatic();
  }

  return { t, setLang, getLang, applyStatic, initSwitcher };
})();
