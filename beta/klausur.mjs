// Alte Klausuren: was sich ohne KI ausrechnen lässt. Zerlegt und gelöst hat sie der Server (server/klausur.mjs).
// K: klausuren/<Fach>.json { themen: [{ key, name }], klausuren: { [datei]: { name, wann: 'JJJJ-MM' | null, minuten, punkte, ab, laeuft: 'JJJJ-MM-TT', aufgaben: [{ id, nr, text, punkte, art, themen: [key], schritte, … }] } } }
// A: Antworten des Fachs { grenze: Prozent | null, a: { [id]: { ok, ganz, am, n } }, t: { [key]: { s, ok, am } }, von: { [key]: [id] } }
// w: was die App über das Fach weiß { verstanden(key), minuten(key), grenze: Prozent laut Syllabus | null }
import { tWorte } from '../stoff.mjs';

export const klausurDatei = name => name.replace(/#\d+$/, '');  // stehen in einer Datei mehrere Klausuren, heißt die zweite „Datei.pdf#2“
export const klausuren = K => Object.entries(K?.klausuren || {}).filter(([, k]) => k.aufgaben?.length).map(([datei, k]) => ({ datei, ...k }))
  .sort((x, y) => (y.wann || '').localeCompare(x.wann || '') || x.name.localeCompare(y.name, 'de', { numeric: true }));
export const laeuft = (k, heute) => !!k.laeuft && k.laeuft >= heute;  // eine Abgabe, deren Frist noch nicht vorbei ist: Die löst hier niemand
// Von selbst gelöst werden die neuesten Klausuren, zusammen höchstens so viele Aufgaben: Eine Sammlung mit zwanzig Terminen soll nicht das ganze Kontingent kosten. Den Rest löst, wer darum bittet (alle)
const VON_SELBST = 40;
export function klausurDran(K, heute) {
  const aus = []; let n = 0;
  for (const x of Object.values(K.klausuren || {}).filter(x => !laeuft(x, heute)).sort((x, y) => (y.wann || '').localeCompare(x.wann || ''))) {
    aus.push(...(x.alle ? x.aufgaben : !n ? x.aufgaben.slice(0, VON_SELBST) : n + x.aufgaben.length <= VON_SELBST ? x.aufgaben : []).map(a => ({ ...a, x })));
    n += x.aufgaben.length;  // auch wenn sie extra gelöst wird: Sonst rückte dafür eine andere nach
  }
  return aus;
}
// Kamen Folien dazu, heißt ein Thema oft anders. A.von weiß, welche Aufgaben beim letzten Mal zu welchem Thema gehörten: Ein neues Thema übernimmt von den alten seiner Aufgaben, was man konnte.
// Wurden mehrere zu einem, gilt das schwächste, und war eines davon nie geübt, höchstens einmal richtig: Sonst hieße es „bestanden“, ohne dass es stimmt
export function umziehen(K, A) {
  const war = new Map(), von = {}, neu = new Map(), t = {};
  for (const [key, ids] of Object.entries(A.von || {})) for (const id of ids) war.set(id, [...war.get(id) || [], key]);
  for (const a of alleAufgaben(K)) for (const key of a.themen) {
    (von[key] ||= []).push(a.id);
    const alt = war.get(a.id), weg = alt?.filter(x => !a.themen.includes(x));
    if (alt && !A.von[key]) neu.set(key, new Set([...neu.get(key) || [], ...weg.length ? weg : alt]));
  }
  for (const [key, alte] of neu) {
    const l = [...alte].map(x => A.t?.[x]), da = l.filter(Boolean), am = da.map(x => x.am).sort()[0];
    if (da.length && !(A.t[key]?.am >= am)) t[key] = { s: Math.min(da.length < l.length ? 1 : 3, ...da.map(x => x.s)), ok: da.every(x => x.ok), am };
  }
  A.t = { ...A.t, ...t }; A.von = von;
  return A;
}
export const alleAufgaben = K => klausuren(K).flatMap(k => k.aufgaben.map(a => ({ ...a, k })));
export const grenze = (k, A, w) => A.grenze ? { punkte: k.punkte * A.grenze / 100, von: 'du' } : k.ab ? { punkte: k.ab, von: 'klausur' } : { punkte: k.punkte * (w.grenze || 50) / 100, von: w.grenze ? 'syllabus' : 'annahme' };

// „Bestanden ab 60 %“ im Syllabus: nur, wenn genau eine Zahl in Frage kommt
export function grenzeAus(regeln) {
  const n = new Set((regeln || []).filter(r => r.was === 'Bewertung' && /bestand|besteh|positiv|genügend/i.test(r.text)).flatMap(r => [...r.text.matchAll(/(\d{2})(?:[.,]0+)?\s*(?:%|Prozent)/g)].map(m => +m[1])).filter(p => p >= 30 && p <= 85));
  return n.size === 1 ? [...n][0] : null;
}
// Ein Thema sitzt ab Stufe 2. Was in der Ausgabe verstanden ist, zählt auch, außer die letzte Antwort dazu war falsch
export const sitzt = (key, A, w) => { const t = A.t?.[key]; return t ? t.s >= 2 || t.ok && w.verstanden(key) : w.verstanden(key); };
// Eine Aufgabe zählt, wenn sie zuletzt ganz richtig war oder alle ihre Themen sitzen. War sie falsch, zählt sie erst wieder, wenn sie richtig war
export const kann = (a, A, w) => { const x = A.a?.[a.id]; return x && (!x.ok || x.ganz) ? x.ok : a.themen.length > 0 && a.themen.every(t => sitzt(t, A, w)); };
export function stand(k, A, w) {
  const je = k.aufgaben.map(a => kann(a, A, w)), punkte = k.aufgaben.reduce((s, a, i) => s + (je[i] ? a.punkte : 0), 0), ab = grenze(k, A, w).punkte;
  const strich = k.aufgaben.map((a, i) => je[i] ? 2 : a.themen.some(t => A.t?.[t]?.ok) ? 1 : 0);  // 1: das Thema war gerade richtig, noch einmal, dann zählt es
  return { je, strich, punkte, ab, fehlt: Math.max(0, ab - punkte), bestanden: punkte >= ab - 1e-9 };
}

// Was reicht: Themen, mit denen man jede dieser Klausuren bestanden hätte. Gierig das, was je Minute am meisten bringt, danach fliegt raus, was es doch nicht braucht.
// Es ist damit nicht bewiesen die kleinste Menge, aber sie reicht. Aufgaben ohne Thema kann niemand lernen: Bleibt deshalb eine Klausur offen, ist ganz false
export function reicht(K, A, w) {
  const ks = klausuren(K).map(k => ({ st: stand(k, A, w), offen: k.aufgaben.filter(a => !kann(a, A, w) && a.themen.length).map(a => {
    const fehlt = a.themen.filter(t => !sitzt(t, A, w)); return { punkte: a.punkte, fehlt: fehlt.length ? fehlt : a.themen }; }) })).filter(k => !k.st.bestanden);
  const bringt = (k, da) => k.offen.reduce((s, a) => s + (a.fehlt.every(t => da.has(t)) ? a.punkte : 0), 0), geschafft = da => ks.filter(k => bringt(k, da) >= k.st.fehlt - 1e-9).length;
  const buendel = [...new Map(ks.flatMap(k => k.offen.map(a => [[...a.fehlt].sort().join('\n'), a.fehlt]))).values()], da = new Set(), wert = m => ks.reduce((s, k) => s + Math.min(k.st.fehlt, bringt(k, m)), 0);
  for (let vorher = 0; geschafft(da) < ks.length;) {
    let best = null;
    for (const b of buendel) {
      const neu = b.filter(t => !da.has(t));
      if (!neu.length) continue;
      const mehr = (wert(new Set([...da, ...neu])) - vorher) / neu.reduce((s, t) => s + (w.minuten(t) || 6), 0);
      if (mehr > (best?.mehr || 0)) best = { neu, mehr };
    }
    if (!best) break;
    best.neu.forEach(t => da.add(t)); vorher = wert(da);
  }
  const ganz = geschafft(da) === ks.length, ziel = geschafft(da);
  for (const t of [...da].reverse()) { const ohne = new Set(da); ohne.delete(t); if (geschafft(ohne) >= ziel && (ganz || wert(ohne) >= wert(da) - 1e-9)) da.delete(t); }
  return { themen: [...da], ganz, offen: ks.length };
}

// Dieselbe Aufgabe in einer anderen Klausur, oft nur mit anderen Zahlen: gleiche Wortpaare, Ziffern zählen nicht
const paare = a => { const z = tWorte([a.vorspann, a.text, ...(a.optionen || [])].filter(Boolean).join(' ')).filter(x => !/\d/.test(x)); return new Set(z.slice(1).map((x, i) => z[i] + ' ' + x)); };
export function gleiche(K) {
  const l = alleAufgaben(K).map(a => ({ a, p: paare(a) })).filter(x => x.p.size >= 5), aus = new Map();
  for (const [i, x] of l.entries()) for (const y of l.slice(i + 1)) {
    if (x.a.k.datei === y.a.k.datei) continue;
    let n = 0; for (const p of x.p) n += y.p.has(p);
    if (n / (x.p.size + y.p.size - n) < 0.55) continue;
    aus.set(x.a.id, [...aus.get(x.a.id) || [], y.a]); aus.set(y.a.id, [...aus.get(y.a.id) || [], x.a]);
  }
  return aus;
}

// Muster: Thema mal Klausur, das Ergiebigste zuerst. Zählt eine Aufgabe zu zwei Themen, stehen ihre Punkte bei beiden
export const ART = { auswahl: 'zum Ankreuzen', rechnung: 'als Rechnung', offen: 'zum Erklären' };
export function muster(K, gl = gleiche(K)) {
  const ks = klausuren(K).reverse(), da = new Set(ks.flatMap(k => k.aufgaben.flatMap(a => a.themen)));  // älteste zuerst, wie man eine Zeile liest
  return { klausuren: ks, zeilen: (K.themen || []).filter(t => da.has(t.key)).map(({ key, name }) => {
    const je = ks.map(k => k.aufgaben.filter(a => a.themen.includes(key)).map(a => ({ ...a, k }))), alle = je.flat(), punkte = je.map(l => l.reduce((s, a) => s + a.punkte, 0));
    return { key, name, je: punkte, aufgaben: alle, in: je.filter(l => l.length).length, punkte: punkte.reduce((s, x) => s + x, 0), saetze: saetze(ks, je, alle, gl) };
  }).sort((x, y) => y.in - x.in || y.punkte - x.punkte) };
}
const zahl = n => String(Math.round(n * 10) / 10).replace('.', ',');
function saetze(ks, je, alle, gl) {  // nur, was in den Klausuren steht, nie eine Vorhersage
  const n = ks.length, mit = je.filter(l => l.length), aus = [], p = mit.map(l => l.reduce((s, a) => s + a.punkte, 0)), min = Math.min(...p), max = Math.max(...p);
  if (n > 1) aus.push(mit.length === n ? `Kam in jeder der ${n} Klausuren dran.` : mit.length === 1 ? `Kam in einer von ${n} Klausuren dran, ${ks[je.findIndex(l => l.length)].name}.` : `Kam in ${mit.length} von ${n} Klausuren dran, zuletzt ${ks[je.findLastIndex(l => l.length)].name}.`);
  if (mit.length > 1 && alle.some(a => a.punkte !== 1)) aus.push(min === max ? `Jedes Mal ${zahl(min)} ${min === 1 ? 'Punkt' : 'Punkte'}.` : `Zwischen ${zahl(min)} und ${zahl(max)} Punkte.`);
  const arten = [...new Set(alle.map(a => a.art))];
  if (mit.length > 1 && arten.length === 1) aus.push(`Immer ${ART[arten[0]]}.`);
  else if (mit.length > 2 && arten.length === 2) {  // hat es gewechselt? Alle früheren so, alle späteren anders
    const folge = mit.map(l => new Set(l.map(a => a.art))), i = folge.findIndex(s => s.size > 1 || !s.has([...folge[0]][0]));
    if (i > 0 && folge[0].size === 1 && folge.slice(i).every(s => s.size === 1 && [...s][0] !== [...folge[0]][0])) aus.push(`Früher ${ART[[...folge[0]][0]]}, seit ${ks[je.findIndex(l => l === mit[i])].name} ${ART[[...folge[i]][0]]}.`);
  }
  const mal = Math.max(0, ...alle.map(a => new Set((gl.get(a.id) || []).map(b => b.k.datei)).size + 1));
  if (mal > 1) aus.push(`Eine Aufgabe kam ${mal}-mal fast wortgleich.`);
  return aus;
}

// Schritte, die man selbst findet: erst nur den letzten, dann die hintere Hälfte, dann alle
export const stufe = (a, A) => a.themen.length ? Math.min(...a.themen.map(t => A.t?.[t]?.s || 0)) : A.a?.[a.id]?.ok ? 2 : 0;
export const eigene = (a, A) => { const n = a.schritte?.length || 0, s = stufe(a, A); return s >= 2 ? n : s ? Math.ceil(n / 2) : Math.min(1, n); };
export const loesbar = a => a.sicher !== 'unsicher' && a.schritte?.length > 0 && (a.art !== 'auswahl' || a.richtig?.length > 0);
export function werten(A, a, ok, ganz, am) {  // ganz: ohne vorgemachte Schritte
  A.a ||= {}; A.t ||= {};
  A.a[a.id] = { ok, ganz: ok && ganz, am, n: (A.a[a.id]?.n || 0) + 1 };
  for (const k of a.themen) { const s = A.t[k]?.s || 0; A.t[k] = { s: ok ? Math.min(3, s + 1) : Math.max(0, s - 1), ok, am }; }
  return A;
}
// Die nächsten Aufgaben: die Themen, die reichen, in dieser Reihenfolge, je Thema zuerst zum Ankreuzen; dann, was zuletzt falsch war, dann der Rest
export function naechste(K, A, w, n = 3, nur = null) {
  const gl = gleiche(K), alle = alleAufgaben(K).filter(a => loesbar(a) && (!nur || a.themen.includes(nur))), offen = alle.filter(a => !kann(a, A, w)), weg = nur ? [nur] : reicht(K, A, w).themen, aus = [];
  const rang = a => { const i = weg.findIndex(t => a.themen.includes(t)); return i < 0 ? weg.length + (A.a?.[a.id] ? 0 : 1) : i; };
  const zuletzt = a => A.a?.[a.id]?.am || '';
  const l = (offen.length ? offen : alle).map((a, i) => ({ a, i })).sort((x, y) => rang(x.a) - rang(y.a) || (x.a.art !== 'auswahl') - (y.a.art !== 'auswahl') || zuletzt(x.a).localeCompare(zuletzt(y.a)) || x.i - y.i);
  for (const { a } of l) { if (aus.length >= n) break; if (!aus.some(b => gl.get(b.id)?.some(c => c.id === a.id))) aus.push(a); }
  return aus;
}
// „Worum geht es?“: das Thema der Aufgabe und zwei andere, am liebsten solche, die in derselben Klausur drankamen. Ohne drei Themen keine Frage
export function erkennen(a, K, wuerfel = Math.random) {
  const andere = (K.themen || []).filter(t => !a.themen.includes(t.key)), hier = new Set(a.k?.aufgaben.flatMap(b => b.themen));
  if (!a.themen.length || andere.length < 2) return null;
  const l = andere.map(t => ({ t, r: wuerfel() - (hier.has(t.key) ? 1 : 0) })).sort((x, y) => x.r - y.r).slice(0, 2).map(x => x.t);
  l.splice(Math.floor(wuerfel() * 3), 0, K.themen.find(t => t.key === a.themen[0]));
  return l;
}
// Zwei Ergebnisse sind dasselbe, wenn sie auf 0,3 % passen oder nur gerundet wurde (2,3 für 2,28); 0,05 und 5 % auch, 5 und 500 nicht
const nah = (x, y, spiel) => Math.abs(x - y) <= Math.max(Math.abs(x) * spiel, Math.min(0.51 / 10 ** (String(y).split('.')[1]?.length || 0), x ? Math.abs(x) * 0.05 : 0.01));
export const zahlGleich = (x, y, spiel = 0.003) => [y, ...Math.min(Math.abs(x), Math.abs(y)) < 1 ? [y * 100, y / 100] : []].some(z => nah(x, z, spiel));
// Was jemand hinschreibt, gegen das Ergebnis: „1.234,5“, „z = −1,5“, „25 %“, „1/4“. null: keine Zahl. „1.234“ kann beides heißen, dann genügt eines
export function zahlPasst(s, soll) {
  const t = String(s).split('=').at(-1).replace(/[−–]/g, '-').replace(/(\d)[\s'’](?=\d{3}(?!\d))/g, '$1'), m = t.match(/-?\d[\d.,]*/), nenner = m && t.slice(m.index + m[0].length).match(/^\s*\/\s*(\d[\d.,]*)/);
  if (!m) return null;
  const lesen = z => { z = z.replace(/[.,]+$/, ''); const i = Math.max(z.lastIndexOf('.'), z.lastIndexOf(',')), ganz = z.replace(/[.,]/g, ''); if (i < 0) return [+z];
    const komma = +`${z.slice(0, i).replace(/[.,]/g, '')}.${z.slice(i + 1)}`; return /^-?\d{1,3}([.,]\d{3})+$/.test(z) ? [+ganz, ...z.match(/[.,]/g).length === 1 ? [komma] : []] : [komma]; };
  return lesen(m[0]).some(x => (nenner ? lesen(nenner[1]) : [1]).some(n => n && zahlGleich(soll, x / n)));
}
export function mischen(lokal, fern) {  // zwei Geräte: je Aufgabe und Thema gilt die spätere Antwort
  for (const [f, x] of Object.entries(fern)) {
    const l = lokal[f] ??= x;
    if (l === x) continue;
    l.grenze ??= x.grenze ?? null; if (x.von) l.von ??= x.von;
    for (const w of ['a', 't']) for (const [k, y] of Object.entries(x[w] || {})) if (!(((l[w] ||= {})[k]?.am || '') >= y.am)) l[w][k] = y;
    for (const p of x.proben || []) if (!(l.proben ||= []).some(q => q.am === p.am)) l.proben.push(p);
  }
}
