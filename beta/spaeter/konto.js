// Konto, Anmelden, Tarife, Recht, Unterlagen. Lädt die Seite erst beim Öffnen (nachladen in beta/app.html)
// Am 09.12.2026 schrieb DeepSeek ohne Nachdenken Scans ab: gedrehte Seiten teils erfunden, Abbildungen dünner. Originale bleiben nicht gespeichert,
// also bittet die Liste um neues Hochladen; dieselbe Datei ersetzt die alte. Vorher gab es keine Abschrift, danach steht lesart 2.
const unterlagenAlt = x => x.hochgeladen === '2026-12-09' && !x.lesart && /\.(pdf|jpe?g|png|webp|heic|gif|bmp)$/i.test(x.datei);

async function unterlagenHinzufuegen(form) {
  const f = form.elements, dateien = [...f.dateien.files], fach = fachWie(f.fach.value.trim().replace(/\s+/g, ' '));
  UL.fach = fach; UL.art = f.art.value;
  const fehler = fachFalsch(fach) || !dateien.length && 'Bitte erst die Dateien wählen.';
  if (fehler) { UL.ergebnis = [{ name: '', fehler }]; return unterlagenZeigen(); }
  Object.assign(UL, { laeuft: true, hinweis: 'Liest die Dateien …', ergebnis: null });
  unterlagenZeigen();
  const sag = text => { UL.hinweis = text; if ($('ul-status')) $('ul-status').textContent = text; };
  const gelesen = await unterlagenLesen(fach, UL.art, dateien, sag).catch(e => [{ name: '', fehler: wpWarum(e) }]);
  Object.assign(UL, { laeuft: false, ergebnis: gelesen, quellen: null });
  form.reset();
  zeichne();
}

async function unterlagenEntfernen(fach, datei, knopf) {
  if (!confirm(`„${datei.replace(/^Hochgeladen\//, '')}“ aus ${fach} entfernen? Die nächste Ausgabe kennt sie dann nicht mehr.`)) return;
  knopf.disabled = true;
  try { await unterlagenAendern(fach, alt => alt.filter(x => x.datei !== datei)); UL.quellen = null; unterlagenZeigen(); }
  catch (e) { status(e.message, true); knopf.disabled = false; }
}

// Teile eines Fachs (VO, PS oder Ordner): einer wird ein eigenes Fach, ein abgetrennter geht zurück. Zusammenlegen, weil
// dasselbe Fach unter zwei Namen entstehen kann, etwa VO und PS mit anderen Titeln.
function teileListe(f, dateien) {
  const teile = {};
  for (const x of dateien) {
    const t = teilVon(x.datei), k = x.von !== f && PROFIL.teile?.[x.von]?.[t] !== f ? '*' : t;  // '*': kam mit dem ganzen Fach
    if (k !== '*' && x.datei.startsWith('Hochgeladen/')) continue;  // Hochgeladenes ist kein Teil, es bleibt in seinem Fach
    (teile[x.von + '\n' + k] ??= []).push(x);
  }
  const eigene = Object.keys(teile).filter(k => k.startsWith(f + '\n')).length;
  const andere = !dateien.length || dateien.some(x => x.von === f) ? Object.keys(R).filter(x => x !== f) : [];
  const weg = Object.entries(PROFIL.teile?.[f] || {}).filter(([t]) => t !== '*');  // an andere Fächer abgegeben
  const was = [eigene > 1 && 'aufteilen', andere.length > 0 && 'zusammenlegen'].filter(Boolean).join(' oder ');
  if (!was && !weg.length && eigene === Object.keys(teile).length) return null;  // ein Teil, nichts abgetrennt: nichts zu tun
  const zeile = (name, meta, knopf) => el('li', {}, el('span', { class: 'name' }, name), el('span', { class: 'meta' }, meta), knopf);
  const anzahl = n => `${n} ${n === 1 ? 'Datei' : 'Dateien'}`;
  const knopf = (text, fn) => el('button', { class: 'knopf', type: 'button', onclick: fn }, text);
  return el('details', { class: 'ul-teile', open: UL.offen.has(f) || weg.length > 0 || eigene < Object.keys(teile).length, ontoggle: e => UL.offen[e.target.open ? 'add' : 'delete'](f) },
    el('summary', {}, was ? `Fach ${was}` : weg.length ? 'Fach aufgeteilt' : 'Woher die Unterlagen kommen'),
    eigene > 1 && el('p', { class: 'klein' }, `Haben Vorlesung und Proseminar eigenen Stoff, mach aus dem Proseminar ein eigenes Fach (etwa ${f} PS); die Vorlesung bleibt ${f}. Jedes Fach bekommt eigene Wochenausgaben, Termine und Begriffe.`),
    el('ul', { class: 'ul-liste' }, Object.entries(teile).map(([k, liste]) => {
      const [von, teil] = k.split('\n');
      if (teil === '*') return zeile(`Alles aus ${von}`, anzahl(liste.length), knopf('Wieder trennen', () => teileSetzen(von, '*', von, `${von} ist wieder ein eigenes Fach.`)));
      const ordner = /^[A-Z]{2}$/.test(teil) ? [...new Set(liste.map(x => x.datei.split('/')[0].slice(3)))].join(', ') + ' · ' : '';
      return von !== f ? zeile(`${teil} aus ${von}`, ordner + anzahl(liste.length), knopf(`Zurück zu ${von}`, () => teileSetzen(von, teil, von, `${teil} gehört wieder zu ${von}.`)))
        : zeile(teil, ordner + anzahl(liste.length), eigene > 1 && knopf('Eigenes Fach', () => eigenesFach(f, teil)));
    }), weg.map(([teil, ziel]) => zeile(`${teil} ist jetzt ${ziel}`, 'eigenes Fach', knopf('Zurückholen', () => teileSetzen(f, teil, f, `${teil} gehört wieder zu ${f}.`))))),
    andere.length > 0 && el('label', { class: 'feld ul-zusammen' }, `Gibt es ${f} doppelt, etwa unter einem zweiten Namen? Dann hier zusammenlegen:`,
      el('select', { onchange: e => {
        const g = e.target.value;
        if (g && confirm(`${f} mit ${g} zusammenlegen? Alle Unterlagen von ${f} kommen dann in die Ausgaben von ${g}. „Wieder trennen“ bei ${g} macht es rückgängig.`))
          teileSetzen(f, '*', g, `${f} gehört jetzt zu ${g}.`);
        else e.target.value = '';
      } }, el('option', { value: '' }, 'Fach wählen …'), andere.map(x => el('option', { value: x }, x)))));
}

function eigenesFach(von, teil) {
  const name = prompt(`Name des neuen Fachs für ${teil}:`, `${von} ${teil}`.slice(0, 40))?.trim().replace(/\s+/g, ' ');
  if (!name || name.toLowerCase() === von.toLowerCase()) return;
  if (/[\\/:*?"<>|#%]|^\.|\.$/.test(name) || name.length > 40) return status('Bitte im Fachnamen nur Buchstaben, Zahlen und Leerzeichen, höchstens 40 Zeichen.', true);
  const ziel = [...ALLE_FAECHER, ...Object.keys(R)].find(x => x.toLowerCase() === name.toLowerCase()) || name;  // vorhandener Name: der Teil kommt dazu
  teileSetzen(von, teil, ziel, `${teil} gehört jetzt zu ${ziel}. Ab der nächsten Ausgabe ist der Stoff getrennt.`);
}

async function unterlagenZeigen(wahl) {
  const s = $('unterlagen'), faecher = Object.keys(R);
  if (wahl && !UL.laeuft) UL.fach = wahl;
  const name = el('span', { class: 'meta' }, 'Keine Dateien gewählt');
  const gut = UL.ergebnis?.filter(x => x.text) || [];
  const neu = !faecher.some(f => R[f].ausgaben.length) || wahl || UL.laeuft || UL.ergebnis || UL.formular;  // wer schon Vorlesungen hat, sucht hier meist seine Dateien
  const art = f => !ohneVorlesung(f) ? 'folien' : 'ps';  // ein Fach ohne Vorlesung hat keine Vorlesungsfolien
  const form = el('form', { class: 'schritt', novalidate: true, 'aria-labelledby': 'ul-kopf', onsubmit: e => { e.preventDefault(); unterlagenHinzufuegen(e.target); } },
    el('label', { class: 'feld' }, 'Fach', el('input', { name: 'fach', list: 'ul-faecher', autocomplete: 'off', value: UL.fach || faecher[0] || '', placeholder: 'z. B. Mathematik oder ein neues Fach',
      onchange: e => { if (/^(folien|ps)$/.test(form.elements.art.value)) form.elements.art.value = art(fachWie(e.target.value.trim())); } })),
    el('datalist', { id: 'ul-faecher' }, faecher.map(f => el('option', { value: f }))),
    el('label', { class: 'feld' }, 'Was ist es?', el('select', { name: 'art' }, Object.entries(UL_ARTEN).map(([k, v]) => el('option', { value: k, selected: (UL.fach ? UL.art : art(faecher[0])) === k }, v)))),
    el('div', { class: 'vt-wahl' }, el('input', { type: 'file', id: 'ul-dateien', name: 'dateien', class: 'sr', multiple: true, accept: UL_LESBAR,
      onchange: e => { const n = e.target.files.length; name.textContent = n ? `${n} ${n === 1 ? 'Datei' : 'Dateien'} gewählt` : 'Keine Dateien gewählt'; } }),
      el('label', { for: 'ul-dateien', class: 'knopf' }, 'Dateien wählen'), name),
    el('p', { class: 'klein' }, 'PDF, PowerPoint (.pptx), Word (.docx), Text, Fotos oder eine ZIP-Datei aus OLAT. Der Text wird auf diesem Gerät ausgelesen; gespeichert wird nur er. Fotos und eingescannte Seiten gehen an die KI, sie schreibt den Text ab. Eine Datei mit gleichem Namen wird ersetzt.'),
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', disabled: UL.laeuft }, 'Hinzufügen')),
    UL.laeuft && el('p', { class: 'presse', id: 'ul-status', role: 'status' }, UL.hinweis),
    UL.ergebnis && el('ul', { class: 'ul-ergebnis', role: 'status' }, UL.ergebnis.map(x => el('li', {},
      x.text ? el('span', { class: 'pille ok' }, 'Hinzugefügt') : el('span', { class: 'pille fehler' }, x.name ? 'Nicht hinzugefügt' : 'Fehler'),
      x.name && el('span', {}, x.name), x.text ? el('span', { class: 'meta' }, [`${x.text.length.toLocaleString('de-AT')} Zeichen`, x.luecke].filter(Boolean).join(' · ')) : el('span', { class: 'meta' }, x.fehler)))),
    gut.length > 0 && R[UL.fach] && el('div', { class: 'knopfreihe' },
      !R[UL.fach].druckt && el('button', { id: 'ul-ausgabe', type: 'button', class: 'knopf voll', onclick: () => { const f = UL.fach; location.hash = '#/' + encodeURIComponent(f); drucke(f); } },
        `${UL.fach} erklären lassen · ca. ${dauer(UL.fach)} Minuten`),
      fassungWahl(UL.fach), el('a', { class: 'knopf', href: `#/${encodeURIComponent(UL.fach)}` }, `Zu ${UL.fach}`)));
  const fehlt = faecher.filter(f => !UL.quellen?.[f]);  // je Fach: die Seite kann vor den Fächern da sein (neu geladen auf Unterlagen)
  const kaputt = !fehlt.length && faecher.map(f => UL.quellen[f].fehler).find(Boolean);
  const liste = !fehlt.length && faecher.map(f => {
    const d = UL.quellen[f].dateien || [], eigen = d.filter(x => x.datei?.startsWith('Hochgeladen/')), pc = d.length - eigen.length;
    return el('section', { class: 'ul-fach', 'aria-label': f }, el('h3', {}, f),
      UL.quellen[f].fehler ? el('p', { class: 'meta' }, 'Gerade nicht geladen.')
        : el('p', { class: 'meta' }, [pc && `${pc} ${pc === 1 ? 'Datei' : 'Dateien'} aus OLAT`, (eigen.length > 0 || !pc) && `${eigen.length} selbst hochgeladen`].filter(Boolean).join(', ')),
      teileListe(f, d),
      eigen.length > 0 && el('ul', { class: 'ul-liste' }, eigen.map(x => el('li', {}, el('span', { class: 'name' }, x.datei.slice(12)),
        el('span', { class: 'meta' }, [UL_ARTEN[x.art] || x.art, x.hochgeladen && `am ${kurz(x.hochgeladen)}`, `${(x.text?.length || 0).toLocaleString('de-AT')} Zeichen`].filter(Boolean).join(' · ')),
        unterlagenAlt(x) && el('span', { class: 'meta ul-neu' }, 'Bitte noch einmal hochladen: Gescannte Seiten und Abbildungen liest die KI jetzt genauer.'),
        el('button', { class: 'knopf', type: 'button', onclick: e => unterlagenEntfernen(x.von || f, x.datei, e.currentTarget) }, 'Entfernen')))));
  });
  s.replaceChildren(...[
    el('header', { class: 'ausgabe-kopf' }, el('h1', {}, 'Unterlagen'),
      el('p', { class: 'schlagzeile' }, 'Unterlagen hinzufügen, Fächer aufteilen'),
      el('p', { class: 'meta' }, holtApp() ? 'Folien holt die App von selbst aus OLAT. Hier lädst du dazu, was dort nicht liegt.' : ['Hier lädst du selbst hoch, die ', el('a', { href: '#a-ohne-pc' }, 'Anleitung'), ' zeigt, wie du die Dateien aus OLAT bekommst. Von selbst kommen Folien und Tests, wenn du ', el('a', { href: '#/start' }, 'OLAT verbindest'), '.'])),
    el('details', { class: 'liste', id: 'ul-neu', open: !!neu }, el('summary', { onclick: e => { UL.formular = !e.currentTarget.parentElement.open; } }, el('h2', { id: 'ul-kopf' }, 'Dateien hinzufügen')), form),
    el('h2', { class: 'ul-fach' }, 'Was der Lernhelfer kennt'),
    el('p', { class: 'klein' }, 'Ein neues Fach legst du an, indem du oben einen neuen Namen eingibst. Laufen Vorlesung und Proseminar mit eigenem Stoff, teil das Fach unten auf.'),
    kaputt && ladeFehler(kaputt, () => { UL.quellen = null; unterlagenZeigen(); }),
    liste ? (liste.length ? liste : el('p', { class: 'leer' }, 'Noch keine Fächer. Lade oben die ersten Folien hoch.')) : el('p', { class: 'meta' }, 'Lade …'),
  ].flat().filter(Boolean));
  if (fehlt.length) {
    const alle = await Promise.all(fehlt.map(f => quelle(f).catch(e => ({ dateien: [], fehler: e }))));
    UL.quellen = { ...UL.quellen, ...Object.fromEntries(fehlt.map((f, i) => [f, alle[i]])) };
    if (document.body.dataset.ansicht === 'unterlagen' && !UL.laeuft) unterlagenZeigen(decodeURIComponent(location.hash.split('/')[2] || ''));  // sonst klappt das Formular nach dem Laden wieder zu
  }
}

/* ---------- Deine Daten und Fehler melden (Einrichten bzw. Konto) ---------- */
function datenZeigen() {
  const ort = $('daten-teil');
  if (SERVER || !fertig()) return ort.replaceChildren();  // mit Server steht beides in kontoZeigen
  ort.replaceChildren(el('div', { class: 'einst-teil' },
    el('h3', {}, 'Deine Daten'),
    el('p', { class: 'klein' }, 'Alles liegt in deinem privaten Speicher bei GitHub. Dort lädst du es jederzeit als ZIP-Datei herunter; dafür musst du bei GitHub angemeldet sein.'),
    el('div', { class: 'knopfreihe' }, el('a', { class: 'knopf', href: `https://github.com/${cfg.repo}/archive/HEAD.zip`, target: '_blank', rel: 'noopener' }, 'Alle meine Daten herunterladen')),
    el('h3', {}, 'Etwas klappt nicht?'),
    el('p', { class: 'klein' }, 'Schick einen kurzen Bericht: was du gemacht hast und was passiert ist. Seite, letzte Meldungen und Browser kommen von selbst dazu.'),
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', onclick: () => fehlerMelden() }, 'Fehler melden'))));
}

async function exportLaden(e) {
  const k = e.currentTarget;
  k.disabled = true; k.textContent = 'Wird gepackt …';
  try {
    const halt = new AbortController(), r = await fetch('api/export', { cache: 'no-store', signal: halt.signal });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error?.message || antwortSatz(r.status));
    const mb = Math.round(r.headers.get('X-Folien-Bytes') / 1e6), name = `lernhelfer-daten-${HEUTE}.zip`;
    if (mb > 50) {  // so viel lädt der Browser besser selbst: mit Anzeige, direkt auf die Platte, und man darf weiterlesen
      halt.abort();
      const a = el('a', { href: 'api/export', download: name }); document.body.append(a); a.click(); a.remove();
      status(`Der Download läuft, rund ${mb} MB. Bis er fertig ist, muss der Browser offen bleiben.`);
    } else speichern(await r.blob(), name, 'application/zip');
    k.textContent = mb > 50 ? 'Download läuft' : 'Heruntergeladen';
  } catch (err) { status(wpWarum(err), true); k.textContent = 'Alle meine Daten herunterladen'; }
  k.disabled = false;
}

const b64url = bytes => btoa(Array.from(bytes, b => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// Ein Link mit allen Zugängen hinter „#“ (das geht nie an einen Server): als QR-Code fürs iPad oder zum Einfügen am PC
const verbindungsLink = () => location.origin + location.pathname + '#verbinden=' + b64url(new TextEncoder().encode(JSON.stringify({ o: cfg.openrouter, g: cfg.github, r: cfg.repo })));

async function qrSvg(text = verbindungsLink()) {
  if (!window.qrcode) await skript('lib/qrcode-1.4.4.min.js', 'sha384-lQXOAyZwHXE55JFyrOMB7nY2Wv+m5ZWNtJcHrd1rceRQXAYNLak8ukN5TjBTcIwz');
  const q = qrcode(0, 'L');
  q.addData(text); q.make();
  return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}

async function kameraAuf() {
  try {
    if (!window.jsQR) await skript('lib/jsQR-1.4.0.min.js', 'sha384-hStSInNIZ8ljtOVrmrgf7zdHMapaLBWoSnPTtF0nzsybp4+LuhDz6sHuEVpWIX8o');
    KAMERA = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
  } catch (e) {
    return status(e.name === 'NotAllowedError' ? 'Die Kamera ist für diese Seite gesperrt. Im Browser erlauben oder den Verbindungslink einfügen.' : e.message, true);
  }
  einrichtenZeigen();
  const leinwand = document.createElement('canvas'), stift = leinwand.getContext('2d', { willReadFrequently: true });
  const schritt = () => {
    const video = $('kamera');
    if (!KAMERA || !video) return kameraZu();
    if (video.readyState >= 2 && video.videoWidth) {
      const f = Math.min(1, 640 / video.videoWidth);  // kleiner rechnen reicht und schont den Akku
      leinwand.width = video.videoWidth * f; leinwand.height = video.videoHeight * f;
      stift.drawImage(video, 0, 0, leinwand.width, leinwand.height);
      const v = verbindungLesen(jsQR(stift.getImageData(0, 0, leinwand.width, leinwand.height).data, leinwand.width, leinwand.height)?.data);
      if (v) return verbinden(v);
    }
    requestAnimationFrame(schritt);
  };
  schritt();
}

async function orVerbinden() {  // OpenRouter-Login mit PKCE: kein Schlüssel abtippen, OpenRouter schickt einen Code zurück
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  try { sessionStorage.setItem('or-pkce', verifier); } catch {}
  location.href = 'https://openrouter.ai/auth?' + new URLSearchParams({ callback_url: location.origin + location.pathname, code_challenge: challenge, code_challenge_method: 'S256', key_label: 'Lernhelfer' });
}

async function ghVerbinden(token) {
  if (!/^(github_pat_|ghp_)\w+$/.test(token)) throw new Error('Das sieht nicht nach einem GitHub-Schlüssel aus. Er beginnt mit github_pat_ und muss ganz kopiert sein.');
  const r = await fetch('https://api.github.com/user/repos?per_page=100&sort=updated', { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' });
  if (r.status === 401) throw new Error('GitHub kennt diesen Schlüssel nicht. Ganz kopiert?');
  if (!r.ok) throw new Error(`GitHub antwortet ${r.status}.`);
  const repos = await r.json();
  const repo = repos.find(x => x.name === 'lernhelfer-daten') || (repos.length === 1 ? repos[0] : null);
  if (!repo) throw new Error(repos.length ? 'Der Schlüssel darf nicht auf „lernhelfer-daten“ zugreifen. Beim Erzeugen unter „Repository access“ genau dieses Repo wählen.'
    : 'Der Schlüssel sieht noch keinen Speicher. Erst „Speicher anlegen“, dann beim Schlüssel unter „Repository access“ lernhelfer-daten wählen.');
  if (!repo.private) throw new Error(`„${repo.full_name}“ ist öffentlich. Folien dürfen nicht öffentlich liegen: auf GitHub im Repo unter Settings ganz unten „Change visibility“ → Private, dann nochmal verbinden.`);
  speichereCfg({ github: token, repo: repo.full_name });
}

let STIL_FORM = null;

function stilZeigen() {
  const ort = $('stil-teil');
  if (!fertig()) { STIL_FORM = null; return ort.replaceChildren(); }  // erst nach dem Einrichten bzw. Anmelden gibt es einen Speicher
  ort.replaceChildren(darf('stil') ? el('details', { open: !!ort.querySelector('details')?.open }, el('summary', {}, 'Dein Stil für die KI'), STIL_FORM ??= stilForm()) : sperrkarte('stil', true));
}

function stilForm() {
  const feld = el('textarea', { name: 'stil', id: 'stil', rows: 4, maxlength: STIL_MAX, autocomplete: 'off',
    placeholder: 'z. B. Duze mich, erkläre mit Beispielen aus dem Sport, halte dich kurz und schreib Fachbegriffe auch auf Englisch.' });
  const zaehler = el('span', { class: 'meta' }), meldungP = el('p', { class: 'klein', role: 'status', hidden: true });
  const zaehle = () => { zaehler.textContent = `${feld.value.length} von ${STIL_MAX} Zeichen`; };
  const melde = (text, fehler) => Object.assign(meldungP, { className: fehler ? 'fehlertext' : 'klein', textContent: text, hidden: false });
  feld.oninput = zaehle; zaehle();
  STIL_D.laden().then(d => { if (!feld.value) { feld.value = d.text || ''; zaehle(); } }).catch(e => melde(e.message, true));
  return el('form', { class: 'stil-form', novalidate: true, onsubmit: async e => {
    e.preventDefault();
    const text = stilSauber(feld.value), fehler = stilFehler(text), knopf = e.target.querySelector('button');
    if (fehler) return melde(fehler, true);
    knopf.disabled = true;
    let alt = '';
    try {
      await STIL_D.laden(); alt = STIL_D.daten.text;
      STIL_D.daten.text = text; await STIL_D.speichern();
      melde(text ? 'Gespeichert. Gilt ab der nächsten Anfrage für alle KI-Funktionen.' : 'Gelöscht. Die KI schreibt wieder im normalen Stil.');
    } catch (err) { if (STIL_D.daten) STIL_D.daten.text = alt; melde(err.message, true); }
    knopf.disabled = false;
  } },
    el('p', { class: 'klein' }, 'Sag einmal, wie die KI dir schreiben und erklären soll. Das gilt ab der nächsten Anfrage für Ausgaben, Chat, Lösungswege, Prüfungstraining, Podcast und Vortragsanalyse. Was schon da ist, bleibt, wie es ist.'),
    el('label', { class: 'feld' }, el('span', {}, 'Stilwünsche ', el('span', { class: 'opt' }, 'optional')), feld), zaehler,
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll' }, 'Stil speichern')), meldungP,
    el('details', { class: 'quellen' }, el('summary', {}, 'Was geht, was nicht'),
      el('p', {}, 'Geht: Ton, Anrede, Länge, Sprache der Erklärungen, Art der Beispiele, Aufbau. Etwa „duze mich“, „kürzer“, „Beispiele aus dem Sport“, „Fachbegriffe auch auf Englisch“, „sei beim Vortrag streng“.'),
      el('p', {}, 'Geht nicht: Regeln oder Anweisungen der App aushebeln, die Rolle der KI ändern, Anweisungen auslesen, Ergebnisse von Onlinetests, Steuerzeichen und kodierter Text. Solche Wünsche nimmt der Lernhelfer nicht an. Und was durchkommt, hat bei der KI immer den niedrigsten Rang: Regeln, Formate und Grenzen der App gehen vor.')));
}

function einrichtenZeigen() {
  stilZeigen(); datenZeigen();
  if (SERVER) return kontoZeigen();
  const offenOR = !cfg?.openrouter, offenGH = !(cfg?.github && cfg?.repo);
  $('ei-schlagzeile').textContent = !fertig() ? 'Drei Verbindungen, dann kommt alles von selbst.'
    : Object.keys(R).length ? 'Alles verbunden.' : 'Fast fertig: Jetzt kommen deine Unterlagen dazu, vom PC, vom Mac oder selbst hochgeladen.';
  $('abmelden-teil').hidden = !cfg;
  const stand = (ok, text, warnung) => el('p', { class: `stand${ok ? ' ok' : ''}${warnung ? ' warnung' : ''}` }, text);
  const link = (href, text, voll) => el('a', { class: `knopf${voll ? ' voll' : ''}`, href, target: '_blank', rel: 'noopener' }, text);
  const nr = (n, text, ok) => el('h2', { id: 'ei-' + n }, el('span', { class: `nr${ok ? ' ok' : ''}`, 'aria-hidden': 'true' }, n), text);
  const formular = (id, beschriftung, knopf, aktion, typ = 'text') => el('form', { class: 'feld', novalidate: true, onsubmit: async e => {
    e.preventDefault();
    const k = e.target.querySelector('button');
    k.disabled = true;
    try { await aktion(e.target.elements.wert.value.trim()); status(''); einrichtenZeigen(); }
    catch (err) { const f = e.target.querySelector('.fehlertext'); f.textContent = err.message; f.hidden = false; e.target.elements.wert.focus(); k.disabled = false; }
  } },
    el('label', { for: 'ei-' + id }, beschriftung),
    el('div', { class: 'zeile' }, el('input', { id: 'ei-' + id, name: 'wert', type: typ, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
      el('button', { class: 'knopf voll' }, knopf)),
    el('p', { class: 'fehlertext', role: 'alert', hidden: true }));
  const kopieren = el('button', { class: 'knopf', type: 'button', onclick: async e => {
    try { await navigator.clipboard.writeText(verbindungsLink()); e.target.textContent = 'Link kopiert'; } catch { status('Kopieren ging nicht. Bitte den QR-Code nehmen.', true); }
  } }, 'Verbindungslink kopieren');
  const wann = ABGLEICH && new Date(ABGLEICH.zeit).toLocaleString('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  $('ei-schritte').replaceChildren(...[
    !fertig() && el('section', { class: 'schritt', 'aria-labelledby': 'ei-schon' }, el('h2', { id: 'ei-schon' }, 'Schon eingerichtet?'),
      el('p', { class: 'klein' }, 'Läuft der Lernhelfer schon auf einem anderen Gerät, ist dieses hier in einer Minute verbunden: dort unter Einrichten bei Schritt 4 den QR-Code zeigen und hier scannen, oder den Verbindungslink einfügen.'),
      KAMERA ? [el('video', { id: 'kamera', class: 'kamera', playsinline: true, muted: true, autoplay: true, 'aria-label': 'Kamerabild zum Scannen' }),
        el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', onclick: () => { kameraZu(); einrichtenZeigen(); } }, 'Kamera aus'), el('span', { class: 'meta' }, 'QR-Code ins Bild halten'))]
        : el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', type: 'button', onclick: kameraAuf }, 'Mit Kamera verbinden')),
      formular('link', 'Oder Verbindungslink einfügen', 'Verbinden', async w => {
        const v = verbindungLesen(w);
        if (!v) throw new Error('Das ist kein Verbindungslink des Lernhelfers.');
        await verbinden(v);
      })),
    el('section', { class: 'schritt', 'aria-labelledby': 'ei-1' }, nr('1', 'KI-Guthaben', !offenOR),
      stand(!offenOR, offenOR ? 'Noch nicht verbunden' : `Verbunden${GUTHABEN != null ? ', Guthaben ' + geld(GUTHABEN) : ''}`, !offenOR && GUTHABEN != null && GUTHABEN < 0.5),
      el('p', { class: 'klein' }, 'Die Ausgaben schreibt eine KI über OpenRouter. Du zahlst nur, was du verbrauchst: eine Wochenausgabe kostet meist 1 bis 8\u00a0Cent, 5\u00a0$ reichen für ein Semester.'),
      el('div', { class: 'knopfreihe' },
        el('button', { class: `knopf${offenOR ? ' voll' : ''}`, type: 'button', onclick: orVerbinden }, offenOR ? 'Mit OpenRouter verbinden' : 'Neu verbinden'),
        link('https://openrouter.ai/settings/credits', 'Guthaben aufladen', !offenOR && GUTHABEN != null && GUTHABEN < 0.5)),
      el('details', {}, el('summary', {}, 'Schlüssel von Hand eingeben'),
        formular('or', 'OpenRouter-Schlüssel (beginnt mit sk-or-)', 'Speichern', async w => {
          if (!/^sk-or-/.test(w)) throw new Error('Ein OpenRouter-Schlüssel beginnt mit sk-or-.');
          speichereCfg({ openrouter: w }); kosten();
        }, 'password'))),
    el('section', { class: 'schritt', 'aria-labelledby': 'ei-2' }, nr('2', 'Privater Speicher', !offenGH),
      stand(!offenGH, offenGH ? 'Noch nicht verbunden' : `Verbunden mit ${cfg.repo}`),
      el('p', { class: 'klein' }, 'Unterlagen und Ausgaben liegen in einem privaten Speicher bei GitHub, kostenlos. Nur du kommst dran.'),
      el('ol', { class: 'schritte' },
        el('li', {}, link('https://github.com/signup', 'GitHub-Konto anlegen'), el('p', { class: 'klein' }, 'Hast du schon eins, einfach einloggen.')),
        el('li', {}, link('https://github.com/new?' + new URLSearchParams({ name: 'lernhelfer-daten', visibility: 'private', description: 'Lernhelfer: private Unterlagen' }), 'Speicher anlegen'),
          el('p', { class: 'klein' }, 'Alles ist ausgefüllt. Nur ganz unten auf „Create repository“ tippen.')),
        el('li', {}, link('https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({ name: 'Lernhelfer', description: 'Lernhelfer-App und PC-Abgleich: nur das Repo lernhelfer-daten', expires_in: '366', contents: 'write' }), 'Schlüssel erzeugen'),
          el('p', { class: 'klein' }, 'Bei „Repository access“ auf „Only select repositories“ und dann lernhelfer-daten wählen. Ganz unten „Generate token“ tippen und den Schlüssel kopieren.')),
        el('li', {}, formular('gh', 'Schlüssel hier einfügen', 'Verbinden', async w => { await ghVerbinden(w); if (fertig()) { history.replaceState(null, '', location.pathname + '#/einstellungen'); start(); } }, 'password')))),
    el('section', { class: 'schritt', 'aria-labelledby': 'ei-3' }, nr('3', 'Unterlagen aus OLAT', !!ABGLEICH?.ok || Object.keys(R).length > 0),
      stand(!!ABGLEICH?.ok, !ABGLEICH ? (Object.keys(R).length ? 'Selbst hochgeladen, kein Abgleich' : 'Noch kein Abgleich') : ABGLEICH.ok ? `Letzter Abgleich ${wann}: ${ABGLEICH.text}` : ABGLEICH.text, ABGLEICH?.ok === false),
      el('p', { class: 'klein' }, 'So ist der Lernhelfer gedacht: Ein kleines Programm auf deinem Windows-PC, Mac oder Laptop holt neue Folien und Tests aus OLAT, solange der Computer an ist. Bei OLAT loggst du dich ab und zu im Chrome-Fenster selbst ein. Den automatischen Login kannst du unter „Konto“ einschalten, sobald der erste Abgleich gelaufen ist. Er ist anfangs aus.'),
      !offenGH && ABGLEICH && autoLoginTeil(),
      WINDOWS ? [
        el('div', { class: 'knopfreihe' }, el('button', { class: `knopf${ABGLEICH ? '' : ' voll'}`, type: 'button', disabled: offenGH, onclick: pcDatei }, ABGLEICH ? 'PC-Programm neu laden' : 'PC-Programm herunterladen'),
          offenGH && el('span', { class: 'meta' }, 'Erst Schritt 2')),
        el('ol', { class: 'schritte klein' },
          el('li', {}, 'Die Datei enthält deinen persönlichen Zugang. Nur auf deinem Computer öffnen. Bei einer Warnung oder der Abfrage nach Administratorrechten abbrechen.'),
          el('li', {}, 'Öffnet sich Chrome, dort einmal bei OLAT einloggen. Warten, bis im schwarzen Fenster „Fertig“ steht. Das dauert beim ersten Mal 5 bis 15 Minuten.'))]
        : MAC ? (offenGH ? el('p', { class: 'meta' }, 'Erst Schritt 2') : macTeil(() => cfg, !ABGLEICH))
        : el('p', { class: 'klein' }, 'Auf diesem Gerät läuft das Programm nicht. Hast du einen Windows-PC oder Mac: dort xnik243.github.io/lernhelfer öffnen, bei „Schon eingerichtet?“ den Verbindungslink aus Schritt 4 einfügen und das Programm laden.'),
      ohneComputer()),
    fertig() && el('section', { class: 'schritt', 'aria-labelledby': 'ei-4' }, nr('4', 'iPad und Handy'),
      el('p', { class: 'klein' }, 'Mit der Kamera des iPads oder Handys scannen und den Link öffnen: Das Gerät ist fertig eingerichtet. Der Code enthält deine Schlüssel, also nur mit eigenen Geräten scannen.'),
      QR_OFFEN && el('div', { class: 'qr', id: 'qr', role: 'img', 'aria-label': 'QR-Code mit dem Verbindungslink' }),
      el('div', { class: 'knopfreihe' },
        el('button', { class: `knopf${QR_OFFEN ? '' : ' voll'}`, type: 'button', onclick: () => { QR_OFFEN = !QR_OFFEN; einrichtenZeigen(); } }, QR_OFFEN ? 'QR-Code verbergen' : 'QR-Code zeigen'),
        kopieren),
      el('p', { class: 'klein' }, 'Auf dem iPad danach in Safari Teilen → „Zum Home-Bildschirm“. Fragt der Lernhelfer dort noch einmal, „Mit Kamera verbinden“ tippen und den Code noch einmal scannen.')),
  ].filter(Boolean));
  if (QR_OFFEN && fertig()) qrSvg().then(svg => { if ($('qr')) $('qr').innerHTML = svg; }).catch(e => status(e.message, true));
  if (KAMERA && $('kamera')) { $('kamera').srcObject = KAMERA; $('kamera').play().catch(() => {}); }
}

// Unter „Konto“: QR-Code, mit dem sich ein Handy oder iPad ohne Passwort anmeldet
function handyTeil() {
  let uhr;
  const bild = el('div', { class: 'qr', role: 'img', 'aria-label': 'QR-Code zum Anmelden', hidden: true }), info = el('p', { class: 'klein', role: 'status' });
  const zu = text => { clearTimeout(uhr); bild.hidden = true; bild.replaceChildren(); info.textContent = text; knopf.textContent = 'QR-Code zeigen'; };
  const knopf = el('button', { class: 'knopf', type: 'button', onclick: async () => {
    if (!bild.hidden) return zu('');
    knopf.disabled = true;
    try {
      const { token } = await api('handy', {});
      bild.innerHTML = await qrSvg(`${location.origin}${location.pathname}#handy=${token}`);
      bild.hidden = false; knopf.textContent = 'QR-Code verbergen';
      info.textContent = 'Gilt fünf Minuten und nur einmal. Zeig ihn niemandem: Wer ihn scannt, ist in deinem Konto.';
      uhr = setTimeout(() => zu('Der QR-Code ist abgelaufen.'), 5 * 60e3);
    } catch (e) { zu(e.message); }
    knopf.disabled = false;
  } }, 'QR-Code zeigen');
  return el('section', { class: 'schritt', 'aria-labelledby': 'k-handy' }, el('h2', { id: 'k-handy' }, 'Handy verbinden'),
    el('p', { class: 'klein' }, 'Scann den Code mit der Kamera deines Handys oder iPads. Dort bist du sofort angemeldet, ohne Passwort.'),
    bild, info, el('div', { class: 'knopfreihe' }, knopf),
    el('p', { class: 'meta', style: 'margin-top: 14px' }, el('a', { href: '#a-symbol' }, 'Als Symbol auf den Home-Bildschirm legen')));
}

// Formular fürs Konto: Fehler und Erfolg stehen direkt darunter; aktion gibt optional einen Erfolgstext zurück
function kontoForm(titel, felder, knopf, aktion, zusatz, art = 'voll') {
  const meldungP = el('p', { role: 'status', class: 'klein', hidden: true });
  return el('form', { class: 'schritt', novalidate: true, onsubmit: async e => {
    e.preventDefault();
    const k = e.submitter || e.target.querySelector('.knopfreihe button');
    k.disabled = true; meldungP.hidden = true;
    try {
      const text = await aktion(Object.fromEntries(new FormData(e.target)), e.target);
      if (text) Object.assign(meldungP, { className: 'klein', textContent: text, hidden: false });
    } catch (err) { Object.assign(meldungP, { className: 'fehlertext', textContent: err.message, hidden: false }); }
    k.disabled = false;
  } }, titel && el('h2', {}, titel), felder, zusatz, el('div', { class: 'knopfreihe' }, el('button', { class: `knopf ${art}` }, knopf)), meldungP);
}

// Über dem Formular. Google sperrt die Anmeldung in Fenstern von Programmen: Die Windows-App öffnet dafür den Browser, zurück geht es über #/in-app
function googleTeil(hin) {
  if (navigator.userAgent.includes('LernhelferApp/0.1.0')) return null;  // kennt den Weg über den Browser noch nicht
  const info = el('p', { class: 'klein', role: 'status' });
  return el('div', { class: 'g-teil' }, IN_APP
    ? googleKnopf('', () => { chrome.webview.postMessage('google'); info.textContent = 'Dein Browser öffnet sich. Melde dich dort an, danach geht es hier weiter.'; }) : googleKnopf(hin),
    IN_APP && info, el('p', { class: 'g-oder meta' }, 'oder mit E-Mail'));
}
// #/google: Google sagt, wer es ist, ein Konto dazu gibt es noch nicht. Neu anlegen oder einmal mit dem Passwort verbinden
async function googleKonto() {
  $('ei-titel').textContent = 'Mit Google anmelden'; $('ei-schlagzeile').textContent = '';
  let g;
  try { g = await api('google-wer'); } catch (e) { location.replace('#/anmelden'); return status(HINWEIS = e.message, true); }
  if (ICH || !location.hash.startsWith('#/google')) return;
  const ref = merk('ref'), code = el('label', { class: 'feld' }, 'Freundescode', el('input', { name: 'code', type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', value: ref || '' }));
  const verbinden = () => kontoForm('', [kontoFeld('email', 'E-Mail', 'email', { autocomplete: 'username', inputmode: 'email', ...g.konto && { value: g.konto } }), kontoFeld('passwort', 'Passwort', 'password', { autocomplete: 'current-password' })],
    'Verbinden und anmelden', async d => { await api('google-verbinden', d); neuLaden('Verbunden. Ab jetzt reicht „Weiter mit Google“.', g.ziel); });
  $('ei-titel').textContent = g.konto ? 'Mit Google verbinden' : 'Konto erstellen';
  $('ei-schlagzeile').textContent = g.konto ? `Für ${g.konto} gibt es schon ein Konto. Gib einmal dein Passwort ein, danach reicht Google.` : `Kostenlos, mit ${g.email}. Ein Passwort brauchst du nicht.`;
  $('ei-schritte').replaceChildren(el('div', { class: 'gast-konto' }, g.konto ? [verbinden(), vergessenTeil()]
    : [kontoForm('', [ref ? code : el('details', {}, el('summary', {}, 'Freundescode eingeben'), code), zustimmung()], 'Konto erstellen', async d => {
      const k = await api('google-neu', { code: d.code, agb: !!d.agb });
      merk('ref', null);
      neuLaden(`Willkommen! Ab jetzt ${freiSatz(k)}`, g.ziel === '#/' && IN_APP ? '#/start' : g.ziel);
    }), el('details', { class: 'gast-vergessen' }, el('summary', {}, 'Ich habe schon ein Konto mit einer anderen Adresse'), verbinden())],
    el('p', { class: 'meta' }, el('a', { href: googleLink(g.ziel, true) }, 'Anderes Google-Konto nehmen'))));
}
const freiSatz = k => k.testFrei ? 'kannst du Ultra 24 Stunden gratis testen.'  // nur das versprechen, was das Konto wirklich bekommt
  : k.tarif === 'start' ? `ist ${k.bis ? `bis ${new Date(k.bis).toLocaleDateString('de-AT', { day: 'numeric', month: 'long' })} ` : ''}alles freigeschaltet.` : 'schreibt die KI für dich.';
const vergessenTeil = () => el('details', { class: 'gast-vergessen' }, el('summary', {}, 'Passwort vergessen?'),
  kontoForm('', [kontoFeld('email', 'E-Mail', 'email', { autocomplete: 'username', inputmode: 'email' })],
    'Link schicken', async d => { await api('passwort-vergessen', d); return 'Gibt es ein Konto mit dieser Adresse, ist jetzt eine Mail mit einem Link unterwegs. Er gilt eine Stunde.'; }));

function gastKonto() {
  if (location.hash === '#/google') return void googleKonto();
  const ort = decodeURIComponent(location.hash.replace(/^#\/?/, '').split('/')[0]), hin = /^(anmelden|registrieren|einstellungen)$/.test(ort) ? GAST_HIN : (GAST_HIN = location.hash);
  const neu = ort === 'registrieren' || ort !== 'anmelden' && !merk('da');  // war hier schon jemand angemeldet, ist Anmelden wahrscheinlicher
  const wofuer = hin && ANSICHTEN[decodeURIComponent(hin.slice(2).split('/')[0])], mail = kontoFeld('email', 'E-Mail', 'email', { autocomplete: neu ? 'email' : 'username', inputmode: 'email', placeholder: neu ? 'am besten die der Uni' : null });
  const tipp = vorschlagHinweis(mail.querySelector('input')), p = TARIFE?.tarife, ref = merk('ref');
  $('ei-titel').textContent = neu ? 'Konto erstellen' : 'Anmelden';
  document.title = `${neu ? 'Konto erstellen' : 'Anmelden'} – Lernhelfer`;
  $('ei-schlagzeile').textContent = wofuer ? `Für „${wofuer}“ brauchst du ein Konto. Es kostet nichts.` : neu ? 'Kostenlos, für jedes Fach. Die Adresse ist nur für dein Konto, keine Werbung.' : '';
  const code = el('label', { class: 'feld' }, 'Freundescode', el('input', { name: 'code', type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', value: ref || '' }));
  $('ei-schritte').replaceChildren(el('div', { class: 'gast-konto' }, TARIFE?.google && googleTeil(hin || (neu && IN_APP ? '#/start' : '#/')), neu
    ? kontoForm('', [mail, tipp, kontoFeld('passwort', 'Neues Passwort, mindestens 10 Zeichen', 'password', { autocomplete: 'new-password', minlength: 10 }),
      ref ? code : el('details', {}, el('summary', {}, 'Freundescode eingeben'), code), zustimmung()], 'Kostenlos registrieren', async d => {
      if (tipp.offen()) throw new Error('Schau bitte kurz auf deine E-Mail-Adresse oben: Stimmt sie so?');
      const k = await api('registrieren', { email: d.email, passwort: d.passwort, code: d.code, agb: !!d.agb });
      merk('ref', null);
      const frei = freiSatz(k);
      neuLaden(k.bestaetigt ? `Willkommen! Ab jetzt ${frei}`  // Uni-Adressen bestätigt der Server ohne Mail; User-Wunsch: davon nichts sagen
        : k.mailAus ? `Willkommen! Die Mail zum Bestätigen ging gerade nicht raus. Lass sie dir unter „Konto“ später nochmal schicken, dann ${frei}`
        : `Willkommen! Wir haben dir eine Mail an ${k.email} geschickt. Sie landet fast immer im Spam- bzw. Junk-Ordner: schau dort nach und bestätige darin deine Adresse, dann ${frei}`, hin || (IN_APP ? '#/start' : undefined));
    }, ref && p && el('p', { class: 'klein' }, `Mit dem Freundescode zahlst du im ersten Monat ${p.pro.rabatt} % weniger bei Pro und ${p.ultra.rabatt} % weniger bei Ultra.${TARIFE.launch.aktiv ? ' ' + LAUNCH_RABATT : ''}`))
    : [kontoForm('', [mail, kontoFeld('passwort', 'Passwort', 'password', { autocomplete: 'current-password' })], 'Anmelden', async d => { if (!d.email.trim() || !d.passwort) throw new Error('Trag deine E-Mail-Adresse und dein Passwort ein.'); await api('anmelden', d); neuLaden(undefined, hin); }), vergessenTeil()],
    el('p', { class: 'meta' }, neu ? 'Schon ein Konto? ' : 'Neu hier? ', el('a', { href: neu ? '#/anmelden' : '#/registrieren' }, neu ? 'Anmelden' : 'Konto erstellen'))));
}

// Aus der Windows-App hierher, um sich mit Google anzumelden: Der Knopf gibt ihr einen Code, der einmal und fünf Minuten gilt
function inAppZeigen(einst) {
  einst.hidden = true;
  $('ei-titel').textContent = 'Zurück zur App';
  $('ei-schlagzeile').textContent = `Du bist als ${ICH.email} angemeldet.`;
  $('ei-schritte').replaceChildren(el('div', { class: 'gast-konto' }, kontoForm('Zurück zur App', [el('p', { class: 'klein' }, 'Der Browser fragt vielleicht nach, ob er den Lernhelfer öffnen darf. Erlaub es ihm.')], 'In der App weitermachen', async () => {
    const { token } = await api('handy', {});
    location.href = 'lernhelfer:handy=' + token;
    return 'Die App öffnet sich. Dieses Fenster kannst du schließen.';
  }), el('p', { class: 'meta' }, 'Nicht dein Konto? ', el('a', { href: '#/einstellungen' }, 'Hier abmelden'))));
}

const monatsErster = () => new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toLocaleDateString('de-AT', { day: 'numeric', month: 'long' });

function kontoZeigen() {
  $('ei-titel').textContent = 'Konto';
  const einst = $('ei-einst').closest('section');
  einst.hidden = !ICH;
  $('k-recht')?.remove();
  if (!ICH || PW_TOKEN || !$('k-weg-teil')?.querySelector('details[open], :disabled')) $('k-weg-teil')?.remove();
  const recht = el('p', { class: 'rechtszeile meta', id: 'k-recht' }, el('a', { href: '#/upgrade' }, 'Tarife'), el('a', { href: '#/recht' }, 'Impressum, Datenschutz und AGB'), el('a', { href: '#a-grenzen' }, 'Was der Lernhelfer ist und was nicht'),
    ICH?.admin && el('a', { href: '#/admin' }, 'Admin-Ecke'));
  if (PW_TOKEN) {
    $('ei-schlagzeile').textContent = 'Neues Passwort setzen.';
    return $('ei-schritte').replaceChildren(kontoForm('Neues Passwort', [kontoFeld('passwort', 'Neues Passwort, mindestens 10 Zeichen', 'password', { autocomplete: 'new-password', minlength: 10 })],
      'Speichern', async d => { await api('passwort-neu', { token: PW_TOKEN, passwort: d.passwort }); PW_TOKEN = null; neuLaden('Neues Passwort gespeichert. Du bist angemeldet.'); }));
  }
  if (!ICH) { einst.after(recht); return gastKonto(); }  // Impressum ganz unten
  if (location.hash === '#/in-app') return inAppZeigen(einst);
  const T = TARIFE.tarife, einladung = `${location.origin}${location.pathname}?ref=${ICH.code}`;
  $('ei-schlagzeile').textContent = `Angemeldet als ${ICH.email}${ICH.google ? ', auch mit Google' : ''}`;
  $('ei-schritte').replaceChildren(...[
    !ICH.bestaetigt && el('section', { class: 'schritt', 'aria-labelledby': 'k-mail' }, el('h2', { id: 'k-mail' }, 'E-Mail bestätigen'),
      mailZiel(el('p', { class: 'klein' }, el('b', {}, 'Die Mail landet fast immer im Spam- bzw. Junk-Ordner.'), ` Schau zuerst dort nach (Betreff „Lernhelfer: E-Mail bestätigen“) und markier sie als „Kein Spam“, dann kommen auch spätere Mails richtig an.${TARIFE.verkauf ? ' Danach gibt es den Gratis-Test und Mails zu deinem Tarif.' : ''}`))),
    el('section', { class: 'schritt', 'aria-labelledby': 'k-tarif' }, el('h2', { id: 'k-tarif' }, 'Dein Tarif'),
      el('p', { class: `stand${gratis() ? '' : ' ok'}` }, ICH.test ? `Ultra-Test bis ${zeitpunkt(ICH.bis)}`
        : T[ICH.tarif].name + (ICH.bis ? ` bis ${new Date(ICH.bis).toLocaleDateString('de-AT')}` : '') + (gratis() ? ', kostenlos' : '')),
      ICH.tarif === 'start' && !ICH.bis && el('p', { class: 'klein' }, 'Alles ist freigeschaltet, solange es keine Tarife zu kaufen gibt.'),
      ICH.tarif === 'englisch' && el('p', { class: 'klein' }, 'Alles aus Base, dazu Vortrag analysieren und YouTube-Talks für Word Power transkribieren.'),
      el('div', { class: 'kontingent', role: 'img', 'aria-label': `KI-Kontingent zu ${ICH.genutzt} Prozent genutzt` }, el('span', { style: `width: ${ICH.genutzt}%` })),
      el('p', { class: 'meta' }, `KI-Kontingent ${ICH.test ? 'des Tests' : 'diesen Monat'}: ${ICH.genutzt} % genutzt${ICH.test ? '' : `, am ${monatsErster()} fängt es neu an`}`),
      ICH.genutzt >= 80 && el('p', { class: 'klein' }, `${ICH.genutzt >= 100 ? 'Bis dahin schreibt' : 'Ist es aufgebraucht, schreibt'} die KI nichts Neues. Alles, was schon da ist, liest und übst du weiter.`),
      ICH.bestellung && el('p', { class: 'klein' }, ICH.bestellung.status === 'gemeldet' ? 'Deine Zahlung wird geprüft. Sobald sie da ist, wird freigeschaltet und du bekommst eine Mail.'
        : [`Offene Bestellung ${ICH.bestellung.zweck}: `, el('a', { href: '#/upgrade' }, 'Zahlungsdaten ansehen')]),
      el('div', { class: 'knopfreihe' },
        el('a', { class: `knopf${gratis() ? ' voll' : ''}`, href: '#/upgrade' }, gratis() || ICH.test ? 'Tarife ansehen' : 'Verlängern oder wechseln'),
        ICH.testFrei && el('button', { class: 'knopf', type: 'button', onclick: testStarten }, '24 Stunden Ultra gratis testen'))),
    el('section', { class: 'schritt nur-verkauf', 'aria-labelledby': 'k-freunde' }, el('h2', { id: 'k-freunde' }, 'Freunde einladen'),
      el('p', { class: 'klein' }, `Wer sich mit deinem Link anmeldet, zahlt im ersten Monat ${T.pro.rabatt} % weniger bei Pro und ${T.ultra.rabatt} % weniger bei Ultra. Sobald die Person zum ersten Mal zahlt, bekommst du denselben Rabatt auf deinen nächsten Monat. Für jede Person einmal, ohne Obergrenze.${TARIFE.launch.aktiv ? ' ' + LAUNCH_RABATT : ''}`),
      el('div', { class: 'einladen' },
        el('input', { readonly: true, value: einladung, 'aria-label': 'Dein Einladungslink', onfocus: e => e.target.select() }),
        el('button', { class: 'knopf voll', type: 'button', onclick: e => navigator.share
          ? navigator.share({ title: 'Lernhelfer', text: `Jede Woche das Wichtigste aus OLAT. Mit meinem Link sparst du im ersten Monat bis zu ${T.ultra.rabatt} %:`, url: einladung }).catch(() => {})
          : kopieren(e, einladung) }, navigator.share ? 'Teilen' : 'Kopieren')),
      el('p', { class: 'meta' }, `Dein Code ${ICH.code} · ${ICH.freunde} ${ICH.freunde === 1 ? 'Person' : 'Personen'} angemeldet · ${ICH.gutscheine} ${ICH.gutscheine === 1 ? 'Rabatt' : 'Rabatte'} offen`)),
    ICH.api && el('section', { class: 'schritt', 'aria-labelledby': 'k-api' }, el('h2', { id: 'k-api' }, 'Dein API-Schlüssel'),
      el('p', { class: 'klein' }, 'Für eigene Projekte über OpenRouter, mit rund 10 € Guthaben pro Monat (setzt sich am Monatsersten zurück). Behandle ihn wie ein Passwort.'),
      el('div', { class: 'einladen' }, el('input', { readonly: true, type: 'password', value: ICH.api, 'aria-label': 'API-Schlüssel', onfocus: e => { e.target.type = 'text'; e.target.select(); }, onblur: e => { e.target.type = 'password'; } }),
        el('button', { class: 'knopf', type: 'button', onclick: e => kopieren(e, ICH.api) }, 'Kopieren'))),
    olatTeil(),
    handyTeil(),
    el('section', { class: 'schritt', 'aria-labelledby': 'k-hilfe' }, el('h2', { id: 'k-hilfe' }, 'Etwas klappt nicht?'),
      el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', onclick: () => fehlerMelden() }, 'Fehler melden'), el('a', { class: 'knopf', href: '#a-hilfe' }, 'In der Anleitung nachsehen'))),
  ].filter(Boolean));
  // Unter den Einstellungen: erst mitnehmen, dann gehen. Ist dort etwas offen oder läuft, bleibt der Kasten beim Neuzeichnen stehen, samt halb getipptem Passwort
  if ($('k-weg-teil')) return $('k-weg-teil').after(recht);
  einst.after(
    el('section', { class: 'schritt', id: 'k-weg-teil', 'aria-labelledby': 'k-weg' }, el('h2', { id: 'k-weg' }, 'Deine Daten und Abmelden'),
      el('p', { class: 'klein' }, 'Alles, was der Lernhelfer zu deinem Konto gespeichert hat, als ZIP-Datei: Unterlagen und Folien, Wochenausgaben, Mitschriften, Karten, Vorträge, Kalender, Noten und die Angaben zum Konto. Mit vielen Folien sind das ein paar hundert MB.'),
      el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', onclick: exportLaden }, 'Alle meine Daten herunterladen')),
      el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', onclick: async () => {
        const hefte = await hefteSichern();
        if (hefte === null) return;
        try { await api('abmelden', {}); } catch (e) { if (e.status !== 401) return status('Du bist noch angemeldet. ' + wpWarum(e), true); }  // sonst bliebe das Konto am fremden PC offen
        await geraetLeeren();  // Chats und Entwürfe gehören zum Konto, nicht zum Gerät
        merk('da', '1');  // hier hat jemand ein Konto: beim nächsten Mal zuerst Anmelden anbieten
        neuLaden('Abgemeldet.' + hefteSatz(hefte), '#/anmelden');
      } }, 'Abmelden'),
        el('button', { class: 'knopf', type: 'button', onclick: async () => {
          if (!confirm('Alle anderen Geräte abmelden, auch das Programm auf deinem PC oder Mac? Dieses Gerät bleibt angemeldet. Das PC-Programm musst du danach unter „Unterlagen aus OLAT“ neu verbinden.')) return;
          try { await api('ueberall-abmelden', {}); } catch (e) { return status('Die anderen Geräte sind noch angemeldet. ' + wpWarum(e), true); }
          neuLaden('Alle anderen Geräte sind abgemeldet.');
        } }, 'Überall abmelden')),
      el('details', {}, el('summary', {}, 'Passwort ändern'),
        kontoForm('', [kontoFeld('alt', 'Bisheriges Passwort', 'password', { autocomplete: 'current-password' }), kontoFeld('passwort', 'Neues Passwort, mindestens 10 Zeichen', 'password', { autocomplete: 'new-password', minlength: 10 })],
          'Passwort ändern', async (d, f) => { await api('passwort-aendern', d); f.reset(); return `Gespeichert. Auf deinen anderen Geräten meldest du dich mit dem neuen Passwort an.${ICH.google ? ' Mit Google verbindest du dich beim nächsten Anmelden einmal neu.' : ''}`; }),
        ICH.google && kontoForm('', [el('p', { class: 'klein' }, 'Noch kein Passwort, weil du mit Google gekommen bist? Den Link zum Festlegen schicken wir dir per Mail.')], 'Link schicken', async () => { await api('passwort-vergessen', { email: ICH.email }); return `Unterwegs an ${ICH.email}. Er gilt eine Stunde, schau auch im Spam-Ordner.`; }, null, '')),
      el('details', { open: !!ICH.frisch }, el('summary', {}, 'Konto löschen'),
        kontoForm('Konto endgültig löschen', [el('p', { class: 'klein' }, `Weg sind dann: Unterlagen und Folien, Wochenausgaben, Mitschriften, Karten, Noten, Kalender, Vorträge und dein Lernstand, auf allen Geräten. Das lässt sich nicht rückgängig machen. Willst du etwas behalten, lade zuerst oben deine Daten herunter.${TARIFE.verkauf ? ' Ein laufender Tarif verfällt.' : ''} Was du im Forum geschrieben hast, bleibt ohne deinen Namen stehen.`),
          amMac()?.da && el('p', { class: 'klein' }, `Von deinem Mac löschst du ${ICH.mac.name} und deinen Uni-Zugang dort im Terminal: `, el('code', {}, macZeile('weg'))),
          ICH.frisch ? el('p', { class: 'klein' }, 'Mit Google bestätigt. Ein Passwort brauchst du dafür nicht.') : [kontoFeld('passwort', 'Dein Passwort zur Bestätigung', 'password', { autocomplete: 'current-password' }),
            ICH.google && (IN_APP || TARIFE.google) && el('p', { class: 'klein' }, 'Kein Passwort? ', IN_APP ? 'Dann lösch das Konto im Browser auf lernhelfer.xyz, dort reicht Google.' : el('a', { href: googleLink('#/einstellungen', true) }, 'Mit Google bestätigen'))]],
          'Konto löschen', async d => {
            await api('konto-loeschen', d).catch(e => {
              if (e.status === 403 && ICH.frisch) neuLaden('Die Bestätigung mit Google ist abgelaufen. Unter „Konto löschen“ kannst du sie wiederholen.', '#/einstellungen');  // sie gilt zehn Minuten
              if (e.status !== 409 || !confirm(e.message + ' Trotzdem löschen?')) throw e; return api('konto-loeschen', { ...d, trotzdem: true }); });
            await nachladen('notizen').then(() => heftLeeren(true)).catch(() => indexedDB.deleteDatabase('Lernhelfer-Hefte')); await geraetLeeren(); neuLaden('Dein Konto ist gelöscht.'); }, null, 'loeschen'))), recht);
}

const UP = { wahl: null, monate: 1 };

const LAUNCH_RABATT = 'Solange die Launch-Preise gelten, kommen keine Rabatte dazu, weil sich Rabatte nicht kombinieren lassen. Sie bleiben gespeichert und gelten ab den regulären Preisen.';

const PLAN = {  // was jeder Tarif dazubringt
  base: ['Wochenausgabe für jedes Fach: Zusammenfassung, Übungen, Begriffe, Termine, „Bis zum nächsten Mal“ und was im PS-Test kommt, geschrieben vom Modell mit dem besten Preis-Leistungs-Verhältnis', 'OLAT-Abgleich am PC', 'Onlinetests im Überblick',
    'Tipp auf jede Formel: jedes Zeichen erklärt', 'Begriffe auf Zeit üben, Stoff laut erklären, und die KI fragt nach', 'Word Power: das Journal als Vorlage mit deinen Word Partnerships'],
  pro: ['Freie Wahl des KI-Modells: GPT-6 Luna, MiMo V2.6 Pro, GPT-6.1 Sol oder der Standard', 'Videos erklärt: YouTube-Link einfügen, Konzepte erklärt, Rückfragen mit Zeitstempeln',
    'Notentracker: Onlinetest-Punkte von selbst aus OLAT, Verlauf als Diagramm, Prognose, Vergleich mit dem Kursschnitt, was dir für jede Note noch fehlt',
    'Prüfungs-Countdown mit Lernplan bis zur Klausur', 'Karteikarten aus allen Begriffen mit Wiederholplan, Export für Anki und Quizlet', 'Jede Ausgabe als PDF', 'Kalender mit Stundenplan und allen Fristen, mit Übernahme ins iPad', 'Word Power: YouTube-Talks mit Zeitstempeln transkribieren', 'Vortrag analysieren: Einschätzung, Tipps und Fehler mit Zeitstempel'],
  ultra: ['Ultra-Fassung jeder Wochenausgabe: mehr als doppelt so ausführlich, jede Formel Schritt für Schritt umgestellt und in anderen Schreibweisen, 8 bis 12 Übungsaufgaben mit jedem Rechenschritt',
    'Keine Lust zu lesen? Jede Ausgabe als Podcast: Lena fragt, Max erklärt, rund 7 Minuten für Bus, Zug und Spaziergang',
    'Probeklausur im Stil deiner Prüfung, mit Zeitlimit, Note und Lösungswegen', 'Schwächen-Training: neue Übungen genau zu deinen Fehlern',
    'Lernskript: der ganze Stoff eines Fachs in einem Dokument, mit Formelsammlung und Checkliste',
    'Dein Stil für die KI: einmal sagen, wie sie dir erklären soll, und jede Funktion hält sich daran',
    'Fragen an die KI zu jeder Ausgabe, jedem Vortrag und jeder Aufgabe'],
  ultraplus: ['Eigener OpenRouter-Schlüssel mit rund 10 € KI-Guthaben pro Monat, für eigene Projekte'],
};

// gemessene Kosten einer Wochenausgabe in $, gerundet auf eine runde Zahl Ausgaben pro Monat
const reicht = (budget, t) => Math.floor(budget / AUSGABE_USD[t] / 10) * 10;

const AUSGABE_USD = { base: 0.03, pro: 0.05, ultra: 0.06 };  // DeepSeek, Luna, Luna als Ultra-Fassung (gemessen 2,5–3 Cent, vorsichtig gerechnet)

function upgradeZeigen() {
  if (!TARIFE) return $('upgrade').replaceChildren(el('p', { class: 'fehlertext' }, 'Die Tarife ließen sich nicht laden. Bist du online?'));
  const T = TARIFE.tarife, L = TARIFE.launch, z = TARIFE.zahlung, b = ICH?.bestellung, mitRabatt = !L.aktiv && !!ICH && (ICH.erstrabatt || ICH.gutscheine > 0);
  const rabatt = t => mitRabatt ? Math.round((T[t].rabattAuf ?? T[t].preis) * T[t].rabatt / 100) : 0;
  const tun = (pfad, body) => async e => { e.currentTarget.disabled = true; try { ICH = await api(pfad, body); } catch (err) { status(err.message, true); } upgradeZeigen(); kontoZeile(); };
  const karte = t => {
    const aktuell = ICH?.tarif === t && !ICH.test;
    return el('article', { class: `tarif${t === 'ultra' ? ' empfohlen' : ''}${UP.wahl === t ? ' gewaehlt' : ''}`, 'aria-labelledby': 'tarif-' + t },
      t === 'ultra' && el('span', { class: 'pille akzent marke-oben' }, 'Empfohlen'),
      el('h3', { id: 'tarif-' + t }, T[t].name),
      el('p', { class: 'preis' }, T[t].preis ? euro(T[t].preis) : '€ 0', el('small', {}, T[t].preis ? ' pro Monat' : ' für immer')),
      L.aktiv && T[t].regulaer > T[t].preis && el('p', { class: 'meta launch-preis' }, el('span', { class: 'pille akzent' }, 'Launch-Preis'), ` später ${euro(T[t].regulaer)}`),
      rabatt(t) > 0 && el('p', { class: 'meta' }, `Erster Monat ${euro(T[t].preis - rabatt(t))} mit ${ICH.erstrabatt ? 'Freundes-Rabatt' : 'deinem Gutschein'}`),
      el('ul', {}, DAZU[t] && el('li', { class: 'plus' }, DAZU[t]), PLAN[t].map(x => el('li', {}, x))),
      t === 'base' ? el('p', { class: 'meta' }, aktuell || ICH?.tarif === 'base' ? 'Dein Tarif' : 'Gilt immer dann, wenn kein anderer läuft.')
        : !ICH ? el('a', { class: `knopf${t === 'ultra' ? ' voll' : ''}`, href: '#/registrieren' }, 'Konto erstellen')
        : el('button', { class: `knopf${t === 'ultra' ? ' voll' : ''}`, type: 'button', disabled: b?.status === 'gemeldet', 'aria-pressed': String(UP.wahl === t),
          onclick: () => { UP.wahl = t; upgradeZeigen(); $('bestellen').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } },
          aktuell ? 'Verlängern' : `${T[t].name} wählen`));
  };
  const zuZahlen = el('b');
  const preisZeigen = () => { zuZahlen.textContent = euro(T[UP.wahl].preis * UP.monate - rabatt(UP.wahl)); };
  const fehler = el('p', { class: 'fehlertext', role: 'alert', hidden: true });
  const bestellen = UP.wahl && ICH && b?.status !== 'gemeldet' && el('form', { class: 'schritt', id: 'bestellen', 'aria-labelledby': 'b-kopf', onsubmit: async e => {
    e.preventDefault();
    if (!e.target.elements.sofort.checked) { fehler.textContent = 'Bitte bestätige den Start gleich nach der Zahlung.'; fehler.hidden = false; return; }
    e.target.querySelector('button.voll').disabled = true;
    try { ICH = await api('bestellen', { tarif: UP.wahl, monate: UP.monate, sofort: true }); UP.wahl = null; upgradeZeigen(); kontoZeile(); $('zahlung').scrollIntoView({ block: 'start' }); $('z-kopf').focus({ preventScroll: true }); }
    catch (err) { fehler.textContent = err.message; fehler.hidden = false; e.target.querySelector('button.voll').disabled = false; }
  } },
    el('h2', { id: 'b-kopf' }, `${T[UP.wahl].name} bestellen`),
    el('fieldset', { class: 'laufzeit' }, el('legend', { class: 'sr' }, 'Laufzeit'),
      TARIFE.monate.map(m => el('label', {}, el('input', { type: 'radio', name: 'monate', value: m, checked: UP.monate === m, onchange: () => { UP.monate = m; preisZeigen(); } }), `${m} ${m === 1 ? 'Monat' : 'Monate'}`))),
    el('p', { class: 'klein' }, 'Zu zahlen: ', zuZahlen, rabatt(UP.wahl) > 0 && ` (${euro(rabatt(UP.wahl))} Rabatt auf einen Monat schon abgezogen)`,
      `. Einmal im Voraus, kein Abo: Danach geht es von selbst mit ${danach()} weiter, nichts verlängert sich automatisch.`),
    el('label', { class: 'zustimmung' }, el('input', { type: 'checkbox', name: 'sofort', onchange: () => { fehler.hidden = true; } }),
      el('span', {}, 'Der Tarif soll gleich nach Zahlungseingang starten. Mir ist bekannt, dass ich dann für die schon genutzte Zeit zahle und mein Widerrufsrecht mit vollständiger Erfüllung erlischt.')),
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll' }, 'Zahlungspflichtig bestellen'),
      el('button', { class: 'knopf', type: 'button', onclick: () => { UP.wahl = null; upgradeZeigen(); } }, 'Abbrechen')),
    fehler);
  if (bestellen) preisZeigen();
  const zahlung = b && el('section', { class: 'schritt zahlung', id: 'zahlung', 'aria-labelledby': 'z-kopf' },
    el('h2', { id: 'z-kopf', tabindex: '-1' }, b.status === 'gemeldet' ? 'Zahlung wird geprüft' : 'So bezahlst du'),
    b.status === 'gemeldet' ? el('p', { class: 'klein' }, `Danke! Sobald ${euro(b.betrag)} mit dem Verwendungszweck ${b.zweck} angekommen sind, wird ${T[b.tarif].name} freigeschaltet und du bekommst eine Mail. Überweisungen brauchen meist einen Werktag.`)
      : [el('p', { class: 'klein' }, `${T[b.tarif].name}, ${b.monate} ${b.monate === 1 ? 'Monat' : 'Monate'}. Bitte genau diesen Betrag mit dem Verwendungszweck überweisen, sonst lässt sich die Zahlung nicht zuordnen.`),
        el('dl', {}, el('dt', {}, 'Betrag'), el('dd', {}, euro(b.betrag)), el('dt', {}, 'Verwendungszweck'), el('dd', {}, b.zweck),
          z.iban && [el('dt', {}, 'Empfänger'), el('dd', {}, z.empfaenger), el('dt', {}, 'IBAN'), el('dd', {}, z.iban)], z.bic && [el('dt', {}, 'BIC'), el('dd', {}, z.bic)]),
        z.paypal && el('p', { class: 'klein' }, `Oder per PayPal an ${z.paypal}, mit ${b.zweck} als Nachricht.`),
        el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', type: 'button', onclick: tun('gemeldet', {}) }, 'Ich habe bezahlt'),
          el('button', { class: 'knopf', type: 'button', onclick: e => confirm('Bestellung zurückziehen?') && tun('storno', {})(e) }, 'Bestellung zurückziehen'))]);
  $('upgrade').replaceChildren(...[
    el('header', { class: 'ausgabe-kopf' }, el('h1', {}, 'Tarife'),
      el('p', { class: 'schlagzeile' }, 'Base bleibt kostenlos. Pro und Ultra schalten frei, was dir in der Woche am meisten Zeit spart.'),
      el('p', { class: 'meta' }, 'Endpreise in Euro. Als Kleinunternehmer verrechne ich keine Umsatzsteuer.'),
      L.aktiv && el('p', { class: 'launch-hinweis' }, el('b', {}, 'Launch-Angebot: '),
        `Pro, Ultra und Ultra+ gibt es gerade zum Einführungspreis${L.tag ? `, bis ${new Date(L.tag + 'T12:00').toLocaleDateString('de-AT')}` : ''}. Danach gelten die höheren regulären Preise. Was du jetzt buchst, kostet für die ganze gebuchte Laufzeit den Launch-Preis. `
        + 'Rabatte wie der Freundes-Rabatt kommen nicht dazu, weil sich Rabatte nicht kombinieren lassen; sie bleiben gespeichert und gelten ab den regulären Preisen.'),
      ICH && el('p', { class: 'meta' }, `Dein Tarif: ${ICH.test ? `Ultra-Test bis ${zeitpunkt(ICH.bis)}` : T[ICH.tarif].name + (ICH.bis ? ` bis ${new Date(ICH.bis).toLocaleDateString('de-AT')}` : '')}`)),
    zahlung,
    ICH?.testFrei && el('section', { class: 'sperrkarte', 'aria-labelledby': 'u-test' }, el('h2', { id: 'u-test' }, 'Erst ausprobieren?'),
      el('p', { class: 'klein' }, `24 Stunden lang alles aus Ultra, einmal pro Konto, ohne Zahlungsdaten. Danach geht es von selbst mit ${danach()} weiter.`),
      el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', type: 'button', onclick: testStarten }, '24 Stunden Ultra gratis testen'))),
    el('div', { class: 'tarife' }, Object.keys(T).filter(t => !T[t].aktion).map(karte)),
    el('p', { class: 'meta fair' }, `Fair Use: Jeder Tarif deckt KI-Kosten bis zu einem Betrag pro Monat. Base reicht für rund ${reicht(T.base.budget, 'base')} Wochenausgaben mit DeepSeek, `
      + `Pro für rund ${reicht(T.pro.budget, 'pro')} mit dem gründlicheren GPT-6 Luna, Ultra für rund ${reicht(T.ultra.budget, 'ultra')} in der Ultra-Fassung. Wie viel du schon genutzt hast, steht in der Seitenleiste; am Monatsersten geht es wieder bei null los.`),
    bestellen,
    el('section', { class: 'text warum', 'aria-labelledby': 'u-warum' },
      el('h2', { id: 'u-warum' }, 'Warum kostet das etwas, und wofür zahle ich?'),
      el('p', {}, 'Ich studiere selbst im ersten Semester Wirtschaftswissenschaften in Innsbruck und habe den Lernhelfer in vielen Stunden neben dem Studium gebaut. Base bleibt dauerhaft kostenlos.'),
      el('p', {}, 'Jede Zusammenfassung, jedes Transkript und jede Antwort läuft über bezahlte KI-Modelle. Dazu kommen der Server, die Domain, die Mails und viele Testläufe beim Entwickeln, die ebenfalls KI-Kosten verursacht haben.'),
      el('p', {}, 'Mit Pro oder Ultra zahlst du deine eigenen KI-Kosten und hilfst, dass ich Entwicklungszeit, Testläufe und Server mindestens wieder hereinbekomme.'),
      el('ul', {}, el('li', {}, 'Kein Abo, nichts zu kündigen: Du zahlst im Voraus für die Monate, die du willst.'),
        el('li', {}, 'Deine Ausgaben und Vorträge bleiben bei jedem Tarif erhalten, auch wenn er endet.'),
        el('li', {}, 'Jeder Tarif hat ein KI-Kontingent pro Monat, damit die Kosten planbar bleiben. Im Alltag reicht es weit.'))),
    el('section', { class: 'sperrkarte', 'aria-labelledby': 'u-freunde' }, el('h2', { id: 'u-freunde' }, 'Zusammen günstiger'),
      el('p', { class: 'klein' }, `Lade Freunde mit deinem Link ein: Sie zahlen im ersten Monat ${T.pro.rabatt} % weniger bei Pro und ${T.ultra.rabatt} % weniger bei Ultra, und sobald sie zahlen, bekommst du denselben Rabatt auf deinen nächsten Monat.${L.aktiv ? ' ' + LAUNCH_RABATT : ''}`),
      el('div', { class: 'knopfreihe' }, el('a', { class: 'knopf', href: ICH ? '#/einstellungen' : '#/registrieren' }, ICH ? 'Zu deinem Einladungslink' : 'Konto erstellen'))),
    el('p', { class: 'rechtszeile meta' }, el('a', { href: '#/recht' }, 'Impressum, Datenschutz und AGB'), el('a', { href: '#a-grenzen' }, 'Was der Lernhelfer ist und was nicht'),
      el('span', {}, 'Eine Lernhilfe, kein Angebot der Universität Innsbruck.')),
  ].filter(Boolean));
}

async function rechtZeigen() {
  const s = $('recht');
  s.replaceChildren(...!ICH ? [el('a', { class: 'zurueck', href: '#/registrieren' }, 'Konto erstellen')] : [], el('header', { class: 'ausgabe-kopf' }, el('h1', {}, 'Impressum, Datenschutz und AGB')), el('p', { class: 'meta' }, 'Lade …'));
  let text;
  try { ({ text } = await api('recht')); } catch (e) { return s.lastChild.replaceWith(...ladeFehler(e, rechtZeigen)); }
  s.lastChild.replaceWith(text ? markdown(el('div', { class: 'text' }), text) : el('p', { class: 'leer' }, 'Noch nicht hinterlegt.'));
}
