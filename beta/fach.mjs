// Zu welchem Fach des Kontos gehört eine Lehrveranstaltung aus dem Kalender? Für Beta (app.html) und Server (server/semester.mjs) dieselbe Regel.
// Fächer heißen in jedem Studium anders, darum zählen nur die Namen, die das Konto selbst hat.

// Kurznamen, die holen.py vergibt (dort FACHNAMEN): „Grundlagen der Volkswirtschaft“ liegt im Fach „VWL“. Gilt nur, wenn das Konto dieses Fach hat.
// shortcut: Fachnamen im Code, fällt weg, sobald niemand mehr holen.py benutzt
const KURZNAMEN = { __proto__: null, BWL: /betriebswirt/, VWL: /volkswirt/, Mathematik: /mathemati/, Statistik: /statisti/, Englisch: /englisch|english/,
  Recht: /(?<= )recht|(?<!ge)rechts? /, Rechnungswesen: /rechnungswesen|buchhalt/, Wirtschaftsinformatik: /wirtschaftsinformatik/ };

const worte = s => ` ${String(s).toLocaleLowerCase('de').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
export function fachZu(lv, faecher) {
  const titel = worte(lv);
  // längster Name zuerst, bei gleicher Länge nach dem Alphabet: Beta und Server übergeben die Fächer in verschiedener Reihenfolge
  const namen = [...new Set(faecher)].filter(f => worte(f).trim()).sort((a, b) => b.length - a.length || (a < b ? -1 : 1));
  const erstes = stelle => {  // was zuerst im Titel steht, ist das Fach („Statistik für Psychologie“); an derselben Stelle gewinnt der längste Name
    let fach, wo = Infinity;
    for (const f of namen) { const i = stelle(f); if (i >= 0 && i < wo) { fach = f; wo = i; } }
    return fach;
  };
  return erstes(f => { const i = titel.indexOf(worte(f)); return i < 0 && KURZNAMEN[f] ? titel.search(KURZNAMEN[f]) - 1 : i; })
    // Ende eines Wortes: „Experimentalphysik“ gehört zu „Physik“, „Physikalische Chemie“ und „Anorganische Chemie“ (bei „Organische Chemie“) nicht
    || erstes(f => /^ \S{4,} $/.test(worte(f)) ? titel.indexOf(worte(f).trimStart()) : -1)
    // Anfang eines Wortes: selbst vergebene Kurznamen („Mikro“ für „Mikroökonomik“), aber keine Eigenschaftswörter („Physikalische“)
    || erstes(f => /^ \S{3,} $/.test(worte(f)) ? titel.search(new RegExp(worte(f).trimEnd() + '(?!\\S*isch)')) : -1);
}

/* ---------- Kurse der Windows-App: kurse.json im Konto, { kurse: [{ kurs, fach, titel, art, lv }] }, das Neueste hinten ----------
   kurs: Nummer in OLAT, art: VO, PS …, lv: Nummer der Lehrveranstaltung samt Semester. Schreiben darf sie nur beta/bote.html. */
export const kurseAus = datei => Array.isArray(datei?.kurse) ? datei.kurse.filter(k => k && typeof k.fach === 'string') : [];

// „(2026W432002 Gruppe 0)“ aus OLAT und „(LV 432002-0 26W)“ aus LFU:online → 2026W432002
export function lvNummer(text) {
  const [, olat, nr, jahr, sem] = String(text).match(/\b(\d{4}[WS]\d{6})\b|\bLV (\d{6})\S* (\d\d)([WS])\b/) || [];
  return olat || (nr ? `20${jahr}${sem}${nr}` : undefined);
}

// Fach eines Termins: zuerst die Nummer der Lehrveranstaltung, dann ein gleich benannter Kurs desselben Semesters (die Übung hat oft keinen eigenen
// in OLAT), zuletzt der Name allein, aber nie in ein Fach, das nur Kurse anderer Semester hat. Haben mehrere Kurse die Nummer (Übungsgruppen), zählt der erste mit Dateien.
// Ein bekannter Kurs, dessen Fach noch leer ist, gehört zu keinem anderen, auch wenn eines ähnlich heißt.
export function terminFach(lv, nummer, faecher, kurse) {
  const semester = nummer?.slice(0, 5), seine = kurse.filter(k => nummer && k.lv === nummer);
  const meine = seine.length ? seine : kurse.filter(k => semester && k.lv?.startsWith(semester) && gleichBenannt(k.titel, `${nummer} ${lv}`));
  if (meine.length) return meine.find(k => faecher.includes(k.fach))?.fach;
  const fach = fachZu(lv, faecher), darin = kurse.filter(k => k.fach === fach);
  return semester && darin.length && darin.every(k => k.lv && !k.lv.startsWith(semester)) ? undefined : fach;
}

// „2026W432001 VO Grundlagen der Volkswirtschaft“ → { lv, art, name }
export function kursTitel(titel) {
  const lv = lvNummer(titel), rest = String(titel).replace(/\(?\b\d{4}[WS]\d{6}\b(?:-\d+)?\)?/, ' ').replace(/\s+/g, ' ').trim();
  // Hinter der Nummer steht an der Uni immer die Art. Ohne Nummer zählen nur die bekannten, „IT Recht“ ist keine
  const art = rest.match(lv ? /^([A-Z]{2}) / : /^(VO|PS|UE|VU|SE|KS|AG) /)?.[1];
  return { lv, art, name: art ? rest.slice(3) : rest };
}

// Vorlesung und Übung: gleicher Name hinter der Art. Zeichen zählen mit, „C++“ ist nicht „C#“
const gleichBenannt = (a, b) => kursTitel(a).name.toLocaleLowerCase('de') === kursTitel(b).name.toLocaleLowerCase('de');

const LAENGE = 40;  // längere Fachnamen nimmt das Hochladen von Hand nicht
export function kurzname(name, platz) {
  let s = name.length > platz ? name.split(/: | [–-] /)[0] : name;
  if (s.length > platz) s = s.slice(0, platz + 1).replace(/ [^ ]*$/, '').slice(0, platz)  // ganze Wörter, am Ende kein „in der“
    .replace(/(?: (?:der|die|das|des|dem|den|und|in|im|für|zu|zur|zum|mit|von|the|of|and|for|to|an?))+$/i, '');
  return s.replace(/[\\/:*?"<>|\p{Cc}]/gu, '-').toWellFormed().replace(/^[\s.-]+|[\s.,(–-]+$/g, '') || 'Kurs';
}

// Welches Fach bekommt ein Kurs aus OLAT? → sein Eintrag für kurse.json. Es zählen Nummer und Beweise, nie der Name allein:
// „Folien 1.pdf“ heißt es in jedem Kurs, und vermischte Fächer lassen sich nicht wieder trennen.
// funde: je geprüfter PDF des Kurses die Fächer, in denen sie byte-gleich liegt; faecher: die vorhandenen; vergeben: alle Namen, an denen etwas hängt
// wunsch: Name aus der Kurswahl. Er gilt nur, bis der Kurs sein Fach hat, und nur, wenn dort kein anderer Kurs im Weg ist (fachFrei)
const anderesSemester = (a, b) => !!a && !!b && a.slice(0, 5) !== b.slice(0, 5);  // Semester mischen sich nie
export const fachFrei = ({ lv, art }, kurse) => fach => kurse.every(k => k.fach !== fach || k.art !== art && !anderesSemester(lv, k.lv));  // zwei Vorlesungen sind zwei Fächer
export function kursFach({ kurs, titel, funde, wunsch }, kurse, faecher, vergeben) {
  const { lv, art, name } = kursTitel(titel), anderes = k => anderesSemester(lv, k.lv), klein = s => s.toLocaleLowerCase('de');
  const bekannt = kurse.findLast(k => k.kurs === kurs && !anderes(k));
  if (bekannt && kurse.every(k => k.fach !== bekannt.fach || !anderes(k))) return { ...bekannt, titel, lv: lv || bekannt.lv };  // die Art bleibt: Sie steht vorn in seinen Ordnern
  const neu = fach => ({ kurs, fach, titel, art, lv });
  const frei = fachFrei({ lv, art }, kurse);
  if (typeof wunsch === 'string' && wunsch.trim()) {
    const w = kurzname(wunsch.trim(), LAENGE), fach = [...faecher, ...kurse.map(k => k.fach)].find(f => klein(f) === klein(w)) || w;
    if (frei(fach)) return neu(fach);
  }

  const belegt = funde.length ? faecher.filter(f => funde.filter(orte => orte.includes(f)).length >= Math.min(2, funde.length)) : [];
  if (belegt.length === 1 && frei(belegt[0])) return neu(belegt[0]);

  const partner = lv && art && kurse.findLast(k => k.art && k.lv && !anderes(k) && gleichBenannt(k.titel, titel) && frei(k.fach));  // Vorlesung und Übung
  if (partner) return neu(partner.fach);

  const weg = new Set([...vergeben, ...faecher, ...kurse.map(k => k.fach)].map(klein));
  const zeit = lv ? ` ${lv[4] === 'W' ? 'Winter' : 'Sommer'} ${lv.slice(0, 4)}` : '';
  for (let n = 0; ; n++) {  // „Statistik“, „Statistik Sommer 2027“, „Statistik Sommer 2027 2“: Den Zusatz bekommt immer der neue
    const ende = n === 0 ? '' : n === 1 && zeit ? zeit : `${zeit} ${zeit ? n : n + 1}`, fach = kurzname(name, LAENGE - ende.length) + ende;
    if (!weg.has(klein(fach))) return neu(fach);
  }
}

/* ---------- Kurswahl: abruf.json (schreibt nur bote.html: Kursliste und Stand des Abrufs) und kurswahl.json (schreibt nur die Beta) ----------
   kurswahl.json: { zuerst: Nummer, kurse: { Nummer: { an, lernpfad, fach } } }. Fehlt etwas, gilt die Regel hier.
   Ein Lernpfad-Kurs, oder einer, dessen Art OLAT nicht nennt, ist nur an, wenn der Student genau das eingeschaltet hat (lernpfad: true):
   Schon das Öffnen kann dort Bausteine als erledigt markieren. */
const semesterAm = tag => { const [jahr, monat] = tag.split('-').map(Number); return monat < 3 ? `${jahr - 1}W` : `${jahr}${monat < 10 ? 'S' : 'W'}`; };

// → die Kurse aus abruf.json, was geholt wird zuerst und in dieser Reihenfolge, je mit { lv, art, name, fach, geholt, an, grund, aehnlich }
// Ein Fach nach dem anderen, darin die Vorlesung vor der Übung: Die findet ihr Fach oft nur über die Vorlesung. Vorn das gewählte, dann das mit der neuesten Datei.
export function kursWahl(liste, wahl, kurse, faecher, vergeben, heute) {
  const jetzt = semesterAm(heute);
  const alle = liste.map((k, i) => {
    const w = wahl?.kurse?.[k.kurs] || {}, t = kursTitel(k.titel), pfad = k.lernpfad !== false;
    const geholt = kurse.some(x => x.kurs === k.kurs && !anderesSemester(t.lv, x.lv));  // hat sein Fach, bleibt also auch nach dem Semester an
    const an = pfad ? w.an === true && w.lernpfad === true : typeof w.an === 'boolean' ? w.an : geholt || !t.lv || t.lv.slice(0, 5) >= jetzt;
    return { ...k, ...t, i, geholt, an, wunsch: w.fach, grund: an ? undefined : pfad ? k.lernpfad ? 'lernpfad' : 'unbekannt' : w.an === false ? 'aus' : 'semester' };
  }).sort((a, b) => b.an - a.an || (b.kurs === wahl?.zuerst) - (a.kurs === wahl?.zuerst) || (b.neueste || '').localeCompare(a.neueste || '') || a.i - b.i);
  const dazu = [...kurse], gruppen = new Map();
  for (const k of alle) {  // der Name, den der Kurs bekommt, wenn keine gleiche PDF etwas anderes sagt
    const e = kursFach({ ...k, funde: [] }, dazu, faecher, vergeben), frei = fachFrei(k, dazu);
    if (!k.geholt && !k.wunsch && !faecher.includes(e.fach)) k.aehnlich = fachZu(k.name, faecher.filter(frei));
    k.fach = e.fach; dazu.push(e);
    const g = `${k.an} ${e.fach}`;
    gruppen.set(g, [...gruppen.get(g) || [], k]);
  }
  return [...gruppen.values()].flatMap(g => g.sort((a, b) => /^V/.test(b.art || 'V') - /^V/.test(a.art || 'V'))).map(({ i, wunsch, ...k }) => k);
}

// Eine Datei mit vielen Scans meldet sich bis zu 30 Minuten nicht. Danach ist der PC aus oder die App abgestürzt.
export const abrufLaeuft = (abruf, jetzt = Date.now()) => abruf?.lauf === 'laeuft' && Math.abs(jetzt - Date.parse(abruf.zeit)) < 35 * 60e3;
