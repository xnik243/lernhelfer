/* Beta: Formeln (#/formeln). Ein Formelblatt je Fach, gesammelt aus allen Wochenausgaben: aus dem Teil „Formeln Schritt für Schritt“
   (wann man sie braucht, Zeichen, Umstellen, Beispiel, typische Fehler) und, wo er fehlt, aus den abgesetzten Formeln der Zusammenfassung.
   Jede Formel hat eine eigene Seite mit „Jetzt du“: Aufgabe mit neuen Zahlen von der KI, eigener Rechenweg, Rückfragen. Ohne Frage keine Kosten. */
let formelnZeigen = async () => {};
if (GETRENNT) (() => {
  const enc = encodeURIComponent, BLATT = {};  // Fach + Stand der Ausgaben → Promise der Formeln in Kursreihenfolge
  const norm = s => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const ABGESETZT = /\\\[([\s\S]+?)\\\]/;
  const ZURUECK = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12.2c-4.6.2-9.3.2-14.2-.1M10.4 6.6c-1.9 1.9-3.6 3.6-5.4 5.6 1.8 1.8 3.6 3.6 5.3 5.5"/></svg>';
  const zeichen = html => Object.assign(document.createElement('span'), { innerHTML: html }).firstElementChild;  // nur feste Zeichnungen
  const tafel = (tex, klasse) => markdown(el('div', { class: klasse }), `\\[${tex}\\]`);
  const text = (s, klasse = 'text') => { const k = markdown(el('div', { class: klasse }), s); bilder(k); return k; };
  let suche = '', zuletzt = '';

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
    const z = zeichenListe(s), sec = el('section', { class: 'fx-teil' }, el('h2', {}, z || ausFormeln ? 'Was die Zeichen bedeuten' : 'Aus der Zusammenfassung'));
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
    return el('section', { class: 'fx-teil' }, el('h2', {}, 'Umstellen'),
      liste.length > 1 && el('div', { class: 'fx-wege', role: 'group', 'aria-label': 'Wonach umstellen' }, knoepfe), inhalt);
  }
  const teil = (titel, s, klasse = '') => el('section', { class: `fx-teil ${klasse}` }, el('h2', {}, titel), text(s));

  const kopf = (f, faecher, ...rest) => el('header', { class: 'ausgabe-kopf fx-kopf' }, el('h1', {}, 'Formeln'),
    faecher.length > 1 && el('nav', { class: 'fx-faecher', 'aria-label': 'Fach' }, faecher.map(x =>
      el('a', { href: `#/formeln/${enc(x)}`, 'aria-current': x === f ? 'page' : null }, el('span', { class: 'punkt', 'data-fach': x, 'aria-hidden': 'true' }), x))), ...rest);

  function blatt(s, f, faecher, liste) {
    const decke = merk('fx-decke') === '1', eintraege = [], gruppen = new Map();
    for (const e of liste) gruppen.set(e.datum, [...gruppen.get(e.datum) || [], e]);
    const leer = el('p', { class: 'meta', hidden: true });
    const filtern = () => {
      const w = norm(suche).split(' ').filter(Boolean);
      for (const [n, t] of eintraege) n.hidden = !w.every(x => t.includes(x));
      for (const g of s.querySelectorAll('.fx-gruppe')) g.hidden = !g.querySelector('.fx-formel:not([hidden])');
      leer.hidden = !!s.querySelector('.fx-formel:not([hidden])');
      leer.textContent = `Keine Formel passt zu „${suche}“.`;
    };
    const eintrag = e => {
      const tex = tafel(e.tex, 'fx-tex'), n = el('article', { class: 'fx-formel' }, el('a', { href: `#/formeln/${enc(f)}/${enc(e.id)}` }, e.titel), tex);
      if (decke) { tex.hidden = true; tex.before(el('button', { type: 'button', class: 'fx-decke', onclick: ev => { ev.currentTarget.remove(); tex.hidden = false; } }, 'Wie lautet sie? Antippen zum Aufdecken')); }
      eintraege.push([n, norm(`${e.titel} ${e.wann} ${e.tex}`)]);
      return n;
    };
    s.replaceChildren(...[kopf(f, faecher),
      el('div', { class: 'fx-werkzeug' },
        el('input', { type: 'search', name: 'formel-suche', value: suche, placeholder: 'Formel suchen, z. B. Elastizität', 'aria-label': 'Formel suchen', oninput: e => { suche = e.target.value; filtern(); } }),
        el('label', { class: 'haken' }, el('input', { type: 'checkbox', checked: decke, onchange: e => { merk('fx-decke', e.target.checked ? '1' : null); blatt(s, f, faecher, liste); } }), 'Formeln abdecken'),
        el('p', { class: 'meta' }, `${liste.length} ${liste.length === 1 ? 'Formel' : 'Formeln'} aus ${gruppen.size} ${gruppen.size === 1 ? 'Ausgabe' : 'Ausgaben'}`)),
      !liste.length && el('p', { class: 'meta' }, `In deinen ${f}-Ausgaben steht noch keine Formel.`), leer,
      [...gruppen].map(([d, l]) => el('section', { class: 'fx-gruppe' },
        el('div', { class: 'fx-gruppe-kopf' }, el('h2', {}, l[0].schlagzeile || `Ausgabe vom ${kurz(d)}`),
          el('a', { class: 'meta', href: `#/${enc(f)}/${d}` }, `Ausgabe ${kurz(d)}`)),
        el('div', { class: 'fx-blatt' }, l.map(eintrag))))].flat().filter(Boolean));
    if (suche) filtern();
  }

  function seite(s, f, faecher, e, liste) {
    const i = liste.indexOf(e), vor = liste[i - 1], nach = liste[i + 1];
    const um = e.teile.filter(t => /^umstell/i.test(t.was)), bsp = e.teile.filter(t => /beispiel/i.test(t.was)), sonst = e.teile.filter(t => !um.includes(t) && !bsp.includes(t));
    const kontext = async () => `Du bist Lerncoach für das Fach ${f} (${studium()}). Heute ist ${TAG}. Auf dieser Seite geht es um eine einzige Formel aus der Vorlesung: „${e.titel}“.
So arbeitest du:
- Bittet die Person um eine Aufgabe: Stell genau eine Übungsaufgabe in Prüfungsform zu dieser Formel, mit anderen Zahlen als im Auszug unten, ohne Lösung. Schließ mit dem Satz „Schick mir deinen Rechenweg.“
- Schickt die Person einen Rechenweg oder ein Ergebnis: Rechne selbst sorgfältig nach. Sag zuerst klar, ob das Ergebnis stimmt. Ist etwas falsch, zeig die erste falsche Stelle und gib einen Hinweis für den nächsten Schritt, statt alles vorzurechnen. Die ganze Lösung nur, wenn sie danach fragt.
- Sonst: Erklär knapp und anschaulich, passend zur Vorlesung.
Stütze dich auf den Auszug aus der Wochenausgabe. Steht etwas nicht darin, sag das ehrlich.
Antworte auf Deutsch, kurz, mit Dezimalkomma. Formeln in LaTeX zwischen \\( und \\), abgesetzt zwischen \\[ und \\].

=== AUSZUG AUS DER WOCHENAUSGABE vom ${e.datum} ===
${e.roh}`;
    const nachbar = (x, wohin) => x ? el('a', { href: `#/formeln/${enc(f)}/${enc(x.id)}`, rel: wohin === 'Vorige' ? 'prev' : 'next' }, el('span', { class: 'meta' }, `${wohin} Formel`), x.titel) : el('span');
    s.replaceChildren(
      el('header', { class: 'ausgabe-kopf fx-kopf fx-kopf-seite' },
        el('a', { class: 'fx-zurueck', href: `#/formeln/${enc(f)}` }, zeichen(ZURUECK), `Alle Formeln in ${f}`),
        el('h1', { id: 'fx-titel' }, e.titel),
        el('p', { class: 'meta' }, el('a', { href: `#/${enc(f)}/${e.datum}` }, `Aus der Ausgabe ${kurz(e.datum)}`), e.folie && ` · Folie: ${e.folie}`)),
      el('div', { class: 'fx-seite' },
        el('article', { class: 'fx-lesen', 'aria-labelledby': 'fx-titel' },
          e.wann && text(e.wann, 'text fx-wann'),
          tafel(e.tex, 'fx-tafel'),
          e.zeichen && zeichenTeil(e.zeichen, e.quelle === 'formeln'),
          um.length > 0 && umstellen(um),
          bsp.map(t => teil('Beispiel', t.text, 'fx-beispiel')),
          sonst.map(t => teil(t.was, t.text, /fehler/i.test(t.was) ? 'fx-fehler' : ''))),
        el('aside', { class: 'fx-jetzt', 'aria-labelledby': 'fx-jetzt-kopf' },
          el('h2', { id: 'fx-jetzt-kopf' }, 'Jetzt du'),
          el('p', { class: 'klein' }, 'Hol dir eine Aufgabe mit neuen Zahlen, rechne sie und schick deinen Rechenweg. Die KI sagt dir, ob es stimmt, und zeigt dir die Stelle, an der es hakt.'),
          chat(`formel:${f}:${e.id}`, kontext, { platzhalter: 'Dein Rechenweg, dein Ergebnis oder eine Frage …', knopf: 'Abschicken',
            vorschlaege: ['Gib mir eine Aufgabe dazu', 'Erklär sie mir an einem Alltagsbeispiel', 'Woran erkenne ich, dass ich sie brauche?'],
            loeschen: 'Aufgaben und Antworten zu dieser Formel löschen?' }))),
      el('nav', { class: 'fx-nachbarn', 'aria-label': 'Weitere Formeln' }, nachbar(vor, 'Vorige'), nachbar(nach, 'Nächste')));
  }

  formelnZeigen = async () => {
    const s = $('formeln'), ort = location.hash, [, , f0, id] = ort.split('/').map(decodeURIComponent);
    const faecher = Object.keys(R).filter(x => R[x].ausgaben.length);
    const f = faecher.includes(f0) ? f0 : faecher.find(x => x === merk('fx-fach')) || faecher.find(x => /vwl|mathe/i.test(x)) || faecher[0];
    if (ort !== zuletzt) scrollTo(0, 0);
    zuletzt = ort;
    if (!f) return s.replaceChildren(kopf(f, faecher), el('p', { class: 'meta' }, 'Sobald deine Fächer Wochenausgaben haben, stehen ihre Formeln hier.'));
    merk('fx-fach', f);
    const schluessel = f + ':' + R[f].ausgaben.map(a => a.sha).join();
    if (!BLATT[schluessel]) s.replaceChildren(kopf(f, faecher), el('p', { class: 'meta' }, `Formeln aus ${R[f].ausgaben.length} Ausgaben werden gesammelt …`));
    let liste;
    try { liste = await (BLATT[schluessel] ??= sammeln(f).catch(err => { delete BLATT[schluessel]; throw err; })); }
    catch (err) { if (location.hash === ort) s.replaceChildren(kopf(f, faecher), el('p', { class: 'meta' }, `Die Ausgaben konnten nicht geladen werden (${err.message}). Bitte neu laden.`)); return; }
    if (location.hash !== ort) return;  // inzwischen woanders hin
    const e = id && liste.find(x => x.id === id);
    if (e) seite(s, f, faecher, e, liste); else blatt(s, f, faecher, liste);
  };
})();
