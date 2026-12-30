// Das ganze Semester als leuchtendes Gehirn (Seite: beta/netz.js, die es beim Öffnen nachlädt). Idee und Look nach „Brainiac“ für Obsidian von Luke Jacobsen; eigener Code, WebGL ohne Bibliothek.
// Jedes Fach bekommt so viel Hirnrinde, wie es Begriffe hat, jeder Begriff darin ein eigenes Feld. Was auf der Karte beieinander liegt, liegt auch hier beieinander.
// Kein echter Zufall: Gleiche Begriffe ergeben dasselbe Gehirn. Bis hirnForm reines Rechnen, geprüft in beta/netzbild.test.mjs.

const hirnWuerfel = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
const hirnRauschen = (() => {  // weiches Rauschen im Raum, 0 bis 1
  const w = hirnWuerfel(11), T = Float32Array.from({ length: 4096 }, w), h = (x, y, z) => T[(x * 73 + y * 157 + z * 311) & 4095], s = t => t * t * (3 - 2 * t), m = (a, b, t) => a + (b - a) * t;
  return (x, y, z) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = s(x - i), v = s(y - j), q = s(z - k);
    return m(m(m(h(i, j, k), h(i + 1, j, k), u), m(h(i, j + 1, k), h(i + 1, j + 1, k), u), v), m(m(h(i, j, k + 1), h(i + 1, j, k + 1), u), m(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), q);
  };
})();

// Teilt Orte und Dinge immer wieder an der längsten Seite, je nach Gewicht: Am Ende hat jedes Ding ein zusammenhängendes Feld. dinge: { g, x, y }
function hirnTeilen(orte, dinge, achsen, gib) {
  if (dinge.length < 2) return void (dinge.length && gib(dinge[0], orte));
  const weite = (l, f) => { let a = Infinity, b = -Infinity; for (const q of l) { const v = f(q); if (v < a) a = v; if (v > b) b = v; } return b - a; }, lang = (l, fs) => fs.map(f => [f, weite(l, f)]).reduce((a, b) => b[1] > a[1] ? b : a)[0];
  const fo = lang(orte, achsen), fd = lang(dinge, [d => d.x, d => d.y]), O = [...orte].sort((a, b) => fo(a) - fo(b)), D = [...dinge].sort((a, b) => fd(a) - fd(b)), ganz = D.reduce((a, d) => a + d.g, 0);
  let k = 0, s = 0;
  do s += D[k++].g; while (k < D.length - 1 && s + D[k].g / 2 < ganz / 2);
  const n = Math.max(k, Math.min(O.length - D.length + k, Math.round(O.length * s / ganz)));
  hirnTeilen(O.slice(0, n), D.slice(0, k), achsen, gib); hirnTeilen(O.slice(n), D.slice(k), achsen, gib);
}

/* gruppen: je Fach { f, l: [{ id, x, y }] }, menge: Punkte im ganzen Gehirn.
   Gibt { ort: xyz je Punkt, zu: Nummer des Begriffs je Punkt (-1: Kleinhirn und Stamm), begriff: Map id → [x, y, z], mitte: Map f → [x, y, z] der rechten Hälfte } zurück */
function hirnForm(gruppen, menge = 44000) {
  const w = hirnWuerfel(5), ort = new Float32Array(menge * 3), zu = new Int32Array(menge).fill(-1), tief = new Float32Array(menge), rinde = Math.round(menge * .84);
  let i = 0;
  const setz = (x, y, z) => { ort[i * 3] = x; ort[i * 3 + 1] = y + .1; ort[i * 3 + 2] = z; i++; };
  while (i < rinde) {
    const dy = w() * 2 - 1, a = w() * Math.PI * 2, q = Math.sqrt(1 - dy * dy), dx = q * Math.cos(a), dz = q * Math.sin(a), b = Math.abs(dx);
    if (dy < -.86) continue;
    // Furchen: wo ein verzogenes Rauschen durch die Mitte geht, schlängelt sich eine Linie. Dazu die eine große, die jeder kennt: schräg über dem Schläfenlappen
    const v = hirnRauschen(dx * 2.1 + 9, dy * 2.1 + 5, dz * 2.1 + 7) * 2.6, n = Math.abs(hirnRauschen(dx * 4.4 + v + 20, dy * 4.4 - v + 30, dz * 4.4 + v + 40) - .5);
    const t = Math.max(0, Math.min(1, ((dz - .66) * -1.02 + (dy + .3) * .42) / 1.217)), s = Math.hypot(dz - .66 + 1.02 * t, dy + .3 - .42 * t);
    const furche = Math.max(0, 1.4 - n / .075, b > .3 ? 1.5 - s / .055 : 0);
    if (w() < Math.min(.98, furche * 1.2)) continue;
    const r = 1 - .06 * Math.min(1, furche) - .1 * w() ** 5, schlaefe = Math.exp(-(((dz - .24) / .44) ** 2)) * Math.max(0, -dy - .12);
    tief[i] = furche;
    setz(Math.sign(dx || 1) * (.022 + b * .66 * r * (1 - .2 * Math.max(0, dz) ** 2) * (1 + .22 * schlaefe)), (dy > 0 ? dy * .74 : dy * .44) * r - .2 * schlaefe - .1 * Math.max(0, -dz) ** 2 - .05 * Math.max(0, dz) ** 2, dz * r);
  }
  while (i < menge) {
    if (w() < .74) {  // Kleinhirn, fein gestreift
      const dy = w() * 2 - 1, a = w() * Math.PI * 2, q = Math.sqrt(1 - dy * dy);
      if (Math.sin(dy * 24 + Math.cos(a) * 1.5) < -.1) continue;
      setz(q * Math.cos(a) * .5, -.55 + dy * .23, -.6 + q * Math.sin(a) * .31);
    } else {  // Stamm
      const t = w() ** .9, a = w() * Math.PI * 2, r = .125 - .045 * t;
      setz(Math.cos(a) * r, -.42 - t * .62, -.2 - t * .16 + Math.sin(a) * r);
    }
  }
  const X = j => ort[j * 3], Y = j => ort[j * 3 + 1], Z = j => ort[j * 3 + 2], begriff = new Map(), mitte = new Map(), felder = gruppen.filter(x => x.l.length);
  let nr = 0;
  // Ein Fach liegt auf beiden Hälften gleich. Kleine bekommen etwas mehr, als ihnen zusteht, sonst sieht man sie nicht
  hirnTeilen(Array.from({ length: rinde }, (_, j) => j), felder.map(x => ({ g: x.l.length ** .8 + 3, x: 0, y: 0, gruppe: x, ab: (nr += x.l.length) - x.l.length })), [j => Math.abs(X(j)), Y, Z], ({ gruppe: { f, l }, ab }, feld) => {
    const m = [0, 0, 0];
    for (const j of feld) { m[0] += Math.abs(X(j)); m[1] += Y(j); m[2] += Z(j); }
    mitte.set(f, m.map(v => v / feld.length));
    hirnTeilen(feld, l.map((p, k) => ({ g: 1, x: p.x, y: p.y, id: p.id, nr: ab + k })), [X, Y, Z], (d, stueck) => {
      const c = [X, Y, Z].map(g => stueck.reduce((a, j) => a + g(j), 0) / stueck.length);
      let best = stueck[0], weit = Infinity;
      for (const j of stueck) { zu[j] = d.nr; const e = Math.hypot(X(j) - c[0], Y(j) - c[1], Z(j) - c[2]) + tief[j] * .05; if (e < weit) { weit = e; best = j; } }  // lieber auf einer Windung als in der Furche
      begriff.set(d.id, [X(best) * 1.015, Y(best) * 1.015, Z(best) * 1.015]);
    });
  });
  return { ort, zu, begriff, mitte };
}

/* ---------- Zeichnen ---------- */
// Bleibt über das Neuzeichnen der Seite hinweg. dreht: bis jemand selbst dreht · still: „Anhalten“, dann bewegt sich gar nichts mehr
const HIRN = { kam: { gier: -2.1, nick: .16, zoom: 1, ox: 0, oy: 0 }, dreht: true, still: null, gesehen: false, gl: null };

const HIRN_KOPF = `precision highp float;uniform mat3 uR;uniform vec4 uS;uniform float uD,uPix,uZeit,uWahl,uUhr,uZoom;varying vec4 vF;varying vec3 vK;`, HIRN_ECKE = `
vec3 stell(vec3 o){vec3 p=uR*o;float w=(uD-p.z)/uD;gl_Position=vec4(p.xy*uS.xy+uS.zw*w,0.,w);return vec3(smoothstep(-.6,.5,p.z),w,0.);}
float matt(float an){return mix(1.,mix(.16,1.,min(an*2.5,1.)),uWahl);}`;
const HIRN_SCHATTIERER = {
  // m: Radius, Geburt, gewusst, Begriff (sonst Staub)
  punkte: [`attribute vec3 ort,farbe;attribute vec4 m;attribute float an;void main(){vec3 q=stell(ort);float da=smoothstep(m.y,m.y+.03,uZeit),blitz=da*(1.-smoothstep(m.y+.03,m.y+.2,uZeit)),hoch=smoothstep(.5,1.,an);
    if(m.w<.5){vF=vec4(farbe,(mix(.12,.62+.3*m.z,da)+blitz*.5)*mix(.07,1.,q.x)*matt(an)*(1.+hoch*.9));vK=vec3(0.);gl_PointSize=m.x*2.*uPix*sqrt(uZoom)/q.y;}
    else{vF=vec4(farbe,da*mix(.1,1.,q.x)*matt(an)*(1.+hoch*.5));vK=vec3(1.,.5+.7*m.z+blitz+hoch*.5,.25+.6*m.z+blitz*.6+hoch*.4);gl_PointSize=da*m.x*7.*uPix*sqrt(uZoom)*(1.+blitz*.8+hoch*.25)/q.y;}}`,
    `void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;if(vK.x<.5){gl_FragColor=vec4(vF.rgb*(1.-d*d)*vF.a,1.);return;}
    float kern=1.-smoothstep(.2,.31,d);gl_FragColor=vec4((vF.rgb*(kern+pow(1.-d,2.6)*vK.y)+kern*vK.z)*vF.a,1.);}`],
  // m: Stelle auf dem Faden von der Grundlage (0) zu dem, was darauf aufbaut (1), Geburt
  faeden: [`attribute vec3 ort,farbe;attribute vec2 m;attribute float an;void main(){vec3 q=stell(ort);float hoch=smoothstep(.5,1.,an);vF=vec4(farbe,smoothstep(m.y,m.y+.1,uZeit)*mix(.3,1.,q.x)*matt(an)*mix(.2,.8*(.4+.6*m.x),hoch));}`,
    `void main(){gl_FragColor=vec4(vF.rgb*vF.a,1.);}`],
  // Funken laufen von der Grundlage zu dem, was darauf aufbaut. m: Phase, Geburt
  funken: [`attribute vec3 ort,ueber,nach,farbe;attribute vec2 m;attribute float an;void main(){float hoch=smoothstep(.5,1.,an),t=fract(uUhr*mix(.16,.5,hoch)+m.x);
    vec3 q=stell(mix(mix(ort,ueber,t),mix(ueber,nach,t),t));vF=vec4(mix(farbe,vec3(1.),.5),sin(t*3.1416)*step(m.y+.08,uZeit)*mix(.3,1.,q.x)*matt(an)*mix(step(fract(m.x*7.),.4)*.55,1.,hoch));gl_PointSize=mix(4.,8.,hoch)*uPix*sqrt(uZoom)/q.y;}`,
    `void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(vF.rgb*pow(1.-d,1.6)*vF.a,1.);}`],
};

function hirnLeinwand() {  // eine für alle: Browser geben nur wenige WebGL-Flächen her. null: Das Gerät kann es nicht
  if (HIRN.gl && !HIRN.gl.isContextLost()) return HIRN;
  const leinwand = document.createElement('canvas'), gl = leinwand.getContext('webgl', { alpha: false, antialias: true, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const P = {};
  for (const [name, [v, f]] of Object.entries(HIRN_SCHATTIERER)) {
    const p = P[name] = { p: gl.createProgram(), fest: gl.createBuffer(), an: gl.createBuffer(), u: {} };
    for (const [art, t] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(art); gl.shaderSource(s, HIRN_KOPF + (art === gl.VERTEX_SHADER ? HIRN_ECKE : '') + t); gl.compileShader(s); gl.attachShader(p.p, s); }
    gl.linkProgram(p.p);
    if (!gl.getProgramParameter(p.p, gl.LINK_STATUS)) return null;
    for (const u of ['uR', 'uS', 'uD', 'uPix', 'uZeit', 'uWahl', 'uUhr', 'uZoom']) p.u[u] = gl.getUniformLocation(p.p, u);
  }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(.031, .038, .062, 1);
  return Object.assign(HIRN, { gl, leinwand, P });
}

/* wo: Element, in das es kommt · form: hirnForm · gruppen: je Fach { f, href, stand, l: [{ id, name, kann, tag }] }, dieselben wie dort, tag: Nummer in tage · nur: Fach, das gerade gewählt ist · faeden: { von, zu } · g: netzGraph
   Gibt dasselbe zurück wie netzZeichnen (netzbild.js); svg ist hier ein div. null: kein WebGL */
function hirnZeichnen({ wo, W, H, form, gruppen, faeden, g, tage, nur, ruhig, tagName }) {
  const L = hirnLeinwand();
  if (!L) return null;
  const { gl, leinwand, P, kam } = L, schmal = W < 620, alle = gruppen.flatMap(x => x.l.map(p => ({ ...p, fach: x.f, ort: form.begriff.get(p.id) }))), nr = new Map(alle.map((p, i) => [p.id, i]));
  const knopf = (text, tun) => el('button', { type: 'button', onclick: tun }, text), film = knopf('Semester abspielen', () => { zeit = 0; tempo = 1 / 9; bild.waehle(null); los(); }), halt = knopf('', () => { HIRN.still = !HIRN.still; HIRN.dreht = true; los(); });
  const namen = el('div', { class: 'nh-namen' }), tipp = el('span', { class: 'nh-tipp' }), anker = el('button', { type: 'button', class: 'nh-anker', tabindex: -1 }), wann = el('p', { class: 'nh-wann', 'aria-hidden': 'true' }), sagt = el('p', { class: 'nh-sagt', role: 'status' });
  const dom = el('div', { class: 'nh', style: `height:${H}px`, role: 'group', tabindex: 0, 'aria-label': 'Deine Begriffe als Gehirn. Mit den Pfeiltasten geht es von Begriff zu Begriff, mit Enter öffnest du ihn.' }, leinwand, namen, tipp, anker, wann, el('div', { class: 'nh-knoepfe' }, film, halt), sagt);
  wo.append(dom);
  const begrenzt = (v, a, b) => Math.max(a, Math.min(b, v)), pix = Math.min(2, devicePixelRatio || 1);
  leinwand.width = W * pix; leinwand.height = H * pix;
  HIRN.still ??= ruhig;

  // Schilder: Fächer immer, Namen je nach Platz und Vergrößerung
  const rang = p => g.fuer(p.id).length, schild = (e, wert) => { namen.append(e); return { e, an: null, ...wert }; };
  const F = gruppen.filter(x => x.l.length).map(x => schild(el('a', { class: 'nh-fach', href: x.href, 'data-fach': x.f, tabindex: -1, draggable: 'false' }, el('b', {}, x.f), el('span', {}, x.stand)), { f: x.f, ort: form.mitte.get(x.f) }));
  const N = [], messen = l => l.forEach(s => { s.b = s.e.offsetWidth; s.h = s.e.offsetHeight; }), benennen = l => { const neu = l.filter(p => !p.schild).map(p => p.schild = schild(el('span', { 'data-nz': p.id }, p.name), { p })); messen(neu); N.push(...neu); };
  messen(F);
  benennen(alle.filter(p => !nur || p.fach === nur).sort((a, b) => rang(b) - rang(a) || (a.id < b.id ? -1 : 1)).slice(0, schmal ? 40 : 110));
  const farben = new Map(F.map(({ f, e }) => { const h = getComputedStyle(e).getPropertyValue('--fach').match(/#([0-9a-f]{6})/i)?.[1] || 'b9c6e0'; return [f, [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255)]; }));

  /* ---- Daten für die Grafikkarte ---- */
  const geburt = i => .02 + .84 * ((alle[i].tag + netzStreu(alle[i].id)) / tage.length), M = form.zu.length, punkte = new Float32Array((M + alle.length) * 10), anP = new Float32Array(M + alle.length);
  for (let j = 0; j < M; j++) {
    const i = form.zu[j], c = i < 0 ? [.42, .5, .72] : farben.get(alle[i].fach);
    punkte.set([form.ort[j * 3], form.ort[j * 3 + 1], form.ort[j * 3 + 2], ...i < 0 ? c.map(v => v * .95) : c, i < 0 ? .9 : 1, i < 0 ? 0 : geburt(i), i >= 0 && alle[i].kann ? 1 : 0, 0], j * 10);
  }
  alle.forEach((p, i) => { p.r = (1.5 + Math.min(3.6, Math.sqrt(rang(p)) * .85) + (p.kann ? .8 : 0)) * begrenzt(Math.sqrt(400 / alle.length), 1, 1.7); punkte.set([...p.ort, ...farben.get(p.fach), p.r, geburt(i), p.kann ? 1 : 0, 1], (M + i) * 10); });
  const E = faeden.filter(f => nr.has(f.von) && nr.has(f.zu)).map(f => {  // Fasern biegen sich nach innen
    const a = alle[nr.get(f.zu)], b = alle[nr.get(f.von)], quer = a.fach !== b.fach, t = Math.max(.25, 1 - Math.hypot(...a.ort.map((v, k) => v - b.ort[k])) * .42);
    return { ...f, a: a.ort, b: b.ort, m: a.ort.map((v, k) => (v + b.ort[k]) / 2 * t), farbe: quer ? [.75, .84, 1] : farben.get(a.fach), geburt: Math.max(geburt(nr.get(f.zu)), geburt(nr.get(f.von))) };
  }), TEILE = 12, faser = new Float32Array(E.length * TEILE * 2 * 8), anF = new Float32Array(E.length * TEILE * 2), funken = new Float32Array(E.length * 14), anK = new Float32Array(E.length);
  E.forEach((f, i) => {
    for (let k = 0; k < TEILE * 2; k++) { const t = (k + 1 >> 1) / TEILE, u = 1 - t; faser.set([...f.a.map((v, x) => u * u * v + 2 * u * t * f.m[x] + t * t * f.b[x]), ...f.farbe, t, f.geburt], (i * TEILE * 2 + k) * 8); }
    funken.set([...f.a, ...f.m, ...f.b, ...f.farbe, netzStreu(f.von + f.zu), f.geburt], i * 14);
  });
  const MASS = { punkte: [punkte, anP, [['ort', 3], ['farbe', 3], ['m', 4]], gl.POINTS], faeden: [faser, anF, [['ort', 3], ['farbe', 3], ['m', 2]], gl.LINES], funken: [funken, anK, [['ort', 3], ['ueber', 3], ['nach', 3], ['farbe', 3], ['m', 2]], gl.POINTS] };
  for (const [name, [fest]] of Object.entries(MASS)) { gl.bindBuffer(gl.ARRAY_BUFFER, P[name].fest); gl.bufferData(gl.ARRAY_BUFFER, fest, gl.STATIC_DRAW); }

  /* ---- Blick ---- */
  const D = 4.4, masz = zoom => zoom * Math.min(H * .5 / .98, W * .5 / 1.12);
  const dreher = k => { const c = Math.cos(k.gier), s = Math.sin(k.gier), d = Math.cos(k.nick), e = Math.sin(k.nick); return [c, 0, s, s * e, d, -c * e, -s * d, e, c * d]; };  // Zeilen
  const wohin = ([x, y, z], k, R = dreher(k)) => { const v = [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z], w = (D - v[2]) / D, s = masz(k.zoom) / w; return { x: W / 2 + k.ox + v[0] * s, y: H / 2 + k.oy - v[1] * s, z: v[2], w }; };
  const ruhe = () => nur ? blick(alle.filter(p => p.fach === nur).length ? form.mitte.get(nur).map((v, i) => i ? v : v * (Math.sin(kam.gier) > 0 ? -1 : 1)) : [1, 0, 0], 1.3, .5) : { gier: null, nick: .16, zoom: 1, ox: 0, oy: 0 };
  const rechts = schmal || W < 760 ? 0 : 414;  // Platz für den Zettel
  function blick(ort, zoom, x = (W - rechts) / 2 / W) {  // dreht den Ort nach vorn und schiebt ihn auf x der Breite, am PC in die Mitte neben dem Zettel
    const roh = -Math.atan2(ort[0], ort[2]), k = { gier: roh + Math.round((kam.gier - roh) / 2 / Math.PI) * 2 * Math.PI, nick: begrenzt(Math.atan2(ort[1], Math.hypot(ort[0], ort[2])) * .7, -.7, .95), zoom, ox: 0, oy: 0 }, p = wohin(ort, k);
    return { ...k, ox: W * x - p.x, oy: H * (schmal ? .34 : .5) - p.y };
  }
  let ziel = ruhe(), fest = null, gezeigt = null, zeit = 1.3, tempo = 1, wahl = 0, uhr = 0, vor = 0, sieht = true, zieht = null, schwung = 0, gezogen = false, fokus = null, lage = [];
  if (!HIRN.gesehen && !ruhig) { HIRN.gesehen = true; zeit = 0; tempo = .5; }
  if (ruhig) { Object.assign(kam, ziel, { gier: ziel.gier ?? kam.gier }); wahl = nur ? 1 : 0; }

  function malen(t) {
    uhr = 0;
    if (!dom.isConnected || leinwand.parentNode !== dom || gl.isContextLost()) return;
    const dt = Math.min(.05, Math.max(0, (t - vor) / 1000)), nach = v => 1 - Math.exp(-dt * v); vor = t;
    if (zeit < 1.3) zeit = Math.min(1.3, zeit + dt * tempo);
    const frei = HIRN.dreht && !HIRN.still && !fest && !gezeigt && !zieht && !nur;
    if (!zieht) {
      if (ziel) {
        let rest = 0;
        for (const k in ziel) if (ziel[k] != null) { const d = ziel[k] - kam[k]; kam[k] += d * (ruhig ? 1 : nach(5)); rest += Math.abs(d) * (k[0] === 'o' ? .01 : 1); }
        if (rest < .002) ziel = null;
      }
      if (schwung) { kam.gier += schwung * dt; schwung *= Math.exp(-dt * 3); if (Math.abs(schwung) < .02) schwung = 0; }
      if (frei) kam.gier += dt * .13;
    }
    const soll = fest || gezeigt || nur ? 1 : 0;
    wahl = Math.abs(soll - wahl) < .01 || ruhig ? soll : wahl + (soll - wahl) * nach(9);
    const R = dreher(kam), S = masz(kam.zoom);
    gl.viewport(0, 0, leinwand.width, leinwand.height); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const [name, [daten, , felder, art]] of Object.entries(MASS)) {
      if (!daten.length || name === 'funken' && HIRN.still) continue;
      const { p, fest: puffer, an, u } = P[name], schritt = felder.reduce((a, f) => a + f[1], 0);
      gl.useProgram(p);
      gl.uniformMatrix3fv(u.uR, false, [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]]); gl.uniform4f(u.uS, S / W * 2, S / H * 2, kam.ox / W * 2, -kam.oy / H * 2);
      for (const [k, v] of [['uD', D], ['uPix', pix * begrenzt(masz(1) / 280, .62, 1.3)], ['uZeit', zeit], ['uWahl', wahl], ['uUhr', t / 1000 % 1000], ['uZoom', kam.zoom]]) gl.uniform1f(u[k], v);
      gl.bindBuffer(gl.ARRAY_BUFFER, puffer);
      let ab = 0;
      const an2 = [];
      for (const [f, n] of felder) { const o = gl.getAttribLocation(p, f); if (o >= 0) { gl.enableVertexAttribArray(o); gl.vertexAttribPointer(o, n, gl.FLOAT, false, schritt * 4, ab * 4); an2.push(o); } ab += n; }
      gl.bindBuffer(gl.ARRAY_BUFFER, an);
      const o = gl.getAttribLocation(p, 'an'); gl.enableVertexAttribArray(o); gl.vertexAttribPointer(o, 1, gl.FLOAT, false, 0, 0);
      gl.drawArrays(art, 0, daten.length / schritt);
      for (const x of [...an2, o]) gl.disableVertexAttribArray(x);
    }
    schilder(R);
    wann.textContent = zeit < .9 && tempo < .4 ? tagName(tage[begrenzt(Math.floor((zeit - .02) / .84 * tage.length), 0, tage.length - 1)]) : '';
    halt.textContent = HIRN.still ? 'Weiter' : 'Anhalten';
    if (sieht && (!HIRN.still || ziel || zieht || schwung || zeit < 1.3 || wahl !== soll)) los();
  }
  const los = () => { if (!uhr) { if (performance.now() - vor > 100) vor = performance.now(); uhr = requestAnimationFrame(malen); } };

  function schilder(R) {
    const c = R[6], halb = c / (Math.abs(c) + .15), belegt = [], anfang = zeit < .86;
    lage = alle.map(p => wohin(p.ort, kam, R));
    const passt = (x, y, b, h) => x > 2 && y > 2 && x + b < W - 2 && y + h < H - 2 && !belegt.some(q => x < q[0] + q[2] && x + b > q[0] && y < q[1] + q[3] && y + h > q[1]);
    const setz = (s, x, y, an) => { if (an) { belegt.push([x - 4, y - 2, s.b + 8, s.h + 4]); s.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } if (s.an !== an) { s.an = an; s.e.classList.toggle('da', an); } };
    const t = gezeigt && lage[nr.get(gezeigt)];
    tipp.classList.toggle('da', !!t);
    if (t) { const b = tipp.offsetWidth, h = tipp.offsetHeight, x = begrenzt(t.x - b / 2, 4, W - b - 4), y = t.y + 14 + h > H ? t.y - 14 - h : t.y + 12; tipp.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; belegt.push([x - 6, y - 4, b + 12, h + 8], [t.x - 11, t.y - 11, 22, 22]); }
    belegt.push([0, H - 48, schmal ? W : 300, 48]);  // die Knöpfe
    for (const s of F) {  // das Schild wandert mit dem Blick von einer Hälfte zur anderen
      const p = wohin([s.ort[0] * halb * 1.1, s.ort[1] * 1.12, s.ort[2] * 1.1], kam, R), x = begrenzt(p.x - s.b / 2, 4, W - s.b - 4), y = p.y - s.h / 2;
      setz(s, x, y, !fest && s.f !== nur && p.z > .02 && passt(x, y, s.b, s.h));
    }
    let frei = Math.round((schmal ? 7 : 16) * kam.zoom ** 2.2 * (nur ? 1.2 : 1));
    for (const s of N) {
      const q = lage[nr.get(s.p.id)], x = q.x - s.b / 2, y = q.y + s.p.r * Math.sqrt(kam.zoom) + 3, an = frei > 0 && !anfang && s.p.id !== gezeigt && q.z > (s.an ? .3 : .38) && (!gezeigt || nahe.has(s.p.id)) && passt(x, y, s.b, s.h);
      if (an) frei--;
      setz(s, x, y, an);
    }
  }

  let nahe = new Set();
  function faerben() {  // was hervorsteht: der Weg zum Begriff, sonst das gewählte Fach
    const p = gezeigt, oben = p ? g.oben(p) : new Set(), unten = new Set(p ? [p, ...g.fuer(p)] : []);
    nahe = new Set([...oben, ...unten]);
    if (fest) benennen([...nahe].slice(0, 30).flatMap(id => alle[nr.get(id)] || []));  // am gewählten Begriff trägt jeder Nachbar seinen Namen
    const wert = q => p ? oben.has(q.id) ? 1 : unten.has(q.id) ? .7 : nur && q.fach === nur ? .12 : 0 : q.fach === nur ? .4 : 0, w = alle.map(wert);
    for (let j = 0; j < M; j++) anP[j] = form.zu[j] < 0 ? 0 : w[form.zu[j]] * (p ? .75 : 1);
    anP.set(w, M);
    E.forEach((f, i) => { const v = p ? oben.has(f.von) && oben.has(f.zu) ? 1 : f.zu === p ? .72 : 0 : nur && alle[nr.get(f.von)].fach === nur && alle[nr.get(f.zu)].fach === nur ? .4 : 0; anF.fill(v, i * TEILE * 2, (i + 1) * TEILE * 2); anK[i] = v; });
    for (const [name, [, an]] of Object.entries(MASS)) { gl.bindBuffer(gl.ARRAY_BUFFER, P[name].an); gl.bufferData(gl.ARRAY_BUFFER, an, gl.DYNAMIC_DRAW); }
  }

  const bild = {
    svg: dom, W, hat: id => nr.has(id),
    waehle(id, bleibt = true) {
      const p = alle[nr.get(id)];
      if (bleibt) { if (fest || p) { ziel = p ? blick(p.ort, Math.max(kam.zoom, schmal ? 1.5 : 1.35)) : ruhe(); schwung = 0; } fest = p ? id : null; }
      gezeigt = p ? id : null; tipp.textContent = p?.name || '';
      faerben(); los();
    },
    zeige(id) { id ??= fest; if (id !== gezeigt) bild.waehle(id, false); },
    finde(e, nah = 24) {
      if (!dom.contains(e.target) || e.target.closest('a, .nh-knoepfe') || gezogen || zieht) return null;
      if (e.target.dataset.nz) return e.target.dataset.nz;
      const k = dom.getBoundingClientRect();
      let best = null;
      lage.forEach((q, i) => { if (q.z < 0 || nur && alle[i].fach !== nur) return; const d = Math.hypot(q.x - e.clientX + k.left, q.y - e.clientY + k.top) - alle[i].r - q.z * 4; if (d < nah) { nah = d; best = alle[i].id; } });
      return best;
    },
    kreis(id) {  // Hier landet der Begriff, wenn der Blick angekommen ist
      const p = alle[nr.get(id)];
      if (!p) return null;
      const q = wohin(p.ort, blick(p.ort, Math.max(kam.zoom, schmal ? 1.5 : 1.35)));
      anker.dataset.nz = id; anker.setAttribute('aria-label', p.name); // daneben geht der Zettel auf: am PC am rechten Rand, damit die Nachbarn frei bleiben
      anker.style.transform = `translate(${(q.x - 8).toFixed(1)}px,${(rechts ? 82 : q.y - 8).toFixed(1)}px)`; anker.style.width = `${rechts ? W - rechts - q.x : 16}px`; anker.style.height = schmal ? '44px' : '16px';  // am Handy bleibt auch der Name über dem Zettel
      return anker;
    },
  };

  /* ---- Bedienen: ziehen dreht, Rad und zwei Finger vergrößern, Pfeiltasten springen ---- */
  const finger = new Map(), abstand = () => { const [a, b] = [...finger.values()]; return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; }, groesser = v => { kam.zoom = begrenzt(kam.zoom * v, .8, 5); if (ziel) ziel = null; los(); };
  dom.addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('button')) return;
    finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    zieht = { x: e.clientX, y: e.clientY, weit: abstand() }; gezogen = false; schwung = 0;
  });
  dom.addEventListener('pointermove', e => {
    if (!zieht || !finger.has(e.pointerId)) return;
    const alt = finger.get(e.pointerId), dx = e.clientX - alt.x, dy = e.clientY - alt.y;
    if (!gezogen && finger.size < 2 && Math.hypot(e.clientX - zieht.x, e.clientY - zieht.y) < 5) return;
    finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!gezogen) { gezogen = true; ziel = null; HIRN.dreht = false; dom.setPointerCapture(e.pointerId); dom.classList.add('zieht'); if (gezeigt && !fest) bild.waehle(null, false); }
    if (finger.size > 1) { const w = abstand(); if (zieht.weit) groesser(w / zieht.weit); zieht.weit = w; return; }
    kam.gier += dx / S0(); kam.nick = begrenzt(kam.nick + dy / S0(), -1.3, 1.3);
    schwung = dx / S0() * 60 * .5 + schwung * .5; zieht.zuletzt = performance.now();
    los();
  });
  const S0 = () => masz(kam.zoom) * .9, ab = e => {
    if (!finger.delete(e.pointerId) || finger.size) return;
    if (!gezogen || performance.now() - (zieht.zuletzt || 0) > 80 || ruhig) schwung = 0;
    schwung = begrenzt(schwung, -5, 5); zieht = null; dom.classList.remove('zieht'); los();
    if (gezogen) setTimeout(() => { gezogen = false; }, 0);  // der Klick, der jetzt noch kommt, gehört zum Ziehen
  };
  for (const t of ['pointerup', 'pointercancel']) dom.addEventListener(t, ab);
  dom.addEventListener('click', e => { if (gezogen) { e.stopPropagation(); e.preventDefault(); } }, true);  // wer nur dreht, dem geht kein Zettel zu und kein Fach auf
  dom.addEventListener('wheel', e => { if (e.deltaY > 0 && kam.zoom <= .8) return; e.preventDefault(); groesser(Math.exp(-begrenzt(e.deltaY, -120, 120) * .0016)); }, { passive: false });
  dom.addEventListener('keydown', e => {
    if (e.target !== dom && e.target !== anker) return;
    if (e.key === 'Escape' && fokus) { fokus = null; return bild.waehle(null); }
    if (e.key === '+' || e.key === '-') return groesser(e.key === '+' ? 1.2 : 1 / 1.2);
    if ((e.key === 'Enter' || e.key === ' ') && e.target === dom && fokus) { e.preventDefault(); return void dom.dispatchEvent(new CustomEvent('hirn-auf', { bubbles: true, detail: fokus })); }
    const [rx, ry] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key] || [];
    if (rx == null) return;
    e.preventDefault();
    const da = fokus && lage[nr.get(fokus)] || { x: W / 2 - rx, y: H / 2 - ry };
    let best = null, weit = Infinity;
    alle.forEach((p, i) => { const q = lage[i], v = (q.x - da.x) * rx + (q.y - da.y) * ry, d = v + 2.5 * Math.abs((q.x - da.x) * ry + (q.y - da.y) * rx); if (p.id !== fokus && (!nur || p.fach === nur) && q.z > .1 && v > 1 && d < weit) { weit = d; best = p; } });
    if (!best) return;
    fokus = best.id; bild.waehle(fokus); sagt.textContent = `${best.name}, ${best.fach}, ${best.kann ? 'gewusst' : 'noch offen'}`;
  });
  new IntersectionObserver((l, o) => { sieht = l.at(-1).isIntersecting; if (!dom.isConnected) o.disconnect(); else if (sieht) los(); }).observe(dom);
  faerben(); malen(vor = performance.now());
  return bild;
}
