/* Beta (beta.lernhelfer.xyz). Der Server hängt diese Datei inline hinter das Haupt-Skript von index.html, nur auf dem Beta-Host.
   Sie ersetzt genau zwei Funktionen der App, leisteOrdnen() und titelblatt(); alles andere wird nur benutzt, nichts gelöscht.
   Idee: Heute sagt dir, was du jetzt lernen musst (eine Aufgabe, zwei danach), die übrigen Werkzeuge liegen gesammelt unter „Alle Werkzeuge“. */
{
  const altLeiste = leisteOrdnen, altTitel = titelblatt;
  const RUHIG = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const svg = html => Object.assign(document.createElement('span'), { innerHTML: html }).firstElementChild;  // nur feste Zeichnungen, nie fremder Text
  const PFEIL = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.4c4.6-.3 9.3-.2 14.2.1M13.6 6.8c1.9 1.9 3.6 3.6 5.4 5.6-1.8 1.8-3.6 3.6-5.3 5.5"/></svg>';
  const HAKEN = '<svg class="b-haken" viewBox="0 0 48 48" aria-hidden="true"><path pathLength="1" d="M9.5 25.8c3.6 2.9 6.5 6.1 9.4 10 6.1-10.2 12.2-18.4 20.2-25.4"/></svg>';
  const RASTER = '<rect x="4.5" y="4.5" width="6.5" height="6.5" rx="1.2"/><rect x="13" y="4.5" width="6.5" height="6.5" rx="1.2"/><rect x="4.5" y="13" width="6.5" height="6.5" rx="1.2"/><rect x="13" y="13" width="6.5" height="6.5" rx="1.2"/>';

  /* ---------- Leiste: oben nur Heute, Fächer, Noten, Forum; der Rest unter „Alle Werkzeuge“ ---------- */
  const campus = [...document.querySelectorAll('#seitenleiste .navi > a[href^="/campus/"]')], spielKopf = campus[0]?.previousElementSibling;
  const notenTab = document.querySelector('#nav-werkzeuge a[data-ansicht="noten"]')?.cloneNode(true), forumTab = document.querySelector('#nav-werkzeuge a[data-ansicht="forum"]')?.cloneNode(true);
  for (const a of [notenTab, forumTab]) if (a) { a.removeAttribute('id'); $('tab-mehr').before(a); }
  $('nav-mehr').querySelector('summary svg').innerHTML = RASTER;
  const zweites = () => darf('noten') ? 'noten' : 'kalender';  // ohne Notentracker steht der Kalender oben

  leisteOrdnen = function () {
    altLeiste();
    const nav = $('nav-werkzeuge'), liste = $('nav-mehr-liste'), oben = [zweites(), 'forum'];
    const alle = [...nav.querySelectorAll('a[data-ansicht]'), ...liste.querySelectorAll('a[data-ansicht]')];  // was altLeiste zeigt (Beta-Sperren schon heraus)
    const rest = alle.filter(a => !oben.includes(a.dataset.ansicht));
    nav.replaceChildren(...oben.map(v => alle.find(a => a.dataset.ansicht === v)).filter(Boolean));
    liste.replaceChildren(...GRUPPEN.flatMap(([name, teile]) => {
      const a = teile.map(t => rest.find(x => x.dataset.ansicht === t)).filter(Boolean);
      return a.length ? [el('p', { class: 'gruppe' }, name), ...a] : [];
    }), ...rest.filter(x => !GRUPPEN.some(([, t]) => t.includes(x.dataset.ansicht))),
    ...campus.length ? [el('p', { class: 'gruppe' }, 'Spiel'), ...campus] : []);
    if (spielKopf) spielKopf.hidden = true;
    $('nav-werkzeuge-kopf').hidden = true;
    $('nav-mehr').hidden = !fertig() || !liste.querySelector('a');
    $('nav-mehr-titel').textContent = 'Alle Werkzeuge';
    // Handy: Heute, Noten (oder Kalender), Forum und „Mehr“
    const tabs = ['titelblatt', zweites(), 'forum'];
    document.querySelectorAll('.tabs a[data-ansicht]').forEach(a => {
      const v = a.dataset.ansicht;
      a.hidden = fertig() ? !tabs.includes(v) || betaWeg(v) : v !== 'einstellungen';
      a.classList.remove('ueber');
    });
    const tab = document.querySelector('.tabs a[data-ansicht="kalender"]');  // Reihenfolge wie oben
    if (tab && zweites() === 'kalender') $('tab-mehr').before(tab);
  };

  /* ---------- Tagesaufgabe: was jetzt dran ist, ohne KI, aus Fristen, Wochenausgaben, Prüfungen und Karten ---------- */
  const erledigtKey = id => `beta-erledigt:${HEUTE}:${id}`;
  const wann = d => { const n = tageBis(d); return n <= 1 ? faellig(n) : n <= 6 ? 'am ' + datum(d, { weekday: 'long' }) : 'am ' + kurz(d); };
  const geh = h => () => { location.hash = h; };

  function aufgaben() {
    const fristen = kommende().filter(t => FRISTEN.has(t.art) && tageBis(t.datum) <= 1).map(t => ({
      id: 'frist:' + fristSchluessel(t), fach: t.fach, titel: t.titel || t.art, href: '#/kalender',
      grund: `${t.art === 'Test' ? 'Test' : 'Abgabe'} ${faellig(tageBis(t.datum))}${t.zeit ? ', ' + t.zeit + ' Uhr' : ''}`,
      los: () => meldung(t, true), fertig: () => !!merk(fristSchluessel(t)), abhaken: () => merk(fristSchluessel(t), '1') }));
    const teile = Object.keys(R).map(f => {
      const a = aktuell(f);
      if (!a) return null;
      const stuecke = abschnitt(a, 'zusammenfassung').split(/^### /m).slice(1);  // gleiche Zählung wie weiterZeigen und die Lerneinheiten
      const titel = stuecke.map(s => s.split('\n')[0].replace(/[*_`]|\\\(|\\\)/g, '').trim());
      const stand = new Set(lernStand(f, a.datum)), i = titel.findIndex((t, j) => !stand.has(j));
      if (titel.length < 2 || i < 0) return null;
      const bis = a.erwartung?.datum ? tageBis(a.erwartung.datum) : -1, was = (a.erwartung?.was || '').split(/[;,(]/)[0].trim();
      return { id: `teil:${f}/${a.datum}/${i}`, fach: f, titel: titel[i], teil: `Teil ${i + 1} von ${titel.length}`, href: `#/${encodeURIComponent(f)}`, bis: bis >= 0 ? bis : 999,
        grund: bis >= 0 ? `Für ${was && was.length <= 36 ? was : 'die nächste Leistung'} ${wann(a.erwartung.datum)}` : 'Aus der Vorlesung dieser Woche',
        minuten: Math.min(30, Math.max(5, Math.round(stuecke[i].split(/\s+/).length / 110))),  // ~110 Wörter pro Minute mit Mitdenken
        los: () => { LERN_ZIEL = { key: `${f}/${a.datum}`, i }; location.hash = `#/${encodeURIComponent(f)}`; },
        fertig: () => lernStand(f, a.datum).includes(i),
        abhaken: () => lernMerken(f, a.datum, [...new Set([...lernStand(f, a.datum), i])]) };
    }).filter(Boolean).sort((x, y) => x.bis - y.bis);
    const pruefungen = (darf('noten') ? kommendePruefungen() : []).filter(p => tageBis(p.datum) <= 7 && Object.keys(R).includes(p.fach)).map(p => {
      const id = `pruefung:${p.fach}/${p.datum}`;
      return { id, fach: p.fach, titel: `Probeklausur ${p.fach}`, bis: tageBis(p.datum), href: `#/pruefung/${encodeURIComponent(p.fach)}`, minuten: 45,
        grund: `${p.titel || 'Prüfung'} ${wann(p.datum)}`, los: geh(`#/pruefung/${encodeURIComponent(p.fach)}`),
        fertig: () => !!merk(erledigtKey(id)), abhaken: () => merk(erledigtKey(id), '1') };
    });
    // ponytail: feste Reihenfolge statt Punktesystem; gewichten, wenn echte Nutzung zeigt, dass es falsch priorisiert
    const liste = [...fristen, ...pruefungen.filter(p => p.bis <= 2), ...teile, ...pruefungen.filter(p => p.bis > 2)];
    const dran = darf('karten') && KARTEN ? kartenStapel('', '').length : 0;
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
  const klick = x => e => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); x.los(); };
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
  function malen(liste) {
    const [h, ...rest] = liste, danach = rest.slice(0, 2), oben = liste.slice(0, 3), summe = oben.reduce((s, x) => s + (x.minuten || 0), 0);
    const neu = !!h && box.dataset.held !== h.id;  // der Rahmen zeichnet sich nur, wenn eine neue Aufgabe oben steht
    box.dataset.held = h?.id || '';
    box.replaceChildren(
      el('div', { class: 'block-kopf' }, el('h2', { id: 'b-kopf' }, 'Jetzt dran'),
        h ? el('p', { class: 'meta' }, `${oben.length === 1 ? 'Eine Sache' : oben.length + ' Sachen'} für heute${summe ? `, etwa ${summe} min` : ''}`) : null),
      h ? karte(h, neu) : el('div', { class: 'b-fertig' }, svg(HAKEN), el('h3', {}, 'Für heute ist alles erledigt.'),
        el('p', { class: 'meta' }, 'Morgen steht hier, was als Nächstes dran ist. Wenn du magst: ',
          el('a', { href: '#/thema' }, 'ein Thema verstehen'), ' oder ', el('a', { href: '#/arena' }, 'eine Fokus-Runde'), '.')),
      h ? el('div', { class: 'b-unter' },
        danach.length ? el('div', { class: 'b-danach' }, el('h3', { class: 'b-danach-kopf' }, 'Danach'), el('ol', {}, danach.map(zeile))) : null,
        el('button', { class: 'knopf leise b-erledigt', type: 'button', onclick: () => abhakenJetzt(h) }, h.id.startsWith('teil:') ? 'Kann ich schon' : 'Erledigt')) : null);
  }
  async function abhakenJetzt(x) {
    try { await x.abhaken(); } catch (e) { return status(e.message, true); }
    jetztZeigen();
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
    jetztZeigen();
  };
}
