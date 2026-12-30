// Prüfungsstoff: die Regeln für die Checkliste der VO-Prüfung, für App (index.html) und Server (server/server.mjs) dieselben.
// Gegen Erfundenes: Die KI liest jede Foliendatei einzeln und muss jeden Eintrag wörtlich belegen; was nicht in der Datei steht, fliegt raus.
// Gegen Lücken: Jeder Teil der Datei muss bei einem Thema oder in "ohne" stehen; fehlende werden einmal nachgefragt, der Rest steht als offen da.
export const STOFF_WAS = ['Termin', 'Form', 'Dauer', 'Hilfsmittel', 'Stoff', 'Bewertung', 'Anmeldung', 'Wiederholung', 'Sonstiges'];
export const stoffHash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = Math.imul(h, 33) ^ s.charCodeAt(i); return (h >>> 0).toString(36); };
export const stoffName = s => String(s || '').split('/').pop().replace(/\.\w{2,4}$/, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
export const stoffKurz = s => String(s || '').split('/').pop();
export const stoffZahlen = x => (Array.isArray(x) ? x : [x]).map(Number).filter(n => Number.isInteger(n) && n > 0);
export const stoffBereich = nr => [...new Set(nr)].sort((a, b) => a - b).reduce((l, n) => { const z = l.at(-1); if (z && n === z[1] + 1) z[1] = n; else l.push([n, n]); return l; }, [])
  .map(([a, b]) => a === b ? a : `${a}–${b}`).join(', ');
// VO-Unterlagen eines Fachs ({ datei, art, text } wie in faecher/*.json): Stoff (eine KI-Anfrage je Datei) und Rahmen (Syllabus, FAQ, Prüfungsordnung,
// Hilfsmittel; ein Pfad mit Ordner „VO Hilfsmittel/…“ zählt dazu); PS bleibt draußen, dieselbe Datei aus zwei OLAT-Ordnern nur einmal, die aus dem VO-Ordner.
// „(Text nicht lesbar: …)“ schreibt der Abruf statt Text: Daran gibt es nichts zu lernen, es kostete nur je Datei eine KI-Anfrage
const STOFF_RAHMEN = /syllabus|faq|pr[üu]f|ordnung|hilfsmittel|taschenrechner|formelsammlung/i;
export function stoffQuellen(dateien) {
  dateien = dateien.filter(d => !d.text?.startsWith('(Text nicht lesbar'));
  const gesehen = new Set(), vo = dateien.filter(d => ['folien', 'syllabus'].includes(d.art) && !/(^|\/)PS\b/.test(d.datei) && d.text?.trim())
    .sort((a, b) => /\bVO\b/.test(b.datei) - /\bVO\b/.test(a.datei)).filter(d => !gesehen.has(d.text) && gesehen.add(d.text));
  const rahmen = vo.filter(d => d.art === 'syllabus' || STOFF_RAHMEN.test(d.datei));
  return { rahmen, stoff: vo.filter(d => !rahmen.includes(d)).sort((a, b) => a.datei.localeCompare(b.datei, 'de', { numeric: true })),
    alt: dateien.filter(d => d.art === 'altklausur' && d.text?.trim()) };
}
// Oft steht der Prüfungstermin nicht im Syllabus, sondern auf einer Folie: → je Foliensatz nur die Seiten, die von der Prüfung reden und einen Tag, die Prüfungswoche oder die Anmeldung nennen
export const stoffPruefungsSeiten = stoff => stoff.map(d => ({ datei: d.datei, art: 'folien', text: String(d.text).split(/(?=\[Seite \d+\])/).filter(s => /prüfung|klausur|\bexam\b/i.test(s)
  && /prüfungswoche|anmelde|\b\d{1,2}\.\s?(?:\d{1,2}\.|jän|jan|feb|mär|apr|mai|jun|jul|aug|sep|okt|nov|dez)|\b(?:january|february|march|april|june|july|september|october|november|december) \d/i.test(s)).map(s => s.slice(0, 1500)).slice(0, 6).join('\n') })).filter(d => d.text).slice(-12);
export const stoffAltHash = alt => stoffHash(alt.map(d => d.datei + d.text).join('|'));  // ponytail: nur die Altklausuren; nach „Ganz neu erstellen“ fehlen Zuordnungen umbenannter Themen bis zum nächsten Abgleich
// alle Unterthemen der Liste eines Fachs; key wie in x.alt.aufgaben[].themen
export const stoffThemen = x => Object.entries(x?.dateien || {}).filter(([, e]) => e?.rolle === 'stoff')
  .flatMap(([datei, e]) => e.themen.map(th => ({ key: `${datei}|${th.titel}`, titel: th.titel + (th.de ? ` (${th.de})` : '') })));
// '2|': seit 09.12.2026 überstehen Ligaturen die Belegprüfung; vorher fielen Termine wie „Eﬃzienz von M¨arkten“ aus dem Plan, darum einmal neu lesen
export const stoffRahmenHash = q => stoffHash('2|' + q.rahmen.map(d => d.datei + d.text).join('|') + '|' + q.stoff.map(d => d.datei).join('|'));
// PDF-Text hat Ligaturen (ﬃ) und abgetrennte Umlaute (M¨arkten); die KI schreibt „Effizienz von Märkten“. Beides gleich machen, LaTeX-Befehle (\log, \cdot) sind keine Wörter
export const tWorte = s => String(s || '').replace(/¨\s?([aouAOU])/g, (_, v) => (v + '̈').normalize('NFC')).normalize('NFKC')
  .replace(/\\[a-zA-Z]+/g, ' ').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
// KI-Antwort mit einem JSON-Objekt, auch mit Text drumherum; LaTeX wie \frac übersteht JSON.parse (\f wäre sonst ein Steuerzeichen), auch \neq. In \(…\) ist jeder Zeilenumbruch vor einem Buchstaben ein Befehl (\ne, \nu), außerhalb nur ein eindeutiger
const tN = s => s.replace(/\n(?=(?:eq|eg|abla|otin|ot|leq|geq|earrow)(?![a-zA-Z])|e ?[\d\\{])/g, '\\n');
const tText = (k, v) => typeof v === 'string' ? tN(v.replace(/[\f\b\t\r](?=[a-zA-Z])/g, c => ({ '\f': '\\f', '\b': '\\b', '\t': '\\t', '\r': '\\r' })[c]).replace(/\\\((?:(?!\\\))[^])*\\\)/g, m => m.replace(/\n(?=[a-zA-Z])/g, '\\n'))) : v;
export function kiJson(t) {
  const o = t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1);
  try { return JSON.parse(o, tText); } catch { /* reparieren */ }
  // typische Fehler: Zeilenumbruch im Text (zwischen den Feldern ist er ohnehin egal), Komma vor ] oder }, Backslash ohne gültiges Escape
  const heil = o.replace(/[\r\n\t]+/g, ' ').replace(/,(\s*[\]}])/g, '$1');
  try { return JSON.parse(heil.replace(/\\(["\\/bfnrt]|u[0-9a-fA-F]{4})|\\/g, (x, gut) => gut ? x : '\\\\'), tText); } catch { return null; }
}

// Teile einer Datei: die Marken [Seite N]/[Folie N] aus dem Abgleich; ältere Texte haben keine, dann alle ~1500 Zeichen [Abschnitt N]
export function stoffMarken(roh) {
  const t = String(roh).slice(0, 120000), teile = {};
  if (/\[(?:Seite|Folie) \d+\]/.test(t)) {
    const s = t.split(/\[(?:Seite|Folie) (\d+)\]/);
    for (let i = 1; i < s.length; i += 2) teile[s[i]] = (teile[s[i]] || '') + s[i + 1];
    return { text: t, teile, echt: true };
  }
  let rest = t, aus = '', nr = 0;
  while (rest) {
    let n = rest.length > 1800 ? rest.lastIndexOf('\n', 1500) : rest.length;
    if (n < 500) n = Math.min(rest.length, 1500);
    teile[++nr] = rest.slice(0, n); aus += `[Abschnitt ${nr}]\n${teile[nr]}\n`; rest = rest.slice(n);
  }
  return { text: aus, teile, echt: false };
}
// Belegt ist, was so in der Datei steht: die Wortpaare des Zitats kommen dort vor (Modelle ändern gern ein Wort),
// und die Hälfte der längeren Wörter des Titels steht in der Datei (ein Titel darf kürzen, aber nichts Neues nennen)
export function stoffIndex(text) {
  const w = tWorte(text), bi = new Set();
  for (let i = 1; i < w.length; i++) bi.add(w[i - 1] + ' ' + w[i]);
  return { w: new Set(w), bi };
}
export const stoffBeleg = (b, ix) => {  // ein ersetztes Wort kostet zwei Wortpaare: bis ein Drittel der Paare darf fehlen, 85 % der Wörter müssen da sein
  const z = tWorte(b); if (z.length < 2) return z.length === 1 && ix.w.has(z[0]);
  let n = 0; for (let i = 1; i < z.length; i++) n += ix.bi.has(z[i - 1] + ' ' + z[i]);
  return z.length - 1 - n <= Math.floor((z.length - 1) / 3) && z.filter(w => ix.w.has(w)).length >= z.length * 0.85;
};
export const stoffTitel = (t, ix) => { const z = tWorte(t), l = z.filter(w => w.length >= 4), p = l.length ? l : z; return p.length > 0 && p.filter(w => ix.w.has(w)).length >= p.length / 2; };
// Zu einer Regel steht auf der Folie oft nur die Formel, ihren Namen („Potenzregel“) kennt die Datei nicht: Da zählt der Beleg allein
const stoffEcht = (x, ix) => !!x?.titel && (stoffTitel(x.titel, ix) || String(x.titel).includes('\\(')) && stoffBeleg(x.beleg, ix);

// Quelle-Zeile eines Ausgaben-Teils („VO_03_Von Tulpen und Bitcoins.pdf, S. 4–8; vo2.pdf, Folie 3 und 5“) → [{ name, nr }]. „und“ trennt nur
// nach einer Seitenzahl oder Dateiendung und vor keiner Zahl: Dateinamen enthalten es oft, Seitenlisten auch
export const stoffQuelle = q => String(q || '').slice(0, 1000).replace(/\s+/g, ' ').split(/\s*;\s*|(?<=\d|\.[a-z]{2,4})\s+und\s+(?=\D)/i).map(s => {
  const m = s.match(/^(.+?),\s*(?:S\.|Seiten?|Folien?)\s*(.*)$/i), nr = [];
  for (const [, von, bis] of (m?.[2] || '').matchAll(/(\d{1,5})(?:\s*[–-]\s*(\d{1,5}))?/g)) for (let n = +von; n <= Math.min(+(bis || von), +von + 300); n++) nr.push(n);
  return { name: stoffName(m?.[1] || s), nr };
}).filter(x => x.name);
// Liste ↔ Semester, für die Ansicht. liste: [{ d: { datei }, e }] (nur rolle "stoff", in der Reihenfolge der Dateien); teile: Abschnitte der
// Zusammenfassungen aller Wochenausgaben [{ datum, i, ix: stoffIndex(Überschrift), quellen: [{ name: stoffName, nr: [Seiten] }] }]; plan: rahmen.plan.
// → je Datei { datum, plan, ausgaben, ziele }: datum = wann die Vorlesung lief (Terminplan; sonst die erste Ausgabe, die mindestens zwei
// Unterthemen erklärt, eingeklemmt zwischen die Nachbardateien), ziele = je Unterthema der Ausgaben-Teil, der es am besten erklärt.
// Die Woche kommt bewusst nicht mehr aus der Ausgabe: eine Wiederholung am Semesterende zitiert fast alle Folien und zog alles an sich.
export function stoffZuordnung(liste, teile, plan = []) {
  const tage = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
  const r = liste.map(({ d, e }) => {
    const n = stoffName(d.datei), mit = teile.filter(t => t.quellen.some(y => y.name === n)), ausgaben = [...new Set(mit.map(t => t.datum))].sort().reverse();
    const ix = stoffIndex([e.titel, e.de, ...e.themen.flatMap(th => [th.titel, th.de])].join(' '));  // Plan-Einträge ohne Datei: über den Titel
    const L = (plan.find(p => p.datum && p.datei && stoffName(p.datei) === n) || plan.find(p => p.datum && !p.datei && stoffTitel(p.titel, ix)))?.datum || null;
    // ältere Ausgaben haben keine Quelle-Zeilen: nur ihre Überschriften zählen, bei bekanntem Termin nur die aus den zwei Wochen danach
    const pool = [...mit, ...teile.filter(t => !t.quellen.length && (!L || tage(L, t.datum) >= 0 && tage(L, t.datum) < 14))];
    const ziele = e.themen.map(th => {
      let best = null, bs = 0;
      for (const t of pool) {
        let s = 0;
        if (e.echt && t.quellen.length) {  // gemeinsame Seiten im Verhältnis zu allen (Jaccard): der Teil zu genau diesen Seiten schlägt die Wiederholung über die halbe Datei
          const nr = new Set(t.quellen.filter(y => y.name === n).flatMap(y => y.nr)), k = th.teile.filter(z => nr.has(z)).length;
          if (k) s = k / (th.teile.length + nr.size - k);
        }
        // ponytail: passende Überschrift zählt fest 0.2, zwischen genauer und grober Seitenübereinstimmung; feiner erst, wenn Links sichtbar danebenliegen
        if (s < 0.2 && (stoffTitel(th.titel, t.ix) || th.de && stoffTitel(th.de, t.ix))) s = 0.2;
        if (s > bs || s && s === bs && t.datum < best.datum) { best = t; bs = s; }
      }
      return best ? { datum: best.datum, i: best.i } : !e.echt && ausgaben.length ? { datum: ausgaben[0], i: null } : null;  // ohne Seiten: die Ausgabe zur Datei
    });
    const zahl = {};
    for (const z of ziele) if (z) zahl[z.datum] = (zahl[z.datum] || 0) + 1;
    return { L, frueh: Object.keys(zahl).filter(t => zahl[t] >= Math.min(2, e.themen.length)).sort()[0] || null, ausgaben, ziele };
  });
  const a = r.map(x => x.L || x.frueh);
  return r.map(({ L, frueh, ausgaben, ziele }, i) => {
    let datum = L || frueh;
    const vor = a[i - 1], nach = a[i + 1];
    if (!L && datum && !(vor && nach && vor > nach)) { if (vor && datum < vor) datum = vor; if (nach && datum > nach) datum = nach; }
    return { datum, plan: !!L, ausgaben, ziele };
  });
}

const stoffAuftrag = (c, name, text) => `Du stellst für einen Studenten (${c.studium}) die Checkliste für die Vorlesungsprüfung (VO) im Fach ${c.fach} zusammen. Unten steht der vollständige Text EINER Datei aus der Vorlesung („${name}“). Marken wie [Seite 4], [Folie 4] oder [Abschnitt 4] zeigen, wo ein neuer Teil der Datei beginnt; die Zahl darin ist die Nummer des Teils.

Liste ALLES auf, was in dieser Datei als Prüfungsstoff vorkommt, in der Reihenfolge der Datei, Teil für Teil. Die Liste ist zum Abhaken, nicht zum Lernen: Namen, keine Erklärungen. Der Student lernt mit ihr Thema für Thema, etwa mit Lehrbuch oder YouTube.
- "titel": das Thema der ganzen Datei, so wie es in der Datei steht.
- "themen": die Unterthemen (Kapitel, Abschnitte, Folienüberschriften) mit den Nummern der Teile, auf denen sie stehen. Teile mit einem Beispiel, einer Übung oder einer Grafik gehören zum Unterthema, das sie vorführen.
- "punkte": unter jedem Unterthema der Stoff auf der Ebene von Fachbegriffen: Begriffe und Definitionen, Prinzipien, Modelle und Theorien, Formeln und Rechenregeln, Rechenverfahren, Unterscheidungen, Graphen mit ihrer Aussage, Aufzählungen (als ein Punkt mit ihrem Namen). Je Punkt ein kurzer Name, höchstens 8 Wörter, so wie man ihn im Lehrbuch oder auf YouTube suchen würde. Meist 2 bis 8 Punkte je Unterthema.
- Kein eigener Punkt sind: Zahlen, Beträge und Rechenschritte aus Beispielen, Anekdoten, Fragen ans Publikum, Überleitungen. Ein Beispiel gehört zum Begriff, den es vorführt; ein eigener Punkt wird es nur, wenn es selbst Stoff ist (eine Fallstudie oder ein Modell mit eigenem Namen). Derselbe Begriff steht nur einmal, auch wenn er auf mehreren Folien vorkommt.
- "titel" immer mit den Wörtern der Datei, in ihrer Sprache: Die Titel werden mit der Datei verglichen. Ist die Datei nicht auf Deutsch, kommt zu jedem Titel (Datei, Unterthema, Punkt) "de": der übliche deutsche Fachbegriff dafür, ebenso kurz.
- Formeln und Rechenregeln in "titel" als LaTeX zwischen \\( und \\), etwa: Rechenregel \\(\\log_a(x \\cdot y)=\\log_a(x)+\\log_a(y)\\) (im JSON jeden Backslash doppelt). Im Text der Datei sind Hoch- und Tiefstellungen verloren gegangen: „ax“ kann a^x heißen, „loga“ steht für log_a, „x2“ für x^2. Schreib die Formel so, wie sie auf der Folie gemeint ist. Die Belege bleiben wörtlich wie im Text, ohne LaTeX.
- Nur, was in dieser Datei steht. Nichts aus Allgemeinwissen ergänzen, nichts, was nur dazupassen würde, keine Themen anderer Einheiten. Fehlt etwas in der Datei, fehlt es auch in der Liste.
- "beleg": zu jedem Unterthema und jedem Punkt eine Stelle aus der Datei, wörtlich abgeschrieben (3 bis 15 Wörter, ohne die Marken), die zeigt, dass es dort steht. Die Belege werden automatisch mit der Datei verglichen; ein Eintrag ohne passende Stelle wird gelöscht.
- "ohne": jeder Teil ohne Prüfungsstoff (Titelseite, Gliederung, Organisatorisches, Literatur, Quellenangaben, leere Seite, reine Wiederholung eines früheren Teils) mit kurzem Grund. Jeder Teil der Datei steht entweder bei einem Unterthema oder in "ohne".
- "rolle": "stoff" für Vorlesungsinhalt; "hilfsmittel", wenn die Datei nur ein Hilfsmittel ist (Formelsammlung, Tabelle, Anleitung für den Taschenrechner); "organisatorisch" für Syllabus, Prüfungsordnung, FAQ und Ähnliches. Bei hilfsmittel und organisatorisch bleibt "themen" leer.

Antworte nur mit JSON in genau dieser Form:
{"rolle": "stoff", "titel": "…", "de": "…", "themen": [{"titel": "…", "de": "…", "teile": [3, 4], "beleg": "…", "punkte": [{"titel": "…", "de": "…", "teil": 3, "beleg": "…"}]}], "ohne": [{"teil": 1, "grund": "Titelseite"}]}
("de" nur, wenn die Datei nicht auf Deutsch ist.)

=== DATEI: ${name} ===
${text}`;
const stoffNachtrag = offen => `Diese Teile der Datei stehen noch weder bei einem Unterthema noch in "ohne": ${offen.join(', ')}. Geh sie einzeln durch, mit denselben Regeln (nur was dort steht, jeder Eintrag mit wörtlichem Beleg). Gehört etwas zu einem Unterthema, das es schon gibt, nimm genau denselben Titel, dann wird es dort angehängt.
Antworte nur mit JSON: {"themen": [...], "ohne": [...]}`;
const stoffRahmenAuftrag = (c, namen, text) => `Du hilfst einem Studenten (${c.studium}), sich auf die Vorlesungsprüfung (VO) im Fach ${c.fach} vorzubereiten. Heute ist ${c.heute}. Unten stehen Syllabus und organisatorische Unterlagen der Vorlesung und die Namen der Foliendateien.

Lies heraus, was über die VO-Prüfung feststeht. Nur, was ausdrücklich in den Unterlagen steht: nichts schätzen, nichts aus anderen Kursen ergänzen. Was nur das Proseminar (PS) betrifft, gehört nicht dazu.
- "pruefung": jede einzelne Angabe zur VO-Prüfung, mit "was" (genau eins von: ${STOFF_WAS.join(', ')}), "text" (kurz in eigenen Worten, mit allen Zahlen und Daten), "beleg" (die Stelle wörtlich abgeschrieben, 3 bis 25 Wörter) und "datei" (Dateiname). Unter "Stoff" steht jede Aussage dazu, was geprüft wird oder ausdrücklich nicht (Kapitel, Folien, Lehrbuch, Übungen, Gastvorträge), jede einzeln.
- "plan": jede Vorlesungseinheit aus dem Terminplan in zeitlicher Folge, auch künftige: "titel" (Thema wie im Plan), "datum" (JJJJ-MM-TT, wenn es im Plan steht, sonst null), "datei" (die Foliendatei aus der Liste unten, die diese Einheit enthält, nur wenn eindeutig, sonst null), "beleg" (die Zeile im Plan, wörtlich).
Die Belege werden automatisch mit den Unterlagen verglichen; eine Angabe ohne passende Stelle wird gelöscht.

Antworte nur mit JSON: {"pruefung": [...], "plan": [...]}

=== FOLIENDATEIEN ===
${namen.join('\n')}

${text}`;

const stoffAltAuftrag = (c, liste, text) => `Du hilfst einem Studenten (${c.studium}), sich auf die Vorlesungsprüfung (VO) im Fach ${c.fach} vorzubereiten. Unten stehen alte Prüfungen (Altklausuren) und die nummerierte Liste aller Themen aus den Vorlesungsfolien.

Geh jede Aufgabe der Altklausuren einzeln durch, keine auslassen, und ordne ihr die Themen aus der Liste zu, die man zum Lösen braucht (meist eins bis drei). Nur Nummern aus der Liste; passt keins, gib eine leere Liste. Nichts erfinden.
- "beleg": der Anfang der Aufgabe wörtlich abgeschrieben, 3 bis 25 Wörter
- "datei": der Dateiname der Altklausur
- "themen": die Nummern der Themen
Die Belege werden automatisch mit den Altklausuren verglichen; eine Aufgabe ohne passende Stelle wird gelöscht.

Antworte nur mit JSON: {"aufgaben": [...]}

=== THEMEN ===
${liste}

${text}`;

// c: { fach, studium, heute, t (Fortschritt: t.was), frage(messages, t) → Antworttext der KI (DeepSeek, Denkstufe max) }
export async function stoffFrage(c, messages) {
  let text = await c.frage(messages, c.t), j = kiJson(text);
  if (!j) {  // einmal nachfragen: meist ein Anführungszeichen ohne Backslash im Zitat oder eine abgerissene Verbindung
    text = await c.frage(text.trim() ? [...messages, { role: 'assistant', content: text }, { role: 'user', content: 'Das war kein gültiges JSON. Schreib die Antwort noch einmal vollständig als gültiges JSON in derselben Form: Anführungszeichen innerhalb von Texten mit \\" schützen, jeden Backslash doppelt, kein Komma vor ] oder }, nichts vor und nach dem JSON.' }] : messages, c.t);
    j = kiJson(text);
  }
  if (!j) throw new Error('Die Antwort war auch beim zweiten Versuch kein lesbares JSON.');
  return { j, text };
}
// eine Foliendatei { datei, text } → { h, rolle, titel, echt, themen: [{ titel, teile, punkte: [{ titel, teil }] }], ohne, offen, weg }
export async function stoffDatei(c, d) {
  const m = stoffMarken(d.text), ix = stoffIndex(m.text), name = stoffKurz(d.datei);
  const frage = [{ role: 'user', content: stoffAuftrag(c, name, m.text) }];
  const { j, text } = await stoffFrage(c, frage);
  // de: deutscher Name bei fremdsprachigen Folien, nur zum Anzeigen; geprüft wird der Titel in der Sprache der Datei
  const de = x => { const s = typeof x?.de === 'string' ? x.de.trim().slice(0, 300) : ''; return s && s.toLowerCase() !== String(x.titel).trim().toLowerCase() ? { de: s } : {}; };
  const e = { h: stoffHash(d.text), zeit: new Date().toISOString(), rolle: ['hilfsmittel', 'organisatorisch'].includes(j.rolle) ? j.rolle : 'stoff', titel: String(j.titel || name).trim().slice(0, 160), ...de(j), echt: m.echt, themen: [], ohne: [], weg: [] };
  const weg = x => { if (x?.titel && e.weg.length < 200) e.weg.push(String(x.titel).trim().slice(0, 120)); };
  const nimm = x => {  // prüft jeden Eintrag gegen die Datei; gleiche Überschrift wie ein vorhandenes Unterthema: Punkte kommen dorthin
    for (const th of Array.isArray(x?.themen) ? x.themen : []) {
      const punkte = (Array.isArray(th?.punkte) ? th.punkte : []).filter(p => stoffEcht(p, ix) || weg(p))
        .map(p => ({ titel: String(p.titel).trim().slice(0, 300), ...de(p), teil: stoffZahlen(p.teil)[0] || null }));  // Platz für LaTeX
      if (!stoffEcht(th, ix) && !(punkte.length && th?.titel)) { weg(th); continue; }
      const titel = String(th.titel).trim().slice(0, 300), teile = [...stoffZahlen(th.teile), ...punkte.map(p => p.teil).filter(Boolean)];
      const da = e.themen.find(y => y.titel.toLowerCase() === titel.toLowerCase());
      if (da) { da.punkte.push(...punkte.filter(p => !da.punkte.some(q => q.titel.toLowerCase() === p.titel.toLowerCase()))); da.teile = [...new Set([...da.teile, ...teile])].sort((a, b) => a - b); da.de ||= de(th).de; }
      else e.themen.push({ titel, ...de(th), teile: [...new Set(teile)].sort((a, b) => a - b), punkte });
    }
    for (const o of Array.isArray(x?.ohne) ? x.ohne : []) {
      const n = stoffZahlen(o?.teil)[0];
      if (n && m.teile[n] != null && !e.ohne.some(y => y.teil === n)) e.ohne.push({ teil: n, grund: String(o.grund || '').slice(0, 60) });
    }
  };
  const offen = () => {
    const da = new Set([...e.themen.flatMap(th => th.teile), ...e.ohne.map(o => o.teil)]);
    return Object.keys(m.teile).map(Number).filter(n => !da.has(n) && m.teile[n].replace(/\s+/g, '').length > 120);
  };
  if (e.rolle === 'stoff') {
    nimm(j);
    if (offen().length) {
      c.t.was = 'fragt nach';
      nimm((await stoffFrage(c, [...frage, { role: 'assistant', content: text }, { role: 'user', content: stoffNachtrag(offen()) }])).j);
    }
  }
  e.themen.sort((a, b) => (a.teile[0] ?? 1e9) - (b.teile[0] ?? 1e9));
  e.ohne.sort((a, b) => a.teil - b.teil);
  e.offen = e.rolle === 'stoff' ? offen() : [];
  return e;
}
// Syllabus & Co. { dateien: [{ datei, art, text }], namen: Foliendateien } → { pruefung: [{ was, text, beleg, datei }], plan: [{ titel, datum, datei }] }
export async function stoffRahmen(c, q) {
  const text = q.dateien.map(d => `=== ${String(d.art || 'syllabus').toUpperCase()}: ${stoffKurz(d.datei)} ===\n${String(d.text).slice(0, 60000)}`).join('\n\n');
  const ix = stoffIndex(text), namen = q.namen.map(String);
  const { j } = await stoffFrage(c, [{ role: 'user', content: stoffRahmenAuftrag(c, namen, text) }]);
  const ok = x => !!x && String(x.beleg || '').trim() && stoffBeleg(x.beleg, ix);
  return { zeit: new Date().toISOString(),
    pruefung: (Array.isArray(j.pruefung) ? j.pruefung : []).filter(ok).map(x => ({ was: STOFF_WAS.includes(x.was) ? x.was : 'Sonstiges',
      text: String(x.text || x.beleg).trim().slice(0, 400), beleg: String(x.beleg).trim().slice(0, 300), datei: stoffKurz(x.datei).slice(0, 120) }))
      .sort((a, b) => STOFF_WAS.indexOf(a.was) - STOFF_WAS.indexOf(b.was)),
    plan: (Array.isArray(j.plan) ? j.plan : []).filter(x => ok(x) && x.titel && stoffTitel(x.titel, ix)).map(x => ({ titel: String(x.titel).trim().slice(0, 160),
      datum: /^\d{4}-\d\d-\d\d$/.test(x.datum) ? x.datum : null, datei: namen.find(n => x.datei && stoffName(n) === stoffName(x.datei)) || null })),
  };
}
/* ---------- Proseminar, Übung, Seminar: was man dort abgibt, schreibt und vorträgt, und wie die Note entsteht ---------- */
const STOFF_ABLAUF = /syllabus|organisa|ablauf|zeitplan|termin|kriteri|beurteilung|bewertung|benotung|aufgabenliste|(?<!\p{L})leitfaden|general info|outline|guideline|requirement|assessment|prüfung|klausur|faq/iu;
// Die Unterlagen der Übung, die so etwas nennen. nurUebung: Das Fach hat keine Vorlesung, dann zählt jede Datei dazu, auch ohne „PS“ im Ordner
export const stoffUebungQuellen = (dateien, nurUebung) => dateien.filter(d => d.text?.trim() && !d.text.startsWith('(Text nicht lesbar') && d.art !== 'altklausur' && (d.art === 'syllabus' || STOFF_ABLAUF.test(d.datei.normalize('NFC')))
  && (nurUebung || d.art === 'ps' || /(^|\/)(?:PS|UE|UV|SE|KS|AG)\b/.test(d.datei)) && !/(^|\/)VO\b/.test(d.datei))
  .sort((a, b) => /syllabus/i.test(b.datei) - /syllabus/i.test(a.datei) || /aufgabenliste/i.test(a.datei) - /aufgabenliste/i.test(b.datei)).filter((d, i, l) => l.findIndex(x => x.text === d.text) === i).slice(0, 8);
export const stoffUebungHash = q => stoffHash('1|' + q.map(d => d.datei + d.text).join('|'));
// PDFs ziehen Ziffern auseinander: „1 1 .01 . 2 7“ ist der 11.01.27
const ziffernZu = s => String(s).replace(/(?<=\d)[^\S\n](?=\d)/g, '').replace(/(?<=\d)[^\S\n]*\.[^\S\n]*(?=\d)/g, '.');
const STOFF_MONATE = ['jän|jan', 'feb', 'mär|mar', 'apr', 'mai|may', 'jun', 'jul', 'aug', 'sep', 'okt|oct', 'nov', 'dez|dec'];
// Jeder Tag, der im Text steht, als „MM-TT“. Damit fällt weg, was die KI nur ausgerechnet hat
export function stoffTage(text) {
  const aus = new Set(), dazu = (m, t) => m > 0 && m < 13 && t > 0 && t < 32 && aus.add(`${String(m).padStart(2, '0')}-${String(t).padStart(2, '0')}`);
  for (const s of [String(text), ziffernZu(text)].map(s => s.replace(/¨\s?([aouAOU])/g, (_, v) => (v + '̈').normalize('NFC')).normalize('NFC'))) {
    for (const [, t, m] of s.matchAll(/(\d{1,2})\.\s?(\d{1,2})(?!\d)/g)) dazu(+m, +t);
    for (const [, m, t] of s.matchAll(/\d{4}-(\d\d)-(\d\d)/g)) dazu(+m, +t);
    for (const [, a, b] of s.matchAll(/(?<![\d/])(\d{1,2})\/(\d{1,2})(?!\d)/g)) { dazu(+a, +b); dazu(+b, +a); }
    // „13., 20. und 27. Jänner“, „1./2.2.“: Der Monat steht nur beim letzten Tag. Höchstens zwölf: Lange Zahlenlisten hielten sonst den Server auf
    for (const [, tage, m] of s.matchAll(/((?:(?<![\d.:])\d{1,2}\.?\s*(?:,|\/|–|-|&|und|oder|bis|and|or|to)\s*){1,12})\d{1,2}\.\s?(\d{1,2})(?!\d)/g)) for (const [t] of tage.matchAll(/\d+/g)) dazu(+m, +t);
    STOFF_MONATE.forEach((n, i) => {
      for (const [, tage] of s.matchAll(new RegExp(`((?:(?<![\\d.:])\\d{1,2}(?:\\.|st|nd|rd|th)?\\s*(?:,|\\/|–|-|&|und|oder|bis|and|or|to)\\s*){1,12})\\d{1,2}(?:\\.|st|nd|rd|th)?(?: of)?\\s*(?:${n})`, 'gi'))) for (const [t] of tage.matchAll(/\d+/g)) dazu(i + 1, +t);
      for (const [, tage] of s.matchAll(new RegExp(`(?<!\\p{L})(?:${n})\\p{L}*\\.?\\s*\\d{1,2}(?:st|nd|rd|th)?((?:\\s*(?:,|\\/|–|-|&|und|and|or|to)\\s*\\d{1,2}(?![\\d:])(?:st|nd|rd|th)?)+)`, 'giu'))) for (const [t] of tage.matchAll(/\d+/g)) dazu(i + 1, +t);
      for (const [, t] of s.matchAll(new RegExp(`(\\d{1,2})(?:\\.|st|nd|rd|th)?(?: of)?\\s*(?:${n})`, 'gi'))) dazu(i + 1, +t);
      for (const [, t] of s.matchAll(new RegExp(`(?<!\\p{L})(?:${n})\\p{L}*\\.?\\s*(\\d{1,2})(?!\\d)`, 'giu'))) dazu(i + 1, +t);
    });
  }
  return aus;
}
const stoffUebungAuftrag = (c, text) => `Du hilfst einem Studenten (${c.studium}) im Fach ${c.fach}. Heute ist ${c.heute}. Unten stehen die Unterlagen, die sein Proseminar, seine Übung oder sein Seminar regeln.

Lies heraus, wann er etwas abgeben, schreiben oder vortragen muss und wie die Note entsteht. Nur, was ausdrücklich dasteht: nichts schätzen, keine Tage ausrechnen. Was nur die Prüfung zur Vorlesung (VO) betrifft, gehört nicht dazu, ebenso wenig Onlinetests und Einheiten ohne eigene Leistung.
- "termine": jede Abgabe, jeder Test, jede Klausur und jede Präsentation mit einem genannten Tag: "art" (genau eins von: Abgabe, Test, Klausur, Präsentation), "titel" (wie in den Unterlagen, höchstens 60 Zeichen, etwa „Abgabe 7: Forschungsprojekt“ oder „PS-Klausur“), "datum" (JJJJ-MM-TT), "zeit" (HH:MM oder null) und "beleg" (die Stelle wörtlich abgeschrieben, 3 bis 25 Wörter). Laufen Präsentationen über mehrere Einheiten, ist jeder Tag ein eigener Eintrag. In Texten aus PDFs stehen Ziffern oft auseinander: „1 1 .01 . 2 7“ ist der 11.01.2027. Ohne genannten Tag kein Eintrag.
- "bewertung": woraus die Note entsteht, jede Angabe einzeln: jede Teilleistung mit Anzahl und Punkten oder Prozent, die Gesamtpunkte, der Notenschlüssel mit allen Grenzen, Bedingungen wie Anwesenheit. "text" (kurz in eigenen Worten, mit allen Zahlen) und "beleg" (wörtlich, 3 bis 25 Wörter).
Belege und Tage werden automatisch mit den Unterlagen verglichen; eine Angabe ohne passende Stelle wird gelöscht.

Antworte nur mit JSON: {"termine": [...], "bewertung": [...]}

${text}`;
// q { dateien: [{ datei, text }] } → { zeit, termine: [{ titel, datum, zeit }], bewertung: [Satz] }
export async function stoffUebung(c, q) {
  const text = q.dateien.map(d => `=== ${stoffKurz(d.datei)} ===\n${String(d.text).slice(0, 25000)}`).join('\n\n'), ix = stoffIndex(`${text}\n${ziffernZu(text)}`), tage = stoffTage(text);
  const { j } = await stoffFrage(c, [{ role: 'user', content: stoffUebungAuftrag(c, text) }]), belegt = x => !!x && String(x.beleg || '').trim() && stoffBeleg(x.beleg, ix), tag = new Map();
  for (const x of (Array.isArray(j.termine) ? j.termine : []).filter(x => /^\d{4}-\d\d-\d\d$/.test(x?.datum) && x.titel && Math.abs(Date.parse(x.datum) - Date.parse(c.heute)) < 270 * 864e5 && tage.has(x.datum.slice(5)) && (belegt(x) || stoffTitel(x.titel, ix)))
    .sort((a, b) => a.datum.localeCompare(b.datum))) {
    const da = tag.get(x.datum), t = String(x.titel).trim().slice(0, 80), titel = /^(Abgabe|Präsentation)$/.test(x.art) && !t.toLowerCase().includes(x.art.toLowerCase()) ? `${x.art}: ${t}` : t, zeit = /^([01]\d|2[0-3]):[0-5]\d$/.test(x.zeit) ? x.zeit : null;
    if (!da) tag.set(x.datum, { titel, datum: x.datum, zeit });
    else if (!da.titel.includes(titel)) Object.assign(da, { titel: `${da.titel} und ${titel}`.slice(0, 160), zeit: da.zeit || zeit });
  }
  return { zeit: new Date().toISOString(), termine: [...tag.values()], bewertung: (Array.isArray(j.bewertung) ? j.bewertung : []).filter(belegt).map(x => String(x.text || x.beleg).trim().slice(0, 300)).slice(0, 40) };
}
// Altklausuren gegen die Liste: q { dateien: [{ datei, text }], themen: stoffThemen(x) } → { zeit, aufgaben: [{ beleg, datei, themen: [key] }] }
export async function stoffAltklausur(c, q) {
  const text = q.dateien.map(d => `=== ALTKLAUSUR: ${stoffKurz(d.datei)} ===\n${String(d.text).slice(0, 60000)}`).join('\n\n'), ix = stoffIndex(text);
  const { j } = await stoffFrage(c, [{ role: 'user', content: stoffAltAuftrag(c, q.themen.map((t, i) => `${i + 1}. ${t.titel}`).join('\n'), text) }]);
  return { zeit: new Date().toISOString(),
    aufgaben: (Array.isArray(j.aufgaben) ? j.aufgaben : []).filter(x => String(x?.beleg || '').trim() && stoffBeleg(x.beleg, ix))
      .map(x => ({ beleg: String(x.beleg).trim().slice(0, 300), datei: stoffKurz(x.datei).slice(0, 120), themen: [...new Set(stoffZahlen(x.themen))].map(n => q.themen[n - 1]?.key).filter(Boolean) })) };
}
