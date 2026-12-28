// Zusammenführen zweier Geräte im Heft (heftMischen in beta/spaeter/notizen.js): Nichts geht verloren, Gelöschtes bleibt gelöscht, alle Geräte enden gleich. node beta/heft.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
runInThisContext('const GETRENNT = false;' + readFileSync(new URL('./spaeter/notizen.js', import.meta.url), 'utf8') + ';globalThis.mischen = heftMischen;');
const { mischen } = globalThis, kopie = x => JSON.parse(JSON.stringify(x));
const strich = (id, x = 0) => ({ id, w: 'Stift', p: [[x, 0, 1]] }), text = (id, t) => ({ id, w: 'Text', text: t, x: 5, y: 5, size: 20 });
const blatt = (id, items = [], dazu) => ({ id, w: 1440, h: 1018, typ: 'Punkte', items, ...dazu }), heft = (...l) => ({ sets: { '': l } });
const ids = d => [...Object.values(d.sets).flat(), ...d.side || []].flatMap(p => p.items.map(z => z.id)).sort();

{ // Die Regeln einzeln
  const basis = heft(blatt('s', [strich('a'), strich('b'), text('t', 'alt')]));
  let hier = kopie(basis), dort = kopie(basis);
  assert.equal(mischen(hier, dort, basis), false); assert.deepEqual(hier, basis);
  hier.sets[''][0].items.push(strich('h')); dort.sets[''][0].items.push(strich('d'));
  assert.equal(mischen(hier, dort, basis), true); assert.deepEqual(ids(hier), ['a', 'b', 'd', 'h', 't']);
  // dort gelöscht: weg. Hier gelöscht: kommt nicht zurück. Hier geändert und dort gelöscht: bleibt
  hier = kopie(basis); dort = kopie(basis);
  hier.sets[''][0].items.splice(0, 1); hier.sets[''][0].items[1].text = 'neu'; dort.sets[''][0].items = [dort.sets[''][0].items[0]];
  mischen(hier, dort, basis); assert.deepEqual(ids(hier), ['t']); assert.equal(hier.sets[''][0].items[0].text, 'neu');
  // hier gelöscht, dort inzwischen geändert: bleibt
  hier = kopie(basis); dort = kopie(basis); hier.sets[''][0].items = []; dort.sets[''][0].items[2].text = 'dort';
  mischen(hier, dort, basis); assert.deepEqual(ids(hier), ['t']);
  // derselbe Text auf beiden Seiten geändert: beide bleiben lesbar
  hier = kopie(basis); dort = kopie(basis); hier.sets[''][0].items[2].text = 'eins'; dort.sets[''][0].items[2].text = 'zwei';
  mischen(hier, dort, basis); assert.deepEqual(hier.sets[''][0].items.filter(z => z.w === 'Text').map(z => z.text), ['eins', 'zwei']);
  // nur dort geändert: gilt, auch das Papier
  hier = kopie(basis); dort = kopie(basis); dort.sets[''][0].items[2].text = 'dort'; dort.sets[''][0].farbe = 'creme';
  mischen(hier, dort, basis); assert.deepEqual(hier, dort);
  delete dort.sets[''][0].farbe; mischen(hier, dort, kopie(hier)); assert.ok(!('farbe' in hier.sets[''][0]));
  // Hier nur verschoben oder neu umbrochen, dort weitergeschrieben (oder umgekehrt): ein Feld, der neue Text gilt
  hier = kopie(basis); dort = kopie(basis); hier.sets[''][0].items[2].x = 99; dort.sets[''][0].items[2].text = 'weiter';
  let h2 = kopie(hier), d2 = kopie(dort);
  mischen(hier, dort, basis); assert.deepEqual(hier.sets[''][0].items.slice(2).map(z => z.text), ['weiter']);
  mischen(d2, h2, basis); assert.deepEqual(d2.sets[''][0].items.slice(2).map(z => z.text), ['weiter']);
  // Neues liegt dort, wo es das andere Gerät hingelegt hat: ein ausgeschnittenes Bild unter der Schrift, nicht darüber
  hier = kopie(basis); dort = kopie(basis); hier.sets[''][0].items.push(strich('h')); dort.sets[''][0].items.unshift({ id: 'bild', w: 'Bild' }); dort.sets[''][0].items.splice(2, 0, strich('d'));
  mischen(hier, dort, basis); assert.deepEqual(hier.sets[''][0].items.map(z => z.id), ['bild', 'a', 'd', 'b', 't', 'h']);
  hier = kopie(basis); hier.sets[''][0].items.reverse(); mischen(hier, basis, basis); assert.deepEqual(hier, basis);  // hat sonst niemand etwas: dieselbe Reihenfolge wie dort
  // ohne gemeinsamen Stand wird nichts gelöscht
  hier = heft(blatt('s', [strich('a')])); mischen(hier, heft(blatt('s', [strich('b')])), null); assert.deepEqual(ids(hier), ['a', 'b']);
}
{ // Beide beginnen dasselbe Heft: Das leere Blatt wird zum anderen, Folien erkennt man an PDF und Seite, ein Nebenheft entsteht nicht aus dem Nichts
  const hier = { sets: { '': [blatt('x')], pdf: [1, 2].map(n => blatt('h' + n, n === 2 ? [strich('h')] : [], { src: 'pdf', n })) } };
  const dort = { sets: { '': [blatt('y', [strich('d')])], pdf: [1, 2].map(n => blatt('d' + n, [strich('p' + n)], { src: 'pdf', n })) }, side: [] };
  const offen = hier.sets[''][0];
  mischen(hier, dort, null);
  assert.equal(hier.sets[''].length, 1); assert.equal(hier.sets[''][0], offen);  // dasselbe Objekt: Das Blatt ist gerade offen
  assert.deepEqual(ids(hier), ['d', 'h', 'p1', 'p2']); assert.equal(hier.sets.pdf.length, 2); assert.ok(!hier.side);
  mischen(hier, { sets: {}, side: [blatt('n', [strich('n')])] }, null); assert.deepEqual(hier.side.map(p => p.id), ['n']);
  // neue Blätter kommen hinter das, hinter dem sie dort liegen
  const a = heft(blatt('1', [strich('q')]), blatt('2', [strich('r')])), b = kopie(a); b.sets[''].splice(1, 0, blatt('neu', [strich('s')]));
  mischen(a, b, kopie(a)); assert.deepEqual(a.sets[''].map(p => p.id), ['1', 'neu', '2']);
}
{ // Drei Geräte, zufällig: schreiben, ändern, löschen, neue Blätter, Antworten gehen verloren, Geräte schließen
  let saat = 7; const zufall = n => (saat = saat * 48271 % 2147483647) % n;
  for (let lauf = 0; lauf < 400; lauf++) {
    const aendern = lauf % 2, verluste = lauf % 4 > 1; let konto = null, nr = 0; const weg = new Set(), alle = new Set();
    const geraete = [0, 1, 2].map(i => ({ data: heft(blatt('leer' + i)), sha: null, basis: null, unterwegs: [], dirty: false }));
    const holen = g => { mischen(g.data, kopie(konto.data), g.unterwegs.includes(konto.sha) ? kopie(konto.data) : g.basis); g.sha = konto.sha; g.basis = kopie(konto.data); g.unterwegs = []; };
    const senden = (g, verloren) => {
      for (let i = 0; g.dirty && i < 5; i++) {
        const json = JSON.stringify(g.data);
        if ((konto?.sha || null) !== g.sha) { holen(g); continue; }
        g.unterwegs.push(json); konto = { data: JSON.parse(json), sha: json };
        if (verloren) return;
        Object.assign(g, { sha: json, basis: JSON.parse(json), unterwegs: [], dirty: false });
      }
    };
    for (let i = 0; i < 40; i++) {
      const g = geraete[zufall(3)], seiten = g.data.sets[''], p = seiten[zufall(seiten.length)], z = p.items[zufall(p.items.length || 1)];
      const was = zufall(10);
      if (was < 4) { p.items.push(strich('z' + ++nr)); alle.add('z' + nr); g.dirty = true; }
      else if (was < 5 && z) { p.items = p.items.filter(x => x !== z); weg.add(z.id); g.dirty = true; }
      else if (was < 6 && z && aendern) { z.p = [[zufall(999), 1, 1]]; g.dirty = true; }
      else if (was < 7) { seiten.splice(zufall(seiten.length) + 1, 0, blatt('b' + ++nr)); g.dirty = true; }
      else if (was < 9) senden(g, verluste && !zufall(3));
      else if (konto && !g.dirty && g.sha !== konto.sha) holen(g);
    }
    for (let r = 0; r < 3; r++) for (const g of geraete) { senden(g); if (konto && g.sha !== konto.sha) holen(g); }
    for (const g of geraete) {
      const da = ids(g.data);
      assert.equal(new Set(da).size, da.length, 'doppelt');
      assert.deepEqual(da, ids(geraete[0].data), 'Geräte verschieden, Lauf ' + lauf);
      const blaetter = d => Object.fromEntries(d.sets[''].map(p => [p.id, p.items]));
      assert.deepEqual(blaetter(g.data), blaetter(geraete[0].data), 'Inhalt oder Reihenfolge verschieden, Lauf ' + lauf);
      if (!aendern && !verluste) for (const id of weg) assert.ok(!da.includes(id), `${id} ist wieder da, Lauf ${lauf}`);  // nur wenn niemand es sonst geändert hat
      for (const id of alle) assert.ok(da.includes(id) || weg.has(id), `${id} verloren, Lauf ${lauf}`);
    }
  }
}
{ // Während ein Heft Seite für Seite zu Text wird, kommt der Stand des anderen Geräts dazu: Was in die Ablage geht, passt zusammen
  const quelle = readFileSync(new URL('./spaeter/notizen.js', import.meta.url), 'utf8').replace(/\r/g, ''), hol = n => quelle.match(new RegExp(`(async )?function ${n}\\([\\s\\S]*?\\n}`))[0];
  runInThisContext(`{const document={hidden:false},luft=()=>pause(),db=async(k,v)=>ablage.push(v);${hol('alsText')};${hol('persist')};globalThis.sichern=persist}`);
  const alt = heft(blatt('s', [strich('a')])), r = { user: 1, path: 'x', rev: 1, sha: '1', basis: JSON.stringify(alt), data: kopie(alt) };
  globalThis.ablage = []; globalThis.pause = async () => { if (r.sha === '2') return; r.data.sets[''][0].items.push(strich('dort')); r.rev++; r.sha = '2'; r.basis = JSON.stringify(r.data); };
  await globalThis.sichern(r);
  const [x] = globalThis.ablage; assert.deepEqual([x.sha, ids(JSON.parse(x.json)), ids(JSON.parse(x.basis))], ['1', ['a'], ['a']]);
}
console.log('Heft zusammenführen: ok');
