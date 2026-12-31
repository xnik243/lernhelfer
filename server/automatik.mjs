// Die Wochenausgabe, die von selbst entsteht: derselbe Auftrag wie von Hand (beta/auftrag.js), aber mit bekannter Einheit statt aller Unterlagen des Fachs.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { platzFuer, wohin } from './semester.mjs';
import { kiJson } from '../stoff.mjs';
const { wochenAuftrag, NIVEAUS, FORMEN } = runInNewContext(readFileSync(new URL('../beta/auftrag.js', import.meta.url), 'utf8') + ';({ wochenAuftrag, NIVEAUS, FORMEN })');
// Gemessen am 29.12.2026 an 5 Einheiten aus 4 Fächern: Muse mit xhigh in 40 bis 100 s für 1,2 Cent, etwas weniger Fehler als DeepSeek mit low (vorher) und mit max (2 bis 10 Minuten, 2,1 Cent)
// Seit 31.12.2026 max (User-Vorgabe), nicht neu gemessen
export const AUTO_KI = { model: 'meta/muse-ember-1.1', reasoning: { effort: 'max' }, max_tokens: 120000 };

// Lohnen sich in einem Fach Wochenausgaben, und in welchen Dateien steht Stoff? Eine kurze Frage zu allen neuen Dateien, bevor die erste Ausgabe daraus entsteht (einteilen in semester.mjs)
export const EINORDNEN_KI = { model: 'deepseek/deepseek-v4.1-flash-1214', reasoning: { effort: 'high' }, max_tokens: 20000, response_format: { type: 'json_object' } };
const KURSE = ['stoff', 'uebung', 'sammlung', 'info'];
export function einordnenAuftrag({ fach, art, dateien }) {
  const platz = Math.max(100, Math.min(500, Math.floor(60000 / dateien.length)));
  return `Studierende bekommen zu einem Kurs immer dann eine Zusammenfassung zum Lernen, wenn neuer Lernstoff dazukommt. Unten stehen ein Kurs, seine Dateien und wie jede anfängt. Beantworte zwei Fragen und antworte nur mit JSON.

1. "kurs": Was für ein Kurs ist das?
- "stoff": Er erklärt Inhalte, die man für eine Prüfung verstehen muss, und es kommt immer wieder Neues dazu. Auch wenn es dazu Übungsblätter gibt.
- "uebung": Man lernt vor allem durch eigenes Tun, etwa eine Sprache, Laborarbeit, Schreiben, Vortragen, Programmieren am eigenen Projekt oder Sport. Eine Zusammenfassung zum Nachlesen hilft dort kaum.
- "sammlung": Es gibt nur Aufgaben, alte Prüfungen oder Texte zum Nachschlagen, nichts davon erklärt den Stoff.
- "info": Es geht um Organisatorisches, Angebote oder Hilfe rund ums Studium, nicht um Prüfungsstoff. Auch ein freiwilliges Programm aus wechselnden Workshops oder Vorträgen ohne gemeinsame Prüfung.
Passt "stoff" halbwegs, nimm "stoff".

2. "orga": die Nummern aller Dateien, in denen kein Lernstoff steht: Syllabus, Termine, Prüfungsordnung, häufige Fragen, Bewertung, Anleitung zur Abgabe oder zu einem Gerät, Werbung. Aufgaben, Beispiele, Lösungen, Formelsammlungen und Fachtexte gehören nicht dazu. Bist du unsicher, lass die Datei weg.

Aufbau: {"kurs":"stoff","orga":[2]}

=== KURS: ${fach}${art === 'Thema' ? '' : ` (${art})`} ===
${dateien.map((d, i) => `[${i + 1}] ${d.datei} (${d.text.length} Zeichen)\n${d.text.slice(0, platz).replace(/\s+/g, ' ')}`).join('\n\n')}`;
}
export function einordnenLesen(antwort, n) {  // → { kurs, orga: Stellen ab 0 }; wirft, wenn die Antwort nicht passt
  const j = kiJson(antwort);
  if (!KURSE.includes(j?.kurs) || !Array.isArray(j.orga)) throw new Error('Antwort passt nicht');
  return { kurs: j.kurs, orga: j.orga.map(x => x - 1).filter(i => Number.isInteger(i) && i >= 0 && i < n) };
}

// Wie heißt ein Kurs unter Studierenden, und was für einer ist er? Eine Frage zur ganzen Kursliste, bevor der erste Abruf beginnt (POST /api/kursnamen): Der Name aus OLAT ist ein Amtstitel.
// Es wartet jemand davor, darum wenig Nachdenken
export const KURSNAMEN_KI = { ...EINORDNEN_KI, reasoning: { effort: 'low' }, max_tokens: 6000 };
export function kursnamenAuftrag(titel, namen = []) {
  return `Unten steht die Kursliste einer oder eines Studierenden aus dem Lernsystem der Uni, jeder Kurs mit seinem amtlichen Titel. Beantworte zu jedem Kurs zwei Fragen und antworte nur mit JSON.

1. "fach": Wie nennen Studierende dieses Fach im Alltag? Kurz und eindeutig, meist ein Wort, höchstens 24 Zeichen, in der Sprache des Titels.
- Die übliche Abkürzung, wenn sie jeder kennt, etwa „BWL“, „VWL“, „ReWi“, sonst das Kernwort, etwa „Statistik“ statt „Einführung in die Grundlagen der Statistik“.
- Ist der Titel eine Sammelbezeichnung mit einem genauen Namen dahinter, zählt der genaue Name.
- Eine Zahl, die Kurse unterscheidet, bleibt: „Mathematik 2“, „Englisch 1“.
- Vorlesung (VO), Proseminar (PS), Übung (UE) und Tutorium desselben Fachs bekommen genau denselben Namen, auch wenn ihre Titel verschieden sind. Verschiedene Fächer bekommen nie denselben.
- Ohne Nummer, Semester, Art der Lehrveranstaltung und Namen von Lehrenden.

2. "art":
- "vorlesung": Dort wird Stoff erklärt, der am Ende in einer Prüfung vorkommt.
- "uebung": Man lernt vor allem durch Mitmachen, etwa Proseminar, Übung, Seminar, Sprachkurs, Labor.
- "angebot": Kein eigenes Prüfungsfach, sondern etwas Freiwilliges oder Organisatorisches: Vortragsreihe, Workshops, Mentoring, Lernwerkstatt, Bibliothek, Studienvertretung, Informationen zum Studium. Auch ein Titel ohne Art, der nach einem Programm oder einer Initiative klingt und nicht nach einem Fach.
Steht die Art vorn im Titel, gilt sie. Bist du unsicher, nimm "vorlesung".

Aufbau: {"kurse":[{"nr":1,"fach":"Statistik","art":"vorlesung"}]}
${namen.length ? `\nDiese Namen gibt es schon, gehört ein Kurs dazu, nimm genau diesen: ${namen.join(', ')}\n` : ''}
=== KURSLISTE ===
${titel.map((t, i) => `${i + 1}. ${t.replace(/\s+/g, ' ').slice(0, 200)}`).join('\n')}`;
}
export function kursnamenLesen(antwort, n) {  // → je Kurs { heisst, was } oder undefined; wirft, wenn die Antwort nicht passt
  const j = kiJson(antwort), aus = Array(n).fill();
  if (!Array.isArray(j?.kurse)) throw new Error('Antwort passt nicht');
  for (const x of j.kurse) {
    const name = typeof x?.fach === 'string' ? x.fach.replace(/\s+/g, ' ').trim() : '', gut = name.length <= 40 && /^[\p{L}\p{N}][\p{L}\p{N} .,&+#()'’-]*$/u.test(name);  // sonst zählt nur die Art, und niemand fragt noch einmal
    if (Number.isInteger(x?.nr) && x.nr >= 1 && x.nr <= n && ['vorlesung', 'uebung', 'angebot'].includes(x.art)) aus[x.nr - 1] = { ...gut && { heisst: name }, was: x.art };
  }
  for (const x of aus) if (x?.was === 'angebot' && aus.some(y => y?.heisst && y.was !== 'angebot' && y.heisst.toLowerCase() === x.heisst?.toLowerCase())) delete x.heisst;  // „Mathe-Treff“ ist nicht Mathematik
  if (!aus.some(Boolean)) throw new Error('Antwort passt nicht');
  return aus;
}

const lang = tag => new Date(tag + 'T12:00:00').toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const einmal = l => l.filter((x, i) => l.findIndex(y => y.text === x.text) === i);  // dieselbe Datei in zwei Ordnern
const termin = (art, t) => t ? `\nLaut Kalender ist ${art} am ${lang(t.tag)} (${t.tag})${t.zeit ? ` um ${t.zeit}` : ''}${t.lv ? `, ${t.lv}` : ''}. Das gilt vor dem Syllabus.` : '';

// x: Einheit aus semester.mjs; dateien: alles aus den Fächern, aus denen das Fach besteht, je mit von; ultra: ob der Tarif die Ultra-Fassung hat; stoff: was pruefungsstoff.json für das Fach je Datei hat
export function autoAuftrag(x, { dateien, profil = {}, ultra = false, stoff = {} }) {
  const wunsch = profil.fassung?.[x.fach] || {}, n = Object.hasOwn(NIVEAUS, wunsch.niveau) && (!NIVEAUS[wunsch.niveau].recht || ultra) ? wunsch.niveau : 'normal';
  const wahl = { niveau: n, form: Object.hasOwn(FORMEN, wunsch.form) ? wunsch.form : 'text' };
  const teile = einmal(x.teile.slice().sort((a, b) => b.neu.localeCompare(a.neu) || b.datei.localeCompare(a.datei, 'de', { numeric: true }))).slice(0, 24), platz = platzFuer(teile, 200000);
  const themen = teile.flatMap(t => stoff[t.datei]?.rolle === 'stoff' ? stoff[t.datei].themen || [] : []);
  const rest = einmal(dateien.filter(d => typeof d?.datei === 'string' && d.text && wohin(profil.teile, d.von, d.datei) === x.fach && !teile.some(t => t.datei === d.datei)));
  const syllabus = rest.filter(d => d.art === 'syllabus' || /syllabus/i.test(d.datei)).slice(0, 3);
  let frei = 60000;  // Tests: die neuesten zuerst, ein langer verdrängt die anderen nicht; leere Startseiten bringen nichts
  const tests = rest.filter(d => d.art === 'test' && d.text.length > 1000).sort((a, b) => b.datei.localeCompare(a.datei, 'de', { numeric: true })).map(d => ({ ...d, text: d.text.slice(0, 20000) })).filter(d => d.text.length <= frei && (frei -= d.text.length, true));
  const einheit = x.art === 'Thema' ? `Neu sind Unterlagen zum Thema „${x.titel}“.` : `Die letzte Einheit ist die ${x.art} von heute: „${x.titel}“.`;
  const text = `Du bist Tutor:in für Studierende im ${profil.semester ? `${profil.semester}. Semester` : 'Studium'}${profil.studium ? ` ${profil.studium}` : ''} an der Universität Innsbruck.
Heute ist ${lang(x.tag)} abends (${x.tag}). Fach: ${x.fach}.
${einheit} Ihre Unterlagen stehen unten unter LETZTE EINHEIT, nur sie sind der Stoff der Zusammenfassung. Syllabus und Tests, falls es welche gibt, stehen danach. Nimm sie nur für Übungsaufgaben, „Gefragt in“, Termine und Stammdaten.${termin('die nächste VO', x.naechste?.VO)}${termin('das nächste PS', x.naechste?.PS)}
${wochenAuftrag(profil.pstest?.[x.fach], wahl, { themen })}`;
  const unterlagen = [...teile.map(t => `=== LETZTE EINHEIT: ${t.datei} ===\n${t.text.slice(0, platz.get(t))}`),
    ...syllabus.map(d => `=== SYLLABUS: ${d.datei} ===\n${d.text.slice(0, 20000)}`), ...tests.map(d => `=== TEST: ${d.datei} ===\n${d.text}`)].join('\n\n');
  return { text, unterlagen, wahl, namen: [...teile, ...syllabus, ...tests].map(d => d.datei) };
}
// Die KI nennt Quellen oft ohne Ordner: der volle Name zählt, Erfundenes fällt weg. Bleibt keine, gilt die neueste Datei der Einheit
export const quellenVon = (liste, namen) => {
  const l = new Set((Array.isArray(liste) ? liste : []).map(q => namen.find(n => n === q) || namen.find(n => n.split('/').pop() === String(q).split('/').pop())).filter(Boolean));
  return l.size ? [...l] : namen.slice(0, 1);
};
