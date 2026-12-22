// Ab wann darf das Konto wieder bei OLAT abrufen? Höchstens alle 12 Stunden und nur von 7 bis 23 Uhr (Fair Use der Uni).
const PAUSE = 12 * 3600e3;
const stunde = t => +new Date(t).toLocaleString('sv-SE', { timeZone: 'Europe/Vienna', hour: '2-digit' });  // in Innsbruck
export function abrufAb(jetzt, zuletzt = 0) {  // zuletzt: letzter Lauf in ms, nach der Uhr des Servers
  let ab = Math.max(jetzt, zuletzt + PAUSE);
  while (stunde(ab) < 7 || stunde(ab) > 22) ab = (Math.floor(ab / 3600e3) + 1) * 3600e3;  // nächste volle Stunde
  return ab;
}
