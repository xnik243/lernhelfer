// Text aus Unterlagen holen: PDF mit pdf.js, PowerPoint und Word selbst, ZIP mit DecompressionStream, Scans und Abbildungen über die KI.
// Eigene Datei, damit auch andere Seiten sie einbinden können. Die Seite stellt anfrage(einstellung, messages) → Antwort der KI bereit.
const skript = (src, integrity) => new Promise((ok, nein) => document.head.append(
  Object.assign(document.createElement('script'), { src, integrity, crossOrigin: 'anonymous', onload: ok, onerror: () => nein(new Error('Eine Programmbibliothek ließ sich nicht laden. Bist du online?')) })));
const UL_MAX = 300000;  // Zeichen pro Datei; die Ausgabe nimmt ohnehin höchstens 60 000
const LESBAR = /\.(pdf|pptx|docx|zip|txt|md|csv|html?|png|jpe?g|heic|heif|webp)$/i;  // was textAus liest; beta/bote.html holt anderes gar nicht erst
const IN_ZIP = /\.(pdf|pptx|docx|zip|txt|md|csv|html?)$/i;  // und in einer ZIP: Bilder dort sind meist Grafiken
let kiGeht = false;  // hat in dieser Sitzung schon ein Bild gelesen
// Genau dieses Bild nimmt die KI nie. 400 heißt das nur, wenn andere durchgehen, sonst passt gerade die Anfrage nicht. Kein Guthaben, Netz oder Server weg: Das geht später wieder
const abgelehnt = e => e.status === 413 || e.status === 400 && kiGeht;
const klartext = u8 => { try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch { return new TextDecoder('windows-1252').decode(u8); } };  // alte Windows-Dateien
async function entpacken(daten, max) {  // deflate; hört auf, sobald mehr als max Bytes herauskommen: wenige kB können viele GB ergeben
  const leser = new Blob([daten]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), teile = [];
  for (let n = 0, x; !(x = await leser.read()).done; teile.push(x.value))
    if ((n += x.value.length) > max) { leser.cancel().catch(() => {}); throw new Error('entpackt zu groß'); }
  return new Uint8Array(await new Blob(teile).arrayBuffer());
}
async function zipLesen(puffer, max, nur = /./, lesbar = nur) {  // [{name, daten}] aus einer ZIP-Datei, ohne Bibliothek: Zentralverzeichnis lesen, entpacken; max gilt für alles zusammen. Was lesbar nicht kennt, bleibt leer
  const d = new DataView(puffer), u8 = new Uint8Array(puffer), aus = [];
  let e = puffer.byteLength - 22;
  while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('keine gültige ZIP-Datei');
  let p = d.getUint32(e + 16, true);
  for (let i = d.getUint16(e + 10, true); i > 0; i--) {
    if (d.getUint32(p, true) !== 0x02014b50) throw new Error('die ZIP-Datei ist beschädigt');
    const flags = d.getUint16(p + 8, true), methode = d.getUint16(p + 10, true), groesse = d.getUint32(p + 20, true), lokal = d.getUint32(p + 42, true);
    const nl = d.getUint16(p + 28, true), roh = u8.subarray(p + 46, p + 46 + nl);
    const name = klartext(roh);
    p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
    if (name.endsWith('/') || /(^|\/)(__MACOSX|\.DS_Store)/.test(name) || flags & 1 || ![0, 8].includes(methode) || !nur.test(name)) continue;  // Ordner, Mac-Beiwerk, verschlüsselt
    if (!lesbar.test(name)) { aus.push({ name, daten: new Uint8Array() }); continue; }  // ein Film nähme den Unterlagen daneben den Platz
    if (groesse === 0xffffffff) throw new Error('die ZIP-Datei ist zu groß');
    const start = lokal + 30 + d.getUint16(lokal + 26, true) + d.getUint16(lokal + 28, true), daten = u8.subarray(start, start + groesse);
    aus.push({ name, daten: methode === 0 ? daten : await entpacken(daten, max) });
    max -= aus.at(-1).daten.length;
  }
  return aus;
}
async function pdfjsLaden() {  // erst beim ersten PDF. Der „Worker“ läuft im Fenster mit
  if (window.pdfjsLib) return;
    await skript('lib/pdf.worker-3.11.174.min.js', 'sha384-SnzOobpRMLXZ52iJvZm/C0fYw0OQemTXzTjIsdsfMcrCtCEe9qgzxTd3RSklO5x2');
    await skript('lib/pdf-3.11.174.min.js', 'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e');
}
async function pdfText(daten, melde, fehlt = new Map(), bekannt = []) {  // fehlt: Seite → Grund, wenn die KI sie nicht lesen konnte; bekannt: Seite → Text von früher, der bleibt
  await pdfjsLaden();
  // isEvalSupported: false schließt CVE-2024-4367 (die CSP verbietet eval ohnehin); gezeichnet werden nur Seiten ohne Text, für die KI.
  // Nie disableFontFace oder useSystemFonts: false: Word legt Times und Arial oft nicht in die PDF, dann fehlte auf der Seite der ganze Text
  const pdf = await pdfjsLib.getDocument({ data: daten, isEvalSupported: false }).promise;
  const seiten = [], offen = [], gescannt = new Set();  // offen: Seiten, die die KI gerade abschreibt, höchstens 6 zugleich (der Server erlaubt 8 Anfragen je Konto)
  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      if (bekannt[i] != null) { seiten.push(`[Seite ${i}]\n` + bekannt[i]); gescannt.add(i); continue; }
      melde(`Seite ${i} von ${pdf.numPages}`);
      const seite = await pdf.getPage(i), t = await seite.getTextContent();
      const s = t.items.map(x => (x.str ?? '') + (x.hasEOL ? '\n' : ' ')).join('').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
      const n = seiten.push(`[Seite ${i}]\n` + s) - 1;
      if (s.replace(/\s/g, '').length < 20) {  // eingescannt oder fotografiert. ponytail: Schwelle 20 Zeichen; eine Folie nur mit Titel über einem Bild wird mit abgeschrieben
        melde(`Seite ${i} von ${pdf.numPages} ist ein Bild, die KI schreibt es ab`);
        gescannt.add(i);
        offen.push(bildText(await seitenBild(seite)).then(x => { if (x) seiten[n] = `[Seite ${i}]\n` + x; }, e => { fehlt.set(i, e); }));
        if (offen.length >= 6) await offen.shift();
      }
    }
    // Abbildungen: Seiten mit Text, auf denen noch mehr zu sehen ist (Diagramm, Foto, Schaubild), beschreibt die KI in Zeilen [Abbildung: …]
    // Fehler der KI kosten nur die Beschreibung, nie den Text (→ fehlt). Dieselbe Suche macht der PC-Abgleich (holen.py, GRAFIK_JS)
    for (const i of await grafikSeiten(pdf, i => melde(`sucht Abbildungen auf Seite ${i} von ${pdf.numPages}`))) {
      if (gescannt.has(i)) continue;
      melde(`die KI beschreibt die Abbildung auf Seite ${i}`);
      offen.push(bildText(await seitenBild(await pdf.getPage(i)), GRAFIK).then(x => { if ((x = nurAbbildungen(x))) seiten[i - 1] += '\n' + x; }, e => { fehlt.set(i, e); }));
      if (offen.length >= 6) await offen.shift();
    }
    if (offen.length) melde('die KI schreibt die letzten Bilder ab');
    await Promise.all(offen);
  } finally { pdf.destroy(); }
  const text = seiten.join('\n\n');
  const gruende = [...fehlt.values()];
  if (gruende.length && !ohneMarken(text)) throw Object.assign(gruende[0], { dauerhaft: gruende.every(abgelehnt) });  // nur Bilder, und die KI ging nicht: ihren Grund zeigen statt „kein Text“
  return text;
}
const ohneMarken = text => text.replace(/\[(Seite|Folie) \d+\]/g, '').trim();
// Fotos und gescannte Seiten haben keinen Text: die KI schreibt sie ab, für alle Tarife. Der Server nimmt zuerst das Gratis-Modell mit wenig Nachdenken
// (liest auch quer und kopfüber), DeepSeek 1017 ohne Nachdenken nur als Ersatz (server.mjs, ABSCHRIFT_KI)
const ABSCHRIFT_KI = { model: 'deepseek/deepseek-v4.1-flash-1214', reasoning: { effort: 'none' }, max_tokens: 16000, feature: 'abschrift', stil: false };
const ABSCHRIFT = `Das Bild ist eine fotografierte oder gescannte Seite aus Uni-Unterlagen, etwa eine alte Prüfung, Folien oder ein Übungsblatt. Schreib allen Text darauf wörtlich und vollständig ab, in Lesereihenfolge und in der Originalsprache: Überschriften, Aufgaben mit ihrer Nummer und alle Antwortmöglichkeiten (a, b, c …), Tabellen als Zeilen mit | zwischen den Spalten, Formeln als LaTeX in \\( \\). Zu jeder Abbildung oder jedem Diagramm eine Zeile [Abbildung: was sie zeigt, mit allen Beschriftungen und Zahlen].
Nichts zusammenfassen, nichts ergänzen, nichts lösen. Weglassen: Namen, Matrikelnummern, Klausur-IDs, Unterschriften, leere Formularfelder und Ankreuzraster sowie alles, was jemand angekreuzt oder als Lösung hineingeschrieben hat.
Antworte nur mit dem abgeschriebenen Text, ohne Einleitung. Ist auf dem Bild kein Text, antworte mit nichts.`;
// Abbildungen auf Seiten mit Text: ihr Inhalt fehlt im Text, die KI beschreibt sie (wie das Abschreiben, ohne Nachdenken)
const GRAFIK = `Das Bild ist eine Seite aus Uni-Unterlagen (Folie oder Skript). Ihr Text ist schon bekannt, gesucht sind nur die Abbildungen. Beschreib jede inhaltliche Abbildung in einer eigenen Zeile [Abbildung: …]: Diagramme und Graphen mit Achsen, Kurven, Beschriftungen, Zahlen, markierten Punkten und Flächen; Schaubilder und Abläufe mit allen Kästen und Pfeilen; Fotos und Screenshots, wenn sie etwas zum Stoff zeigen. Nur beschreiben, was zu sehen ist, nichts erklären oder ergänzen.
Keine Abbildungen sind: Text, Formeln und Rechnungen (auch in farbigen Kästen), Aufzählungen, Tabellen, Logos, Dekoration, Hintergründe und Symbolbilder ohne Inhalt.
Antworte nur mit den Zeilen [Abbildung: …], ohne Einleitung. Ist keine inhaltliche Abbildung da, antworte mit nichts.`;
// nur echte Beschreibungen: DeepSeek schreibt statt „nichts“ manchmal „[Abbildung: …]“ oder „[Abbildung: Keine …]“
const nurAbbildungen = x => x.split('\n').map(z => z.trim()).filter(z => z.length > 25 && /^\[Abbildung:/.test(z) && !/^\[Abbildung:\s*(…|\.\.\.|kein)/i.test(z)).join('\n');
async function seitenBild(seite, px = 2000) {  // PDF-Seite → Canvas, die lange Seite px Pixel
  const v1 = seite.getViewport({ scale: 1 }), v = seite.getViewport({ scale: px / Math.max(v1.width, v1.height) }), c = document.createElement('canvas');
  c.width = Math.round(v.width); c.height = Math.round(v.height);
  await seite.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
  return c;
}
// Seiten mit Abbildungen finden, ohne KI: jede Seite klein und ohne Schrift zeichnen (die steht schon im Text) und abziehen, was auf den
// meisten Seiten gleich aussieht (Vorlage: Logo, Kopfzeile, Hintergrund). Übrig bleiben Diagramme, Fotos, Zeichnungen. → Nummern dieser Seiten
async function grafikSeiten(pdf, melde) {
  const B = 400, H = 300, n = pdf.numPages, seiten = [];
  if (n > 300) return [];  // ponytail: je Seite 120 kB für die Vorlage; dicke Skripte ohne Suche
  for (let i = 1; i <= n; i++) {
    melde(i);
    const s = await pdf.getPage(i), v1 = s.getViewport({ scale: 1 }), v = s.getViewport({ scale: B / Math.max(v1.width, v1.height) });
    if (!grafikSeiten.ohneSchrift) try {  // Manche Schrift zeichnet pdf.js als Pfade (mit Muster gefüllt): deren Zeichner tut auf markierten Leinwänden nichts
      const ops = await s.getOperatorList(), k = ops.fnArray.indexOf(pdfjsLib.OPS.setFont), f = k >= 0 && s.commonObjs.get(ops.argsArray[k][0]);
      if (f?.getPathGenerator) {
        const p = Object.getPrototypeOf(f), echt = p.getPathGenerator;
        p.getPathGenerator = function (objs, z) { const g = echt.call(this, objs, z); return (ctx, gr) => ctx.canvas.ohneSchrift || g(ctx, gr); };
        grafikSeiten.ohneSchrift = true;
      }
    } catch {}
    const c = document.createElement('canvas'), z = document.createElement('canvas'), cx = c.getContext('2d');
    c.width = Math.ceil(v.width); c.height = Math.ceil(v.height); z.width = B; z.height = H;
    c.ohneSchrift = true; cx.fillText = cx.strokeText = () => {};  // alles andere kommt als Text
    await s.render({ canvasContext: cx, viewport: v }).promise;
    const zx = z.getContext('2d', { willReadFrequently: true });
    zx.drawImage(c, 0, 0, B, H);
    const d = zx.getImageData(0, 0, B, H).data, l = new Uint8Array(B * H);
    for (let p = 0; p < B * H; p++) l[p] = (d[p * 4] * 3 + d[p * 4 + 1] * 6 + d[p * 4 + 2]) / 10;
    seiten.push(l);
    c.width = 0;
  }
  const basis = new Uint8Array(B * H).fill(255), w = [];  // Vorlage: je Punkt der Median über alle Seiten (ab 4 Seiten), sonst weiß
  if (n >= 4) for (let p = 0; p < B * H; p++) { w.length = 0; for (const l of seiten) w.push(l[p]); basis[p] = w.sort((a, b) => a - b)[w.length >> 1]; }
  // geeicht an VWL-, BWL- und Mathe-Folien: reine Textseiten unter 0,7 % abweichende Punkte, Diagramme ab 1 %
  return seiten.map((l, i) => { let k = 0; for (let p = 0; p < B * H; p++) if (Math.abs(l[p] - basis[p]) > 40) k++; return k / (B * H) >= 0.008 && i + 1; }).filter(Boolean);
}
async function bildText(bild, auftrag = ABSCHRIFT) {  // Canvas oder ImageBitmap → abgeschriebener Text; höchstens 2000 Pixel lang, das reicht für Kleingedrucktes
  const z = Math.min(1, 2000 / Math.max(bild.width, bild.height)), c = document.createElement('canvas');
  c.width = Math.round(bild.width * z); c.height = Math.round(bild.height * z);
  c.getContext('2d').drawImage(bild, 0, 0, c.width, c.height);
  const url = c.toDataURL('image/jpeg', 0.85); c.width = 0;  // gibt den Speicher gleich frei, am Handy ist er knapp
  const j = await anfrage(ABSCHRIFT_KI, [{ role: 'user', content: [{ type: 'text', text: auftrag }, { type: 'image_url', image_url: { url } }] }]);
  kiGeht = true;
  return (j.choices?.[0]?.message?.content || '').replace(/<!--[^]*?-->/g, '').trim();  // statt „nichts“ kommt manchmal <!-- empty -->
}
const xmlZeichen = s => s.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) => {
  if (e[0] !== '#') return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e.toLowerCase()];
  try { return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)); } catch { return m; }
});
// Formeln aus Word und PowerPoint (OMML) als LaTeX, von innen nach außen. Ohne das würde aus a/b „ab“ und aus x² „x2“
// Hier steht jedes Element, das ein m:e enthalten kann: Fehlt eines, endet das äußere m:e am inneren, und der Rest der Formel ginge verloren
const FORMELART = 'f|sSup|sSub|sSubSup|sPre|rad|nary|d|bar|acc|limLow|limUpp|func|box|borderBox|groupChr|phant|eqArr|mr';
const FORMELTEIL = new RegExp(`<m:(${FORMELART})>((?:(?!<m:(?:${FORMELART})>)[^])*?)</m:\\1>`, 'g');
function formelText(xml) {
  const teil = (_, art, x) => {
    const t = n => [...x.matchAll(new RegExp('<m:' + n + '>([^]*?)</m:' + n + '>', 'g'))].map(m => m[1].replace(/<[^>]+>/g, '').trim()), zeichen = (n, sonst) => x.match(new RegExp('<m:' + n + ' m:val="([^"]*)"'))?.[1] ?? sonst;
    const e = t('e'), kern = e[0] || '', basis = kern.length > 1 ? '{' + kern + '}' : kern, unten = t('sub')[0] ?? t('lim')[0], oben = t('sup')[0], tief = unten ? '_{' + unten + '}' : '', hoch = oben ? '^{' + oben + '}' : '';
    if (art === 'f') return '\\frac{' + (t('num')[0] || '') + '}{' + (t('den')[0] || '') + '}';
    if (art === 'rad') return '\\sqrt' + (t('deg')[0] ? '[' + t('deg')[0] + ']' : '') + '{' + kern + '}';
    if (art === 'nary') return zeichen('chr', '∫') + tief + hoch + ' ' + kern;
    if (art === 'd') return zeichen('begChr', '(') + e.join(', ') + zeichen('endChr', ')');
    if (art === 'func') return (t('fName')[0] || '') + ' ' + kern;
    if (art === 'sPre') return tief + hoch + basis;
    if (art === 'eqArr') return e.join(' ; ');
    if (['box', 'borderBox', 'groupChr', 'phant'].includes(art)) return kern;
    if (art === 'mr') return e.join(' & ').replace(/&/g, '&amp;') + ' ; ';
    if (art === 'bar') return '\\overline{' + kern + '}';
    if (art === 'acc') return basis + zeichen('chr', '\u0302');
    if (art === 'limUpp') return basis + '^{' + unten + '}';
    return basis + tief + hoch;
  };
  return xml.replace(/<m:oMath(?:\s[^>]*)?>([^]*?)<\/m:oMath>/g, (_, x) => { for (let v; v !== x;) { v = x; x = x.replace(FORMELTEIL, teil); } return '\\(' + x.replace(/<[^>]+>/g, '').trim() + '\\)'; });
}
// PowerPoint und Word: Absätze aus den Folien bzw. word/document.xml, ohne Tags, Tabellen als Zeilen mit |. Gelöschtes (Änderungsverlauf), Feldbefehle, Maße, Kennungen und Zweitfassungen von Textfeldern fallen weg
const ohneTags = xml => xml.replace(/<w:tab\s*\/>/g, '\t').replace(/<(w:br|w:cr|a:br)\b[^>]*>|<\/[aw]:p>/g, '\n').replace(/<[^>]+>/g, '');
const gueltig = xml => xml.replace(/<mc:Fallback\b[^>]*>[^]*?<\/mc:Fallback>/g, '').replace(/>[^<]+<\/(?![wam]:t>)/g, '></');  // Text steht nur in w:t, a:t und m:t
const absaetze = xml => xmlZeichen(ohneTags(formelText(xml).replace(/<([aw]):tr\b[^>]*>([^]*?)<\/\1:tr>/g, (zeile, art, x) => {
  const z = x.split('</' + art + ':tc>').slice(0, -1).map(t => ohneTags(t).replace(/\s+/g, ' ').trim());
  return z.length > 1 ? (z.some(Boolean) ? z.join(' | ') : '') + '\n' : zeile;  // eine Zelle allein ist meist nur ein Rahmen um Text
})));
const BILDDATEI = /\.(png|jpe?g|webp|gif|bmp|tiff?|emf|wmf)$/i, OFFICE = /^(word\/document\.xml|word\/_rels\/document\.xml\.rels|ppt\/(slides\/slide\d+|presentation)\.xml|ppt\/(slides\/)?_rels\/(presentation|slide\d+)\.xml\.rels|(word|ppt)\/(charts\/chart|diagrams\/data)\d*\.xml)$/;
async function officeText(puffer, melde = () => {}, fehlt = new Map(), bekannt = []) {  // fehlt: Folie (bei Word: Nummer des Bildes) → Grund, wenn ein Bild fehlt; bekannt: Folie → Text von früher, der bleibt
  const teile = Object.fromEntries((await zipLesen(puffer, 50e6, OFFICE)).map(x => [x.name, klartext(x.daten)]));
  const attr = (tag, a) => tag.match(new RegExp(`\\s${a}="([^"]*)"`))?.[1], finde = (datei, re) => (teile[datei] || '').match(re) || [];
  const pfad = (t, datei) => { let p = ''; try { p = new URL(attr(t, 'Target') || '', 'http://x/' + datei).pathname.slice(1); return decodeURIComponent(p); } catch { return p; } };  // „100%.png“ ist kein gültiger Verweis, kommt aber vor
  const ziele = datei => { const i = datei.lastIndexOf('/') + 1; return Object.fromEntries(finde(`${datei.slice(0, i)}_rels/${datei.slice(i)}.rels`, /<Relationship\s[^>]*>/g).map(t => [attr(t, 'Id'), attr(t, 'TargetMode') === 'External' ? '' : pfad(t, datei)])); };
  // Die Nummer im Dateinamen ist nicht die Nummer der Folie, die steht in presentation.xml. Was dort fehlt, kommt ans Ende
  const ziel = ziele('ppt/presentation.xml'), alle = Object.keys(teile).filter(n => /^ppt\/slides\/slide/.test(n)).sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));
  const reihe = finde('ppt/presentation.xml', /<p:sldId\s[^>]*>/g).map(t => ziel[attr(t, 'r:id')]).filter(n => alle.includes(n)), wort = !!teile['word/document.xml'];
  const seiten = (wort ? ['word/document.xml'] : [...new Set([...reihe, ...alle])]).map(datei => ({ xml: gueltig(teile[datei]), ziel: ziele(datei) }));
  // Bilder, SmartArt und Diagramme stehen in eigenen Dateien, auf der Folie steht nur ein Verweis
  const VERWEIS = /<a:blip\b[^>]*?\sr:embed="([^"]+)"[^>]*>|<dgm:relIds\b[^>]*?\sr:dm="([^"]+)"[^>]*>|<c:chart\b[^>]*?\sr:id="([^"]+)"[^>]*>/g;
  const orte = new Map();  // Bild → Folien, auf denen es vorkommt
  seiten.forEach(({ xml, ziel }, i) => { for (const m of xml.matchAll(VERWEIS)) if (m[1] && BILDDATEI.test(ziel[m[1]])) orte.set(ziel[m[1]], (orte.get(ziel[m[1]]) || new Set()).add(i)); });
  for (const [n, o] of orte) if (o.size > 2) orte.delete(n);  // Logo oder Hintergrund
  const gelesen = {}, offen = [], weg = (n, grund) => fehlt.has(n) || fehlt.set(n, Object.assign(new Error(grund), { status: 413 }));  // liegt an der Datei, siehe abgelehnt
  let nr = 0, zahl = 0, pech = 0, gewartet = false, letzter;
  for (const name of orte.keys()) {  // eines nach dem anderen entpacken: alle zusammen wären am Handy zu viel
    const stelle = wort ? ++nr : (nr++, Math.min(...orte.get(name)) + 1), daten = (await zipLesen(puffer, 50e6, { test: n => n === name }).catch(() => []))[0]?.daten;
    if (daten && daten.length <= 3000) continue;  // Symbole und Linien
    const bild = daten && await createImageBitmap(new Blob([daten])).catch(() => null);
    if (!bild) { weg(stelle, 'ein Bild lässt sich nicht öffnen'); continue; }  // auch EMF und WMF, die kann kein Browser
    if (Math.min(bild.width, bild.height) >= 120) {
      if (pech >= 6 && !gewartet) { gewartet = true; await Promise.all(offen); await new Promise(ok => setTimeout(ok, 4000)); }  // sechs zugleich gescheitert ist oft nur ein kurzer Aussetzer
      // shortcut: höchstens 100 Bilder je Datei, mehr erst, wenn jemand solche Dateien hat
      if (++zahl > 100) weg(stelle, 'mehr als 100 Bilder in einer Datei');
      else if (bekannt[stelle] != null) ;  // schon gelesen
      else if (pech >= 12) fehlt.set(stelle, new Error(letzter.message));  // danach noch einmal sechs: kein Netz oder kein Budget. Ohne Status, denn gefragt hat für dieses Bild niemand
      else {
        melde(`die KI liest Bild ${nr} von ${orte.size}`);
        offen.push(bildText(bild).then(x => { gelesen[name] = x; pech = 0; }, e => { fehlt.set(stelle, letzter = e); pech++; }));
      }
    }
    bild.close();  // bildText hat es schon gezeichnet
    if (offen.length >= 6) await offen.shift();
  }
  await Promise.all(offen);
  // Word hat keine Seiten, an denen sich ein zweiter Versuch festhalten könnte: Er läse alle Bilder noch einmal. Darum nur, wenn gar keines gelang
  if (wort && Object.keys(gelesen).length) for (const [n, e] of fehlt) fehlt.set(n, Object.assign(new Error(e.message), { status: 413 }));
  const sicher = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const texte = seiten.map(({ xml, ziel }) => absaetze(xml.replace(VERWEIS, (_, bild, smart, diagramm) => {
    if (bild) { const t = gelesen[ziel[bild]]; delete gelesen[ziel[bild]]; return t ? '\n' + sicher(t) + '\n' : ''; }  // nur beim ersten Mal
    const x = teile[ziel[smart || diagramm]] || '', werte = (smart ? x.split('</a:p>').map(ohneTags) : x.split(/<\/c:\w*Cache>/).flatMap(reihe => { const w = [...reihe.matchAll(/<(?:a:t|c:v)>([^<]*)</g)].map(m => m[1]); return w.length > 40 ? [...w.slice(0, 40), '…'] : w; }).slice(0, 400)).map(t => t.trim()).filter(Boolean);  // Tageskurse über Jahre nähmen den Folien danach den Platz
    return werte.length ? `\n[${smart ? 'Schaubild' : 'Diagramm'}: ${werte.join(', ')}]\n` : '';
  })));
  return wort ? texte[0] : texte.map((t, i) => `[Folie ${i + 1}]\n${bekannt[i + 1] ?? t.trim()}`).join('\n\n');
}
// → [{name, text} oder {name, fehler}], dazu luecke, wenn die KI einzelne Seiten nicht lesen konnte, und offen: welche davon ein zweiter Versuch noch bringen kann.
// dauerhaft: Der Fehler liegt an der Datei, ein zweiter Versuch hilft nicht. Was nicht sicher so ist, bleibt ohne. bekannt(name) → Seiten, die schon gelesen sind; an Stelle 0 der ganze Text (Word)
async function textAus(name, daten, melde, tiefe = 0, bekannt) {
  const anDerDatei = e => { throw Object.assign(e, { dauerhaft: true }); };
  const endung = name.toLowerCase().match(/\.(\w+)$/)?.[1] || '', fehlt = new Map(), puffer = () => daten.buffer.slice(daten.byteOffset, daten.byteOffset + daten.byteLength);
  try {
    if (endung === 'zip' && tiefe < 2) {
      const aus = [], ordner = name.replace(/\.zip$/i, '');
      for (const x of await zipLesen(puffer(), 500e6, /./, IN_ZIP).catch(anDerDatei)) aus.push(...await textAus(`${ordner}/${x.name}`, x.daten, melde, tiefe + 1, bekannt));
      return aus.length ? aus : [{ name, fehler: 'leere ZIP-Datei', dauerhaft: true }];
    }
    melde(`Liest „${name.split('/').pop()}“ …`);
    let text;
    if (endung === 'pdf') text = await pdfText(daten, h => melde(`Liest „${name.split('/').pop()}“, ${h} …`), fehlt, bekannt?.(name));
    else if (endung === 'pptx' || endung === 'docx') text = bekannt?.(name)?.[0] ?? await officeText(puffer(), h => melde(`Liest „${name.split('/').pop()}“, ${h} …`), fehlt, bekannt?.(name)).catch(anDerDatei);
    else if (['txt', 'md', 'csv'].includes(endung)) text = klartext(daten);
    else if (endung === 'html' || endung === 'htm') {
      const doc = new DOMParser().parseFromString(klartext(daten), 'text/html');
      doc.querySelectorAll('script, style').forEach(x => x.remove());
      doc.querySelectorAll('p, div, section, article, table, ul, ol, dl, pre, h1, h2, h3, h4, h5, h6').forEach(x => x.before('\n'));  // sonst kleben Absätze zusammen
      doc.querySelectorAll('br, p, div, section, article, li, dt, dd, tr, pre, h1, h2, h3, h4, h5, h6').forEach(x => x.after('\n'));
      doc.querySelectorAll('td, th').forEach(x => x.after(' '));
      text = doc.body?.textContent || '';
    } else if (/^(png|jpe?g|heic|heif|webp)$/.test(endung) && tiefe === 0) {  // Foto einer Seite; Bilder in ZIP-Dateien nicht, das sind meist Grafiken
      melde(`Liest „${name.split('/').pop()}“, die KI schreibt das Bild ab …`);
      text = await bildText(await createImageBitmap(new Blob([daten])).catch(() => anDerDatei(new Error('das Bild lässt sich nicht öffnen: bitte als JPG oder PNG'))));
    } else return [{ name, fehler: /^(ppt|doc|xls|xlsx)$/.test(endung) ? 'altes oder anderes Office-Format: bitte als PDF speichern' : /^(png|jpe?g|heic|gif|mp4|mov|m4v|mp3|m4a)$/.test(endung) ? 'Bild, Video oder Ton, kein Text' : 'diesen Dateityp liest der Lernhelfer nicht', dauerhaft: true }];
    text = text.replace(/\n{3,}/g, '\n\n').trim();
    if (!ohneMarken(text)) { const g = [...fehlt.values()]; return [{ name, fehler: g[0]?.message || 'kein Text gefunden', ...g.every(abgelehnt) && { dauerhaft: true } }]; }  // ohne die [Seite N]-Marken: sonst galt ein leerer Scan als gelesen
    const luecke = fehlt.size > 0 && `${{ pptx: 'Folie', docx: 'Bild' }[endung] || 'Seite'} ${[...fehlt.keys()].sort((a, b) => a - b).join(', ')} unvollständig: ${[...new Set([...fehlt.values()].map(e => e.message))].join('; ')}`;
    if (text.length > UL_MAX) return [{ name, text: text.slice(0, UL_MAX) + '\n[… gekürzt]', ...luecke && { luecke } }];  // ohne offen: Was hinter dem Schnitt steht, läse die KI sonst jedes Mal neu
    const offen = [...fehlt.keys()].filter(i => !abgelehnt(fehlt.get(i))).sort((a, b) => a - b);
    return [{ name, text, ...luecke && { luecke }, ...offen.length && { offen } }];
  } catch (e) {
    const grund = { PasswordException: 'die PDF ist mit einem Passwort geschützt', InvalidPDFException: 'die PDF ist beschädigt' }[e.name];
    return [{ name, fehler: grund || e.message, ...(e.dauerhaft ?? (!!grund || abgelehnt(e))) && { dauerhaft: true } }];
  }
}
