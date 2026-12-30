// Bild zum Begriffsnetz (beta/netzbild.js): gleiche Daten, gleiches Bild; nichts überlappt; auch leere und riesige Netze. node beta/netzbild.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
runInThisContext(readFileSync(new URL('./netzbild.js', import.meta.url), 'utf8') + ';globalThis.N = { netzStreu, netzGraph, netzAuswahl, netzKraft, netzInseln, netzSpalten, netzZeilen, netzStrich };');
const { netzStreu, netzGraph, netzAuswahl, netzKraft, netzInseln, netzSpalten, netzZeilen } = globalThis.N;

// Netz aus n Begriffen, jeder baut auf höchstens zwei früheren auf
const ids = n => Array.from({ length: n }, (_, i) => `Fach|begriff ${i}`);
const netz = n => ids(n).flatMap((von, i, l) => i % 7 ? [...new Set([Math.floor(netzStreu(von) * i), Math.floor(netzStreu(von + 'x') * i / 3)])].map(j => ({ von, zu: l[j] })) : []);
const breit = t => t.length * 7.2;

{ // Wege nach oben und unten, auch im Kreis (kommt vom Server nicht, darf aber nie hängen)
  const g = netzGraph([{ von: 'c', zu: 'b' }, { von: 'b', zu: 'a' }, { von: 'a', zu: 'c' }, { von: 'd', zu: 'c' }]);
  assert.deepEqual([...g.oben('d')].sort(), ['a', 'b', 'c', 'd']); assert.deepEqual([...g.unten('a')].sort(), ['a', 'b', 'c', 'd']);
  assert.equal(netzSpalten(new Set(['a', 'b', 'c', 'd']), [{ von: 'c', zu: 'b' }, { von: 'b', zu: 'a' }, { von: 'a', zu: 'c' }], { hoehe: () => 20, luft: 4, H: 100 }).Y.size, 4);
}
{ // Auswahl: alle Begriffe der Ausgabe bleiben, dazu nur Grundlagen, nie mehr als Platz ist
  const E = netz(200), g = netzGraph(E), hier = ids(200).slice(180), a = netzAuswahl(hier, g);
  assert.ok(hier.every(id => a.has(id)) && a.size > 20 && a.size <= 32);
  for (const id of a) assert.ok(hier.includes(id) || hier.some(h => g.oben(h).has(id)), 'nur Grundlagen');
  assert.equal(netzAuswahl(ids(40), netzGraph([])).size, 40); assert.equal(netzAuswahl([], g).size, 0);
}
for (const n of [1, 2, 12, 32, 45]) { // Karte einer Ausgabe: im Rahmen, Namen überlappen nicht, immer gleich
  const E = netz(n), g = netzGraph(E), W = 760, H = Math.max(380, n * 15300 / W), kasten = id => ({ b: 60 + netzStreu(id) * 80, h: 56, cy: 16 });
  const mach = () => netzKraft(new Set(ids(n)), E, g, { W, H, kasten, lang: 84, stoss: 150, zug: .035, schief: Math.sqrt(W / H), runden: 900 }), p = mach(), l = [...p].map(([id, q]) => ({ ...q, ...kasten(id), cy: q.oben ? -16 : 16 }));
  assert.deepEqual([...p], [...mach()], 'gleiche Daten, gleiches Bild');
  let schlimm = 0;
  l.forEach((a, i) => {
    assert.ok(Math.abs(a.x) + a.b / 2 <= W / 2 + 1 && Math.abs(a.y + a.cy) + a.h / 2 <= H / 2 + 1, `${n}: im Rahmen`);
    for (const b of l.slice(i + 1)) schlimm = Math.max(schlimm, Math.min((a.b + b.b) / 2 - Math.abs(a.x - b.x), (a.h + b.h) / 2 - Math.abs(a.y + a.cy - b.y - b.cy)));
  });
  assert.ok(schlimm < 9, `${n}: Namen überlappen um ${schlimm.toFixed(1)} px`);  // 10 px Luft stecken im Kasten
}
for (const n of [1, 30, 360]) { // Lernweg: Grundlage immer links, in der Spalte überlappt nichts
  const E = netz(n), hoehe = id => 20 + netzStreu(id) * 30, S = netzSpalten(new Set(ids(n)), E, { hoehe, luft: 4, H: 300 }), je = Map.groupBy(ids(n), id => S.spalte.get(id));
  for (const { von, zu } of E) assert.ok(S.spalte.get(zu) < S.spalte.get(von), 'Grundlage steht links');
  for (const l of je.values()) l.sort((a, b) => S.Y.get(a) - S.Y.get(b)).forEach((id, i) => {
    assert.ok(S.Y.get(id) - hoehe(id) / 2 > -.01 && S.Y.get(id) + hoehe(id) / 2 < S.H + .01, 'im Rahmen');
    if (i) assert.ok(S.Y.get(id) - S.Y.get(l[i - 1]) > (hoehe(id) + hoehe(l[i - 1])) / 2 + 3.9, 'überlappt nicht');
  });
}
for (const [zahlen, W, H, schmal] of [[[359, 233, 193, 179, 89], 1080, 640, false], [[1500], 1080, 640, false], [[3, 1, 1], 1080, 640, false], [Array(12).fill(40), 1080, 640, false], [[359, 233, 1], 340, 0, true]]) { // Inseln: im Bild, getrennt
  const { inseln, H: hoch } = netzInseln(zahlen, W, H, schmal);
  inseln.forEach((a, i) => {
    assert.ok(a.x - a.r >= 0 && a.x + a.r <= W && a.y - a.r >= 30 && a.y + a.r <= hoch, `Insel ${i} von ${zahlen} im Bild`);
    for (const b of inseln.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r, 'Inseln berühren sich nicht');
  });
}
assert.deepEqual(netzZeilen('Hinreichende Optimalität bei Konkavität', 128, breit), ['Hinreichende', 'Optimalität bei', 'Konkavität']);
assert.deepEqual(netzZeilen('Hesse-Matrix', 50, breit), ['Hesse-', 'Matrix']); assert.deepEqual(netzZeilen('Ω', 128, breit), ['Ω']);
assert.ok(netzZeilen('x'.repeat(200), 128, breit).every(z => breit(z) <= 128 * 1.7)); assert.equal(netzZeilen('ein sehr langer Name mit wirklich vielen Wörtern und noch mehr davon', 60, breit).length, 3);

for (const n of [360, 1500]) { // Dauer: ein ganzes Fach, und eines mit 1500 Begriffen
  const E = netz(n), g = netzGraph(E), t = performance.now();
  netzKraft(new Set(ids(n)), E, g, { lang: 15, stoss: 95, zug: .04, fest: 1.6, runden: Math.min(360, Math.ceil(9e7 / n ** 2)) });
  const k = performance.now() - t, u = performance.now();
  netzSpalten(new Set(ids(n)), E, { hoehe: () => 12, luft: .5, H: 580 });
  console.log(`${n} Begriffe: Karte ${k.toFixed(0)} ms, Lernweg ${(performance.now() - u).toFixed(0)} ms`);
  assert.ok(k < 3000 && performance.now() - u < 3000, 'zu langsam');
}
runInThisContext(readFileSync(new URL('./spaeter/hirn.js', import.meta.url), 'utf8') + ';globalThis.hirnForm = hirnForm;');
for (const zahlen of [[360, 234, 191, 179, 88, 13, 4], [1500], [1], [3, 0, 1], Array(14).fill(9)]) { // Gehirn: jeder Begriff ein eigener Platz auf der Rinde, im Bild, immer gleich
  const gruppen = zahlen.map((n, i) => ({ f: `F${i}`, l: ids(n).map((id, k) => ({ id: `${i}|${id}`, x: k % 19, y: Math.floor(k / 19) })) })), t = performance.now(), { ort, zu, begriff, mitte } = globalThis.hirnForm(gruppen, 24000), dauer = performance.now() - t, n = zahlen.reduce((a, b) => a + b);
  assert.equal(begriff.size, n); assert.equal(new Set([...begriff.values()].map(String)).size, n, 'keine zwei am selben Platz');
  assert.ok(ort.every(v => Math.abs(v) < 1.2) && mitte.size === zahlen.filter(Boolean).length);
  assert.equal(new Set(zu).size, n + 1, 'jeder Begriff hat ein Feld, Kleinhirn und Stamm keines');
  assert.deepEqual([...begriff], [...globalThis.hirnForm(gruppen, 24000).begriff], 'gleiche Daten, gleiches Gehirn');
  if (zahlen[0] > 100) {  // Nachbarn auf der Karte sind auch hier näher als beliebige andere
    const l = gruppen[0].l, weit = (a, b) => Math.hypot(...begriff.get(a.id).map((v, k) => v - begriff.get(b.id)[k])), mittel = f => l.slice(1).reduce((a, p, i) => a + weit(p, f(i)), 0) / (l.length - 1);
    assert.ok(mittel(i => l[i]) < .6 * mittel(i => l[(i * 7 + 90) % l.length]), 'Nachbarn bleiben beieinander');
  }
  assert.ok(dauer < 2000, `Gehirn zu langsam: ${dauer}`);
}
assert.equal(globalThis.hirnForm([], 2000).begriff.size, 0);
console.log('Bild zum Begriffsnetz ok');
