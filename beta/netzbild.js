
/* Beta: das Bild zum Begriffsnetz (Seite und Zettel: netz.js). Zwei Anordnungen: „Karte“ mit Kräften, „Lernweg“ in Spalten von der Grundlage zum Ziel.
   Kein Zufall, nichts bewegt sich: Gleiche Begriffe und Fäden ergeben immer dasselbe Bild. Bis netzZeichnen reines Rechnen, geprüft in netzbild.test.mjs. */

// Fester „Zufall“ zwischen 0 und 1 aus einem Namen
const netzStreu = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.codePointAt(0), 16777619); h = Math.imul(h ^ h >>> 13, 0x5bd1e995); return ((h ^ h >>> 15) >>> 0) / 2 ** 32; };

function netzGraph(faeden) {  // „von“ baut auf „zu“ auf; oben: alles, was man davor braucht, unten: alles, was darauf aufbaut
  const auf = new Map(), fuer = new Map(), LEER = [], dazu = (m, a, b) => m.has(a) ? m.get(a).push(b) : m.set(a, [b]);
  for (const f of faeden) { dazu(auf, f.von, f.zu); dazu(fuer, f.zu, f.von); }
  const alle = (m, id) => { const da = new Set([id]); for (const x of da) for (const y of m.get(x) || LEER) da.add(y); return da; };
  return { auf: id => auf.get(id) || LEER, fuer: id => fuer.get(id) || LEER, oben: id => alle(auf, id), unten: id => alle(fuer, id) };
}

// Eine Ausgabe: ihre Begriffe und was sie direkt brauchen; stehen nur wenige drin, auch zwei Stufen davor. Was mehrere brauchen, geht vor
function netzAuswahl(hier, g, platz = Math.max(32, hier.length + 10)) {
  const ids = new Set(hier);
  for (let rand = hier, stufe = 0; rand.length && ids.size < platz && stufe < (hier.length < 10 ? 3 : 1); stufe++) {
    const zahl = new Map();
    for (const id of rand) for (const z of g.auf(id)) if (!ids.has(z)) zahl.set(z, (zahl.get(z) || 0) + 1);
    rand = [...zahl.keys()].sort((a, b) => zahl.get(b) - zahl.get(a) || (a < b ? -1 : 1)).slice(0, platz - ids.size);
    rand.forEach(id => ids.add(id));
  }
  return ids;
}

/* Karte: Punkte stoßen sich ab, Fäden ziehen zusammen. kasten(id) → { b, h, cy }: Punkt samt Name, überlappt dann nichts und bleibt in W × H.
   Gibt Map id → { x, y, oben } um die Mitte 0,0 zurück; oben: Name über dem Punkt, weil unten mehr Fäden ankommen */
function netzKraft(ids, faeden, g, { W, H, kasten, lang, stoss, zug, fest = 1, schief = 1, runden }) {
  const l = [...ids].sort((a, b) => g.fuer(b).length - g.fuer(a).length || (a < b ? -1 : 1)), nr = new Map(l.map((id, i) => [id, i])), n = l.length;
  const x = new Float64Array(n), y = new Float64Array(n), dx = new Float64Array(n), dy = new Float64Array(n), grad = new Float64Array(n), oben = new Set();
  const K = faeden.map(f => [nr.get(f.zu), nr.get(f.von), f.lang || lang]), kb = kasten && l.map(kasten);
  for (const [a, b] of K) { grad[a]++; grad[b]++; }
  l.forEach((id, i) => { const r = Math.sqrt(i + .5) * lang * .45, w = i * 2.39996 + netzStreu(id) * .3; x[i] = Math.cos(w) * r * schief; y[i] = Math.sin(w) * r; });
  for (let t = 0; t < runden; t++) {
    dx.fill(0); dy.fill(0);
    for (let i = 0; i < n; i++) {
      const xi = x[i], yi = y[i], gi = grad[i]; let sx = 0, sy = 0;
      for (let j = i + 1; j < n; j++) {
        const a = xi - x[j], b = yi - y[j], d2 = a * a + b * b + .01;
        if (d2 > 250000) continue;
        const f = stoss * (1 + .12 * Math.min(8, gi + grad[j])) / d2;
        sx += a * f; sy += b * f; dx[j] -= a * f; dy[j] -= b * f;
      }
      dx[i] += sx - xi * zug / schief; dy[i] += sy - yi * zug * schief;
    }
    for (const [a, b, L] of K) {
      const p = x[b] - x[a], q = y[b] - y[a], d = Math.hypot(p, q) || .1, f = (d - L) / d * .25 * fest / Math.sqrt(Math.min(grad[a], grad[b]));
      dx[a] += p * f; dy[a] += q * f; dx[b] -= p * f; dy[b] -= q * f;
    }
    const stark = 8 * (1 - t / runden) + .5;
    for (let i = 0; i < n; i++) { const d = Math.hypot(dx[i], dy[i]) || 1, m = Math.min(d, stark) / d; x[i] += dx[i] * m; y[i] += dy[i] * m; }
    if (!kasten) continue;
    if (t === Math.floor(runden * .35) || t === Math.floor(runden * .65)) for (let i = 0; i < n; i++) {
      let v = 0;
      for (const [a, b] of K) if (a === i || b === i) v += Math.sign(y[a === i ? b : a] - y[i]);
      if (v > 0 !== oben.has(l[i])) { kb[i].cy *= -1; if (v > 0) oben.add(l[i]); else oben.delete(l[i]); }
    }
    if (t < runden * .35) continue;
    for (const [a, b] of K) for (let i = 0; i < n; i++) if (i !== a && i !== b) {  // ein Faden läuft nicht durch einen fremden Punkt
      const p = x[b] - x[a], q = y[b] - y[a], d2 = p * p + q * q || 1, w = ((x[i] - x[a]) * p + (y[i] - y[a]) * q) / d2;
      if (w < .05 || w > .95) continue;
      const u = x[i] - x[a] - p * w, v = y[i] - y[a] - q * w, d = Math.hypot(u, v) || .1, s = (20 - d) / d * .25;
      if (s > 0) { x[i] += u * s; y[i] += v * s; x[a] -= u * s / 2; y[a] -= v * s / 2; x[b] -= u * s / 2; y[b] -= v * s / 2; }
    }
    for (let q = 0; q < 3; q++) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = x[j] - x[i], b = y[j] + kb[j].cy - y[i] - kb[i].cy, ux = (kb[i].b + kb[j].b) / 2 - Math.abs(a), uy = (kb[i].h + kb[j].h) / 2 - Math.abs(b);
      if (ux <= 0 || uy <= 0) continue;
      if (ux < uy * 1.6) { const s = Math.sign(a || 1) * ux / 2; x[i] -= s; x[j] += s; } else { const s = Math.sign(b || 1) * uy / 2; y[i] -= s; y[j] += s; }
    }
    for (let i = 0; i < n; i++) {
      const c = kb[i], rx = Math.max(0, (W - c.b) / 2), ry = Math.max(0, (H - c.h) / 2);
      x[i] = Math.max(-rx, Math.min(rx, x[i])); y[i] = Math.max(-ry - c.cy, Math.min(ry - c.cy, y[i]));
    }
  }
  return new Map(l.map((id, i) => [id, { x: x[i], y: y[i], oben: oben.has(id) }]));
}

// Fächer als Inseln, jede so groß wie ihre Begriffe; schmal: untereinander, sonst dicht gepackt im Seitenverhältnis der Fläche. zahlen absteigend
function netzInseln(zahlen, W, H, schmal) {
  const G = zahlen.map((n, i) => ({ r: Math.sqrt(n) + 1, x: Math.cos(i * 2.39996 + .5) * i * 25, y: Math.sin(i * 2.39996 + .5) * i * 14 }));
  if (schmal) {
    let y = 0;
    const m = Math.min(16, (W / 2 - 14) / Math.max(...G.map(g => g.r)));
    for (const g of G) { g.r = Math.max(40, g.r * m); g.x = W / 2; g.y = y + 54 + g.r; y = g.y + g.r + 26; }
    return { inseln: G, H: y };
  }
  for (let t = 0; t < 900; t++) {
    for (const g of G) { g.x *= .995; g.y *= 1 - .007 * W / H; }
    for (const a of G) for (const b of G) if (a !== b) {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .1, u = (a.r + b.r) * 1.12 - d;
      if (u > 0) { a.x -= dx / d * u / 2; a.y -= dy / d * u / 2; b.x += dx / d * u / 2; b.y += dy / d * u / 2; }
    }
  }
  const x0 = Math.min(...G.map(g => g.x - g.r)), x1 = Math.max(...G.map(g => g.x + g.r)), y0 = Math.min(...G.map(g => g.y - g.r)), y1 = Math.max(...G.map(g => g.y + g.r));
  const m = Math.min(18, (W - 60) / (x1 - x0), (H - 84) / (y1 - y0)), sx = Math.min(1.25, (W - 60) / (x1 - x0) / m);
  return { H, inseln: G.map(g => ({ r: g.r * m, x: W / 2 + (g.x - (x0 + x1) / 2) * m * sx, y: 62 + (H - 84) / 2 + (g.y - (y0 + y1) / 2) * m })) };
}

// Spalte = so viele Stufen liegen darunter; Grundlagen rücken an das heran, was sie braucht
function netzStufen(ids, g) {
  const sp = new Map(), tief = id => { if (!sp.has(id)) { sp.set(id, 0); sp.set(id, Math.max(0, ...g.auf(id).map(z => 1 + tief(z)))); } return sp.get(id); };
  for (const id of ids) tief(id);
  for (let i = 0; i < 3; i++) for (const id of [...ids].sort((a, b) => sp.get(b) - sp.get(a))) if (g.fuer(id).length) sp.set(id, Math.max(sp.get(id), Math.min(...g.fuer(id).map(x => sp.get(x))) - 1));
  return sp;
}
/* Lernweg: die Stufen als Spalten, je Spalte wenig Kreuzungen, dann Höhen ohne Überlappung.
   Gibt { spalte: Map, Y: Map, n, H } zurück */
function netzSpalten(ids, faeden, { hoehe, luft, H: mindest }) {
  const g = netzGraph(faeden), nb = id => [...g.fuer(id), ...g.auf(id)], sp = netzStufen(ids, g);
  const n = Math.max(0, ...sp.values()) + 1, S = Array.from({ length: n }, () => []), y = new Map(), da = new Set();
  for (const id of ids) S[sp.get(id)].push(id);
  let nr = 0;
  const vor = (a, b) => a < b ? -1 : 1, geh = start => {  // Tiefensuche hält Zusammengehöriges beieinander
    for (const o = [start]; o.length;) { const id = o.pop(); if (da.has(id)) continue; da.add(id); y.set(id, nr++); o.push(...nb(id).sort((a, b) => nb(b).length - nb(a).length || vor(b, a))); }
  };
  for (const id of [...ids].sort((a, b) => sp.get(b) - sp.get(a) || nb(b).length - nb(a).length || vor(a, b))) geh(id);
  const setz = l => l.forEach((id, i) => y.set(id, i));
  const kreuz = () => {
    let k = 0;
    faeden.forEach((a, i) => { for (let j = i + 1; j < faeden.length; j++) { const b = faeden[j]; if ((sp.get(a.zu) === sp.get(b.zu) || sp.get(a.von) === sp.get(b.von)) && (y.get(a.zu) - y.get(b.zu)) * (y.get(a.von) - y.get(b.von)) < 0) k++; } });
    return k;
  };
  const mitte = l => l.length ? [l.reduce((a, x) => a + y.get(x) / Math.max(1, S[sp.get(x)].length - 1), 0) / l.length] : [];
  for (const l of S) { l.sort((a, b) => y.get(a) - y.get(b)); setz(l); }
  let wenig = Infinity, beste = S;
  for (let r = 0; r < 60; r++) {
    for (const l of r % 2 ? [...S].reverse() : S) {
      const w = new Map(l.map((id, i) => { const v = [...mitte(g.fuer(id)), ...mitte(g.auf(id))]; return [id, v.length ? v.reduce((p, q) => p + q) / v.length : i / Math.max(1, l.length - 1)]; }));
      l.sort((a, b) => w.get(a) - w.get(b)); setz(l);
    }
    const k = faeden.length < 120 ? kreuz() : 60 - r;  // bei vielen Fäden zählt der letzte Durchgang
    if (k < wenig) { wenig = k; beste = S.map(l => [...l]); }
  }
  const Y = new Map(), H = Math.max(mindest, ...beste.map(l => l.reduce((a, id) => a + hoehe(id) + luft, -luft)));
  for (const l of beste) { let c = (H - l.reduce((a, id) => a + hoehe(id) + luft, -luft)) / 2; for (const id of l) { Y.set(id, c + hoehe(id) / 2); c += hoehe(id) + luft; } }
  for (let r = 0; r < 200; r++) for (const l of beste) {
    for (const id of l) { const v = nb(id); if (v.length) Y.set(id, Y.get(id) + (v.reduce((a, x) => a + Y.get(x), 0) / v.length - Y.get(id)) * .3); }
    const ab = (a, b) => (hoehe(a) + hoehe(b)) / 2 + luft;
    for (let q = 0; q < 12; q++) {
      for (let i = 1; i < l.length; i++) { const d = ab(l[i], l[i - 1]) - Y.get(l[i]) + Y.get(l[i - 1]); if (d > 0) { Y.set(l[i], Y.get(l[i]) + d / 2); Y.set(l[i - 1], Y.get(l[i - 1]) - d / 2); } }
    }
    // am Rand anstoßen und den Rest fest nachschieben: Danach überlappt sicher nichts
    let grenze = 0; for (const id of l) { Y.set(id, Math.max(grenze + hoehe(id) / 2, Y.get(id))); grenze = Y.get(id) + hoehe(id) / 2 + luft; }
    grenze = H; for (const id of [...l].reverse()) { Y.set(id, Math.min(grenze - hoehe(id) / 2, Y.get(id))); grenze = Y.get(id) - hoehe(id) / 2 - luft; }
  }
  return { spalte: sp, Y, n, H };
}

const netzKurz = (t, max, breit) => { if (breit(t) <= max) return t; let k = [...t]; while (k.length > 1 && breit(k.join('') + '…') > max) k = k.slice(0, -1); return k.join('') + '…'; };
// Name auf Zeilen verteilen, höchstens hoch viele; breit misst in Pixeln. Was länger ist, endet mit …
function netzZeilen(text, max, breit, hoch = 3) {
  const z = [];
  let l = '';
  for (const w of text.trim().split(/(?<=[\s-])/)) { if (l && breit((l + w).trimEnd()) > max) { z.push(l.trimEnd()); l = w; } else l += w; }
  z.push(l.trimEnd());
  return (z.length > hoch ? [...z.slice(0, hoch - 1), z[hoch - 1] + ' …'] : z).map(t => netzKurz(t, max * 1.7, breit));
}

// Leicht gebogene Linie von a nach b, die an den Punkten aufhört; spitze: Pfeil am Ende
function netzStrich(a, b, r1, r2, bogen) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, x1 = a.x + ux * r1, y1 = a.y + uy * r1, x2 = b.x - ux * r2, y2 = b.y - uy * r2, w = bogen * Math.min(7, d * .05), z = v => v.toFixed(1);
  return { d: `M${z(x1)} ${z(y1)}Q${z((x1 + x2) / 2 - uy * w)} ${z((y1 + y2) / 2 + ux * w)} ${z(x2)} ${z(y2)}`,
    spitze: `M${z(x2 - ux * 8 - uy * 4.5)} ${z(y2 - uy * 8 + ux * 4.5)}L${z(x2)} ${z(y2)}L${z(x2 - ux * 8 + uy * 4.5)} ${z(y2 - uy * 8 - ux * 4.5)}` };
}

/* ---------- Zeichnen ----------
   punkte: { id, x, y, r, name, fach, kann, fremd, text: { zeilen, x, y, zh, mitte } }, der Text wahlweise · faeden: { von, zu, d, spitze, art: ''|'paar'|'quer', fach }
   waehle(id) hebt den Weg zu einem Begriff hervor, finde(e) sagt, welcher Begriff angetippt ist. */
function netzZeichnen({ W, H, punkte, faeden, davor = [], danach = [], g, breit, folge }) {
  const s = (tag, k, ...i) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [a, v] of Object.entries(k)) if (v != null && v !== false) n.setAttribute(a, v); n.append(...i); return n; }, bau = ([tag, k, i]) => s(tag, k, ...[i || []].flat().map(x => Array.isArray(x) ? bau(x) : x));
  const linien = s('g', {}), kreise = s('g', {}), texte = s('g', {}), marke = s('path', { class: 'ne-marker', d: 'M1.2 3.6C18 2.4 36 3.4 55 2.6S86 3.3 99 2.2L99.6 17.4C82 18.6 60 17.2 40 18.2S14 17.4.6 18.4Z', visibility: 'hidden' }), tipp = s('text', { class: 'ne-tipp', 'text-anchor': 'middle' });
  const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': 'Begriffe und wie sie zusammenhängen. Mit den Pfeiltasten geht es von Begriff zu Begriff.' }, ...davor.map(bau), linien, kreise, marke, texte, ...danach.map(bau), tipp);
  const P = new Map(punkte.map(p => [p.id, p])), F = faeden.map(f => {
    const e = [s('path', { class: `ne-faden ${f.art || ''}`, 'data-fach': f.fach, d: f.d }), ...f.spitze ? [s('path', { class: 'ne-spitze', d: f.spitze })] : []];
    linien.append(...e);
    return { ...f, e };
  });
  for (const p of punkte) {
    p.kreis = s('circle', { class: `${p.kann ? 'voll' : 'leer'}${p.fremd ? ' fremd' : ''}`, 'data-fach': p.fach, 'data-nz': p.id, cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: p.r.toFixed(1), role: 'button', tabindex: -1, 'aria-label': `${p.name}, ${p.fach ? p.fach + ', ' : ''}${p.kann ? 'gewusst' : 'noch offen'}` });
    kreise.append(p.kreis);
    if (p.text) { p.schrift = p.text.zeilen.map((z, i) => s('text', { 'data-nz': p.id, x: p.text.x.toFixed(1), y: (p.text.y + (i + .82) * p.text.zh).toFixed(1), 'text-anchor': p.text.mitte ? 'middle' : null }, z)); texte.append(...p.schrift); }
  }
  let fokus = punkte[0], gewaehlt = null, gezeigt = null;
  fokus?.kreis.setAttribute('tabindex', 0);
  const bild = {
    svg, W, hat: id => P.has(id),
    waehle(id, fest = true) {
      const p = P.get(id), oben = p ? g.oben(id) : new Set(), unten = p && folge === 'alles' ? g.unten(id) : new Set(p ? [id, ...g.fuer(id)] : []);
      gezeigt = p ? id : null;
      if (fest) gewaehlt = gezeigt;
      svg.classList.toggle('waehlt', !!p);
      for (const f of F) {
        const an = !!p && f.art !== 'paar' && oben.has(f.von) && oben.has(f.zu), folgt = !!p && !an && f.art !== 'paar' && (folge === 'alles' ? unten.has(f.von) && unten.has(f.zu) : f.zu === id);
        for (const e of f.e) { e.classList.toggle('an', an); e.classList.toggle('folgt', folgt); }
      }
      for (const q of punkte) for (const e of [q.kreis, ...q.schrift || []]) { e.classList.toggle('nah', oben.has(q.id) || unten.has(q.id)); e.classList.toggle('wahl', q === p); }
      const t = p?.text, z = !p || t ? 0 : breit(p.name, true);  // auf der großen Karte steht der Name erst beim Zeigen da
      if (t) {
        const b = Math.max(...t.zeilen.map(x => breit(x, true))) + 18;
        marke.setAttribute('transform', `translate(${(t.mitte ? t.x - b / 2 : t.x - 8).toFixed(1)} ${(t.y - 2).toFixed(1)}) scale(${(b / 100).toFixed(3)} ${((t.zeilen.length * t.zh + 6) / 20).toFixed(3)})`);
      } else if (p) {
        const y = p.y + p.r + 20 > H ? p.y - p.r - 8 : p.y + p.r + 16;
        tipp.setAttribute('x', Math.max(z / 2 + 6, Math.min(W - z / 2 - 6, p.x)).toFixed(1)); tipp.setAttribute('y', y.toFixed(1));
      }
      marke.setAttribute('visibility', t ? 'visible' : 'hidden');
      tipp.textContent = p && !t ? p.name : '';
      if (p && p !== fokus) { fokus?.kreis.setAttribute('tabindex', -1); fokus = p; p.kreis.setAttribute('tabindex', 0); }
    },
    zeige(id) { id ??= gewaehlt; if (id !== gezeigt) bild.waehle(id, false); },  // nur vorübergehend, danach gilt wieder die Wahl
    finde(e, nah = 24) {
      if (!svg.contains(e.target) || e.target.closest('a')) return null;
      const direkt = e.target.closest('[data-nz]')?.dataset.nz, k = svg.getBoundingClientRect();
      let best = null;
      for (const p of punkte) { const d = Math.hypot(p.x - e.clientX + k.left, p.y - e.clientY + k.top) - p.r; if (d < nah) { nah = d; best = p.id; } }
      return direkt && (e.target.localName === 'text' || nah > 2 || !e.clientX && !e.clientY) ? direkt : best;  // Wer einen Namen antippt, meint ihn, auch wenn darunter fremde Punkte liegen. 0,0: Tastatur
    },
    kreis: id => P.get(id)?.kreis,
  };
  svg.addEventListener('keydown', e => {
    const [rx, ry] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key] || [];
    if (rx == null && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (rx == null) return void e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    let best = null, weit = Infinity;
    for (const p of punkte) { const vor = (p.x - fokus.x) * rx + (p.y - fokus.y) * ry, quer = Math.abs((p.x - fokus.x) * ry) + Math.abs((p.y - fokus.y) * rx), d = vor + 2.5 * quer; if (p !== fokus && vor > 1 && d < weit) { weit = d; best = p; } }
    if (best) best.kreis.focus();
  });
  svg.addEventListener('focusin', e => { const p = P.get(e.target.dataset.nz); if (p && p !== fokus) { fokus?.kreis.setAttribute('tabindex', -1); fokus = p; p.kreis.setAttribute('tabindex', 0); } });
  return bild;
}
