// Lernzettel: Zu jeder Wochenausgabe schreibt ein eigener Aufruf eine Aufgabe zum Antippen (gleich nach dem Lesen) und ein Blatt mit allem, was sitzen muss (vor der Prüfung).
// Der Text der Ausgabe bleibt, wie er ist, darum gibt es beides auch zu alten. Niemand sieht etwas, das nicht geprüft ist: Die Rechnungen rechnet dieses Modul nach,
// die Aufgabe löst ein zweites Modell, ohne die Lösung zu kennen, und die Zeilen vergleicht es mit der Vorlesung.
import { createHash } from 'node:crypto';
import { nachreichen } from './nachreichen.mjs';

export const SCHREIB_KI = { model: 'deepseek/deepseek-v4.1-flash-1017', reasoning: { effort: 'medium' }, max_tokens: 30000, response_format: { type: 'json_object' } };
export const PRUEF_KI = { model: 'openai/gpt-6-luna', reasoning: { effort: 'medium' }, max_tokens: 12000, response_format: { type: 'json_object' } };

const teil = (md, name) => md.match(new RegExp(`^## ${name}[^\\n]*\\n([\\s\\S]*?)(?=^## |^\`\`\`json|(?![\\s\\S]))`, 'im'))?.[1].trim() || '';
const ohneBilder = s => s.replace(/^```bild.*(?:\n(?!```).*)*\n```$/gm, '').replace(/\n{3,}/g, '\n\n');
const stoff = (md, ...teile) => ohneBilder(teile.map(n => teil(md, n) && `## ${n}\n${teil(md, n)}`).filter(Boolean).join('\n\n')).slice(0, 60000);

// Rechnen ist der Kern, wenn auf jedes Kapitel eine Formel oder ein Ergebnis kommt. Sonst rechnet die Aufgabe das eine Beispiel vom Rand nach und fragt nichts von dem, was geprüft wird
export const rechnet = md => { const s = ohneBilder(teil(md, 'Zusammenfassung')), n = x => (s.match(x) || []).length; return n(/\\[([]|[=≈] ?[−-]?\d/g) >= Math.max(3, n(/^### /gm)); };
export const schreibFrage = (fach, md) => `Du hilfst Studierenden, eine Vorlesung im Fach ${fach} zu behalten. Unten steht ihre Zusammenfassung. Mach daraus zwei Dinge und antworte nur mit JSON.

1. "aufgabe": eine ganze Aufgabe zum Antippen, in 3 bis 5 Schritten, so wie sie zu dieser Vorlesung in der Prüfung käme. Man löst sie im Bus am Handy, ohne Papier.
${rechnet(md) ? '- Es ist eine Rechenaufgabe mit eigenen, glatten Zahlen. Nimm nie Zahlen oder Wortlaut einer Testaufgabe.' : '- In dieser Vorlesung geht es um Begriffe, nicht ums Rechnen. Es ist ein kleiner Fall aus dem Alltag, etwa eine Szene in einer Firma oder WG, und jeder Schritt fragt, welcher Begriff der Vorlesung auf einen Teil davon passt oder was daraus folgt. In keinem Schritt wird gerechnet.'}
- "text": die Angabe, höchstens 300 Zeichen. Alles, was man zum Lösen braucht, steht darin. Verweise nie auf ein Bild oder eine Tabelle.
- Jeder Schritt ist ein Gedanke. Der erste ist leicht, etwa womit man anfängt. Die Schritte bauen aufeinander auf, die nächste Frage darf ein früheres Ergebnis nennen. Eine Frage verrät nie ihre eigene Antwort.
- "frage": höchstens 120 Zeichen. "richtig": die eine richtige Antwort, höchstens 80 Zeichen, ohne Punkt am Ende. "falsch": 2 oder 3 falsche Antworten, jede mit einem Satz dazu.
- Wird gerechnet, zeigt jede Antwort den Ansatz mit Ergebnis, etwa „½ · (10 − 6) · 40 = 80“. So erkennt man den richtigen Weg, ohne selbst zu tippen.
- Falsch ist, was Studierende wirklich verwechseln: der Ansatz eines typischen Fehlers oder eine Aussage, die für den Nachbarbegriff stimmt. Der Satz dazu (höchstens 110 Zeichen) sagt, was da passiert ist oder wozu die Antwort gehört. Rechne nach, dass genau dieser Fehler genau diese Zahl ergibt. Er nennt nicht die richtige Antwort.
- Genau eine Antwort stimmt, daran darf es keinen Zweifel geben. Alle sind ähnlich lang und gleich gebaut, die richtige ist an keinem Wort wie „immer“ oder „nur“ zu erkennen. Höchstens eine Frage ist verneint („Was gehört nicht …?“).
- "zeile": was nach dem Schritt auf dem Blatt steht: ein Name (höchstens 24 Zeichen) und das Ergebnis, bei Rechnungen samt Weg (höchstens 80 Zeichen), das Entscheidende immer zwischen ** und **.

2. "zettel": der Lernzettel, den man sich sonst vor der Prüfung selbst herausschreibt: die ganze Vorlesung in 5 bis 12 Zeilen. Wer sie gelesen hat, soll in zwei Minuten alles wieder im Kopf haben. Jedes Kapitel kommt vor, in der Reihenfolge der Vorlesung. Nur, was man wissen muss: nichts über Termine, Abgaben, fehlende Folien oder die Zusammenfassung selbst.
- "name": der Begriff oder die Regel, höchstens 40 Zeichen.
- "formel": eine einzige Formel in LaTeX ohne \\( und \\), sonst leer. Nur Formeln aus der Zusammenfassung. Zwei Formeln sind zwei Zeilen.
- "merke": Mit Formel: genau diese Formel mit Zahlen ausgerechnet. Ohne Formel: was es heißt, so einfach wie möglich, mit den Fachwörtern, nach denen die Prüfung fragt. Besteht etwas aus mehreren Teilen, etwa fünf Bausteinen, nenne alle beim Namen. Höchstens 150 Zeichen.
- "falle": ein ganzer Satz, der sagt, wie es richtig ist, wo sich die meisten irren, höchstens 120 Zeichen. Er sagt etwas anderes als "merke". Nie „Du vergisst …“ oder „Verwechsle nicht …“, sondern was gilt.
- "beispiel": Wird gerechnet, läuft ein einziges Beispiel durch alle Zeilen, hier stehen seine Ausgangswerte in Worten, etwa „1000 Euro, 5 % Zinsen, 3 Jahre“ (höchstens 140 Zeichen). Sonst leer.

Für beides:
- Einfache, kurze, ganze Sätze in der Sprache der Zusammenfassung, mit „du“, ohne „ich“ und „wir“. Keine Stichworte, keine Strichpunkte: lieber zwei Sätze. Abkürzungen nur, wenn die Prüfung sie verlangt, dann beim ersten Mal ausgeschrieben. Nichts, was nicht in der Zusammenfassung steht oder daraus folgt.
- Rechnungen als reiner Text mit · ÷ − und Dezimalkomma, vollständig ausgeschrieben. Brüche, Wurzeln, Matrizen und Vektoren aber immer in LaTeX zwischen \\( und \\). Rechne mit den genauen Werten und runde erst am Ende, dann mit ≈ statt =. Ein Buchstabe als Variable steht in Texten immer zwischen \\( und \\).
- Rechne jede Zahl zweimal nach, bevor du antwortest.

So klingt es (Ton, nicht Inhalt):
{"frage":"Vor dir bremst jemand. Woraus besteht dein Anhalteweg?","richtig":"Reaktionsweg und Bremsweg","falsch":[["Bremsweg allein","So rechnen die meisten. Bis du trittst, rollt das Auto aber weiter."],["Bremsweg und Abstand","Der Abstand ist der Platz, den du hast, nicht der, den du brauchst."]],"zeile":["Anhalteweg","15 + 25 = **40 m**"]}
{"name":"Bremsweg","formel":"s=\\frac{v^2}{2a}","merke":"20² ÷ (2 · 8) = 25 m","falle":"Doppelt so schnell heißt viermal so weit, nicht doppelt so weit."}

Aufbau der Antwort:
{"aufgabe":{"titel":"höchstens 45 Zeichen","text":"","schritte":[{"frage":"","richtig":"","falsch":[["Antwort","Satz dazu"]],"zeile":["Name","Ergebnis"]}]},"zettel":{"beispiel":"","zeilen":[{"name":"","formel":"","merke":"","falle":""}]}}

=== ZUSAMMENFASSUNG ===
${stoff(md, 'Zusammenfassung', 'Formeln Schritt für Schritt', 'Übungsaufgaben')}`;

const kurz = (s, max) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const mische = wahl => wahl.map(w => [createHash('sha256').update(w[0]).digest('hex'), w]).sort((a, b) => a[0] < b[0] ? -1 : 1).map(x => x[1]);  // immer gleich gemischt: Die richtige steht nicht vorn
export function zettelLesen(antwort) {  // wirft, wenn etwas Tragendes fehlt; Längen meldet maengel()
  const { aufgabe: a, zettel: z } = json(antwort);
  const schritte = a?.schritte?.map(s => ({ frage: kurz(s.frage, 400), wahl: mische([[kurz(s.richtig, 300)], ...(s.falsch || []).map(([t, w]) => [kurz(t, 300), kurz(w, 400)])]), zeile: [kurz(s.zeile?.[0], 80), kurz(s.zeile?.[1], 300)] }));
  const zeilen = z?.zeilen?.map(x => ({ name: kurz(x.name, 120), formel: kurz(x.formel, 400).replace(/^\\[([]|\\[)\]]$/g, '').trim(), merke: kurz(x.merke, 400), falle: kurz(x.falle, 400) }));
  if (!(schritte?.length >= 2) || schritte.some(s => !s.frage || !s.zeile[1] || s.wahl.length < 2 || s.wahl.filter(w => w.length === 1).length !== 1 || s.wahl.some(w => !w[0] || w.length > 1 && !w[1]))) throw new Error('Aufgabe unvollständig');
  if (!(zeilen?.length >= 3) || zeilen.some(x => !x.name || !x.merke)) throw new Error('Lernzettel unvollständig');
  return { aufgabe: { titel: kurz(a.titel, 120), text: kurz(a.text, 900), schritte }, zettel: { beispiel: kurz(z.beispiel, 400), zeilen } };
}

/* ---------- Rechnungen im Text: „½ · (10 − 6) · 40 = 80“ ---------- */
const zahl = s => +s.replace(/\.(?=\d{3}(?!\d))/g, '').replace(',', '.');
export function rechne(s) {  // nur Zahlen, + − · ÷ ^ % ln und Klammern; alles andere: null
  const t = s.replace(/½/g, '(1/2)').replace(/¼/g, '(1/4)').replace(/¾/g, '(3/4)').replace(/²/g, '^2').replace(/³/g, '^3').replace(/[−–]/g, '-').replace(/[·×*]/g, '*').replace(/[÷:]/g, '/').match(/\d+(?:\.\d{3})*(?:,\d+)?|ln|[-+*/^()%]|\S/g) || [];
  let i = 0;
  const atom = () => { let v; if (t[i] === 'ln') { i++; return Math.log(atom()); } if (t[i] === '(') { i++; v = summe(); if (t[i++] !== ')') return NaN; } else v = /^\d/.test(t[i] || '') ? zahl(t[i++]) : NaN; while (t[i] === '%') { i++; v /= 100; } return v; };
  const hoch = () => { const v = atom(); if (t[i] !== '^') return v; i++; return v ** vorzeichen(); };
  const vorzeichen = () => t[i] === '-' ? (i++, -vorzeichen()) : t[i] === '+' ? (i++, vorzeichen()) : hoch();
  const mal = () => { let v = vorzeichen(); while (/^[*/(]$/.test(t[i] || '')) { const o = t[i]; if (o !== '(') i++; const w = o === '(' ? hoch() : vorzeichen(); v = o === '/' ? v / w : v * w; } return v; };
  const summe = () => { let v = mal(); while (/^[-+]$/.test(t[i] || '')) v = t[i++] === '+' ? v + mal() : v - mal(); return v; };
  const v = summe();
  return i === t.length && Number.isFinite(v) ? v : null;
}
// \\frac{1}{2}\\cdot 6 → ((1)/(2))· 6. Was sich nicht übersetzen lässt, wird §, damit niemand den Rest für die ganze Rechnung hält
const ausLatex = s => s.replace(/\\[()]|\\(?:left|right|quad|qquad)(?![a-z])|\\[,;:! ]|\\text\{[^{}]*\}/g, ' ').replace(/\\(?:cdot|times)(?![a-z])/g, '·').replace(/\\div(?![a-z])/g, '÷').replace(/\\approx(?![a-z])/g, '≈').replace(/\\(?:Rightarrow|to|Longrightarrow|implies)(?![a-z])/g, '→')
  .replace(/\{,\}/g, ',').replace(/\\[dt]?frac\s*(\d)\s*(\d)/g, '($1/$2)').replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, '(($1)/($2))').replace(/\^\{([^{}]*)\}/g, '^($1)').replace(/\\%/g, '%').replace(/\\[a-zA-Z]+/g, '§');
export function rechenfehler(text) {  // jede Gleichung, die nur aus Zahlen besteht: Stimmt sie, so genau, wie das Ergebnis dasteht?
  const aus = [], rein = ausLatex(String(text)).replace(/\*\*/g, '').replace(/\s*(?:€|Euro|Prozent|%-Punkte|kg|km|Stück)(?![\p{L}])/gu, m => /Prozent/.test(m) ? '%' : '');
  const teile = rein.split(/([;→⇒]|,\s|\.\s|:\s|\p{L}{2,}(?!\())/u);
  for (const [nr, kette] of teile.entries()) {
    if (nr % 2) continue;
    const seiten = kette.split(/([=≈])/), werte = seiten.map((s, i) => i % 2 || !i && /\p{L}/u.test(teile[nr - 1] || '') && /^\s*(?:[+−–-]|[\d.,%\s]*$)/.test(s) ? null : rechne(s));
    for (let i = 0; i + 2 < seiten.length; i += 2) {
      if (werte[i] == null || werte[i + 2] == null) continue;
      const st = [seiten[i], seiten[i + 2]].map(s => /^\s*[−–-]?[\d.]*,?\d*\s*%?\s*$/.test(s) ? (s.match(/,(\d+)/)?.[1].length || 0) + (/%/.test(s) ? 2 : 0) : -1), stellen = seiten[i + 1] === '≈' && st[1] >= 0 ? st[1] : Math.max(...st), genau = stellen < 0 ? 1e-6 : 0.5 * 10 ** -stellen + 1e-9;
      if (Math.abs(werte[i] - werte[i + 2]) > (seiten[i + 1] === '≈' ? genau * 1.02 : Math.min(genau, stellen > 0 ? genau : 1e-6 * Math.max(1, Math.abs(werte[i]))))) aus.push(`${seiten[i].trim()} ${seiten[i + 1]} ${seiten[i + 2].trim()}`);
    }
  }
  return aus;
}

/* ---------- Prüfen ---------- */
export function maengel({ aufgabe: a, zettel: z }) {  // was sich ohne KI finden lässt, so aufgebaut wie funde(); zu lang ist kein Grund, etwas wegzulassen
  const aus = [], lang = (wo, s, max) => { if (s.replace(/\\[a-zA-Z]+|[{}\\]/g, '').length > max * 1.25) aus.push({ text: `${wo} ist zu lang (höchstens ${max} Zeichen): „${s.slice(0, 60)} …“` }); };
  const nach = (wo, s, was) => { for (const f of rechenfehler(s)) aus.push({ ...was, text: `${wo}: „${f}“ stimmt nicht, rechne es neu.` }); };
  if (a.schritte.length > 5) aus.push({ text: 'Die Aufgabe hat mehr als 5 Schritte.' });
  if (z.zeilen.length > 12) aus.push({ text: 'Der Lernzettel hat mehr als 12 Zeilen.' });
  lang('Die Angabe', a.text, 300);
  a.schritte.forEach((s, i) => {
    const wo = `Schritt ${i + 1}`, r = s.wahl.find(w => w.length === 1)[0];
    lang(`${wo}, Frage`, s.frage, 120); lang(`${wo}, Zeile`, s.zeile[1], 80); for (const [n, x] of [['Zeile', s.zeile[1]], ['Frage', s.frage], ['richtige Antwort', r]]) nach(`${wo}, ${n}`, x, { schritt: i + 1 });
    for (const w of s.wahl) { lang(`${wo}, Antwort`, w[0], 80); if (w[1]) { nach(`${wo}, falsche Antwort`, w[0], { schritt: i + 1, antwort: s.wahl.indexOf(w) + 1 }); lang(`${wo}, Satz zur falschen Antwort`, w[1], 110); nach(`${wo}, Satz zu „${w[0]}“`, w[1], { schritt: i + 1, antwort: s.wahl.indexOf(w) + 1 }); } }
    if (new Set(s.wahl.map(w => w[0].toLowerCase())).size < s.wahl.length) aus.push({ schritt: i + 1, text: `${wo}: Zwei Antworten sind gleich.` });
  });
  z.zeilen.forEach((x, i) => { const wo = `Lernzettel, Zeile ${i + 1}`; lang(wo, x.merke, 150); lang(wo + ', Falle', x.falle, 120); nach(wo, x.merke, { zeile: i + 1 }); nach(wo + ', Falle', x.falle, { zeile: i + 1 }); });
  return aus;
}
const angabe = (a, mit) => `${a.text}\n${a.schritte.map((s, i) => `Schritt ${i + 1}: ${s.frage}\n${s.wahl.map((w, j) => `  ${j + 1}) ${w[0]}${!mit ? '' : w[1] ? ` – falsch. Satz dazu: ${w[1]}` : ' – richtig'}`).join('\n')}${mit ? `\n  Auf dem Blatt: ${s.zeile.join(': ')}` : ''}`).join('\n')}`;
// Zwei Fragen, damit das Nachlösen blind bleibt: Die Sätze unter den falschen Antworten verraten die richtige
export const loeseFrage = ({ aufgabe: a }, fach, md) => `Löse diese Aufgabe im Fach ${fach}, Schritt für Schritt, und rechne alles nach. Sie gehört zur Vorlesung unten. Gib je Schritt die Nummer der richtigen Antwort. Stimmt keine oder mehr als eine, gib 0. Verlass dich nicht auf Zahlen in späteren Fragen, sie können falsch sein. Antworte nur mit JSON:
{"antworten":[1,2],"gruende":["je Schritt mit 0 oder Zweifel ein Satz, sonst leer"]}

=== AUFGABE: ${a.titel} ===
${angabe(a)}

=== VORLESUNG ===
${stoff(md, 'Zusammenfassung')}`;
export const pruefFrage = ({ aufgabe: a, zettel: z }, fach, md) => `Du prüfst Lernmaterial im Fach ${fach}, bevor Studierende es sehen. Ein Fehler darin kostet jemanden Punkte. Rechne jede Zahl nach und vergleiche jede Aussage mit der Vorlesung unten.
1. Aufgabe: Die falschen Antworten sollen falsch sein, das ist kein Fund. Stimmt der Satz unter jeder falschen Antwort? Ergibt genau der genannte Fehler genau diese Zahl, gehört die Aussage wirklich zu dem genannten Begriff? Stimmt, was auf dem Blatt steht?
2. Lernzettel: Stimmen in jeder Zeile Formel, Rechnung, Aussage und Falle?
Nenne nur echte Fehler, keine Geschmacksfragen und nichts, was bloß kürzer gesagt ist. Antworte nur mit JSON, ohne Fehler mit leeren Listen:
{"aufgabe":[{"schritt":1,"antwort":2,"grund":"ein Satz"}],"zettel":[{"zeile":1,"grund":"ein Satz"}]}  (antwort 0: das, was auf dem Blatt steht)

=== AUFGABE: ${a.titel} ===
${angabe(a, true)}

=== LERNZETTEL ===
${z.beispiel ? `Beispiel: ${z.beispiel}\n` : ''}${z.zeilen.map((x, i) => `${i + 1}. ${x.name}${x.formel ? ` | Formel: ${x.formel}` : ''} | ${x.merke} | Falle: ${x.falle}`).join('\n')}

=== VORLESUNG ===
${stoff(md, 'Zusammenfassung', 'Formeln Schritt für Schritt')}`;
const json = s => { s = String(s); return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); };
// → [{ schritt, antwort } oder { zeile }, dazu text]: antwort fehlt, wenn der ganze Schritt strittig ist
// Nennt die Prüfung keine brauchbare Nummer, zählt der Fund trotzdem: bei der Aufgabe gegen den ersten Schritt, beim Zettel nur für die nächste Runde
export function funde(geloest, geprueft, { aufgabe: a, zettel: z }) {
  const l = json(geloest), p = json(geprueft), grund = x => kurz(x?.grund ?? (typeof x === 'string' ? x : JSON.stringify(x)), 300);
  if (l.antworten?.length !== a.schritte.length || !Array.isArray(p.aufgabe) || !Array.isArray(p.zettel)) throw new Error('Prüfung unvollständig');
  return [...a.schritte.flatMap((s, i) => { const n = +l.antworten[i]; return s.wahl[n - 1]?.length === 1 ? [] : [{ schritt: i + 1, text: `Schritt ${i + 1}: Beim Nachlösen kam ${s.wahl[n - 1] ? `„${s.wahl[n - 1][0]}“` : 'keine oder mehr als eine richtige Antwort'} heraus. ${kurz(l.gruende?.[i], 300)}` }]; }),
    ...p.aufgabe.map(x => { const s = a.schritte[x?.schritt - 1], w = s?.wahl[x.antwort - 1]; return { schritt: s ? +x.schritt : 1, ...w?.[1] && { antwort: +x.antwort }, text: `${s ? `Schritt ${x.schritt}, ${w ? `Antwort „${w[0]}“` : 'Zeile auf dem Blatt'}` : 'Aufgabe'}: ${grund(x)}` }; }),
    ...p.zettel.map(x => { const n = z.zeilen[x?.zeile - 1]; return { ...n && { zeile: +x.zeile }, text: `Lernzettel${n ? `, Zeile ${x.zeile} („${n.name}“)` : ''}: ${grund(x)}` }; })];
}
// Schreiben, prüfen, mit den Funden noch einmal schreiben. Was nach drei Runden strittig ist, fällt weg: eine Zeile, eine falsche Antwort oder die ganze Aufgabe
export async function schreiben(ki, fach, md) {
  const verlauf = [{ role: 'user', content: schreibFrage(fach, md) }], frage = content => [{ role: 'user', content }];
  for (let runde = 1; ; runde++) {
    const antwort = await ki(SCHREIB_KI, verlauf), z = zettelLesen(antwort);
    const alle = [...maengel(z), ...funde(...await Promise.all([ki(PRUEF_KI, frage(loeseFrage(z, fach, md))), ki(PRUEF_KI, frage(pruefFrage(z, fach, md)))]), z)];
    if (alle.length && runde < 3) {
      verlauf.push({ role: 'assistant', content: antwort }, { role: 'user', content: `Beim Prüfen ist das aufgefallen:\n${alle.map(x => '- ' + x.text).join('\n')}\n\nSieh dir jeden Punkt an und rechne nach. Hat die Prüfung recht, verbessere ihn. Hat sie nicht recht, sag es so eindeutig, dass niemand mehr zweifelt. Gib das ganze JSON noch einmal zurück.` });
      continue;
    }
    const { aufgabe: a, zettel } = z;
    zettel.zeilen = zettel.zeilen.filter((_, i) => !alle.some(x => x.zeile === i + 1));
    a.schritte.forEach((s, i) => { s.wahl = s.wahl.filter((_, j) => !alle.some(x => x.schritt === i + 1 && x.antwort === j + 1)); });
    if (zettel.zeilen.length < 3) throw new Error('Lernzettel bleibt strittig');
    return { aufgabe: alle.some(x => x.schritt && !x.antwort) || a.schritte.some(s => s.wahl.length < 2) ? null : a, zettel, runden: runde };
  }
}

// ki(konto, modell, nachrichten) → Text, wirft bei Fehlern. darf(konto): Konto da und Kontingent übrig.
// Geschrieben wird erst, wenn jemand die Ausgabe oder die Lernzettel des Fachs öffnet: Lesen dauert länger als Schreiben, und wer nichts davon öffnet, zahlt nichts
export function lernzettel({ db, darf, ki, jetzt = Date.now, erneut = 3600e3 }) {
  // Hängt wie die Titelseite an der Ausgabe. stoff: Kennung des Textes, aus dem er entstand; Bilder zählen nicht, die kommen oft später dazu
  db.exec(`create table if not exists lernzettel (konto integer not null, pfad text not null, quelle text not null, stoff text not null, json text not null,
    primary key (konto, pfad), foreign key (konto, pfad) references dateien(konto, pfad) on delete cascade)`);
  const datei = db.prepare('select inhalt, sha from dateien where konto = ? and pfad = ?'), hat = db.prepare('select stoff from lernzettel where konto = ? and pfad = ?');
  const passt = db.prepare('update lernzettel set quelle = ? where konto = ? and pfad = ?'), neu = db.prepare('insert or replace into lernzettel (konto, pfad, quelle, stoff, json) values (?, ?, ?, ?, ?)');
  const eine = db.prepare('select json from lernzettel where konto = ? and pfad = ?'), alle = db.prepare("select pfad, json from lernzettel where konto = ? and json <> 'null' order by pfad");
  const lies = (konto, pfad) => {
    const d = datei.get(konto, pfad), md = d && Buffer.from(d.inhalt).toString('utf8'), text = d && stoff(md, 'Zusammenfassung', 'Formeln Schritt für Schritt', 'Übungsaufgaben');
    return d && { md, laenge: text.length, sha: d.sha, stoff: createHash('sha256').update(text).digest('hex').slice(0, 20) };
  };
  async function eins(konto, pfad) {
    const d = lies(konto, pfad);
    if (hat.get(konto, pfad)?.stoff === d.stoff) return passt.run(d.sha, konto, pfad);
    const z = d.laenge < 1500 ? null : await schreiben((modell, nachrichten) => ki(konto, modell, nachrichten), pfad.slice(11, -14), d.md);  // zu wenig Stoff für ein Blatt
    const da = lies(konto, pfad);  // inzwischen gelöscht oder neu geschrieben? Dann passt er nicht mehr
    if (da?.stoff === d.stoff) neu.run(konto, pfad, da.sha, da.stoff, JSON.stringify(z));
  }
  const { ziehen, kommt } = nachreichen({ db, tabelle: 'lernzettel', pausen: 'zettelpause', was: 'Lernzettel', eins, darf, jetzt, erneut, zugleich: 6 });
  return {
    ziehen,
    stand(konto, fach, tage) {  // da: Tag → { aufgabe, zettel } oder null, wenn zu wenig Stoff da ist. kommt: Tage, zu denen gerade einer entsteht
      const pfad = Object.fromEntries(tage.map(t => [t, `lernseiten/${fach}/${t}.md`])), nur = Object.values(pfad);
      ziehen(konto, nur);
      return { da: Object.fromEntries(tage.map(t => [t, eine.get(konto, pfad[t])]).filter(([, x]) => x).map(([t, x]) => [t, JSON.parse(x.json)])), kommt: kommt(konto, nur).map(p => p.slice(-13, -3)) };
    },
    export: konto => alle.all(konto).map(x => ({ pfad: x.pfad.replace('lernseiten/', 'lernzettel/').replace(/md$/, 'json'), inhalt: Buffer.from(x.json) })),
  };
}
