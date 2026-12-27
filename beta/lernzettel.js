/* Beta: Was zu jeder Ausgabe dazukommt. Die Aufgabe zum Antippen steht in der Ausgabe oben unter „Üben“, gleich nach dem Lesen. Der Lernzettel, die ganze Vorlesung auf einem Blatt,
   liegt dort unter „Nachschlagen“ und für später gesammelt auf der Fachseite (#/Fach/formeln). Beides schreibt und prüft server/lernzettel.mjs, die Ausgabe selbst bleibt, wie sie ist. */
let zettelSeite = () => null, zettelDazu = () => {};
if (GETRENNT) (() => {
  const enc = encodeURIComponent, DA = {};  // Fach → { Tag: { aufgabe, zettel } oder null, wenn zu wenig Stoff da ist }
  const holen = async (f, tage) => { const r = await api(`lernzettel?fach=${enc(f)}&tage=${tage}`); Object.assign(DA[f] ??= {}, r.da); return r.kommt.filter(t => !r.da[t]); };  // hat er schon einen alten, zeigt die Seite den neuen beim nächsten Öffnen
  const wartenAuf = (f, tage, knoten, zeigen, mal = 60) => holen(f, tage).then(kommt => {  // solange noch etwas entsteht und die Seite offen ist
    zeigen(kommt);
    if (kommt.length && mal) setTimeout(() => knoten.isConnected && wartenAuf(f, tage, knoten, zeigen, mal - 1).catch(() => {}), 6000);
  });

  // Eine Formel im Satz bricht der Browser nie um, am Handy ragte sie hinaus: In langen darf vor =, ≈, + und − eine neue Zeile beginnen, außerhalb von Klammern
  function umbruch(formel) {
    let ziel = formel.querySelector('mrow'), davor = null, tief = 0;
    if (ziel && formel.textContent.length > 22) for (const x of [...ziel.children]) {
      const z = x.localName === 'mo' ? x.textContent : '';
      if (!tief && davor && (davor.localName !== 'mo' || /^[)\]}]$/.test(davor.textContent)) && /^[=≈+−-]$/.test(z)) {
        const zeile = ziel.closest('math').cloneNode(false);
        x.setAttribute('form', 'infix');  // sonst säße das + vorn wie ein Vorzeichen an der Zahl
        ziel.closest('math').after(el('wbr'), zeile);
        zeile.append(ziel = ziel.cloneNode(false));
      }
      tief = Math.max(0, tief + (/^[([{]$/.test(z) ? 1 : /^[)\]}]$/.test(z) ? -1 : 0));
      ziel.append(davor = x);
    }
  }
  // Text vom Server: Formeln zwischen \( \), **fett**, dazu Hochzahlen und Indizes, die ohne LaTeX dastehen (1,05^3, P_D)
  function satz(tag, s, klasse) {
    const k = markdown(el(tag, { class: klasse }), String(s).replace(/\\\(.+?\\\)/gs, x => x.replaceAll('**', '')).replace(/(?<=\p{L})\*(?!\*)/gu, '\\*'), true), w = document.createTreeWalker(k, NodeFilter.SHOW_TEXT), texte = [];
    k.querySelectorAll('.formel').forEach(umbruch);
    while (w.nextNode()) if (/[\^_]/.test(w.currentNode.data) && !w.currentNode.parentElement.closest('.formel')) texte.push(w.currentNode);
    for (const t of texte) t.replaceWith(...t.data.split(/([\^_](?:\{[^{}]*\}|\([^()]*\)|[−-]?\d+(?:,\d+)?|\p{L}+))/u).map((x, i) => i % 2 ? el(x[0] === '^' ? 'sup' : 'sub', {}, x.slice(1).replace(/^\{|\}$/g, '')) : x));
    return k;
  }

  /* ---------- Die Aufgabe: Mit jedem richtigen Tipp füllt sich das Blatt darunter ---------- */
  function aufgabe(a, danach) {
    const bogen = el('ol', { class: 'lz-bogen', 'aria-label': 'Deine Lösung' }), tipp = el('div', { class: 'lz-tipp', 'aria-live': 'polite' });
    const frage = (s, tag = 'button') => el('div', {}, satz('h4', s.frage), el('div', { class: 'lz-wahl' }, s.wahl.map(([t]) => el(tag, { type: 'button', class: 'lz-antippen' }, satz('span', t)))));
    const leer = () => bogen.replaceChildren(...a.schritte.map((_, i) => el('li', {}, el('b', { 'aria-hidden': 'true' }, i + 1))));
    let breite = 0, hoehe = '';
    const schritt = (i, fokus) => {
      const s = a.schritte[i], dran = s ? frage(s) : el('div', { class: 'lz-ende' }, el('p', { class: 'bl-stempel', 'aria-hidden': 'true' }, 'Gelöst'), el('h4', {}, 'Dein Blatt ist voll'),
        el('p', {}, 'Was sonst noch sitzen muss, steht auf dem Lernzettel zu dieser Vorlesung.'),
        el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', type: 'button', onclick: danach }, 'Lernzettel ansehen'), el('button', { class: 'bl-textknopf', type: 'button', onclick: () => { leer(); schritt(0, true); } }, 'Nochmal von vorn')));
      tipp.classList.toggle('neu', i > 0);
      tipp.style.minHeight = s ? hoehe : '';  // am Ende rückt das volle Blatt nach oben
      tipp.replaceChildren(dran);
      if (fokus) mitFokus(dran.querySelector('h4'));
      dran.querySelectorAll('.lz-antippen').forEach((k, j) => k.onclick = () => {
        const warum = s.wahl[j][1];
        k.disabled = true; k.classList.add(warum ? 'nein' : 'ja');
        if (warum) { k.append(satz('small', warum)); return mitFokus(k.parentElement); }  // ein gesperrter Knopf verliert den Fokus
        dran.querySelectorAll('.lz-antippen').forEach(x => { x.disabled = true; });
        navigator.vibrate?.(12);
        BetaSerie.melden('frage');
        bogen.children[i].replaceChildren(el('b', {}, s.zeile[0]), satz('span', s.zeile[1], 'lz-eintrag'));
        setTimeout(() => k.isConnected && schritt(i + 1, true), 900);
      });
    };
    // So hoch wie der längste Schritt: Die Antworten liegen immer am selben Platz, das Blatt darunter springt nicht
    new ResizeObserver(([e]) => {
      if (e.contentRect.width === breite) return;
      breite = e.contentRect.width;
      hoehe = Math.max(...a.schritte.map(s => { const p = el('div', { class: 'lz-probe', 'aria-hidden': 'true' }, frage(s, 'div')); tipp.append(p); const h = p.offsetHeight; p.remove(); return h; })) + 'px';
      if (tipp.querySelector('.lz-wahl')) tipp.style.minHeight = hoehe;
    }).observe(tipp);
    leer(); schritt(0);
    return el('section', { class: 'lz-aufgabe', 'aria-label': 'Aufgabe zum Antippen' }, el('h3', {}, a.titel), satz('p', a.text, 'lz-angabe'), tipp, bogen);
  }

  /* ---------- Das Blatt: je Zeile Name, Formel, ausgerechnet am selben Beispiel, Falle. Abgedeckt bleibt nur der Name ---------- */
  const zeilen = z => [z.beispiel && satz('p', `**Beispiel:** ${z.beispiel}`, 'lz-beispiel'), el('ol', { class: 'lz-zeilen' }, z.zeilen.map((x, i) => el('li', { style: `--i:${Math.min(i, 9)}` }, satz('h4', x.name),
    el('div', { class: 'lz-inhalt' }, x.formel && formelTafel(x.formel, 'lz-formel'), satz('p', x.merke, 'lz-merke'), satz('p', `**Falle:** ${x.falle}`, 'lz-falle'),
      el('button', { class: 'lz-decke', type: 'button', onclick: e => { const li = e.currentTarget.closest('li'); li.classList.add('offen'); mitFokus(li); } }, 'Aufdecken')))))];
  const abdecken = wo => el('button', { class: 'bl-textknopf', type: 'button', 'aria-pressed': 'false', onclick: e => {
    const zu = wo.classList.toggle('lz-zu');
    wo.querySelectorAll('.lz-zeilen .offen').forEach(li => li.classList.remove('offen'));
    e.currentTarget.setAttribute('aria-pressed', zu); e.currentTarget.textContent = zu ? 'Alles aufdecken' : 'Abdecken und abfragen';
  } }, 'Abdecken und abfragen');

  zettelDazu = (f, tag, sektion) => {  // in der Ausgabe: Gibt es nichts, bleibt sie, wie sie war
    const ueben = sektion.querySelector('#teil-ueben .rubrik'), nach = sektion.querySelector('#teil-nachschlagen .zeilen'), platz = el('div', { class: 'lz-platz' });
    if (!ueben || !nach || sektion.querySelector('.lz-platz')) return;
    ueben.after(platz);
    const zeigen = kommt => {
      if (!platz.isConnected) return;  // inzwischen ist eine andere Ausgabe offen, und ihre Übungen gehören nicht hierher
      const z = DA[f]?.[tag];
      platz.replaceChildren(z?.aufgabe ? aufgabe(z.aufgabe, () => { const d = nach.querySelector('#teil-zettel'); d.open = true; d.scrollIntoView({ block: 'start' }); mitFokus(d); })
        : kommt.length > 0 && el('p', { class: 'meta' }, 'Zu dieser Vorlesung entsteht gerade eine Aufgabe zum Antippen. In etwa zwei Minuten steht sie hier.'));
      if (!z) return;
      const blatt = el('div', { class: 'lz-blatt' });
      blatt.append(abdecken(blatt), ...zeilen(z.zettel).filter(Boolean));
      nach.prepend(el('details', { class: 'liste', id: 'teil-zettel' }, el('summary', {}, 'Lernzettel zu dieser Vorlesung'), el('div', { class: 'liste-in' }, blatt)),
        // Die alten Aufgaben ohne Antippen und die Formeln treten einen Schritt zurück, außer jemand hat sie gerade offen
        ...z.aufgabe ? [...sektion.querySelectorAll('#teil-uebungen, #teil-formeln')].filter(d => !d.open) : []);
      formelPassen(blatt);
    };
    wartenAuf(f, [tag], platz, zeigen).catch(() => zeigen([]));  // ohne Netz: was von vorhin da ist
  };

  /* ---------- Die Fachseite: alle Vorlesungen untereinander. vos: [{ tag, name, titel }] in der Reihenfolge des Kurses ---------- */
  zettelSeite = (f, vos) => {
    const seite = el('div', { class: 'lz-seite' }), blaetter = el('div'), meldung = el('p', { class: 'meta', role: 'status' }), nichts = el('p', { class: 'meta', hidden: true }), DRIN = {};
    const suche = el('input', { type: 'search', class: 'fu-suche', placeholder: 'Im Lernzettel suchen', 'aria-label': 'Im Lernzettel suchen', oninput: () => filtern() });
    const filtern = () => {
      const w = suche.value.toLowerCase().split(/\s+/).filter(Boolean);
      for (const li of blaetter.querySelectorAll('.lz-zeilen > li')) li.hidden = !w.every(x => li.textContent.toLowerCase().includes(x));
      for (const b of blaetter.children) b.hidden = !!w.length && !b.querySelector('li:not([hidden])');
      nichts.hidden = !w.length || !!blaetter.querySelector('li:not([hidden])');
      nichts.textContent = `Auf keinem Lernzettel steht „${suche.value.trim()}“.`;
    };
    const zeigen = kommt => {
      for (const v of vos) {
        const z = DA[f]?.[v.tag];
        if (!z || DRIN[v.tag]) continue;
        const b = DRIN[v.tag] = el('section', { class: 'lz-blatt' }, el('header', {}, el('h2', {}, el('span', {}, v.name), ' ', v.titel), el('a', { class: 'meta', href: `#/${enc(f)}/${v.tag}` }, 'Ganze Ausgabe')), ...zeilen(z.zettel).filter(Boolean));
        const danach = vos.slice(vos.indexOf(v) + 1).map(x => DRIN[x.tag]).find(Boolean);
        blaetter.insertBefore(b, danach || null);
        formelPassen(b);
      }
      const fehlt = vos.filter(v => DA[f]?.[v.tag] === undefined).length, da = blaetter.children.length;
      meldung.textContent = kommt.length ? `${da ? `${da} von ${da + kommt.length} Lernzetteln sind fertig` : `${kommt.length === 1 ? 'Der erste Lernzettel wird' : `${kommt.length} Lernzettel werden`} gerade geschrieben und nachgerechnet`}. Das dauert ein paar Minuten, du musst nicht warten.`
        : fehlt ? `${da ? `Zu ${fehlt} ${fehlt === 1 ? 'Vorlesung' : 'Vorlesungen'} fehlt noch einer` : 'Noch gibt es keinen Lernzettel'}. Der Lernhelfer versucht es später noch einmal.` : '';
      if (suche.value) filtern();
    };
    const los = () => { meldung.textContent = 'Lernzettel werden geholt …'; wartenAuf(f, vos.map(v => v.tag), seite, zeigen).catch(e => meldung.replaceChildren(...ladeFehler(e, los))); };
    seite.append(el('div', { class: 'fu-werkzeug' }, suche, abdecken(blaetter)), meldung, nichts, blaetter);
    los();
    formelnZahl(f).then(n => {  // was hier früher allein stand: jede Formel mit Herleitung und eigenen Aufgaben
      if (n !== 0) seite.append(el('details', { class: 'liste lz-formeln', ontoggle: e => { if (e.target.open && !e.target.querySelector('.fx-blatt')) e.target.append(formelnBlatt(f)); } }, el('summary', {}, n === 1 ? 'Die Formel einzeln' : `Alle ${n ?? ''} Formeln einzeln`.replace('  ', ' '))));
    });
    return seite;
  };
})();
