// Startseite von Lernfaul: sagt den 240 Quadraten (saal.js), welche Form sie wo annehmen, und macht Regler, Klausur und Liste bedienbar
const $ = (w, e = document) => e.querySelector(w), $$ = (w, e = document) => [...e.querySelectorAll(w)], NS = 'http://www.w3.org/2000/svg';
const el = (n, a = {}, ...k) => { const e = document.createElement(n); for (const [x, w] of Object.entries(a)) e.setAttribute(x, w); e.append(...k); return e; };
const sv = (n, a = {}) => { const e = document.createElementNS(NS, n); for (const [x, w] of Object.entries(a)) e.setAttribute(x, w); return e; };
const html = document.documentElement, S = Saal($('#plaetze')), RUHIG = S.ruhig.matches, PI = Math.PI;
const inSicht = (e, los, teil = 0.4) => new IntersectionObserver(([x], o) => { if (x.isIntersecting) { o.disconnect(); los(); } }, { threshold: teil }).observe(e);

/* ---------- Licht ---------- */
{ const k = $('.licht'), farbe = $('meta[name=theme-color]'), setzen = an => { an ? html.dataset.thema = 'dunkel' : delete html.dataset.thema; k.textContent = an ? 'Licht an' : 'Licht aus'; k.setAttribute('aria-pressed', an); farbe.content = an ? '#0e1425' : '#fcfcfa'; };
  let an = false; try { an = localStorage.getItem('thema') === 'dunkel'; } catch {} setzen(an);
  k.addEventListener('click', () => { an = !an; try { localStorage.setItem('thema', an ? 'dunkel' : 'hell'); } catch {}
    if (!document.startViewTransition || RUHIG) return setzen(an); html.dataset.schaltet = ''; document.startViewTransition(async () => { setzen(an); await new Promise(r => setTimeout(r, 40)); }).finished.finally(() => delete html.dataset.schaltet); }); }

/* ---------- 1. Hörsaal ---------- */
const MX = 500, MY = 700, sitze = REIHEN.map(p => ({ ...p, x: MX + p.r * Math.sin(p.w), y: MY - p.r * Math.cos(p.w) }));
let ICH = sitze.findIndex(s => s.reihe === 10 && s.platz === 20), woche = 1, da = RUHIG ? 1 : 0;  // da: wie viele Reihen schon sitzen
{ let samen = 5; const zufall = () => (samen = samen * 16807 % 2147483647) / 2147483647; for (const s of sitze) { const z = zufall(); s.geht = zufall() < 0.16 + 0.17 * (12 - s.reihe) / 12 ? 99 : 2 + Math.floor(z ** 1.35 * 12); } }  // vorn bleiben mehr
const saal = S.form($('#f-saal'), (i, b) => { const s = sitze[i], m = b / 1000; return [s.x * m, s.y * m, 21 * m, 21 * m, s.w]; },
  i => { const s = sitze[i], ich = i === ICH, weg = ich ? woche >= 3 : woche >= s.geht, auf = da * 13 > s.reihe; return [ich && da >= 1, 0, 1, auf && !weg ? 1 : 0, 1]; }, { tempo: 7 });
{ const svg = $('.saal-plan svg'), W = 0.873, p = (r, w) => `${(MX + r * Math.sin(w)).toFixed(1)} ${(MY - r * Math.cos(w)).toFixed(1)}`, bogen = r => `M${p(r, -W)}A${r} ${r} 0 0 1 ${p(r, W)}`;
  for (const d of [bogen(630), `M${p(126, -W)}L${p(644, -W)}`, `M${p(126, W)}L${p(644, W)}`, `${bogen(140)}M${MX - 50} 606h100M${MX - 43} 599v38M${MX + 43} 599v38M${MX - 50} 630h100`]) svg.append(sv('path', { d, pathLength: 1 })); }
{ const regler = $('#woche'), text = $('#woche-text'), platz = $('#platz-text'); let uhr, w = 1;
  const zeigen = n => { woche = w = n; regler.value = n; text.textContent = `Woche ${n}`; const s = sitze[ICH], wo = `Reihe ${s.reihe}, Platz ${s.platz}. `;
    platz.textContent = wo + (n < 3 ? 'Noch bist du da.' : n === 3 ? 'Diese Woche schaust du dir die Folien selbst an. Bestimmt.' : `Leer seit Woche 3. Lernfaul hat ${n - 2} Seiten für dich.`); saal.legen(); };
  const halt = () => clearInterval(uhr), plan = $('#f-saal');
  // Die Quadrate gehören zur Form, nicht zum Platz: Der gewählte Sitz tauscht mit dem bisherigen, so bleibt „du“ auf dem ganzen Weg dasselbe Quadrat
  plan.addEventListener('click', e => { const k = plan.getBoundingClientRect(), m = k.width / 1000, x = (e.clientX - k.left) / m, y = (e.clientY - k.top) / m, weit = s => (s.x - x) ** 2 + (s.y - y) ** 2; halt();
    const n = sitze.reduce((a, s, i) => weit(s) < weit(sitze[a]) ? i : a, 0); [sitze[n], sitze[ICH]] = [sitze[ICH], sitze[n]]; saal.legen(true); zeigen(Math.max(4, w)); });
  regler.addEventListener('input', () => { halt(); da = 1; zeigen(+regler.value); });
  if (RUHIG) zeigen(8); else { zeigen(1); let t = 0; const rein = setInterval(() => { da = Math.min(1, ++t / 13); saal.legen(); if (da < 1) return; clearInterval(rein); setTimeout(() => { uhr = setInterval(() => { zeigen(w + 1); if (w >= 8) halt(); }, 680); }, 900); }, 70); } }

/* ---------- 2. 48 Folien zu fünf Zeilen ---------- */
const folien = $('#f-folien'); for (let i = 0; i < 48; i++) folien.append(el('i'));
const marken = $$('.wichtig mark'); let zeilen = [], saeulen = [];
// Wer im Saal nebeneinander sitzt, bleibt auch danach beisammen: nach Spalten geordnet, „du“ bist eine der angestrichenen Zeilen
const nachX = sitze.map((s, i) => i).sort((a, b) => sitze[a].x - sitze[b].x), RANG = new Int16Array(PLAETZE); nachX.forEach((i, r) => RANG[i] = r);
const GELBE = [ICH, ...[31, 52, 77, 98, 121, 140, 163, 188, 207, 226, 239, 12].map(r => nachX[r]).filter(i => i !== ICH)].slice(0, 12), gelb = i => GELBE.indexOf(i);
let folienOrt = [];
S.form(folien, (i, b) => {
  if (!i) folienOrt = [...folien.children].map(e => [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight]);
  const spalten = folienOrt.findIndex(f => f[1] > 0) < 0 ? 48 : folienOrt.findIndex(f => f[1] > 0), zeilig = 48 / spalten, r = RANG[i], sp = Math.floor(r / (zeilig * 5)), re = Math.floor(r / 5) % zeilig, z = r % 5, [x, y, w, h] = folienOrt[re * spalten + sp];
  const dick = gelb(i) >= 0, lang = z ? 0.46 + ((r * 37) % 29) / 100 : 0.3 + ((r * 13) % 24) / 100, hoch = dick ? h * 0.105 : z ? Math.max(1, h * 0.022) : h * 0.06, oben = h * (z ? 0.36 + (z - 1) * 0.14 : 0.18);
  return [x + w * 0.12 + w * lang / 2, y + oben, w * lang, hoch, 0]; }, i => gelb(i) >= 0 ? [1, 0, 0, 0, 1] : [0, RANG[i] % 5 ? 0.34 : 0.85, 0, 0, 1]);

/* ---------- Eine Seite: die gelben Zeilen liegen unter dem Text, der Rest wird zur Vergessenskurve ---------- */
const EBB = [50, 29, 22, 18, 17, 14, 13, 11], kasten = $('.saeulen'); let EBB_ORT = EBB.flatMap((n, s) => Array.from({ length: n }, (_, z) => [s, z]));
const seite = S.form($('#f-seite'), (i, b) => {
  const k = seite.el.getBoundingClientRect();
  if (!i) { zeilen = marken.flatMap(m => [...m.getClientRects()].map(r => [r.left - k.left, r.top - k.top, r.width, r.height])); const c = kasten.getBoundingClientRect(); saeulen = [c.left - k.left, c.top - k.top, c.width, c.height]; }
  const g = gelb(i); if (g >= 0 && g < zeilen.length) { const [x, y, w, h] = zeilen[g]; return [x + w / 2, y + h / 2 + 1, w + 14, h + 5, 0]; }
  const n = RESTE.indexOf(i), [x, y, w, h] = saeulen, o = EBB_ORT[n]; if (!o) return [x + w / 2, y + h, 2, 2, 0];
  const breit = w / 8, je = 3, p = Math.min(h / 17.2, breit / 3.9), sp = o[1] % je, re = Math.floor(o[1] / je); return [x + o[0] * breit + (sp + 0.5) * p, y + h - (re + 0.5) * p, p * 0.7, p * 0.7, 0]; },
  i => { const g = gelb(i); return g >= 0 && g < zeilen.length ? [1, 0, 0, 0, 1] : [0, 1, 0, 0, RESTE.indexOf(i) < EBB_ORT.length && g < 0 ? 1 : 0]; });
const RESTE = nachX.filter(i => gelb(i) < 0);
inSicht($('.wichtig'), () => setTimeout(() => $('#f-seite').setAttribute('data-an', ''), RUHIG ? 0 : 500), 0.6);
$$('.antworten button').forEach(b => b.addEventListener('click', () => { $$('.antworten button').forEach(x => x.toggleAttribute('data-gewaehlt', x === b)); $('.urteil').textContent = b.hasAttribute('data-richtig') ? 'Genau. Zwei kurze Termine schlagen einen langen, und Abfragen schlägt Lesen.' : 'Fühlt sich fleißiger an, hält aber kürzer. Zwei kurze Termine schlagen einen langen.'; }));

/* ---------- 3. Vier Klausuren zu 60 Punkten. Erfundene Klausuren, echte Rechnung ---------- */
const THEMEN = [['Angebot und Nachfrage', 9], ['Elastizität', 7], ['Rente und Steuern', 11], ['Kosten und Gewinn', 12], ['Monopol', 8], ['Spieltheorie', 10], ['BIP und Inflation', 9], ['Externe Effekte', 6]];
const KLAUSUREN = [['Sommer 2025', [14, 8, 12, 0, 10, 0, 10, 6]], ['Winter 2025', [14, 0, 14, 12, 0, 10, 10, 0]], ['Sommer 2026', [10, 10, 12, 8, 12, 0, 0, 8]], ['Winter 2026', [14, 6, 10, 0, 8, 10, 12, 0]]], punkte = [0, 0, 0, 0];
const haken = d => { const s = sv('svg', { viewBox: '0 0 28 28', 'aria-hidden': 'true' }); s.append(sv('path', { class: 'stift', d, pathLength: 1 })); return s; };
{ const r = $('#f-klausur'), themen = $('.themen', r), bogen = $('.bogen', r), satz = $('.satz p', r), zeit = $('.satz small', r), an = new Set(); let leisten = [], form;
  KLAUSUREN.forEach(([n]) => bogen.append(el('div', { class: 'leiste' }, el('b', {}, n), el('small'), el('i'))));
  const rechnen = () => { let ja = 0;
    KLAUSUREN.forEach(([, p], i) => { const z = $$('.leiste', bogen)[i], n = punkte[i] = p.reduce((s, x, j) => s + (an.has(j) ? x : 0), 0), gut = n >= 30; ja += gut; $('small', z).textContent = `${n} von 60 Punkten`; if (gut !== !!$('b svg', z)) gut ? $('b', z).append(haken('M4 15C7 17 9 20 10.4 23.4C13.6 14.6 18.4 8 25.4 3')) : $('b svg', z).remove(); });
    satz.textContent = ja === 4 ? `${['', '', '', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht'][an.size]} von acht Themen. Alle vier bestanden.` : ja ? `Heute hättest du ${['', 'eine', 'zwei', 'drei'][ja]} von vier bestanden.` : an.size ? 'Noch reicht es für keine.' : 'Fang mit einem Thema an.';
    zeit.textContent = `${[...an].reduce((s, j) => s + THEMEN[j][1], 0)} Minuten Lesezeit. Beispiel mit erfundenen Klausuren.`; form?.legen(); };
  THEMEN.forEach(([n, m], j) => { const k = el('button', { type: 'button', 'aria-pressed': 'false' }, el('i', { 'aria-hidden': 'true' }), el('span', {}, n), el('small', {}, `${m} Min.`)); themen.append(k);
    k.addEventListener('click', () => { const w = !an.has(j); an[w ? 'add' : 'delete'](j); k.setAttribute('aria-pressed', w); w ? $('i', k).append(haken('M6 15.5C8.4 17.4 10 19.8 11.2 22.8C14 15 18.4 8.6 25 3.4')) : $('i', k).replaceChildren(); rechnen(); }); });
  form = S.form(r, (i, b) => { if (!i) { const k = r.getBoundingClientRect(); leisten = $$('.leiste i', r).map(e => { const c = e.getBoundingClientRect(); return [c.left - k.left, c.top - k.top, c.width, c.height]; }); }
    const n = (RANG[i] + PLAETZE - RANG[ICH]) % PLAETZE, [x, y, w, h] = leisten[Math.floor(n / 60)], p = w / 60; return [x + (n % 60 + 0.5) * p, y + h / 2, p * 0.68, h, 0]; },
    i => { const n = (RANG[i] + PLAETZE - RANG[ICH]) % PLAETZE, k = Math.floor(n / 60), voll = n % 60 < punkte[k], gut = punkte[k] >= 30; return [voll && gut, voll && !gut, voll ? 0 : 1, 0, 1]; }, { tempo: 11 });
  rechnen(); const folge = [0, 2, 4], t = i => { if (i < folge.length) { an.has(folge[i]) || $$('button', themen)[folge[i]].click(); setTimeout(t, RUHIG ? 0 : 900, i + 1); } }; inSicht(r, () => setTimeout(t, RUHIG ? 0 : 700, 0), 0.5); }  // drei Themen hakt die Seite selbst an, das vierte macht den Unterschied

/* ---------- 4. Ein Semester: 15 Wochen zu 16 Stunden ---------- */
{ const stunde = () => 15, ort = new Map(), frei = []; for (let w = 0; w < 15; w++) for (let s = 0; s < 16; s++) if (s !== stunde(w)) frei.push([w, s]);
  const du = [ICH, ...nachX.filter((i, r) => i !== ICH && r % 16 === 7)].slice(0, 15).sort((a, b) => RANG[a] - RANG[b]); du.forEach((i, w) => ort.set(i, [w, stunde(w), 1])); let n = 0; for (const i of nachX) if (!ort.has(i)) ort.set(i, frei[n++]);
  S.form($('#f-woche'), (i, b, h) => { const [w, s] = ort.get(i), p = b / 15; return [(w + 0.5) * p, (s + 0.5) * p, p * 0.62, p * 0.62, 0]; }, i => ort.get(i)[2] ? [1, 0, 1, 1, 1] : [0, 0, 1, 0, 1]); }

/* ---------- 5. Der Rest: sechs Formen für sechs Dinge ---------- */
const strecke = (n, x1, y1, x2, y2) => Array.from({ length: n }, (_, k) => [x1 + (x2 - x1) * (k + 0.5) / n, y1 + (y2 - y1) * (k + 0.5) / n]), kurve = (n, f) => Array.from({ length: n }, (_, k) => f((k + 0.5) / n));
const FORMEN = [
  // Angebot und Nachfrage, mit dem Stift gezeichnet; gelb ist der Schnittpunkt
  () => [...strecke(52, 0.1, 0.06, 0.1, 0.9), ...strecke(52, 0.1, 0.9, 0.94, 0.9), ...kurve(68, t => [0.17 + 0.7 * t, 0.16 + 0.62 * t ** 0.72]), ...kurve(67, t => [0.17 + 0.7 * t, 0.8 - 0.64 * t ** 1.35]), [0.515, 0.535, 1, 0.052]].map(([x, y, g, d]) => [x, y, d || 0.011, g ? 2 : 1]),
  // Begriffsnetz: neun Kreise, elf Wege
  () => { const K = [[0.5, 0.47, 0.105, 24, 2], [0.2, 0.23, 0.07, 13], [0.79, 0.19, 0.08, 14], [0.86, 0.55, 0.06, 11], [0.7, 0.84, 0.075, 13], [0.32, 0.85, 0.06, 11], [0.11, 0.6, 0.075, 13], [0.49, 0.1, 0.045, 9], [0.95, 0.86, 0.04, 8]], W = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [1, 6], [1, 7], [2, 7], [3, 8], [2, 3]], z = [12, 12, 12, 12, 12, 13, 11, 10, 10, 9, 11];
    return [...K.flatMap(([x, y, r, n, g]) => kurve(n, t => [x + r * Math.cos(t * 2 * PI), y + r * Math.sin(t * 2 * PI), g ? 0.024 : 0.018, g || 0, t * 2 * PI])), ...W.flatMap(([a, b], j) => { const [A, B] = [K[a], K[b]], l = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / l, (B[1] - A[1]) / l]; return strecke(z[j], A[0] + u[0] * (A[2] + 0.014), A[1] + u[1] * (A[2] + 0.014), B[0] - u[0] * (B[2] + 0.014), B[1] - u[1] * (B[2] + 0.014)).map(p => [...p, 0.0065, 1]); })]; },
  // Drei Karten zu 80
  () => [0, 1, 2].flatMap(k => { const x = 0.11 + k * 0.09, y = 0.33 - k * 0.09 + 0.02, b = 0.6, h = 0.38; return [...strecke(25, x, y, x + b, y), ...strecke(15, x + b, y, x + b, y + h), ...strecke(25, x + b, y + h, x, y + h), ...strecke(15, x, y + h, x, y)].map(p => [...p, k === 2 ? 0.0165 : 0.0105, k === 2 ? 2 : 1]); }).map(([x, y, d, g]) => [x, y + 0.13, d, g]),
  // Eine Tonspur: 48 Spalten, zusammen 240
  () => { const h = Array.from({ length: 48 }, (_, k) => 1 + Math.round(8 * Math.abs(Math.sin(k * 0.55) * Math.sin(k * 0.21 + 0.4)) + 1.2 * Math.abs(Math.sin(k * 2.3)))); let s = h.reduce((a, b) => a + b); for (let k = 0; s !== 240; k = (k + 7) % 48) if (s < 240) { h[k]++; s++; } else if (h[k] > 1) { h[k]--; s--; } return h.flatMap((n, k) => Array.from({ length: n }, (_, j) => [0.03 + k * 0.02, 0.5 + (j - (n - 1) / 2) * 0.042, 0.0135, k < 17 ? 2 : 1])); },
  // Acht Monate zu 30 Tagen
  () => Array.from({ length: 240 }, (_, k) => [0.035 + (k % 30) * 0.032, 0.2 + Math.floor(k / 30) * 0.086, 0.0215, [38, 71, 104, 118, 152, 163, 171, 190, 205].includes(k) ? 2 : k % 30 % 7 < 5 ? 0 : 3]),
  // Noch einmal der Saal, wieder voll. Einer steht vorn: du
  () => sitze.map((s, i) => i === ICH ? [0.5, 0.885, 0.05, 4] : [s.x / 1000, 0.13 + s.y / 1000, 0.0195, 5, s.w])];
{ const b = $('#f-mehr'), k = $$('.mehr-liste button'); let art = 0, punkteDa = [], uhr, t0 = 0;
  const holen = () => { const p = FORMEN[art](); const o = art === 5 ? p : (() => { const s = p.map((q, j) => [q, j]).sort((a, c) => a[0][0] - c[0][0]), aus = []; nachX.forEach((i, r) => aus[i] = s[r][0]); return aus; })(); punkteDa = o; };
  holen(); const form = S.form(b, (i, w, h) => { const [x, y, d, , r] = punkteDa[i], m = Math.min(w, h); return [(w - m) / 2 + x * m, (h - m) / 2 + y * m, d * m, d * m, r || 0]; }, i => { const g = punkteDa[i][3]; return g === 4 ? [1, 0, 1, 1, 1] : g === 5 ? [0, 0, 1, 1, 1] : g === 2 ? [1, 0, 1, 0, 1] : g === 1 ? [0, 1, 0, 0, 1] : g === 3 ? [0, 0.16, 0, 0, 1] : [0, 0, 1, 0, 1]; }, { tempo: 6.5 });
  const nehmen = n => { if (n === art) return; art = n; k.forEach((x, j) => x.setAttribute('aria-pressed', j === n)); holen(); form.legen(); }, halt = () => clearInterval(uhr);
  k.forEach((x, n) => { x.addEventListener('click', () => { halt(); nehmen(n); }); x.addEventListener('focus', () => x.matches(':focus-visible') && (halt(), nehmen(n))); if (matchMedia('(hover: hover)').matches) x.addEventListener('pointerenter', () => { halt(); nehmen(n); }); });
  if (!RUHIG) inSicht(b, () => { uhr = setInterval(() => { if (!document.hidden) nehmen((art + 1) % 6); }, 2800); setTimeout(halt, 2800 * 6 + 200); }, 0.6); }  // einmal reihum, dann Ruhe

/* ---------- 6. Eine Linie aus 240 Stücken ---------- */
S.form($('#f-linie'), (i, b, h) => { const p = b / PLAETZE; return [(RANG[i] + 0.5) * p, h / 2, Math.max(1, p * 0.5), i === ICH ? h : h * 0.5, 0]; }, i => i === ICH ? [1, 0, 1, 0, 1] : [0, 1, 0, 0, 1]);

/* ---------- 7. Das Zeichen: zwei Balken zu 6 × 20, der zweite lehnt sich an, dann schließen sich die Lücken ---------- */
{ const LEHNT = new Set([ICH, ...[...nachX].reverse().filter(i => i !== ICH)].slice(0, 120)), steht = nachX.filter(i => !LEHNT.has(i)), lehnt = [...LEHNT], NEIGE = 18 * PI / 180; let w = RUHIG ? 1 : 0, dicht = RUHIG ? 1 : 0, an = RUHIG;
  const ort = new Map(); steht.forEach((i, n) => ort.set(i, [0, n % 6, Math.floor(n / 6)])); lehnt.forEach((i, n) => ort.set(i, [1, n % 6, Math.floor(n / 6)]));
  const form = S.form($('#f-zeichen'), (i, b, h) => { const [z, s, r] = ort.get(i), p = h / 21, d = p * (0.68 + 0.32 * dicht) + (dicht > 0.98 ? 0.7 : 0), g = NEIGE * w, fx = 6.36 * p + 20 * p * Math.sin(NEIGE) - (1 - w) * 0.6 * p, unten = h - p / 2, x = (s + 0.5) * p, y = (r + 0.5) * p;
    return z ? [fx + x * Math.cos(g) - y * Math.sin(g), unten - x * Math.sin(g) - y * Math.cos(g), d, d, -g] : [x, unten - y, d, d, 0]; }, i => ort.get(i)[0] ? [1, 0, 1 - dicht, 0, 1] : [0, 1, 0, 0, 1], { tempo: 8 });
  if (!RUHIG) inSicht(form.el, () => setTimeout(() => { let t = 0; form.jeBild = dt => { t += dt; const k = Math.min(1, t / 0.62), fall = k * k * k, nach = t > 0.62 ? Math.exp(-(t - 0.62) * 9) * Math.abs(Math.sin((t - 0.62) * 15)) * 0.07 : 0; w = fall - nach; dicht = Math.min(1, Math.max(0, (t - 1.15) / 0.7)); dicht = 1 - (1 - dicht) ** 3; form.legen(true); if (t > 2) { w = dicht = 1; form.jeBild = null; form.legen(true); } }; S.wecken(); }, 750), 0.55); }

document.fonts.ready.then(S.messen); addEventListener('load', S.messen); S.messen();
new ResizeObserver(S.messen).observe($('main'));  // eine geöffnete Frage schiebt alles darunter

/* ---------- Ein Link von außen, etwa /#wer, klappt die Antwort gleich auf ---------- */
{ const z = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (z?.tagName === 'DETAILS') { z.open = true; z.scrollIntoView(); } }
