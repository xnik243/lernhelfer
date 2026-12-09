// Bausteine des Präsentations-Erstellers (server/folien.mjs). Die KI liefert je Folie nur Inhalt als JSON (Art + Felder), dieser Code setzt
// daraus die Folie im Hausstil des Pitches (/presentation/): die Aussage als Überschrift oben links, darunter ein Beleg, Diagramme aus den
// Daten gezeichnet, feste Klickschritte je Art. Seit 09.12.2026, vorher schrieb die KI HTML und CSS selbst (Ergebnis laut User „Slop“).
// Das CSS steht in spieler.html (.l-…), die drei Looks setzen nur Variablen. Alles, was von der KI kommt, wird hier escaped.

const esc = s => String(s ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x]);
const txt = (v, max) => typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim().slice(0, max) : '';
// Zahl aus JSON oder Text („2.511“, „71,5“): Punkt vor genau drei Ziffern ist ein Tausenderpunkt
const zahl = v => { const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
const rand = (v, max) => typeof v === 'string' ? v.replace(/\s+/g, ' ').slice(0, max) : '';  // Vor- und Nachsatz einer Zahl: Leerzeichen bleiben („ €“)
const liste = (a, n) => (Array.isArray(a) ? a : []).slice(0, n);

export const ARTEN = ['title', 'number', 'statement', 'evidence', 'steps', 'compare', 'chart', 'objection', 'timeline', 'list', 'photo', 'closing', 'sources'];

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

Types (fields; click steps):
- title: opening slide. headline = the talk's title as a claim or question (max 10 words); "sub": one quieter line (max 14 words). Steps: 1.
- number: one giant number that makes the point. "value" (a JSON number: 2511, 71.5), "prefix" ("+", "€ "), "suffix" (" %", " Mio."), "decimals" (0–2); headline = what the number means (max 14 words, shown under it); "punch": optional turn or question (max 10 words) with "punch_mark". Steps: number counts up with headline; punch.
- statement: one sentence alone on the stage. headline (max 14 words); "sub": optional quieter second line (max 16 words). Steps: headline; sub.
- evidence: 1–3 concrete pieces of proof side by side (cases, documents, findings, examples). "cards": [{"label": "where/who/when, max 4 words", "value": "optional short figure, max 7 characters", "text": "the finding, max 14 words", "foot": "optional bold takeaway under the card, max 6 words", "highlight": false}], "punch": optional closing line (max 10 words). Steps: headline; one card per click; punch.
- steps: a process, mechanism or chain of effects in 3–4 steps. "steps": [{"title": "max 4 words", "text": "max 14 words"}]. Steps: headline; one step per click.
- compare: two sides (before/after, theory/reality, pro/contra). "left" and "right": {"title": "max 4 words", "points": ["2–3 points, max 6 words each"]}, "highlight": "right", "left" or "none", "verdict": optional (max 12 words). Steps: headline; left; right; verdict.
- chart: data or an economic mechanism, drawn by the engine from your data, with "note": the takeaway beside the chart (max 16 words). "chart" is one of:
  · {"kind": "market", "x_label": "", "y_label": "", "supply_label": "", "demand_label": "", "cap": {"kind": "max", "label": ""}, "gap_label": "", "dwl_label": ""}: schematic supply and demand. Optional "cap": a price ceiling ("max") or floor ("min") with the shortage or surplus it creates ("gap_label") and optionally the deadweight loss ("dwl_label"). Instead of "cap" optionally "shift": {"curve": "demand" or "supply", "dir": "right" or "left", "label": ""}. Labels max 14 characters, in the deck's language. Steps: curves; equilibrium; cap or shift; shortage/surplus and loss.
  · {"kind": "bars", "unit": "%", "items": [{"label": "max 3 words", "value": 12.5, "highlight": true}]}: 2–7 comparable values; highlight the one that matters. Steps: headline; bars and note.
  · {"kind": "line", "unit": "€/m²", "x": ["2015", "2016"], "series": [{"name": "", "values": [8.1, 8.6]}], "point": {"index": 1, "text": "max 5 words"}}: a development over time, 1–2 series, max 12 points; "point" marks the moment that matters. Steps: axes; line; point and note.
  Bars and line only with real numbers from the notes or the research (or numbers you are certain of), with "source". Without data use market (schematic) or another type.
- objection: a doubt the audience has, or a myth, then the answer. "quote": the objection as people say it (max 14 words), "who": optional attribution, "lead": optional short bridge ("Stimmt. Aber:"), headline = the answer (max 12 words). Steps: quote; answer.
- timeline: 3–6 dated events. "events": [{"when": "max 10 characters", "what": "max 8 words", "highlight": false}]. Steps: headline; events one after another.
- list: 2–4 short takeaways or demands. "items": ["max 7 words each"]. Steps: headline; one item per click.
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
    case 'closing': Object.assign(o, { old: txt(s.old, 40), thanks: txt(s.thanks, 24), sub: txt(s.sub, 70) }); break;
    case 'sources': o.items = liste(s.items, 12).map(x => txt(x, 220)).filter(Boolean); break;
  }
  if (!o.headline) o.headline = txt(s.title || s.quote || (o.items || [])[0], 160) || '…';
  return o;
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
const GRAFIK = { market: markt, bars: balken, line: linie };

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
    return `${kopf(s)}<div class="rumpf"><div class="seiten">${seite(s.left, 0)}${seite(s.right, 1)}</div>${s.verdict ? `<p class="punch" data-s="3">${esc(s.verdict)}</p>` : ''}</div>`;
  },
  chart: (s, sp) => {
    const g = GRAFIK[s.chart.kind](s.chart, sp), letzte = Math.max(1, ...[...g.matchAll(/data-s="(\d+)"/g)].map(m => +m[1]));
    return `${kopf(s)}<div class="rumpf${s.note ? '' : ' ohne'}"><div class="grafik">${g}</div>${s.note ? `<p class="randnotiz" data-s="${letzte}" style="--d:.8s">${esc(s.note)}</p>` : ''}</div>`;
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
  return `<section class="folie l l-${s.type} f-${name}" data-titel="${esc((s.headline || s.quote || '').slice(0, 90))}" data-zeit="${s.seconds}">${innen}${
    s.source ? `<p class="quelle">${esc(s.source)}</p>` : ''}<aside class="notiz" data-technik="${esc(s.technique)}">${skript}</aside></section>`;
}

/* ---------- Drei Looks: derselbe Hausstil, nur Variablen ---------- */
const RAHMEN = farbe => `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Cpath d='M1 5.8L37.8 4.5M35.6 1.2L35.1 38.4M38.6 35.4L2.2 35.9M4.4 38.8L5.1 1.6' fill='none' stroke='%23${farbe}' stroke-width='2.1' stroke-linecap='round'/%3E%3C/svg%3E")`;
export const THEMEN = [
  { name: 'Papier', name_de: 'Papier & Marker', name_en: 'Paper & marker', fonts: { display: 'Archivo' },
    pitch_de: 'Wie dein Pitch: helles Papier mit Punktraster, gelber Marker auf dem Wort, das zählt. Am Beamer am sichersten.',
    pitch_en: 'Like your pitch: light paper with a dot grid, a yellow marker on the word that matters. The safest choice on a projector.',
    palette: ['#fbfbf9', '#121212', '#ffe93a', '#2446c8'], css: '' },
  { name: 'Kreide', name_de: 'Kreide', name_en: 'Chalk', fonts: { display: 'Archivo' },
    pitch_de: 'Dunkler Grund wie eine Tafel, goldener Marker. Ruhig und konzentriert, am stärksten in abgedunkelten Räumen.',
    pitch_en: 'A dark ground like a blackboard with a golden marker. Calm and focused, strongest in a darkened room.',
    palette: ['#151515', '#ebe7df', '#d9c48f'],
    css: `:root{--papier:#151515;--papier-2:#202020;--tinte:#ebe7df;--text-2:#b3aea5;--text-3:#948f87;--linie:rgb(235 231 223 / .16);--punkt:rgb(233 230 223 / .07);--akzent:#d9c48f;--signal:#ff8f80;--balken:rgb(235 231 223 / .24);--blau-hauch:rgb(217 196 143 / .12);--marker:var(--marker-gold);--rahmen:var(--rahmen-hell);--rahmen-2:var(--rahmen-hell);--rahmen-blau:${RAHMEN('d9c48f')}}` },
  { name: 'Buch', name_de: 'Fachbuch', name_en: 'Textbook', fonts: { display: 'Source Serif 4', text: 'Archivo' },
    pitch_de: 'Überschriften in einer Serifenschrift wie in einem guten Lehrbuch, ein warmer Rostton als Akzent.',
    pitch_en: 'Serif headlines like a good textbook, a warm rust tone as the accent.',
    palette: ['#fbfbf9', '#121212', '#fde68a', '#9a3412'],
    css: `:root{--titel-schrift:var(--serif);--titel-gewicht:600;--titel-breite:100%;--akzent:#9a3412;--blau-hauch:rgb(154 52 18 / .08);--rahmen-blau:${RAHMEN('9a3412')};--marker:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 20' preserveAspectRatio='none'%3E%3Cpath d='M1.2 3.6C18 2.4 36 3.4 55 2.6S86 3.3 99 2.2L99.6 17.4C82 18.6 63 17.1 44 18S12 17.2.4 18.3Z' fill='%23fde68a'/%3E%3C/svg%3E")}` },
];
