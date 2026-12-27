/* Beta: Formeln, ein Reiter auf jeder Fachseite (#/Fach/formeln). Ein Formelblatt je Fach, gesammelt aus allen Wochenausgaben: aus dem Teil „Formeln Schritt für Schritt“
   (wann man sie braucht, Zeichen, Umstellen, Beispiel, typische Fehler) und, wo er fehlt, aus den abgesetzten Formeln der Zusammenfassung.
   Jedes Feld öffnet die große Ansicht mit „Jetzt du“: Aufgabe mit neuen Zahlen von der KI, eigener Rechenweg, Rückfragen. Ohne Frage keine Kosten. */
let formelnBlatt = () => null, formelnZahl = async () => 0, formelTafel = () => null, formelPassen = () => {};  // Tafel: eine Formel, die nie breiter wird als ihr Platz; passen: worin sie liegt
if (GETRENNT) (() => {
  const enc = encodeURIComponent, BLATT = {};  // Fach + Stand der Ausgaben → Promise der Formeln in Kursreihenfolge
  const norm = s => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const ABGESETZT = /\\\[([\s\S]+?)\\\]/;
  const LUPE = '<svg class="ic fx-lupe" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.3 4.7c1.8-.1 3.4 0 5.1-.1-.1 1.7 0 3.4-.1 5.2M19.2 4.9 13.8 10.2M9.7 19.3c-1.8.1-3.4 0-5.1.1.1-1.7 0-3.4.1-5.2M4.8 19.1l5.4-5.3"/></svg>';
  const ZU = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.8 5.6c4.2 4.3 8.4 8.6 12.6 12.9M18.3 5.9C14.1 10 9.9 14.2 5.7 18.4"/></svg>';
  const zeichen = html => Object.assign(document.createElement('span'), { innerHTML: html }).firstElementChild;  // nur feste Zeichnungen
  const text = (s, klasse = 'text') => { const k = markdown(el('div', { class: klasse }), s); bilder(k); return k; };
  const suche = {};  // je Fach

  // Ein ###-Teil → Formel. Vor der ersten Marke („**Umstellen:**“, in VWL mit „- “ davor) stehen Anlass, Formel und Zeichen
  function formel(kopf, body, a, nr, quelle) {
    const m = body.match(ABGESETZT);
    if (!m || !/[a-z]/i.test(m[1].replace(/\\[a-z]+/gi, ''))) return null;  // nur Zahlen: ein Rechenbeispiel, keine Formel
    const marken = [...body.matchAll(/^(?:- )?\*\*([^*\n]{2,40}?):\*\*[ \t]*/gm)], vorne = body.slice(0, marken[0]?.index ?? body.length), i = vorne.indexOf(m[0]);
    return { titel: kopf.trim(), tex: m[1].trim(), datum: a.datum, schlagzeile: a.schlagzeile, nr, quelle,
      wann: (i < 0 ? vorne : vorne.slice(0, i)).trim().replace(/\s*(?:Die Formel|Die Regel|Sie|Er|Es) lautet:?$/i, ''),
      zeichen: i < 0 ? '' : vorne.slice(i + m[0].length).trim(),
      teile: marken.map((x, j) => ({ was: x[1].trim(), text: body.slice(x.index + x[0].length, marken[j + 1]?.index ?? body.length).trim() })),
      roh: `### ${kopf.trim()}\n${body}` };
  }
  async function sammeln(f) {
    const ausgaben = await Promise.all(R[f].ausgaben.map(x => ausgabe(f, x.datum))), je = new Map();  // neueste zuerst: bei gleichem Titel gewinnt die neueste
    for (const a of ausgaben) {
      const eigen = abschnitt(a, 'formeln'), quelle = eigen ? 'formeln' : 'zusammenfassung';
      (eigen || abschnitt(a, 'zusammenfassung')).split(/^### /m).slice(1).forEach((t, nr) => {
        const [kopf, ...z] = t.split('\n');
        let body = z.join('\n'), folie;
        if (!eigen) body = body.split(/^#### /m)[0];  // Lernteil der Zusammenfassung: ohne Check-Frage
        body = body.replace(/^\*Quelle:\s*(.+?)\*[ \t]*$/m, (_, q) => { folie = q; return ''; });  // Folienangabe gehört in die Kopfzeile
        const e = formel(kopf, body.trim(), a, nr, quelle), k = e && norm(e.titel), alt = je.get(k);
        if (e && (!alt || quelle === 'formeln' && alt.quelle !== 'formeln')) je.set(k, { ...e, folie });
      });
    }
    const liste = [...je.values()].sort((a, b) => a.datum.localeCompare(b.datum) || a.nr - b.nr), ids = new Set();
    for (const e of liste) {
      const basis = norm(e.titel).replace(/ /g, '-').slice(0, 60) || 'formel';
      let id = basis;
      for (let n = 2; ids.has(id); n++) id = `${basis}-${n}`;
      ids.add(id); e.id = id;
    }
    return liste;
  }

  // „\(P_x\) ist der Preis …, \(x\) ist die Menge … und \(M\) ist …“ oder „Dabei ist \(x\) die …, \(C\) die …“ → [[Zeichen, Bedeutung]]
  function zeichenListe(s) {
    const mathe = [], t = s.replace(/\\\(([\s\S]+?)\\\)/g, (_, x) => `\u0001${mathe.push(x) - 1}\u0001`);
    const zurueck = x => x.replace(/\u0001(\d+)\u0001/g, (_, i) => `\\(${mathe[i]}\\)`), start = t.indexOf('\u0001');
    // Stichpunkte: „- \(Q_1, Q_2\): Mengen …“, „- \(t\) ist die Steuer …“, „- \(x\) ist die Menge … und \(P_x\) ist ihr Preis …“
    const eintrag = x => x.match(/^((?:\u0001\d+\u0001(?:\s*,\s*(?=\u0001))?)+)(?:\s*:|\s+(?:ist|sind|steht für|stehen für|bezeichnet|bezeichnen|meint)\s)\s*(\S[\s\S]*)$/);
    const punkt = z => {
      const k = z.match(/^[-*]\s+(\u0001[\s\S]+)$/)?.[1], teile = k?.split(/,?\s+(?:und|sowie)\s+(?=\u0001)|,\s*(?=\u0001)/).map(eintrag);
      return !k ? null : teile.every(Boolean) ? teile : eintrag(k) && [eintrag(k)];
    };
    const zeilen = t.split('\n'), punkte = zeilen.map(punkt);
    if (punkte.some(Boolean)) return { liste: punkte.flat().filter(Boolean).map(x => [[...x[1].matchAll(/\u0001(\d+)\u0001/g)].map(y => mathe[y[1]]).join(',\\ '), zurueck(x[2].trim())]),
      rest: zurueck(zeilen.filter((_, i) => !punkte[i]).join('\n').trim()) };
    if (start < 0 || !/^((dabei|hier(bei)?|darin|wobei)\s+(ist|sind|bezeichnet|steht)\s*)?$/i.test(t.slice(0, start).trim())) return null;
    const ende = t.slice(start).search(/\.(\s|$)/), satz = ende < 0 ? t.slice(start) : t.slice(start, start + ende);
    const liste = satz.split(/,\s*(?=\u0001)|\s+(?:und|sowie)\s+(?=\u0001)/).map(x => x.match(/^\u0001(\d+)\u0001\s+(?:ist|sind|steht für|bezeichnet|meint)?\s*([\s\S]+)$/));
    if (liste.length < 2 || liste.some(x => !x || x[2].length > 220)) return null;
    return { liste: liste.map(x => [mathe[x[1]], zurueck(x[2].trim())]), rest: ende < 0 ? '' : zurueck(t.slice(start + ende + 1).trim()) };
  }
  function zeichenTeil(s, ausFormeln) {
    const z = zeichenListe(s), sec = el('section', { class: 'fx-teil' }, el('h3', {}, z || ausFormeln ? 'Was die Zeichen bedeuten' : 'Aus der Zusammenfassung'));
    if (!z) return sec.append(text(s)), sec;
    sec.append(el('dl', { class: 'fx-zeichen' }, z.liste.map(([x, d]) => [el('dt', {}, formelSpan(x)), markdown(el('dd', {}), d, true)])), z.rest && text(z.rest));
    return sec;
  }
  // Mehrere Umstellungen: wählen, wonach. Ziel = linke Seite der letzten Zeile im aligned-Block, sonst „nach \(y\)“ im Text
  function umstellen(liste) {
    const ziel = t => {
      const z = t.text.match(/\\begin\{aligned\}([\s\S]*?)\\end\{aligned\}/)?.[1].split('\\\\').map(r => r.split('&')[0].trim()).filter(Boolean).at(-1);
      return z && z.length <= 16 ? z : t.text.match(/nach\s+\\\((.{1,16}?)\\\)/)?.[1];
    };
    const inhalt = el('div', { class: 'fx-weg' }), waehle = i => {
      knoepfe.forEach((k, j) => k.setAttribute('aria-pressed', String(i === j)));
      inhalt.replaceChildren(text(liste[i].text));
    };
    const knoepfe = liste.map((t, i) => { const z = ziel(t); return el('button', { type: 'button', onclick: () => waehle(i) }, z ? ['nach ', formelSpan(z)] : `Weg ${i + 1}`); });
    waehle(0);
    return el('section', { class: 'fx-teil' }, el('h3', {}, 'Umstellen'),
      liste.length > 1 && el('div', { class: 'fx-wege', role: 'group', 'aria-label': 'Wonach umstellen' }, knoepfe), inhalt);
  }
  const teil = (titel, s, klasse = '') => el('section', { class: `fx-teil ${klasse}` }, el('h3', {}, titel), text(s));

  // Formeln scrollen nie. Passt eine nicht in die Breite, kommt sie an ihren Trennstellen in mehrere Zeilen
  // („KR = … ,\qquad PR = …“ untereinander, „⇒ …“ in die nächste Zeile); was dann noch zu breit ist, wird kleiner gesetzt.
  const umbrueche = tex => {
    if (/\\begin\{/.test(tex)) return [tex];
    const teile = [], RAND = /^(?:[,;]\s*\\q?quad|\\qquad)(?![a-zA-Z])|^\\quad(?=\s*\\(?:Rightarrow|Longrightarrow|Leftrightarrow|Longleftrightarrow|iff|implies|text\{))|^(?=\\(?:Rightarrow|Longrightarrow|Leftrightarrow|Longleftrightarrow|iff|implies)(?![a-zA-Z]))/;
    let tiefe = 0, start = 0;
    for (let i = 0; i < tex.length; i++) {
      const rest = tex.slice(i), m = !tiefe && /^[,;\\]/.test(rest) && rest.match(RAND);
      if (m && (m[0] || i > start)) {  // leerer Treffer: vor dem Pfeil trennen, der Pfeil beginnt die nächste Zeile
        teile.push(tex.slice(start, i)); start = i + m[0].length;
        if (m[0]) { i = start - 1; continue; }
      }
      if (tex[i] === '{' || rest.startsWith('\\left')) tiefe++;
      else if ((tex[i] === '}' || rest.startsWith('\\right')) && tiefe) tiefe--;
      else if (tex[i] === '\\') i++;  // \{ \} \, … überspringen
    }
    teile.push(tex.slice(start));
    return teile.map(t => t.trim()).filter(Boolean);
  };
  const schrumpfe = wurzel => {
    for (const m of wurzel.querySelectorAll('math[display="block"]')) {
      if (!m.clientWidth) continue;  // gerade ausgefiltert oder zu
      m.style.fontSize = '';
      const basis = parseFloat(getComputedStyle(m).fontSize);
      for (let n = 0, f = 1; n < 3 && m.scrollWidth > m.clientWidth + 1 && f > 0.4; n++) {  // Pfeile und Klammern wachsen nicht linear mit: nachmessen
        f = Math.max(0.4, f * m.clientWidth / m.scrollWidth * 0.97);
        m.style.fontSize = `${f * basis}px`;
      }
    }
  };
  const setze = (n, zeilen) => { markdown(n, zeilen.map(t => `\\[${t}\\]`).join('\n\n')); n.dataset.zeilen = zeilen.length; };
  const passe = n => {  // n: Formelfläche mit data-tex
    if (!n.clientWidth) return;
    const teile = umbrueche(n.dataset.tex);
    if (n.dataset.zeilen !== '1') setze(n, [n.dataset.tex]);
    if (teile.length > 1 && [...n.querySelectorAll('math[display="block"]')].some(m => m.scrollWidth > m.clientWidth * 1.1)) setze(n, teile);
    schrumpfe(n);
  };
  const tafel = (tex, klasse, tag = 'div') => { const n = el(tag, { class: klasse, 'data-tex': tex }); setze(n, [tex]); return n; };
  const BREITE = new WeakMap(), passen = new ResizeObserver(es => es.forEach(({ target: g, contentRect: r }) => {
    if (BREITE.get(g) === r.width) return;  // nur bei neuer Breite, sonst ruft sich das selbst wieder auf
    BREITE.set(g, r.width);
    g.querySelectorAll('[data-zeilen]').forEach(passe);
    if (g === dlg) schrumpfe(g);
  }));
  formelTafel = tafel; formelPassen = g => passen.observe(g);
  // Ein Feld je Formel: Titel und Formel, das ganze Feld öffnet die große Ansicht
  const feld = (f, liste, i) => el('button', { type: 'button', class: 'fx-feld', 'data-suche': norm(`${liste[i].titel} ${liste[i].wann} ${liste[i].tex}`),
      'aria-haspopup': 'dialog', onclick: ev => gross(f, liste, i, ev.currentTarget) },
    el('span', { class: 'fx-feld-titel' }, liste[i].titel), tafel(liste[i].tex, 'fx-feld-tex', 'span'),
    el('span', { class: 'fx-feld-frage' }, 'Wie lautet sie?'), zeichen(LUPE));

  function zeigen(s, f, liste) {
    const gruppen = new Map(), leer = el('p', { class: 'meta', hidden: true });
    liste.forEach((e, i) => gruppen.set(e.datum, [...gruppen.get(e.datum) || [], feld(f, liste, i)]));
    const filtern = () => {
      const w = norm(suche[f] || '').split(' ').filter(Boolean);
      for (const n of s.querySelectorAll('.fx-feld')) n.hidden = !w.every(x => n.dataset.suche.includes(x));
      for (const g of s.querySelectorAll('.fx-gruppe')) g.hidden = !g.querySelector('.fx-feld:not([hidden])');
      leer.hidden = !!s.querySelector('.fx-feld:not([hidden])') || !liste.length;
      leer.textContent = `Keine Formel passt zu „${suche[f]}“.`;
      s.querySelectorAll('.fx-feld:not([hidden]) [data-tex]').forEach(passe);
    };
    s.classList.toggle('decke', merk('fx-decke') === '1');
    s.replaceChildren(...[
      liste.length > 0 && el('div', { class: 'fu-werkzeug fx-werkzeug' },
        el('input', { type: 'search', class: 'fu-suche', value: suche[f] || '', placeholder: 'Formel suchen', 'aria-label': 'Formel suchen', oninput: e => { suche[f] = e.target.value; filtern(); } }),
        el('label', { class: 'haken' }, el('input', { type: 'checkbox', checked: merk('fx-decke') === '1', onchange: e => { merk('fx-decke', e.target.checked ? '1' : null); s.classList.toggle('decke', e.target.checked); } }), 'Formeln abdecken')),
      !liste.length && el('p', { class: 'meta' }, `In deinen ${f}-Ausgaben steht noch keine Formel. Sobald eine Ausgabe Formeln erklärt, stehen sie hier.`), leer,
      [...gruppen].map(([d, felder]) => el('section', { class: 'fx-gruppe' },
        el('div', { class: 'fx-gruppe-kopf' }, el('h2', {}, liste.find(e => e.datum === d).schlagzeile || `Ausgabe vom ${kurz(d)}`),
          el('a', { class: 'meta', href: `#/${enc(f)}/${d}` }, `Ausgabe ${kurz(d)}`)),
        el('div', { class: 'fx-felder' }, felder)))].flat().filter(Boolean));
    s.querySelectorAll('.fx-felder').forEach(g => passen.observe(g));
    if (suche[f]) filtern();
  }

  // Große Ansicht: wächst aus dem angetippten Feld. Links erklärt, rechts „Jetzt du“; Zurück (Handy) schließt sie
  let dlg;
  function gross(f, liste, i, von) {
    if (!dlg) {
      dlg = el('dialog', { class: 'fx-gross', 'aria-labelledby': 'fx-titel', onclick: e => { if (e.target === dlg) dlg.close(); },
        onclose: () => { if (history.state?.fx) history.back(); } });
      document.body.append(dlg);
      passen.observe(dlg);
      let wartet = false;  // Antworten im Chat kommen Stück für Stück: einmal pro Bild nachmessen
      new MutationObserver(() => { if (!wartet) { wartet = true; requestAnimationFrame(() => { wartet = false; schrumpfe(dlg.querySelector('.fx-jetzt') || dlg); }); } })
        .observe(dlg, { childList: true, subtree: true });
      addEventListener('popstate', () => dlg.open && dlg.close());
      addEventListener('hashchange', () => dlg.open && dlg.close());  // Link zur Ausgabe angetippt
    }
    inhalt(f, liste, i);
    if (dlg.open) return;
    dlg.showModal();
    dlg.querySelectorAll('[data-tex]').forEach(passe);
    schrumpfe(dlg);
    history.pushState({ fx: 1 }, '');
    const a = von.getBoundingClientRect(), b = dlg.getBoundingClientRect();
    dlg.style.transformOrigin = `${a.left + a.width / 2 - b.left}px ${a.top + a.height / 2 - b.top}px`;
  }

  function inhalt(f, liste, i, fokus) {
    const e = liste[i], um = e.teile.filter(t => /^umstell/i.test(t.was)), bsp = e.teile.filter(t => /beispiel/i.test(t.was)), sonst = e.teile.filter(t => !um.includes(t) && !bsp.includes(t));
    const kontext = async () => `Du bist Lerncoach für das Fach ${f} (${studium()}). Heute ist ${TAG}. Es geht um eine einzige Formel aus der Vorlesung: „${e.titel}“.
So arbeitest du:
- Bittet die Person um eine Aufgabe: Stell genau eine Übungsaufgabe in Prüfungsform zu dieser Formel, mit anderen Zahlen als im Auszug unten, ohne Lösung. Schließ mit dem Satz „Schick mir deinen Rechenweg.“
- Schickt die Person einen Rechenweg oder ein Ergebnis: Rechne selbst sorgfältig nach. Sag zuerst klar, ob das Ergebnis stimmt. Ist etwas falsch, zeig die erste falsche Stelle und gib einen Hinweis für den nächsten Schritt, statt alles vorzurechnen. Die ganze Lösung nur, wenn sie danach fragt.
- Sonst: Erklär knapp und anschaulich, passend zur Vorlesung.
Stütze dich auf den Auszug aus der Wochenausgabe. Steht etwas nicht darin, sag das ehrlich.
Antworte auf Deutsch, kurz, mit Dezimalkomma. Formeln in LaTeX zwischen \\( und \\), abgesetzt zwischen \\[ und \\].

=== AUSZUG AUS DER WOCHENAUSGABE vom ${e.datum} ===
${e.roh}`;
    const nachbar = (j, w) => liste[j] ? el('button', { type: 'button', class: 'fx-nachbar', 'data-w': w, onclick: () => { inhalt(f, liste, j, w); dlg.scrollTo(0, 0); } },
      el('span', { class: 'meta' }, w === 'vor' ? 'Vorige Formel' : 'Nächste Formel'), liste[j].titel) : el('span');
    dlg.replaceChildren(el('div', { class: 'fx-gross-innen' },
      el('header', { class: 'fx-gross-kopf' },
        el('div', {}, el('h2', { id: 'fx-titel' }, e.titel),
          el('p', { class: 'meta' }, el('a', { href: `#/${enc(f)}/${e.datum}` }, `Aus der Ausgabe ${kurz(e.datum)}`), e.folie && ` · Folie: ${e.folie}`)),
        el('button', { type: 'button', class: 'fx-zu', 'aria-label': 'Schließen', autofocus: !fokus, onclick: () => dlg.close() }, zeichen(ZU))),
      el('div', { class: 'fx-seite' },
        el('article', { class: 'fx-lesen', 'aria-labelledby': 'fx-titel' },
          e.wann && text(e.wann, 'text fx-wann'),
          tafel(e.tex, 'fx-tafel'),
          e.zeichen && zeichenTeil(e.zeichen, e.quelle === 'formeln'),
          um.length > 0 && umstellen(um),
          bsp.map(t => teil('Beispiel', t.text, 'fx-beispiel')),
          sonst.map(t => teil(t.was, t.text, /fehler/i.test(t.was) ? 'fx-fehler' : ''))),
        el('aside', { class: 'fx-jetzt', 'aria-labelledby': 'fx-jetzt-kopf' },
          el('h3', { id: 'fx-jetzt-kopf' }, 'Jetzt du'),
          el('p', { class: 'klein' }, 'Hol dir eine Aufgabe mit neuen Zahlen, rechne sie und schick deinen Rechenweg. Die KI sagt dir, ob es stimmt, und zeigt dir die Stelle, an der es hakt.'),
          chat(`formel:${f}:${e.id}`, kontext, { platzhalter: 'Dein Rechenweg, dein Ergebnis oder eine Frage …', knopf: 'Abschicken',
            vorschlaege: ['Gib mir eine Aufgabe dazu', 'Erklär sie mir an einem Alltagsbeispiel', 'Woran erkenne ich, dass ich sie brauche?'],
            loeschen: 'Aufgaben und Antworten zu dieser Formel löschen?' }))),
      el('nav', { class: 'fx-nachbarn', 'aria-label': 'Weitere Formeln' }, nachbar(i - 1, 'vor'), nachbar(i + 1, 'nach'))));
    if (dlg.open) { dlg.querySelectorAll('[data-tex]').forEach(passe); schrumpfe(dlg); }
    if (fokus) (dlg.querySelector(`[data-w="${fokus}"]`) || dlg.querySelector('.fx-zu')).focus();
  }

  const laden = f => { const k = f + ':' + R[f].ausgaben.map(a => a.sha).join(); return BLATT[k] ??= sammeln(f).catch(err => { delete BLATT[k]; throw err; }); };
  formelnZahl = f => laden(f).then(l => l.length, () => null);  // null: nicht zu laden, das Blatt selbst sagt warum
  formelnBlatt = f => {  // der Reiter „Formeln“ auf der Fachseite (#/Fach/formeln)
    const s = el('div', { class: 'fx-blatt' }), los = () => {
      s.replaceChildren(el('p', { class: 'meta' }, 'Formeln werden aus deinen Ausgaben gesammelt …'));
      laden(f).then(l => zeigen(s, f, l), err => s.replaceChildren(...ladeFehler(err, los)));
    };
    los();
    return s;
  };
})();
