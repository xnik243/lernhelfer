// Das Programm am Mac: der Befehl, der es einrichtet (mac.sh), und wie es ihm dort geht. Es selbst zeigt keine Mitteilungen, darum steht alles hier.
// Wie es am Mac heißt, sagt der Server (ICH.mac.name): auf beiden Adressen dasselbe, auch wenn die Seite selbst verschieden heißt.
// Zu sehen nur, wo die Admin-Ecke ihn für das Konto freigegeben hat (ICH.mac).
const macZeile = ende => `curl -fsSL ${location.origin}/mac.sh | bash -s -- ${ende}`;

// Wie es einem eingerichteten Mac geht. null: Es gibt keinen. hilfe: Von selbst geht es dort nicht weiter
function macLage() {
  const m = ICH?.mac, seit = m?.gemeldet || m?.schrittZeit, tage = seit ? Math.floor((Date.now() - seit) / 864e5) : 0, ab = m?.lage === 'abgemeldet';
  if (!m || !m.gemeldet && m.schritt !== 9 || m.weg && (m.weg === 2 || ab || tage >= 3)) return null;
  if (m.weg) return { titel: 'Dein Mac wird getrennt', text: `Sobald er das nächste Mal läuft, löscht er ${m.name} und deinen Uni-Zugang. Was schon geholt ist, bleibt.` };
  if (ab) return { hilfe: true, titel: 'Dein Mac ist beim Lernhelfer abgemeldet', text: 'Füg den Befehl noch einmal im Terminal ein, dann holt er weiter. Dein Uni-Passwort brauchst du dafür nicht.' };
  if (m.lage === 'schluesselbund') return { hilfe: true, titel: 'Dein Mac kommt nicht an deinen Uni-Zugang', text: 'Der Schlüsselbund am Mac gibt ihn nicht heraus. Melde dich am Mac einmal ab und wieder an. Hilft das nicht, füg den Befehl noch einmal im Terminal ein.' };
  if (m.lage === 'vergeblich') return { hilfe: true, titel: 'Neue Folien kommen gerade nicht an', text: 'Dein Mac versucht es von selbst weiter. Ist es morgen noch so, füg den Befehl noch einmal im Terminal ein.' };
  if (m.lage && m.lage !== 'ok') return { hilfe: true, titel: 'Dein Mac kommt nicht in dein Uni-Konto', text: `${m.lage === 'passwort' ? 'Hast du dein Uni-Passwort geändert? ' : ''}Füg den Befehl noch einmal im Terminal ein. Er fragt dann nach dem, was fehlt.` };
  if (tage >= 3) return { hilfe: true, titel: `Dein Mac hat sich seit ${tage} Tagen nicht gemeldet`, text: `War er so lange zu, ist alles in Ordnung: Er holt es nach, sobald du ihn öffnest. Ist er an, sieh in den Systemeinstellungen unter „Allgemein“ bei „Anmeldeobjekte“ nach, ob „${m.name}“ eingeschaltet ist. Fehlt es dort, füg den Befehl noch einmal im Terminal ein.` };
  return { titel: 'Dein Mac holt neue Folien von selbst', text: m.gemeldet ? `Zuletzt gemeldet: ${new Date(m.gemeldet).toLocaleString('de-AT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.` : 'Er meldet sich gleich zum ersten Mal.' };
}

const macBefehlHolen = () => befehlKnopf(() => api('mac', {}).then(j => macZeile(j.code)), true);
const macSchritte = ende => el('ol', { class: 'schritte klein' },
  el('li', {}, 'Öffne das Terminal: ⌘ und Leertaste drücken, „Terminal“ tippen, Enter.'),
  el('li', {}, 'Füg den Befehl mit ⌘ V ein und drück Enter. Warnt dich der Mac davor, wähl „Trotzdem einsetzen“. ', el('a', { href: 'https://support.apple.com/de-at/127377', target: '_blank', rel: 'noopener' }, 'Warum er das fragt')),
  el('li', {}, ende));

// Was auf Start, im Konto und unter „Kurse“ vom Mac steht: { titel, inhalt }. da: Er ist eingerichtet. null: Für dieses Konto oder auf diesem Gerät gibt es nichts zu zeigen
function macTeile() {
  const l = macLage(), m = ICH?.mac, ab = m?.lage === 'abgemeldet', alt = ICH?.pc || ICH?.kopplung;
  if (!l) return !MAC || !m ? null : { titel: alt ? 'Das neue Programm für den Mac' : appZeile() ? 'Neue Folien mit diesem Mac holen' : 'OLAT einmal verbinden', inhalt: [
    el('p', {}, alt ? 'Es löst dein altes Programm ab und räumt es weg. Danach kommen neue Folien ohne schwarzes Fenster und ohne Anmelden.' : 'Ein Befehl, dann holt dein Mac neue Folien von selbst. Halt deine Uni-Kennung, dein Passwort und dein Handy mit dem Uni-Code bereit.'),
    ...macBefehlHolen(),
    macSchritte(`Nach etwa einer Minute geht in deinem Browser eine Seite auf. ${alt ? 'Dort geht es weiter.' : 'Dort meldest du dich bei der Uni an.'}`),
    el('details', { class: 'quellen' }, el('summary', {}, 'Was macht der Befehl?'),
      el('p', {}, `Er lädt ${m.name} und einen eigenen, unsichtbaren Browser in deinen Benutzerordner, zusammen rund 140 MB, und startet es. Administrator-Rechte braucht er nicht. `, el('a', { href: 'mac.sh', target: '_blank', rel: 'noopener' }, 'Skript lesen')),
      el('p', {}, 'Kennung und Passwort gibst du nur auf der Seite ein, die von deinem eigenen Mac kommt. Sie bleiben dort im Schlüsselbund, unser Server bekommt sie nie.'),
      el('p', {}, 'Der Befehl meldet diesen Mac in deinem Lernhelfer-Konto an. Er gilt eine Stunde und nur einmal. Gib ihn nicht weiter.'),
      el('p', {}, 'Wieder löschen kannst du alles unter „Kurse“ oder am Mac mit ', el('code', {}, macZeile('weg')), '.'))] };
  const trennen = !m.weg && el('button', { class: 'knopf', type: 'button', onclick: async () => {
    if (!ab && !confirm(`Den Mac trennen? Sobald er das nächste Mal läuft, löscht er ${m.name} und deinen Uni-Zugang. Neue Folien kommen danach nicht mehr von selbst.`)) return;
    trennen.disabled = true;
    try { await api('mac-trennen', {}); neuLaden('', location.hash); } catch (e) { trennen.disabled = false; status(e.message, true); }
  } }, ab ? 'Hinweis ausblenden' : 'Mac trennen');
  const [reihe, feld] = l.hilfe && MAC ? macBefehlHolen() : [trennen && el('div', { class: 'knopfreihe' })];
  if (reihe) reihe.append(trennen);
  return { ...l, da: true, inhalt: [
    el('p', {}, l.text),
    l.hilfe && !MAC && el('p', { class: 'klein' }, 'Den Befehl bekommst du hier, wenn du die Seite am Mac öffnest.'),
    m.weg && el('p', { class: 'klein' }, 'Den Token „Lernhelfer“ in deinem Uni-Konto löschst du selbst, auf ', el('a', { href: 'https://accounts.uibk.ac.at/', target: '_blank', rel: 'noopener' }, 'accounts.uibk.ac.at'), '.'),
    reihe, feld,
    feld && el('details', { class: 'quellen' }, el('summary', {}, 'So geht es'), macSchritte('Warte, bis dort „Fertig“ steht. Geht vorher eine Seite auf, mach dort weiter.')),
    ab && el('p', { class: 'klein' }, `Soll ${m.name} dort weg, füg stattdessen das ein: `, el('code', {}, macZeile('weg')))].filter(Boolean) };
}
