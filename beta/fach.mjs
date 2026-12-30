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

const klein = s => s.toLocaleLowerCase('de');

/* ---------- Semesterplan (pruefungsstoff.json, rahmen.plan) und Ausgaben ---------- */
// Vorlesungen ohne Datum im Plan (der Syllabus nennt oft nur die Folien): der freie Termin im Stundenplan zwischen den Nachbarn, sonst die Mitte, etwa bei
// einem Feiertag. Ohne das fehlte in VWL jede zweite Vorlesung, und ihre Ausgaben galten als ältere Fassung der Vorlesung davor
export function planTage(plan, termine) {
  const hat = p => /^\d{4}-\d\d-\d\d$/.test(p?.datum || '') && Date.parse(p.datum) > 0, plus = (t, n) => new Date(Date.parse(t) + n * 864e5).toISOString().slice(0, 10);
  plan = Array.isArray(plan) ? plan.slice(0, 500) : [];  // mehr hat kein Semester
  const r = plan.filter((p, i) => hat(p) || p?.datei && !plan.some((q, k) => q?.datei === p.datei && (hat(q) || k < i))).map(p => ({ ...p })), frei = termine.filter(t => !r.some(p => p.datum === t)).sort();
  if (!r.some(hat)) return [];
  r.forEach((p, i) => {
    if (hat(p)) return;
    const j = r.findIndex((q, k) => k > i && hat(q)), noch = (j < 0 ? r.length : j) - i, vor = r.slice(0, i).findLast(hat)?.datum, nach = r[j]?.datum;  // noch: so viele ohne Datum bis zum nächsten
    const platz = frei.filter(t => !(t <= vor) && !(t >= nach));
    const tag = !vor ? platz.at(-noch) || plus(nach, -7 * noch) : platz.length >= noch || !nach && platz.length ? platz[0] : plus(vor, nach ? Math.ceil((Date.parse(nach) - Date.parse(vor)) / 864e5 / (noch + 1)) : 7);
    if (!(tag <= vor) && !(tag >= nach) && !r.some(q => q.datum === tag)) Object.assign(p, { datum: tag, geschaetzt: true });
  });
  return r.filter(hat);
}
// Zu welcher Einheit eine Ausgabe gehört ({ datum, quelle: die Folien, aus denen ihre Teile stammen }): zur letzten bis zu ihrem Tag, außer sie fasst
// die Folien einer anderen zusammen. → Stelle in tage oder -1
const folienName = s => String(s || '').split('/').pop().replace(/\.\w{2,4}$/, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
export function einheitVon(plan, tage, { datum, quelle }) {
  const i = tage.findLastIndex(t => t <= datum), q = folienName(quelle), folien = t => folienName(plan.find(p => p.datum === t)?.datei);
  const j = q && folien(tage[i]) !== q ? tage.findIndex(t => folien(t) === q) : -1;
  return j < 0 ? i : j;
}
// Die Ausgabe zu einer Einheit: die früheste ab ihrem Tag (spätere wiederholen nur), sonst eine von davor zu denselben Folien. Nach bis (dem Tag der
// nächsten) zählt nur, was ausdrücklich ihre Folien nennt: eine später nachgeholte
export function ausgabeDa(plan, tage, i, ausgaben, bis) {
  const da = ausgaben.filter(a => einheitVon(plan, tage, a) === i && (a.datum < bis || einheitVon(plan, tage, { datum: '', quelle: a.quelle }) === i)).map(a => a.datum).sort();
  return da.find(d => d >= tage[i]) ?? da.at(-1);
}

/* ---------- Kurse der Windows-App: kurse.json im Konto, { kurse: [{ kurs, fach, titel, art, lv, ordner }] }, das Neueste hinten ----------
   kurs: Nummer in OLAT, art: VO, PS …, lv: Nummer der Lehrveranstaltung samt Semester, ordner: { Stelle in OLAT: Ordnername } (ordnerNamen),
   ohneArt: Die Art steht nicht vorn in seinen Ordnern (ohneArt).
   Schreiben darf sie nur beta/bote.html, und der Server, solange kein Abruf läuft (heilen in server/semester.mjs): lv, wenn der Titel keine Nummer hat. */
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

// Derselbe Termin steht in mehreren Kalendern: eigene Dateien zuerst, dann LFU.ics (kommt von selbst, server/stundenplan.mjs), zuletzt OLAT.ics (PC-Programm).
// Was die eigenen Dateien an Lehrveranstaltungen haben, lässt LFU.ics weg, und was LFU.ics hat, lässt OLAT.ics weg. kalender: [{ name, termine: [{ datum, zeit, lv, nummer }] }]
export function ohneDoppelte(kalender) {
  const rang = k => ({ LFU: 1, OLAT: 2 })[k.name] || 0, da = new Set(), nummern = [new Set(), new Set(), new Set()];
  const liste = [...kalender].sort((a, b) => rang(a) - rang(b));
  for (const k of liste) {
    const r = rang(k), schluessel = t => `${t.datum}|${t.zeit}|${t.lv}`;
    k.termine = k.termine.filter(t => !(r && nummern[r - 1].has(t.nummer)) && !da.has(schluessel(t)) && da.add(schluessel(t)));
    for (const t of k.termine) if (t.nummer) nummern[r].add(t.nummer);
  }
  return liste;
}

// „2026W432001 VO Grundlagen der Volkswirtschaft“ → { lv, art, name }
export function kursTitel(titel) {
  const lv = lvNummer(titel), rest = String(titel).replace(/\(?\b\d{4}[WS]\d{6}\b(?:-\d+)?\)?/, ' ').replace(/\s+/g, ' ').trim();
  // Hinter der Nummer steht an der Uni immer die Art. Ohne Nummer zählen nur die bekannten, „IT Recht“ ist keine
  const art = rest.match(lv ? /^([A-Z]{2}) / : /^(VO|PS|UE|VU|SE|KS|AG) /)?.[1];
  return { lv, art, name: art ? rest.slice(3) : rest };
}

// Vorlesung und Übung: gleicher Name hinter der Art. Zeichen zählen mit, „C++“ ist nicht „C#“
const gleichBenannt = (a, b) => klein(kursTitel(a).name) === klein(kursTitel(b).name);
// Oder die KI hat beiden denselben Namen gegeben (heisst, aus POST /api/kursnamen): „VO Betriebswirtschaftliches Denken“ und „PS Einführung in die Betriebswirtschaft“ sind beide BWL
const gleichGenannt = (a, b) => !!a.heisst && !!b.heisst && klein(a.heisst) === klein(b.heisst);
// Ein Angebot („Mathe-Treff“) und eine zweite Vorlesung („VU Mathematik der Finanzmärkte“) sind trotzdem ein eigenes Fach: Vermischtes lässt sich nicht wieder trennen
const vorlesung = k => k.art ? k.art[0] === 'V' : k.was === 'vorlesung', passtZu = (a, b) => gleichGenannt(a, b) && ![a, b].some(k => !k.art && k.was === 'angebot') && !(vorlesung(a) && vorlesung(b));

const LAENGE = 40;  // längere Fachnamen nimmt das Hochladen von Hand nicht
export function kurzname(name, platz) {
  const teile = name.split(/: | [–-] /), sagtNichts = /(?:lehrveranstaltung|modul|seminar|kurs|übung|vorlesung)(?:en)?$/i;  // „Wirtschaftssprachliche Lehrveranstaltung: Wirtschaftsenglisch 1“
  let s = name.length > platz ? teile.find(t => !sagtNichts.test(t)) || teile[0] : name;
  if (s.length > platz) s = s.slice(0, platz + 1).replace(/ [^ ]*$/, '').slice(0, platz)  // ganze Wörter, am Ende kein „in der“
    .replace(/(?: (?:der|die|das|des|dem|den|und|in|im|für|zu|zur|zum|mit|von|the|of|and|for|to|an?))+$/i, '');
  return s.replace(/[\\/:*?"<>|\p{Cc}]/gu, '-').toWellFormed().replace(/^[\s.-]+|[\s.,(–-]+$/g, '') || 'Kurs';
}

// Dasselbe Fach unter zwei Namen? „2026W432001 VO Grundlagen der Volkswirtschaft“ und „VWL“ → [{ fach, zu }], fach kommt aus OLAT. Nur eine Frage an den User:
// Es zählt der Name ohne Beiwerk, ganz oder als Kurzname eines einzigen Worts („Mathe“). „Statistik 2“ ist nicht „Statistik“, „Rechtsgeschichte“ nicht „Recht“.
// Ein abgetrennter Teil („BWL PS“) kommt nicht aus OLAT, und zwei Vorlesungen oder zwei Semester sind zwei Fächer.
const BEIWERK = /(?<= )(?:grundlagen|grundzüge|einführung|in|der|die|das|des|dem) /g;
export function doppelteFaecher(faecher, kurse) {
  return [...faecher].sort().flatMap(fach => {
    const k = kurse.find(k => k.fach === fach && k.titel), t = kursTitel(k?.titel || fach), name = worte(t.name).replace(BEIWERK, '');
    if (!k && !t.lv) return [];
    const eines = /^ \S+ $/.test(name), frei = fachFrei(t, kurse);
    return faecher.filter(f => {
      const kurz = worte(kursTitel(f).name).replace(BEIWERK, ''), rest = name.length - kurz.length;
      return f !== fach && !kursTitel(f).lv && frei(f) && kurz.trim() && (kurz === name || eines && !kurse.some(k => k.fach === f)
        && (name.startsWith(kurz.trimEnd()) ? rest < 9 && /^ \S{4,} $/.test(kurz) && !/^\S*isch/.test(name.slice(kurz.length - 1)) : name.search(KURZNAMEN[f] || /$^/) === 1));
    }).map(zu => ({ fach, zu }));
  });
}

// Welches Fach bekommt ein Kurs aus OLAT? → sein Eintrag für kurse.json. Es zählen Nummer und Beweise, nie der Name allein:
// „Folien 1.pdf“ heißt es in jedem Kurs, und vermischte Fächer lassen sich nicht wieder trennen.
// funde: je geprüfter PDF des Kurses die Fächer, in denen sie byte-gleich liegt (probenWahl); pdfs: wie viele verschiedene er haben kann
// faecher: die vorhandenen; vergeben: alle Namen, an denen etwas hängt
// wunsch: Name aus der Kurswahl. Er gilt nur, bis der Kurs sein Fach hat, und nur, wenn dort kein anderer Kurs im Weg ist (fachFrei)
const anderesSemester = (a, b) => !!a && !!b && a.slice(0, 5) !== b.slice(0, 5);  // Semester mischen sich nie
// Zwei Vorlesungen sind zwei Fächer, außer sie heißen im selben Semester gleich: Dann ist es dieselbe, nur doppelt gehalten
export const fachFrei = ({ lv, art, titel }, kurse) => fach => kurse.every(k => k.fach !== fach || !anderesSemester(lv, k.lv) && (k.art !== art || !!lv && !!k.lv && !!titel && !!k.titel && gleichBenannt(k.titel, titel)));
// heisst: der kurze Name, den die KI dem Kurs gegeben hat. Er ist ein Vorschlag: Was das Konto schon hat, der Wunsch und gleiche PDFs gehen vor
export function kursFach({ kurs, titel, funde, pdfs = funde.length, wunsch, heisst, was }, kurse, faecher, vergeben) {
  const { lv, art, name } = kursTitel(titel), anderes = k => anderesSemester(lv, k.lv);
  const bekannt = kurse.findLast(k => k.kurs === kurs && !anderes(k));
  if (bekannt && kurse.every(k => k.fach !== bekannt.fach || !anderes(k))) return { ...bekannt, titel, lv: lv || bekannt.lv, ...heisst && { heisst }, ...was && { was } };  // die Art bleibt: Sie steht vorn in seinen Ordnern
  const neu = fach => ({ kurs, fach, titel, art, lv, ...heisst && { heisst }, ...was && { was } });
  const frei = fachFrei({ lv, art, titel }, kurse);
  if (typeof wunsch === 'string' && wunsch.trim()) {
    const w = kurzname(wunsch.trim(), LAENGE), fach = [...faecher, ...kurse.map(k => k.fach)].find(f => klein(f) === klein(w)) || w;
    if (frei(fach)) return neu(fach);
  }

  // Zwei gleiche PDFs beweisen es, eine nur, wenn er nicht mehr hat. Aus mehreren Fächern gewinnt das mit den meisten: Zwei allgemeine PDFs liegen leicht auch woanders
  const gleiche = f => funde.filter(orte => orte.includes(f)).length, meiste = Math.max(1, Math.min(2, pdfs), ...faecher.map(gleiche)), belegt = faecher.filter(f => gleiche(f) === meiste);
  if (belegt.length === 1 && frei(belegt[0])) return neu(belegt[0]);

  const dazu = k => !anderes(k) && frei(k.fach);  // Vorlesung und Übung: zuerst nach dem Titel, dann das Fach, das den kurzen Namen zuerst bekam
  const partner = kurse.findLast(k => lv && art && k.art && k.lv && gleichBenannt(k.titel, titel) && dazu(k)) || kurse.find(k => passtZu(k, { heisst, art, was }) && dazu(k) && !(vorlesung({ art, was }) && kurse.some(x => x.fach === k.fach && vorlesung(x))));
  if (partner) return neu(partner.fach);

  const weg = new Set([...vergeben, ...faecher, ...kurse.map(k => k.fach)].map(klein));
  const eigen = heisst && !kurse.some(k => gleichGenannt(k, { heisst }) && !anderes(k)) ? heisst : name;  // zwei verschiedene Vorlesungen mit demselben kurzen Namen: Die zweite heißt nach ihrem Titel
  const zeit = lv ? ` ${lv[4] === 'W' ? 'Winter' : 'Sommer'} ${lv.slice(0, 4)}` : '';
  for (let n = 0; ; n++) {  // „Statistik“, „Statistik Sommer 2027“, „Statistik Sommer 2027 2“: Den Zusatz bekommt immer der neue
    const ende = n === 0 ? '' : n === 1 && zeit ? zeit : `${zeit} ${zeit ? n : n + 1}`, fach = kurzname(eigen, LAENGE - ende.length) + ende;
    if (!weg.has(klein(fach))) return neu(fach);
  }
}

/* ---------- Ein Kurs aus OLAT kommt ins Konto. dateien: [{ stelle, ordner, name, geaendert }], alles, was in ihm liegt (Aufbau: beta/bote.html) ---------- */
// Welche seiner PDFs zeigen, ob ein vorhandenes Fach schon zu ihm gehört, und welcher Ordner darin zu welcher Stelle? → ihre Nummern in dateien; keine, wenn sie nichts ändern können.
// Es zählen nur Fächer, die mindestens die Hälfte der Namen teilen: Merkblätter vom selben Institut liegen auch in fremden Fächern. Die ältesten zuerst: Das bisherige
// Programm lädt eine geänderte Datei nie neu, sie wäre also nicht mehr gleich. originale: [{ fach, datei, hash }], jede PDF im Konto
export function probenWahl(k, dateien, originale, kurse, faecher, vergeben) {
  const { art, lv } = kursTitel(k.titel), eintrag = funde => kursFach({ ...k, funde }, kurse, faecher, vergeben), ohne = eintrag([]), moeglich = [ohne];
  const alter = (a, b) => (dateien[a].geaendert || '').localeCompare(dateien[b].geaendert || '');
  const pdfs = dateien.map((d, nr) => ({ nr, name: klein(d.name || '') })).filter(d => d.name.endsWith('.pdf')), seine = new Set(pdfs.map(d => d.name));
  const dort = new Map(), bekannt = new Set();
  for (const { fach: f, datei } of originale) {
    const [ordner, name] = datei.split('/');
    if (!art || !lv || ordner.startsWith(art + ' ') || ordner === 'Hochgeladen') dort.set(f, (dort.get(f) || new Set()).add(klein(name)));  // ohne Nummer nennt das bisherige Programm die Art nicht
  }
  for (const [f, namen] of dort) {
    const gleich = [...namen].filter(n => seine.has(n)), e = eintrag([[f]]);
    if (gleich.length * 2 < Math.min(namen.size, seine.size) || f === ohne.fach || e.fach !== f) continue;
    gleich.forEach(n => bekannt.add(n)); moeglich.push(e);
  }
  const l = pdfs.filter(d => bekannt.has(d.name)).sort((a, b) => alter(a.nr, b.nr)), genug = l.length >= Math.min(2, pdfs.length);  // eine von vielen beweist nichts
  const erste = l.filter((d, i) => l.findIndex(x => x.name === d.name) === i);  // zuerst verschiedene Namen: Zweimal dasselbe Merkblatt ist nur ein Beweis
  const nr = new Set(genug ? [...new Set([...erste, ...l])].slice(0, 5).map(d => d.nr) : []);

  // In jeder Einheit ein Ordner „Unterlagen“ mit „Folien.pdf“: Welcher das bisher war, zeigt nur der Inhalt. Je Stelle eine PDF, am liebsten eine, die dort überall anders ist
  for (const e of genug ? moeglich : [ohne]) {
    const seines = originale.filter(o => o.fach === e.fach), hash = new Map(seines.map(o => [o.datei, o.hash]));
    const { paare } = alteOrdner({ ...e, ohneArt: e.ohneArt || ohneArt(e, seines, kurse) }, dateien, seines, kurse);
    for (const [stelle, l] of Map.groupBy(paare, p => p.stelle)) {
      if (l.length < 2 && !paare.some(p => p.name === l[0].name && p.stelle !== stelle)) continue;
      const fassungen = nr => new Set(l.map(p => hash.get(p.gleich.get(nr)))).size;
      const [beste] = [...new Set(l.flatMap(p => [...p.gleich.keys()]))].filter(nr => /^$|\.pdf$/i.test(dateien[nr].name || '')).sort((a, b) => fassungen(b) - fassungen(a) || alter(a, b));
      if (beste !== undefined) nr.add(beste);
    }
  }
  return [...nr].slice(0, 50);
}

// Eine Übung ohne gleiche PDFs im Konto findet ihr Fach nur über die Vorlesung. Hat die noch keins, weil sie gerade nicht zu holen war, bekäme die Übung für immer ein eigenes.
// liste: aus kursWahl, seit: Beginn des Laufs. Eine Vorlesung, in der nichts liegt, bekommt keins, auf sie wartet niemand.
export function wartetAufVorlesung(kurs, liste, seit) {
  const meiner = liste.find(k => k.kurs === kurs), { art, lv } = meiner;
  return !!lv && !/^V/.test(art || 'V') && liste.some(k => k.an && !k.geholt && /^V/.test(k.art) && k.lv && !anderesSemester(k.lv, lv) && (gleichBenannt(k.titel, meiner.titel) || passtZu(k, meiner)) && !(k.gesamt === 0 && k.begonnen >= seit));
}

// Was vor jedem Ordner dieses Kurses steht: So bleiben Vorlesung und Übung in einem Fach getrennt
export const vorArt = ({ art, ohneArt }) => art && !ohneArt ? art + ' ' : '';
// Ordner im Konto, die schon einem anderen Kurs dieses Fachs gehören
const fremdeOrdner = (k, kurse) => new Set(kurse.filter(x => x.fach === k.fach && x.kurs !== k.kurs).flatMap(x => Object.values(x.ordner || {}).map(o => klein(vorArt(x) + o))));
// Ohne LV-Nummer nennt das bisherige Programm die Art in seinen Ordnern nicht. Liegen im Fach solche, führt der Kurs sie so weiter. eintraege: aus faecher/<Fach>.json
export function ohneArt(k, eintraege, kurse) {
  if (k.lv || !k.art || k.ordner) return !!k.ohneArt;
  const fremd = fremdeOrdner(k, kurse), alte = eintraege.map(x => x.datei.split('/')[0]).filter(o => !['Hochgeladen', 'Tests'].includes(o) && !fremd.has(klein(o)));
  return alte.length > 0 && !alte.some(o => o.startsWith(k.art + ' '));
}

// Welche Ordner im Konto passen zu Stellen, die noch keinen Namen haben? paare: [{ stelle, name, gleich: Nummer in dateien → Pfad im Konto mit demselben Dateinamen }]
function alteOrdner(k, dateien, eintraege, kurse) {
  const { ordner } = k, davor = vorArt(k), fremd = fremdeOrdner(k, kurse), glatt = s => klein(s).replace(/[ .]+/g, ' ').trim(), dort = new Map(), paare = [];
  for (const { datei } of eintraege) {
    const [o, n] = datei.split('/'), name = o.slice(davor.length);
    if (n && o.startsWith(davor) && !fremd.has(klein(o))) dort.set(name, (dort.get(name) || new Map()).set(klein(n), datei));
  }
  const neu = Map.groupBy(dateien.map((d, nr) => ({ ...d, nr })).filter(d => !ordner?.[d.stelle]), d => d.stelle);
  for (const [stelle, l] of neu) for (const [name, darin] of dort) if (glatt(name).replace(/ \d+$/, '') === glatt(l[0].ordner) || glatt(name) === glatt(l[0].ordner)) {
    // Ohne Namen ist es die einzige Datei an dieser Stelle. Aus einer ZIP stehen im Konto die Dateien darin
    const gleich = new Map(l.map(d => [d.nr, d.name ? darin.get(klein(d.name)) || darin.get(klein(d.name).replace(/\.zip$/, '')) : darin.size === 1 && [...darin.values()][0]]).filter(x => x[1]));
    if (gleich.size) paare.push({ stelle, name, gleich });
  }
  return { dort, neu, paare, fremd };
}

// → { Stelle: Ordnername } für alle Stellen: zwei Ordner „Folien“ heißen „Folien“ und „Folien 2“, sonst ersetzt eine Datei die andere. Einmal vergeben bleibt ein Name,
// auch wenn eine Stelle fehlt oder OLAT sie anders reiht. Liegt vom bisherigen Programm schon so ein Ordner im Konto, bekommt ihn die Stelle, bei der eine Probe byte-gleich ist
// (bewiesen: Nummer, Pfad im Konto), sonst die mit den meisten gleichen Dateinamen. Ein anderer mit diesem Namen wird nicht angerührt, auch keiner eines anderen Kurses.
export function ordnerNamen(k, dateien, eintraege, bewiesen = () => false, kurse = []) {
  const { dort, neu, paare, fremd } = alteOrdner(k, dateien, eintraege, kurse), namen = { ...k.ordner };
  const vergeben = new Set(Object.values(namen).map(klein)), belegt = new Set([...dort.keys()].map(klein));
  const nimm = (stelle, name) => { namen[stelle] = name; vergeben.add(klein(name)); };
  for (const p of paare) p.beweise = [...p.gleich].filter(x => bewiesen(...x)).length;
  for (const { stelle, name } of paare.sort((a, b) => b.beweise - a.beweise || b.gleich.size - a.gleich.size)) if (!namen[stelle] && !vergeben.has(klein(name))) nimm(stelle, name);
  for (const [stelle, [{ ordner: wunsch }]] of neu) for (let n = 1; !namen[stelle]; n++) {
    const name = n > 1 ? `${wunsch} ${n}` : wunsch;
    if (!vergeben.has(klein(name)) && !belegt.has(klein(name)) && !fremd.has(klein(vorArt(k) + name))) nimm(stelle, name);
  }
  return namen;
}

// Fächer, die noch heißen wie in OLAT, weil die KI beim ersten Abruf nicht antwortete oder es die Frage noch nicht gab → { alt: neu }, für profil.teile. VO und PS kommen dabei zusammen, wie beim ersten Abruf.
// namen: Kurs → { heisst, was }. alle: jeder Name, an dem etwas hängt. fest: Fächer, die ihren behalten, weil dort Ausgaben, Mitschriften oder ein Wunsch liegen
export function kurzeNamen(kurse, namen, alle, fest) {
  const steht = k => fest.has(k.fach) || klein(kurzname(namen.get(k.kurs)?.heisst || '', LAENGE)) === klein(k.fach), liste = kurse.map(k => ({ ...k, ...kursTitel(k.titel), lv: kursTitel(k.titel).lv || k.lv, ...namen.get(k.kurs) }));
  const neu = liste.filter(steht), aus = {};
  for (const k of liste.filter(k => !steht(k)).sort((a, b) => /^V/.test(b.art) - /^V/.test(a.art))) neu.push(kursFach({ ...k, funde: [] }, neu, [], alle.filter(n => n !== k.fach)));
  for (const f of new Set(liste.filter(k => !steht(k)).map(k => k.fach))) {
    const ziele = [...new Set(liste.filter(k => k.fach === f).map(k => neu.find(n => n.kurs === k.kurs).fach))];
    if (ziele.length === 1 && ziele[0] !== f) aus[f] = ziele[0];
  }
  return aus;
}

/* ---------- Prüfungstermine aus dem Syllabus (pruefungsstoff.json, rahmen.pruefung: Sätze, die die KI dort gefunden hat) ---------- */
// Alle Tage in einem Satz, „15.2.“, „15. Jänner 2027“. Ohne Jahr gilt das, mit dem der Tag am nächsten bei heute liegt
export function datenIn(text, heute) {
  const jahr = +heute.slice(0, 4), weg = d => Math.abs(Date.parse(d) - Date.parse(heute)), tag = (j, m, t) => `${j}-${m.padStart(2, '0')}-${t.padStart(2, '0')}`;
  const zahlen = ['jän|jan', 'feb', 'mär', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dez'].reduce((t, m, i) => t.replace(new RegExp(`\\.\\s*(?:${m})[a-zäöü]*\\.?`, 'gi'), `.${i + 1}.`), text);
  return [...zahlen.matchAll(/(?<!\d)(\d{1,2})\.\s?(\d{1,2})\.(?:\s?(\d{4})|\s?(\d\d)(?![\d.:]|\s*(?:Uhr|h(?!\p{L})|bis|[–-])))?/giu)].map(([, t, m, j, kurz]) => j || kurz ? tag(j || '20' + kurz, m, t) : [jahr - 1, jahr, jahr + 1].map(j => tag(j, m, t)).filter(d => Date.parse(d)).sort((a, b) => weg(a) - weg(b))[0]).filter(d => Date.parse(d));
}
// Ein Satz nennt nur dann den Termin, wenn genau ein Tag darin steht, kein Zeitraum und nichts anderes als die Prüfung. Alles andere bleibt ein Satz, den man selbst liest.
// heute: der Tag, an dem der Syllabus gelesen wurde, sonst springt „15.2.“ im Herbst ins nächste Jahr. Was da schon lange vorbei war, hat vermutlich nur das falsche Jahr
export function pruefungAus(text, heute) {
  const s = text.replace(/(?:von\s+)?(\d{1,2}(?:[:.]\d\d)?)(?:\s*Uhr)?\s*(?:bis|–|-)\s*\d{1,2}(?:[:.]\d\d)?\s*Uhr/gi, '$1 Uhr'), tage = [...new Set(datenIn(s, heute))], [, h, min] = s.match(/(?<![\d.])(\d{1,2})(?:[:.](\d\d))?\s*Uhr/i) || s.match(/(?<![\d.])(\d{1,2}):(\d\d)/) || [];
  const weg = (Date.parse(tage[0]) - Date.parse(heute)) / 864e5;
  if (tage.length !== 1 || weg < -60 || weg > 250 || /(?<!\p{L})(bis|ab|von|zwischen|beginn|\p{L}*(?:frist|schluss)|\p{L}*einsicht\p{L}*|kein\p{L}*|entfällt|entfallen|verschoben)(?!\p{L})|(?:an|ab)meldung\P{N}*(?=\d)|\d\.?\s?[–-]\s?\d{1,2}\./iu.test(s)) return null;
  return { datum: tage[0], zeit: h < 24 ? `${h.padStart(2, '0')}:${min || '00'}` : null, titel: /voraussichtlich|geplant|vorläufig/i.test(s) ? 'Prüfung, voraussichtlich' : 'Prüfung' };
}

// Was sein Proseminar oder seine Übung verlangt (pruefungsstoff.json → uebung.termine). Steht dieselbe Klausur schon mit einem Tag daneben da, zählt sie einmal. In einem Fach mit Vorlesung heißt sie nach der Übung
const NUR_ABGABE = /^(?!.*(?:klausur|(?<!\p{L})(?:test|prüfung)(?!\p{L}))).*(?:präsentation|referat|vortrag|abgabe)/isu;  // wie KEINE in pruefung.js
export const uebungTermine = (termine, da, art) => (termine || []).filter(t => !(/klausur/i.test(t.titel) && da.some(p => /klausur/i.test(p.titel || '') && Math.abs(Date.parse(p.datum) - Date.parse(t.datum)) < 4 * 864e5)))
  .map(t => ({ ...t, titel: !art || /(?<!\p{L})(?:PS|UE|UV|SE|KS|AG)(?!\p{L})|proseminar|übung/iu.test(t.titel) || NUR_ABGABE.test(t.titel) ? t.titel : `${art}: ${t.titel}` }));

/* ---------- Ergebnisse aus OLAT: onlinetests.json, eine Liste ----------
   { fach, titel, art: 'test' | 'bewertung', lv: Art der Lehrveranstaltung, für die es zählt, startseite: Text der Seite, von, bis, punkte: möglich, verbleibend: Versuche, ergebnis: ist da, uebung: zählt nicht,
     kurs, baustein: wo es in OLAT steht, datei, datum: Rückgabe der Lehrenden unter einer Aufgabe, seit: wann das Ergebnis zum ersten Mal dastand }. Ohne kurs stammt der Eintrag vom früheren PC-Programm. */
// Ein Kurs nur für die Prüfung („GP VO Marketing 15.12.2026“) hat keine Dateien und bekommt kein eigenes Fach. Seine Ergebnisse gehören zu dem, dessen Kurs so heißt
export function ergebnisFach({ kurs, titel, heisst }, kurse) {
  const { lv } = kursTitel(titel), da = kurse.filter(k => !anderesSemester(lv, k.lv)), name = k => worte(kursTitel(k.titel).name), ganz = worte(titel);
  return (da.findLast(k => k.kurs === kurs) || da.filter(k => name(k).trim() && ganz.includes(name(k))).sort((a, b) => name(b).length - name(a).length)[0] || da.find(k => gleichGenannt(k, { heisst })))?.fach;
}
// Steht das Ergebnis schon länger da, ändert es sich nicht mehr. Kam bis fünf Wochen nach dem Ende keines, war man nicht dabei
export function ergebnisLesen({ kurs, baustein, art }, alle, jetzt) {
  const t = art === 'test' && alle.find(x => x.kurs === kurs && x.baustein === baustein), vorbei = (zeit, tage) => jetzt - Date.parse(zeit) > tage * 864e5;
  return !(t && (t.ergebnis ? vorbei(t.bis || t.seit, 14) : t.bis ? vorbei(t.bis, 35) : t.uebung));
}
// Eine Vorlesung hat nur ihre Prüfung. Alles andere in ihrem Kurs zählt für die Übung, wenn das Fach eine hat
function ergebnisArt({ fach, kurs, kurstitel, titel, eltern, datei, text }, kurse) {
  const k = kurse.find(k => k.kurs === kurs), art = k?.art ?? kursTitel(kurstitel).art;
  for (const s of [datei, titel, eltern, !art && kurstitel]) {
    const [, nennt] = String(s || '').match(/(?<!\p{L})(PS|VO|Proseminar|Vorlesungsprüfung)(?!\p{L})/iu) || [];
    if (nennt) return /^p/i.test(nennt) ? 'PS' : 'VO';
  }
  return art && !/^V/.test(art) || /^\s*(?:Note:\s*[1-5]\b|Sitzplatz\s*:)/m.test(text) ? art || (k?.was === 'vorlesung' ? 'VO' : art) : kurse.find(k => k.fach === fach && k.art && !/^V/.test(k.art))?.art || art;
}
// Name, Matrikelnummer und wer es eingetragen hat braucht hier niemand
const ohnePersonen = text => text.replace(/(?<![\p{L}-])(?:Name|Vorname|Nachname|Familienname|Matrikelnummer|Matrikelnr\.?|Klausur-ID)[^\S\n]*:.*$/gimu, '')
  .replace(/^(?:[^\S\n]*\p{Lu}{1,3}[^\S\n]*\n)?.+\n(?=\s*(?:um|at) \d\d:\d\d, \d\d\.\d\d\.\d{4})/gmu, '').replace(/\n\s*\n\s*/g, '\n\n').trim();
// Wer OLAT auf Englisch hat, bekommt dieselben Seiten mit diesen Wörtern (aus dem Quellcode von OpenOlat). Alles Weitere liest nur Deutsch
const DEUTSCH = [[/^(\s*)Your score\b/gm, '$1Erreichte Punktzahl'], [/^(\s*)Max(?:\.|imum) score\b/gm, '$1Max. Punktzahl'], [/^(\s*)Score\b/gm, '$1Punktzahl'], [/^(\s*)Grade(\s*:)/gm, '$1Note$2'], [/(-?\d[\d.,]*)(\s+)of(\s+\d[\d.,]*\s+)points?\b/g, '$1$2von$3Punkten'],
  [/^(\s*)Availability:(\s*)Until\b/gm, '$1Verfügbarkeit:$2Bis'], [/^(\s*)Availability:(\s*)From\b/gm, '$1Verfügbarkeit:$2Ab'], [/^(\s*)Availability:/gm, '$1Verfügbarkeit:'], [/^(\s*)Remaining:/gm, '$1Verbleibend:'], [/These are your test results/g, 'Dies sind Ihre Testresultate']];
const aufDeutsch = text => DEUTSCH.reduce((t, [en, de]) => t.replace(en, de), text);
const ergebnisDa = t => t.art === 'test' ? t.ergebnis && (t.startseite.match(/Erreichte Punktzahl\s*(\S+ von \S+)/)?.[1] || 'da') : !/noch nicht bewertet|keine bewertung/i.test(t.startseite) && /(?:Punkte|Punktzahl|Note)\s*:?\s*-?\d|Beginn:/i.test(t.startseite) && worte(t.startseite);
// e: { fach, kurs, kurstitel, baustein, titel, eltern, art: 'test' | 'bewertung' | 'rueckgabe', text, datei, datum } → { alle: die neue Liste, fehlt, wenn sich nichts ändert, neu: ein Ergebnis kam dazu oder ist anders }
export function ergebnisDazu(e, alle, kurse, jetzt) {
  const { fach, kurs, baustein, datei, datum } = e, text = aufDeutsch(ohnePersonen(e.text)), art = e.art === 'test' ? 'test' : 'bewertung', lv = ergebnisArt({ ...e, text }, kurse);
  const name = (datei?.replace(/\.\w{1,5}$/, '') || e.titel).replace(/[\\/:*?"<>|]/g, '-').trim().slice(0, 120), seiner = x => x.kurs === kurs && x.baustein === baustein && x.datei === datei;
  let i = alle.findIndex(seiner), titel = alle[i]?.titel;
  if (i < 0) i = alle.findIndex(x => !x.kurs && x.fach === fach && x.titel === name && x.art === art);  // vom früheren Programm: derselbe, die Noten hängen am Titel
  for (let n = 1; !titel; n++) { const t = n > 1 ? `${name} (${n})` : name; if (!alle.some((x, j) => j !== i && x.fach === fach && x.titel === t)) titel = t; }
  const neu = { fach, titel, art, lv, kurs, baustein };
  if (art === 'test') {
    const zeile = text.match(/Verfügbarkeit:\s*([^\n]*)/)?.[1] || '', tage = [...zeile.matchAll(/(\d\d)\.(\d\d)\.(\d{4}), (\d\d:\d\d)/g)].map(([, t, m, j, u]) => `${j}-${m}-${t}T${u}`), zahl = muster => { const z = text.match(muster)?.[1]; return z ? +z.replace(',', '.') : null; };
    const [von, bis] = tage.length === 1 ? /^ab\b/i.test(zeile) ? [tage[0], null] : [null, tage[0]] : [tage[0] || null, tage[1] || null];
    Object.assign(neu, { von, bis, punkte: zahl(/Max\. Punktzahl:\s*(\d+(?:[.,]\d+)?)/), verbleibend: zahl(/Verbleibend:\s*(\d+)/), ergebnis: /Dies sind Ihre Testresultate|Erreichte Punktzahl\s*-?\d/.test(text),
      uebung: /nicht relevant für die Leistungsbeurteilung|ohne Notendruck|nur zur Übung/.test(text) || /Selbsttest/i.test(e.titel), startseite: `OLAT-Test „${e.titel}“ – Startseite (ob er bewertet wird, steht im Text)\n\n${text}` });
  } else Object.assign(neu, { datei, datum, bis: datum?.slice(0, 10) || null, startseite: `OLAT-Bewertung „${titel}“ (${lv || ''})\n${datum ? `Rückgabe vom ${datum.slice(0, 10).split('-').reverse().join('.')}\n` : ''}\n${text}` });
  const alt = alle[i], da = ergebnisDa(neu);
  neu.seit = da ? alt?.seit || new Date(jetzt).toISOString() : undefined;
  const gleich = alt && Object.keys(neu).every(k => alt[k] === neu[k]);
  return { alle: gleich ? undefined : i < 0 ? [...alle, neu] : alle.with(i, { ...alt, ...neu }), neu: !!da && da !== (alt && ergebnisDa(alt)) || undefined };
}

/* ---------- Kurswahl: abruf.json (schreibt nur bote.html: Kursliste und Stand des Abrufs) und kurswahl.json (schreibt nur die Beta) ----------
   kurswahl.json: { zuerst: Nummer, kurse: { Nummer: { an, lernpfad, fach } } }. Fehlt etwas, gilt die Regel hier.
   Ein Lernpfad-Kurs, oder einer, dessen Art OLAT nicht nennt, ist nur an, wenn der Student genau das eingeschaltet hat (lernpfad: true):
   Schon das Öffnen kann dort Bausteine als erledigt markieren. */
export const semesterAm = tag => { const [jahr, monat] = tag.split('-').map(Number); return monat < 3 ? `${jahr - 1}W` : `${jahr}${monat < 10 ? 'S' : 'W'}`; };

// → die Kurse aus abruf.json, was geholt wird zuerst und in dieser Reihenfolge, je mit { lv, art, name, fach, geholt, an, grund, aehnlich }
// Ein Fach nach dem anderen, darin die Vorlesung vor der Übung: Die findet ihr Fach oft nur über die Vorlesung. Vorn das gewählte, dann das mit der neuesten Datei.
export function kursWahl(liste, wahl, kurse, faecher, vergeben, heute) {
  const jetzt = semesterAm(heute);
  const alle = liste.map((k, i) => {
    const w = wahl?.kurse?.[k.kurs] || {}, t = kursTitel(k.titel), pfad = k.lernpfad !== false;
    const geholt = kurse.some(x => x.kurs === k.kurs && !anderesSemester(t.lv, x.lv));  // hat sein Fach, bleibt also auch nach dem Semester an
    const an = pfad ? w.an === true && w.lernpfad === true : typeof w.an === 'boolean' ? w.an : geholt || !t.lv || t.lv.slice(0, 5) >= jetzt;
    return { ...k, ...t, i, geholt, an, wunsch: w.fach, grund: an ? undefined : pfad ? k.lernpfad ? 'lernpfad' : 'unbekannt' : w.an === false ? 'aus' : 'semester' };
  }).sort((a, b) => b.an - a.an || (b.kurs === wahl?.zuerst) - (a.kurs === wahl?.zuerst) || (b.neueste || '').localeCompare(a.neueste || '') || /^V/.test(b.art) - /^V/.test(a.art) || a.i - b.i);  // beim ersten Mal Vorlesungen vor allem anderen: Aus der ersten entsteht die erste Ausgabe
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
// Punkte und Note aus dem Text einer Bewertung → { punkte, max, note }. Möglich ist, was dasteht („12 von 15“), sonst so viele Punkte, wie jede Frage der Auswertung bringt
// („12 5 __c__ __c__“: richtig, 5 Punkte), sonst maxSonst (aus dem Syllabus). Ohne eines davon zählen die Punkte nicht
export function bewertungLesen(text, maxSonst = null) {
  if (!text || /noch nicht bewertet|keine bewertung/i.test(text)) return null;
  const zahl = s => s == null ? null : +s.replace(',', '.').replace(/\.$/, ''), note = +text.match(/^\s*(?:Gesamt|End)?note\s*:\s*([1-5])(?![\d.,]*\d)/im)?.[1] || null;
  const max = text.match(/Max(?:imale|imal|\.)?\s*(?:Punktzahl|Punkte)\s*:?\s*(-?[\d.,]+)/i)?.[1], p = text.split('\n').filter(l => !/max|min/i.test(l)).join('\n').match(/(?:Erreichte\s+)?(?:Punktzahl|Punkte)\s*:?\s*(-?\d[\d.,]*)(?:\s*(?:von|\/)\s*([\d.,]+))?/i);
  const fragen = [...text.matchAll(/^\s*\d{1,3}\s+(-?\d+(?:[.,]\d+)?)\s+([a-j_]{2,})\s+([a-j_]{2,})\s*$/gim)], je = Math.max(0, ...fragen.filter(([, , a, b]) => a === b && /[a-j]/i.test(a)).map(f => zahl(f[1])));
  const punkte = zahl(p?.[1]), voll = zahl(p?.[2] ?? max) ?? (fragen.length * je || maxSonst), geht = Number.isFinite(punkte) && voll > 0 && (punkte <= voll || !!(p[2] ?? max));  // Zusatzpunkte gibt es, wo das Maximum dasteht
  return geht || note ? { punkte: geht ? punkte : null, max: geht ? voll : null, note } : null;
}
// Termin und Platz einer Prüfung, wie ihn der Baustein „Termin/Sitzplatz“ nennt: „Beginn: 18. Dezember 2026 (Fr), 10:00“, „Ort: …“, „Sitzplatz: …“ → { datum, zeit, ort }
export function sitzplatzLesen(text, heute) {
  const feld = n => String(text || '').match(new RegExp(`^\\s*(?:Kommentar[^:\\n]*:\\s*)?${n}\\s*:\\s*(.+)$`, 'im'))?.[1].trim(), beginn = feld('(?:Beginn|Prüfungsbeginn|Termin)'), tage = beginn ? datenIn(beginn, heute) : [];
  if (tage.length !== 1) return null;
  const platz = feld('(?:Sitzplatz|Platz|Sitz)'), [, h, min] = beginn.match(/(?<![\d.])(\d{1,2}):(\d\d)/) || [];
  return { datum: tage[0], zeit: h < 24 ? `${h.padStart(2, '0')}:${min}` : null, ort: [feld('(?:Ort|Raum|Hörsaal)'), platz && `Sitzplatz ${platz}`].filter(Boolean).join(', ').slice(0, 80) };
}
