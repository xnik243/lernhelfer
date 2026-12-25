/* Beta (beta.lernhelfer.xyz). Der Server hängt diese Datei inline hinter das Haupt-Skript von index.html, nur auf dem Beta-Host.
   Sie ersetzt Funktionen der App (leisteOrdnen, titelblatt, serie, serieZeigen) und hängt sich an lernMerken, kartenAntwort und pkAbgeben;
   alles andere wird nur benutzt, nichts gelöscht. Idee: Heute sagt dir, was du jetzt lernen musst (eine Aufgabe, zwei danach), und jeden Tag
   zählen 10 Minuten echtes Lernen für deine Serie. Die übrigen Werkzeuge liegen gesammelt unter „Alles andere“. */
{
  const altLeiste = leisteOrdnen, altTitel = titelblatt;
  const RUHIG = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const svg = html => Object.assign(document.createElement('span'), { innerHTML: html }).firstElementChild;  // nur feste Zeichnungen, nie fremder Text
  const PFEIL = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.4c4.6-.3 9.3-.2 14.2.1M13.6 6.8c1.9 1.9 3.6 3.6 5.4 5.6-1.8 1.8-3.6 3.6-5.3 5.5"/></svg>';
  const HAKEN = '<svg class="b-haken" viewBox="0 0 48 48" aria-hidden="true"><path pathLength="1" d="M9.5 25.8c3.6 2.9 6.5 6.1 9.4 10 6.1-10.2 12.2-18.4 20.2-25.4"/></svg>';
  const RASTER = '<rect x="4.5" y="4.5" width="6.5" height="6.5" rx="1.2"/><rect x="13" y="4.5" width="6.5" height="6.5" rx="1.2"/><rect x="4.5" y="13" width="6.5" height="6.5" rx="1.2"/><rect x="13" y="13" width="6.5" height="6.5" rx="1.2"/>';

  /* ---------- Leiste: Vorlesungen, Fächer, Mitschrift, Begriffsnetz, Suchen, Konto; der Rest unter „Alles andere“ ---------- */
  const campus = [...document.querySelectorAll('#seitenleiste .navi > a[href^="/campus/"]')], spielKopf = campus[0]?.previousElementSibling;
  if (GETRENNT) { campus.forEach(a => a.remove()); campus.length = 0; }
  for (const v of ['notizen', 'netz']) {
    const a = document.querySelector(`#nav-werkzeuge a[data-ansicht="${v}"]`)?.cloneNode(true);
    if (a) { a.removeAttribute('id'); if (v === 'netz') a.lastChild.textContent = 'Netz'; $('tab-mehr').before(a); }
  }
  $('nav-mehr').querySelector('summary svg').innerHTML = RASTER;
  const OBEN = ['notizen', 'netz'], TABS = ['titelblatt', ...OBEN], konto = document.querySelector('#seitenleiste .navi > a[data-ansicht="einstellungen"]');
  const start = $('nav-start'), suchen = document.querySelector('#seitenleiste .navi > a[data-ansicht="suche"]');
  const uebrige = [...document.querySelectorAll('#seitenleiste .navi > hr ~ a')].filter(a => a !== konto);  // Unterlagen, Anleitung, Changelog, Kommt bald, Support

  leisteOrdnen = function () {
    altLeiste();
    const nav = $('nav-werkzeuge'), liste = $('nav-mehr-liste');
    const alle = [...nav.querySelectorAll('a[data-ansicht]'), ...liste.querySelectorAll('a[data-ansicht]')];  // was altLeiste zeigt (Beta-Sperren schon heraus)
    const rest = alle.filter(a => !OBEN.includes(a.dataset.ansicht));
    nav.replaceChildren(...OBEN.map(v => alle.find(a => a.dataset.ansicht === v)).filter(Boolean));
    liste.replaceChildren(...GRUPPEN.flatMap(([name, teile]) => {
      const a = teile.map(t => rest.find(x => x.dataset.ansicht === t)).filter(Boolean);
      return a.length ? [el('p', { class: 'gruppe' }, name), ...a] : [];
    }),
    ...campus.length ? [el('p', { class: 'gruppe' }, 'Spiel'), ...campus] : [],
    ...fertig() ? [el('p', { class: 'gruppe' }, 'Lernhelfer'), ...eingerichtet() ? [start] : [], ...uebrige] : [],
    ...rest.filter(x => !GRUPPEN.some(([, t]) => t.includes(x.dataset.ansicht))));  // was in keiner Gruppe steht, etwa die Tarife
    if (!fertig()) konto.before(...uebrige);
    if (!fertig() || !eingerichtet()) document.querySelector('#seitenleiste nav.navi').prepend(start);  // wer neu ist, sieht „Start“ ganz oben
    if (spielKopf) spielKopf.hidden = true;
    $('nav-werkzeuge-kopf').hidden = true;
    $('nav-mehr').before(suchen);
    $('nav-mehr').hidden = !fertig() || !liste.querySelector('a');
    $('nav-mehr-titel').textContent = 'Alles andere';
    // Handy: Vorlesungen, Mitschrift, Netz und „Mehr“
    document.querySelectorAll('.tabs a[data-ansicht]').forEach(a => {
      const v = a.dataset.ansicht;
      a.hidden = fertig() ? !TABS.includes(v) || betaWeg(v) : v !== 'einstellungen';
      a.classList.remove('ueber');
    });
  };

  /* ---------- Tagesaufgabe: was jetzt dran ist, ohne KI, aus Fristen, Wochenausgaben, Prüfungen und Karten ---------- */
  const erledigtKey = id => `beta-erledigt:${HEUTE}:${id}`;
  const wann = d => { const n = tageBis(d); return n <= 1 ? faellig(n) : n <= 6 ? 'am ' + datum(d, { weekday: 'long' }) : 'am ' + kurz(d); };
  const geh = h => () => { location.hash = h; };

  function aufgaben() {
    const fristen = (darf('kalender') && !betaWeg('kalender') ? kommende() : []).filter(t => FRISTEN.has(t.art) && tageBis(t.datum) <= 1).map(t => ({
      id: 'frist:' + fristSchluessel(t), fach: t.fach, titel: t.titel || t.art, href: '#/kalender',
      grund: `${t.art === 'Test' ? 'Test' : 'Abgabe'} ${faellig(tageBis(t.datum))}${t.zeit ? ', ' + t.zeit + ' Uhr' : ''}`,
      los: () => meldung(t, true), fertig: () => !!merk(fristSchluessel(t)), abhaken: () => merk(fristSchluessel(t), '1') }));
    const teile = Object.keys(R).map(f => {
      const a = aktuell(f);
      if (!a) return null;
      const stuecke = abschnitt(a, 'zusammenfassung').split(/^### /m).slice(1);  // gleiche Zählung wie weiterZeigen und die Lerneinheiten
      const titel = stuecke.map(s => s.split('\n')[0].replace(/[*_`]|\\\(|\\\)/g, '').trim());
      const stand = new Set(lernStand(f, a.datum)), i = titel.findIndex((t, j) => !stand.has(j));
      if (i < 0 || !titel[i]) return null;
      const bis = a.erwartung?.datum ? tageBis(a.erwartung.datum) : -1, was = (a.erwartung?.was || '').split(/[;,(]/)[0].trim();
      return { id: `teil:${f}/${a.datum}/${i}`, fach: f, index: i, titel: titel[i], teil: `Teil ${i + 1} von ${titel.length}`, href: `#/${encodeURIComponent(f)}`, bis: bis >= 0 ? bis : 999,
        grund: bis >= 0 ? `Für ${was && was.length <= 36 ? was : 'die nächste Leistung'} ${wann(a.erwartung.datum)}` : 'Aus der Ausgabe vom ' + kurz(a.datum),
        minuten: Math.min(30, Math.max(5, Math.round(stuecke[i].split(/\s+/).length / 110))),  // ~110 Wörter pro Minute mit Mitdenken
        los: () => { LERN_ZIEL = { key: `${f}/${a.datum}`, i }; location.hash = `#/${encodeURIComponent(f)}`; },
        fertig: () => lernStand(f, a.datum).includes(i),
        abhaken: () => altMerken(f, a.datum, [...new Set([...lernStand(f, a.datum), i])]) };  // nur abhaken ist kein Lernen: zählt nicht fürs Tagesziel
    }).filter(Boolean).sort((x, y) => x.bis - y.bis);
    const pruefungen = (darf('noten') && !betaWeg('noten') ? kommendePruefungen() : []).filter(p =>
      tageBis(p.datum) >= 0 && tageBis(p.datum) <= 7 && !(p.datum === HEUTE && p.zeit && p.zeit <= new Date().toTimeString().slice(0, 5))
      && pruefZiel(p.fach).bekannt && (pruefZiel(p.fach).bereit || hatMaterial(p.fach))).map(p => {
      const id = `pruefung:${p.fach}/${p.datum}`, { bereit, href } = pruefZiel(p.fach);
      return { id, fach: p.fach, titel: bereit ? `Probeklausur ${p.fach}` : `${p.fach} vorbereiten`, bis: tageBis(p.datum), href, minuten: bereit ? 60 : null,
        grund: `${p.titel || 'Prüfung'} ${wann(p.datum)}`, los: geh(href),
        fertig: () => !!merk(erledigtKey(id)) || !!NOTEN?.proben?.some(x => x.fach === p.fach && x.datum === HEUTE),
        abhaken: () => merk(erledigtKey(id), '1') };
    });
    // ponytail: feste Reihenfolge statt Punktesystem; gewichten, wenn echte Nutzung zeigt, dass es falsch priorisiert
    const liste = [...fristen, ...pruefungen.filter(p => p.bis <= 2), ...teile, ...pruefungen.filter(p => p.bis > 2)];
    const dran = darf('karten') && !betaWeg('karten') && KARTEN ? kartenStapel('', '').length : 0;
    if (dran) liste.splice(Math.min(1, liste.length), 0, {  // Karten gleich nach dem Wichtigsten: kurz, jeden Tag
      id: 'karten', titel: `${dran} ${dran === 1 ? 'Karteikarte' : 'Karteikarten'}`, href: '#/karten', grund: 'Heute fällig, bevor du sie vergisst',
      minuten: Math.max(2, Math.round(dran * 12 / 60)), los: geh('#/karten'),
      fertig: () => !!merk(erledigtKey('karten')) || !!KARTEN && !kartenStapel('', '').length, abhaken: () => merk(erledigtKey('karten'), '1') });
    return liste.filter(x => !x.fertig());
  }

  /* ---------- Heute ---------- */
  const vtName = id => 'b-' + ([...id].reduce((h, c) => Math.imul(h, 31) + c.charCodeAt(0) | 0, 7) >>> 0).toString(36);
  const box = el('section', { id: 'b-jetzt', class: 'b-jetzt', 'aria-labelledby': 'b-kopf', hidden: true });
  $('titelblatt').querySelector('.seitenkopf').after(box);
  $('titelblatt').querySelector('.heute-raster').after(el('p', { class: 'b-hinweis meta' }, 'Du nutzt die Beta mit der neuen Heute-Seite. ',
    el('a', { href: 'https://lernhelfer.xyz/app' }, 'Zur gewohnten Version')));
  let ZULETZT = null, NR = 0;  // ZULETZT: die gezeigte Hauptaufgabe; ist sie beim nächsten Zeichnen erledigt, wird sie sichtbar abgehakt

  const striche = () => el('span', { class: 'b-striche', 'aria-hidden': 'true' }, el('i'), el('i'), el('i'), el('i'));  // der Rahmen, Strich für Strich gezogen
  const klick = x => e => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); UNTERWEGS = true; x.los(); };
  const metaZeile = x => [x.fach, x.teil, x.minuten && `etwa ${x.minuten} min`].filter(Boolean).join(' · ');
  function karte(x, neu) {
    const k = el('a', { class: `b-karte${neu ? ' b-neu' : ''}`, href: x.href, 'data-fach': x.fach || null, onclick: klick(x) }, striche(),
      el('h3', { class: 'b-titel' }, x.titel),
      el('p', { class: 'b-meta' }, x.fach ? el('span', { class: 'punkt', 'data-fach': x.fach, 'aria-hidden': 'true' }) : null, metaZeile(x)),
      el('p', { class: 'b-grund' }, el('mark', {}, x.grund)),
      el('span', { class: 'knopf voll b-los', 'aria-hidden': 'true' }, 'Los', svg(PFEIL)));
    k.style.viewTransitionName = vtName(x.id);
    return k;
  }
  function zeile(x) {
    const a = el('a', { class: 'b-zeile', href: x.href, 'data-fach': x.fach || null, onclick: klick(x) },
      el('span', { class: 'punkt', 'data-fach': x.fach || null, 'aria-hidden': 'true' }),
      el('span', { class: 'b-z-titel' }, x.titel),
      el('span', { class: 'meta' }, [x.grund, x.minuten && `${x.minuten} min`].filter(Boolean).join(' · ')));
    a.style.viewTransitionName = vtName(x.id);
    return el('li', {}, a);
  }
  // Erste Frage direkt auf Heute. Ohne eine zweite KI-Runde aus der angezeigten Ausgabe.
  const probiert = new Set();
  function tagesfrage(x) {
    if (!x.id.startsWith('teil:')) return null;
    const a = aktuell(x.fach), i = x.index;
    const teil = abschnitt(a, 'zusammenfassung').split(/^### /m)[i + 1] || '';
    const m = /^####\s+(?:\*\*)?Check:\s*(?:\*\*)?(.+?)\s*\n([\s\S]*?)(?=\n#{1,4}\s|$)/m.exec(teil);
    if (!m?.[1] || !m[2].trim()) return null;
    const fund = /^\*?Quelle:\s*(.+?)\*?\s*$/mi.exec(teil)?.[1];
    const frage = m[1].trim(), antwort = m[2].trim();
    const id = x.id + '/' + frage;
    if (probiert.has(id)) return null;
    const lesen = el('a', { class: 'knopf', href: x.href, onclick: klick(x) }, 'Erst erklären lassen');
    const loesung = el('div', { class: 'b-aufloesung', hidden: true });
    const vergleich = el('button', { type: 'button', class: 'knopf voll' }, 'Lösung zeigen');
    const reihe = el('div', { class: 'knopfreihe' }, vergleich, lesen);
    const feld = el('textarea', { rows: 2, maxlength: 1500, placeholder: 'Deine Antwort in eigenen Worten …', 'aria-label': 'Deine Antwort, nur für dich' });
    const notiz = el('details', {}, el('summary', {}, 'Antwort aufschreiben'), feld);
    const tafel = el('article', { class: 'b-denken' },
      el('p', { class: 'meta' }, x.fach, ' · ', x.teil, ' · ', kurz(a.datum)),
      markdown(el('h3', { class: 'b-titel' }), frage, true, true),
      notiz, loesung, reihe);
    const einschaetzen = async gewusst => {
      for (const b of reihe.querySelectorAll('button')) b.disabled = true;
      const speicherbar = darf('karten') && !betaWeg('karten');
      const gespeichert = speicherbar && await kartenDazu([{ f: x.fach, datum: a.datum, frage, antwort, gewusst }]);
      probiert.add(id);
      const meldung = !gespeichert ? (gewusst ? 'Du hast die Antwort selbst erklärt.' : 'Lies den Abschnitt und versuche es danach noch einmal.')
        : gewusst ? 'Die Frage ist zur Wiederholung in deinem Karteikasten.' : 'In deinem Karteikasten kannst du die Frage heute noch einmal üben.';
      reihe.replaceChildren(el('p', { role: 'status', class: 'klein' }, meldung),
        el('a', { class: 'knopf voll', href: x.href, onclick: klick(x) }, 'Zum Abschnitt'),
        ...(gespeichert ? [el('a', { class: 'knopf', href: '#/karten' }, 'Karteikarten')] : []));
      if (gespeichert) lernen('karte', 1);
    };
    vergleich.onclick = e => {
      loesung.hidden = false;
      loesung.classList.toggle('b-bewegt', !!e.detail);
      const titel = el('h4', { tabindex: '-1' }, 'Zum Vergleichen');
      loesung.replaceChildren(titel, markdown(el('div', { class: 'text' }), antwort, false, true),
        el('p', { class: 'meta' }, 'KI-Lösung aus deiner Wochenausgabe', fund ? ' · Quellenangabe der KI · ' + fund : ' vom ' + kurz(a.datum)));
      reihe.replaceChildren(el('button', { class: 'knopf', type: 'button', onclick: () => einschaetzen(false) }, 'Nochmal üben'),
        el('button', { class: 'knopf voll', type: 'button', onclick: () => einschaetzen(true) }, 'Konnte ich erklären'));
      titel.focus({ preventScroll: true });
      if (reihe.getBoundingClientRect().bottom > innerHeight - 80) titel.scrollIntoView({ block: 'center' });
    };
    return tafel;
  }

  function malen(liste) {
    const [h, ...rest] = liste, danach = rest.slice(0, 2), oben = liste.slice(0, 3), summe = oben.reduce((s, x) => s + (x.minuten || 0), 0);
    const neu = !!h && box.dataset.held !== h.id;  // der Rahmen zeichnet sich nur, wenn eine neue Aufgabe oben steht
    if (!neu && h && box.querySelector('.b-denken')) return;
    box.dataset.held = h?.id || '';
    const frage = h && tagesfrage(h);
    box.replaceChildren(
      el('div', { class: 'block-kopf' }, el('h2', { id: 'b-kopf' }, frage ? 'Was weißt du noch?' : 'Jetzt dran'),
        h && !frage ? el('p', { class: 'meta' }, `${oben.length === 1 ? 'Eine Sache' : oben.length + ' Sachen'} für heute${summe ? `, etwa ${summe} min` : ''}`) : null),
      h ? frage || karte(h, neu) : ohneAufgabe(),
      h ? el('div', { class: 'b-unter' },
        danach.length ? el('div', { class: 'b-danach' }, el('h3', { class: 'b-danach-kopf' }, 'Danach'), el('ol', {}, danach.map(zeile))) : null,
        !frage && el('button', { class: 'knopf leise b-erledigt', type: 'button', onclick: () => abhakenJetzt(h) }, h.id.startsWith('teil:') ? 'Kann ich schon' : 'Erledigt')) : document.createDocumentFragment());
  }
  async function abhakenJetzt(x) {
    try { await x.abhaken(); } catch (e) { return status(e.message, true); }
    jetztZeigen();
  }
  function ohneAufgabe() {
    const faecher = Object.keys(R);
    const f = faecher.find(x => !R[x].ausgaben.length && hatMaterial(x));
    const problem = fachFehler || faecher.map(x => R[x].fehler).find(Boolean);
    const lernt = faecher.find(x => R[x].druckt);
    const zeile = (titel, text, href, link) => el('div', { class: 'b-pause' }, el('h3', {}, titel), el('p', {}, text),
      href && el('a', { class: 'knopf', href }, link));
    if (fachLaden) return zeile('Lade deinen Lernstand …', '');
    if (problem) return zeile('Beim Laden ist etwas schiefgegangen', problem, '#/unterlagen', 'Unterlagen prüfen');
    if (lernt) return zeile(`${lernt} entsteht`, 'Du kannst die App schließen und später weiterlesen.', '#/' + encodeURIComponent(lernt), 'Stand ansehen');
    if (f) return zeile(`${f} verstehen`, 'Die Unterlagen sind da. Wähle, wie der Lernhelfer sie erklären soll.', '#/' + encodeURIComponent(f), 'Erste Ausgabe vorbereiten');
    const a = faecher.find(x => aktuell(x));
    if (!a) return zeile('Welche Vorlesung willst du nachholen?', 'Lade zuerst deine Folien oder Notizen hoch.', '#/unterlagen', 'Unterlagen hochladen');
    return zeile('Gerade ist nichts fällig', 'Du kannst eine Erklärung noch einmal durchgehen.', '#/' + encodeURIComponent(a), `${a} wiederholen`);
  }
  async function jetztZeigen() {
    const nr = ++NR;
    if (!Object.keys(R).length) { box.hidden = true; return; }  // vor dem ersten Abgleich: die Willkommens-Hinweise der App
    await Promise.all([lernLaden(), darf('karten') && kartenLaden(false).catch(() => {}), darf('noten') && notenLaden().catch(() => {})]);
    if (nr !== NR || document.body.dataset.ansicht !== 'titelblatt') return;
    const liste = aufgaben(), vorher = ZULETZT, alt = box.querySelector('.b-karte');
    ZULETZT = liste[0] || null;
    box.hidden = false;
    const weiter = !!vorher && vorher.id !== liste[0]?.id && vorher.fertig();
    if (weiter && alt && !RUHIG()) {  // abhaken: Haken ziehen, kurz stehen lassen, dann rückt die nächste nach
      alt.classList.add('b-geschafft');
      alt.append(svg(HAKEN));
      await warte(620);
      if (nr !== NR) return;
    }
    if (weiter && document.startViewTransition && !RUHIG()) document.startViewTransition(() => malen(liste));
    else malen(liste);
  }
  titelblatt = function () {
    altTitel();
    if (GETRENNT) betaStand(); else jetztZeigen();
    ltLaden();
  };
  /* ---------- Jeden Tag 10 Minuten: Lern-Serie, Tagesziel, Freunde, Erinnerung (Server: /api/lerntag) ----------
     Die Serie wächst nur, wenn das Tagesziel erreicht ist. Es zählt echtes Lernen: Teile verstanden, Karten, Probeklausur, Fokus-Runden.
     ponytail: Minuten sind Schätzungen (Wörter/110 je Teil, 15 s je Karte, 20 min je Probeklausur); echte Zeitmessung, wenn Schummeln ein Problem wird
     ponytail: keine Extra-XP für Lerntage, die Arena-Rangliste teilt sich mit der Hauptseite; nachziehen, wenn die Beta Hauptseite wird */
  let LT = null, LT_LADEN = null, LT_P = null, UNTERWEGS = false, KARTEN_N = 0, KARTEN_T = null, DAZU_OFFEN = false;
  const FLAMME_D = 'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z';
  const FLAMME = `<svg class="b-flamme" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="${FLAMME_D}"/></svg>`;
  const tageWort = n => n === 1 ? 'Tag' : 'Tage', ganz = m => Math.floor(m);
  const ltLaden = () => LT_LADEN ??= api('lerntag').then(stand, () => null).finally(() => { LT_LADEN = null; });
  const einstellen = body => api('lerntag/einstellungen', body).then(stand, e => status(e.message, true));

  function stand(j) {  // neuer Stand vom Server: überall zeigen; ist das Ziel gerade erreicht, die Feier
    LT = j;
    serieZeigen(); tagZeigen(); pille();
    if (j.neu) feiern(j.neu);
    return j;
  }
  const lernen = (art, menge) => api('lerntag', { art, menge }).then(stand, () => {});

  // Lernen erkennen: an den Stellen, an denen die App ohnehin speichert
  const altMerken = lernMerken, altKarte = kartenAntwort, altAbgabe = pkAbgeben;
  lernMerken = async function (f, datum, liste, wechsel) {  // ein Teil mehr verstanden
    const vorher = new Set(lernStand(f, datum)), neu = liste.filter(i => !vorher.has(i));
    if (!await altMerken(f, datum, liste, wechsel)) return;
    const a = R[f]?.cache?.[datum], stuecke = a?.abschnitte ? abschnitt(a, 'zusammenfassung').split(/^### /m).slice(1) : [];
    for (const i of neu) lernen('teil', Math.round((stuecke[i] || '').split(/\s+/).length / 110));
  };
  const kartenMelden = () => { clearTimeout(KARTEN_T); if (KARTEN_N) { lernen('karte', KARTEN_N); KARTEN_N = 0; } };
  kartenAntwort = function (gewusst) {  // gesammelt melden, nicht nach jeder Karte
    altKarte(gewusst);
    KARTEN_N++;
    clearTimeout(KARTEN_T); KARTEN_T = setTimeout(kartenMelden, 5000);
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') kartenMelden(); });
  pkAbgeben = async function () {
    const etwas = PK?.antworten?.some(x => x != null && x !== '');  // leer abgegeben ist kein Lernen
    await altAbgabe();
    if (etwas && PK?.ergebnis) lernen('pruefung');
  };

  // Serie überall = Lern-Serie (Arena-Kurzansicht und Abzeichen zeigen dieselbe Zahl)
  serie = () => LT?.serie ?? 0;
  serieZeigen = function () {
    const ziel = $('h-serie');
    if (!LT) { ltLaden(); return; }
    ziel.replaceChildren(kopf());
    const balken = ziel.querySelector('.b-balken i'), p = Math.min(1, LT.minuten / LT.ziel);
    if (LT_P !== null && LT_P !== p) { balken.style.setProperty('--p', LT_P); balken.getBoundingClientRect(); }  // vom alten Stand aus nachwachsen
    balken.style.setProperty('--p', p);
    LT_P = p;
  };
  function kopf() {
    const { serie: n, minuten, ziel, geschafft } = LT, stunden = 24 - new Date().getHours(), rest = Math.max(1, Math.ceil(ziel - minuten));
    const gefahr = false, woche = wocheTage();
    const zeile = geschafft ? `Heute geschafft. Morgen wird es Tag ${n + 1}.`
      : n ? `Noch etwa ${rest} Minuten bis zu deinem Tagesziel.` : 'Dein Ziel kannst du jederzeit ändern. Die Lernzeit ist geschätzt.';
    return el('div', { class: 'b-serie', 'data-an': geschafft || null, 'data-gefahr': gefahr || null },
      el('span', { class: 'b-s-flamme' }, svg(FLAMME)),
      el('p', { class: 'b-s-zahl' }, el('b', {}, String(n)), ` ${tageWort(n)} in Folge`),
      el('span', { class: 'b-woche', role: 'img', 'aria-label': `Diese Woche an ${woche.filter(d => LT.tage.includes(d)).length} von 7 Tagen gelernt` },
        woche.map(d => el('i', { 'data-an': LT.tage.includes(d) || null, 'data-heute': d === HEUTE || null }))),
      el('div', { class: 'b-ziel' },
        el('span', { class: 'b-balken', role: 'progressbar', 'aria-label': 'Tagesziel', 'aria-valuemin': 0, 'aria-valuemax': ziel, 'aria-valuenow': ganz(Math.min(minuten, ziel)) }, el('i')),
        el('label', { class: 'b-ziel-zahl' }, el('b', {}, String(ganz(minuten))), ' von ',
          el('select', { 'aria-label': 'Tagesziel in Minuten', onchange: e => einstellen({ ziel: +e.target.value }) },
            [5, 10, 20].map(z => el('option', { value: z, selected: z === ziel }, String(z)))), ' min')),
      el('p', { class: 'b-s-zeile' }, zeile,
        LT.joker ? el('span', { class: 'meta', title: 'Verpasst du einen Tag, rettet ein Joker deine Serie. Alle 7 Tage gibt es einen, höchstens zwei.' }, ` ${LT.joker} Joker`) : null),
      el('p', { class: 'b-s-mehr meta' },
        LT.push ? el('button', { class: 'b-text-knopf', type: 'button', onclick: () => confirm('Erinnerung ausschalten?') && einstellen({ push: null }) }, `Erinnerung um ${LT.uhr}`) : null,
        n >= 2 ? el('button', { class: 'b-text-knopf', type: 'button', onclick: () => teilen(n) }, 'Serie teilen') : null));
  }

  /* Heute unter „Jetzt dran“: Erinnerung einschalten, Freunde, wie viele heute schon gelernt haben */
  const tag = el('section', { id: 'b-tag', class: 'b-tag', 'aria-label': 'Lernen mit anderen', hidden: true });
  // Inhalte zuerst, die freiwilligen Erinnerungen und Freunde kommen nach den Fächern.
  const ziel = $('h-serie');
  const unten = $('titelblatt').querySelector('.heute-raster');
  box.after(ziel);
  unten.after(tag);
  function tagZeigen() {
    if (!LT) return;
    tag.hidden = false;
    tag.replaceChildren(...[erinnerungKarte(), !GETRENNT && freunde(),
      LT.heuteGelernt >= 5 && el('p', { class: 'b-campus meta' }, `${LT.heuteGelernt} haben heute schon gelernt.`)].filter(Boolean));
  }

  function freunde() {
    const ok = LT.freunde.filter(f => !f.offen), bekommen = LT.freunde.filter(f => f.offen === 'bekommen'), gesendet = LT.freunde.filter(f => f.offen === 'gesendet');
    const antwort = (id, ja) => api('freunde/antwort', { id, ja }).then(stand, e => status(e.message, true));
    const dazu = el('details', { class: 'b-dazu', open: DAZU_OFFEN, ontoggle: e => { DAZU_OFFEN = e.target.open; } }, el('summary', {}, 'Freund hinzufügen'),
      LT.name ? [
        el('p', { class: 'meta' }, 'Dein Code: ', el('b', { class: 'b-code' }, LT.code), ' ',
          el('button', { class: 'b-text-knopf', type: 'button', onclick: () => codeTeilen() }, 'Weitergeben')),
        formular('Code von jemand anderem', 'z. B. K7Q2XM', 'Hinzufügen', code => api('freunde', { code }).then(stand))]
      : [el('p', { class: 'meta' }, 'Freunde sehen deinen Spitznamen, nie deine E-Mail-Adresse.'),
        formular('Dein Spitzname', '', 'Speichern', name => api('forum/name', { name }).then(() => ltLaden()))]);
    return el('div', { class: 'b-freunde' },
      el('div', { class: 'block-kopf' }, el('h2', {}, 'Freunde'),
        ok.length ? el('p', { class: 'meta' }, `${ok.filter(f => f.heute).length} von ${ok.length} heute dabei`) : null),
      ok.length ? el('ul', { class: 'b-f-liste' }, ok.map(f => el('li', { 'data-an': f.heute || null },
        svg(FLAMME), el('span', { class: 'b-f-name' }, f.name), el('span', { class: 'meta' }, `${f.serie} ${tageWort(f.serie)}`))))
        : el('p', { class: 'meta' }, 'Lernt zusammen: Wer heute schon gelernt hat, bei dem brennt die Flamme.'),
      bekommen.map(f => el('p', { class: 'b-anfrage' }, el('span', {}, el('b', {}, f.name), ' möchte mit dir lernen.'),
        el('button', { class: 'knopf', type: 'button', onclick: () => antwort(f.id, true) }, 'Annehmen'),
        el('button', { class: 'knopf leise', type: 'button', onclick: () => antwort(f.id, false) }, 'Ablehnen'))),
      gesendet.length ? el('p', { class: 'meta' }, `Wartet auf Antwort: ${gesendet.map(f => f.name).join(', ')}`) : null,
      dazu);
  }
  function formular(beschriftung, beispiel, knopf, los) {
    const feld = el('input', { type: 'text', required: true, maxlength: 40, placeholder: beispiel || null, autocomplete: 'off', 'aria-label': beschriftung });
    return el('form', { class: 'b-form', onsubmit: async e => {
      e.preventDefault();
      try { await los(feld.value.trim()); } catch (x) { status(x.message, true); }
    } }, el('label', {}, el('span', { class: 'meta' }, beschriftung), feld), el('button', { class: 'knopf', type: 'submit' }, knopf));
  }
  function codeTeilen() {
    const text = `Lern jeden Tag 10 Minuten mit mir im Lernhelfer. Mein Code: ${LT.code}  https://beta.lernhelfer.xyz`;
    if (navigator.share) return navigator.share({ text }).catch(() => {});
    navigator.clipboard.writeText(text).then(() => status('Code kopiert.'), () => status(LT.code));
  }

  function erinnerungKarte() {  // erst nach dem ersten geschafften Tag fragen, nie vorher
    if (GETRENNT && LT.push) return el('button',{class:'knopf leise',onclick:()=>einstellen({push:null})},'Tagesimpuls um '+LT.uhr+' Uhr ausschalten');
    if ((!GETRENNT&&!LT.geschafft) || LT.push || merk('b-erinnern') === 'nein' || !('serviceWorker' in navigator)) return null;
    const nein = el('button', { class: 'knopf leise', type: 'button', onclick: () => { merk('b-erinnern', 'nein'); tagZeigen(); } }, 'Nein danke');
    const iphone = /iP(hone|ad|od)/.test(navigator.userAgent) && !navigator.standalone;
    if (iphone || !('PushManager' in window)) return iphone ? el('div', { class: 'b-erinnern' },
      el('h3', {}, 'Soll ich dich morgen erinnern?'),
      el('p', {}, 'Auf dem iPhone geht das nur, wenn der Lernhelfer auf dem Home-Bildschirm liegt: unten auf Teilen tippen, dann „Zum Home-Bildschirm“, und ihn von dort öffnen.'),
      el('div', { class: 'knopfreihe' }, nein)) : null;
    const uhr = el('input', { type: 'time', value: LT.uhr, required: true, 'aria-label': 'Uhrzeit der Erinnerung' });
    return el('form', { class: 'b-erinnern', onsubmit: e => { e.preventDefault(); erinnern(uhr.value); } },
      el('h3', {}, 'Soll ich dich morgen erinnern?'),
      el('p', {}, 'Ein Tagesimpuls, wenn etwas Neues oder eine Wiederholung auf dich wartet und du noch nicht gelernt hast. Fach und Thema bleiben privat.'),
      el('div', { class: 'knopfreihe' }, el('label', { class: 'b-uhr' }, 'Um ', uhr), el('button', { class: 'knopf voll', type: 'submit' }, 'Erinnern'), nein),
      el('p', { class: 'meta' }, 'Die Nachricht kommt über den Dienst deines Browsers (Apple, Google, Microsoft oder Mozilla). Gespeichert wird nur die Zustelladresse.'));
  }
  async function erinnern(uhr) {
    try {
      if (await Notification.requestPermission() !== 'granted') return status('Ohne Erlaubnis für Mitteilungen kann ich dich nicht erinnern. Du kannst sie in den Einstellungen des Browsers erlauben.', true);
      const reg = await navigator.serviceWorker.ready, schluessel = Uint8Array.from(atob(LT.vapid.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      const abo = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: schluessel });
      await einstellen({ uhr, push: { endpoint: abo.endpoint } });
      if (LT.push) status(`Mach ich. Ab morgen um ${uhr}, wenn du bis dahin noch nicht gelernt hast.`);
    } catch (e) { status(e.message, true); }
  }

  /* Unterwegs (über „Los“ gekommen): unten eine kleine Pille mit dem Tagesziel und dem Weg zurück */
  const pilleEl = el('a', { class: 'b-pille', href: '#/', hidden: true });
  document.body.append(pilleEl);
  function pille() {
    const an = document.body.dataset.ansicht;
    pilleEl.hidden = !LT || LT.geschafft || !UNTERWEGS || !an || an === 'titelblatt';
    if (!pilleEl.hidden) pilleEl.replaceChildren(svg(FLAMME), el('span', {}, `Tagesziel ${ganz(LT.minuten)}/${LT.ziel} min`), el('span', { class: 'b-pille-zurueck' }, 'Zurück zu Heute'));
  }
  new MutationObserver(() => { pille(); if (document.body.dataset.ansicht !== 'karten') kartenMelden(); })
    .observe(document.body, { attributes: true, attributeFilter: ['data-ansicht'] });

  /* Ziel erreicht: die Feier. Einmal am Tag, darum darf sie sich Zeit nehmen. Flamme zieht sich, Marker füllt, Zahl springt weiter. */
  function feiern(neu) {
    const n = neu.serie, d = el('dialog', { class: 'b-feier', 'aria-labelledby': 'b-feier-titel' }), woche = wocheTage();
    d.append(striche(), el('div', { class: 'b-feier-blatt' },
      el('span', { class: 'b-feier-flamme' }, svg(FLAMME)),
      el('p', { class: 'b-feier-zahl', 'aria-hidden': 'true' }, el('span', { class: 'b-alt' }, String(n === 1 ? 0 : n - 1)), el('span', { class: 'b-neu-zahl' }, String(n))),
      el('h2', { id: 'b-feier-titel' }, el('mark', {}, `Tag ${n} geschafft`)),
      el('p', { class: 'b-feier-text' }, neu.meilenstein ? `${n} Tage am Stück. Das schaffen die wenigsten.`
        : neu.gerettet ? 'Ein Joker hat deine Serie gerettet.' : n === 1 ? 'Deine Serie beginnt. Morgen wird es Tag 2.' : `Deine ${LT.ziel} Minuten für heute sind drin.`),
      el('span', { class: 'b-woche', 'aria-hidden': 'true' }, woche.map(t => el('i', { 'data-an': LT.tage.includes(t) || null, 'data-heute': t === HEUTE || null }))),
      el('div', { class: 'knopfreihe' },
        el('button', { class: 'knopf voll', type: 'button', autofocus: true, onclick: () => d.close() }, 'Weiter'),
        el('button', { class: 'knopf', type: 'button', onclick: () => teilen(n) }, 'Teilen'))));
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => d.remove());
    document.body.append(d);
    d.showModal();
    navigator.vibrate?.([12, 40, 12]);
  }

  /* Teilen-Bild im Skizzen-Stil (immer hell): Flamme, Zahl, lernhelfer.xyz; für WhatsApp und die Story */
  async function teilen(n) {
    try {
      const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1350 }), g = c.getContext('2d');
      await Promise.all(['800 260px Archivo', '600 56px Archivo'].map(f => document.fonts.load(f))).catch(() => {});
      g.fillStyle = '#fbfbf9'; g.fillRect(0, 0, 1080, 1350);
      g.fillStyle = 'rgba(24,32,56,0.17)';
      for (let x = 30; x < 1080; x += 30) for (let y = 30; y < 1350; y += 30) g.fillRect(x - 1.5, y - 1.5, 3, 3);
      g.save(); g.translate(540 - 168, 170); g.scale(14, 14);
      const p = new Path2D(FLAMME_D);
      g.fillStyle = '#ffe93a'; g.fill(p); g.strokeStyle = '#121212'; g.lineWidth = 0.5; g.lineJoin = g.lineCap = 'round'; g.stroke(p); g.restore();
      g.fillStyle = '#121212'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.font = '800 260px Archivo, system-ui, sans-serif'; g.fillText(String(n), 540, 820);
      g.font = '600 56px Archivo, system-ui, sans-serif';
      const satz = `${tageWort(n)} in Folge gelernt`, w = g.measureText(satz).width;
      g.fillStyle = 'rgba(255,233,58,0.85)'; g.beginPath(); g.moveTo(540 - w / 2 - 18, 900); g.lineTo(540 + w / 2 + 14, 894); g.lineTo(540 + w / 2 + 20, 944); g.lineTo(540 - w / 2 - 12, 950); g.fill();
      g.fillStyle = '#121212'; g.fillText(satz, 540, 936);
      g.font = '600 40px Archivo, system-ui, sans-serif'; g.fillStyle = '#4f535a'; g.fillText('Jeden Tag 10 Minuten. lernhelfer.xyz', 540, 1240);
      const datei = new File([await new Promise(ok => c.toBlob(ok, 'image/png'))], `lernhelfer-${n}-tage.png`, { type: 'image/png' });
      const text = `${n} ${tageWort(n)} in Folge gelernt. Jeden Tag 10 Minuten mit dem Lernhelfer.`;
      if (navigator.canShare?.({ files: [datei] })) return await navigator.share({ files: [datei], text }).catch(() => {});
      const a = el('a', { href: URL.createObjectURL(datei), download: datei.name });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    } catch (e) { status(e.message, true); }
  }
}
