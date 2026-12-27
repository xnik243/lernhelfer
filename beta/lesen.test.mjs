// Auslesen in beta/lesen.js: Dateitypen und frühere Fehler, ohne Netz und ohne KI. Die Bildteile (Canvas) sind ersetzt, die prüft server/test_beta.py im Browser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInThisContext } from 'node:vm';
import { deflateRawSync } from 'node:zlib';
const lib = n => createRequire(import.meta.url)(`../lib/${n}-3.11.174.min.js`), g = globalThis;
g.window = g;
g.pdfjsWorker = lib('pdf.worker'); g.pdfjsLib = lib('pdf');
pdfjsLib.setVerbosityLevel?.(0);
runInThisContext(readFileSync(new URL('./lesen.js', import.meta.url), 'utf8'));  // klassisches Skript wie im Browser: Funktionen werden global und lassen sich ersetzen
g.seitenBild = async seite => seite.pageNumber;
g.grafikSeiten = async () => [];
g.bildText = async () => { throw new Error('keine KI erwartet'); };

const u8 = s => typeof s === 'string' ? new TextEncoder().encode(s) : s;
function zip(teile) {  // {Name: Inhalt} → ZIP
  const lokal = [], zentral = []; let ort = 0;
  for (const [name, inhalt] of teile) {
    const n = Buffer.from(name), d = deflateRawSync(u8(inhalt)), l = Buffer.alloc(30), z = Buffer.alloc(46);
    l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(8, 8); l.writeUInt32LE(d.length, 18); l.writeUInt16LE(n.length, 26);
    z.writeUInt32LE(0x02014b50, 0); z.writeUInt16LE(8, 10); z.writeUInt32LE(d.length, 20); z.writeUInt16LE(n.length, 28); z.writeUInt32LE(ort, 42);
    lokal.push(l, n, d); zentral.push(z, n); ort += 30 + n.length + d.length;
  }
  const c = Buffer.concat(zentral), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(teile.length, 10); e.writeUInt32LE(c.length, 12); e.writeUInt32LE(ort, 16);
  return new Uint8Array(Buffer.concat([...lokal, c, e]));
}
function pdf(...seiten) {  // je Eintrag eine Seite mit diesem Text
  const o = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Count ${seiten.length}/Kids[${seiten.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}]>>`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  for (const t of seiten) { const s = `BT /F 12 Tf 50 700 Td (${t}) Tj ET`; o.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F 3 0 R>>>>/Contents ${o.length + 2} 0 R>>`, `<</Length ${s.length}>>stream\n${s}\nendstream`); }
  let t = '%PDF-1.4\n'; const orte = o.map((x, i) => { const p = t.length; t += `${i + 1} 0 obj${x}endobj\n`; return p; }), x = t.length;
  return u8(t + `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${orte.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${o.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
}
const lies = async (name, daten) => JSON.parse(JSON.stringify(await textAus(name, u8(daten), () => {})));
const LANG = 'Ein Satz mit mehr als zwanzig Zeichen.', KAPUTT = 'die PDF ist beschädigt';

// PDF: Eine leere Seite verschiebt die Nummern nicht. Fehlt die KI bei einer Seite, bleibt der Rest, und die Lücke steht dabei
g.bildText = async bild => { if (bild === 2) throw new Error('Budget aufgebraucht'); return ''; };
assert.deepEqual(await lies('a.pdf', pdf(LANG, '', '', LANG)), [{ name: 'a.pdf', text: `[Seite 1]\n${LANG}\n\n[Seite 2]\n\n[Seite 3]\n\n[Seite 4]\n${LANG}`, luecke: 'Seite 2 unvollständig: Budget aufgebraucht', offen: [2] }]);
assert.deepEqual(await lies('a.pdf', pdf('', '')), [{ name: 'a.pdf', fehler: 'Budget aufgebraucht' }], 'nur Bilder und keine KI: ihr Grund, nicht „kein Text“');
g.grafikSeiten = async () => [1, 3]; g.bildText = async bild => { if (bild === 3) throw new Error('Netz weg'); return '[Abbildung: Kurve mit zwei Achsen und Schnittpunkt]\n[Abbildung: Keine Abbildung vorhanden]'; };
assert.deepEqual(await lies('a.pdf', pdf(LANG, LANG, LANG)), [{ name: 'a.pdf', text: `[Seite 1]\n${LANG}\n[Abbildung: Kurve mit zwei Achsen und Schnittpunkt]\n\n[Seite 2]\n${LANG}\n\n[Seite 3]\n${LANG}`, luecke: 'Seite 3 unvollständig: Netz weg', offen: [3] }]);
g.grafikSeiten = async () => [];
// Nachlesen: Nur die offenen Seiten gehen noch einmal an die KI, auch in einer ZIP. Leer heißt gelesen, undefined offen
const gefragt = [], bekannt = [, 'schon da', undefined, ''];
g.bildText = async bild => { gefragt.push(bild); return `neu ${bild}`; };
for (const [name, daten] of [['a.pdf', pdf('', '', '', '')], ['M.zip', zip([['a.pdf', pdf('', '', '', '')]])]]) {
  gefragt.length = 0;
  const [x] = await textAus(name, daten, () => {}, 0, n => n === (name === 'a.pdf' ? n : 'M/a.pdf') ? bekannt : undefined);
  assert.deepEqual([gefragt, x.text, x.offen], [[2, 4], '[Seite 1]\nschon da\n\n[Seite 2]\nneu 2\n\n[Seite 3]\n\n[Seite 4]\nneu 4', undefined], name);
}
// Was ein zweiter Versuch nicht ändert, ist dauerhaft: genau dieses Bild nimmt die KI nie. Kein Guthaben und kein Netz sind es nicht
const kiFehler = (...status) => { g.bildText = async bild => { throw Object.assign(new Error('KI ' + status[bild - 1]), { status: status[bild - 1] }); }; };
// 400 zu jedem Bild: Dann passt gerade die Anfrage nicht, und alles bleibt offen
kiFehler(0, 400, 429); assert.deepEqual((await lies('a.pdf', pdf(LANG, '', '')))[0].offen, [2, 3]);
runInThisContext('kiGeht = true');
kiFehler(0, 400, 429); assert.deepEqual((await lies('a.pdf', pdf(LANG, '', '')))[0].offen, [3]);
kiFehler(0, 413); { const [x] = await lies('a.pdf', pdf(LANG, '')); assert.deepEqual([x.luecke, x.offen], ['Seite 2 unvollständig: KI 413', undefined]); }
for (const [status, soll] of [[[400, 413], true], [[400, 503], undefined], [[402, 402], undefined], [[undefined, undefined], undefined]]) { kiFehler(...status); assert.equal((await lies('a.pdf', pdf('', '')))[0].dauerhaft, soll, String(status)); }
{ kiFehler(0, 503); const [x] = await textAus('a.pdf', pdf(LANG, ''), () => {}, 0, () => [, 'x'.repeat(300000)]); assert.match(x.text, /gekürzt\]$/); assert.deepEqual([x.luecke, x.offen], ['Seite 2 unvollständig: KI 503', undefined], 'hinter dem Schnitt läse die KI sie jedes Mal neu'); }
g.bildText = async () => { throw new Error('keine KI erwartet'); };

// Eine kaputte PDF zwischen zwei guten hält nichts auf, auch in einer ZIP in der ZIP
const mappe = zip([['1.pdf', pdf(LANG)], ['2.pdf', '%PDF-1.4 kaputt'], ['3.pdf', pdf(LANG)], ['__MACOSX/x', ''], ['innen.zip', zip([['Übung.txt', 'tief']])]]);
assert.deepEqual((await lies('Mappe.zip', mappe)).map(x => [x.name, x.fehler || x.text]), [['Mappe/1.pdf', `[Seite 1]\n${LANG}`], ['Mappe/2.pdf', KAPUTT], ['Mappe/3.pdf', `[Seite 1]\n${LANG}`], ['Mappe/innen/Übung.txt', 'tief']]);

// PowerPoint: Reihenfolge wie in der Präsentation, nicht nach Dateinummer; auch eine leere Folie zählt
const folie = (...absaetze) => `<p:sld>${absaetze.map(a => `<a:p>${a}</a:p>`).join('')}</p:sld>`, a = t => `<a:r><a:t>${t}</a:t></a:r>`;
const folien = [['ppt/slides/slide1.xml', folie(a('Angebot &amp; Nachfrage'))], ['ppt/slides/slide2.xml', folie(a('Ende'))], ['ppt/slides/slide3.xml', folie()], ['ppt/slides/slide10.xml', folie(a('oben') + '<a:br><a:rPr/></a:br>' + a('unten'))]];
const ordnung = [['ppt/presentation.xml', '<p:sldIdLst>' + [1, 3, 10, 2].map(n => `<p:sldId id="${n + 255}" r:id="rId${n}"/>`).join('') + '</p:sldIdLst>'],
  ['ppt/_rels/presentation.xml.rels', [1, 2, 3, 10].map(n => `<Relationship Target="${n === 3 ? '/ppt/' : ''}slides/slide${n}.xml" Id="rId${n}"/>`).join('')]];
assert.equal((await lies('a.pptx', zip([...folien, ...ordnung])))[0].text, '[Folie 1]\nAngebot & Nachfrage\n\n[Folie 2]\n\n[Folie 3]\noben\nunten\n\n[Folie 4]\nEnde');
assert.equal((await lies('a.pptx', zip(folien)))[0].text, '[Folie 1]\nAngebot & Nachfrage\n\n[Folie 2]\nEnde\n\n[Folie 3]\n\n[Folie 4]\noben\nunten', 'ohne Reihenfolge nach Dateinummer, 2 vor 10');
assert.deepEqual(await lies('a.pptx', zip([folien[2]])), [{ name: 'a.pptx', fehler: 'kein Text gefunden', dauerhaft: true }]);
// Was in PowerPoint nicht als einfacher Text dasteht: Tabellen, Formeln, SmartArt, Diagramme, Bilder
{ const m = t => '<m:r><m:t>' + t + '</m:t></m:r>', x = (art, ...teile) => '<m:' + art + '><m:' + art + 'Pr/>' + teile.join('') + '</m:' + art + '>', T = (n, i) => '<m:' + n + '>' + i + '</m:' + n + '>', formel = i => a('F: ') + '<mc:AlternateContent><mc:Choice Requires="a14"><a14:m><m:oMath xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math">' + i + '</m:oMath></a14:m></mc:Choice><mc:Fallback>' + a('BILD') + '</mc:Fallback></mc:AlternateContent>';
  const text = async (...absaetze) => (await lies('a.pptx', zip([['ppt/slides/slide1.xml', folie(...absaetze)]])))[0].text.slice(10);
  assert.equal(await text(formel(m('E=') + x('f', T('num', x('sSup', T('e', m('q')), T('sup', m('t'))) + m('−1')), T('den', m('q−1'))))), 'F: \\(E=\\frac{q^{t}−1}{q−1}\\)', 'Bruch mit Potenz');
  assert.equal(await text(formel('<m:nary><m:naryPr><m:chr m:val="∑"/></m:naryPr>' + T('sub', m('i=1')) + T('sup', m('n')) + T('e', x('sSub', T('e', m('x')), T('sub', m('i')))) + '</m:nary>' + x('rad', '<m:deg/>', T('e', m('a &lt; b'))) + x('d', T('e', m('p')))) ), 'F: \\(∑_{i=1}^{n} x_{i}\\sqrt{a < b}(p)\\)');
  assert.equal(await text(formel(x('sSup', T('e', x('d', T('e', x('func', T('fName', m('ln')), T('e', m('x'))) + m('+1')))), T('sup', m('2'))))), 'F: \\({(ln x+1)}^{2}\\)');
  // Kein Zeichen einer Formel geht verloren, egal was worin steht
  const ARG = { f: ['num', 'den'], sSup: ['e', 'sup'], sSub: ['e', 'sub'], sSubSup: ['e', 'sub', 'sup'], sPre: ['sub', 'sup', 'e'], rad: ['deg', 'e'], nary: ['sub', 'sup', 'e'], d: ['e', 'e'], bar: ['e'], acc: ['e'], limLow: ['e', 'lim'], limUpp: ['e', 'lim'], func: ['fName', 'e'], box: ['e'], borderBox: ['e'], groupChr: ['e'], phant: ['e'], eqArr: ['e', 'e'], m: ['mr'] };
  const baue = (art, innen, z) => x(art, ...ARG[art].map((n, i) => n === 'mr' ? T('mr', T('e', m('q' + z + 'a') + innen) + T('e', m('q' + z + 'b'))) : T(n, m('q' + z + i + 'v') + (i === ARG[art].length - 1 ? innen : '') + m('q' + z + i + 'n'))));
  for (const aussen of Object.keys(ARG)) for (const innen of Object.keys(ARG)) { const f = baue(aussen, baue(innen, baue('func', '', 3), 2), 1), da = await text(formel(f)); for (const [, t] of f.matchAll(/<m:t>([^<]*)</g)) assert.ok(da.includes(t), aussen + ' um ' + innen + ': ' + t + ' fehlt in ' + da); }
  const zelle = (...t) => '<a:tc><a:txBody>' + t.map(t => '<a:p>' + a(t) + '</a:p>').join('') + '</a:txBody></a:tc>', zeile = (...z) => '<a:tr h="1">' + z.join('') + '</a:tr>';
  assert.equal(await text('</a:p>' + zeile(zelle('Gut'), zelle('Preis', 'in €')) + zeile(zelle('Brot'), zelle('3')) + zeile(zelle('Rahmen', 'zwei')) + '<a:tableStyleId>{5C22544A}</a:tableStyleId><a:p>'), 'Gut | Preis in €\nBrot | 3\nRahmen\nzwei');
  const bild = n => '<p:pic><a:blip r:embed="' + n + '"><a:extLst/></a:blip></p:pic>', foto = new Uint8Array(4000), rel = (...z) => z.map(([id, t]) => '<Relationship Id="' + id + '" Target="' + t + '"/>').join('');
  const datei = [1, 2, 3].flatMap(n => [['ppt/slides/slide' + n + '.xml', folie(a('Folie') + bild('logo') + (n === 1 ? bild('b') + '<dgm:relIds r:dm="s" r:lo="x"/>' : n === 2 ? bild('b') + bild('c') + '<c:chart r:id="d"/>' : bild('klein')))],
    ['ppt/slides/_rels/slide' + n + '.xml.rels', rel(['logo', '../media/logo.png'], ['b', '../media/Bild%201.png'], ['c', '../media/c.jpeg'], ['klein', '../media/klein.png'], ['s', '../diagrams/data1.xml'], ['d', '../charts/chart1.xml'])]]);
  datei.push(['ppt/media/logo.png', foto], ['ppt/media/Bild 1.png', foto], ['ppt/media/c.jpeg', new Uint8Array(4001)], ['ppt/media/klein.png', new Uint8Array(9)], ['ppt/diagrams/data1.xml', '<a:p>' + a('Planen') + '</a:p><a:p/><a:p>' + a('Tun') + '</a:p>'], ['ppt/charts/chart1.xml', '<a:t>Umsatz</a:t><c:v>2025</c:v><c:v>7.5</c:v>']);
  const gelesen = []; let zu = 0; g.createImageBitmap = async b => { if (b.size === 4002) throw new Error('EMF'); return { width: 800, height: 600, n: b.size, close: () => zu++ }; }; g.bildText = async b => { gelesen.push(b.n); if (b.n === 4001) throw new Error('Netz weg'); return 'Tafel & <Kreide>'; };
  assert.deepEqual(await lies('a.pptx', zip(datei)), [{ name: 'a.pptx', text: '[Folie 1]\nFolie\nTafel & <Kreide>\n\n[Schaubild: Planen, Tun]\n\n[Folie 2]\nFolie\n[Diagramm: Umsatz, 2025, 7.5]\n\n[Folie 3]\nFolie', luecke: 'Folie 2 unvollständig: Netz weg', offen: [2] }]);
  assert.deepEqual(gelesen, [4000, 4001], 'jedes Bild einmal, Logos und Symbole nie'); assert.equal(zu, 2, 'jedes Bild gibt seinen Speicher frei');
  // Zweiter Versuch: Was schon gelesen ist, bleibt und kostet nichts
  gelesen.length = 0; assert.match((await textAus('a.pptx', zip(datei), () => {}, 0, () => [, 'von früher', undefined, 'auch']))[0].text, /^\[Folie 1\]\nvon früher\n\n\[Folie 2\]\nFolie\n\[Diagramm: [^]*\[Folie 3\]\nauch$/); assert.deepEqual(gelesen, [4001]);
  // Was fehlt, steht da: Format, das kein Browser öffnet, und mehr als 100 Bilder. Ein ungültiger Verweis hält nichts auf
  const viele = (n, groesse, endung = 'png') => zip([['ppt/slides/slide1.xml', folie(a('Eins') + bild('x'))], ['ppt/slides/_rels/slide1.xml.rels', rel(['x', '../media/100%.png'])], ['ppt/media/100%.png', foto],
    ['ppt/slides/slide2.xml', folie(a('Zwei') + Array.from({ length: n }, (_, i) => bild('r' + i)).join(''))], ['ppt/slides/_rels/slide2.xml.rels', rel(...Array.from({ length: n }, (_, i) => ['r' + i, '../media/n' + i + '.' + endung]))], ...Array.from({ length: n }, (_, i) => ['ppt/media/n' + i + '.' + endung, new Uint8Array(groesse)])]);
  const kurz = async (...x) => { gelesen.length = 0; const [r] = await lies('a.pptx', viele(...x)); return [gelesen.length, r.luecke, r.offen]; };
  assert.deepEqual(await kurz(1, 4002, 'emf'), [1, 'Folie 2 unvollständig: ein Bild lässt sich nicht öffnen', undefined]);
  assert.deepEqual(await kurz(105, 4000), [100, 'Folie 2 unvollständig: mehr als 100 Bilder in einer Datei', undefined]);
  const uhr = setTimeout; g.setTimeout = f => uhr(f, 0);
  { const [n, luecke, offen] = await kurz(40, 4001); assert.ok(n < 15, 'ohne Netz oder Budget wird nicht alles hochgeladen: ' + n); assert.deepEqual([luecke, offen], ['Folie 2 unvollständig: Netz weg', [2]]); }
  { const lesen = g.bildText; let n = 0; g.bildText = async b => { if (++n > 6 && n < 13) throw new Error('Funkloch'); return lesen(b); }; await kurz(59, 4000); assert.equal(n, 60, 'ein kurzer Aussetzer kostet nicht den Rest der Datei');
    n = 0; g.bildText = async () => { n++; throw Object.assign(new Error('abgelehnt'), { status: 413 }); }; assert.deepEqual((await kurz(40, 4000))[2], [2], 'nie gefragt ist nicht abgelehnt'); g.bildText = lesen; }
  g.setTimeout = uhr;
  { gelesen.length = 0; const [r] = await textAus('a.pptx', viele(105, 4000), () => {}, 0, () => [, undefined, 'von früher']); assert.deepEqual([gelesen.length, r.luecke], [1, 'Folie 2 unvollständig: mehr als 100 Bilder in einer Datei'], 'der Hinweis bleibt auch beim zweiten Mal'); }
  // Ein Diagramm mit Tageskursen verdrängt nicht die Folien danach
  { const reihe = '<c:cat><c:strCache>' + '<c:pt><c:v>01.01.2020</c:v></c:pt>'.repeat(2500) + '</c:strCache></c:cat><c:val><c:numCache>' + '<c:pt><c:v>17.25</c:v></c:pt>'.repeat(2500) + '</c:numCache></c:val>';
    const t = (await lies('a.pptx', zip([['ppt/slides/slide1.xml', folie('<c:chart r:id="d"/>')], ['ppt/slides/_rels/slide1.xml.rels', rel(['d', '../charts/chart1.xml'])], ['ppt/charts/chart1.xml', '<a:t>Kurs</a:t>' + reihe]])))[0].text; assert.ok(t.length < 1000 && /Kurs[^]*01\.01\.2020[^]*…[^]*17\.25/.test(t), t.length + ' Zeichen'); }
  const nurBild = zip([['word/document.xml', '<w:p>' + bild('b') + '</w:p>'], ['word/_rels/document.xml.rels', rel(['b', 'media/c.jpeg'])], ['word/media/c.jpeg', new Uint8Array(4001)]]);
  assert.deepEqual(await lies('a.docx', nurBild), [{ name: 'a.docx', fehler: 'Netz weg' }], 'nur ein Bild und kein Netz: ein zweiter Versuch kann helfen');
  const zwei = zip([['word/document.xml', '<w:p>' + bild('b') + bild('c') + '</w:p>'], ['word/_rels/document.xml.rels', rel(['b', 'media/c.jpeg'], ['c', 'media/d.png'])], ['word/media/c.jpeg', new Uint8Array(4001)], ['word/media/d.png', foto]]);
  assert.deepEqual(await lies('a.docx', zwei), [{ name: 'a.docx', text: 'Tafel & <Kreide>', luecke: 'Bild 1 unvollständig: Netz weg' }], 'Word: Ein zweiter Versuch läse auch das andere Bild noch einmal');
  gelesen.length = 0; assert.equal((await textAus('a.docx', zwei, () => {}, 0, () => ['ganz von früher']))[0].text, 'ganz von früher'); assert.equal(gelesen.length, 0, 'fertiges Word in einer ZIP kostet nur einmal');
  g.bildText = async () => { throw new Error('keine KI erwartet'); }; delete g.createImageBitmap;
}

// Der Abruf aus OLAT merkt sich Folien wie Seiten: Beim zweiten Mal liest die KI nur, was offen ist
{ const bote = readFileSync(new URL('./bote.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), hol = (von, bis) => bote.slice(bote.indexOf(von), bote.indexOf(bis, bote.indexOf(von)) + bis.length);
  const { marke, seiten, auffuellen } = new Function('ohneMarken', hol('const auffuellen =', "}).join('').trim();") + hol('const marke =', 'return aus; };') + 'return { marke, seiten, auffuellen }')(t => t.replace(/\[(Seite|Folie) \d+\]/g, '').trim());
  for (const [name, art] of [['VO/a.pptx', 'Folie'], ['VO/a.pdf', 'Seite']]) { const alt = seiten(`[${art} 1]\neins\n\n[${art} 2]\nzwei, von früher`, marke(name)); assert.deepEqual(alt, [, 'eins', 'zwei, von früher']);
    assert.equal(auffuellen({ offen: [2], text: `[${art} 1]\nneu\n\n[${art} 2]\n` }, alt), `[${art} 1]\nneu\n\n[${art} 2]\nzwei, von früher`);
    const lang = 'x'.repeat(30), kurz = { offen: [2], text: `[${art} 1]\nneu\n\n[${art} 2]\n${lang}` }, frueher = [, 'eins', lang + ' und das Bild']; assert.deepEqual([auffuellen(kurz, frueher, true), auffuellen(kurz, frueher)].map(t => t.includes('Bild')), [true, false], 'dieselbe Datei: das Ausführlichere bleibt'); } }

// Word: Umbrüche und Tabulatoren trennen Wörter; Gelöschtes, Feldbefehle und doppelte Textfelder zählen nicht
const w = t => `<w:r><w:t xml:space="preserve">${t}</w:t></w:r>`, wort = x => zip([['word/document.xml', `<w:document>${x}</w:document>`]]);
assert.equal((await lies('a.docx', wort(`<w:p><w:pPr><w:tabs><w:tab w:val="left"/></w:tabs></w:pPr>${w('links')}<w:r><w:tab/></w:r>${w('rechts')}<w:r><w:br w:type="page"/></w:r>${w('unten')}</w:p><w:p>${w('gilt')}<w:del><w:r><w:delText xml:space="preserve">gelöscht</w:delText></w:r></w:del><w:r><w:instrText>PAGEREF</w:instrText></w:r></w:p><w:p><mc:AlternateContent><mc:Choice>${w('Feld')}</mc:Choice><mc:Fallback>${w('Feld')}</mc:Fallback></mc:AlternateContent></w:p>`)))[0].text, 'links\trechts\nunten\ngilt\nFeld');

// Riesig entpackt: Abbruch schon beim Entpacken, die nächste Datei geht weiter. Beiwerk (Videos) wird gar nicht erst entpackt
const bombe = wort('x'.repeat(60e6));
assert.ok(bombe.length < 1e5);
assert.deepEqual((await lies('M.zip', zip([['b.docx', bombe], ['c.txt', 'danach']]))).map(x => x.fehler || x.text), ['entpackt zu groß', 'danach']);
assert.equal((await lies('a.docx', zip([['word/media/film.mp4', new Uint8Array(60e6)], ['word/document.xml', `<w:p>${w('da')}</w:p>`]])))[0].text, 'da');

// Text: auch alte Windows-Dateien mit Umlauten
assert.equal((await lies('a.txt', Buffer.from('Prüfung, Maß', 'latin1')))[0].text, 'Prüfung, Maß');
assert.equal((await lies('a.txt', '\ufeffPrüfung'))[0].text, 'Prüfung');
assert.match((await lies('a.txt', 'x'.repeat(300001)))[0].text, /\n\[… gekürzt\]$/);
assert.deepEqual(await lies('a.ppt', 'x'), [{ name: 'a.ppt', fehler: 'altes oder anderes Office-Format: bitte als PDF speichern', dauerhaft: true }]);
// Alles andere, was an der Datei liegt. Eine Bibliothek, die nicht lädt, gehört nicht dazu
for (const [name, daten] of [['a.pdf', '%PDF-1.4 kaputt'], ['a.zip', 'x'], ['a.zip', zip([])], ['a.zip', mappe.slice(0, 60)], ['a.docx', 'x'], ['a.docx', bombe], ['a.mp4', 'x'], ['a.txt', ' '], ['ohne', 'x']]) assert.equal((await lies(name, daten))[0].dauerhaft, true, name);
{ g.zipLesen = async () => { throw new RangeError('Offset'); }; assert.equal((await lies('a.docx', 'x'))[0].dauerhaft, true); g.pdfjsLaden = async () => { throw new Error('nicht geladen'); }; assert.deepEqual(await lies('a.pdf', pdf(LANG)), [{ name: 'a.pdf', fehler: 'nicht geladen' }]); }
// LESBAR (danach entscheidet beta/bote.html, was geholt wird) und textAus nennen dieselben Dateitypen
g.createImageBitmap = async () => { throw new Error('kein Bild'); };
const typen = 'pdf pptx docx zip txt md csv html htm png jpg jpeg heic heif webp gif mp4 mov m4v mp3 m4a ppt doc xls xlsx rtf 7z exe'.split(' '), liest = [];
g.DOMParser = class { parseFromString() { return { querySelectorAll: () => [], body: { textContent: 'x' } }; } };
for (const t of typen) if (!/Dateityp|Office-Format|Bild, Video/.test((await lies('a.' + t, 'x'))[0].fehler)) liest.push(t);
assert.deepEqual(typen.filter(t => runInThisContext('LESBAR').test('a.' + t)), liest);
console.log('Auslesen: ok');
