
/* Beta: Begriffe in der Wochenausgabe antippen. Ein Zettel zeigt Definition, worauf der Begriff aufbaut, wofür man ihn braucht und womit man ihn verwechselt.
   Die Fäden kommen fertig vom Server (server/netz.mjs). Die Textsuche hier unterstreicht nur und stiftet nie einen Zusammenhang. */

// Begriff → Muster, das auch gebeugte Formen trifft („variablen Kosten“, „des Umsatzes“). Lieber eine Form verpassen als ein anderes Wort treffen:
// kein „-er“ (Arbeit/Arbeiter, Nachfrage/Nachfrager), keine Umlaute, nie ein Stück eines längeren Wortes
function netzMuster(punkte) {
  const BUCHSTABE = '[\\p{L}\\p{N}_-]', roh = s => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&').replace(/['’]/g, "['’]");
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
    return { id: p.id, lang: name.length, stueck: teile[0].slice(1, teile[0].length > 7 ? 6 : 4), re: new RegExp(`(?<!${BUCHSTABE})${kern.join('\\s+')}(?!${BUCHSTABE})`, 'gu') };
  })).sort((a, b) => b.lang - a.lang);
}
// Stücke eines Abschnitts → [{ i, von, bis, id }], je Begriff nur die erste Stelle. Längere Namen gehen vor und halten alle ihre Stellen frei:
// In „variable Kosten“ wird nie nur „Kosten“ unterstrichen
function netzFinde(muster, stuecke) {
  const belegt = stuecke.map(() => []), erste = new Map(), alles = stuecke.join('\n');
  for (const { id, stueck, re } of muster) {
    if (!alles.includes(stueck)) continue;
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

let netzMarkieren = () => {};
if (GETRENNT) (() => {
  const enc = encodeURIComponent, fertig = new WeakSet();
  const ZU = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.8 5.6c4.2 4.3 8.4 8.6 12.6 12.9M18.3 5.9C14.1 10 9.9 14.2 5.7 18.4"/></svg>';
  const ZURUECK = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12.2c-4.9.2-9.7.1-14.6-.1M10.5 6.5c-1.9 1.8-3.7 3.6-5.5 5.6 1.8 1.8 3.5 3.6 5.3 5.5"/></svg>';
  const zeichen = html => Object.assign(document.createElement('span'), { innerHTML: html }).firstElementChild;  // nur feste Zeichnungen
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

  /* ---------- Unterstreichen ---------- */
  const NICHT = '.bl-training, .bl-probe, .ultra-werbung, #teil-fragen';  // beim Abfragen verrät ein Zettel die Antwort
  const TABU = 'a, button, code, pre, .formel, math, svg, figure, h1, h2, h3, h4, h5, h6, summary, label, .teil-quelle, .nz-wort';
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
        const teil = n.parentElement.closest('.lernteil, .aufgabe, .abschnitt, .bl-kurz, .text');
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
      const wort = [...$('ausgabe').querySelectorAll('.nz-wort')].find(w => w.dataset.nz === id && !w.closest('[hidden]'));
      if (wort) setTimeout(() => {
        for (let x = wort.closest('details'); x; x = x.parentElement.closest('details')) x.open = true;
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
    const gleich = Z.id === p.id, stand = Z.box.scrollTop;
    Object.assign(Z, { id: p.id, pruefen });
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
    const hier = $('ausgabe').querySelector('[data-lern]')?.dataset.lern, tage = p.tage.filter(t => `${p.fach}/${t}` !== hier && R[p.fach]?.ausgaben.some(a => a.datum === t));
    const davor = d.je.get(Z.weg.at(-1)), wartet = d.laeuft && !teile.length;
    Z.box.replaceChildren(...[
      el('div', { class: 'nz-kopf' },
        davor && el('button', { type: 'button', class: 'fx-zu nz-zurueck', 'aria-label': `Zurück zu ${davor.begriff}`, title: `Zurück zu ${davor.begriff}`, 'data-nz-zurueck': '' }, zeichen(ZURUECK)),
        el('h2', { id: 'nz-titel' }, p.begriff),
        el('button', { type: 'button', class: 'fx-zu', 'aria-label': 'Schließen', onclick: zu }, zeichen(ZU))),
      bruechen(el('p', { class: 'nz-def' }, p.definition)),
      ...teile,
      wartet && el('p', { class: 'meta', role: 'status' }, 'Zusammenhänge werden gerade gesucht. Beim ersten Mal dauert das ein paar Minuten.'),
      (tage.length > 0 || teile.length > 0) && el('div', { class: 'nz-fuss' },
        tage.length > 0 && el('p', { class: 'meta' }, tage.length < p.tage.length ? 'Steht auch in: ' : 'Steht in: ', tage.slice(-4).flatMap((t, i) => [i ? ', ' : '',
          el('a', { href: `#/${enc(p.fach)}/${t}`, onclick: () => { ZIEL = { ausgabe: `${p.fach}/${t}`, id: p.id }; Z.box.remove(); } }, `${p.fach === hier?.split('/')[0] ? '' : p.fach + ' '}${kurz(t)}`)])),
        teile.length > 0 && el('button', { type: 'button', class: 'nz-pruefen', 'data-nz-pruefen': '' }, pruefen ? 'Fertig' : 'Stimmt etwas nicht?')),
    ].filter(Boolean));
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
  async function weg(knopf, art, f) {
    const z = Z, d = NETZ.d;
    knopf.disabled = true;
    try { await api('netz/weg', { art, von: f.von, zu: f.zu }); }
    catch (e) { if (e.status !== 404) { knopf.disabled = false; return status(e.message, true); } }  // 404: schon auf einem anderen Gerät entfernt
    if (d) d[art] = d[art].filter(x => x !== f);
    status('Verbindung entfernt. Sie kommt nicht wieder.');
    if (Z === z && offen()) zeige(z.id, true);
  }
  function zu() { const wort = Z?.wort; Z?.box.remove(); Z = null; if (wort?.isConnected) wort.focus({ preventScroll: true }); }

  // Nach den Klick- und Escape-Regeln der App (app.html, „fx-box“): Die schließen, was offen ist, erst dann geht hier etwas auf
  document.addEventListener('click', e => {
    const wort = e.target.closest?.('.nz-wort');
    if (wort) return void (getSelection().isCollapsed && auf(wort));  // wer markiert, will nicht den Zettel
    if (!offen()) return void (Z = null);
    const ziel = e.target.closest?.('[data-nz-zu]')?.dataset.nzZu;
    if (ziel) { Z.weg.push(Z.id); zeige(ziel); }
    else if (e.target.closest?.('[data-nz-zurueck]')) zeige(Z.weg.pop());
    else if (e.target.closest?.('[data-nz-pruefen]')) zeige(Z.id, !Z.pruefen);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && Z) zu();
    else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.nz-wort')) { e.preventDefault(); getSelection().removeAllRanges(); e.target.click(); }
  });
  addEventListener('hashchange', () => $('fx-box')?.remove());
  addEventListener('resize', () => { if (offen()) setzen(); });
})();
