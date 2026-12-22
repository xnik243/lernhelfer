// Zu welchem Fach des Kontos gehört eine Lehrveranstaltung aus dem Kalender? Für Beta (app.html) und Server (server/semester.mjs) dieselbe Regel.
// Fächer heißen in jedem Studium anders, darum zählen nur die Namen, die das Konto selbst hat.

// Kurznamen, die holen.py vergibt (dort FACHNAMEN): „Grundlagen der Volkswirtschaft“ liegt im Fach „VWL“. Gilt nur, wenn das Konto dieses Fach hat.
// shortcut: Fachnamen im Code, fällt weg, sobald niemand mehr holen.py benutzt
const KURZNAMEN = { __proto__: null, BWL: /betriebswirt/, VWL: /volkswirt/, Mathematik: /mathemati/, Statistik: /statisti/, Englisch: /englisch|english/,
  Recht: /(?<= )recht|(?<!ge)rechts? /, Rechnungswesen: /rechnungswesen|buchhalt/, Wirtschaftsinformatik: /wirtschaftsinformatik/ };

const worte = s => ` ${String(s).toLocaleLowerCase('de').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
export function fachZu(lv, faecher) {
  const titel = worte(lv);
  // längster Name zuerst, bei gleicher Länge nach dem Alphabet: Beta und Server übergeben die Fächer in verschiedener Reihenfolge
  const namen = [...new Set(faecher)].filter(f => worte(f).trim()).sort((a, b) => b.length - a.length || (a < b ? -1 : 1));
  const erstes = stelle => {  // was zuerst im Titel steht, ist das Fach („Statistik für Psychologie“); an derselben Stelle gewinnt der längste Name
    let fach, wo = Infinity;
    for (const f of namen) { const i = stelle(f); if (i >= 0 && i < wo) { fach = f; wo = i; } }
    return fach;
  };
  return erstes(f => { const i = titel.indexOf(worte(f)); return i < 0 && KURZNAMEN[f] ? titel.search(KURZNAMEN[f]) - 1 : i; })
    // Ende eines Wortes: „Experimentalphysik“ gehört zu „Physik“, „Physikalische Chemie“ und „Anorganische Chemie“ (bei „Organische Chemie“) nicht
    || erstes(f => /^ \S{4,} $/.test(worte(f)) ? titel.indexOf(worte(f).trimStart()) : -1)
    // Anfang eines Wortes: selbst vergebene Kurznamen („Mikro“ für „Mikroökonomik“), aber keine Eigenschaftswörter („Physikalische“)
    || erstes(f => /^ \S{3,} $/.test(worte(f)) ? titel.search(new RegExp(worte(f).trimEnd() + '(?!\\S*isch)')) : -1);
}
