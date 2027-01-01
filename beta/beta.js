/* Der Server hängt diese Datei inline hinter das Haupt-Skript von beta/app.html.
   Lern-Serie: Eine Frage am Tag reicht. Dazu der Zettel nach der ersten Antwort, die Feier, das Teilen-Bild, Mitteilungen und Freunde (Server: /api/lerntag).
   Sie hängt sich an lernMerken, kartenAntwort und pkAbgeben und ersetzt titelblatt. */
titelblatt = () => { betaStand(); BetaSerie.laden(); };
const BetaSerie = (() => {
  const svg = html => Object.assign(document.createElement('span'), { innerHTML: html }).firstElementChild;  // nur feste Zeichnungen, nie fremder Text
  const striche = () => el('span', { class: 'b-striche', 'aria-hidden': 'true' }, el('i'), el('i'), el('i'), el('i'));  // der Rahmen, Strich für Strich gezogen
  let LT = null, LT_LADEN = null, KARTEN_N = 0, KARTEN_T = null;
  const FLAMME_D = 'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z';
  const FLAMME = `<svg class="b-flamme" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="${FLAMME_D}"/></svg>`;
  const tageWort = n => n === 1 ? 'Tag' : 'Tage', knopf = (text, fn, art = '') => el('button', { type: 'button', class: 'knopf' + art, onclick: fn }, text);
  const laden = () => LT_LADEN ??= api('lerntag').then(stand, () => null).finally(() => { LT_LADEN = null; });
  const einstellen = body => api('lerntag/einstellungen', body).then(stand, e => status(e.message, true));
  const melden = (art, menge) => api('lerntag', { art, menge }).then(stand, () => {});

  // Teile, die tag.js auf der Startseite einhängt. Sie bleiben dieselben Elemente, damit ein Formular beim Neuzeichnen offen bleibt.
  const block = el('section', { class: 'b-serie', 'aria-label': 'Deine Serie', hidden: true }), karte = el('div', { class: 'b-tag' }), freunde = el('section', { class: 'b-freunde', hidden: true }), titel = el('span', {}, 'Serie und Freunde');
  function stand(j) {  // neuer Stand vom Server: überall zeigen; war es das Erste heute, der Zettel
    LT = j;
    const klein = $('t-serie');
    if (klein) klein.replaceChildren(...kurz());
    blockZeigen(); karteZeigen(); freundeZeigen();
    if (j.neu) (j.neu.meilenstein ? feiern : zettel)(j.neu);
    return j;
  }
  function kurz() {  // neben der Überschrift: Die Flamme brennt, sobald heute etwas geschafft ist
    if (!LT?.serie) return [];
    const flamme = svg(FLAMME);
    flamme.toggleAttribute('data-an', LT.geschafft);
    return [flamme, `${LT.serie} ${tageWort(LT.serie)}`];
  }

  // Lernen erkennen: an den Stellen, an denen die App ohnehin speichert
  const altMerken = lernMerken, altKarte = kartenAntwort, altAbgabe = pkAbgeben;
  lernMerken = async function (f, datum, liste, wechsel) {  // ein Teil mehr verstanden
    const vorher = new Set(lernStand(f, datum)), neu = liste.filter(i => !vorher.has(i));
    if (!await altMerken(f, datum, liste, wechsel)) return;
    const a = R[f]?.cache?.[datum], stuecke = a?.abschnitte ? abschnitt(a, 'zusammenfassung').split(/^### /m).slice(1) : [];
    for (const i of neu) melden('teil', Math.round((stuecke[i] || '').split(/\s+/).length / 110));
  };
  const kartenMelden = () => { clearTimeout(KARTEN_T); if (KARTEN_N) { melden('karte', KARTEN_N); KARTEN_N = 0; } };
  kartenAntwort = function (gewusst) {  // gesammelt melden, nicht nach jeder Karte
    altKarte(gewusst);
    KARTEN_N++;
    clearTimeout(KARTEN_T); KARTEN_T = setTimeout(kartenMelden, 5000);
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') kartenMelden(); });
  pkAbgeben = async function () {
    const etwas = PK?.antworten?.some(x => x != null && x !== '');  // leer abgegeben ist kein Lernen
    await altAbgabe();
    if (etwas && PK?.ergebnis) melden('pruefung');
  };

  const wocheTage = () => Array.from({ length: 7 }, (_, i) => iso(new Date(heute.getFullYear(), heute.getMonth(), heute.getDate() - (heute.getDay() + 6) % 7 + i)));
  const punkte = () => wocheTage().map((d, i) => el('i', { 'data-an': LT.tage.includes(d) || null, 'data-heute': d === HEUTE || null, 'data-tag': 'MDMDFSS'[i] }));
  const woche = () => el('span', { class: 'b-woche', role: 'img', 'aria-label': `Diese Woche an ${wocheTage().filter(d => LT.tage.includes(d)).length} von 7 Tagen gelernt` },
    ...punkte());
  function blockZeigen() {
    const n = LT.serie;
    block.hidden = false;
    block.toggleAttribute('data-an', LT.geschafft);
    block.replaceChildren(...[
      el('span', { class: 'b-s-flamme' }, svg(FLAMME)),
      el('p', { class: 'b-s-zahl' }, el('b', {}, String(n)), ` ${tageWort(n)} in Folge`),
      woche(),
      el('p', { class: 'b-s-zeile' }, LT.geschafft ? `Heute geschafft. Morgen wird es Tag ${n + 1}.` : n ? `Eine Frage, dann ist es Tag ${n + 1}.` : 'Eine Frage am Tag reicht.',
        LT.joker ? ` ${LT.joker === 1 ? 'Ein Joker rettet' : 'Zwei Joker retten'} dich, wenn du einen Tag verpasst.` : '', LT.heuteGelernt >= 5 && ` ${LT.heuteGelernt} haben heute schon gelernt.`),
      (n >= 2 || LT.push || window.LH_ERINNERN) && el('p', { class: 'b-s-mehr meta' },
        n >= 2 && el('button', { class: 'b-text-knopf', type: 'button', onclick: () => teilen(n) }, 'Serie teilen'),
        window.LH_ERINNERN ? el('button', { class: 'b-text-knopf', type: 'button', onclick: () => inDerApp('') }, `Erinnerung um ${window.LH_ERINNERN} ausschalten`)
          : LT.push && el('button', { class: 'b-text-knopf', type: 'button', onclick: () => einstellen({ push: null }) }, `Erinnerung um ${LT.uhr} ausschalten`))].filter(Boolean));
  }

  /* ---------- Mitteilungen aufs Gerät: die Erinnerung und „Sag mir Bescheid“ ---------- */
  const iphone = /iP(hone|ad|od)/.test(navigator.userAgent) && !navigator.standalone;
  const geht = () => !IN_APP && 'serviceWorker' in navigator && 'PushManager' in window && Notification.permission !== 'denied';  // die Windows-App meldet sich selbst
  // Ihre Erinnerung kommt als Windows-Hinweis, nur auf diesem PC. LH_ERINNERN setzt sie selbst, wenn sie im Hintergrund weiterläuft: die Uhrzeit, '' heißt aus
  const inDerApp = uhr => { window.LH_ERINNERN = uhr; chrome.webview.postMessage('erinnern:' + uhr); blockZeigen(); karteZeigen(); };
  async function abo() {  // → Zustelladresse des Browsers
    if (await Notification.requestPermission() !== 'granted') throw Error('Ohne Erlaubnis für Mitteilungen geht das nicht. Du kannst sie in den Einstellungen des Browsers erlauben.');
    if (!LT) await laden();
    const reg = await navigator.serviceWorker.ready, schluessel = Uint8Array.from(atob(LT.vapid.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    return (await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: schluessel })).endpoint;
  }
  function karteZeigen() {  // erst fragen, wenn heute etwas geschafft ist, nie vorher
    const nein = knopf('Nein danke', () => { merk('b-erinnern', 'nein'); karteZeigen(); }, ' leise');
    if (!LT.geschafft || LT.push || window.LH_ERINNERN || merk('b-erinnern') === 'nein' || !iphone && !geht() && window.LH_ERINNERN == null) return karte.replaceChildren();
    if (karte.firstChild) return;  // steht schon da, vielleicht mit einer gewählten Uhrzeit
    if (iphone) return karte.replaceChildren(el('div', { class: 'b-erinnern' }, el('h3', {}, 'Ich kann dich morgen erinnern'),
      el('p', {}, 'Dafür muss der Lernhelfer auf dem Home-Bildschirm liegen: auf Teilen tippen, dann „Zum Home-Bildschirm“, und ihn von dort öffnen.'),
      el('div', { class: 'knopfreihe' }, nein)));
    const uhr = el('input', { type: 'time', value: LT.uhr, required: true, 'aria-label': 'Uhrzeit der Erinnerung' });
    karte.replaceChildren(el('form', { class: 'b-erinnern', onsubmit: async e => {
      e.preventDefault();
      try {
        if (IN_APP) inDerApp(uhr.value);
        await einstellen({ uhr: uhr.value, ...!IN_APP && { push: { endpoint: await abo() } } });
        if (LT.push || window.LH_ERINNERN) status(`Mach ich. Ab morgen um ${window.LH_ERINNERN || LT.uhr}, wenn du bis dahin noch nichts gelernt hast.`);
      } catch (x) { status(x.message, true); }
    } },
      el('h3', {}, 'Soll ich dich morgen erinnern?'),
      el('p', {}, 'Nur wenn du bis dahin noch nichts gelernt hast.'),
      el('div', { class: 'knopfreihe' }, el('label', { class: 'b-uhr' }, 'Um ', uhr), el('button', { class: 'knopf', type: 'submit' }, 'Erinnern'), nein),
      el('details', {}, el('summary', {}, 'Was da kommt'), el('p', { class: 'meta' }, 'Ein kurzer Satz, Fach und Thema stehen nie drin. Hast du eine Serie ab drei Tagen, kommt spätabends noch einer. ' + (IN_APP ? 'Die App meldet sich auf diesem PC, solange er läuft.' : 'Die Nachricht läuft über den Dienst deines Browsers (Apple, Google, Microsoft oder Mozilla), gespeichert wird nur die Zustelladresse.')))));
  }
  function bescheid(f) {  // unter „Wird geschrieben“: eine einzige Mitteilung, wenn diese Ausgabe fertig ist
    const r = R[f], ja = () => el('span', { class: 'meta', role: 'status' }, 'Mach ich. Du kannst die Seite schließen.');
    if (r.bescheid) return ja();
    if (!r.auftrag || !geht()) return null;
    const k = knopf('Sag mir Bescheid, wenn sie fertig ist', async () => {
      k.disabled = true;
      try { await api('ausgabe/bescheid', { fach: f, endpoint: await abo() }); r.bescheid = true; k.replaceWith(ja()); }
      catch (e) { k.disabled = false; status(e.message, true); }
    });
    return k;
  }

  /* ---------- Freunde: Wer heute schon gelernt hat, bei dem brennt die Flamme ---------- */
  function freundeZeigen() {
    const ok = LT.freunde.filter(f => !f.offen), bekommen = LT.freunde.filter(f => f.offen === 'bekommen'), gesendet = LT.freunde.filter(f => f.offen === 'gesendet');
    const antwort = (id, ja) => api('freunde/antwort', { id, ja }).then(stand, e => status(e.message, true));
    freunde.hidden = false;
    titel.textContent = 'Serie und Freunde' + (bekommen.length ? `, ${bekommen.length} neu` : ok.length ? `, ${ok.filter(f => f.heute).length} von ${ok.length} heute dabei` : '');
    freunde.replaceChildren(...[el('h3', {}, 'Freunde'),
      ok.length ? el('ul', { class: 'b-f-liste' }, ok.map(f => el('li', { 'data-an': f.heute || null },
        svg(FLAMME), el('span', { class: 'b-f-name' }, f.name), el('span', { class: 'meta' }, `${f.serie} ${tageWort(f.serie)}`))))
        : el('p', { class: 'meta' }, 'Lernt zusammen: Brennt die Flamme, hat jemand heute schon gelernt.'),
      ...bekommen.map(f => el('p', { class: 'b-anfrage' }, el('span', {}, el('b', {}, f.name), ' möchte mit dir lernen.'),
        knopf('Annehmen', () => antwort(f.id, true)), knopf('Ablehnen', () => antwort(f.id, false), ' leise'))),
      gesendet.length && el('p', { class: 'meta' }, `Wartet auf Antwort: ${gesendet.map(f => f.name).join(', ')}`),
      ...LT.name ? [
        el('p', { class: 'meta' }, 'Dein Code: ', el('b', { class: 'b-code' }, LT.code), ' ', el('button', { class: 'b-text-knopf', type: 'button', onclick: codeTeilen }, 'Weitergeben')),
        formular('Code von jemand anderem', 'z. B. K7Q2XM', 'Hinzufügen', code => api('freunde', { code }).then(stand))]
      : [el('p', { class: 'meta' }, 'Freunde sehen deinen Spitznamen, nie deine E-Mail-Adresse.'),
        formular('Dein Spitzname', '', 'Speichern', name => api('forum/name', { name }).then(laden))],
      el('p', {}, el('a', { href: '#/runde/umsatz' }, 'Jemandem eine Frage schicken'))].filter(Boolean));
  }
  function formular(beschriftung, beispiel, knopf, los) {
    const feld = el('input', { type: 'text', required: true, maxlength: 40, placeholder: beispiel || null, autocomplete: 'off', 'aria-label': beschriftung });
    return el('form', { class: 'b-form', onsubmit: async e => {
      e.preventDefault();
      try { await los(feld.value.trim()); } catch (x) { status(x.message, true); }
    } }, el('label', {}, el('span', { class: 'meta' }, beschriftung), feld), el('button', { class: 'knopf', type: 'submit' }, knopf));
  }
  function codeTeilen() {
    const text = `Lern mit mir im Lernhelfer, eine Frage am Tag. Mein Code: ${LT.code}  https://lernhelfer.xyz`;
    if (navigator.share) return navigator.share({ text }).catch(() => {});
    navigator.clipboard.writeText(text).then(() => status('Code kopiert.'), () => status(LT.code));
  }

  /* ---------- Das Erste am Tag: ein Zettel kommt von oben herein, die Flamme zieht sich, die Zahl springt weiter. Antippen öffnet die Feier ---------- */
  const ORT = document.body.appendChild(el('div', { role: 'status' }));  // schon da, bevor der Zettel kommt, sonst liest ihn niemand vor
  const zahl = n => el('span', { class: 'b-zahl', 'aria-hidden': 'true' }, el('span', { class: 'b-alt' }, String(n - 1)), el('span', { class: 'b-neu-zahl' }, String(n)));
  function zettel(neu) {
    const n = neu.serie, z = el('div', { class: 'b-zettel' });
    let uhr;
    const weg = () => { clearTimeout(uhr); z.dataset.weg = ''; setTimeout(() => z.remove(), 400); }, warte = () => { clearTimeout(uhr); uhr = setTimeout(weg, 6000); };
    const kopf = n === 1 ? 'Tag geschafft' : 'Tage in Folge', satz = neu.gerettet ? 'Ein Joker hat deine Serie gerettet.' : `Morgen wird es Tag ${n + 1}.`;
    z.append(el('button', { type: 'button', 'aria-label': `${n} ${kopf}. ${satz}`, onclick: () => { weg(); feiern(neu); }, onfocus: () => clearTimeout(uhr), onblur: warte },
      svg(FLAMME), zahl(n), el('span', {}, el('b', {}, kopf), el('br'), satz)));
    // Nur die Maus hält ihn fest. Ein Finger bricht beim Wischen ab, ohne dass je ein „pointerleave“ kommt, und der Zettel blieb für immer stehen
    const maus = tun => e => { if (e.pointerType === 'mouse') tun(); };
    z.onpointerenter = maus(() => clearTimeout(uhr)); z.onpointerleave = maus(warte);
    let y = 0; z.onpointerdown = e => { y = e.clientY; }; z.onpointermove = e => { if (e.pointerType !== 'mouse' && Math.abs(e.clientY - y) > 14) weg(); };  // wegwischen
    addEventListener('hashchange', weg, { once: true });  // auf der nächsten Seite stünde er nur im Weg
    ORT.replaceChildren(z);
    navigator.vibrate?.(12);
    warte();
  }
  // Die Feier: von selbst nur bei runden Zahlen, sonst wer auf den Zettel tippt
  function feiern(neu) {
    const n = neu.serie, d = el('dialog', { class: 'b-feier', 'aria-labelledby': 'b-feier-titel' });
    d.append(striche(), el('div', { class: 'b-feier-blatt' },
      el('span', { class: 'b-feier-flamme' }, svg(FLAMME)),
      zahl(n),
      el('h2', { id: 'b-feier-titel' }, el('mark', {}, `Tag ${n} geschafft`)),
      el('p', { class: 'b-feier-text' }, neu.meilenstein ? `${n} Tage am Stück. Das schaffen die wenigsten.`
        : neu.gerettet ? 'Ein Joker hat deine Serie gerettet.' : n === 1 ? 'Deine Serie beginnt. Morgen wird es Tag 2.' : `Morgen wird es Tag ${n + 1}.`),
      el('span', { class: 'b-woche', 'aria-hidden': 'true' }, punkte()),
      el('div', { class: 'knopfreihe' },
        el('button', { class: 'knopf voll', type: 'button', autofocus: true, onclick: () => d.close() }, 'Weiter'),
        el('button', { class: 'knopf', type: 'button', onclick: () => teilen(n) }, 'Teilen'))));
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => d.remove());
    document.body.append(d);
    d.showModal();
    navigator.vibrate?.([12, 40, 12]);
  }

  /* Teilen-Bild im Skizzen-Stil (immer hell): Flamme, Zahl, lernhelfer.xyz; für WhatsApp und die Story */
  async function teilen(n) {
    try {
      const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1350 }), g = c.getContext('2d');
      await Promise.all(['800 260px Archivo', '600 56px Archivo'].map(f => document.fonts.load(f))).catch(() => {});
      g.fillStyle = '#fbfbf9'; g.fillRect(0, 0, 1080, 1350);
      g.fillStyle = 'rgba(24,32,56,0.17)';
      for (let x = 30; x < 1080; x += 30) for (let y = 30; y < 1350; y += 30) g.fillRect(x - 1.5, y - 1.5, 3, 3);
      g.save(); g.translate(540 - 168, 170); g.scale(14, 14);
      const p = new Path2D(FLAMME_D);
      g.fillStyle = '#ffe93a'; g.fill(p); g.strokeStyle = '#121212'; g.lineWidth = 0.5; g.lineJoin = g.lineCap = 'round'; g.stroke(p); g.restore();
      g.fillStyle = '#121212'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.font = '800 260px Archivo, system-ui, sans-serif'; g.fillText(String(n), 540, 820);
      g.font = '600 56px Archivo, system-ui, sans-serif';
      const satz = `${tageWort(n)} in Folge gelernt`, w = g.measureText(satz).width;
      g.fillStyle = 'rgba(255,233,58,0.85)'; g.beginPath(); g.moveTo(540 - w / 2 - 18, 900); g.lineTo(540 + w / 2 + 14, 894); g.lineTo(540 + w / 2 + 20, 944); g.lineTo(540 - w / 2 - 12, 950); g.fill();
      g.fillStyle = '#121212'; g.fillText(satz, 540, 936);
      g.font = '600 40px Archivo, system-ui, sans-serif'; g.fillStyle = '#4f535a'; g.fillText('Eine Frage am Tag. lernhelfer.xyz', 540, 1240);
      const datei = new File([await new Promise(ok => c.toBlob(ok, 'image/png'))], `lernhelfer-${n}-tage.png`, { type: 'image/png' });
      const text = `${n} ${tageWort(n)} in Folge gelernt. Eine Frage am Tag mit dem Lernhelfer.`;
      if (navigator.canShare?.({ files: [datei] })) return await navigator.share({ files: [datei], text }).catch(() => {});
      const a = el('a', { href: URL.createObjectURL(datei), download: datei.name });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    } catch (e) { status(e.message, true); }
  }
  return { laden, melden, bescheid, block, karte, freunde, titel, kurz, serie: () => LT?.serie ?? 0, geschafft: () => !!LT?.geschafft };
})();
