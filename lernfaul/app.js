/* Die App auf lernfaul.com: was Stile allein nicht können. Läuft nach allen Skripten der App, aber noch bevor sie startet. */
(() => {
  const wurzel = document.documentElement, box = document.getElementById('tagneu'), adresse = (f, d) => '#/' + encodeURIComponent(f) + (d ? '/' + d : '');
  const frei = (f, d) => { const s = BetaFach.stand(f, d); return s.offen === undefined ? null : s.offen; };
  const tagName = d => datum(d, { day: 'numeric', month: 'long' });

  /* ---------- Licht aus, Licht an: Der Knopf sagt, was er tut, und die Reihen gehen nacheinander aus (farben.css) ---------- */
  const altesAussehen = aussehen, schalter = [...document.querySelectorAll('.thema-schalter')];
  aussehen = () => {
    altesAussehen(); const dunkel = wurzel.dataset.thema === 'dunkel';
    for (const s of schalter) { s.removeAttribute('role'); s.removeAttribute('aria-checked'); s.lastChild.data = dunkel ? 'Licht an' : 'Licht aus'; }
  };
  for (const s of schalter) s.onclick = () => {
    merk('thema', wurzel.dataset.thema === 'dunkel' ? null : 'dunkel');
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return aussehen();
    wurzel.dataset.schaltet = ''; document.startViewTransition(aussehen).finished.finally(() => { delete wurzel.dataset.schaltet; });
  };
  aussehen();

  /* ---------- Dein Saal: je Fach ein Block, je Ausgabe eine Reihe (vorn die erste), je Teil ein Platz. Besetzt ist, was du verstanden hast ---------- */
  const SITZ = 13, TEILUNG = 19, REIHE = 25, GANG = 34, r1 = n => n.toFixed(1);
  let saal = null, stand = '', gesehen = null;
  function saalZeichnen() {
    const faecher = Object.entries(R).filter(([, r]) => r.ausgaben.length).map(([f, r]) => ({ f, reihen: r.ausgaben.map(a => a.datum).sort().map(d => {
      const v = BetaFach.info(f, d), da = lernStand(f, d), n = Math.min(v.teile || v.themen.length, 24); return { d, themen: v.themen, n, da: [...Array(n).keys()].filter(i => PROFIL.fertig?.[f] || da.includes(i)) }; }) }));  // Prüfung geschafft: Der ganze Block sitzt
    if (!faecher.length || faecher.every(x => x.reihen.every(y => !y.n))) return null;
    const jetzt = JSON.stringify(faecher.map(x => [x.f, x.reihen.map(y => [y.d, y.n, y.da])]));
    if (saal && stand === jetzt) return saal;
    stand = jetzt;
    const m = faecher.length, weit = (m > 1 ? 150 : 124) * Math.PI / 180, winkel = weit / m, reihen = Math.max(innerWidth < 760 ? 5 : 8, ...faecher.map(x => x.reihen.length));
    const r0 = Math.max(150, ...faecher.flatMap(x => x.reihen.map((y, k) => (Math.min(14, Math.max(10, y.n)) * TEILUNG + GANG) / winkel - k * REIHE))), aussen = r0 + (reihen - 1) * REIHE + SITZ, X = aussen * Math.sin(weit / 2) + 3, unten = -r0 * Math.cos(weit / 2) + 22;
    const plaetze = [], vorher = gesehen; let bild = ''; gesehen = new Set();
    faecher.forEach((x, s) => {
      const mitte = -weit / 2 + winkel * (s + 0.5); bild += `<g data-block="${s}">`;
      for (let k = 0; k < reihen; k++) {
        const r = r0 + k * REIHE, y = x.reihen[k], h = winkel / 2 - GANG / 2 / r, bank = r - SITZ / 2 - 5, P = w => `${r1(bank * Math.sin(w))} ${r1(-bank * Math.cos(w))}`;
        bild += `<path d="M${P(mitte - h)}A${r1(bank)} ${r1(bank)} 0 0 1 ${P(mitte + h)}"${y ? ' class="da"' : ''}/>`;
        if (!y) continue;
        const schritt = Math.min(TEILUNG / r, 2 * h / y.n), gross = Math.min(SITZ, schritt * r * 0.72);
        for (let i = 0; i < y.n; i++) {
          const w = mitte + (i - (y.n - 1) / 2) * schritt, px = r * Math.sin(w), py = -r * Math.cos(w), sitzt = y.da.includes(i), key = `${x.f}/${y.d}/${i}`;
          if (sitzt) gesehen.add(key);
          bild += `<rect x="${r1(-gross / 2)}" y="${r1(-gross / 2)}" width="${r1(gross)}" height="${r1(gross)}" transform="translate(${r1(px)} ${r1(py)})rotate(${r1(w * 180 / Math.PI)})"${sitzt ? ` class="sitzt${vorher?.has(key) ? '' : ' neu'}" style="--n:${gesehen.size % 60}"` : ''}/>`;
          plaetze.push({ f: x.f, d: y.d, i, s, px, py, sitzt, titel: y.themen[i] || '' });
        }
      }
      bild += '</g>';
    });
    const alle = plaetze.length, da = plaetze.filter(p => p.sitzt).length;
    const flaeche = el('div', { class: 'lf-plan', role: 'img', 'aria-label': `${da} von ${alle} Plätzen besetzt` }), zahl = el('p', { class: 'lf-mitte', 'aria-hidden': 'true' });
    flaeche.innerHTML = `<svg viewBox="${r1(-X)} ${r1(-aussen - 2)} ${r1(2 * X)} ${r1(aussen + 2 + unten)}" style="max-width:${Math.round(2 * X * 1.18)}px">${bild}</svg>`;  // nur Zahlen, nichts von außen
    const svg = flaeche.firstChild, sitze = [...svg.querySelectorAll('rect')], block = s => { wurzel.toggleAttribute('data-saalblock', s != null); svg.querySelectorAll('g').forEach((g, i) => g.toggleAttribute('data-an', i === s)); };
    const sagen = p => zahl.replaceChildren(...p ? [el('span', {}, p.f + ', ' + tagName(p.d)), el('strong', {}, p.titel || 'Teil ' + (p.i + 1)), el('span', {}, `Teil ${p.i + 1}, ${!p.sitzt ? 'noch frei' : PROFIL.fertig?.[p.f] ? 'geschafft' : 'verstanden'}`)] : [el('b', {}, String(da)), el('span', {}, da === alle ? `von ${alle} Plätzen. Voll besetzt.` : `von ${alle} Plätzen besetzt`)]);
    let nah = null; const zeigen = p => { if (nah === p) return; if (nah) sitze[plaetze.indexOf(nah)].removeAttribute('data-an'); nah = p; if (p) sitze[plaetze.indexOf(p)].setAttribute('data-an', ''); svg.toggleAttribute('data-zeigt', !!p); sagen(p); };
    const suchen = e => { const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); let best = null, weg = 15; for (const p of plaetze) { const a = Math.hypot(p.px - q.x, p.py - q.y); if (a < weg) { weg = a; best = p; } } return best; };
    svg.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') zeigen(suchen(e)); });
    svg.addEventListener('pointerleave', () => zeigen(null));
    svg.addEventListener('click', e => { const p = suchen(e); if (!p) return; LERN_ZIEL = { key: `${p.f}/${p.d}`, i: p.i }; location.hash = adresse(p.f, p.d); });
    sagen(null);
    // Dieselben Blöcke zum Antippen und für die Tastatur: führt dorthin, wo der nächste freie Platz ist
    const liste = el('ul', { class: 'lf-bloecke', style: `--m:${m}` }, faecher.map((x, s) => {
      const n = x.reihen.reduce((a, y) => a + y.n, 0), v = x.reihen.reduce((a, y) => a + y.da.length, 0), ziel = [...x.reihen].reverse().find(y => y.da.length < y.n);
      return el('li', { onpointerenter: () => block(s), onpointerleave: () => block(null) }, el('a', { href: adresse(x.f, ziel?.d), onclick: () => { if (ziel) LERN_ZIEL = { key: `${x.f}/${ziel.d}`, i: frei(x.f, ziel.d) ?? 0 }; }, onfocus: () => block(s), onblur: () => block(null) }, el('b', {}, x.f), el('span', {}, `${v} von ${n}`)));
    }));
    saal = el('section', { class: 'lf-saal', 'aria-labelledby': 'lf-saal' }, el('header', {}, el('h2', { id: 'lf-saal' }, 'Dein Saal'), el('p', {}, 'Ein Platz für jeden Teil einer Vorlesung. Was du verstanden oder geschafft hast, ist besetzt.')), el('div', { class: 'lf-raum' }, flaeche, zahl), liste);
    svg.addEventListener('animationend', e => e.target.classList.remove('neu'));
    return saal;
  }

  /* ---------- Der Hörsaal der Startseite, gezeichnet ohne Bewegung: an der Tür und solange noch keine Vorlesung da ist ---------- */
  function hoersaal(text) {
    const W = 0.873, p = (r, w) => `${r1(500 + r * Math.sin(w))} ${r1(700 - r * Math.cos(w))}`, bogen = r => `M${p(r, -W)}A${r} ${r} 0 0 1 ${p(r, W)}`, du = REIHEN.find(x => x.reihe === 11 && x.platz === 20), wo = `Reihe ${du.reihe}, Platz ${du.platz}. `;
    const satz = el('figcaption', {}, wo + text), bild = el('figure', { class: 'lf-tuer', 'aria-hidden': 'true' }, el('div'), satz);
    bild.firstChild.innerHTML = `<svg viewBox="0 56 1000 640"><path d="${bogen(630)}M${p(126, -W)}L${p(644, -W)}M${p(126, W)}L${p(644, W)}${bogen(140)}M450 606h100M457 599v38M543 599v38M450 630h100"/>${REIHEN.map(x => `<rect x="-10.5" y="-10.5" width="21" height="21" transform="translate(${p(x.r, x.w)})rotate(${r1(x.w * 180 / Math.PI)})"${x === du ? ' class="du"' : ''}/>`).join('')}</svg>`;  // nur Zahlen
    return { bild, satz, wo };
  }

  /* ---------- Startansicht: tag.js baut sie bei jedem Nachsehen neu, darum wird beobachtet ---------- */
  const ordnen = () => {
    const liste = box.querySelector(':scope > .vo-liste'), oben = liste?.querySelector(':scope > .vo-oben'), leer = liste?.querySelector(':scope > .t-next');
    if (leer && !oben && !liste.querySelector('.vo-zeile') && !leer.querySelector('.lf-tuer')) { const { bild } = hoersaal('Fehlt nur noch die Vorlesung.'); bild.toggleAttribute('data-da', true); leer.append(bild); }
    if (!oben) return;
    const gross = oben.querySelector(':scope > .vo-gross'), ul = gross?.querySelector('.vo-text > ul');
    if (ul) gross.after(el('section', { class: 'lf-saetze' }, el('h2', {}, ul.children.length === 3 ? 'In drei Sätzen' : 'Das Wichtigste'), ul));
    if (oben.nextElementSibling?.classList.contains('lf-saal')) return;
    const naechste = oben.nextElementSibling; if (naechste?.matches('.vo-zeile')) naechste.before(el('h2', { class: 'lf-weitere' }, gross ? 'Weitere Vorlesungen' : 'Alle Vorlesungen'));
    const setzen = () => { const s = saalZeichnen(); if (s && oben.isConnected) oben.after(s); };
    Promise.all(Object.keys(R).filter(f => R[f].ausgaben.length).map(f => BetaFach.vorLaden(f))).then(setzen, () => {});
  };
  // Drei Fassungen der Startansicht zum Vergleichen, nur für Admins. shortcut: bis der User gewählt hat, dann bleibt eine und das hier fliegt hinaus
  wurzel.dataset.start = merk('lf-start') || 'blatt';
  const wahl = () => {
    if (!ICH?.admin || box.querySelector('.lf-wahl') || !box.querySelector('.vo-liste')) return;
    box.append(el('p', { class: 'lf-wahl' }, el('span', {}, 'Startansicht, nur für dich:'), [['blatt', 'Blatt'], ['saal', 'Saal'], ['liste', 'Liste']].map(([k, name]) => el('button', { type: 'button', class: 'vt-filter', 'aria-pressed': String(wurzel.dataset.start === k), onclick: e => {
      merk('lf-start', k); wurzel.dataset.start = k; for (const b of e.currentTarget.parentElement.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === e.currentTarget)); scrollTo(0, 0); } }, name))));
  };
  if (box) new MutationObserver(wahl).observe(box, { childList: true });
  if (box) new MutationObserver(ordnen).observe(box, { childList: true, subtree: true });

  /* ---------- Ohne Konto: Hier begrüßt die Startseite, „/app“ ist die Tür. Daneben der Hörsaal: Steht die Adresse da, ist der Platz besetzt ---------- */
  const start = document.getElementById('start'), konto = document.getElementById('einstellungen');
  document.querySelector('.gast-kopf .marke').href = '/';
  new MutationObserver(() => { if (!ICH && /^#?\/?$/.test(location.hash) && start.querySelector('.bl-folie')) location.replace(merk('ref') ? '#/registrieren' : '#/anmelden'); }).observe(start, { childList: true, subtree: true });
  let platz = null;
  const tuer = () => {  // läuft auch nach jedem Wechsel zwischen Anmelden und Registrieren: Das Feld ist dann ein neues
    const da = konto.querySelector(':scope > .lf-tuer'), feld = konto.querySelector('.gast-konto input[type="email"], .gast-konto input[name="email"]');
    if (!feld) return da?.remove(); if (!da) { platz = hoersaal('Noch frei.'); konto.append(platz.bild); }
    const an = /^\S+@\S+\.\S{2,}$/.test(feld.value.trim()), satz = platz.wo + (an ? 'Deiner.' : 'Noch frei.');
    platz.bild.toggleAttribute('data-da', an); if (platz.satz.textContent !== satz) platz.satz.textContent = satz;  // sonst meldet sich der Beobachter ewig selbst
    if (!TARIFE?.google && location.hash === '#/anmelden' && !konto.querySelector('.lf-google')) feld.closest('form').after(el('p', { class: 'klein lf-google' }, 'Sonst meldest du dich mit Google an? Das geht hier noch nicht, auf ', el('a', { href: 'https://lernhelfer.xyz/app#/anmelden' }, 'lernhelfer.xyz'), ' schon. Es ist dasselbe Konto.'));
  };
  konto.addEventListener('input', tuer);
  new MutationObserver(tuer).observe(konto, { childList: true, subtree: true });

  /* ---------- Was die Seite zeichnet, ist mit dem Lineal gezogen: Strichlisten werden Plätze, Klausurzeilen gerade ---------- */
  const plaetze = (n, da) => Array.from({ length: n }, (_, i) => el('i', { class: i < da ? 'da' : i === da ? 'dran' : null }));
  const gerade = k => {
    for (const s of k.querySelectorAll('.striche')) { const [da, n] = (s.getAttribute('aria-label') || '').match(/\d+/g) || []; if (n) { s.className = 'lf-reihe'; s.replaceChildren(...plaetze(+n, +da)); } }
    for (const p of k.querySelectorAll('.kl-bild path')) p.setAttribute('d', p.getAttribute('d').replace(/^M(\S+) (\S+)q\S+ \S+ (\S+) [^t]+t(\S+) .*$/, (_, x, y, a, b) => `M${x} ${Math.round(y * 2) / 2}h${r1(+a + +b)}`));
    k.querySelector('.ne-marker')?.setAttribute('d', 'M0 2H100V18H0Z');
    for (const a of k.querySelectorAll('a.fu-eintrag')) {
      const [f, d] = (a.getAttribute('href') || '').slice(2).split('/').map(decodeURIComponent), text = a.querySelector('.fu-text');
      if (!text || !R[f] || !/^\d{4}-/.test(d || '') || text.querySelector('.lf-reihe')) continue;
      const s = BetaFach.stand(f, d); if (s.t > 1) text.append(el('span', { class: 'lf-reihe', 'aria-hidden': 'true' }, plaetze(s.t, PROFIL.fertig?.[f] ? s.t : s.n)));  // Prüfung geschafft: wie im Saal voll besetzt
    }
  };
  new MutationObserver(l => { for (const m of l) for (const k of m.addedNodes) if (k.nodeType === 1 && !k.closest('#tagneu')) gerade(k.parentElement || k); }).observe(document.getElementById('inhalt'), { childList: true, subtree: true });
})();
