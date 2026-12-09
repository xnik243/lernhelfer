// Bausteine des Präsentations-Erstellers (server/folien.mjs). Die KI liefert je Folie nur Inhalt als JSON (Art + Felder), dieser Code setzt
// daraus die Folie im Hausstil des Pitches (/presentation/): die Aussage als Überschrift oben links, darunter ein Beleg, Diagramme aus den
// Daten gezeichnet, feste Klickschritte je Art. Seit 09.12.2026, vorher schrieb die KI HTML und CSS selbst (Ergebnis laut User „Slop“).
// Das CSS steht in spieler.html (.l-…), Looks (lookCss) setzen nur Variablen und wenige Regeln, Aufbau-Varianten sind Klassen v-…. Alles, was von der KI kommt, wird hier escaped.

const esc = s => String(s ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x]);
const txt = (v, max) => typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim().slice(0, max) : '';
// Zahl aus JSON oder Text („2.511“, „71,5“): Punkt vor genau drei Ziffern ist ein Tausenderpunkt
const zahl = v => { const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
const rand = (v, max) => typeof v === 'string' ? v.replace(/\s+/g, ' ').slice(0, max) : '';  // Vor- und Nachsatz einer Zahl: Leerzeichen bleiben („ €“)
const liste = (a, n) => (Array.isArray(a) ? a : []).slice(0, n);

export const ARTEN = ['title', 'number', 'statement', 'evidence', 'steps', 'compare', 'chart', 'matrix', 'cycle', 'flow', 'formula', 'objection', 'timeline', 'list', 'photo', 'closing', 'sources'];
// Aufbau-Varianten je Art (die erste ist der Standard). Die KI wählt, layoutsVerteilen sorgt für Abwechslung: Nachbarn derselben Art nie gleich
export const LAYOUTS = { title: ['links', 'mitte', 'unten'], statement: ['links', 'mitte', 'unten'], number: ['mitte', 'links', 'oben'], evidence: ['karten', 'zeilen', 'fokus'],
  steps: ['reihe', 'treppe', 'liste'], compare: ['seiten', 'zeilen', 'wandel'], chart: ['rechts', 'unten'], list: ['nummern', 'raster'], timeline: ['quer', 'senkrecht'], objection: ['gestapelt', 'geteilt'] };

// Für das Modell: was es je Art liefern darf (Englisch wie alle Prompts; Texte auf den Folien in der Sprache des Decks)
export const KATALOG = `<slide_types>
Every slide is one JSON object. The studio's engine renders it in the house style (fixed type scale, spacing, colours and animation); you only decide content and type.
Shared fields:
- "type": one of the types below.
- "headline": the slide's claim as one full sentence, shown big. Max about 12 words. Never a topic label ("Definition", "Folgen", "Fazit").
- "mark": optional, 1–3 words copied exactly from the headline: the one thing the highlighter marks. At most one per slide; leave it out when nothing stands out.
- "kicker": optional, 1–4 words above the headline, for the topic on the opening slide or a chapter (e.g. "Teil 2 · Folgen"). Leave it out on most slides.
- "source": optional short source of the numbers on this slide ("Destatis 2024"), shown small at the bottom.
- "script": what the speaker says, one paragraph per click step in order (paragraph 1 = when the slide appears). Spoken sentences, 2–4 per paragraph, delivery cues in parentheses.
- "technique": the rhetorical technique; "seconds": speaking time.
- "layout": optional composition of the type (options below; the first is the default). Vary it: a deck where every evidence slide looks the same is dull. Never the same type and layout on two neighbouring slides.

Types (fields; click steps):
- title: opening slide. headline = the talk's title as a claim or question (max 10 words); "sub": one quieter line (max 14 words). Layouts: links, mitte (centred), unten (title low on the stage like a book cover). Steps: 1.
- number: one giant number that makes the point. "value" (a JSON number: 2511, 71.5), "prefix" ("+", "€ "), "suffix" (" %", " Mio."), "decimals" (0–2); headline = what the number means (max 14 words, shown under it); "punch": optional turn or question (max 10 words) with "punch_mark". Layouts: mitte, links (number left, meaning right), oben (number top left, meaning under it). Steps: number counts up with headline; punch.
- statement: one sentence alone on the stage. headline (max 14 words); "sub": optional quieter second line (max 16 words). Layouts: links, mitte, unten. Steps: headline; sub.
- evidence: 1–3 concrete pieces of proof side by side (cases, documents, findings, examples). "cards": [{"label": "where/who/when, max 4 words", "value": "optional short figure, max 7 characters", "text": "the finding, max 14 words", "foot": "optional bold takeaway under the card, max 6 words", "highlight": false}], "punch": optional closing line (max 10 words). Layouts: karten (cards side by side), zeilen (one row per proof like a table, good for three proofs with figures), fokus (the highlighted card big, the others small beside it; 2–3 cards with one highlight). Steps: headline; one card per click; punch.
- steps: a process, mechanism or chain of effects in 3–4 steps. "steps": [{"title": "max 4 words", "text": "max 14 words"}]. Layouts: reihe (cards in a row), treppe (rising like stairs: escalation, growth), liste (numbered rows). Steps: headline; one step per click.
- compare: two sides (before/after, theory/reality, pro/contra). "left" and "right": {"title": "max 4 words", "points": ["2–3 points, max 6 words each"]}, "highlight": "right", "left" or "none", "verdict": optional (max 12 words). Layouts: seiten (two cards), zeilen (two columns with row lines, no frames), wandel (before → after with an arrow: for a change over time). Steps: headline; left; right; verdict.
- chart: data or an economic mechanism, drawn by the engine from your data, with "note": the takeaway beside the chart (max 16 words). "chart" is one of:
  · {"kind": "market", "x_label": "", "y_label": "", "supply_label": "", "demand_label": "", "cap": {"kind": "max", "label": ""}, "gap_label": "", "dwl_label": ""}: schematic supply and demand. Optional "cap": a price ceiling ("max") or floor ("min") with the shortage or surplus it creates ("gap_label") and optionally the deadweight loss ("dwl_label"). Instead of "cap" optionally "shift": {"curve": "demand" or "supply", "dir": "right" or "left", "label": ""}. Labels max 14 characters, in the deck's language. Steps: curves; equilibrium; cap or shift; shortage/surplus and loss.
  · {"kind": "bars", "unit": "%", "items": [{"label": "max 3 words", "value": 12.5, "highlight": true}]}: 2–7 comparable values; highlight the one that matters. Steps: headline; bars and note.
  · {"kind": "line", "unit": "€/m²", "x": ["2015", "2016"], "series": [{"name": "", "values": [8.1, 8.6]}], "point": {"index": 1, "text": "max 5 words"}}: a development over time, 1–2 series, max 12 points; "point" marks the moment that matters. Steps: axes; line; point and note.
  · {"kind": "share", "value": 23, "total": 100, "unit": "%", "label": "max 30 characters"}: a part of a whole, drawn as 100 dots ("23 of 100 households"). Steps: headline; dots fill.
  · {"kind": "scale", "left": "max 2 words", "right": "max 2 words", "min": 0, "max": 100, "items": [{"label": "max 3 words", "value": 62, "highlight": true}]}: 1–5 positions on a spectrum between two poles. Steps: headline; positions.
  Layouts: rechts (note beside the chart), unten (chart full width, note under it).
  Bars, line, share and scale only with real numbers from the notes or the research (or numbers you are certain of), with "source". Without data use market (schematic) or another type.
- matrix: a 2×2 matrix (portfolio, positioning, two criteria). "x" and "y": {"label": "max 3 words", "low": "max 2 words", "high": "max 2 words"}; "cells": exactly 4 [{"title": "max 4 words", "text": "max 10 words", "highlight": false}] in the order top left, top right, bottom left, bottom right (top = high y, right = high x). Steps: headline and axes; one cell per click.
- cycle: a loop that feeds itself (cycle, vicious circle, flywheel). "stations": 3–5 [{"title": "max 3 words", "text": "optional, max 8 words"}], "center": optional name of the loop (max 3 words). Steps: headline; one station per click, the loop closes with the last.
- flow: one cause and its 2–3 consequences, or one decision and its branches. "from": {"title": "max 4 words", "text": "optional, max 10 words"}, "to": 2–3 [{"title": "max 4 words", "text": "max 10 words", "highlight": false}]. Steps: headline; cause; one branch per click.
- formula: a formula and what its parts mean. "formula": {"left": "ε", "top": "Δq in %", "bottom": "Δp in %"} for a fraction, or {"left": "BIP", "right": "C + I + G + (X − M)"}; max 24 characters per part, plain text with Unicode symbols (Δ, ε, ×, −, ², √), never LaTeX. "terms": 1–5 [{"symbol": "C", "meaning": "max 6 words"}]. Steps: headline; formula; terms.
- objection: a doubt the audience has, or a myth, then the answer. "quote": the objection as people say it (max 14 words), "who": optional attribution, "lead": optional short bridge ("Stimmt. Aber:"), headline = the answer (max 12 words). Layouts: gestapelt (quote above the answer), geteilt (quote left, answer right). Steps: quote; answer.
- timeline: 3–6 dated events. "events": [{"when": "max 10 characters", "what": "max 8 words", "highlight": false}]. Layouts: quer (horizontal), senkrecht (vertical, for longer texts). Steps: headline; events one after another.
- list: 2–4 short takeaways or demands. "items": ["max 7 words each"]. Layouts: nummern (big numbered lines), raster (two columns). Steps: headline; one item per click.
- photo: an uploaded image, only on the slide <uploaded_images> assigns it to. "image": its number, "caption": what it shows and why it matters (max 16 words), "side": "left" or "right". Steps: headline; image.
- closing: the last word. headline = the one sentence to remember (max 12 words); "old": optional, the belief or number the talk overturned (max 3 words, shown and then struck through); "thanks": e.g. "Danke."; "sub": e.g. "Fragen?". Steps: old; strike and headline; thanks.
- sources: the sources. headline e.g. "Quellen"; "items": ["Author or organisation (year): title"]. Steps: 1.
</slide_types>`;

/* ---------- Was ankommt, wird zurechtgestutzt: unbekannte Art oder fehlender Inhalt wird eine Aussage-Folie ---------- */
function diagrammPruefen(c) {
  if (!c || typeof c !== 'object') return null;
  if (c.kind === 'market') {
    const o = { kind: 'market', x_label: txt(c.x_label, 16), y_label: txt(c.y_label, 16), supply_label: txt(c.supply_label, 14), demand_label: txt(c.demand_label, 14),
      gap_label: txt(c.gap_label, 22), dwl_label: txt(c.dwl_label, 18) };
    if (['max', 'min'].includes(c.cap?.kind)) o.cap = { kind: c.cap.kind, label: txt(c.cap.label, 18) };
    else if (['demand', 'supply'].includes(c.shift?.curve)) o.shift = { curve: c.shift.curve, dir: c.shift.dir === 'left' ? 'left' : 'right', label: txt(c.shift.label, 14) };
    return o;
  }
  if (c.kind === 'bars') {
    const items = liste(c.items, 7).map(x => ({ label: txt(x?.label, 26), value: zahl(x?.value), highlight: !!x?.highlight })).filter(x => x.label && x.value != null);
    return items.length >= 2 ? { kind: 'bars', unit: txt(c.unit, 10), items } : null;
  }
  if (c.kind === 'line') {
    const x = liste(c.x, 12).map(v => txt(v, 10));
    const series = liste(c.series, 2).map(s => ({ name: txt(s?.name, 14), values: x.map((_, k) => zahl(s?.values?.[k])) })).filter(s => s.values.filter(v => v != null).length >= 2);
    if (x.length < 2 || !series.length) return null;
    const i = Math.round(zahl(c.point?.index) ?? -1);
    return { kind: 'line', unit: txt(c.unit, 10), x, series, point: i >= 0 && i < x.length && series[0].values[i] != null ? { index: i, text: txt(c.point.text, 40) } : null };
  }
  if (c.kind === 'share') {
    const v = zahl(c.value), t = zahl(c.total) || 100;
    return v != null && v >= 0 && v <= t ? { kind: 'share', value: v, total: t, unit: txt(c.unit, 10), label: txt(c.label, 60) } : null;
  }
  if (c.kind === 'scale') {
    const lo = zahl(c.min) ?? 0, hi = zahl(c.max) ?? 100;
    const items = liste(c.items, 5).map(x => ({ label: txt(x?.label, 26), value: zahl(x?.value), highlight: !!x?.highlight })).filter(x => x.label && x.value != null && x.value >= lo && x.value <= hi);
    return hi > lo && items.length ? { kind: 'scale', left: txt(c.left, 22), right: txt(c.right, 22), min: lo, max: hi, items } : null;
  }
  return null;
}
export function pruefen(s, bilder = []) {
  s = s && typeof s === 'object' ? s : {};
  const o = { type: ARTEN.includes(s.type) ? s.type : 'statement', headline: txt(s.headline, 160), mark: txt(s.mark, 60), kicker: txt(s.kicker, 40), source: txt(s.source, 160),
    script: (Array.isArray(s.script) ? s.script : [s.script]).map(p => txt(p, 1200)).filter(Boolean).slice(0, 8), technique: txt(s.technique, 100),
    seconds: Math.min(300, Math.max(5, Math.round(zahl(s.seconds) || 30))) };
  const aus = () => { o.type = 'statement'; o.sub = txt(s.sub || s.note || s.caption, 180); };
  switch (o.type) {
    case 'title': case 'statement': o.sub = txt(s.sub, 180); break;
    case 'number':
      Object.assign(o, { value: zahl(s.value), prefix: rand(s.prefix, 6), suffix: rand(s.suffix, 14), decimals: Math.min(2, Math.max(0, Math.round(zahl(s.decimals) || 0))), punch: txt(s.punch, 140), punch_mark: txt(s.punch_mark, 60) });
      if (o.value == null) aus(); break;
    case 'evidence':
      o.cards = liste(s.cards, 3).map(c => ({ label: txt(c?.label, 50), value: txt(c?.value, 12), text: txt(c?.text, 160), foot: txt(c?.foot, 70), highlight: !!c?.highlight })).filter(c => c.text || c.value);
      o.punch = txt(s.punch, 140);
      if (!o.cards.length) aus(); break;
    case 'steps':
      o.steps = liste(s.steps, 4).map(x => ({ title: txt(x?.title, 50), text: txt(x?.text, 130) })).filter(x => x.title);
      if (o.steps.length < 2) aus(); break;
    case 'compare': {
      const seite = x => ({ title: txt(x?.title, 50), points: liste(x?.points, 3).map(p => txt(p, 80)).filter(Boolean) });
      Object.assign(o, { left: seite(s.left), right: seite(s.right), highlight: ['left', 'right', 'none'].includes(s.highlight) ? s.highlight : 'right', verdict: txt(s.verdict, 140) });
      if (!o.left.title || !o.right.title) aus(); break;
    }
    case 'chart': o.chart = diagrammPruefen(s.chart); o.note = txt(s.note, 160); if (!o.chart) aus(); break;
    case 'objection': Object.assign(o, { quote: txt(s.quote, 180), who: txt(s.who, 70), lead: txt(s.lead, 90) }); if (!o.quote) aus(); break;
    case 'timeline':
      o.events = liste(s.events, 6).map(e => ({ when: txt(e?.when, 14), what: txt(e?.what, 90), highlight: !!e?.highlight })).filter(e => e.when);
      if (o.events.length < 2) aus(); break;
    case 'list': o.items = liste(s.items, 4).map(x => txt(x, 70)).filter(Boolean); if (!o.items.length) aus(); break;
    case 'photo':
      Object.assign(o, { image: Math.round(zahl(s.image) || 0), caption: txt(s.caption, 180), side: s.side === 'right' ? 'right' : 'left' });
      if (!bilder[o.image - 1]) aus(); break;
    case 'matrix': {
      const ax = a => ({ label: txt(a?.label, 30), low: txt(a?.low, 20), high: txt(a?.high, 20) });
      Object.assign(o, { x: ax(s.x), y: ax(s.y), cells: liste(s.cells, 4).map(c => ({ title: txt(c?.title, 50), text: txt(c?.text, 110), highlight: !!c?.highlight })) });
      if (o.cells.length !== 4 || o.cells.some(c => !c.title)) aus(); break;
    }
    case 'cycle':
      o.stations = liste(s.stations, 5).map(x => ({ title: txt(x?.title, 40), text: txt(x?.text, 90) })).filter(x => x.title); o.center = txt(s.center, 40);
      if (o.stations.length < 3) aus(); break;
    case 'flow':
      o.from = { title: txt(s.from?.title, 50), text: txt(s.from?.text, 110) };
      o.to = liste(s.to, 3).map(x => ({ title: txt(x?.title, 50), text: txt(x?.text, 110), highlight: !!x?.highlight })).filter(x => x.title);
      if (!o.from.title || o.to.length < 2) aus(); break;
    case 'formula': {
      const f = s.formula && typeof s.formula === 'object' ? s.formula : {};
      o.formula = { left: txt(f.left, 30), top: txt(f.top, 30), bottom: txt(f.bottom, 30), right: txt(f.right, 44) };
      if (!o.formula.top || !o.formula.bottom) o.formula.top = o.formula.bottom = '';
      o.terms = liste(s.terms, 5).map(t => ({ symbol: txt(t?.symbol, 12), meaning: txt(t?.meaning, 70) })).filter(t => t.symbol && t.meaning);
      if (!o.formula.top && !o.formula.right) aus(); break;
    }
    case 'closing': Object.assign(o, { old: txt(s.old, 40), thanks: txt(s.thanks, 24), sub: txt(s.sub, 70) }); break;
    case 'sources': o.items = liste(s.items, 12).map(x => txt(x, 220)).filter(Boolean); break;
  }
  if (!o.headline) o.headline = txt(s.title || s.quote || (o.items || [])[0], 160) || '…';
  if (LAYOUTS[o.type]?.includes(s.layout)) o.layout = s.layout;
  if (o.layout === 'fokus' && (o.cards.length < 2 || !o.cards.some(c => c.highlight))) o.layout = 'karten';
  return o;
}
// ganzes Deck: fehlende Varianten reihum (die seltenste zuerst), Nachbarn derselben Art nie im selben Aufbau
export function layoutsVerteilen(slides) {
  const zahl = {};
  slides.forEach((s, i) => {
    const v = LAYOUTS[s.type]; if (!v) return;
    const z = zahl[s.type] ||= Object.fromEntries(v.map(x => [x, 0])), vor = slides[i - 1];
    const frei = v.filter(x => !(vor?.type === s.type && (vor.layout || v[0]) === x) && !(x === 'fokus' && (s.cards.length < 2 || !s.cards.some(c => c.highlight))));
    if (!s.layout || !frei.includes(s.layout)) s.layout = frei.sort((a, b) => z[a] - z[b])[0] || v[0];
    z[s.layout]++;
  });
  return slides;
}

/* ---------- Setzen ---------- */
const gr = (t, a, b) => t.length > b ? ' s' : t.length > a ? ' m' : '';  // lange Texte eine oder zwei Stufen kleiner
const mk = (t, m) => { const h = esc(t), x = esc(m); return x && h.includes(x) ? h.replace(x, () => `<span class="mark">${x}</span>`) : h; };
const kicker = (s, attr = '') => s.kicker ? `<p class="kicker"${attr}>${esc(s.kicker)}</p>` : '';
const kopf = s => `<header class="kopf" data-s="0">${kicker(s)}<h2 class="titel${gr(s.headline, 52, 80)}">${mk(s.headline, s.mark)}</h2></header>`;
const n0 = (v, sp, d) => v.toLocaleString(sp === 'en' ? 'en-US' : 'de-DE', d == null ? { maximumFractionDigits: 2 } : { minimumFractionDigits: d, maximumFractionDigits: d });
const mitEinheit = (t, u, sp) => !u ? t : sp === 'en' && /^(%|x)$/.test(u) ? t + u : t + ' ' + u;
const T = (x, y, t, a = 'start', k = '') => `<text x="${Math.round(x)}" y="${Math.round(y)}" text-anchor="${a}"${k ? ` class="${k}"` : ''}>${t}</text>`;  // t ist schon escaped
const tief = t => `<tspan class="tief" dy="6">${t}</tspan>`;
const PFEIL = '<svg class="pfeil zeichne" viewBox="0 0 40 24" aria-hidden="true" style="--d:.15s;--zd:.5s"><path pathLength="1" d="M3 12.5C13 11 24 13.4 35 12M28 5.5L35.5 12L28 18.5"/></svg>';

// Angebot und Nachfrage, schematisch: N(x) fällt, A(x) steigt, Gleichgewicht bei (470, 235). Alle Beschriftungen haben feste, geprüfte Plätze.
function markt(c, sp) {
  const en = sp === 'en';
  const L = { x: esc(c.x_label || (en ? 'Quantity' : 'Menge')), y: esc(c.y_label || (en ? 'Price' : 'Preis')), a: esc(c.supply_label || (en ? 'Supply' : 'Angebot')), n: esc(c.demand_label || (en ? 'Demand' : 'Nachfrage')) };
  const iA = en ? 'S' : 'A', iN = en ? 'D' : 'N';
  const N = (x, d = 0) => 70 + (x - 140 - d) / 2, A = (x, d = 0) => 400 - (x - 140 - d) / 2;
  const gerade = (f, d, von, bis, k = 'k') => `<path pathLength="1" class="${k}" d="M${von} ${f(von, d)}L${bis} ${f(bis, d)}"/>`;
  const gg = (x, y, p, q) => `<path class="h" d="M80 ${y}H${x}V430"/>${T(66, y + 8, p, 'end')}${T(x, 462, q, 'middle')}<circle class="punkt" cx="${x}" cy="${y}" r="9"/>`;
  let o = `<svg class="g" viewBox="0 0 1000 480" aria-hidden="true">`
    + `<g class="zeichne" data-s="0" style="--d:.5s"><path pathLength="1" class="ax" d="M80 20V430H912"/><path pathLength="1" class="ax" d="M72 32L80 18L88 32M900 422L914 430L900 438"/>${gerade(N, 0, 140, 800)}${gerade(A, 0, 140, 800)}</g>`
    + `<g data-s="0" class="still" style="--d:1.2s">${T(96, 34, L.y)}${T(912, 462, L.x, 'end')}${T(812, 76, L.a)}${T(812, 405, L.n)}</g>`
    + `<g data-s="1" class="still">${gg(470, 235, c.shift ? 'p' + tief(0) : 'p*', c.shift ? 'q' + tief(0) : 'q*')}</g>`;
  if (c.cap) {
    const max = c.cap.kind === 'max', y = max ? 320 : 150, qa = max ? 300 : 640, qn = max ? 640 : 300;
    const name = esc(c.cap.label || (max ? (en ? 'Price ceiling' : 'Höchstpreis') : (en ? 'Price floor' : 'Mindestpreis')));
    const luecke = esc(c.gap_label || (max ? (en ? 'Shortage' : 'Knappheit') : (en ? 'Surplus' : 'Überschuss')));
    o += `<g data-s="2" class="zeichne"><path pathLength="1" class="eingriff" d="M80 ${y}H860"/>${T(860, max ? y - 14 : y + 30, name, 'end', 'akz stark')}</g>`
      + `<g data-s="3" class="zeichne">${c.dwl_label ? `<polygon class="dwl" points="300,320 300,150 470,235"/>${T(290, max ? 200 : 282, esc(c.dwl_label), 'end', 'sig')}` : ''}`
      + `<path class="h" d="M${qa} ${y}V430M${qn} ${y}V430"/>${T(qa, 462, 'q' + tief(iA), 'middle')}${T(qn, 462, 'q' + tief(iN), 'middle')}`
      + `<path pathLength="1" class="luecke" d="${max ? 'M300 338V350H640V338' : 'M300 132V120H640V132'}"/>${T(470, max ? 384 : 104, luecke, 'middle', 'sig')}</g>`;
  } else if (c.shift) {
    const nach = c.shift.curve === 'demand', d = c.shift.dir === 'left' ? -100 : 100, f = nach ? N : A, sg = Math.sign(d);
    const ex = 470 + d / 2, ey = N(ex, nach ? d : 0), von = Math.max(140, 140 + d), bis = Math.min(800 + d, 820);
    const [lx, ly, la] = { 'demand:right': [832, 366, 'start'], 'demand:left': [690, 425, 'end'], 'supply:right': [832, 116, 'start'], 'supply:left': [680, 58, 'end'] }[c.shift.curve + ':' + c.shift.dir];
    const ax = nach ? 300 : 640, z = ax + d - sg * 14;  // Pfeil auf Höhe 150 von der alten zur neuen Kurve
    o += `<g data-s="2" class="zeichne">${gerade(f, d, von, bis, 'k neu')}<path pathLength="1" class="pf" d="M${ax + sg * 12} 150H${z}M${z - sg * 10} 142L${z} 150L${z - sg * 10} 158"/>`
      + `${T(lx, ly, esc(c.shift.label) || (nach ? L.n : L.a) + '′', la, 'akz stark')}${gg(ex, ey, 'p' + tief(1), 'q' + tief(1))}</g>`;
  }
  return o + '</svg>';
}
function balken(c, sp) {
  const n = c.items.length, zeile = Math.min(104, 450 / n), H = Math.round(n * zeile + 10), w = c.items.map(x => x.value);
  const lo = Math.min(0, ...w), hi = Math.max(0, ...w), B = 500, x0 = 320 + (hi === lo ? 0 : -lo / (hi - lo) * B), sx = v => hi === lo ? 0 : v / (hi - lo) * B;
  return `<svg class="g" viewBox="0 0 1000 ${H}" aria-hidden="true"><g data-s="1" data-stagger="110">${c.items.map((x, k) => {
    const my = 5 + k * zeile + zeile / 2, h = zeile * .58, bx = Math.min(x0, x0 + sx(x.value)), bw = Math.max(3, Math.abs(sx(x.value)));
    return `<g>${T(300, my + 8, esc(x.label), 'end', x.highlight ? 'stark' : '')}<rect class="b${x.highlight ? ' hi' : ''}${x.value < 0 ? ' neg' : ''}" x="${Math.round(bx)}" y="${Math.round(my - h / 2)}" width="${Math.round(bw)}" height="${Math.round(h)}" rx="3"/>`
      + `${T(x.value < 0 ? x0 + 12 : bx + bw + 14, my + 9, esc(mitEinheit(n0(x.value, sp), c.unit, sp)), 'start', 'wert' + (x.highlight ? ' akz' : ''))}</g>`;
  }).join('')}</g>${lo < 0 ? `<path class="ax" d="M${Math.round(x0)} 0V${H}"/>` : ''}</svg>`;
}
const rund = x => { const e = 10 ** Math.floor(Math.log10(x)), m = x / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * e; };
function linie(c, sp) {
  const n = c.x.length, X = k => 110 + k * 690 / (n - 1), alle = c.series.flatMap(s => s.values).filter(v => v != null);
  let lo = Math.min(...alle), hi = Math.max(...alle); if (lo >= 0 && lo < hi * .5) lo = 0;
  const st = rund((hi - lo) / 3 || Math.abs(hi) || 1), a = Math.floor(lo / st) * st, b = Math.max(a + st, Math.ceil(hi / st) * st), Y = v => 400 - (v - a) / (b - a) * 360;
  let raster = '';
  for (let t = a; t <= b + st / 2; t += st) raster += `<path class="gl" d="M110 ${Y(t)}H800"/>${T(96, Y(t) + 8, esc(n0(Math.round(t * 1e6) / 1e6, sp)), 'end')}`;
  const zeigen = new Set(n <= 8 ? c.x.keys() : [0, n - 1, c.point?.index, ...[...c.x.keys()].filter(k => k % Math.ceil(n / 6) === 0)]);
  const pfad = v => v.map((y, k) => y == null ? '' : `${k && v[k - 1] != null ? 'L' : 'M'}${Math.round(X(k))} ${Math.round(Y(y))}`).join('');
  const enden = c.series.map((s, k) => { const i = s.values.findLastIndex(v => v != null); return { k, y: Y(s.values[i]) + 8, name: s.name }; }).sort((p, q) => p.y - q.y);
  if (enden.length === 2 && enden[1].y - enden[0].y < 30) { const m = (enden[0].y + enden[1].y) / 2; enden[0].y = m - 15; enden[1].y = m + 15; }
  let o = `<svg class="g" viewBox="0 0 1000 480" aria-hidden="true"><g data-s="0" class="still">${raster}${c.unit ? T(96, 24, esc(c.unit), 'end', 'leise') : ''}${
    c.x.map((x, k) => zeigen.has(k) ? T(X(k), 440, esc(x), 'middle') : '').join('')}</g>`
    + `<g data-s="1" class="zeichne" style="--zd:1.6s">${c.series.map((s, k) => `<path pathLength="1" class="k${k ? ' zwei' : ''}" d="${pfad(s.values)}"/>`).join('')}${
      enden.filter(e => e.name).map(e => T(812, e.y, esc(e.name), 'start', e.k ? 'leise' : 'stark')).join('')}</g>`;
  if (c.point) {
    const x = Math.round(X(c.point.index)), y = Math.round(Y(c.series[0].values[c.point.index]));  // Markierung über die ganze Höhe, Text darüber: liegt nie auf einer Linie
    o += `<g data-s="2" class="still"><path class="h" d="M${x} 40V400"/><circle class="punkt akz" cx="${x}" cy="${y}" r="10"/>${c.point.text ? T(Math.min(760, Math.max(240, x)), 24, esc(c.point.text), 'middle', 'akz stark') : ''}</g>`;
  }
  return o + '</svg>';
}
// Teil eines Ganzen als 100 Punkte, gefüllt Zeile für Zeile; daneben die Zahl groß
function anteil(c, sp) {
  const n = Math.round(c.value / c.total * 100), P = k => [70 + (k % 10) * 44, 40 + Math.floor(k / 10) * 44];
  const zeilen = c.label.split(' ').reduce((z, w) => { const l = z.at(-1); if (l && (l + ' ' + w).length <= 20) z[z.length - 1] = l + ' ' + w; else z.push(w); return z; }, []).slice(0, 3);
  return `<svg class="g" viewBox="0 0 1000 480" aria-hidden="true"><g data-s="0" class="still">${Array.from({ length: 100 }, (_, k) => `<circle class="leer" cx="${P(k)[0]}" cy="${P(k)[1]}" r="15"/>`).join('')}</g>`
    + `<g data-s="1" class="still voll">${Array.from({ length: n }, (_, k) => `<circle cx="${P(k)[0]}" cy="${P(k)[1]}" r="15" style="--i:${k}"/>`).join('')}</g>`
    + `<g data-s="1" class="still" style="--d:.3s">${T(560, 250, esc(mitEinheit(n0(c.value, sp), c.unit.trim(), sp)), 'start', 'gross akz')}${
      zeilen.map((z, k) => T(566, 312 + k * 38, esc(z), 'start', k ? '' : 'stark')).join('')}</g></svg>`;
}
// Spektrum zwischen zwei Polen, Positionen darauf; nahe Beschriftungen weichen nach oben aus
function skala(c, sp) {
  const X = v => 90 + (v - c.min) / (c.max - c.min) * 820, it = [...c.items].sort((a, b) => a.value - b.value);
  let o = `<svg class="g" viewBox="0 0 1000 480" aria-hidden="true"><g data-s="0" class="zeichne"><path pathLength="1" class="ax" d="M90 300H910M90 284V316M910 284V316"/></g>`
    + `<g data-s="0" class="still" style="--d:.5s">${T(90, 358, esc(c.left), 'start', 'stark')}${T(910, 358, esc(c.right), 'end', 'stark')}</g><g data-s="1" class="still" data-stagger="160">`;
  const da = [];  // gesetzte Beschriftungen: keine überlappt eine andere, keine Hilfslinie läuft durch eine Beschriftung
  for (const x of it) {
    const px = X(x.value), w = x.label.length * (x.highlight ? 14.5 : 13.5) + 16, a = px < 180 ? 'start' : px > 820 ? 'end' : 'middle';
    const l = a === 'start' ? px - 8 : a === 'end' ? px - w + 8 : px - w / 2, r = l + w;
    const frei = st => da.every(d => d.st === st ? d.r < l || d.l > r : d.st < st ? !(d.l < px && px < d.r) : !(l < d.px && d.px < r));
    const stufe = [0, 1, 2, 3].find(frei) ?? 3, y = 240 - stufe * 58; da.push({ st: stufe, l, r, px });
    o += `<g><path class="h" d="M${Math.round(px)} ${y + 12}V300"/><circle class="punkt${x.highlight ? ' akz' : ''}" cx="${Math.round(px)}" cy="300" r="${x.highlight ? 13 : 10}"/>${T(px, y, esc(x.label), a, x.highlight ? 'akz stark' : '')}</g>`;
  }
  return o + '</g></svg>';
}
const GRAFIK = { market: markt, bars: balken, line: linie, share: anteil, scale: skala };
const SPITZE = '<svg class="spitze" viewBox="0 0 14 22" aria-hidden="true"><path d="M2 2L12 11L2 20"/></svg>';
const PFEIL_GROSS = '<svg class="wandel-pfeil zeichne" data-s="2" viewBox="0 0 90 40" aria-hidden="true" style="--zd:.6s"><path pathLength="1" d="M4 21C28 18 52 22 82 20M70 8L84 20L70 32"/></svg>';
// Formeln: einzelne Buchstaben kursiv wie im Lehrbuch, alles in Computer Modern
const formel = t => esc(t).replace(/(^|[^\p{L}])([A-Za-zα-ωϕ])(?![\p{L}])/gu, '$1<i>$2</i>');

const BAU = {
  title: s => `<div class="mitte">${kicker(s, ' data-s="0"')}<h1 class="titel gross${gr(s.headline, 36, 64)}" data-s="0">${mk(s.headline, s.mark)}</h1>${s.sub ? `<p class="sub" data-s="0" style="--d:.5s">${esc(s.sub)}</p>` : ''}</div>`,
  number: (s, sp) => {
    const voll = s.prefix + n0(s.value, sp, s.decimals) + s.suffix;
    return `<div class="mitte">${kicker(s, ' data-s="0"')}<div class="riesig wert pop${voll.length > 7 ? ' s' : voll.length > 5 ? ' m' : ''}" data-s="0" data-zahl="${s.value}" data-vor="${esc(s.prefix)}" data-nach="${esc(s.suffix)}" data-komma="${s.decimals}" data-dauer="2200">${esc(voll)}</div>`
      + `<p class="bedeutung${gr(s.headline, 60, 90)}" data-s="0" style="--d:.6s">${mk(s.headline, s.mark)}</p>${s.punch ? `<p class="punch" data-s="1">${mk(s.punch, s.punch_mark)}</p>` : ''}</div>`;
  },
  statement: s => `<div class="mitte">${kicker(s, ' data-s="0"')}<h2 class="satz${gr(s.headline, 50, 80)}" data-s="0">${mk(s.headline, s.mark)}</h2>${s.sub ? `<p class="sub" data-s="1">${esc(s.sub)}</p>` : ''}</div>`,
  evidence: s => `${kopf(s)}<div class="rumpf"><div class="karten${s.cards.length === 1 ? ' eins' : ''}" style="--n:${s.cards.length}">${s.cards.map((c, k) =>
    `<div class="beleg${c.highlight ? ' hi' : ''}" data-s="${k + 1}"><div class="blatt rahmen${k % 2 ? ' b' : ''}${c.highlight ? ' blau' : ''}">${c.label ? `<p class="etikett-zeile">${esc(c.label)}</p>` : ''}${
      c.value ? `<p class="riesig wert">${esc(c.value)}</p>` : ''}${c.text ? `<p class="text">${esc(c.text)}</p>` : ''}</div>${c.foot ? `<p class="unter">${esc(c.foot)}</p>` : ''}</div>`).join('')}</div>${
    s.punch ? `<p class="punch" data-s="${s.cards.length + 1}">${esc(s.punch)}</p>` : ''}</div>`,
  steps: s => `${kopf(s)}<div class="rumpf"><ol class="weg" style="--n:${s.steps.length}">${s.steps.map((x, k) =>
    `<li class="stufe rahmen${k % 2 ? ' b' : ''}" data-s="${k + 1}">${k ? PFEIL : ''}<span class="nr">${k + 1}</span><h3>${esc(x.title)}</h3>${x.text ? `<p>${esc(x.text)}</p>` : ''}</li>`).join('')}</ol></div>`,
  compare: s => {
    const seite = (x, k) => `<div class="seite rahmen${k ? ' b rechts' : ' links'}${s.highlight === (k ? 'right' : 'left') ? ' hi blau' : ''}" data-s="${k + 1}"><h3>${esc(x.title)}</h3>${
      x.points.length ? `<ul>${x.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}</div>`;
    return `${kopf(s)}<div class="rumpf"><div class="seiten">${seite(s.left, 0)}${s.layout === 'wandel' ? PFEIL_GROSS : ''}${seite(s.right, 1)}</div>${s.verdict ? `<p class="punch" data-s="3">${esc(s.verdict)}</p>` : ''}</div>`;
  },
  chart: (s, sp) => {
    const g = GRAFIK[s.chart.kind](s.chart, sp), letzte = Math.max(1, ...[...g.matchAll(/data-s="(\d+)"/g)].map(m => +m[1]));
    return `${kopf(s)}<div class="rumpf${s.note ? '' : ' ohne'}"><div class="grafik">${g}</div>${s.note ? `<p class="randnotiz" data-s="${letzte}" style="--d:.8s">${esc(s.note)}</p>` : ''}</div>`;
  },
  matrix: s => {
    const ach = (a, k) => `<p class="ach ach-${k}"><span>${esc(a.low)}</span><b>${esc(a.label)}</b><span>${esc(a.high)}</span></p>`;
    return `${kopf(s)}<div class="rumpf"><div class="matrix">${ach(s.y, 'y')}<div class="felder">${s.cells.map((c, k) =>
      `<div class="feld${c.highlight ? ' hi' : ''}" data-s="${k + 1}"><h3>${esc(c.title)}</h3>${c.text ? `<p>${esc(c.text)}</p>` : ''}</div>`).join('')}</div>${ach(s.x, 'x')}</div></div>`;
  },
  cycle: s => {  // Ellipse 1240 × 470, Stationen darauf; die Bögen lassen um jede Station 24° frei und enden in einer Spitze
    const n = s.stations.length, g = 24 * Math.PI / 180, th = k => -Math.PI / 2 + 2 * Math.PI * k / n;
    const unten = Math.max(...s.stations.map((_, k) => Math.sin(th(k)))), rx = 470, ry = 350 / (1 + unten), cx = 620, cy = 60 + ry;  // oberste Station bei 60, unterste bei 410: füllt die Bühne bei 3, 4 und 5
    const P = t => [cx + rx * Math.cos(t), cy + ry * Math.sin(t)], r1 = v => Math.round(v * 10) / 10;
    const bogen = k => {
      const a = th(k) + g, b = th(k + 1) - g, [x1, y1] = P(a), [x2, y2] = P(b), tx = -rx * Math.sin(b), ty = ry * Math.cos(b), l = Math.hypot(tx, ty), ux = tx / l, uy = ty / l;
      const sp = (w) => [x2 - 18 * ux + w * 10 * -uy, y2 - 18 * uy + w * 10 * ux].map(r1).join(' ');
      return `<g class="zeichne" data-s="${Math.min(k + 2, n)}" style="--d:.1s"><path pathLength="1" d="M${r1(x1)} ${r1(y1)}A${rx} ${ry} 0 0 1 ${r1(x2)} ${r1(y2)}"/><path pathLength="1" d="M${sp(1)}L${r1(x2)} ${r1(y2)}L${sp(-1)}"/></g>`;
    };
    return `${kopf(s)}<div class="rumpf"><div class="kreis"><svg class="boegen" viewBox="0 0 1240 470" aria-hidden="true">${s.stations.map((_, k) => bogen(k)).join('')}</svg>${
      s.center ? `<p class="mittelpunkt" data-s="0" style="--d:.5s">${esc(s.center)}</p>` : ''}${s.stations.map((x, k) => { const [px, py] = P(th(k));
      return `<div class="station" data-s="${k + 1}" style="left:${Math.round(px)}px;top:${Math.round(py)}px"><h3>${esc(x.title)}</h3>${x.text ? `<p>${esc(x.text)}</p>` : ''}</div>`; }).join('')}</div></div>`;
  },
  flow: s => {
    const n = s.to.length, Y = k => Math.round((k + .5) / n * 1000) / 10;
    return `${kopf(s)}<div class="rumpf"><div class="fluss" style="--n:${n}"><div class="ursache rahmen" data-s="1"><h3>${esc(s.from.title)}</h3>${s.from.text ? `<p>${esc(s.from.text)}</p>` : ''}</div>`
      + `<svg class="aeste" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${s.to.map((_, k) => `<g class="still" data-s="${k + 2}"><path d="M0 50C55 50 45 ${Y(k)} 94 ${Y(k)}"/></g>`).join('')}</svg>`
      + `<div class="folgen">${s.to.map((x, k) => `<div class="folge rahmen${k % 2 ? ' b' : ''}${x.highlight ? ' blau hi' : ''}" data-s="${k + 2}" style="--d:.35s">${SPITZE}<h3>${esc(x.title)}</h3>${x.text ? `<p>${esc(x.text)}</p>` : ''}</div>`).join('')}</div></div></div>`;
  },
  formula: s => {
    const f = s.formula, lang = [f.left, f.top || f.right, f.bottom].join('').length;
    return `${kopf(s)}<div class="rumpf"><div class="formel${lang > 40 ? ' s' : lang > 26 ? ' m' : ''}" data-s="1">${f.left ? `<span>${formel(f.left)}</span><span class="gleich">=</span>` : ''}${
      f.top ? `<span class="bruch"><span>${formel(f.top)}</span><span>${formel(f.bottom)}</span></span>` : `<span>${formel(f.right)}</span>`}</div>${
      s.terms.length ? `<dl class="terme" data-s="2" data-stagger="140">${s.terms.map(t => `<div><dt>${formel(t.symbol)}</dt><dd>${esc(t.meaning)}</dd></div>`).join('')}</dl>` : ''}</div>`;
  },
  objection: s => `<div class="mitte">${kicker(s, ' data-s="0"')}<blockquote class="zitat${gr(s.quote, 60, 95)}" data-s="0">${esc(s.quote)}</blockquote>${
    s.who ? `<p class="wer" data-s="0" style="--d:.4s">${esc(s.who)}</p>` : ''}<div class="antwort" data-s="1">${s.lead ? `<p class="vorweg">${esc(s.lead)}</p>` : ''}<p class="gegen${gr(s.headline, 50, 80)}">${mk(s.headline, s.mark)}</p></div></div>`,
  timeline: s => `${kopf(s)}<div class="rumpf"><ol class="zeit${s.events.length > 4 ? ' eng' : ''}" style="--n:${s.events.length}" data-s="1" data-stagger="220" data-ab=".35">${s.events.map(e =>
    `<li class="ereignis${e.highlight ? ' hi' : ''}"><span class="wann">${esc(e.when)}</span><i></i><span class="was">${esc(e.what)}</span></li>`).join('')}</ol></div>`,
  list: s => `${kopf(s)}<div class="rumpf"><ol class="punkte${s.items.length > 3 ? ' eng' : ''}">${s.items.map((x, k) =>
    `<li data-s="${k + 1}"><span class="nr">${String(k + 1).padStart(2, '0')}</span><span>${esc(x)}</span></li>`).join('')}</ol></div>`,
  photo: (s, sp, bilder) => {  // so groß, wie das Foto am Beamer scharf bleibt (max aus folien.mjs), nie größer als der Platz
    const b = bilder[s.image - 1], k = Math.min(Math.min(820, b.max[0]) / b.w, Math.min(470, b.max[1]) / b.h);
    return `${kopf(s)}<div class="rumpf${s.side === 'right' ? ' rechts' : ''}"><div class="bild rahmen" data-s="1" style="width:${Math.round(b.w * k)}px;height:${Math.round(b.h * k)}px;background-image:var(--bild-${s.image})"></div>${
      s.caption ? `<p class="bildtext" data-s="1" style="--d:.45s">${esc(s.caption)}</p>` : ''}</div>`;
  },
  closing: (s, sp) => {
    const a = s.old ? 1 : 0;
    return `<div class="stapel">${s.old ? `<p class="alt" data-s="0">${esc(s.old)}<svg class="zeichne" data-s="1" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true" style="--zd:.7s"><path pathLength="1" d="M2 12C30 8 62 13 98 7"/></svg></p>` : ''}`
      + `<p class="satz${gr(s.headline, 50, 80)}" data-s="${a}">${mk(s.headline, s.mark)}</p></div><div class="danke" data-s="${a + 1}"><h2>${esc(s.thanks || (sp === 'en' ? 'Thank you.' : 'Danke.'))}</h2>${s.sub ? `<p>${esc(s.sub)}</p>` : ''}</div>`;
  },
  sources: s => `${kopf(s)}<div class="rumpf"><ol class="quellen-liste${s.items.length > 5 ? ' zwei' : ''}">${s.items.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>`,
};

// s: geprüfte Folie (pruefen), name: Klassenname f-NAME, bilder: [{w, h, max: [w, h]}] der hochgeladenen Bilder
export function rendern(s, name, { sprache = 'de', bilder = [] } = {}) {
  const innen = (BAU[s.type] || BAU.statement)(s, sprache, bilder);
  const max = Math.max(0, ...[...innen.matchAll(/data-s="(\d+)"/g)].map(m => +m[1]));
  const skript = s.script.map((p, k) => `<p data-s="${Math.min(k, max)}">${esc(p).replace(/\(([^()]{1,160})\)/g, '<em>($1)</em>')}</p>`).join('');
  const v = s.layout || LAYOUTS[s.type]?.[0];
  return `<section class="folie l l-${s.type}${v ? ' v-' + v : ''} f-${name}" data-titel="${esc((s.headline || s.quote || '').slice(0, 90))}" data-zeit="${s.seconds}">${innen}${
    s.source ? `<p class="quelle">${esc(s.source)}</p>` : ''}<aside class="notiz" data-technik="${esc(s.technique)}">${skript}</aside></section>`;
}

/* ---------- Look-Baukasten: fünf Achsen (Akzent, Grund, Schrift, Hervorhebung, Rahmen). Die KI wählt nur Namen,
   jede Farbe rechnet der Code aus und hält dabei die Kontraste ein (Text 4,5:1, Tinte 7:1). Gegen „alle Decks sehen gleich aus“. ---------- */
const rgb = h => { let x = String(h).replace('#', ''); if (x.length === 3) x = [...x].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16) || 0); };
const hex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
export const mische = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
const lum = h => { const [r, g, b] = rgb(h).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
export const kontrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const istHell = h => lum(h) > .18;
// so wenig wie nötig Richtung Schwarz (heller Grund) bzw. Weiß (dunkler Grund) schieben, bis der Kontrast reicht
const bis = (c, grund, min) => { const z = istHell(grund) ? '#000000' : '#ffffff'; for (let t = 0; t < 1; t += .02) { const x = mische(c, z, t); if (kontrast(x, grund) >= min) return x; } return z; };
const farbton = h => { const [r, g, b] = rgb(h).map(v => v / 255), mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  return !d ? -1 : ((mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4)) + 360) % 360; };
const tonAbstand = (a, b) => { const x = farbton(a), y = farbton(b); if (x < 0 || y < 0) return 180; const d = Math.abs(x - y); return Math.min(d, 360 - d); };
const alpha = (h, a) => `rgb(${rgb(h).join(' ')} / ${a})`;
const svg = s => `url("data:image/svg+xml,${s.replace(/</g, '%3C').replace(/>/g, '%3E').replace(/#/g, '%23')}")`;

// Akzente: von Hand am Beamer-Bild ausgesucht, Farbtöne weit auseinander. f = auf hellem Grund, d = auf dunklem; signal = zweite Farbe für Verlust und Lücke, nie derselbe Ton
export const AKZENTE = {
  koenigsblau: { de: 'Königsblau', en: 'Royal blue', f: '#2446c8', d: '#8ea2ff', marker: '#ffe93a', signal: '#c0342b' },
  nachtblau: { de: 'Nachtblau', en: 'Navy', f: '#1e3a6e', d: '#9db4e0', marker: '#fde68a', signal: '#c2410c' },
  petrol: { de: 'Petrol', en: 'Petrol', f: '#0e6f7a', d: '#5cc3cc', marker: '#a9e5dc', signal: '#c0342b' },
  tanne: { de: 'Tanne', en: 'Fir', f: '#1d6b4a', d: '#72cfa0', marker: '#c8eca0', signal: '#b42318' },
  moos: { de: 'Moos', en: 'Moss', f: '#56661a', d: '#c2d36a', marker: '#e3ec8c', signal: '#a5163f' },
  ocker: { de: 'Ocker', en: 'Ochre', f: '#8a5a00', d: '#e3b45a', marker: '#ffd98c', signal: '#1e40af' },
  rost: { de: 'Rost', en: 'Rust', f: '#9a3412', d: '#f0956a', marker: '#fde68a', signal: '#1e40af' },
  karmin: { de: 'Karmin', en: 'Carmine', f: '#a5163f', d: '#ff8aa5', marker: '#ffc6d3', signal: '#1e40af' },
  pflaume: { de: 'Pflaume', en: 'Plum', f: '#7b2d5e', d: '#e08cc0', marker: '#f2c4e0', signal: '#b45309' },
  graphit: { de: 'Schwarz & Gelb', en: 'Black & yellow', f: '#121212', d: '#ece8e0', marker: '#ffe93a', signal: '#c0342b' },
};
// eigene Farbe (aus einer hochgeladenen Vorlage): derselbe Aufbau, die Kontraste rechnet lookFarben nach
export function akzentVon(h) {
  const signal = ['#c0342b', '#1e40af', '#b45309', '#0f766e'].sort((x, y) => tonAbstand(y, h) - tonAbstand(x, h))[0];
  return { de: 'Deine Farbe', en: 'Your colour', f: h, d: mische(h, '#ffffff', .45), marker: mische(h, '#ffffff', .78), signal };
}
const akzent = k => AKZENTE[k] || (/^#[0-9a-f]{6}$/i.test(k) ? akzentVon(k) : AKZENTE.koenigsblau);
export const GRUENDE = {
  papier: { de: 'Papier mit Punktraster', en: 'paper with a dot grid', grund: () => '#fbfbf9' },
  weiss: { de: 'reines Weiß', en: 'plain white', grund: () => '#ffffff' },
  getoent: { de: 'leicht getönter Grund', en: 'a lightly tinted ground', grund: a => mische('#fbfbf9', a.f, .075) },
  dunkel: { de: 'dunkler Grund', en: 'a dark ground', grund: a => mische('#141414', a.f, .07), dunkel: true },
};
// Schriftpaare, alle selbst ausgeliefert (fonts/, SIL OFL). tg = Maßstab der Überschriften, weil Bodoni und Co. bei gleicher Größe kleiner wirken
const KURSIV = ';--kicker-schrift:var(--titel-schrift);--kicker-stil:italic;--kicker-trans:none;--kicker-sperren:0;--kicker-gewicht:500;--kicker-mass:31px';
// Bodoni: optische Größe 16 statt der Display-Schnitte, deren Haarlinien am Beamer verschwinden
export const SCHRIFTEN = {
  grotesk: { de: 'Archivo schmal', en: 'Archivo condensed', fonts: ['Archivo', 'Source Serif 4'], css: '' },
  breit: { de: 'Archivo breit', en: 'Archivo wide', fonts: ['Archivo', 'Source Serif 4'],
    css: '--titel-gewicht:720;--titel-breite:116%;--titel-sperren:-.022em;--tg:.82;--zahl-gewicht:240;--zahl-breite:100%;--zahl-sperren:-.045em;--kicker-breite:125%' },
  buch: { de: 'Source Serif', en: 'Source Serif', fonts: ['Source Serif 4', 'Archivo'],
    css: '--titel-schrift:var(--serif);--titel-gewicht:600;--titel-breite:100%;--titel-sperren:-.012em;--zahl-schrift:var(--serif);--zahl-gewicht:600;--zahl-breite:100%;--zahl-sperren:-.03em' + KURSIV },
  bodoni: { de: 'Bodoni', en: 'Bodoni', fonts: ['Bodoni Moda', 'Archivo'],
    css: '--titel-schrift:"Bodoni Moda",var(--serif);--titel-gewicht:600;--titel-breite:100%;--titel-sperren:-.018em;--tg:1.06;--zahl-schrift:"Bodoni Moda",var(--serif);--zahl-gewicht:500;--zahl-breite:100%;--zahl-sperren:-.03em;--zitat-schrift:"Bodoni Moda",var(--serif);--opsz:"opsz" 16' + KURSIV },
  humanist: { de: 'Alegreya Sans', en: 'Alegreya Sans', fonts: ['Alegreya Sans', 'Source Serif 4'],
    css: '--sans:"Alegreya Sans",system-ui,sans-serif;--titel-gewicht:800;--titel-breite:100%;--titel-sperren:-.006em;--tg:1.06;--zahl-gewicht:800;--zahl-breite:100%;--zahl-sperren:-.02em;--zitat-schrift:var(--sans);--kicker-trans:none;--kicker-sperren:0;--kicker-gewicht:800;--kicker-mass:27px' },
  latex: { de: 'Computer Modern', en: 'Computer Modern', fonts: ['CMU Serif', 'Source Serif 4'],
    css: '--titel-schrift:"CMU Serif",var(--serif);--titel-gewicht:700;--titel-breite:100%;--titel-sperren:-.006em;--tg:1.04;--zahl-schrift:"CMU Serif",var(--serif);--zahl-gewicht:400;--zahl-breite:100%;--zahl-sperren:-.02em;--zitat-schrift:"CMU Serif",var(--serif);--grafik-schrift:"CMU Serif",var(--serif);--grafik-gewicht:400' + KURSIV },
};
// Hervorhebung des einen Worts (.mark): jede kommt beim Aufdecken einmal, das ist der eine gestaltete Moment der Folie
export const HERVOR = {
  marker: { de: 'Textmarker', en: 'highlighter', css: '' },
  strich: { de: 'Unterstrich von Hand', en: 'hand-drawn underline',
    css: '.l .mark{padding:0 0 .1em;margin:0;background:var(--strich) left bottom / 0% .3em no-repeat}.l .an .mark,.l .mark.an{background-size:100% .3em}' },
  farbe: { de: 'Wort in der Akzentfarbe', en: 'word in the accent colour',
    css: '.l .mark{padding:0;margin:0;background:none;transition:color .8s var(--ease) var(--md,.35s)}.l .an .mark,.l .mark.an{color:var(--akzent)}' },
  kreis: { de: 'Wort eingekreist', en: 'word circled',
    css: '.l .mark{padding:0 .3em;margin:0 -.1em;background:var(--kreis) center / 0% 0% no-repeat;transition:background-size .75s var(--feder) var(--md,.4s)}.l .an .mark,.l .mark.an{background-size:100% 100%}' },
};
const KANTE = ['M1 5.8L37.8 4.5M35.6 1.2L35.1 38.4M38.6 35.4L2.2 35.9M4.4 38.8L5.1 1.6', 'M2.2 4.4L38.8 5.6M35.8 1.4L35.3 38.6M37.9 35.7L1.3 34.8M4.8 38.4L4.3 1.2'];
const hand = (d, c, o, w) => svg(`<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40'><path d='${d}' fill='none' stroke='${c}' stroke-opacity='${o}' stroke-width='${w}' stroke-linecap='round'/></svg>`);
export const RAHMEN_ARTEN = {
  hand: { de: 'handgezeichnete Rahmen', en: 'hand-drawn frames', css: '' },
  linie: { de: 'feine Linien', en: 'fine lines',
    css: ':root{--schief:0}.l .rahmen{border:1.5px solid var(--linie-stark);border-image:none;border-radius:3px}.l .rahmen.blau{border:2px solid var(--akzent)}' },
  flaeche: { de: 'ruhige Flächen', en: 'quiet panels',
    css: ':root{--schief:0}.l .rahmen{border:0;border-image:none;border-radius:8px;background-color:var(--flaeche)}.l .rahmen.blau{background-color:var(--blau-hauch)}' },
};

export function lookAus(x) {
  const o = x && typeof x === 'object' ? x : {}, k = (v, tab) => (tab[v] ? v : undefined);
  const a = String(o.akzent || o.accent || '').toLowerCase();
  const g = String(o.grund || o.background || '').toLowerCase();
  return { akzent: AKZENTE[a] || /^#[0-9a-f]{6}$/.test(a) ? a : undefined, grund: GRUENDE[g] || /^#[0-9a-f]{6}$/.test(g) ? g : undefined, schrift: k(o.schrift || o.font, SCHRIFTEN),
    hervor: k(o.hervor || o.highlight, HERVOR), rahmen: k(o.rahmen || o.frame, RAHMEN_ARTEN) };
}
// alle Farben eines Looks, fertig gerechnet
export function lookFarben(l) {
  const a = akzent(l.akzent), g = GRUENDE[l.grund] || GRUENDE.papier, eigen = /^#[0-9a-f]{6}$/i.test(l.grund || '');
  // Grund aus einer Vorlage: so weit aufhellen bzw. abdunkeln, dass die Tinte 9:1 erreicht (Fläche und Hauch liegen dann noch über 7:1)
  const bg = eigen ? (istHell(l.grund) ? bis(l.grund, '#121212', 9) : bis(l.grund, '#ece8e0', 9)) : g.grund(a), dunkel = eigen ? !istHell(bg) : !!g.dunkel;
  const tinte = dunkel ? '#ece8e0' : '#121212', flaeche = mische(bg, tinte, dunkel ? .07 : .045);
  // Hauch (Fläche hervorgehobener Karten) und Akzent regeln sich gegenseitig nach, bis Tinte 7:1 und Akzent 4,5:1 darauf halten
  let ak = bis(dunkel ? a.d : a.f, mische(flaeche, dunkel ? a.d : a.f, .1), 4.6), t = dunkel ? .16 : .085, hauch = mische(bg, ak, t);
  for (let i = 0; i < 12; i++) {
    if (kontrast(tinte, hauch) < 7.05) t *= .75; else if (kontrast(ak, hauch) < 4.55) ak = bis(ak, hauch, 4.7); else break;
    hauch = mische(bg, ak, t);
  }
  let marker = dunkel ? mische(bg, ak, .32) : a.marker;
  for (let m = .32; dunkel && kontrast(tinte, marker) < 4.6 && m > .1; m -= .03) marker = mische(bg, ak, m);
  if (kontrast(tinte, marker) < 4.6) marker = bis(marker, tinte, 4.6);
  return { dunkel, bg, flaeche, tinte, hauch, akzent: ak,
    text2: bis(bis(dunkel ? '#b3aea5' : '#4f535a', flaeche, 6.5), hauch, 4.6), text3: bis(bis(dunkel ? '#969188' : '#6b6f76', flaeche, 4.6), hauch, 4.6),  // auch auf hervorgehobenen Karten
    signal: bis(dunkel ? mische(a.signal, '#ffffff', .4) : a.signal, bg, 4.6), marker };
}
// Verstöße gegen die Mindestwerte; leer = in Ordnung. Läuft im Test über jede Mischung aus Akzent und Grund
export function lookPruefen(l) {
  const f = lookFarben(l), m = [];
  const soll = (n, x, y, min) => { const k = kontrast(x, y); if (k < min) m.push(`${n} ${k.toFixed(2)} < ${min}`); };
  soll('Tinte/Grund', f.tinte, f.bg, 7); soll('Text-2/Fläche', f.text2, f.flaeche, 4.5); soll('Text-3/Fläche', f.text3, f.flaeche, 4.5); soll('Text-3/Hauch', f.text3, f.hauch, 4.5); soll('Text-2/Hauch', f.text2, f.hauch, 4.5);
  soll('Akzent/Grund', f.akzent, f.bg, 4.5); soll('Akzent/Hauch', f.akzent, f.hauch, 4.5); soll('Tinte/Hauch', f.tinte, f.hauch, 7);
  soll('Signal/Grund', f.signal, f.bg, 4.5); soll('Tinte/Marker', f.tinte, f.marker, 4.5);
  if (f.akzent !== f.tinte && tonAbstand(f.akzent, f.signal) < 40) m.push('Signal zu nah am Akzent');
  return m;
}
export function lookCss(x) {
  const l = { ...LOOK0, ...x }, f = lookFarben(l), s = SCHRIFTEN[l.schrift] || SCHRIFTEN.grotesk;
  const tinteHand = f.dunkel ? [f.tinte, .5, 1.5] : [f.tinte, 1, 1.6];
  return `:root{--papier:${f.bg};--papier-2:${f.flaeche};--flaeche:${f.flaeche};--tinte:${f.tinte};--text-2:${f.text2};--text-3:${f.text3};--linie:${alpha(f.tinte, .14)};--linie-stark:${alpha(f.tinte, .3)};`
    + `--punkt:${l.grund === 'papier' ? 'rgb(24 32 56 / .17)' : f.dunkel ? alpha(f.tinte, .06) : 'transparent'};--akzent:${f.akzent};--blau:${f.akzent};--signal:${f.signal};--balken:${alpha(f.tinte, f.dunkel ? .26 : .17)};--blau-hauch:${f.hauch};`
    + `--marker:${svg(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 20' preserveAspectRatio='none'><path d='M1.2 3.6C18 2.4 36 3.4 55 2.6S86 3.3 99 2.2L99.6 17.4C82 18.6 63 17.1 44 18S12 17.2.4 18.3Z' fill='${f.marker}'/></svg>`)};`
    + `--strich:${svg(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 14' preserveAspectRatio='none'><path d='M3 9C48 4 104 12 197 5' fill='none' stroke='${f.akzent}' stroke-width='2.6' stroke-linecap='round'/></svg>`)};`
    + `--kreis:${svg(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 60' preserveAspectRatio='none'><path d='M36 9C98 3 186 9 193 29S124 54 66 52 4 39 9 25 56 6 112 7' fill='none' stroke='${f.akzent}' stroke-width='2.8' stroke-linecap='round'/></svg>`)};`
    + `--rahmen:${hand(KANTE[0], ...tinteHand)};--rahmen-2:${hand(KANTE[1], ...tinteHand)};--rahmen-blau:${hand(KANTE[0], f.akzent, 1, 2.1)};${s.css}}`
    + (HERVOR[l.hervor] || HERVOR.marker).css + (RAHMEN_ARTEN[l.rahmen] || RAHMEN_ARTEN.hand).css;
}
export const LOOK0 = { akzent: 'koenigsblau', grund: 'papier', schrift: 'grotesk', hervor: 'marker', rahmen: 'hand' };  // der Pitch
export function lookText(l, sp = 'de') {
  const t = (tab, k) => (tab[k] || {})[sp] || '', a = akzent(l.akzent), f = lookFarben(l);
  const satz = `${t(GRUENDE, l.grund) || (sp === 'en' ? 'the background of your template' : 'Grund wie deine Vorlage')}, ${t(HERVOR, l.hervor)}, ${t(RAHMEN_ARTEN, l.rahmen)}.`;
  return { name: `${t(SCHRIFTEN, l.schrift)} · ${a[sp]}`, text: satz[0].toUpperCase() + satz.slice(1), palette: [f.bg, f.tinte, f.marker, f.akzent], fonts: SCHRIFTEN[l.schrift]?.fonts || [] };
}
const zufall = seed => { let a = [...String(seed)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, a | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const zeichen = l => [l.akzent, l.grund, l.schrift, l.hervor, l.rahmen].join('|');
// drei deutlich verschiedene Looks: Wünsche der KI zuerst, Lücken per Zufall (fester Startwert), je Look andere Schrift und anderer Akzent,
// der erste (die Empfehlung) hell wie am Beamer üblich, höchstens ein dunkler, keiner wie in „ausser“
// fest: Achsen, die für alle drei gelten (eigene Vorlage: der Akzent)
export function looksVorschlagen(wunsch = [], seed = '', ausser = [], fest = {}) {
  const r = zufall(seed), eins = tab => { const k = Object.keys(tab); return k[Math.floor(r() * k.length)]; }, alt = new Set(ausser.map(zeichen)), aus = [];
  for (let v = 0; aus.length < 3 && v < 400; v++) {
    const w = v < 40 ? lookAus(wunsch[aus.length]) : {}, l = {};
    for (const [ax, tab] of [['akzent', AKZENTE], ['grund', GRUENDE], ['schrift', SCHRIFTEN], ['hervor', HERVOR], ['rahmen', RAHMEN_ARTEN]]) l[ax] = (v % 2 === 0 || ax !== 'akzent' && ax !== 'schrift' ? w[ax] : 0) || eins(tab);
    Object.assign(l, fest);
    if (aus.some(x => x.schrift === l.schrift || x.akzent === l.akzent && !fest.akzent) || alt.has(zeichen(l)) || lookPruefen(l).length) continue;
    if (l.grund === 'dunkel' && (!aus.length || aus.some(x => x.grund === 'dunkel'))) continue;
    if (aus.length === 2 && new Set([...aus, l].map(x => x.hervor)).size === 1) continue;
    aus.push(l);
  }
  return aus;
}
// Kompatibilität: alte Tests und Aufrufer, die nur den Pitch-Look brauchen
export const THEMEN = [{ ...lookText(LOOK0), css: lookCss(LOOK0) }];
