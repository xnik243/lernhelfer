// Alte Klausuren: Die KI zerlegt jede Klausur einmal in ihre Aufgaben, ordnet sie den Themen aus den Folien zu und löst sie Schritt für Schritt.
// Gegen Erfundenes: Jede Aufgabe muss wörtlich in der Datei stehen, jede Zahl darin auch. Gegen falsche Lösungen: Ergebnisse rechnet ein zweiter
// Durchgang unabhängig nach. Was sich widerspricht, heißt „unsicher“ und wird nie als richtig oder falsch gewertet.
// c: { fach, studium, heute, t (Fortschritt: t.was), frage(messages, t, tief) → Antworttext }. Was die App daraus rechnet, steht in beta/klausur.mjs
import { stoffBeleg, stoffFrage, stoffHash, stoffIndex, stoffKurz, stoffMarken, stoffName, stoffZahlen, tWorte } from '../stoff.mjs';
import { laeuft, zahlGleich, zahlPasst } from '../beta/klausur.mjs';

const text = (s, n) => typeof s === 'string' ? s.trim().slice(0, n) : '', liste = x => Array.isArray(x) ? x : [];
const nummer = x => { const n = typeof x === 'number' ? x : parseFloat(String(x ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const gleich = s => tWorte(s).join(' ') + '|' + (String(s).match(/\d+/g) || []).join(' ');
// Zahlen im Wortlaut, die nicht in der Datei stehen. PDFs trennen „1 000“ und „1.000“ verschieden, darum zählen bei langen nur die Ziffern
export function fremdeZahlen(s, quelle) {
  const da = new Set(String(quelle).match(/\d+/g) || []), ziffern = String(quelle).replace(/(?<=\d)[\s.,'’]+(?=\d)/g, '');
  return (String(s).replace(/\\[a-zA-Z]+|\^\{?-?1\}?/g, ' ').match(/\d+(?:[.,'’]\d+)*/g) || []).filter(z => { const l = z.split(/\D+/), nur = l.join(''); return !l.every(x => da.has(x)) && !(nur.length > 2 && ziffern.includes(nur)); });
}
const LESEN_MAX = 60000;
const KOPF = /^[^\S\n]*(?:Aufgabe|Frage|Beispiel|Bsp|Question|Exercise|Problem|Task)\.?[^\S\n]*(?:Nr\.?[^\S\n]*)?(\d{1,2})\b/gimu;

const leseAuftrag = (c, name, roh) => `Du zerlegst alte Prüfungen im Fach ${c.fach} in ihre Aufgaben, damit ein Student (${c.studium}) damit üben kann. Unten steht der vollständige Text der Datei „${name}“, ausgelesen aus einer PDF oder einem Foto: Hoch- und Tiefstellungen fehlen darin, Zeilen und Spalten stehen manchmal durcheinander.

Geh die Datei von vorn bis hinten durch und lass keine Aufgabe aus. Löse nichts und erfinde nichts dazu.
"pruefungen": Meist steht in der Datei eine einzige Prüfung, dann hat die Liste einen Eintrag. Nur wenn es eine Sammlung ist, also mehrere Termine nacheinander, bekommt jeder Termin seinen eigenen. Je Prüfung:
- "name": wie die Prüfung in einer Liste heißt, höchstens 24 Zeichen. Am besten Monat und Jahr („Februar 2026“), sonst das Semester („WS 2024/25“), sonst ein kurzer Titel aus der Datei.
- "wann": "JJJJ-MM", wenn Datum oder Semester in der Datei oder im Dateinamen steht (Wintersemester 2025/26 = "2026-02", Sommersemester 2025 = "2025-07"), sonst null.
- "minuten": die Bearbeitungszeit, "punkte": alle Punkte zusammen, "ab": die Punkte, ab denen man bestanden hat. Jeweils nur, wenn es dasteht, sonst null.
- "laeuft": fast immer null. Nur wenn das keine vergangene Prüfung ist, sondern eine Abgabe oder ein Test, dessen Frist laut Text erst nach dem ${c.heute} endet: das Datum der Frist, "JJJJ-MM-TT".
- "aufgaben": jede Aufgabe und jede Teilaufgabe einzeln, in der Reihenfolge der Datei:
  - "nr": ihre Nummer wie in der Datei, etwa "3b".
  - "vorspann": Gilt ein Text, eine Tabelle oder eine Angabe für mehrere Teilaufgaben, steht er hier bei der ersten davon, und alle bekommen dieselbe "gruppe", etwa "3". Sonst lass beides weg.
  - "text": der Wortlaut der Aufgabe ohne Nummer, Punkte und Antwortmöglichkeiten. Nichts kürzen, nichts umformulieren, in der Sprache der Datei. Formeln als LaTeX zwischen \\( und \\), so wie sie gemeint sind, Tabellen als Markdown-Tabelle. Jede Zahl genau wie in der Datei.
  - "punkte": eine Zahl oder null. "abzug": Punkte, die eine falsche Antwort kostet, als positive Zahl, sonst null.
  - "art": "auswahl" (Antworten zum Ankreuzen, auch richtig oder falsch), "rechnung" (am Ende steht ein Ergebnis) oder "offen" (erklären, begründen, zeichnen).
  - "optionen": nur bei auswahl: alle Antwortmöglichkeiten im Wortlaut und in ihrer Reihenfolge, ohne a), b), c).
  - "loesung": nur, wenn die Lösung in der Datei steht (Musterlösung, Kreuz, Lösungsteil am Ende): bei auswahl eine Liste mit dem Wortlaut der richtigen Antworten, sonst ihr Wortlaut. Steht keine da, lass es weg.
  - "abbildung": true, wenn man die Aufgabe ohne eine Abbildung aus dem Original nicht lösen kann.
  - "beleg": der Anfang der Aufgabe, wörtlich abgeschrieben wie im Text unten, 4 bis 15 Wörter, ohne LaTeX.
Der Wortlaut wird automatisch mit der Datei verglichen. Eine Aufgabe, die dort nicht steht, wird gelöscht. Im JSON jeden Backslash doppelt.

Antworte nur mit JSON in genau dieser Form:
{"pruefungen": [{"name": "…", "wann": "2026-02", "minuten": 90, "punkte": 60, "ab": 30, "laeuft": null, "aufgaben": [{"nr": "1a", "gruppe": "1", "vorspann": "…", "text": "…", "punkte": 4, "abzug": null, "art": "rechnung", "beleg": "…"}]}]}

=== KLAUSUR: ${name} ===
${roh}`;
const leseNachtrag = fehlt => `Diese Nummern stehen in der Datei, aber nicht in deiner Liste: ${fehlt.join(', ')}. Geh sie einzeln durch, mit denselben Regeln. Steht unter einer Nummer keine Aufgabe, lass sie weg.
Antworte nur mit JSON: {"aufgaben": [...]}`;

// Eine Datei { datei, text } → je Klausur darin { h, zeit, name, wann, minuten, punkte, ab, laeuft, fehlt: [Nummern ohne Aufgabe], gelesen: Punkte, wenn es weniger sind, gekuerzt, aufgaben: [{ id, nr, vorspann, text, punkte, abzug, art, optionen, loesung, abbildung, pruefen }] }
export async function klausurLesen(c, d) {
  const roh = String(d.text).slice(0, LESEN_MAX), auftrag = [{ role: 'user', content: leseAuftrag(c, stoffKurz(d.datei), roh) }], { j, text: antwort } = await stoffFrage(c, auftrag), l = liste(j.pruefungen).filter(p => liste(p?.aufgaben).length);
  const nach = async offen => { c.t.was = 'fragt nach'; return (await stoffFrage(c, [...auftrag, { role: 'assistant', content: antwort }, { role: 'user', content: leseNachtrag(offen) }])).j.aufgaben; }, aus = [];
  const mehrere = l.length > 1; if (mehrere && d.text.length > LESEN_MAX) l.pop();  // die letzte reißt mittendrin ab
  for (const [i, p] of (mehrere ? l : [l[0] || j]).entries()) aus.push(await eineLesen(c, d, roh, p, i, mehrere ? null : nach));  // in einer Sammlung kommt jede Nummer mehrmals vor, da lässt sich nicht nachfragen, welche fehlt
  if (!aus.some(Boolean)) throw new Error('Darin steht keine Aufgabe, die sich lesen lässt.');
  return aus.filter(Boolean);
}
async function eineLesen(c, d, roh, j, stelle, nach) {
  const ix = stoffIndex(roh), aufgaben = [], vorspann = new Map(), zahl = new Map();
  const nimm = l => { for (const x of liste(l)) {
    const wort = text(x?.text, 6000), ganz = tWorte(wort).filter(w => w.length > 3), nr = text(String(x?.nr ?? ''), 12), gruppe = text(String(x?.gruppe ?? ''), 12);
    if (gruppe && text(x.vorspann, 6000)) vorspann.set(gruppe, text(x.vorspann, 6000));
    if (!wort || !(stoffBeleg(x.beleg, ix) || stoffBeleg(wort, ix)) || ganz.length && ganz.filter(w => ix.w.has(w)).length < ganz.length * 0.75) continue;
    const optionen = liste(x.optionen).map(o => text(String(o), 800)).filter(Boolean).slice(0, 12), art = optionen.length > 1 ? 'auswahl' : x.art === 'offen' ? 'offen' : 'rechnung', n = zahl.get(nr) || 0;
    if (aufgaben.some(a => a.nr === nr && gleich(a.text) === gleich(wort))) continue;
    zahl.set(nr, n + 1);
    const da = [].concat(x.loesung ?? []).map(o => text(String(o), 4000)).filter(Boolean), richtig = optionen.flatMap((o, i) => da.some(l => gleich(l) === gleich(o)) ? [i] : []);
    aufgaben.push({ id: stoffHash([d.datei, stelle, nr, n, gleich(wort)].join('|')), nr, ...gruppe && { gruppe }, text: wort, punkte: nummer(x.punkte) > 0 ? nummer(x.punkte) : null, ...nummer(x.abzug) && { abzug: Math.abs(nummer(x.abzug)) }, art, ...art === 'auswahl' && { optionen },
      ...art === 'auswahl' ? richtig.length > 0 && { richtig } : da.length > 0 && { loesung: da.join('\n') }, ...x.abbildung === true && { abbildung: true },
      ...fremdeZahlen([wort, ...optionen].join(' '), roh).length > 0 && { pruefen: true } });
  } };
  nimm(j.aufgaben);
  const koepfe = nach ? [...new Set([...roh.matchAll(KOPF)].map(m => m[1]))] : [], offen = () => koepfe.filter(n => !aufgaben.some(a => a.nr.match(/\d+/)?.[0] === n) && !aufgaben.some(a => a.gruppe?.match(/\d+/)?.[0] === n));
  if (offen().length) nimm(await nach(offen()));
  if (!aufgaben.length) return null;
  for (const a of aufgaben) if (vorspann.has(a.gruppe)) { a.vorspann = vorspann.get(a.gruppe); if (fremdeZahlen(a.vorspann, roh).length) a.pruefen = true; }
  // Fehlen Punkte, teilen sich diese Aufgaben den Rest; steht nirgends etwas, zählt jede gleich
  const mit = aufgaben.filter(a => a.punkte), summe = mit.reduce((s, a) => s + a.punkte, 0), ohne = aufgaben.length - mit.length, echt = n => nummer(n) > 0 && !fremdeZahlen(String(nummer(n)), roh).length ? nummer(n) : null, laut = echt(j.punkte);
  const weg = offen().length / new Set(aufgaben.map(a => (a.gruppe || a.nr).match(/\d+/)?.[0] || a.nr)).size, alle = ohne + weg * aufgaben.length;  // weg: auf eine gelesene Nummer kommen so viele, die sich nicht lesen ließen
  const je = !mit.length ? laut ? laut / alle : 1 : laut > summe ? (laut - summe) / alle : summe / mit.length;
  for (const a of aufgaben) if (!a.punkte) Object.assign(a, { punkte: Math.round(je * 100) / 100 || 1, geschaetzt: true });
  // Fehlen Aufgaben, zählen ihre Punkte trotzdem mit: Sonst hieße es „bestanden“, nur weil die Hälfte unlesbar war
  const gelesen = Math.round(aufgaben.reduce((s, a) => s + a.punkte, 0) * 100) / 100, lang = nach ? Math.max(1, d.text.length / LESEN_MAX) : 1, punkte = Math.max(gelesen, laut || Math.round(gelesen * (1 + weg) * lang * 100) / 100), ab = echt(j.ab), name = stoffKurz(d.datei);
  return { h: stoffHash(d.text), zeit: new Date().toISOString(), name: text(j.name, 32) || name.replace(/\.\w+$/, '').slice(0, 32), wann: /^20\d\d-(0[1-9]|1[0-2])$/.test(j.wann) ? j.wann : null,
    minuten: nummer(j.minuten) > 0 ? nummer(j.minuten) : null, punkte, ab: ab < punkte ? ab : null, ...gelesen < punkte * 0.98 && { gelesen }, ...d.text.length > LESEN_MAX && { gekuerzt: true }, ...offen().length && { fehlt: offen() },
    .../^20\d\d-\d\d-\d\d$/.test(j.laeuft) && laeuft(j, c.heute) && { laeuft: j.laeuft }, aufgaben };
}

const ordneAuftrag = (c, themen, aufgaben) => `Du hilfst einem Studenten (${c.studium}), in alten Prüfungen im Fach ${c.fach} das Muster zu erkennen. Unten stehen ${themen.length ? 'die Themen des Fachs und ' : ''}Aufgaben aus alten Prüfungen.

Sag zu jeder Aufgabe, welches Thema man können muss, um sie zu lösen: eins, nur wenn es wirklich nicht anders geht zwei. Aufgaben nach demselben Muster bekommen immer dasselbe Thema, auch wenn Zahlen oder Einkleidung anders sind.
${themen.length ? '- Nimm die Nummern aus der Liste "THEMEN". Passen dort mehrere, nimm das genaueste, bei Gleichstand das weiter oben, und für alle ähnlichen Aufgaben dasselbe. Passt wirklich keins, erfinde eines mit eigener Nummer ab ' + (themen.length + 1) + '.' : '- Bilde selbst Themen, wie sie als Überschrift im Lehrbuch stehen, und nummeriere sie ab 1. Fass zusammen, was man mit demselben Verfahren löst: Bei 20 Aufgaben sind es meist 5 bis 10 Themen, nicht 20.'}
- "themen": jedes verwendete Thema mit seiner Nummer "t" und "kurz": ein Name aus ein bis drei Wörtern auf Deutsch, höchstens 28 Zeichen, an dem man es sofort erkennt („Rentenrechnung“, „Elastizität“). Verschiedene Themen heißen verschieden.
- "aufgaben": jede Aufgabe mit ihrer Nummer "n" und den Nummern ihrer Themen, das wichtigste zuerst. Keine auslassen.

Antworte nur mit JSON: {"themen": [{"t": 4, "kurz": "…"}], "aufgaben": [{"n": 1, "themen": [4]}]}
${themen.length ? `\n=== THEMEN ===\n${themen.map((t, i) => `${i + 1}. ${t.titel}${t.name && t.name !== t.titel ? ` („${t.name}“)` : ''}`).join('\n')}\n` : ''}
=== AUFGABEN ===
${aufgaben.map((a, i) => `${i + 1}. [${a.wo}] ${[a.vorspann?.slice(0, 200), a.text.slice(0, 500), a.optionen?.join(' / ').slice(0, 240)].filter(Boolean).join(' ').replace(/\s+/g, ' ')}`).join('\n')}`;
// Mehrere Aufgaben auf einmal, damit gleiche Muster gleich heißen. themen: [{ key, titel, name }], was es schon gibt → { themen: [{ key, name }], zu: Map(id → [key]) }
export async function klausurZuordnen(c, aufgaben, themen) {
  const auftrag = [{ role: 'user', content: ordneAuftrag(c, themen, aufgaben) }], zu = new Map(), name = new Map(), aus = new Map(), offen = () => aufgaben.flatMap((a, i) => zu.has(a.id) ? [] : [i + 1]);
  const key = n => themen[n - 1]?.key || (name.has(n) ? `frei|${name.get(n)}` : null);
  const nimm = j => {
    for (const t of liste(j.themen)) { const n = stoffZahlen(t?.t)[0]; if (n && text(t.kurz, 40) && !name.has(n)) name.set(n, text(t.kurz, 40)); }
    for (const x of liste(j.aufgaben)) {
      const a = aufgaben[stoffZahlen(x?.n)[0] - 1], l = [...new Set(stoffZahlen(x?.themen).slice(0, 2).filter(key))];
      if (!a || !l.length) continue;
      zu.set(a.id, [...new Set(l.map(key))]);
      for (const n of l) if (!aus.has(key(n))) aus.set(key(n), { key: key(n), name: themen[n - 1]?.name || name.get(n) || String(themen[n - 1].titel).slice(0, 40) });
    }
  };
  const { j, text: antwort } = await stoffFrage(c, auftrag); nimm(j);
  if (offen().length) nimm((await stoffFrage(c, [...auftrag, { role: 'assistant', content: antwort }, { role: 'user', content: `Diese Aufgaben fehlen noch: ${offen().join(', ')}. Ordne auch sie zu. Antworte nur mit JSON in derselben Form.` }])).j);
  return { themen: [...aus.values()], zu };
}
// Trägt die Zuordnung ein. Entsteht dabei ein Thema, etwa weil die Folien dazugekommen sind, steht bei ihm unter „frueher“, aus welchen es entstand: So zieht in der App mit, was man davon schon kann (umziehen)
export function klausurEinordnen(K, z) {
  const alle = Object.values(K.klausuren).flatMap(x => x.aufgaben), alt = new Map((K.themen || []).map(t => [t.key, t])), stimmen = new Map(), nach = new Map();
  for (const a of alle) {
    const neu = z.zu.get(a.id); if (!neu) continue;
    (a.themen || []).forEach((t, i) => { if (!neu[i] || neu[i] === t) return; const m = stimmen.get(t) || stimmen.set(t, new Map()).get(t); m.set(neu[i], (m.get(neu[i]) || 0) + 1); });
    a.themen = neu;
  }
  const benutzt = new Set(alle.flatMap(a => a.themen)), da = new Map([...alt, ...z.themen.filter(t => !alt.has(t.key)).map(t => [t.key, { ...t }])]);
  for (const [t, m] of stimmen) {
    const haupt = [...m].sort((x, y) => y[1] - x[1])[0][0], weg = !benutzt.has(t); if (weg) nach.set(t, haupt);
    for (const key of m.keys()) {
      const n = da.get(key), neu = !alt.has(key);
      if (neu || weg && key === haupt) n.frueher = [...neu ? n.frueher || [] : [{ ...n }], alt.get(t) || { key: t }];  // geht eins in einem vorhandenen auf, war dieses auch schon eines
    }
  }
  K.themen = [...da.values()].filter(t => benutzt.has(t.key));
  for (const y of K.wie || []) y.themen = z.zu.get(y.wie) || y.themen.map(t => nach.get(t) || t);
}

const aufgabenText = l => l.map((a, i) => `--- AUFGABE ${i + 1} (${a.art}, ${a.punkte} Punkte) ---\n${[a.vorspann, a.text, a.optionen?.map((o, n) => `${n + 1}. ${o}`).join('\n'),
  a.loesung ? `Lösung aus der Prüfung: ${a.loesung}` : a.richtig && !a.sicher ? `Laut Prüfung richtig: ${a.richtig.map(n => n + 1).join(', ')}` : ''].filter(Boolean).join('\n')}`).join('\n\n');
const SCHRITTE = `- "schritte": der Weg, in 2 bis 6 Schritte zerlegt, jeder ein Gedanke. Bei Aufgaben zum Erklären ist jeder Schritt ein Punkt, der in die Antwort gehört. Bei Aufgaben zum Ankreuzen genügen 1 bis 3 Schritte, die zur richtigen Antwort führen.
  - "tun": was man jetzt macht, ein kurzer Satz mit höchstens 12 Wörtern, ohne das Ergebnis zu verraten („Die Sparrate in die Formel für den Endwert einsetzen.“).
  - "weg": was dann auf dem Blatt steht: die Rechnung mit Zwischenergebnissen oder der fertige Satz. Formeln in LaTeX zwischen \\( und \\).
  - "warum": ein Satz: woran man in der Aufgabe merkt, dass jetzt genau das kommt.
  - "falsch": genau zwei andere Sätze in der Art von "tun", ähnlich lang, die jemand an dieser Stelle wirklich für richtig halten könnte und die hier falsch sind. Nicht albern, nicht bloß anders formuliert, nicht bloß die Reihenfolge vertauscht.`;
const loeseAuftrag = (c, l, folien) => `Du hilfst einem Studenten (${c.studium}), Aufgaben aus alten Prüfungen im Fach ${c.fach} zu verstehen. Er ist müde, hat wenig Zeit und war oft nicht in der Vorlesung. Löse jede Aufgabe unten richtig und so, dass er den Weg Schritt für Schritt nachgehen kann. Schreib auf Deutsch, einfach und genau, ohne Lob und ohne Füllsätze.
${SCHRITTE}
- "ergebnis": bei rechnung das Endergebnis mit Einheit, bei offen die ganze Antwort in höchstens vier Sätzen. Bei auswahl weglassen.
- "zahl": bei rechnung das Endergebnis als bloße Zahl mit Punkt, etwa 1234.56, wenn es genau eines gibt, sonst null. Prozent als Zahl vor dem Prozentzeichen.
- "richtig": bei auswahl die Nummern der richtigen Antworten.
- "falle": ein Satz: der Fehler, den hier die meisten machen.
- "geht": false, wenn die Angabe unvollständig ist oder eine Abbildung fehlt, ohne die man nicht rechnen kann. Dann nichts raten.
Steht bei einer Aufgabe eine Lösung aus der Prüfung, gilt sie, und dein Weg führt genau dorthin.${folien ? ' Nimm Bezeichnungen, Formeln und Rundung so, wie sie in den Folien unten stehen.' : ''}

Antworte nur mit JSON, im JSON jeden Backslash doppelt: {"aufgaben": [{"n": 1, "geht": true, "schritte": [{"tun": "…", "weg": "…", "warum": "…", "falsch": ["…", "…"]}], "ergebnis": "…", "zahl": 1234.56, "richtig": [2], "falle": "…"}]}

${aufgabenText(l)}${folien ? `\n\n=== AUS DEN FOLIEN ===\n${folien}` : ''}`;
const nachAuftrag = (c, l) => `Löse diese Prüfungsaufgaben aus dem Fach ${c.fach}. Rechne jede sorgfältig von vorn und prüf dein Ergebnis mit einem zweiten Weg, bevor du antwortest. Gefragt ist nur das Ergebnis.
- "richtig": bei Aufgaben zum Ankreuzen die Nummern der richtigen Antworten.
- "zahl": bei Rechnungen das Endergebnis als bloße Zahl mit Punkt, Prozent als Zahl vor dem Prozentzeichen, sonst null.

Antworte nur mit JSON: {"aufgaben": [{"n": 1, "richtig": [2], "zahl": null}]}

${aufgabenText(l.map(({ loesung, richtig, ...a }) => a))}`;
const schritteLesen = l => liste(l).map(s => ({ tun: text(s?.tun, 240), weg: text(s?.weg, 2500), warum: text(s?.warum, 400), falsch: [...new Set(liste(s?.falsch).map(f => text(f, 240)).filter(f => f && gleich(f) !== gleich(s.tun || '')))].slice(0, 2) })).filter(s => s.tun && s.weg).slice(0, 8);
// Nennt die Lösung aus der Prüfung ein anderes Ergebnis als der Weg der KI, stimmt eines von beiden nicht
const amtlich = (loesung, z) => {
  const roh = loesung.replace(/\{,\}/g, ',').replace(/\\d?frac\{([\d.,]+)\}\{([\d.,]+)\}/g, '$1/$2'), rein = roh.replace(/(\d)(?:\\[,;:! ]|[\s'’~])+(?=\d{3}(?!\d))/g, '$1').replace(/([-−–])\s+(?=\d)/g, '$1');  // „12 500“, „12\,500“ und „- 5“ sind auch Zahlen
  const l = [roh, rein].flatMap(t => t.match(/[-−–]?\d[\d.,]*(?:\s*\/\s*\d[\d.,]*)?/g) || []);
  return z == null || !l.length ? 'einmal' : l.some(x => zahlPasst(x, z)) ? 'klausur' : 'unsicher';
};
// Ein Block Aufgaben (höchstens sechs) → dieselben mit schritte, ergebnis, zahl, richtig, falle und sicher: 'klausur' (Lösung stand dabei), 'zweimal' (zwei Durchgänge, ein Ergebnis), 'einmal' (nichts zum Vergleichen), 'unsicher'. Ließ die KI eine aus, kommt sie ohne sicher zurück
export async function klausurLoesen(c, l, folien = '') {
  const messbar = l.filter(a => a.art !== 'offen' && !a.loesung && !a.richtig), [eins, zwei] = await Promise.all([stoffFrage(c, [{ role: 'user', content: loeseAuftrag(c, l, folien) }]),
    messbar.length ? stoffFrage(c, [{ role: 'user', content: nachAuftrag(c, messbar) }]) : null]);  // scheitert eines, bleibt der ganze Block offen und kommt beim nächsten Mal wieder dran
  const optionen = (a, r) => [...new Set(stoffZahlen(r))].map(n => n - 1).filter(n => a.optionen?.[n]).sort((x, y) => x - y);
  return l.map((a, i) => {
    const x = liste(eins.j.aufgaben).find(y => stoffZahlen(y?.n)[0] === i + 1), y = liste(zwei?.j.aufgaben).find(z => stoffZahlen(z?.n)[0] === messbar.indexOf(a) + 1), schritte = schritteLesen(x?.schritte);
    if (x?.geht === false) return { ...a, sicher: 'unsicher', geht: false };
    if (!x || !schritte.length || messbar.includes(a) && !y) return a;
    const aus = { ...a, schritte, ...text(x.falle, 400) && { falle: text(x.falle, 400) }, ...a.art !== 'auswahl' && { ergebnis: a.art === 'offen' && a.loesung || text(x.ergebnis, 3000) } };
    if (a.art === 'auswahl') {
      const r = optionen(a, x.richtig), dort = a.richtig;
      if (dort) return { ...aus, sicher: r.join() === dort.join() ? 'klausur' : 'unsicher' };  // führt der Weg woandershin als die Lösung der Klausur, stimmt eines von beiden nicht
      return { ...aus, richtig: r, sicher: r.length && r.join() === optionen(a, y?.richtig).join() ? 'zweimal' : 'unsicher' };
    }
    const z = nummer(x.zahl), z2 = nummer(y?.zahl);
    return { ...aus, ...a.art === 'rechnung' && z != null && { zahl: z }, sicher: a.loesung ? a.art === 'offen' ? 'klausur' : amtlich(a.loesung, z) : a.art === 'offen' || z == null ? 'einmal' : z2 != null && zahlGleich(z, z2, 0.01) ? 'zweimal' : 'unsicher' };
  });
}
// Die Folienseiten zu den Themen dieser Aufgaben, höchstens n Zeichen. dateien: [{ datei, text }], x: Fach in pruefungsstoff.json
export function klausurFolien(l, x, dateien, n = 14000) {
  const keys = [...new Set(l.flatMap(a => a.themen || []))], aus = [];
  for (const [datei, e] of Object.entries(x?.dateien || {})) for (const th of e.themen || []) {
    const d = keys.includes(`${datei}|${th.titel}`) && dateien.find(y => stoffName(y.datei) === stoffName(datei));
    if (d) { const m = stoffMarken(d.text).teile; aus.push(`${th.titel}\n${th.teile.map(t => m[t] || '').join('\n').replace(/[^\S\n]+/g, ' ').trim()}`); }
  }
  return aus.map(s => s.slice(0, Math.max(1500, Math.floor(n / aus.length)))).join('\n\n').slice(0, n);
}
const wieAuftrag = (c, a) => `Ein Student (${c.studium}) übt für die Prüfung im Fach ${c.fach}. Unten steht eine Aufgabe aus einer alten Prüfung. Schreib eine neue nach genau demselben Muster: gleiche Art, gleich schwer, gleiche Schritte, aber andere Zahlen und eine andere Situation. Bei Aufgaben zum Ankreuzen auch neue Antworten, gleich viele, die falschen so, wie man sich wirklich irrt. Sie muss ohne die alte Aufgabe verständlich und eindeutig lösbar sein; rechne nach, bevor du antwortest. Schreib in der Sprache der Aufgabe.
- "text": die neue Aufgabe, Formeln in LaTeX zwischen \\( und \\).${a.art === 'auswahl' ? '\n- "optionen": die Antwortmöglichkeiten.' : ''}

Antworte nur mit JSON, im JSON jeden Backslash doppelt: {"text": "…"${a.art === 'auswahl' ? ', "optionen": ["…"]' : ''}}

${aufgabenText([a])}`;
export async function klausurWieDiese(c, a) {  // → eine neue Aufgabe im selben Muster, gleich gelöst; wirft, wenn sich zwei Durchgänge nicht einig sind
  const { j } = await stoffFrage(c, [{ role: 'user', content: wieAuftrag(c, a) }]), wort = text(j.text, 6000), optionen = liste(j.optionen).map(o => text(String(o), 800)).filter(Boolean).slice(0, 12);
  if (!wort || gleich(wort) === gleich(a.text) || a.art === 'auswahl' && optionen.length < 2) throw new Error('Die neue Aufgabe ist nichts geworden. Versuch es noch einmal.');
  const [neu] = await klausurLoesen(c, [{ id: stoffHash(`${a.id}|${wort}`), nr: a.nr, text: wort, punkte: a.punkte, art: a.art, ...a.art === 'auswahl' && { optionen }, themen: a.themen }]);
  if (!neu.sicher || neu.sicher === 'unsicher') throw new Error('Bei der neuen Aufgabe waren sich zwei Rechnungen nicht einig. Versuch es noch einmal.');
  return { ...neu, wie: a.id };
}
