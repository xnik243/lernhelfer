// Kurse aus OLAT: die Seite #/kurse (welche Vorlesung zuerst, was wird geholt) und der Stand des Abrufs auf Mein Tag.
// abruf.json schreibt nur beta/bote.html (Aufbau dort im Kopf), kurswahl.json nur diese Datei, die Regeln stehen in beta/fach.mjs.
// Ein Konto, für das die Windows-App noch nichts gemeldet hat, sieht von all dem nichts.
let kurseZeigen, abrufLaden = async () => {}, abrufZeile = () => null, abrufKarte = () => null, abrufStand = () => null, abrufErste = () => false;
if (GETRENNT) (() => {
  const E = el, enc = encodeURIComponent, ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const zahl = n => n.toLocaleString('de-AT'), viele = (n, eins, mehr) => `${zahl(n)} ${n === 1 ? eins : mehr}`;
  const link = (text, href, voll) => E('a', { class: 'knopf' + (voll ? ' voll' : ''), href, 'data-k': href }, text);
  const tag = t => datum(t.slice(0, 10), { day: 'numeric', month: 'long' });
  const wann = (t, ab = ', ') => { const d = new Date(t), n = Math.round((new Date(iso(d) + 'T12:00') - new Date(iso(new Date()) + 'T12:00')) / 864e5);
    return `${{ '-1': 'gestern', 0: 'heute', 1: 'morgen' }[n] || 'am ' + d.toLocaleDateString('de-AT', { day: 'numeric', month: 'long' })}${ab}${d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' })} Uhr`; };

  let A, REGEL, DAZU, T, FRIST;  // A: abruf.json (undefined: noch nicht gelesen, null: gibt es nicht, ohne Kurse: Die App lief schon, kam aber noch nicht bis zur Kursliste) · DAZU: Wahl, Kurse und Fächer · T: mein-tag · FRIST: ab wann wieder
  let K = [];  // die Kurse in der Reihenfolge, in der sie geholt werden
  let STIFT = null, OFFEN = false, MEHR = false;  // Kurs, dessen Fachname gerade offen ist; Liste aufgeklappt; alle anderen gezeigt
  const MELDUNG = E('p', { class: 'k-meldung', role: 'status' });  // bleibt beim Neuzeichnen stehen: Vorgelesen wird nur, was sich in einem Bereich ändert, der schon da ist
  let uhr, laedt, karte = null, ZEIGT = '', GEMALT, MAC_KARTE;

  /* ---------- Laden: Ein Fehler lässt den letzten Stand stehen, sonst sähe „kein Netz“ aus wie „noch nie geholt“ ---------- */
  const namen = ordner => gh(ordner, { roh: false }).then(l => (l || []).map(x => x.name.replace(/\.json$/, '')));
  // Was nicht so aussieht, wie es bote.html schreibt, gilt als nicht da
  const nummer = x => typeof x === 'string' && /^\d{1,20}$/.test(x), wort = x => typeof x === 'string' ? x : undefined;
  function abrufGut(a) {
    const menge = x => Number.isInteger(x) && x >= 0 ? x : undefined, liste = (x, gut) => Array.isArray(x) ? x.filter(gut) : undefined;
    const kurse = liste(a?.kurse, (k, i, l) => nummer(k?.kurs) && wort(k.titel)?.trim() && l.findIndex(x => x?.kurs === k.kurs) === i) || [];
    return Date.parse(a?.zeit) && kurse.length ? { ...a, grund: wort(a.grund), datei: wort(a.datei), kurse: kurse.map(k => ({ ...k, fach: wort(k.fach), begonnen: wort(k.begonnen), fertig: wort(k.fertig),
      neueste: /^\d{4}-\d\d-\d\dT/.test(k.neueste) ? k.neueste : undefined, gesamt: menge(k.gesamt), da: menge(k.da), neu: menge(k.neu), letzte: liste(k.letzte, wort),
      luecken: liste(k.luecken, l => wort(l?.was) && menge(l.zahl)), fehlt: liste(k.fehlt, x => wort(x?.name) && wort(x.grund)) })) } : null;
  }
  async function abruf() {
    const lesen = pfad => gh(pfad).then(t => { try { return JSON.parse(t || 'null'); } catch { return null; } });
    const a = abrufGut(await lesen('abruf.json'));
    if (a && REGEL?.abrufLaeuft(a)) return a;
    const g = await lesen('abgleich.json');  // Scheitert ein Lauf schon vor der Kursliste, etwa an der Anmeldung, steht das nur dort
    // Ohne abruf.json kann das auch vom alten PC-Programm sein. Mit „Z“ am Ende schreibt die Zeit nur bote.html
    if (!a) return /^\d{4}-\d\d-\d\dT.*Z$/.test(g?.zeit) && Date.parse(g.zeit) ? { lauf: g.ok === true ? 'fertig' : 'abgebrochen', zeit: g.zeit, grund: wort(g.text), kurse: [] } : null;
    return g?.ok === false && Date.parse(g.zeit) > Date.parse(a.zeit) ? { ...a, lauf: 'abgebrochen', vorher: a.lauf, zeit: g.zeit, grund: wort(g.text) } : a;
  }
  const rechnen = () => { K = A ? REGEL.kursWahl(A.kurse, DAZU.wahl, DAZU.kurse, DAZU.faecher, DAZU.vergeben, HEUTE) : []; };
  async function alles(meinTag) {  // meinTag: Die Startseite fragt schon danach
    const a = await abruf();
    if (a) {
      const [regel, kurse, faecher, seiten, t, frist] = await Promise.all([import('./beta/fach.mjs'), gh('kurse.json'), namen('faecher'), namen('lernseiten'),
        (meinTag || api('mein-tag')).catch(() => T), api('abruf').catch(() => FRIST), inReihe(() => lesen(UNKLAR))]);
      const teile = Object.entries(PROFIL.teile || {}).flatMap(([f, x]) => [f, ...Object.values(x || {})]);
      REGEL = regel; T = t; FRIST = frist;
      DAZU = { kurse: regel.kurseAus(JSON.parse(kurse || '{}')), faecher, vergeben: [...seiten, ...teile] };
    }
    A = a; anwenden();
  }
  abrufLaden = meinTag => laedt ??= alles(meinTag).finally(() => { laedt = null; });

  /* ---------- Speichern: sofort zeigen, dann schreiben. Hat ein anderes Gerät inzwischen gespeichert, gilt dessen Stand plus diese Änderung ---------- */
  // Lesen und Schreiben laufen nacheinander, sonst überholt ein alter Stand die eben gemachte Änderung
  let GELESEN = {}, folge = Promise.resolve(), dazu, SATZ = '', UNKLAR = false;  // UNKLAR: Beim letzten Speichern kam keine Antwort, und nachlesen ging auch nicht
  const OFFENE = [], FEHLER = new Map();  // gezeigt, aber noch nicht gespeichert · nicht zu speichern: Kurs → { was, grund }
  const wahlGut = w => ({ zuerst: nummer(w?.zuerst) ? w.zuerst : undefined, kurse: Object.fromEntries(Object.entries(w?.kurse || {}).filter(([nr, x]) => nummer(nr) && x && typeof x === 'object')) });
  const WAHL_D = datei('kurswahl.json', () => ({}), (hier, dort) => { Object.assign(hier, wahlGut(dort)); dazu(hier); });
  const inReihe = fn => { const p = folge.then(fn); folge = p.catch(() => {}); return p; };
  async function frisch(netz) {  // netz: vor und nach dem Speichern zählt nur, was der Server jetzt sagt, nie die gemerkte Antwort aus sw.js
    WAHL_D.vergessen();
    const d = await WAHL_D.laden(netz).catch(e => { if (!(e instanceof SyntaxError && WAHL_D.sha)) throw e; });  // kaputt heißt wie in bote.html: keine Wahl
    return WAHL_D.daten = wahlGut(d);
  }
  const anwenden = () => { if (DAZU) DAZU.wahl = OFFENE.reduce((w, fn) => (fn(w), w), structuredClone(GELESEN)); rechnen(); };
  const lesen = async netz => { GELESEN = structuredClone(await frisch(netz)); UNKLAR = false; };
  const gilt = fn => { const w = structuredClone(GELESEN); fn(w); return JSON.stringify(w) === JSON.stringify(GELESEN); };
  async function schreiben(fn) {
    dazu = fn; fn(await frisch(true));
    try { await WAHL_D.speichern(); GELESEN = structuredClone(WAHL_D.daten); } catch (e) {  // Vielleicht ging nur die Antwort verloren. Dann holt die App schon nach der neuen Wahl
      UNKLAR = true;
      await lesen(true).catch(() => {});
      if (UNKLAR || !gilt(fn)) throw e;
    }
  }
  function melden() {  // „Gespeichert“ steht erst da, wenn es stimmt. Vorher steht schon derselbe Satz da, sonst rutscht die Seite, sobald er kommt
    const l = [...FEHLER.values()], fehler = !OFFENE.length && l.length > 0;
    MELDUNG.textContent = OFFENE.length ? 'Wird gespeichert … ' + SATZ : fehler ? `${l.length === 1 ? l[0].was + ' ist' : `${l.length} Änderungen sind`} nicht gespeichert. ${l.at(-1).grund}` : SATZ && 'Gespeichert. ' + SATZ;
    MELDUNG.toggleAttribute('data-fehler', fehler);
  }
  function sichern(fn, kurs, was, satz) {  // satz() sagt, was danach gilt
    FEHLER.clear(); OFFENE.push(fn); anwenden(); SATZ = satz(); melden();
    const fertig = grund => {
      const vorher = JSON.stringify([K, FEHLER.get(kurs)]);
      OFFENE.shift(); anwenden();
      if (grund) { FEHLER.set(kurs, { was, grund }); fehlerMerken(`${was}: ${grund}`); } else FEHLER.delete(kurs);
      if (hier('kurse')) ruhend(kurs, () => { melden(); if (JSON.stringify([K, FEHLER.get(kurs)]) !== vorher) malen(); });  // auch wenn ein anderes Gerät etwas geändert hat
      else if (grund) status(`${was} ist nicht gespeichert. ${grund}`, true);
    };
    inReihe(() => schreiben(fn)).then(() => fertig(), e => fertig(!e.message || e instanceof TypeError ? 'Der Lernhelfer ist gerade nicht zu erreichen.' : e.message));
  }
  addEventListener('beforeunload', e => { if (OFFENE.length) { e.preventDefault(); e.returnValue = ''; } });
  const wahlZu = (d, nr) => (d.kurse ??= {})[nr] ??= {};

  /* ---------- Stand eines Fachs: Vorlesung und Übung zusammen ---------- */
  const gruppen = () => { const m = new Map(); for (const k of K) if (k.an) m.set(k.fach, [...m.get(k.fach) || [], k]); return [...m.values()]; };
  const vorn = g => g[0] === K.find(k => k.an);
  const name = g => lvFach(g[0]);  // zusammengelegt heißt es wie das Ziel
  const laeuft = () => !!A && REGEL.abrufLaeuft(A);
  const zu = k => k.luecken?.some(l => l.was === 'o_lp_tree'), ZU = 'Lernpfad-Kurse öffnet die App noch nicht. Lade die Dateien selbst unter Unterlagen hoch.';
  function stand(g) {  // gezählt wird, was in diesem Lauf schon dran war. Ein eben erst eingeschalteter Kurs hat noch keine Zahlen und macht das Fach nicht unfertig
    const an = laeuft(), dran = k => an ? k.begonnen >= A.seit : !!k.begonnen, durch = k => dran(k) && k.fertig >= k.begonnen;
    const da = g.filter(dran), b = da.length ? da : g, summe = was => b.reduce((n, k) => n + (k[was] || 0), 0);
    const s = { da: summe('da'), neu: summe('neu'), gesamt: b.every(k => k.gesamt != null) ? summe('gesamt') : null, fehlt: b.flatMap(k => k.fehlt || []).filter(x => !x.spaeter), spaeter: b.flatMap(k => k.fehlt || []).filter(x => x.spaeter), letzte: b.flatMap(k => k.letzte || []), zeit: b.map(k => k.fertig).filter(Boolean).sort().at(-1) };
    const ende = s.gesamt === 0 ? b.every(zu) ? 'pfad' : 'leer' : s.fehlt.length || s.da < s.gesamt ? 'luecke' : s.neu ? 'fertig' : 'gleich';
    s.art = !da.length ? an && !g.every(k => k.gewartet === A.seit) ? g.some(k => k.kurs === A.jetzt) ? 'sucht' : 'wartet' : 'offen'
      : (!an && (A.vorher ?? A.lauf) === 'fertig' ? da : g).every(durch) ? ende
      : !an ? 'halt' : g.some(k => k.kurs === A.jetzt) ? s.gesamt == null ? 'sucht' : 'holt' : 'teil';
    return s;
  }
  // Die Wochenausgabe schreibt die Automatik am Server. null: Dieses Fach bekommt keine (ausgeschaltet, Übung)
  function ausgabeVon(g) {
    const f = name(g);
    if (!T?.an || [T.ausnahmen, T.uebung, T.ps].some(l => l?.includes(f)) || !T.faecher.includes(f) && !g.some(k => !k.art || k.art[0] === 'V')) return null;
    const x = T.liste.filter(x => x.fach === f && !x.zusatz && !(x.haelt && !x.da) && (x.da || ['wartet', 'laeuft', 'pause', 'fehler'].includes(x.job))).sort((a, b) => b.tag.localeCompare(a.tag))[0];
    return x ? { art: !x.haelt && ['wartet', 'laeuft', 'pause', 'fehler'].includes(x.job) ? x.job : 'da', tag: x.da, grund: x.fehler } : R[f]?.ausgaben[0] ? { art: 'da', tag: R[f].ausgaben[0].datum } : { art: 'folgt' };  // die letzte Vorlesung kann länger her sein als die Ausgabe
  }
  function nochmal(s) {  // Was an der Datei selbst liegt, versucht kein Abruf noch einmal
    const fest = s.fehlt.filter(x => x.dauerhaft);
    return !fest.length ? 'Der nächste Abruf versucht es noch einmal.'
      : s.fehlt.length > fest.length || s.gesamt - s.da > fest.filter(x => !x.teil).length ? 'Was noch gehen kann, versucht der nächste Abruf noch einmal.' : 'Der Lernhelfer versucht es erst wieder, wenn sich die Datei in OLAT ändert.';
  }
  const satz = t => /[.!?…]$/.test(t.trim()) ? t.trim() : t.trim() + '.';
  const steht = () => !laeuft() && A.lauf !== 'fertig';
  const naechster = () => FRIST?.pausiert ? 'Der Abruf ist gerade für alle angehalten.' : wort(FRIST?.voll)?.trim() ? `${satz(FRIST.voll)} Danach geht der Abruf weiter.` : !FRIST?.darf && FRIST?.ab > Date.now() ? `Nächster Abruf: ${wann(FRIST.ab, ' ab ')}.` : '';
  const geraet = sonst => macLage() ? 'dein Mac' : sonst;
  const halt = () => A.lauf === 'laeuft' ? `${macLage() ? 'Dein Mac' : 'Dein PC'} hat sich seit ${wann(A.zeit)} nicht mehr gemeldet.` : A.lauf === 'abgebrochen' && A.grund?.trim() ? satz(A.grund) : 'Der Abruf ist nicht fertig geworden.';

  function fortschritt(g) {  // → { titel, inhalt, folien, ausgabe }: auf Mein Tag mit Titel, auf #/kurse steht darüber schon das Fach
    const f = name(g), s = stand(g), a = ausgabeVon(g), von = s.gesamt == null ? '' : ` von ${zahl(s.gesamt)}`;
    const lesbar = s.da - s.fehlt.filter(x => x.teil).length, fehlen = s.gesamt == null ? 0 : s.gesamt - s.da;
    const stufe = (art, text) => E('li', { 'data-stand': art }, text), text = (...t) => E('p', { class: 'k-text' }, ...t);
    const dritte = !a ? null : a.art === 'folgt' || ['sucht', 'holt', 'teil', 'halt'].includes(s.art) ? stufe('offen', 'Wochenausgabe folgt') : a.art === 'da' ? stufe('fertig', `Wochenausgabe vom ${tag(a.tag)}`)
      : ['wartet', 'laeuft'].includes(a.art) ? stufe('jetzt', 'Wochenausgabe entsteht') : stufe('luecke', a.art === 'pause' ? 'Wochenausgabe wartet' : 'Wochenausgabe fehlt');
    const stufen = (...l) => E('ol', { class: 'pr-stufen' }, ...l.filter(Boolean), dritte || []);
    const fertig = () => stufen(stufe('fertig', `${zahl(s.da)}${von} geholt`), stufe('fertig', 'alle lesbar'));
    const liste = zeilen => { const mehr = zeilen.length - 4; return E('ul', { class: 'stoff-dateien k-dateien' }, zeilen.slice(0, mehr > 1 ? 4 : 5).map(([n, was]) => E('li', {}, E('span', {}, n), E('span', {}, was))), mehr > 1 ? E('li', {}, E('span', {}, `Und ${mehr} weitere`)) : []); };
    const [titel, ...inhalt] = {
      offen: () => [`${f} ist vorgemerkt`, text('Kommt beim nächsten Abruf. ', naechster())],
      wartet: () => [`${f} kommt noch`, text(vorn(g) ? 'Kommt als Nächstes, sobald die angefangene Datei fertig ist.' : 'Kommt in diesem Abruf noch dran.')],
      teil: () => [`${f} ist angefangen`, stufen(stufe('teil', `${zahl(s.da)}${von} geholt`), stufe('teil', `${zahl(lesbar)} lesbar`)), text(vorn(g) ? 'Es geht hier weiter, sobald die angefangene Datei fertig ist.' : 'Der Rest kommt nach der gewählten Vorlesung.')],
      sucht: () => [`${f} wird geholt`, stufen(stufe('jetzt', 'wird geholt'), stufe(lesbar ? 'teil' : 'offen', lesbar ? `${zahl(lesbar)} lesbar` : 'noch nichts lesbar')),
        E('p', { class: 'presse' }, 'Sieht den Kurs durch'), text('Wie viele Dateien es werden, steht fest, sobald der ganze Kurs durchgesehen ist.')],
      holt: () => [`${f} wird geholt`, stufen(stufe('jetzt', `wird geholt: ${zahl(s.da)}${von}`), stufe(lesbar ? 'teil' : 'offen', lesbar ? `${zahl(lesbar)} lesbar` : 'noch nichts lesbar')),
        E('div', { class: 'pr-balken klein', role: 'progressbar', 'aria-label': 'Geholte Dateien', 'aria-valuemin': 0, 'aria-valuemax': s.gesamt, 'aria-valuenow': s.da, 'aria-valuetext': `${s.da} von ${s.gesamt} Dateien` }, E('i', { style: `width: ${s.gesamt ? s.da / s.gesamt * 100 : 0}%` })),
        liste([...A.datei ? [[A.datei, 'wird gelesen']] : [], ...s.letzte.filter(n => n !== A.datei).slice(0, 2).map(n => [n, 'lesbar'])])],
      fertig: () => [a?.art === 'da' ? `${f} ist fertig` : `${f} ist lesbar`, fertig(), text(`Geholt ${wann(s.zeit)}.`)],
      gleich: () => [`Nichts Neues in ${f}`, fertig(), text(`Nachgesehen ${wann(s.zeit)}. ${s.da === 1 ? 'Die Datei ist schon da und wurde nicht geändert.' : `Alle ${zahl(s.da)} Dateien sind schon da, keine wurde geändert.`} `, naechster())],
      luecke: () => [fehlen ? `In ${f} ${fehlen === 1 ? 'fehlt eine Datei' : `fehlen ${zahl(fehlen)} Dateien`}` : `In ${f} ist nicht alles lesbar`, stufen(stufe(fehlen ? 'luecke' : 'fertig', `${zahl(s.da)}${von} geholt`), stufe(lesbar < s.da ? 'luecke' : 'teil', `${zahl(lesbar)} ganz lesbar`)),
        s.fehlt.length ? liste(s.fehlt.map(x => [x.name, x.grund])) : [], text(`Was fertig ist, bleibt. ${nochmal(s)} `, 'Kannst du eine Datei selbst öffnen, lade sie unter Unterlagen hoch. ', naechster())],
      leer: () => [`In ${f} gibt es noch nichts zu lesen`, text(`${g.length > 1 ? 'In den Kursen' : 'Im Kurs'} liegt noch keine Datei, die der Lernhelfer lesen kann. Er sieht bei jedem Abruf wieder nach. `, bleibt(g))],
      pfad: () => [`${f} holt die App noch nicht`, text(ZU)],
      halt: () => [`${f} ist angehalten`, stufen(stufe('luecke', `${zahl(s.da)}${von} geholt`), stufe(lesbar ? 'teil' : 'offen', lesbar ? `${zahl(lesbar)} lesbar` : 'noch nichts lesbar')),
        text(halt(), s.da ? ` ${s.da === 1 ? 'Die fertige Datei bleibt' : `Die ${zahl(s.da)} fertigen Dateien bleiben`}, beim nächsten Abruf geht es hier weiter. ` : ' ', naechster())],
    }[s.art]();
    if (['pause', 'fehler'].includes(a?.art) && ['fertig', 'gleich', 'luecke'].includes(s.art)) inhalt.push(text(a.art === 'pause' ? `Wochenausgabe: ${satz(a.grund || 'wartet auf dein KI-Kontingent')} Sie entsteht später von selbst, die Folien kannst du schon lesen.` : 'Die Wochenausgabe hat nicht geklappt. Du kannst sie im Fach selbst starten, die Folien kannst du schon lesen.'));
    if (s.spaeter.length && ['fertig', 'gleich', 'luecke'].includes(s.art)) inhalt.push(text(`Auf ${viele(s.spaeter.length, 'Datei', 'Dateien')} sind Bilder, die die KI noch liest. ${s.spaeter.some(x => x.grund.includes('sobald du eine Ausgabe')) ? 'Das geht von selbst weiter, sobald du die erste Wochenausgabe geöffnet hast.' : 'Das geht beim nächsten Abruf von selbst weiter.'}`));
    if (g.some(zu) && ['fertig', 'gleich', 'luecke', 'leer'].includes(s.art)) inhalt.push(text(`${titelIn(g.filter(zu))}: ${ZU}`));
    return { titel, inhalt, s, folien: R[f] && s.da > 0 && `#/unterlagen/${enc(f)}`, ausgabe: R[f] && a?.art === 'da' && ['fertig', 'gleich', 'luecke'].includes(s.art) && `#/${enc(f)}/${a.tag}` };
  }
  const knoepfe = (p, ...mehr) => { const l = [p.ausgabe && link('Wochenausgabe lesen', p.ausgabe, true), p.folien && link('Folien öffnen', p.folien, !p.ausgabe), ...mehr].filter(Boolean); return l.length ? E('div', { class: 'knopfreihe' }, l) : []; };

  /* ---------- Was in OLAT bleibt: Symbolklassen aus OpenOlat, siehe docs/OLAT.md in lernhelfer-windows ---------- */
  const WORT = Object.fromEntries(Object.entries({ 'Test,Tests': 'iqtest', 'Selbsttest,Selbsttests': 'iqself', 'Bewertung,Bewertungen': 'ms', 'Aufgabe,Aufgaben': 'gta ta', 'Kalender,Kalender': 'cal', 'Teilnehmerordner,Teilnehmerordner': 'pf', 'Übung,Übungen': 'practice',
    'Lerninhalt,Lerninhalte': 'scorm page cp', 'Videoaufgabe,Videoaufgaben': 'videotask', 'Formular,Formulare': 'form', 'Umfrage,Umfragen': 'survey iqsurv', 'Checkliste,Checklisten': 'cl', 'Portfolioaufgabe,Portfolioaufgaben': 'ep', 'Themenvergabe,Themenvergaben': 'projectbroker topicbroker',
    'Einschreibung,Einschreibungen': 'en', 'Auswahl,Auswahlen': 'cns', 'Terminvergabe,Terminvergaben': 'den', 'Terminplanung,Terminplanungen': 'appointment', 'Forum,Foren': 'fo', 'Mitteilung,Mitteilungen': 'infomsg', 'Teilnehmerliste,Teilnehmerlisten': 'cmembers', 'Linkliste,Linklisten': 'll', 'Video,Videos': 'video datei_mp4 datei_m4v datei_mov datei_avi datei_mkv datei_webm datei_wmv', 'Aufzeichnung,Aufzeichnungen': 'opencast mediasite',
    'Livestream,Livestreams': 'livestream', 'Videokonferenz,Videokonferenzen': 'vc openmeetings gotomeeting vitero', 'Wiki,Wikis': 'wiki', 'Blog,Blogs': 'blog', 'Podcast,Podcasts': 'podcast', 'Dateidiskussion,Dateidiskussionen': 'dialog', 'E-Mail-Formular,E-Mail-Formulare': 'co',
    'Tonaufnahme,Tonaufnahmen': 'datei_mp3 datei_m4a datei_wav', 'Excel-Datei,Excel-Dateien': 'datei_xlsx datei_xls datei_xlsm', 'alte Word-Datei,alte Word-Dateien': 'datei_doc', 'alte PowerPoint-Datei,alte PowerPoint-Dateien': 'datei_ppt',
    'andere Datei,andere Dateien': 'datei', 'unbekannter Baustein,unbekannte Bausteine': 'unbekannt', 'externe Seite,externe Seiten': 'tu lti edusharing edubase card2brain jupyter', 'eingebettete Seite,eingebettete Seiten': 'sp st CourseModule' }).flatMap(([wort, l]) => { const w = wort.split(','); return l.split(' ').map(k => [k, w]); }));
  const TIEFER = 'o_tree_open_close', tiefer = k => k.luecken?.some(l => l.was === TIEFER);  // der Pfeil im Kursbaum: Unter Bausteinen, die zu bleiben, liegt noch etwas
  function bleibt(g) {
    const m = new Map();
    for (const { was, zahl } of g.filter(k => !zu(k)).flatMap(k => k.luecken || [])) {
      if (was === TIEFER) continue;
      const w = WORT[was.replace(/^o_(icon_)?|_icon$/g, '')] || WORT[was.startsWith('datei_') ? 'datei' : 'unbekannt'];
      m.set(w, (m.get(w) || 0) + zahl);
    }
    return m.size ? `Bleibt in OLAT: ${[...m].map(([w, n]) => viele(n, ...w)).join(', ')}.${g.some(tiefer) ? ' Dort liegen auch Unterpunkte, die der Lernhelfer nicht holt. Sieh sie dir in OLAT selbst an.' : ''}` : '';
  }

  /* ---------- Seite #/kurse ---------- */
  const hier = v => document.body.dataset.ansicht === v;
  const punkt = f => E('span', { class: 'punkt', 'data-fach': f, 'aria-hidden': 'true' });
  const titelIn = g => g.map(k => k.titel).join(' · ');

  function blatt(g, mehrere) {
    const p = fortschritt(g), gewaehlt = g.some(k => k.kurs === DAZU.wahl.zuerst), neu = g.map(k => k.neueste || '').sort().at(-1);
    return E('section', { class: 'k-oben', tabindex: '-1', 'data-k': 'oben', 'data-weg': name(g), 'aria-labelledby': 'k-oben-titel' },
      E('p', { class: 'meta' }, titelIn(g)), E('h2', { id: 'k-oben-titel' }, name(g), artZeichen(name(g))),
      mehrere && E('p', { class: 'k-grund' }, gewaehlt ? 'Von dir nach oben gelegt.' : neu ? `Liegt oben, weil hier die neueste Datei ist, vom ${tag(neu)}.` : g.some(k => /^V/.test(k.art)) ? 'Liegt oben, weil es eine Vorlesung ist.' : 'Liegt oben, weil es in OLAT zuerst steht.'),
      steht() && p.s.art !== 'halt' && E('p', { class: 'k-text' }, halt()), p.inhalt,
      ['fertig', 'gleich', 'luecke'].includes(p.s.art) && g.some(tiefer) && E('p', { class: 'k-text' }, bleibt(g)), knoepfe(p));  // „alle lesbar“ stimmt dann nur für das, was er sieht
  }
  function andere(l) {
    const viel = l.length > 6 && !MEHR;
    return E('section', { class: 'k-andere' }, E('h2', {}, 'Lieber eine andere?'),
      E('ul', { class: 'k-tausch' }, l.slice(0, viel ? 5 : undefined).map(g => {
        const s = stand(g), neu = g.map(k => k.neueste || '').sort().at(-1);
        return E('li', { 'data-weg': name(g) }, E('button', { class: 'b-zeile', type: 'button', 'data-k': 'hoch-' + g[0].kurs, onclick: () => nachOben(g) },
          punkt(name(g)), E('span', { class: 'b-z-titel' }, name(g), artZeichen(name(g))), E('span', { class: 'k-hoch' }, 'Nach oben'),
          E('span', { class: 'meta' }, ['sucht', 'holt'].includes(s.art) ? 'Wird gerade geholt' : s.art === 'teil' ? `${zahl(s.da)}${s.gesamt == null ? '' : ` von ${zahl(s.gesamt)}`} geholt` : neu ? `Neueste Datei vom ${tag(neu)}` : titelIn(g))));
      })), viel && E('button', { class: 'knopf leise', type: 'button', 'data-k': 'mehr', onclick: () => { MEHR = true; malen('hoch-' + l[5][0].kurs); } }, `${l.length - 5} weitere zeigen`));
  }
  const PFAD = 'Schon das Öffnen durch die App kann Bausteine als erledigt markieren. Zurücknehmen kannst du das meist nicht, und deine Lehrenden sehen es.';
  const STIFT_IC = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19l1-4 10-10 3 3-10 10-4 1Zm9-12 3 3"/></svg>';
  function zeile(k) {
    const f = lvFach(k), id = 'k-' + k.kurs, s = stand([k]), pfad = k.lernpfad !== false, semester = k.lv && `${k.lv[4] === 'W' ? 'Wintersemester' : 'Sommersemester'} ${k.lv.slice(0, 4)}`;
    const hinweise = [
      pfad && k.an && zu(k) ? ['Von dir eingeschaltet. ', ZU] : pfad && [k.an ? 'Von dir eingeschaltet. ' : '', k.lernpfad ? 'Lernpfad-Kurs: ' + PFAD : 'OLAT nennt die Art dieses Kurses nicht. Ist es ein Lernpfad-Kurs, gilt: ' + PFAD],
      k.grund === 'semester' && `${semester}, darum aus.`,
      k.grund === 'aus' && `Von dir ausgeschaltet.${s.da ? ' Was schon da ist, bleibt.' : ''}`,
      k.an && s.art === 'offen' && 'Kommt beim nächsten Abruf.',
      k.an && s.art === 'leer' && 'Noch keine lesbare Datei im Kurs. Der Lernhelfer sieht bei jedem Abruf wieder nach.',
      k.an && s.art === 'luecke' && (s.da < s.gesamt ? viele(s.gesamt - s.da, 'Datei fehlt', 'Dateien fehlen') + '. ' + nochmal(s) : viele(s.fehlt.length, 'Datei ist', 'Dateien sind') + ' nicht ganz lesbar.'),
      k.an && bleibt([k]),
    ].filter(Boolean);
    const stift = k.geholt ? R[f] && E('a', { class: 'k-stift', 'data-k': 'stift-' + k.kurs, href: `#/unterlagen/${enc(f)}`, 'aria-label': `${f} aufteilen oder zusammenlegen`, title: 'Aufteilen oder zusammenlegen' })
      : k.an && E('button', { class: 'k-stift', type: 'button', 'data-k': 'stift-' + k.kurs, 'aria-expanded': String(STIFT === k.kurs), 'aria-label': `Fach ${f} umbenennen`, title: 'Fach umbenennen', onclick: () => { STIFT = STIFT === k.kurs ? null : k.kurs; malen(STIFT ? 'name' : 'stift-' + k.kurs); } });
    if (stift) stift.innerHTML = STIFT_IC;
    return E('li', { class: 'k-zeile', 'data-aus': !k.an },
      E('div', { class: 'k-name' }, E('b', {}, f), k.art ? E('span', { class: 'art', title: ART_NAME[k.art] }, k.art) : k.was === 'angebot' ? E('span', { class: 'art' }, 'Extra') : k.was === 'uebung' ? E('span', { class: 'art' }, 'Übung') : [], stift),
      E('label', { class: 'schalter' }, E('input', { type: 'checkbox', role: 'switch', checked: k.an, 'data-k': 'an-' + k.kurs, 'aria-label': `${k.titel} holen`, 'aria-describedby': id, onchange: e => schalten(k, e.target.checked) })),
      E('div', { class: 'k-hinweise', id }, k.titel !== f && E('p', { class: 'meta' }, k.titel), hinweise.map(h => E('p', {}, h)),
        k.an && versteckt(f) && E('p', {}, 'Kein Syllabus, kein Test, keine Prüfung: Darum steht er nicht bei deinen Fächern. ', E('button', { class: 'bl-textknopf', type: 'button', 'data-k': 'zeig-' + k.kurs, onclick: () => zurueck(k, f) }, 'Doch als Fach zeigen'))),
      FEHLER.has(k.kurs) && E('p', { class: 'fehlertext' }, 'Nicht gespeichert. ' + FEHLER.get(k.kurs).grund),
      STIFT === k.kurs && namensFeld(k),
      frage(k) && STIFT !== k.kurs && E('div', { class: 'k-frage' }, E('p', {}, `Gehört das zu ${k.aehnlich}?`), E('button', { class: 'knopf', type: 'button', 'data-k': 'ja-' + k.kurs, onclick: () => benennen(k, k.aehnlich) }, 'Ja, ins selbe Fach')));
  }
  const versteckt = f => PROFIL.aus?.includes(f) && PROFIL.extras?.includes(f);  // hat die Automatik ausgeblendet (heilen in server/semester.mjs)
  async function zurueck(k, f) {
    const alt = PROFIL;
    PROFIL_D.daten = PROFIL = { ...PROFIL, aus: PROFIL.aus.filter(x => x !== f) };
    try { await PROFIL_D.speichern(); await laden(false); await standLaden(true); faecherLeiste(); } catch (e) { PROFIL_D.daten = PROFIL = alt; status(e.message, true); }
    malen('stift-' + k.kurs);
  }
  function namensFeld(k) {
    const andereKurse = [...DAZU.kurse, ...K.filter(x => x.kurs !== k.kurs && x.an)], frei = REGEL.fachFrei(k, andereKurse);
    const feld = E('input', { type: 'text', name: 'fach', value: k.fach, list: 'k-faecher', maxlength: 40, autocomplete: 'off', 'aria-label': 'Name des Fachs', 'data-k': 'name' });
    return E('form', { class: 'k-form', 'data-kurs': k.kurs, onkeydown: e => { if (e.key === 'Escape') { STIFT = null; malen('stift-' + k.kurs); } }, onsubmit: e => { e.preventDefault(); STIFT = null; benennen(k, feld.value.trim()); } }, feld, E('button', { class: 'knopf voll' }, 'Speichern'),
      E('datalist', { id: 'k-faecher' }, DAZU.faecher.filter(frei).map(f => E('option', { value: f }))),
      E('p', { class: 'meta' }, 'Schreib einen Namen oder wähl ein vorhandenes Fach. Leer gilt wieder der Vorschlag.'));
  }
  const frage = k => k.an && k.aehnlich && K.find(x => x.fach === k.fach) === k;  // die Übung folgt der Vorlesung von selbst
  const summe = () => { const n = K.filter(k => k.an).length, rest = K.length - n, extra = K.filter(k => k.an && versteckt(lvFach(k))).length, fragen = K.filter(frage).length;
    return [`${viele(K.length, 'Kurs', 'Kurse')} aus OLAT: ${n ? `${n} ${n === 1 ? 'wird' : 'werden'} geholt` : 'keiner wird geholt'}`, n && rest && `${rest} nicht`, extra && `${extra} davon ${extra === 1 ? 'ist' : 'sind'} kein Prüfungsfach`, fragen && viele(fragen, 'Frage', 'Fragen')].filter(Boolean).join(', '); };

  function malen(fokus, nurBlatt) {
    const weiter = balken($('kurse'));
    neuMalen(fokus, nurBlatt);
    weiter();
  }
  function balken(kasten) {  // der Balken wächst vom letzten Stand weiter, auch wenn er neu gezeichnet wird
    const i = () => kasten.querySelector('.pr-balken i'), vorher = i()?.style.width, presse = () => kasten.querySelector('.presse')?.getAnimations({ subtree: true })[0], zeit = presse()?.currentTime;
    return () => {
      if (zeit != null && presse()) presse().currentTime = zeit;
      const b = i(), ziel = b?.style.width;
      if (!vorher || !b || parseFloat(vorher) >= parseFloat(ziel)) return;
      b.style.width = vorher; b.getBoundingClientRect(); b.style.width = ziel;
    };
  }
  function neuMalen(fokus, nurBlatt) {
    const s = $('kurse'), [oben, ...rest] = gruppen().filter(g => !versteckt(name(g))), alt = s.querySelector('.k-oben');
    const k = fokus || s.contains(document.activeElement) && document.activeElement.dataset.k, hin = () => k && s.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
    if (nurBlatt && alt && oben) {
      const hatte = alt.contains(document.activeElement);
      alt.replaceWith(blatt(oben, rest.length > 0));
      if (hatte) { s.querySelector('.k-oben').focus({ preventScroll: true }); hin(); }
      return;
    }
    const wahl = rest.filter(g => !['leer', 'pfad'].includes(stand(g).art)), form = s.querySelector('.k-form');
    const kopf = !A?.kurse.length ? ['Kurse aus OLAT', `Hier stehen deine Kurse, sobald ${geraet('die Windows-App')} sie in OLAT gesehen hat.`] : !oben ? ['Kurse aus OLAT', 'Alle Kurse sind aus. Schalte einen ein, dann geht es weiter.']
      : !rest.length ? ['Dein Fach aus OLAT', 'Es wird nur eines geholt, also kommt es zuerst.'] : ['Welche Vorlesung zuerst?', `Was oben liegt, kommt zuerst.${laeuft() ? ' Der Abruf läuft schon, deine Wahl gilt sofort.' : ''}`];
    if (MELDUNG.parentNode !== s) s.replaceChildren(E('header'), MELDUNG, E('div'));
    const mac = macTeile(), wie = JSON.stringify([ICH?.mac, mac?.titel]);
    if (MAC_KARTE?.wie !== wie) MAC_KARTE = { wie, karte: mac && E('section', { class: 'k-andere k-mac' }, E('h2', {}, mac.titel), mac.inhalt) };  // sonst dieselbe: Der Befehl darin wird vielleicht gerade eingefügt
    const macKarte = MAC_KARTE.karte;
    s.firstChild.replaceWith(E('div', {}, mac?.hilfe && macKarte, E('header', { class: 'ausgabe-kopf' }, E('h2', {}, kopf[0]), E('p', { class: 'schlagzeile' }, kopf[1]))));
    s.lastChild.replaceWith(E('div', { class: 'k-blatt' }, !A?.kurse.length && [A && E('p', { class: 'k-text' }, steht() ? halt() + ' ' : '', naechster()), E('div', { class: 'knopfreihe' }, Object.assign(link('Unterlagen selbst hochladen', '#/unterlagen', true), { onclick: ulAuf }))],
        oben && blatt(oben, rest.length > 0), wahl.length > 0 && andere(wahl),
        A?.kalender?.fehler && E('p', { class: 'k-text' }, `Deine Termine aus OLAT kamen zuletzt nicht mit: ${satz(A.kalender.fehler)} Der nächste Abruf versucht es wieder.`),
        A?.kurse.length > 0 && E('details', { class: 'quellen k-alle', open: OFFEN || !oben, ontoggle: e => { OFFEN = e.target.open; if (!OFFEN) { LUFT = [0, 0]; luften(); } } }, E('summary', { 'data-k': 'alle' }, summe()),
          E('ul', { class: 'liste-rahmen' }, A.kurse.map(x => zeile(K.find(k => k.kurs === x.kurs)))), E('p', { class: 'meta' }, 'Fehlt ein Kurs, steht er in OLAT nicht unter „Meine Kurse“ bei „Aktiv“.')), !mac?.hilfe && macKarte));
    const neu = s.querySelector('.k-form');  // was gerade getippt wird, bleibt
    if (form && neu?.dataset.kurs === form.dataset.kurs) neu.elements.fach.value = form.elements.fach.value;
    luften(); hin();
  }
  // Beim Schalten kommt oben eine Zeile dazu oder fällt weg. Der Schalter bleibt trotzdem unter dem Finger, sonst träfe der nächste Tipp einen anderen Kurs.
  // Ganz oben und ganz unten lässt sich nicht weit genug rollen, dort bleibt so lange Platz frei: LUFT über der Liste und am Ende
  let LUFT = [0, 0];
  function luften() {
    const l = $('kurse').querySelector('.k-alle');
    if (l) { l.style.marginTop = LUFT[0] ? `${24 + LUFT[0]}px` : ''; l.style.paddingBottom = LUFT[1] ? `${LUFT[1]}px` : ''; }
  }
  function ruhend(kurs, fn) {
    const lage = () => $('kurse').querySelector(`[data-k="an-${kurs}"]`)?.getBoundingClientRect().top, vorher = lage();
    fn();
    if (vorher == null || lage() == null) return;
    const weg = () => lage() - vorher, luft = (i, px) => { LUFT[i] = Math.max(0, LUFT[i] + px); luften(); }, rollen = () => scrollBy({ top: weg(), behavior: 'instant' });
    if (weg() > 0) luft(0, -weg());
    rollen();
    if (weg() < -1) luft(0, -weg());
    else if (weg() > 1) { luft(1, weg()); rollen(); }
  }
  // Das gewählte Blatt gleitet aus der Liste auf den Stapel, das alte zurück in die Liste. Gemessen wird vor dem Neuzeichnen, also auch mitten in der Bewegung:
  // Wer schnell noch einmal wählt, sieht es von dort weitergehen, wo es gerade ist.
  function gleiten(malt) {
    const s = $('kurse'), alle = () => [...s.querySelectorAll('[data-weg]')], vorher = new Map(alle().map(e => [e.dataset.weg, e.getBoundingClientRect()]));
    malt();
    if (ruhig()) return;
    for (const e of alle()) {
      const a = vorher.get(e.dataset.weg), b = e.getBoundingClientRect(), y = a && a.top - b.top;
      if (!a || Math.abs(y) < 1) continue;
      const oben = e.matches('.k-oben');
      e.animate(oben ? [{ transform: `translateY(${y}px) rotate(-0.7deg)`, clipPath: `inset(-12px -12px ${Math.max(0, b.height - a.height)}px -12px)`, zIndex: 2 }, { transform: 'none', clipPath: 'inset(-12px)', zIndex: 2 }]
        : [{ transform: `translateY(${y}px)` }, { transform: 'none' }], { duration: oben ? 380 : 300, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    }
  }
  function nachOben(g) {
    gleiten(() => {
      LUFT = [0, 0];
      const satz = s => `${name(g)} ${!laeuft() ? 'kommt beim nächsten Abruf zuerst.' : ['sucht', 'holt'].includes(s) ? 'wird weiter geholt.' : ['wartet', 'teil'].includes(s) ? 'kommt als Nächstes, nur die angefangene Datei wird noch fertig.' : 'liegt jetzt oben.'}`;
      sichern(d => { d.zuerst = g[0].kurs; }, 'oben', `Deine Wahl für ${name(g)}`, () => satz(stand(gruppen()[0]).art));
      malen('oben');
      MELDUNG.scrollIntoView({ block: 'nearest', behavior: 'instant' });  // vor dem Gleiten: Danach steht das Blatt für den Browser noch unten in der Liste
    });
  }
  function schalten(k, an) {
    OFFEN = true;
    ruhend(k.kurs, () => {
      sichern(d => { const w = wahlZu(d, k.kurs); w.an = an; if (an && k.lernpfad !== false) w.lernpfad = true; else delete w.lernpfad; }, k.kurs, `Deine Wahl für ${k.titel}`,
        () => `${k.titel} wird ${an ? 'geholt' : `nicht mehr geholt${k.da ? ', was schon da ist, bleibt' : ''}`}.`);
      malen();
    });
    if (!ruhig()) $('kurse').querySelector(`[data-k="an-${k.kurs}"]`).animate([{ transform: `translateX(${an ? 0 : 18}px)` }, { transform: `translateX(${an ? 18 : 0}px)` }], { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', pseudoElement: '::after' });
  }
  function benennen(k, wunsch) {
    const satz = neu => wunsch && neu.toLowerCase() !== REGEL.kurzname(wunsch, 40).toLowerCase() ? `In ${wunsch} ist schon ein anderer Kurs dieser Art. Das Fach heißt darum ${neu}.` : `Das Fach heißt ${neu}.`;
    ruhend(k.kurs, () => {
      sichern(d => { const w = wahlZu(d, k.kurs); if (wunsch) w.fach = wunsch; else delete w.fach; }, k.kurs, `Der neue Name für ${k.titel}`, () => satz(K.find(x => x.kurs === k.kurs).fach));
      malen('stift-' + k.kurs);
    });
  }

  kurseZeigen = async () => {
    const s = $('kurse');
    if (!OFFENE.length) SATZ = '';
    FEHLER.clear(); melden();
    STIFT = null; MEHR = false; LUFT = [0, 0];
    if (A === undefined) s.replaceChildren(E('header', { class: 'ausgabe-kopf' }, E('h2', {}, 'Kurse aus OLAT')), E('p', { class: 'meta', role: 'status' }, 'Deine Kurse werden geöffnet …'));
    else malen();
    try { await abrufLaden(); } catch (e) {
      if (A === undefined) return s.replaceChildren(E('header', { class: 'ausgabe-kopf' }, E('h2', {}, 'Kurse aus OLAT')), ...ladeFehler(e, kurseZeigen));
      status(e.message, true);
    }
    if (hier('kurse')) { malen(undefined, !!STIFT); takt(); }
  };

  /* ---------- Nachsehen: während eines Abrufs alle 10 Sekunden, nur die kleine Datei ---------- */
  function takt() {
    clearTimeout(uhr);
    if (A !== undefined && (hier('kurse') || hier('titelblatt'))) uhr = setTimeout(nachsehen, laeuft() ? 10000 : 60000);
  }
  async function nachsehen() {
    if (!hier('kurse') && !hier('titelblatt')) return;
    if (!document.hidden && navigator.onLine) try {
      const bild = () => JSON.stringify([A, DAZU?.wahl]) + laeuft(), neu = await abruf(), vorher = A, zeichen = a => a && [a.lauf, a.jetzt, a.seit, ...a.kurse.map(k => [k.kurs, k.fertig, k.fach])].join();
      if (UNKLAR || zeichen(neu) !== zeichen(vorher)) {  // ein Kurs ist fertig oder ein neuer dran: Fächer und Wochenausgaben mitladen
        await abrufLaden();
        if (K.some(k => k.da && !R[lvFach(k)])) await laden();
      } else if (neu) { A = neu; rechnen(); }
      if (GEMALT === (GEMALT = bild())) { /* nichts Neues */ }
      else if (hier('kurse')) malen(undefined, !!STIFT);
      else if (hier('titelblatt')) karteNeu();
    } catch { /* kein Netz: Der letzte Stand bleibt stehen, in einer Minute wieder */ }
    takt();
  }

  /* ---------- Mein Tag ---------- */
  abrufZeile = () => {  // Text für die Zeile oben, null: Das Konto benutzt die App nicht
    if (!A) return null;
    const g = gruppen().find(g => ['sucht', 'holt'].includes(stand(g).art)), fehlen = gruppen().map(stand).filter(s => s.art === 'luecke' && s.gesamt > s.da).reduce((n, s) => n + s.gesamt - s.da, 0), alt = Math.floor((Date.now() - Date.parse(A.zeit)) / 864e5);
    return laeuft() ? `holt gerade ${g ? name(g) : 'neue Dateien'}` : A.lauf !== 'fertig' ? 'Abruf angehalten' : alt > 1 ? `seit ${alt} Tagen nicht nachgesehen` : `${wann(A.zeit)}${fehlen ? ` · ${viele(fehlen, 'Datei fehlt', 'Dateien fehlen')}` : ''}`;
  };
  abrufStand = () => A && [  // zwei Absätze fürs Konto. undefined: noch nicht gelesen, null: Das Konto benutzt die App nicht
    laeuft() ? `H${abrufZeile().slice(1)}.` : A.lauf === 'laeuft' ? halt() : `${A.lauf === 'fertig' ? 'Zuletzt nachgesehen' : 'Zuletzt nicht fertig geworden'}: ${wann(A.zeit)}. ${A.grund?.trim() ? satz(A.grund) : ''}`,
    laeuft() ? '' : naechster() || `Geholt wird, solange ${geraet('dein PC')} läuft und der Uni-Zugang verbunden ist.`];
  // Der allererste Abruf: Es gibt noch keine Wochenausgabe, aber gleich eine. Wer gerade verbunden hat, soll nicht davorsitzen und warten
  const erste = abrufErste = () => !!A && !!T?.an && !T.liste.some(x => x.da) && !Object.values(R).some(r => r.ausgaben.length) && (laeuft() ? gruppen().some(ausgabeVon) : A.lauf === 'fertig' && gruppen().some(entsteht));
  const entsteht = g => ['wartet', 'laeuft'].includes(ausgabeVon(g)?.art);
  function fuerHeute() {  // nur, solange etwas läuft, hängt oder die Wochenausgabe noch entsteht. Was dauerhaft fehlt, steht in der Zeile oben und unter #/kurse
    const l = gruppen(), art = g => stand(g).art;
    if (A && !A.kurse.length && steht()) return [];  // ohne Fach: Warum es keines gibt
    if (!A || !l.length) return null;
    const neu = erste() && l.find(g => entsteht(g) && ['fertig', 'gleich', 'luecke'].includes(art(g)));
    if (neu) return neu;
    if (laeuft()) return l.find(g => ['sucht', 'holt'].includes(art(g))) || l.find(g => ['wartet', 'teil'].includes(art(g))) || null;
    if (A.lauf !== 'fertig') return l.find(g => art(g) === 'halt') || l[0];
    return ['fertig', 'luecke'].includes(art(l[0])) && ['wartet', 'laeuft'].includes(ausgabeVon(l[0])?.art) ? l[0] : null;
  }
  function fuellen(g) {
    const p = g.length ? fortschritt(g) : {}, angehalten = !g.length || steht() && p.s.art !== 'halt';  // vor diesem Fach zu Ende, oder schon an der Anmeldung
    karte.dataset.fach = g.length ? name(g) : '';
    const neu = !angehalten && erste();
    karte.replaceChildren(E('h2', {}, angehalten ? 'Der Abruf ist angehalten' : neu ? 'Deine erste Wochenausgabe kommt in ein paar Minuten' : p.titel),
      ...neu ? [E('p', { class: 'k-text' }, `Du musst nicht warten. ${laeuft() ? `Solange ${geraet('dein PC')} an ist, geht alles von selbst weiter, auch wenn du dieses Fenster schließt. ` : ''}Die Ausgabe erscheint dann hier.`), E('p', { class: 'meta' }, p.titel)] : [], ...angehalten ? [E('p', { class: 'k-text' }, halt() + ' ', naechster())] : p.inhalt.flat(), ...[neu ? E('div', { class: 'knopfreihe' }, link('Inzwischen ein Beispiel lesen', '#/beispiel', true), p.folien ? link('Folien öffnen', p.folien) : []) : knoepfe(p, !g.length ? Object.assign(link('Unterlagen hochladen', '#/unterlagen'), { onclick: ulAuf }) : link(gruppen().length > 1 ? 'Reihenfolge ändern' : 'Kurse ansehen', '#/kurse'))].flat());
  }
  const lage = g => g ? erste() ? 'erste' : 'da' : '';  // bei der ersten Ausgabe steht auf der Startseite nur die Karte
  abrufKarte = klasse => {
    const g = fuerHeute();
    ZEIGT = lage(g); takt();
    karte = g && E('section', { class: `${klasse} k-karte` });
    if (g) fuellen(g);
    return karte;
  };
  async function karteNeu() {
    const g = fuerHeute();
    if (!A || lage(g) !== ZEIGT) { ZEIGT = A && lage(g); if (!A) await abgleichHolen(); return betaStand(); }  // sie kommt dazu oder fällt weg, oder App und altes Programm wechseln sich ab: Die Seite ordnet sich neu
    if (g && karte?.isConnected) {
      const wo = karte.contains(document.activeElement) && document.activeElement.getAttribute('href');
      const weiter = balken(karte);
      fuellen(g); weiter();
      if (wo) [...karte.querySelectorAll('a')].find(a => a.getAttribute('href') === wo)?.focus({ preventScroll: true });
    }
    const z = $('tagneu')?.querySelector('.t-work a[href="#/kurse"]');
    if (z) z.textContent = `OLAT · ${abrufZeile()} ↗`;
  }

  // Auf Start steht der Abgleich des alten Programms. Holt die App die Kurse, ist dort nichts mehr einzurichten
  const altHolen = abgleichHolen;
  abgleichHolen = async function () {
    const stand = JSON.stringify(abrufStand());
    await altHolen();
    if (A === undefined || (hier('start') || hier('einstellungen')) && !document.hidden) try {
      const a = DAZU && await abruf();
      if (a) { A = a; rechnen(); FRIST = await api('abruf').catch(() => FRIST); } else await abrufLaden();
    } catch { /* der letzte Stand bleibt */ }
    if (stand === JSON.stringify(abrufStand())) return;
    olatNeu();
    if (hier('anleitung')) $('a-programm').replaceChildren(programmKasten());
    if (hier('start') && !location.hash.startsWith('#/runde')) startZeigen();
  };
})();
