// 240 Plätze. Ein einziger Satz Quadrate zieht über die Seite und nimmt an jeder Stelle eine andere Form an: Hörsaal, Folien, Klausur, Woche, Zeichen.
// 240 = 12 Reihen (9, 11 … 31) = 48 Folien × 5 Zeilen = 4 Klausuren × 60 Punkte = 15 Wochen × 16 Stunden = 2 Balken × 120.
// Die Zeichenfläche liegt im Dokument, nicht darüber: Beim Scrollen bewegt der Browser sie mit, darum zittert am Handy nichts.
const PLAETZE = 240;
function Saal(flaeche) {
  const ctx = flaeche.getContext('2d'), ruhig = matchMedia('(prefers-reduced-motion: reduce)'), formen = [], WERTE = 10;  // x y b h drehung | gelb tinte rand punkt da
  let farben = {}, breite = 0, hoehe = 0, dpr = 1, rand = 0, lauf = 0, stand = null, letzte = 0, halt = null, ruhe = 0;
  const klemm = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), weich = t => t * t * t * (t * (6 * t - 15) + 10);
  let samen = 11; const zufall = () => (samen = samen * 16807 % 2147483647) / 2147483647;
  const eile = Float32Array.from({ length: PLAETZE }, zufall), bogen = Float32Array.from({ length: PLAETZE }, () => zufall() * 2 - 1);

  function farbenLesen() {
    const s = getComputedStyle(document.documentElement), f = n => s.getPropertyValue(n).trim();
    farben = { papier: f('--papier'), tinte: f('--tinte'), gelb: f('--gelb'), linie: f('--sitz') }; wecken();
  }
  function messen() {
    dpr = Math.min(2, devicePixelRatio || 1); breite = document.documentElement.clientWidth; rand = Math.round(innerHeight * 0.3); hoehe = innerHeight + 2 * rand;
    flaeche.width = breite * dpr; flaeche.height = hoehe * dpr; flaeche.style.width = breite + 'px'; flaeche.style.height = hoehe + 'px';
    for (const f of formen) { const k = f.el.getBoundingClientRect(); f.links = k.left + scrollX; f.oben = k.top + scrollY; f.b = k.width; f.h = k.height; f.legen(true); }
    formen.sort((a, b) => a.oben - b.oben); stand = null; wecken();
  }
  // Eine Form: el ist ihr Platz auf der Seite, lage(i, b, h) gibt [x, y, breite, höhe, drehung], zustand(i) gibt [gelb, tinte, rand, punkt, da], alles 0 bis 1
  function form(el, lage, zustand, wahl = {}) {
    const f = { el, lage, zustand, ziel: new Float32Array(PLAETZE * WERTE), ist: new Float32Array(PLAETZE * WERTE), ruht: false, tempo: wahl.tempo || 9, ...wahl };
    f.legen = sofort => {
      for (let i = 0; i < PLAETZE; i++) { const o = i * WERTE, l = f.lage(i, f.b, f.h), z = f.zustand(i); for (let j = 0; j < 5; j++) { f.ziel[o + j] = l[j] || 0; f.ziel[o + 5 + j] = z[j] || 0; } }
      if (sofort || ruhig.matches) f.ist.set(f.ziel); f.ruht = false; wecken();
    };
    formen.push(f); return f;
  }
  function nachziehen(f, dt) {
    if (f.ruht) return; let rest = 0;
    for (let i = 0; i < PLAETZE; i++) { const k = 1 - Math.exp(-dt * f.tempo * (0.55 + 0.9 * eile[i])), o = i * WERTE; for (let j = 0; j < WERTE; j++) { const d = f.ziel[o + j] - f.ist[o + j]; f.ist[o + j] += d * k; rest = Math.max(rest, Math.abs(d) * (j < 4 ? 1 : 60)); } }
    if (rest < 0.25) { f.ist.set(f.ziel); f.ruht = true; }
  }
  // Wo auf dem Weg von Form zu Form die Seite gerade steht: 2.4 heißt, zwei Fünftel des Wegs von der dritten zur vierten
  function weg() {
    const v = innerHeight, y = scrollY;
    for (let k = 0; k < formen.length - 1; k++) {
      const a = formen[k], b = formen[k + 1], los = a.oben + Math.max(a.h * 0.5, a.h - v * 0.42) - v * 0.36, da = b.oben + Math.min(b.h * 0.5, v * 0.42) - v * 0.66, m = (los + da) / 2, s = Math.max((da - los) / 2, v * 0.17);
      if (y < m + s) return k + klemm((y - m + s) / (2 * s));
    }
    return formen.length - 1;
  }
  // Wer stehen bleibt, sieht immer ein fertiges Bild: Die Quadrate fliegen zur näheren Form zu Ende und bleiben dort, bis die Seite sie beim Weiterscrollen einholt oder weit genug weg ist
  const stelle = () => { const w = weg(); if (halt && (Math.sign(w - halt.k) !== halt.seite || Math.abs(w - halt.k) > 0.62)) halt = null; return halt ? halt.k : w; };
  const pause = () => { const w = weg(), k = Math.round(w); halt = { k, seite: Math.sign(w - k) }; wecken(); };
  function platz(x, y, b, h, r, gelb, tinte, rahmen, punkt, da) {
    if (da < 0.01 || b < 0.2) return;
    const c = Math.cos(r), s = Math.sin(r), gerade = Math.abs(r) < 0.002; let l = -b / 2, o = -h / 2;
    if (gerade) { l = Math.round((x + l) * dpr) / dpr - x; o = Math.round((y + o) * dpr) / dpr - y; b = Math.max(1 / dpr, Math.round(b * dpr) / dpr); h = Math.max(1 / dpr, Math.round(h * dpr) / dpr); }
    ctx.setTransform(dpr * c, dpr * s, -dpr * s, dpr * c, dpr * x, dpr * y);
    if (rahmen > 0.01) { ctx.globalAlpha = da; ctx.fillStyle = farben.papier; ctx.fillRect(l, o, b, h); }
    if (tinte > 0.01) { ctx.globalAlpha = da * tinte; ctx.fillStyle = farben.tinte; ctx.fillRect(l, o, b, h); }
    if (gelb > 0.01) { ctx.globalAlpha = da * gelb; ctx.fillStyle = farben.gelb; ctx.fillRect(l, o, b, h); }
    if (rahmen > 0.01) { ctx.globalAlpha = da * rahmen; ctx.strokeStyle = gelb > 0.5 ? farben.tinte : farben.linie; ctx.lineWidth = 1; ctx.strokeRect(l + 0.5, o + 0.5, b - 1, h - 1); }
    if (punkt > 0.02) { ctx.globalAlpha = da; ctx.fillStyle = gelb > 0.5 ? '#121212' : farben.tinte; ctx.beginPath(); ctx.arc(0, 0, Math.min(b, h) * 0.31 * punkt, 0, 7); ctx.fill(); }
  }
  function zeichnen(oben) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, flaeche.width, flaeche.height);
    const k = Math.min(formen.length - 1, Math.floor(stand)), a = formen[k], b = formen[Math.min(k + 1, formen.length - 1)], t = stand - k; if (!a) return;
    for (let i = 0; i < PLAETZE; i++) {
      const o = i * WERTE, A = a.ist, B = b.ist, q = t <= 0 ? 0 : t >= 1 ? 1 : weich(klemm(t * 1.55 - eile[i] * 0.55)), g = j => A[o + j] + (B[o + j] - A[o + j]) * q;
      let x = a.links + g(0) + (b.links - a.links) * q, y = a.oben + g(1) + (b.oben - a.oben) * q, r = g(4);
      if (q > 0 && q < 1) { const s = Math.sin(q * Math.PI); x += bogen[i] * s * breite * 0.05; y += bogen[(i * 7) % PLAETZE] * s * 46; r += bogen[i] * s * 1.3; }
      y -= oben; if (y < -80 || y > hoehe + 80) continue;
      platz(x, y, g(2), g(3), r, g(5), g(6), g(7), g(8), g(9));
    }
  }
  function bild(jetzt) {
    lauf = 0; const dt = Math.min(0.05, (jetzt - letzte) / 1000 || 0.016); letzte = jetzt;
    const z = stelle(); stand = stand === null ? z : ruhig.matches ? Math.round(z) : stand + (z - stand) * (1 - Math.exp(-dt * (halt ? 6 : 10))); if (Math.abs(z - stand) < 0.0006) stand = z;
    const k = Math.floor(stand); let still = stand === z || ruhig.matches;
    for (const f of [formen[k], formen[k + 1]]) if (f) { f.jeBild?.(dt); nachziehen(f, dt); still &&= f.ruht && !f.jeBild; }
    const oben = Math.round(scrollY) - rand; flaeche.style.transform = `translateY(${oben}px)`; zeichnen(oben);
    if (!still) wecken();
  }
  function wecken() { if (!lauf) { if (performance.now() - letzte > 80) letzte = performance.now() - 16; lauf = requestAnimationFrame(bild); } }
  addEventListener('scroll', () => { wecken(); clearTimeout(ruhe); ruhe = setTimeout(pause, 160); }, { passive: true }); let alt = 0;
  addEventListener('resize', () => { if (document.documentElement.clientWidth !== alt || Math.abs(innerHeight - hoehe + 2 * rand) > 120) { alt = document.documentElement.clientWidth; messen(); } });  // am Handy ändert die Adresszeile nur die Höhe
  new MutationObserver(farbenLesen).observe(document.documentElement, { attributeFilter: ['data-thema'] }); farbenLesen();
  return { form, messen, wecken, zufall, ruhig };
}

// Der Hörsaal: zwölf Reihen, zwei Gänge. Reihe 1 ist vorn
const REIHEN = (() => {
  const mitte = [3, 3, 5, 5, 7, 7, 7, 9, 9, 9, 11, 11], aus = [], W = 0.84, G = 0.3, L = 0.026;
  mitte.forEach((m, k) => {
    const n = 9 + 2 * k, s = (n - m) / 2, r = 178 + k * 38.5, teile = [[-W, -G - L, s], [-G + L, G - L, m], [G + L, W, s]]; let p = 0;
    for (const [von, bis, z] of teile) for (let i = 0; i < z; i++) aus.push({ reihe: k + 1, platz: ++p, r, w: von + (i + 0.5) * (bis - von) / z });
  });
  return aus;
})();
