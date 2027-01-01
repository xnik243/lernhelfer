// lernfaul.com: dieselben Konten und dieselbe App wie lernhelfer.xyz, mit eigenem Namen und eigenem Gesicht (Ordner lernfaul/).
// Es gibt nur eine App: Was in beta/ dazukommt, ist hier von selbst da. lernhelfer.xyz bekommt von alldem nichts mit.
import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const WO = new AsyncLocalStorage();  // true: Diese Anfrage kam über lernfaul.com (für Mails und Weiterleitungen)
export const istFaul = req => /^(www\.)?lernfaul\./.test(req.headers.host || '');
// shortcut: Den Bereich „Alte Klausuren“ gibt es vorerst nur auf lernfaul.com. LH_KLAUSUREN=1 gibt ihn auch auf lernhelfer.xyz frei, dann fällt der frühere Abgleich in beta/pruefung.js weg
export const klausurenAn = () => !!(WO.getStore() || process.env.LH_KLAUSUREN);

// Aus „der Lernhelfer“ wird „Lernfaul“, ohne Artikel. Es bleibt stehen, was auf dem PC wirklich noch so heißt (Programm, Ordner, Desktop-Symbol, der Token im Uni-Konto)
const BLEIBT = /Lernhelfer(?=App|-PC|-Hefte| OLAT|\\|\/| Zugang)|(?<=[\\/]|(?:Namen|Token) „)Lernhelfer/g, MERKER = '\u0001';
const SAETZE = [
  ['Er sieht bei jedem Abruf wieder nach.', 'Beim nächsten Abruf sieht Lernfaul wieder nach.'], ['Er hilft dir, den Stoff', 'Es hilft dir, den Stoff'], ['erbringt er nicht für dich', 'erbringt es nicht für dich'],
  ['nutzt du ihn nicht', 'nutzt du es nicht'], ['Er greift nicht in OLAT ein', 'Es greift nicht in OLAT ein'], ['Lesen kann er PDF', 'Lesen kann es PDF'], ['so kann er dich am iPhone', 'so kann es dich am iPhone'], ['startet er wie eine App', 'startet es wie eine App'], ['ihn von dort öffnen', 'es von dort öffnen'],
  // Rechtstext (recht.md)
  ['Er wird von ihnen weder', 'Es wird von ihnen weder'], ['womit er zusammenarbeitet', 'womit es zusammenarbeitet'], ['wie du ihn nutzt', 'wie du es nutzt'], ['Er erstellt mit KI', 'Es erstellt mit KI'], ['Er schreibt keine Hausaufgaben', 'Es schreibt keine Hausaufgaben'],
  ['Er ist kein Angebot der Universität', 'Es ist kein Angebot der Universität'], ['oder dass er gegen Regeln', 'oder dass es gegen Regeln'], ['Den kostenlosen Lernfaul stellen', 'Die kostenlose Fassung stellen'],
];
export function umbenennen(text) {
  text = text.replace(BLEIBT, MERKER)
    .replace(/\b(?:[Dd]er|[Dd]en|[Dd]em|[Tt]he) Lernhelfer(?![-\w])/g, 'Lernfaul').replace(/\b[Dd]es Lernhelfers\b/g, 'von Lernfaul').replace(/\bOLAT Lernhelfer\b/g, 'Lernfaul')
    .replace(/\b([Ii])m Lernhelfer(?![-\w])/g, '$1n Lernfaul').replace(/\b([Vv])om Lernhelfer(?![-\w])/g, '$1on Lernfaul').replace(/\b([Zz])um Lernhelfer(?![-\w])/g, '$1u Lernfaul').replace(/\b([Bb])eim Lernhelfer(?![-\w])/g, '$1ei Lernfaul').replace(/\b([Aa])m Lernhelfer(?![-\w])/g, '$1n Lernfaul')
    .replace(/Lernhelfer/g, 'Lernfaul').replaceAll(MERKER, 'Lernhelfer');
  for (const [alt, neu] of SAETZE) text = text.replaceAll(alt, neu);
  return text.replaceAll('https://lernhelfer.xyz', 'https://lernfaul.com').replaceAll('Tag. lernhelfer.xyz', 'Tag. lernfaul.com');
}

// recht.md auf lernfaul.com: derselbe Betreiber, derselbe Text, nur der Name
export const faulRecht = t => t && 'Lernfaul ist der neue Name von Lernhelfer: derselbe Betreiber, dieselben Konten, derselbe Server. Dieser Text gilt für lernfaul.com und lernhelfer.xyz.\n\n' + umbenennen(t);

/* ---------- Seiten ---------- */
const lies = n => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', n), 'utf8');
export const FAUL_TEILE = ['server/lernfaul.mjs', 'skizze.css', 'lernfaul/farben.css', 'lernfaul/app.css', 'lernfaul/saal.js', 'lernfaul/app.js', 'lernfaul/start.html'];
export const FAUL_DATEIEN = {
  '/': ['lernfaul/start.html', 'text/html; charset=utf-8'], '/bestehen': ['lernfaul/bestehen.html', 'text/html; charset=utf-8'], '/manifest.webmanifest': ['lernfaul/manifest.webmanifest', 'application/manifest+json'],
  '/icon-180.png': ['lernfaul/zeichen-180.png', 'image/png'], '/icon-512.png': ['lernfaul/zeichen-512.png', 'image/png'],
  ...Object.fromEntries([['farben.css', 'text/css; charset=utf-8'], ['start.css', 'text/css; charset=utf-8'], ['saal.js', 'text/javascript; charset=utf-8'], ['start.js', 'text/javascript; charset=utf-8'],
    ['zeichen.svg', 'image/svg+xml'], ['zeichen-180.png', 'image/png'], ['teilen.png', 'image/png'], ['bestehen.png', 'image/png']].map(([n, art]) => ['/lernfaul/' + n, ['lernfaul/' + n, art]])),
};
// Aus der fertigen Seite von lernhelfer.xyz wird die von lernfaul.com: Alle bisherigen Stile kommen in eine eigene Ebene (@layer), dahinter steht lernfaul/app.css ohne Ebene und gewinnt damit immer.
// lernfaul/app.js läuft nach den Skripten der App, aber noch vor deren Start (DOMContentLoaded)
let zuletzt = {};  // Der Umbau kostet rund 20 ms und hielte so lange auch lernhelfer.xyz auf, darum einmal je Fassung (data-stand in html ändert sich mit jeder Datei)
export function faulApp(html) {
  if (zuletzt.html === html) return zuletzt.seite;
  const ende = html.indexOf('</head>'), schluss = html.lastIndexOf('</body>'), wort = lies('lernfaul/start.html').match(/<svg data-wort[\s\S]*?<\/svg>/)[0].replace('aria-hidden="true"', 'role="img" aria-label="Lernfaul"'), tausch = (t, a, b) => { if (!t.includes(a)) throw new Error('lernfaul.com: in der App fehlt ' + a.slice(0, 60)); return t.replaceAll(a, () => b); };
  let kopf = umbenennen(html.slice(0, ende)), rumpf = umbenennen(html.slice(ende, schluss));
  kopf = kopf.replace(/<style>([\s\S]*?)<\/style>/g, (_, css) => `<style>@layer alt {${css}}</style>`);
  kopf = tausch(kopf, '<link rel="stylesheet" href="skizze.css" id="skizze-css">', `<style>@layer alt {${lies('skizze.css')}}</style>`);
  kopf = tausch(tausch(kopf, "'#151515' : '#fbfbf9'", "'#0e1425' : '#fcfcfa'"), 'content="#fbfbf9"', 'content="#fcfcfa"');
  kopf = kopf.replace(/<link rel="icon"[^>]*>/, '<link rel="icon" href="/lernfaul/zeichen.svg" type="image/svg+xml">')
    + Object.entries({ type: 'website', title: 'Lernfaul', description: 'Jede Woche das Wichtigste aus OLAT, ohne selbst zu suchen.', image: 'https://lernfaul.com/lernfaul/teilen.png', 'image:width': 1200, 'image:height': 630 }).map(([k, v]) => `<meta property="og:${k}" content="${v}">\n`).join('');
  rumpf = tausch(rumpf, '<span class="zeichen" aria-hidden="true">L</span>Lernfaul', wort);
  zuletzt = { html, seite: `${kopf}<style>${lies('lernfaul/farben.css')}\n${lies('lernfaul/app.css')}</style>\n${rumpf}<script>${lies('lernfaul/saal.js')}\n${lies('lernfaul/app.js')}</script>\n${html.slice(schluss)}` };
  return zuletzt.seite;
}
