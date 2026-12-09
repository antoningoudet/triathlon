/* WattsUp — encart « vers l'app » des outils (Time Goal, Chainring).
 *
 * Ce qui le rend « intelligent » :
 *  - le texte suit ce que la personne vient de calculer (format, temps visé, braquets) ;
 *  - le bouton dépend de l'appareil : iPhone → wattsup.club/ios (TestFlight aujourd'hui, App Store
 *    à la sortie, c'est le site qui redirige), Android → page bêta Android, ordinateur → page bêta
 *    + QR code à scanner avec le téléphone (l'app n'existe que sur mobile) ;
 *  - sur téléphone, un second lien ouvre directement l'app si elle est installée (universal link
 *    wattsup.club/o/explore → onglet Explorer) ;
 *  - la langue suit la page (anglais → /en/), et chaque lien porte utm_source = l'outil.
 *
 * API : WattsUpCTA.mount(el, { lang, tool })  puis  WattsUpCTA.update(ctx) à chaque calcul.
 * ctx = { tag, title, body, campaign }
 */
(function () {
  const SITE = 'https://wattsup.club';
  const T = {
    en: {
      ios: 'Get WattsUp on iPhone',
      android: 'Get WattsUp on Android',
      desktop: 'Get WattsUp',
      open: 'Open the WattsUp app',
      scan: 'Scan with your phone',
      by: 'Free tools by WattsUp',
    },
    fr: {
      ios: 'Installer WattsUp sur iPhone',
      android: 'Installer WattsUp sur Android',
      desktop: 'Découvrir WattsUp',
      open: "Ouvrir l'app WattsUp",
      scan: 'Scanne avec ton téléphone',
      by: 'Outils gratuits par WattsUp',
    },
  };

  function device() {
    const ua = navigator.userAgent || '';
    if (/Android/i.test(ua)) return 'android';
    // iPadOS se présente comme un Mac : on le reconnaît à l'écran tactile
    if (/iPhone|iPod|iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
    return 'desktop';
  }

  function utm(url, tool, campaign) {
    const u = new URL(url);
    u.searchParams.set('utm_source', tool);
    u.searchParams.set('utm_medium', 'tool');
    if (campaign) u.searchParams.set('utm_campaign', campaign);
    return u.toString();
  }

  function links(lang, tool, campaign) {
    const en = lang === 'en' ? '/en' : '';
    const d = device();
    const primary =
      d === 'ios' ? `${SITE}/ios` : d === 'android' ? `${SITE}${en}/beta#android` : `${SITE}${en}/beta`;
    return {
      device: d,
      primary: utm(primary, tool, campaign),
      // QR : la page bêta, qui propose iPhone et Android
      qr: utm(`${SITE}${en}/beta`, tool, campaign),
      // app installée → l'app s'ouvre sur Explorer ; sinon la page « Ouvrir dans WattsUp » du site
      open: `${SITE}/o/explore`,
      home: utm(`${SITE}${en}/`, tool, campaign),
    };
  }

  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // QR code dessiné en SVG (qrcode-generator, chargé seulement sur ordinateur)
  let qrLib = null;
  function loadQR() {
    if (qrLib) return qrLib;
    qrLib = new Promise((resolve) => {
      if (window.qrcode) return resolve(window.qrcode);
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
      s.onload = () => resolve(window.qrcode || null);
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
    });
    return qrLib;
  }
  function qrSVG(lib, text) {
    const q = lib(0, 'M');
    q.addData(text);
    q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges" aria-hidden="true"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#F2F2F2"/><path d="${d}" fill="#0F0F0F"/></svg>`;
  }

  const state = { el: null, lang: 'en', tool: 'tool', ctx: null };

  function buttons(L, t, cls = '') {
    const label = L.device === 'ios' ? t.ios : L.device === 'android' ? t.android : t.desktop;
    const open =
      L.device === 'desktop' ? '' : `<a class="wu-link" href="${esc(L.open)}">${esc(t.open)}</a>`;
    return `<div class="wu-cta-actions ${cls}"><a class="wu-btn" href="${esc(L.primary)}">${esc(label)}<span aria-hidden="true">→</span></a>${open}</div>`;
  }

  function render() {
    const { el, ctx, lang, tool } = state;
    if (!el || !ctx) return;
    const t = T[lang] || T.en;
    const L = links(lang, tool, ctx.campaign);
    const desk = L.device === 'desktop';
    const html = `<div class="wu-cta">
      <div class="wu-cta-top"><span class="wu-logo" aria-label="WattsUp"></span>${ctx.tag ? `<span class="wu-fmt">${esc(ctx.tag)}</span>` : ''}</div>
      <div class="wu-cta-row">
        <div>
          <h3 class="wu-cta-title">${esc(ctx.title)}</h3>
          <p class="wu-cta-body">${esc(ctx.body)}</p>
          ${buttons(L, t)}
        </div>
        ${desk ? `<figure class="wu-qr-box"><div class="wu-qr" aria-hidden="true"></div><figcaption>${esc(t.scan)}</figcaption></figure>` : ''}
      </div>
    </div>`;
    el.innerHTML = html;

    const box = el.querySelector('.wu-qr');
    if (box)
      loadQR().then((lib) => {
        if (lib && box.isConnected) box.innerHTML = qrSVG(lib, L.qr);
        else if (box.isConnected) box.closest('.wu-qr-box, .wu-qr')?.remove();
      });
  }

  let pending = 0;
  window.WattsUpCTA = {
    mount(el, { lang = 'en', tool = 'tool' } = {}) {
      Object.assign(state, { el, lang, tool });
    },
    update(ctx) {
      // les champs bougent à chaque frappe : on regroupe les rendus
      state.ctx = ctx;
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(render);
    },
    links,
  };
})();
