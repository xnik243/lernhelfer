
/* Beta: Begriffe in der Wochenausgabe antippen. Ein Zettel zeigt Definition, worauf der Begriff aufbaut, wofür man ihn braucht und womit man ihn verwechselt.
   Die Fäden kommen fertig vom Server (server/netz.mjs). Die Textsuche hier unterstreicht nur und stiftet nie einen Zusammenhang. */

// Begriff → Muster, das auch gebeugte Formen trifft („variablen Kosten“, „des Umsatzes“). Lieber eine Form verpassen als ein anderes Wort treffen:
// kein „-er“ (Arbeit/Arbeiter, Nachfrage/Nachfrager), keine Umlaute, nie ein Stück eines längeren Wortes
// Was in einem Wort stehen kann. \p{L} meint dasselbe, kostet aber je Muster das Zehnfache, und eine Ausgabe braucht gut hundert davon
const BUCHSTABEN = 'A-Za-zªµºÀ-ÖØ-öø-\\u1FFF\\u2C00-\\u2FFF\\u3040-\\uD7FF\\uF900-\\uFFEF';
function netzMuster(punkte) {
  const BUCHSTABE = `[${BUCHSTABEN}0-9²³¹¼-¾_-]`, roh = s => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&').replace(/['’]/g, "['’]");
  const wort = (w, i, alle) => {
    if (i < alle.length - 1) return /^\p{L}{3,}e[rsnm]?$/u.test(w) ? roh(w.replace(/e[rsnm]?$/, '')) + '(?:e[rsnm]?)?' : roh(w);
    if (!/\p{Ll}$/u.test(w) || w.length < 4) return roh(w) + (/\p{L}$/u.test(w) ? 's?' : '');  // Abkürzung oder kurzes Wort: BIPs, Guts
    return roh(w.replace(/(?<=\p{L}{5})en?$|(?<=e)n$/u, '')) + '(?:e|en|n|s|es|ns|ens|se|sen|ses)?';
  };
  return punkte.flatMap(p => [p.begriff, ...p.auch || []].flatMap(name => {
    const [, vorne, kuerzel] = name.match(/^(.+?)\s+\(([^()]+)\)$/) || [, name];  // „Aktiengesellschaft (AG)“ steht im Text als eines von beiden
    return [vorne, /\p{Lu}.*\p{Lu}/u.test(kuerzel || '') && !/\s/.test(kuerzel) && kuerzel].filter(Boolean).flatMap(x => /^[^\s/]{3,}\/[^\s/]{3,}$/.test(x) ? x.split('/') : [x]);
  }).filter(x => x.length > 1).map(name => {
    const teile = name.trim().split(/\s+/), kern = teile.map(wort), erster = name[0];
    if (teile.length > 1 || erster === erster.toLowerCase()) kern[0] = kern[0].replace(/^\p{L}/u, c => `[${c.toLowerCase()}${c.toUpperCase()}]`);  // „Variable Kosten“ steht im Satz klein, „Markt“ nie
    let re;  // erst bei Bedarf: Die meisten Begriffe eines Fachs kommen in einer Ausgabe nicht vor
    return { id: p.id, lang: name.length, stueck: teile[0].slice(1, teile[0].length > 7 ? 6 : 4), get re() { return re ??= new RegExp(`(?<!${BUCHSTABE})${kern.join('\\s+')}(?!${BUCHSTABE})`, 'gu'); } };
  })).sort((a, b) => b.lang - a.lang);
}
// Stücke eines Abschnitts → [{ i, von, bis, id }], je Begriff nur die erste Stelle. Längere Namen gehen vor und halten alle ihre Stellen frei:
// In „variable Kosten“ wird nie nur „Kosten“ unterstrichen
function netzFinde(muster, stuecke) {
  const belegt = stuecke.map(() => []), erste = new Map(), alles = stuecke.join('\n');
  for (const x of muster) {
    if (!alles.includes(x.stueck)) continue;
    const { id, stueck, re } = x;
    stuecke.forEach((s, i) => {
      if (!s.includes(stueck)) return;
      for (const m of s.matchAll(re)) {
        const von = m.index, bis = von + m[0].length, alt = erste.get(id);
        if (belegt[i].some(b => von < b.bis && bis > b.von)) continue;
        belegt[i].push({ von, bis });
        if (!alt || i < alt.i || i === alt.i && von < alt.von) erste.set(id, { i, von, bis, id });
      }
    });
  }
  return [...erste.values()];
}

let netzMarkieren = () => {}, netzZeigen = () => {}, netzZiel = () => {};  // netzZiel: Die nächste geöffnete Ausgabe springt zu diesem Begriff
if (GETRENNT) (() => {
  const enc = encodeURIComponent, fertig = new WeakSet();
  const ZU = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.8 5.6c4.2 4.3 8.4 8.6 12.6 12.9M18.3 5.9C14.1 10 9.9 14.2 5.7 18.4"/></svg>';
  const ZURUECK = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12.2c-4.9.2-9.7.1-14.6-.1M10.5 6.5c-1.9 1.8-3.7 3.6-5.5 5.6 1.8 1.8 3.5 3.6 5.3 5.5"/></svg>';
  const zeichen = html => Object.assign(document.createElement('span'), { innerHTML: html }).firstElementChild;  // nur feste Zeichnungen
  const adresse = (...teile) => '#/' + ['netz', ...teile.filter(Boolean)].map(enc).join('/'), tageVon = p => p.tage.filter(t => R[p.fach]?.ausgaben.some(a => a.datum === t));
  let N = {}, ZULETZT = [];  // N: was die Netz-Seite zeigt { d, kann, fach, tag (leer: ganzes Semester), wahl, ids, bild, … } · ZULETZT: Fach und Datum der letzten Ausgabe dort
  let NETZ = {}, Z = null, ZIEL = null, gemeldet = false;  // Z: offener Zettel { id, wort, weg, pruefen, unten } · ZIEL: Begriff, der nach „Steht auch in“ gesucht wird

  function holen(neu) {
    const stand = Object.values(R).flatMap(r => r.ausgaben.map(a => a.sha)).join();
    if (!neu && NETZ.stand === stand) return NETZ.p;
    const n = NETZ = { stand, zeit: Date.now(), muster: {}, alt: NETZ.d };
    n.p = api('netz').then(d => {
      n.d = d;
      // auch unter den anderen Namen: Der Server legt Doppelte erst mit der Zeit zusammen, unterstrichen ist dann noch die alte Kennung
      d.je = new Map(d.punkte.flatMap(p => [...p.auch.map(a => [`${p.fach}|${a.toLowerCase()}`, p]), [p.id, p]]));
      return d;
    });
    n.p.catch(() => { if (NETZ === n) NETZ = { d: n.alt, zeit: n.zeit, muster: {} }; });  // beim nächsten Öffnen neu versuchen, bis dahin gilt, was schon da war
    return n.p;
  }

  netzZiel = (fach, tag, begriff) => { const id = `${fach}|${begriff.trim().toLowerCase()}`; ZIEL = { ausgabe: `${fach}/${tag}`, id: (NETZ.d || NETZ.alt)?.je.get(id)?.id || id }; };

  /* ---------- Unterstreichen ---------- */
  const NICHT = '.bl-training, .bl-probe, .ultra-werbung, #teil-fragen';  // beim Abfragen verrät ein Zettel die Antwort
  const TABU = 'a, button, code, pre, .formel, math, svg, figure, h1, h2, h3, h4, h5, h6, summary, label, .teil-quelle, .nz-wort, .bl-probe';
  netzMarkieren = async ort => {
    const [fach, tag] = ($('ausgabe').querySelector('[data-lern]')?.dataset.lern || '').split('/');
    if (!tag || !darf('netz')) return;
    const d = await holen().catch(() => null);  // ohne Netz bleibt der Text einfach Text
    if (!d || !ort.isConnected) return;
    const muster = NETZ.muster[fach] ??= netzMuster(d.punkte.filter(p => p.fach === fach)), teile = new Map();
    for (const t of ort.querySelectorAll('.text')) {
      if (fertig.has(t) || t.closest(NICHT)) continue;
      fertig.add(t);
      const w = document.createTreeWalker(t, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest(TABU) || !n.data.trim() ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      for (let n; (n = w.nextNode());) {
        const teil = n.parentElement.closest('.lernteil, .aufgabe, .liste, .text');
        teile.set(teil, [...teile.get(teil) || [], n]);
      }
    }
    for (const knoten of teile.values()) {
      const stellen = netzFinde(muster, knoten.map(n => n.data)).sort((a, b) => b.von - a.von);  // von hinten, sonst verschieben sich die Stellen
      for (const { i, von, bis, id } of stellen) {
        const mitte = knoten[i].splitText(von);
        mitte.splitText(bis - von);
        const wort = el('span', { class: 'nz-wort', role: 'button', tabindex: 0, 'aria-haspopup': 'dialog', 'data-nz': id });
        mitte.replaceWith(wort); wort.append(mitte);
      }
    }
    if (ort.id === 'ausgabe' && ZIEL?.ausgabe === `${fach}/${tag}`) {
      const id = ZIEL.id; ZIEL = null;
      const wort = [...$('ausgabe').querySelectorAll('.nz-wort')].find(w => w.dataset.nz === id && !w.closest('[hidden]:not(.bl-rest)'));
      if (wort) setTimeout(() => {
        for (let x = wort.closest('details'); x; x = x.parentElement.closest('details')) x.open = true;
        for (let r; (r = wort.closest('.bl-rest[hidden]'));) r.previousElementSibling.firstElementChild.click();  // was davor noch zu ist, geht auf
        wort.scrollIntoView({ block: 'center' });
        wort.classList.add('nz-da');
        wort.focus({ preventScroll: true });
      }, 80);
    }
  };

  /* ---------- Zettel ---------- */
  const offen = () => Z && $('fx-box') === Z.box;
  function setzen() {
    const r = Z.wort.getClientRects()[0] || Z.wort.getBoundingClientRect(), b = Z.box, h = b.offsetHeight, unten = innerHeight - r.bottom - 16, oben = r.top - 72;  // oben klebt die Sprungleiste
    if (Z.wort.matches('circle, .nh-anker') && getComputedStyle(b).position !== 'fixed') {  // auf der Karte daneben statt darüber: Die Nachbarn bleiben zu sehen
      const x = r.right + 14 + b.offsetWidth < innerWidth - 16 ? r.right + 14 : r.left - 14 - b.offsetWidth;
      b.style.setProperty('--nz-hoch', innerHeight - 32 + 'px');
      b.style.setProperty('--nz-x', Math.max(8, x) + scrollX + 'px');
      return b.style.setProperty('--nz-y', scrollY + Math.max(16, Math.min(r.top - 70, innerHeight - b.offsetHeight - 16)) + 'px');
    }
    Z.unten ??= h <= unten || unten >= oben;
    b.style.setProperty('--nz-hoch', Math.max(240, Z.unten ? unten : oben) + 'px');
    b.style.setProperty('--nz-x', Math.max(8, Math.min(r.left, innerWidth - b.offsetWidth - 16)) + scrollX + 'px');
    b.style.setProperty('--nz-y', scrollY + (Z.unten ? r.bottom + 8 : r.top - 8 - b.offsetHeight) + 'px');
    if (Z.weg.length || getComputedStyle(b).position !== 'fixed') return;
    const drunter = Z.wort.getBoundingClientRect().bottom - (innerHeight - parseFloat(getComputedStyle(b).bottom) - b.offsetHeight) + 12;  // am Handy liegt der Zettel unten: Das angetippte Wort bleibt darüber sichtbar
    if (drunter > 0) scrollBy({ top: drunter, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function auf(wort) {
    Z = { wort, weg: [], box: el('div', { id: 'fx-box', class: 'fx-box nz', role: 'dialog', 'aria-labelledby': 'nz-titel', tabindex: -1 }) };
    document.body.append(Z.box);
    zeige(wort.dataset.nz);
    if (!gemeldet) { gemeldet = true; api('nutzung', { was: 'seite:zettel' }).catch(() => {}); }  // für die Übersicht in der Admin-Ecke
  }
  function zeige(id, pruefen = false) {
    const d = NETZ.d || NETZ.alt, p = d?.je.get(id);
    if (!p) { Z.box.remove(); return; }  // die Ausgabe wurde inzwischen neu geschrieben, den Begriff gibt es nicht mehr
    const gleich = Z.id === p.id, stand = Z.box.scrollTop, davor = d.je.get(Z.weg.at(-1)), { teile, wartet } = inhalt(d, p, pruefen);
    Object.assign(Z, { id: p.id, pruefen });
    if (document.body.dataset.ansicht === 'netz') N.bild?.waehle(p.id);  // auf der großen Karte leuchtet mit, wovon der Zettel handelt
    Z.box.replaceChildren(
      el('div', { class: 'nz-kopf' },
        davor && el('button', { type: 'button', class: 'fx-zu nz-zurueck', 'aria-label': `Zurück zu ${davor.begriff}`, title: `Zurück zu ${davor.begriff}`, 'data-nz-zurueck': '' }, zeichen(ZURUECK)),
        el('h2', { id: 'nz-titel' }, p.begriff),
        el('button', { type: 'button', class: 'fx-zu', 'aria-label': 'Schließen', onclick: zu }, zeichen(ZU))),
      ...teile);
    setzen();
    Z.box.scrollTop = gleich ? stand : 0;
    Z.box.focus({ preventScroll: true });
    if (wartet) {  // steht der Zettel noch da, zeigt er die Fäden, sobald es sie gibt
      const z = Z;
      setTimeout(async () => {
        if (Z !== z || z.id !== p.id || !offen()) return;
        await holen(true).catch(() => {});
        if (Z === z && z.id === p.id && offen()) zeige(p.id);
      }, Math.max(0, (NETZ.zeit || 0) + 15e3 - Date.now()));
    }
  }
  // Was auf dem Zettel steht, im Text und neben dem Netz gleich: Definition, Verbindungen mit Grund, Fundstellen
  function inhalt(d, p, pruefen) {
    const imNetz = document.body.dataset.ansicht === 'netz';
    const reihe = (art, f, andere) => {
      const q = d.je.get(andere);
      return q && el('li', {}, el('button', { type: 'button', class: 'nz-ziel', 'data-nz-zu': q.id }, q.begriff), q.fach !== p.fach && el('span', { class: 'meta' }, ` ${q.fach}`),
        el('p', {}, f.weil),
        pruefen && el('button', { type: 'button', class: 'knopf nz-weg', 'aria-label': `${q.begriff} passt nicht`, onclick: e => weg(e.currentTarget, art, f) }, 'Passt nicht'));
    };
    const teil = (titel, reihen) => {
      const l = reihen.filter(Boolean), rest = l.length > 4 ? l.slice(3) : [];
      return l.length > 0 && el('section', {}, el('h3', {}, titel), el('ul', {}, l.slice(0, l.length - rest.length)),
        rest.length > 0 && el('details', { open: pruefen }, el('summary', {}, `${rest.length} weitere`), el('ul', {}, rest)));
    };
    const teile = [
      teil('Baut auf', d.auf.filter(f => f.von === p.id).map(f => reihe('auf', f, f.zu))),
      teil('Brauchst du für', d.auf.filter(f => f.zu === p.id).map(f => reihe('auf', f, f.von))),
      teil('Nicht verwechseln mit', d.paare.filter(f => f.von === p.id || f.zu === p.id).map(f => reihe('paare', f, f.von === p.id ? f.zu : f.von)))].filter(Boolean);
    const hier = imNetz ? null : $('ausgabe').querySelector('[data-lern]')?.dataset.lern, alle = tageVon(p), tage = alle.filter(t => `${p.fach}/${t}` !== hier), wartet = d.laeuft && !teile.length;
    const ziel = teile.length > 0 && alle.length > 0 && !(imNetz && N.tag) && [p.fach, hier?.startsWith(p.fach + '/') && p.tage.includes(hier.split('/')[1]) ? hier.split('/')[1] : alle.at(-1), p.id];
    return { wartet, teile: [
      bruechen(el('p', { class: 'nz-def' }, p.definition)),
      ...teile,
      wartet && !(imNetz && N.tag) && el('p', { class: 'meta', role: 'status' }, 'Zusammenhänge werden gerade gesucht. Beim ersten Mal dauert das ein paar Minuten.'),
      (tage.length > 0 || teile.length > 0) && el('div', { class: 'nz-fuss' },
        tage.length > 0 && el('p', { class: 'meta' }, tage.length < p.tage.length ? 'Steht auch in: ' : 'Steht in: ', tage.slice(-4).flatMap((t, i) => [i ? ', ' : '',
          el('a', { href: `#/${enc(p.fach)}/${t}`, onclick: () => { ZIEL = { ausgabe: `${p.fach}/${t}`, id: p.id }; } }, `${i || p.fach === (imNetz ? N.fachJetzt : hier?.split('/')[0]) ? '' : p.fach + ' '}${kurz(t)}`)])),
        ziel && el('a', { class: 'nz-netz', href: adresse(...ziel) }, imNetz ? 'Näher ansehen' : 'Im Begriffsnetz ansehen'),
        teile.length > 0 && el('button', { type: 'button', class: 'nz-pruefen', 'data-nz-pruefen': '' }, pruefen ? 'Fertig' : 'Stimmt etwas nicht?')),
    ].filter(Boolean) };
  }
  async function weg(knopf, art, f) {
    const z = Z, d = NETZ.d;
    knopf.disabled = true;
    try { await api('netz/weg', { art, von: f.von, zu: f.zu }); }
    catch (e) { if (e.status !== 404) { knopf.disabled = false; return status(e.message, true); } }  // 404: schon auf einem anderen Gerät entfernt
    if (d) { d[art] = d[art].filter(x => x !== f); d.g = null; }
    status('Verbindung entfernt. Sie kommt nicht wieder.');
    if (Z === z && offen()) zeige(z.id, true);
    if (document.body.dataset.ansicht === 'netz') malen();
  }
  function zu() { const wort = Z?.wort; Z?.box.remove(); Z = null; if (wort?.isConnected) wort.focus({ preventScroll: true }); }

  // Nach den Klick- und Escape-Regeln der App (app.html, „fx-box“): Die schließen, was offen ist, erst dann geht hier etwas auf
  document.addEventListener('click', e => {
    const wort = e.target.closest?.('.nz-wort'), punkt = N.bild?.finde(e);
    if (wort) return void (getSelection().isCollapsed && auf(wort));  // wer markiert, will nicht den Zettel
    if (punkt) return N.tag ? waehlen(punkt) : auf(N.bild.kreis(punkt));
    if (!offen()) { Z = null; if (!N.tag) N.bild?.waehle(null); return; }
    const ziel = e.target.closest?.('[data-nz-zu]')?.dataset.nzZu;
    if (ziel) { Z.weg.push(Z.id); zeige(ziel); }
    else if (e.target.closest?.('[data-nz-zurueck]')) zeige(Z.weg.pop());
    else if (e.target.closest?.('[data-nz-pruefen]')) zeige(Z.id, !Z.pruefen);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && Z) { zu(); if (!N.tag) N.bild?.waehle(null); }
    else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.nz-wort')) { e.preventDefault(); getSelection().removeAllRanges(); e.target.click(); }
  });
  addEventListener('hashchange', () => $('fx-box')?.remove());
  addEventListener('resize', () => {
    if (offen()) setzen();
    clearTimeout(N.uhr2);
    N.uhr2 = setTimeout(() => { if (document.body.dataset.ansicht === 'netz' && N.d && $('netz').clientWidth !== N.breite) malen(); }, 150);
  });

  /* ---------- Seite „Begriffsnetz“: #/netz (ganzes Semester), #/netz/Fach, #/netz/Fach/Datum/Begriff (eine Ausgabe) ----------
     Darstellungen derselben Fäden, gemerkt je Gerät: „Karte“ (Standard) und „Lernweg“, für das ganze Semester zuerst „Gehirn“ (spaeter/hirn.js). Gerechnet und gezeichnet wird in netzbild.js. */
  const tagName = t => datum(t, { day: 'numeric', month: 'long' }), zahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
  const messen = document.createElement('canvas').getContext('2d'), breit = (t, schrift) => { messen.font = `${schrift} ${getComputedStyle(document.body).fontFamily}`; return messen.measureText(t).width; };
  const lage = (name, tun) => { const m = N.d.lage ??= new Map(); if (!m.has(name)) m.set(name, tun()); return m.get(name); };  // „Passt nicht“ nimmt nur den Faden weg, die Punkte bleiben liegen

  async function lernstand() {  // zuletzt gewusst, beim Üben oder im Lexikon der Ausgabe
    const k = darf('karten') && (await KARTEN_D.laden().catch(() => null))?.karten || {};
    return p => [p.begriff, ...p.auch].some(b => zuletztGewusst(p.fach, b, k));
  }

  let GANZ = false;  // am Handy geht zuerst die neueste Ausgabe auf: Tausend Punkte auf einmal sagen dort niemandem, wo anfangen
  netzZeigen = async () => {
    const s = $('netz'), adr = location.hash, [, , fach = '', tag = '', wahl = ''] = adr.split('/').map(decodeURIComponent);
    const nur = (...x) => { N = {}; s.className = 'ne'; s.replaceChildren(el('header', { class: 'ausgabe-kopf' }, el('h1', {}, 'Begriffsnetz')), ...x.filter(Boolean)); };
    clearTimeout(N.uhr);
    if (fachLaden) return nur(el('p', { class: 'meta', role: 'status' }, 'Deine Ausgaben werden geladen …'));
    if (!NETZ.d) nur(el('p', { class: 'meta', role: 'status' }, 'Dein Begriffsnetz wird geladen …'));
    let d, kann;
    try { [d, kann] = await Promise.all([holen(NETZ.d?.laeuft && Date.now() - NETZ.zeit >= 15e3).catch(e => { if (NETZ.d) return NETZ.d; throw e; }), lernstand(), document.fonts.ready]); }
    catch (e) { return location.hash === adr && nur(...ladeFehler(e, netzZeigen)); }
    if (!tag && merk('netz-art') !== 'lernweg' && !merk('netz-flach')) await nachladen('hirn').catch(() => {});  // ohne Netz bleibt die Karte
    if (location.hash !== adr) return;  // inzwischen weitergeklickt
    if (!d.punkte.length) return nur(el('p', {}, 'Noch keine Begriffe. Sie kommen mit deiner ersten Wochenausgabe.'), ersteAusgabeKnopf());
    if (!fach && !GANZ && $('netz').clientWidth < 620 && d.punkte.length > 60) {
      const alle = d.punkte.flatMap(p => tageVon(p).map(t => [p.fach, t])).sort((a, b) => b[1].localeCompare(a[1]));
      const [f, t] = alle.find(([f, t]) => alle.filter(x => x[0] === f && x[1] === t).length > 7) || alle[0] || [];  // vier Begriffe sind noch kein Netz
      if (t) return location.replace(adresse(f, t));
    }
    const wie = [adr, d.auf.length, d.paare.length, d.punkte.length, d.offen, d.laeuft].join();
    if (N.wie !== wie || !N.bild) {  // beim Nachfragen hat sich oft nichts getan: dann bleibt alles stehen
      const da = d.punkte.some(p => p.fach === fach);
      N = { d, kann, wie, fach: da ? fach : '', tag: da && /^\d{4}-\d\d-\d\d$/.test(tag) ? tag : '', wahl: d.je.get(wahl)?.id };
      malen();
    }
    if (d.laeuft) N.uhr = setTimeout(() => { if (location.hash === adr) netzZeigen(); }, 15e3);
  };

  function malen() {
    const s = $('netz'), { d, kann, tag } = N, g = d.g ??= netzGraph(d.auf), lernweg = merk('netz-art') === 'lernweg', flach = !!merk('netz-flach') || typeof hirnLeinwand !== 'function' || !hirnLeinwand(), faecher = [...new Set(d.punkte.map(p => p.fach))].sort((a, b) => a.localeCompare(b, 'de'));
    const vorn = document.activeElement, fokus = s.contains(vorn) && (vorn.dataset.ne ? `[data-ne="${CSS.escape(vorn.dataset.ne)}"]` : vorn.dataset.nz && `circle[data-nz="${CSS.escape(vorn.dataset.nz)}"]`);
    const ausgaben = faecher.flatMap(f => [...new Set(d.punkte.filter(p => p.fach === f).flatMap(tageVon))].sort().reverse().map(t => [f, t]));
    const fach = N.fach || (lernweg ? (faecher.includes(ZULETZT[0]) ? ZULETZT[0] : faecher.reduce((a, f) => d.punkte.filter(p => p.fach === f).length > d.punkte.filter(p => p.fach === a).length ? f : a)) : '');
    const punkte = d.punkte.filter(p => (!fach || p.fach === fach) && (!tag || p.tage.includes(tag))), hier = punkte.map(p => p.id);
    if (tag) ZULETZT = [fach, tag];
    s.className = `ne ne-${lernweg ? 'lernweg' : 'karte'} ne-${tag ? 'ausgabe' : 'semester'}`;
    N.breite = s.clientWidth;
    const schmal = N.schmal = N.breite < 620;
    s.dataset.breite = schmal ? 'schmal' : N.breite < 900 ? 'mittel' : 'weit';

    const reiter = (name, ...l) => el('div', { class: 'ne-reiter', role: 'group', 'aria-label': name }, l.map(([id, text, an, tun]) => el('button', { type: 'button', 'data-ne': id, 'aria-pressed': String(an), onclick: () => an || tun() }, text)));
    const zeigen = async (art, flach) => { merk('netz-art', art); if (flach !== undefined) merk('netz-flach', flach); $('fx-box')?.remove(); if (flach === null) { await nachladen('hirn').catch(e => status(e.message, true)); if (!N.d) return; } malen(); }, lang = t => el('span', { class: 'ne-lang' }, t);
    const neueste = () => ausgaben.find(([f, t]) => f === ZULETZT[0] && t === ZULETZT[1] && (!N.fach || f === N.fach)) || ausgaben.filter(([f]) => !N.fach || f === N.fach).sort((a, b) => a[1] < b[1] ? 1 : -1)[0];
    const flaeche = el('div', { class: 'ne-flaeche' }), zettel = tag && punkte.length > 0 && el('aside', { class: 'nz-innen ne-zettel', 'aria-labelledby': 'ne-titel' }), legende = el('p', { class: 'ne-legende meta' });
    const reihen = tag && punkte.length > 1 && el('details', { class: 'ne-liste', open: schmal && !d.auf.length }, el('summary', {}, `Alle ${punkte.length} Begriffe der Ausgabe als Liste`), el('ul', {}, [...punkte].sort((a, b) => a.begriff.localeCompare(b.begriff, 'de')).map(p => el('li', {},
      el('button', { type: 'button', class: 'nz-ziel', 'data-nz-zu': p.id }, p.begriff), kann(p) && el('span', { class: 'meta' }, ' gewusst')))));
    // Einen Begriff nach Namen holen. Gleich benannte aus zwei Fächern tragen das Fach dahinter
    const einmal = new Set(), doppelt = new Set(d.punkte.map(p => p.begriff).filter(b => einmal.has(b) || !einmal.add(b))), namen = new Map(d.punkte.filter(p => tageVon(p).length).map(p => [doppelt.has(p.begriff) ? `${p.begriff} (${p.fach})` : p.begriff, p]));
    const hin = p => { s.querySelector('[data-ne=finden]').value = ''; s.querySelector('.ne-funde').replaceChildren(); $('fx-box')?.remove(); if (tag && N.ids.has(p.id)) waehlen(p.id, true); else if (N.bild?.svg.matches('.nh') && N.bild.hat(p.id)) setTimeout(() => auf(N.bild.kreis(p.id))); /* erst nach dem Klick, der sonst gleich wieder schließt */ else location.hash = adresse(p.fach, tageVon(p).at(-1), p.id); };
    const suchen = q => {  // Genau ein Begriff heißt so: hin. Sonst steht die Auswahl darunter
      if (!q || namen.get(q)) return q && hin(namen.get(q));
      const l = [...namen].map(([name, p]) => suchEintrag(p.begriff, '', { p, name })), worte = suchWorte(q), eng = !suchGenau(l, worte).length && suchFach(worte, faecher);
      const nach = (l, w) => {
        const genau = suchGenau(l, w), offen = genau.filter(x => x.p.fach === fach), t = offen.length === 1 ? offen : genau.length ? genau : suchFinden(l, w).treffer;
        return { t, sicher: t.length === 1 && w.every(x => t[0].titelNorm.match(/[\p{L}\p{N}]+/gu)?.some(y => y.startsWith(x))) };
      };
      let { t, sicher } = eng ? nach(l.filter(x => eng.nur.includes(x.p.fach)), eng.rest) : { t: [] };
      if (!t.length) ({ t, sicher } = nach(l, worte));
      if (sicher) return hin(t[0].p);  // passt nur ein Teil oder ist es vertippt, fragt er lieber: „Subjektivität“ ist nicht „Objektivität“
      const nah = !t.length && suchNah(worte, l);
      if (nah) ({ t } = nach(l, nah.worte));
      s.querySelector('.ne-funde').replaceChildren(...t.length ? ['Meinst du:', ...t.slice(0, 5).map(x => el('button', { class: 'nz-ziel', type: 'button', onclick: () => hin(x.p) }, x.name))] : [`Kein Begriff heißt „${kuerzen(q, 40)}“.`]);
    };
    const kommen = Object.keys(R).filter(f => !R[f].ausgaben.length && !GRUND[f] && !ohneVorlesung(f) && hatMaterial(f));  // Begriffe stehen in den Ausgaben
    const finden = d.punkte.length > 8 && el('div', { class: 'ne-finden' }, el('input', { type: 'search', list: 'ne-alle', placeholder: 'Begriff finden', 'aria-label': 'Begriff finden', autocomplete: 'off', enterkeyhint: 'go', spellcheck: false, 'data-ne': 'finden',
      value: s.querySelector('[data-ne=finden]')?.value || null,  // die Seite zeichnet sich neu, solange Zusammenhänge dazukommen
      oninput: e => { if (!/^(insertText|insertCompositionText|delete)/.test(e.inputType)) { const p = namen.get(e.target.value); if (p) hin(p); } },  // aus der Liste gewählt, nicht getippt
      onkeydown: e => { if (e.key !== 'Enter') return; e.preventDefault(); suchen(e.target.value.trim()); } }),
      el('datalist', { id: 'ne-alle' }, [...namen].sort((a, b) => (b[1].fach === fach) - (a[1].fach === fach) || a[0].localeCompare(b[0], 'de')).map(([n]) => el('option', { value: n }))));
    // Womit man anfängt: Alles davor ist schon gewusst (oder es gibt nichts davor), und darauf baut das meiste auf
    const erster = !tag && punkte.filter(p => !kann(p) && g.fuer(p.id).length > 2 && tageVon(p).length && g.auf(p.id).every(id => kann(d.je.get(id)))).sort((a, b) => g.fuer(b.id).length - g.fuer(a.id).length || (a.id < b.id ? -1 : 1))[0];
    s.replaceChildren(...[
      el('header', { class: 'seitenkopf' },
        el('div', {}, el('h1', {}, 'Begriffsnetz'), tag
          ? el('select', { class: 'ne-welche', 'aria-label': 'Ausgabe wählen', 'data-ne': 'welche', onchange: e => { location.hash = adresse(...e.target.value.split('/').map(decodeURIComponent)); } },
            [...ausgaben.some(([f, t]) => f === fach && t === tag) ? [] : [[fach, tag]], ...ausgaben].map(([f, t]) => el('option', { value: [f, t].map(enc).join('/'), selected: f === fach && t === tag }, `${f} · ${tagName(t)}`)))
          : el('p', { class: 'meta' }, `${fach ? fach + ' · ' : ''}${zahl(punkte.length, 'Begriff', 'Begriffe')}${fach || faecher.length < 2 ? '' : ` aus ${faecher.length} Fächern`}, ${punkte.filter(kann).length} davon gewusst`),
          erster && el('p', { class: 'meta' }, 'Fang mit ', el('a', { href: adresse(erster.fach, tageVon(erster).at(-1), erster.id) }, erster.begriff), ` an, darauf bauen ${g.fuer(erster.id).length} andere auf.`)),
        el('div', { class: 'ne-schalter' },
          reiter('Darstellung', ...tag || typeof hirnLeinwand === 'function' && !hirnLeinwand() ? [] : [['gehirn', 'Gehirn', !lernweg && !flach, () => zeigen(null, null)]], ['karte', 'Karte', !lernweg && (!!tag || flach), () => zeigen(null, tag ? undefined : 1)], ['lernweg', 'Lernweg', lernweg, () => zeigen('lernweg')]),
          reiter('Umfang', ['ausgabe', [lang('Eine '), 'Ausgabe'], !!tag, () => { const a = neueste(); if (a) location.hash = adresse(...a); }], ['semester', [lang('Ganzes '), 'Semester'], !tag, () => { GANZ = true; location.hash = adresse(); }]), finden)),
      finden && el('p', { class: 'ne-funde', role: 'status' }),
      !tag && faecher.length > 1 && el('nav', { class: 'ne-faecher', 'aria-label': 'Fach' }, [...lernweg ? [] : [''], ...faecher].map(f => el('a', { href: adresse(f), onclick: f ? null : () => { GANZ = true; }, 'data-ne': 'fach ' + f, 'aria-current': f === fach ? 'page' : null }, f && el('i', { 'data-fach': f }), f || 'Alle Fächer'))),
      !tag && !fach && kommen.length > 0 && el('p', { class: 'meta' }, `${kommen.join(', ').replace(/, ([^,]*)$/, ' und $1')} ${kommen.length > 1 ? 'kommen' : 'kommt'} dazu, sobald die erste Wochenausgabe da ist.`),
      (d.laeuft || d.offen > 0) && el('p', { class: 'meta ne-lauf', role: 'status' }, !d.laeuft ? 'Für neue Begriffe fehlen noch Zusammenhänge. Sie kommen später von selbst dazu.' : d.auf.length ? 'Weitere Zusammenhänge werden gerade gesucht.' : 'Zusammenhänge werden gerade gesucht. Beim ersten Mal dauert das ein paar Minuten, du kannst inzwischen weiterlernen.'),
      el('div', { class: 'ne-buehne' }, flaeche, zettel), legende, reihen].filter(Boolean));
    if (!punkte.length) return flaeche.append(el('p', {}, 'In dieser Ausgabe stehen keine Begriffe.'), el('div', { class: 'knopfreihe' }, el('a', { class: 'knopf', href: adresse(fach) }, 'Ganzes Semester ansehen'), el('a', { class: 'knopf', href: `#/${enc(fach)}/${tag}` }, 'Zur Ausgabe')));

    N.ids = tag ? lage(`ids|${fach}|${tag}`, () => netzAuswahl(hier, g)) : new Set(hier);
    if (tag && !N.ids.has(N.wahl)) {  // Start: der Begriff mit dem längsten Weg davor
      const vor = id => [...g.oben(id)].filter(x => N.ids.has(x)).length;
      N.wahl = [...hier].sort((a, b) => vor(b) - vor(a) || g.fuer(b).length - g.fuer(a).length || (a < b ? -1 : 1))[0];
    }
    Object.assign(N, { fachJetzt: fach, hier: new Set(hier), bild: null });
    if (tag && lernweg && schmal) flaeche.append(treppe());
    else {
      const bild = N.bild = tag ? (lernweg ? wegAusgabe : karteAusgabe)(flaeche.clientWidth) : lernweg ? wegSemester(flaeche.clientWidth) : !flach && gehirn(flaeche, faecher) || karteSemester(flaeche.clientWidth, faecher);
      if (bild) {
        flaeche.append(bild.svg);
        if (tag) { bild.waehle(N.wahl); flaeche.scrollLeft = +bild.kreis(N.wahl)?.getAttribute('cx') - flaeche.clientWidth * .7 || 0; }
        else for (const [was, id] of [['pointermove', e => e.pointerType === 'mouse' ? bild.finde(e, 14) : null], ['pointerleave', () => null], ['focusin', e => e.target.dataset.nz]]) bild.svg.addEventListener(was, e => bild.zeige(id(e)));
        if (!tag && offen()) { Z.wort = bild.kreis(Z.wort.dataset.nz) || Z.wort; bild.waehle(Z.id); }
      } else if (!d.laeuft && !d.offen) flaeche.append(el('p', { class: 'meta' }, tag ? 'Zwischen den Begriffen dieser Ausgabe gibt es keine Verbindungen.' : `In ${fach} gibt es keine Verbindungen.`));
    }
    const da = d.auf.some(f => N.bild?.hat(f.von) && N.bild.hat(f.zu)), fremd = tag && !(lernweg && schmal) ? [...new Set([...N.ids].filter(id => N.bild?.hat(id)).map(id => d.je.get(id).fach))].filter(f => f !== fach) : [];
    const hirn = N.bild?.svg.matches('.nh');
    legende.append(...[...hirn ? [['', 'Hell und weiß: gewusst'], ['', schmal ? 'Wischen dreht, zwei Finger vergrößern' : 'Ziehen dreht, das Mausrad vergrößert']] : [['voll', 'gewusst'], ['leer', 'noch offen']], ...!N.bild ? [] : tag ? [da && ['strich', 'das brauchst du davor'], !lernweg && d.paare.some(f => N.bild.hat(f.von) && N.bild.hat(f.zu)) && ['paar', 'nicht verwechseln'], !lernweg && da && ['', 'Je größer, desto mehr baut darauf auf'], ...fremd.map(f => ['voll', f, f])]
      : [!hirn && !lernweg && !fach && !schmal && d.auf.some(f => d.je.get(f.von).fach !== d.je.get(f.zu).fach) && ['quer', 'Verbindung in ein anderes Fach'], da && ['', 'Je größer, desto mehr baut darauf auf']]].filter(Boolean)
      .map(([k, t, f]) => el('span', {}, k && el('i', { class: k, 'data-fach': f }), t)));
    zettelFuellen();
    const reiterHier = s.querySelector('.ne-faecher [aria-current]');
    if (reiterHier) reiterHier.parentNode.scrollLeft = reiterHier.offsetLeft - 40;
    const wieder = fokus && s.querySelector(fokus);
    if (wieder) { wieder.focus({ preventScroll: true }); wieder.setSelectionRange?.(1e4, 1e4); }  // im Suchfeld tippt man hinten weiter
  }

  function zettelFuellen(mitFokus) {
    const box = $('netz').querySelector('.ne-zettel'), p = N.d.je.get(N.wahl);
    if (!box || !p) return;
    const { teile: [def, ...rest] } = inhalt(N.d, p, N.pruefen);
    if (!box.firstChild) box.append(el('div', { 'aria-live': 'polite' }));  // bleibt stehen, sonst liest kein Screenreader den neuen Begriff vor
    box.firstChild.replaceChildren(...[el('h2', { id: 'ne-titel', tabindex: -1 }, p.begriff), p.fach !== N.fachJetzt && el('p', { class: 'meta' }, p.fach), def].filter(Boolean));
    while (box.children.length > 1) box.lastChild.remove();
    box.append(...rest);
    if (mitFokus) box.querySelector('h2').focus();
  }
  function waehlen(id, folgen) {  // folgen: Verweis im Zettel; „Zurück“ führt dann wieder her
    const p = N.d.je.get(id);
    if (!p) return;
    if (!N.ids.has(p.id)) return void (location.hash = adresse(p.fach, tageVon(p).at(-1), p.id));  // steht hier nicht mit drauf: zu seiner Ausgabe
    Object.assign(N, { wahl: p.id, pruefen: false });
    history[folgen ? 'pushState' : 'replaceState'](null, '', adresse(N.fach, N.tag, p.id));
    ort = location.hash; N.wie = N.wie.replace(/^[^,]*/, ort);
    if (N.schmal) malen(); else N.bild?.waehle(p.id);
    zettelFuellen(folgen);
  }
  $('netz').addEventListener('click', e => {
    if (!N.tag) return;
    const ziel = e.target.closest('[data-nz-zu]')?.dataset.nzZu;
    if (ziel) waehlen(ziel, true);
    else if (e.target.closest('[data-nz-pruefen]')) { N.pruefen = !N.pruefen; zettelFuellen(); $('netz').querySelector('[data-nz-pruefen]')?.focus({ preventScroll: true }); }
  });

  const zwischen = (l, ids) => l.filter(f => ids.has(f.von) && ids.has(f.zu));
  const punktVon = (id, mehr) => { const p = N.d.je.get(id); return { id, name: p.begriff, fach: p.fach, kann: N.kann(p), ...mehr }; };

  function karteAusgabe(W) {
    const { d, schmal, wahl } = N, g = d.g, zh = 16, b = (t, fett) => breit(t, `${fett ? 650 : 500} 13.5px`);
    let ids = N.ids;
    if (schmal) {  // am Handy nur die Umgebung des gewählten Begriffs
      ids = new Set([wahl, ...g.auf(wahl), ...g.fuer(wahl).slice(0, 7)]);
      for (const id of [...ids]) for (const z of g.auf(id)) if (ids.size < 13) ids.add(z);
    }
    const E = zwischen(d.auf, ids), paare = zwischen(d.paare, ids), r = id => 5 + Math.min(9, g.fuer(id).length * .75), T = new Map([...ids].map(id => [id, netzZeilen(d.je.get(id).begriff, 128, b)]));
    const kasten = id => { const h = r(id) * 2 + T.get(id).length * zh + 14; return { b: Math.max(...T.get(id).map(z => b(z)), r(id) * 2) + 14, h, cy: h / 2 - r(id) - 5 }; }, H = schmal ? Math.min(330, 90 + ids.size * 34) : Math.min(900, Math.max(380, ids.size * 15300 / W));
    const p = lage(`karte|${schmal ? wahl : `${N.fach}|${N.tag}`}|${W}`, () => netzKraft(ids, [...E, ...paare.map(f => ({ ...f, lang: 90 }))], g, { W, H, kasten, lang: schmal ? 58 : 84, stoss: schmal ? 60 : 150, zug: schmal ? .05 : .035, schief: Math.sqrt(W / H), runden: 900 }));
    const k = [...p].map(([id, q]) => { const c = kasten(id); return [q.x - c.b / 2, q.x + c.b / 2, q.y + (q.oben ? -c.cy : c.cy) - c.h / 2, q.y + (q.oben ? -c.cy : c.cy) + c.h / 2]; }), rand = (i, f) => Math[f](...k.map(q => q[i]));
    const mx = W / 2 - (rand(0, 'min') + rand(1, 'max')) / 2, my = 4 - rand(2, 'min'), O = new Map([...p].map(([id, q]) => [id, { x: q.x + mx, y: q.y + my, oben: q.oben }]));
    return netzZeichnen({ W, H: rand(3, 'max') + my + 4, g, breit: b, folge: 'direkt',
      punkte: [...ids].map(id => { const q = O.get(id), z = T.get(id); return punktVon(id, { x: q.x, y: q.y, r: r(id), fremd: !N.hier.has(id), fach: d.je.get(id).fach === N.fachJetzt ? null : d.je.get(id).fach, text: { zeilen: z, x: q.x, y: q.oben ? q.y - r(id) - 6 - z.length * zh : q.y + r(id) + 3, zh, mitte: true } }); }),
      faeden: [...paare.map(f => ({ ...f, art: 'paar', d: netzStrich(O.get(f.von), O.get(f.zu), r(f.von) + 3, r(f.zu) + 3, 0).d })), ...E.map(f => ({ ...f, ...netzStrich(O.get(f.zu), O.get(f.von), r(f.zu) + 3, r(f.von) + 5, netzStreu(f.von + f.zu) - .5) }))] });
  }

  // Je Fach seine Begriffe, für sich ausgelegt: was zusammenhängt, liegt beieinander
  const inseln = faecher => {
    const { d } = N, g = d.g;
    return faecher.map(f => {
      const l = d.punkte.filter(p => p.fach === f), ids = new Set(l.map(p => p.id)), E = zwischen(d.auf, ids);
      const { p, R } = lage(`insel|${f}`, () => {
        const p = netzKraft(ids, E, g, { lang: 15, stoss: 95, zug: .04, fest: 1.6, runden: Math.min(360, Math.ceil(9e7 / ids.size ** 2)) }), mx = [...p.values()].reduce((a, q) => a + q.x, 0) / p.size, my = [...p.values()].reduce((a, q) => a + q.y, 0) / p.size;
        for (const q of p.values()) { q.x -= mx; q.y -= my; }
        return { p, R: Math.max(30, [...p.values()].map(q => Math.hypot(q.x, q.y)).sort((a, c) => a - c)[Math.floor(p.size * .985)] || 0) };
      });
      return { f, l, E, p, R };
    }).sort((a, c) => c.l.length - a.l.length);
  };
  const standVon = x => `${x.l.filter(N.kann).length} von ${x.l.length} gewusst`;

  function gehirn(wo, faecher) {
    const { d, kann, fachJetzt: nur, schmal } = N, tage = [...new Set(d.punkte.flatMap(p => p.tage))].sort(), W = wo.clientWidth, platz = innerHeight - wo.getBoundingClientRect().top - scrollY - 76;
    // Die Form bleibt, solange dieselben Daten gelten: Ein Fach wählen fliegt dann nur hin. Was gewusst ist, kann sich seither geändert haben
    const G = lage('gehirn', () => inseln(faecher)), form = lage('gehirnform', () => hirnForm(G.map(x => ({ f: x.f, l: x.l.map(p => ({ id: p.id, ...x.p.get(p.id) })) })), schmal ? 24000 : 44000));
    const gruppen = G.map(x => ({ f: x.f, href: adresse(x.f), stand: standVon(x), l: x.l.map(p => ({ id: p.id, name: p.begriff, kann: kann(p), tag: tage.indexOf([...p.tage].sort()[0]) })) }));
    return hirnZeichnen({ wo, form, W, H: Math.round(schmal ? W * 1.04 : Math.max(460, Math.min(860, platz))), gruppen, faeden: d.auf, g: d.g, tage, nur, tagName, ruhig: matchMedia('(prefers-reduced-motion: reduce)').matches });
  }
  $('netz').addEventListener('hirn-auf', e => auf(N.bild.kreis(e.detail)));
  $('netz').addEventListener('webglcontextlost', () => setTimeout(() => { if (N.bild?.svg.isConnected && !N.tag) malen(); }, 300), true);  // Treiber neu gestartet, zu viele Tabs: neu zeichnen, zur Not als Karte

  function karteSemester(W, faecher) {
    const { d, fachJetzt: nur, schmal } = N, g = d.g, viele = d.punkte.length > 150, r = id => (viele ? 1.9 : 3) + Math.min(6.5, g.fuer(id).length * .5), b = (t, fett) => breit(t, `${fett ? 650 : 550} 12.5px`), G = inseln(nur ? [nur] : faecher);
    const hoch = Math.max(260, Math.min(720, Math.max(480, innerHeight - 280), 200 + Math.sqrt(d.punkte.length) * 28)), I = nur ? { H: schmal ? W * 1.3 : hoch, inseln: [{ x: W / 2 }] } : netzInseln(G.map(x => x.l.length), W, hoch, schmal), H = I.H, O = new Map();
    G.forEach((x, i) => {
      const q = I.inseln[i], ry = nur ? H / 2 - 34 : q.r, rx = nur ? Math.min(W / 2 - 40, ry * 1.8) : q.r * (schmal ? 1 : 1.06), y = nur ? H / 2 - 6 : q.y;
      for (const [id, c] of x.p) O.set(id, { x: Math.max(8, Math.min(W - 8, q.x + c.x / x.R * rx)), y: Math.max(8, Math.min(H - 8, y + c.y / x.R * ry)) });
      Object.assign(x, { mx: q.x, r: rx });
    });
    const belegt = [], frei = k => k[0] > 2 && k[2] < W - 2 && k[3] < H && !belegt.some(q => q[0] < k[2] && q[2] > k[0] && q[1] < k[3] && q[3] > k[1]), danach = nur ? [] : G.map(x => {
      const stand = standVon(x), name = netzKurz(x.f, Math.max(160, x.r * 2.2), t => breit(t, '750 18px')), w = Math.max(breit(name, '750 18px'), breit(stand, '400 13px')), y = Math.max(16, Math.min(...x.l.map(p => O.get(p.id)).filter(q => Math.abs(q.x - x.mx) < w / 2 + 14).map(q => q.y), Infinity) - 32), hier = Number.isFinite(y) ? y : 16, mx = Math.min(W - w / 2 - 4, Math.max(w / 2 + 4, x.mx));
      belegt.push([mx - w / 2 - 8, hier - 18, mx + w / 2 + 8, hier + 24]);
      return ['a', { href: adresse(x.f), tabindex: -1 }, [['text', { class: 'ne-fach', x: mx, y: hier, 'text-anchor': 'middle' }, name], ['text', { class: 'ne-stand', x: mx, y: hier + 17, 'text-anchor': 'middle' }, stand]]];
    });
    const namen = new Map(), rang = (a, c) => g.fuer(c.id).length - g.fuer(a.id).length || (a.id < c.id ? -1 : 1);
    for (const x of G) {
      let n = 0;
      for (const p of [...x.l].sort(rang)) {
        if (n >= (nur ? schmal ? 16 : 45 : schmal ? 7 : 11) || g.fuer(p.id).length < (x.l.length < 40 ? 0 : nur ? 1 : 2)) break;
        const q = O.get(p.id), w = b(p.begriff), k = [q.x - w / 2 - 5, q.y + r(p.id) + 1, q.x + w / 2 + 5, q.y + r(p.id) + 18];
        if (w > 170 || !frei(k)) continue;
        belegt.push(k); n++;
        namen.set(p.id, { zeilen: [p.begriff], x: q.x, y: q.y + r(p.id) + 1, zh: 15, mitte: true });
      }
    }
    return netzZeichnen({ W, H, g, breit: b, folge: 'direkt', danach, punkte: G.flatMap(x => [...x.l].sort(rang).map(p => punktVon(p.id, { ...O.get(p.id), r: r(p.id), text: namen.get(p.id) }))),
      faeden: [...G.flatMap(x => x.E.map(f => ({ ...f, art: 'fein', fach: x.f, d: netzStrich(O.get(f.zu), O.get(f.von), r(f.zu), r(f.von), netzStreu(f.von) - .5).d }))),
        ...nur ? [] : d.auf.filter(f => d.je.get(f.von).fach !== d.je.get(f.zu).fach).map(f => ({ ...f, art: 'quer', d: netzStrich(O.get(f.zu), O.get(f.von), r(f.zu) + 1, r(f.von) + 1, netzStreu(f.von) > .5 ? 6 : -6).d }))] });
  }

  const achse = W => [['path', { class: 'ne-achse', d: `M4 14C${W * .3} 11 ${W * .7} 16 ${W - 14} 13M${W - 24} 6L${W - 12} 13L${W - 23} 21` }], ['text', { class: 'ne-achsname', x: 4, y: 33 }, 'Grundlagen'], ['text', { class: 'ne-achsname', x: W - 14, y: 33, 'text-anchor': 'end' }, 'baut darauf auf']];
  const welle = (x1, y1, x2, y2, id) => { const m = Math.max(24, (x2 - x1) * .5); return `M${x1.toFixed(1)} ${y1.toFixed(1)}C${(x1 + m).toFixed(1)} ${(y1 + netzStreu(id) * 5 - 2.5).toFixed(1)} ${(x2 - m).toFixed(1)} ${y2.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`; };
  const ohne = l => l.length > 0 && $('netz').querySelector('.ne-legende').before(el('p', { class: 'meta ne-ohne' }, 'Ohne Verbindung: ', l.flatMap((id, i) => [i ? ', ' : '', N.tag ? el('button', { type: 'button', class: 'nz-ziel', 'data-nz-zu': id }, N.d.je.get(id).begriff) : N.d.je.get(id).begriff])));

  function wegAusgabe(W) {
    const { d } = N, g = d.g, zh = 17, b = (t, fett) => breit(t, `${fett ? 650 : 500} 14px`), E = zwischen(d.auf, N.ids), ids = new Set(E.flatMap(f => [f.von, f.zu]));
    ohne([...N.hier].filter(id => !ids.has(id)));
    if (!E.length) return null;
    const stufen = Math.max(...netzStufen(ids, netzGraph(E)).values()) + 1, max = Math.max(92, (W - 8) / stufen - 46), T = new Map([...ids].map(id => [id, netzZeilen(d.je.get(id).begriff, max, b, 4)]));
    const L = lage(`weg|${N.fach}|${N.tag}|${W}`, () => netzSpalten(ids, E, { hoehe: id => T.get(id).length * zh + 6, luft: 11, H: 0 })), voll = Array(L.n).fill(0), bt = id => Math.max(...T.get(id).map(z => b(z, true)));
    for (const id of ids) voll[L.spalte.get(id)] = Math.max(voll[L.spalte.get(id)], bt(id));
    const summe = voll.reduce((a, v) => a + v, 0), luft = L.n > 1 ? Math.min(150, Math.max(40, (W - 28 - summe) / (L.n - 1))) : 0, X = voll.map((_, i) => 14 + voll.slice(0, i).reduce((a, v) => a + v + luft, 0)), B = Math.max(W, X.at(-1) + voll.at(-1) + 24), x = id => X[L.spalte.get(id)], y = id => L.Y.get(id) + 46;
    return netzZeichnen({ W: B, H: L.H + 54, g, breit: b, folge: 'alles', davor: achse(B),
      punkte: [...ids].map(id => { const z = T.get(id); return punktVon(id, { x: x(id), y: y(id), r: 5.5, fremd: !N.hier.has(id), fach: d.je.get(id).fach === N.fachJetzt ? null : d.je.get(id).fach, text: { zeilen: z, x: x(id) + 13, y: y(id) - z.length * zh / 2, zh } }); }),
      faeden: E.map(f => ({ ...f, d: welle(x(f.zu) + 19 + Math.max(...T.get(f.zu).map(z => b(z))), y(f.zu), x(f.von) - 9, y(f.von), f.von + f.zu) })) });
  }

  function wegSemester(W) {
    const { d, fachJetzt: fach } = N, g = d.g, alle = zwischen(d.auf, N.ids), da = new Set(), ids = new Set(), verbunden = new Set(alle.flatMap(f => [f.von, f.zu])), gruppen = [];
    for (const id of verbunden) if (!da.has(id)) { const o = new Set([id]); for (const x of o) for (const y of [...g.auf(x), ...g.fuer(x)]) if (N.ids.has(y)) o.add(y); o.forEach(x => da.add(x)); gruppen.push(o); }
    if (!gruppen.length) return null;
    const gross = gruppen.filter(o => o.size > 8);
    (gross.length ? gross : gruppen).forEach(o => o.forEach(id => ids.add(id)));
    const weg = N.ids.size - ids.size, E = zwischen(alle, ids), b = (t, fett) => breit(t, `${fett ? 650 : 500} 12px`), voll = [...netzStufen(ids, netzGraph(E)).values()].reduce((z, x) => (z[x] = (z[x] || 0) + 1, z), []).reduce((a, x) => Math.max(a, x)), zeile = Math.max(13, Math.min(20, 580 / voll));
    if (weg) $('netz').querySelector('.ne-legende').before(el('p', { class: 'meta ne-ohne' }, `Dazu ${zahl(weg, 'Begriff', 'Begriffe')} mit wenigen oder keinen Verbindungen. Sie stehen auf der Karte.`));
    const L = lage(`weg|${fach}`, () => netzSpalten(ids, E, { hoehe: () => zeile - .5, luft: .5, H: 0 })), sb = Math.max(104, (W - 8) / L.n), B = Math.max(W, L.n * sb + 8), r = id => 2.6 + Math.min(5, g.fuer(id).length * .42), x = id => 14 + L.spalte.get(id) * sb, y = id => L.Y.get(id) + 50, belegt = [], namen = new Map();
    for (const id of [...ids].sort((a, c) => g.fuer(c).length - g.fuer(a).length || (a < c ? -1 : 1))) {
      const z = netzZeilen(d.je.get(id).begriff, sb - 18, b), w = Math.max(...z.map(q => b(q))), k = [x(id) + r(id) + 3, y(id) - z.length * 6.5 - 1, x(id) + r(id) + 6 + w, y(id) + z.length * 6.5 + 1];
      if (w > sb - 14 || g.fuer(id).length < (ids.size < 60 ? 0 : 2) || belegt.some(q => q[0] < k[2] && q[2] > k[0] && q[1] < k[3] && q[3] > k[1])) continue;
      belegt.push(k); namen.set(id, { zeilen: z, x: x(id) + r(id) + 4, y: y(id) - z.length * 6.5, zh: 13 });
    }
    return netzZeichnen({ W: B, H: L.H + 60, g, breit: b, folge: 'alles', davor: achse(B), punkte: [...ids].sort((a, c) => g.fuer(c).length - g.fuer(a).length || (a < c ? -1 : 1)).map(id => punktVon(id, { x: x(id), y: y(id), r: r(id), text: namen.get(id) })), faeden: E.map(f => ({ ...f, d: welle(x(f.zu) + 6, y(f.zu), x(f.von) - 6, y(f.von), f.von + f.zu) })) });
  }

  function treppe() {  // Handy: der längste Weg zum gewählten Begriff, von der Grundlage nach unten; was er sonst noch braucht, steht daneben
    const { d, kann } = N, g = d.g, tiefe = new Map(), tief = id => { if (!tiefe.has(id)) { tiefe.set(id, 0); tiefe.set(id, Math.max(0, ...g.auf(id).map(z => 1 + tief(z)))); } return tiefe.get(id); }, weg = [N.wahl];
    for (let l; (l = g.auf(weg[0])).length && weg.length < 40;) weg.unshift([...l].sort((a, b) => tief(b) - tief(a) || (a < b ? -1 : 1))[0]);
    const knopf = id => el('button', { type: 'button', class: 'nz-ziel', 'data-nz-zu': id, 'aria-current': id === N.wahl ? 'step' : null }, d.je.get(id).begriff), davor = weg.slice(0, -5), stufen = weg.slice(-5);
    return el('div', {}, davor.length > 0 && el('p', { class: 'meta ne-davor' }, 'Davor: ', davor.flatMap((id, i) => [i ? ', ' : '', knopf(id)])),
      el('ol', { class: 'ne-treppe' }, stufen.map((id, i) => { const neben = i ? g.auf(id).filter(z => z !== stufen[i - 1]) : []; return el('li', {}, el('i', { class: kann(d.je.get(id)) ? 'voll' : 'leer' }), knopf(id), neben.length > 0 && el('span', { class: 'meta' }, ' + ', neben.flatMap((z, j) => [j ? ', ' : '', knopf(z)]))); })));
  }
})();
