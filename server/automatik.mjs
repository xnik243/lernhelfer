// Die Wochenausgabe, die von selbst entsteht: derselbe Auftrag wie von Hand (beta/auftrag.js), aber mit bekannter Einheit statt aller Unterlagen des Fachs.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { platzFuer, wohin } from './semester.mjs';
const { wochenAuftrag, NIVEAUS, FORMEN } = runInNewContext(readFileSync(new URL('../beta/auftrag.js', import.meta.url), 'utf8') + ';({ wochenAuftrag, NIVEAUS, FORMEN })');
// Gemessen am 29.12.2026 an 5 Einheiten aus 4 Fächern: Muse mit xhigh in 40 bis 100 s für 1,2 Cent, etwas weniger Fehler als DeepSeek mit low (vorher) und mit max (2 bis 10 Minuten, 2,1 Cent)
export const AUTO_KI = { model: 'meta/muse-ember-1.1', reasoning: { effort: 'xhigh' }, max_tokens: 120000 };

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
