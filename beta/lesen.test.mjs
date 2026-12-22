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
assert.deepEqual(await lies('a.pdf', pdf(LANG, '', '', LANG)), [{ name: 'a.pdf', text: `[Seite 1]\n${LANG}\n\n[Seite 2]\n\n[Seite 3]\n\n[Seite 4]\n${LANG}`, luecke: 'Seite 2 unvollständig: Budget aufgebraucht' }]);
assert.deepEqual(await lies('a.pdf', pdf('', '')), [{ name: 'a.pdf', fehler: 'Budget aufgebraucht' }], 'nur Bilder und keine KI: ihr Grund, nicht „kein Text“');
g.grafikSeiten = async () => [1, 3]; g.bildText = async bild => { if (bild === 3) throw new Error('Netz weg'); return '[Abbildung: Kurve mit zwei Achsen und Schnittpunkt]\n[Abbildung: Keine Abbildung vorhanden]'; };
assert.deepEqual(await lies('a.pdf', pdf(LANG, LANG, LANG)), [{ name: 'a.pdf', text: `[Seite 1]\n${LANG}\n[Abbildung: Kurve mit zwei Achsen und Schnittpunkt]\n\n[Seite 2]\n${LANG}\n\n[Seite 3]\n${LANG}`, luecke: 'Seite 3 unvollständig: Netz weg' }]);
g.grafikSeiten = async () => [];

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
assert.deepEqual(await lies('a.pptx', zip([folien[2]])), [{ name: 'a.pptx', fehler: 'kein Text gefunden' }]);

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
assert.deepEqual(await lies('a.ppt', 'x'), [{ name: 'a.ppt', fehler: 'altes oder anderes Office-Format: bitte als PDF speichern' }]);
console.log('Auslesen: ok');
