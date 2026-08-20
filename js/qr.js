/* ============================================================================
   QR.JS
   Génération et lecture de QR codes.
   Génération : librairie qrcodejs (cdnjs) — voir <script> en fin de <head>.
   Lecture caméra : librairie jsQR (cdnjs).
   ============================================================================ */

const QR = (function () {

  /**
   * Dessine un QR code dans un élément DOM.
   * @param {HTMLElement} el - conteneur cible (sera vidé puis rempli)
   * @param {string} text - contenu encodé
   * @param {number} size - taille en pixels
   */
  function render(el, text, size) {
    if (!el) return;
    el.innerHTML = '';
    try {
      new QRCode(el, {
        text: text,
        width: size || 180,
        height: size || 180,
        colorDark: '#2A241D',
        colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel.M
      });
    } catch (e) {
      el.textContent = 'QR indisponible';
      console.error('Erreur de génération QR', e);
    }
  }

  /**
   * Construit le contenu textuel encodé dans le QR d'un invité.
   * Affiche le nom et prénom en clair (lisible par n'importe quelle app de
   * scan), tout en gardant un token sur une ligne dédiée pour que la
   * validation du check-in reste fiable et non falsifiable.
   */
  function buildGuestQrContent(guest) {
    return guest.firstName + ' ' + guest.lastName + '\nToken: ' + guest.qrToken;
  }

  /**
   * Extrait un token depuis le texte brut décodé par le scanner.
   * Formats acceptés : "Prénom Nom\nToken: XXXX" (format actuel),
   * une URL contenant ?token=XXXX (ancien format), ou un token brut.
   */
  function extractToken(rawText) {
    if (!rawText) return null;
    const labelled = rawText.match(/Token:\s*(\S+)/i);
    if (labelled) return labelled[1];
    try {
      const url = new URL(rawText);
      const t = url.searchParams.get('token');
      if (t) return t;
    } catch (e) {
      /* pas une URL valide, on continue */
    }
    return rawText.trim();
  }

  /**
   * Démarre le scan caméra en continu sur une balise <video>, dessine
   * chaque frame sur un <canvas> caché, et appelle onResult(token) dès
   * qu'un QR est détecté. Retourne une fonction stop().
   */
  function startScanner(videoEl, canvasEl, onResult, onError) {
    let stream = null;
    let running = false;
    const ctx = canvasEl.getContext('2d');

    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      .then(s => {
        stream = s;
        videoEl.srcObject = s;
        return videoEl.play();
      })
      .then(() => {
        running = true;
        requestAnimationFrame(loop);
      })
      .catch(err => {
        if (onError) onError(err);
      });

    function loop() {
      if (!running) return;
      if (videoEl.readyState === videoEl.HAVE_ENOUGH_DATA) {
        canvasEl.width = videoEl.videoWidth;
        canvasEl.height = videoEl.videoHeight;
        ctx.drawImage(videoEl, 0, 0, canvasEl.width, canvasEl.height);
        const imageData = ctx.getImageData(0, 0, canvasEl.width, canvasEl.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code && code.data) {
          const token = extractToken(code.data);
          stop();
          onResult(token);
          return;
        }
      }
      requestAnimationFrame(loop);
    }

    function stop() {
      running = false;
      if (stream) {
        stream.getTracks().forEach(t => t.stop());
        stream = null;
      }
    }

    return stop;
  }

  return { render, buildGuestQrContent, extractToken, startScanner };
})();
