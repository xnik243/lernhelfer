/* Beta: Ein Fach öffnet zuerst seine Übersicht – alle Ausgaben nach Vorlesung (VO 1, VO 2 …) oder nach Datum, je mit kurzer Vorschau.
   Übungen, reine PS und Fächer ohne laufenden Stoff bekommen statt Wochenausgaben ihre Einheiten und den Grund. */
let BetaFach;  // was die Prüfungsseite (pruefung.js) mitbenutzt
if (GETRENNT) {
  const altAusgabe = ausgabeZeigen, enc = encodeURIComponent;
  let VOR = null, holt = null, suche = '', suchFach = null;
  const sicht = () => merk('fu-sicht') === 'datum' ? 'datum' : 'vo';
  const vorLaden = async f => {  // Vorschauen aller Ausgaben; neu holen, sobald eine Ausgabe dazukommt. quelle: Daran erkennt einheit(), zu welcher Vorlesung eine gehört
    if (!VOR || R[f].ausgaben.some(a => !VOR[f]?.some(v => v.datum === a.datum))) VOR = (await (holt ||= api('ausgaben-vorschau').catch(() => null).finally(() => { holt = null; })))?.faecher || VOR || {};  // fragen mehrere Fächer zugleich, reicht eine Anfrage
    for (const a of R[f].ausgaben) a.quelle = VOR[f]?.find(v => v.datum === a.datum)?.quelle;
  };
  const altDrucke = drucke;  // auch „Unterlagen“ und die Startseite geben eine Ausgabe in Auftrag: Ohne die Quellen hielte einheit() eine fremde für ihre
  drucke = async (f, ...rest) => { if (!R[f].druckt) await vorLaden(f); return altDrucke(f, ...rest); };
  const info = (f, d) => VOR?.[f]?.find(v => v.datum === d) || { schlagzeile: R[f].cache[d]?.schlagzeile || '', themen: [] };
  const uebung = art => !!art && !['VO', 'PS', 'VU'].includes(art);
  // Warum ein Fach keine Wochenausgaben bekommt: sagt der Server (GRUND), ohne Antwort die Art im Kalender. Der Wunsch des Studenten geht vor (Profil psAusgabe, true oder false, gilt für jedes Fach)
  const keine = (f, art) => PROFIL.psAusgabe?.[f] ? '' : GRUND[f] || (art === 'PS' ? 'ps' : uebung(art) ? 'uebung' : PROFIL.psAusgabe?.[f] === false ? 'aus' : '');
  const WARUM = { ps: 'Hier übst du, zusammengefasst wird die Vorlesung dazu.', uebung: 'Hier lernst du durch Mitmachen, deshalb gibt es keine Wochenausgabe.',
    info: 'Hier geht es um Organisatorisches, nicht um Prüfungsstoff. Deshalb gibt es keine Wochenausgabe.', sammlung: 'Hier liegen Aufgaben und Texte zum Nachschlagen, aber keine Folien, die den Stoff erklären. Deshalb gibt es keine Wochenausgabe.', aus: 'Du hast die Wochenausgaben hier ausgeschaltet.' };
  const psWahl = async (f, an) => {
    PROFIL = { ...PROFIL, psAusgabe: { ...PROFIL.psAusgabe, [f]: an } };
    PROFIL_D.daten = PROFIL;
    try { await PROFIL_D.speichern(); } catch (err) { return status(err.message, true); }
    await standLaden(true);
    zeichne();
  };
  const vorlesung = f => PROFIL.teile?.[f]?.VO || Object.keys(PROFIL.teile || {}).find(s => PROFIL.teile[s].PS === f);  // aufgeteilt: das Fach mit der VO dazu
  const mehrzahl = k => ({ VO: 'Vorlesungen', PS: 'Proseminare', VU: 'Einheiten', Ausgabe: 'Ausgaben' })[k] || 'Einheiten';
  const laden = () => Promise.all([KAL || kalenderLaden().catch(() => {}), STOFF_D.laden().catch(() => {})]);

  // Ausgaben den Terminen zuordnen: eine Ausgabe gehört zur letzten Vorlesung bis zu ihrem Datum oder zu der mit ihren Folien, die neueste Fassung zuerst
  function ordnen(f) {
    const e = einheit(f, HEUTE), tage = e.tage || [], plan = e.eintraege || [], aus = R[f].ausgaben.map(a => a.datum);
    if (!tage.length) return { kuerzel: 'Ausgabe', gruppen: [...aus].reverse().map((d, i) => ({ nr: i + 1, tag: d, ausgaben: [d] })), kommend: [] };
    const zu = d => FACHREGEL?.einheitVon ? FACHREGEL.einheitVon(plan, tage, R[f].ausgaben.find(a => a.datum === d)) : tage.findLastIndex(t => t <= d);
    const alle = tage.map((t, i) => ({ nr: i + 1, tag: t, titel: plan.find(p => p.datum === t)?.titel, ausgaben: aus.filter(d => zu(d) === i) }));
    const vorab = aus.filter(d => zu(d) < 0);
    if (vorab.length) alle.unshift({ nr: 0, tag: vorab.at(-1), ausgaben: vorab });
    return { kuerzel: ['VO', 'PS', 'VU'].includes(e.art) ? e.art : 'Einheit',
      gruppen: alle.filter(g => g.tag < HEUTE || g.ausgaben.length), kommend: alle.filter(g => g.tag >= HEUTE && !g.ausgaben.length) };
  }
  const name = (o, g) => g.nr ? `${o.kuerzel} ${g.nr}` : 'Vorab';
  const stand = (f, d) => { const t = info(f, d).teile || 0, s = new Set(lernStand(f, d)); return { t, n: [...s].filter(i => i < t).length, offen: [...Array(t).keys()].find(i => !s.has(i)) }; };
  const fortschritt = (f, d) => { const s = stand(f, d); return s.t < 2 ? '' : s.n === s.t ? `alle ${s.t} Teile verstanden` : s.n ? `${s.n} von ${s.t} Teilen verstanden` : `${s.t} Teile`; };
  const minuten = (f, d) => info(f, d).minuten && `${info(f, d).minuten} Min.`;

  // Ein Eintrag: links die große Nummer, rechts Datum, Titel, ein bis zwei Sätze Vorschau und die Themen
  const eintrag = ({ klein, gross, href, onclick, titel, text, themen = [], meta, dran, leer, ohne, nach, bild }) =>
    el('li', { class: 'fu-zeile' + (leer ? ' fu-leer' : ''), 'data-suche': [klein, gross, titel, text, ...themen].join(' ').toLowerCase() },
      el(href ? 'a' : 'div', { class: 'fu-eintrag', href, onclick },
        el('span', { class: 'fu-nr' + (dran ? ' fu-dran' : '') }, el('small', {}, klein), ' ', el('b', { class: isNaN(gross) ? 'fu-wort' : null }, String(gross))),
        el('span', { class: 'fu-text' },
          el('span', { class: 'meta' }, meta.filter(Boolean).join(' · ')),
          el('span', { class: 'fu-titel' + (ohne ? ' fu-ohne' : '') }, titel),
          text && el('span', { class: 'fu-vorschau' }, text),
          themen.length > 0 && el('span', { class: 'fu-themen' }, themen.join(' · '))), bild),
      nach && el('div', { class: 'fu-nach' }, nach));

  const filtern = liste => {  // Suche über Titel, Vorschau und Themen; leere Monate verschwinden mit
    const q = suche.trim().toLowerCase();
    liste.querySelectorAll('.fu-zeile').forEach(z => { z.hidden = !!q && !z.dataset.suche.includes(q); });
    liste.querySelectorAll('.fu-monat').forEach(m => { m.hidden = !m.querySelector('.fu-zeile:not([hidden])'); });
    liste.querySelector('.fu-nichts')?.remove();
    if (q && !liste.querySelector('.fu-zeile:not([hidden])')) liste.append(el('p', { class: 'meta fu-nichts' }, `Nichts zu „${suche.trim()}“ gefunden.`));
  };
  const werkzeug = (anzahl, liste, datum) => el('div', { class: 'fu-werkzeug' },
    anzahl >= 6 && el('input', { type: 'search', class: 'fu-suche', placeholder: 'Thema suchen', 'aria-label': 'In diesem Fach suchen', value: suche,
      oninput: e => { suche = e.target.value; filtern(liste); } }),
    datum && el('button', { type: 'button', class: 'vt-filter', 'aria-pressed': String(sicht() === 'datum'), onclick: () => { merk('fu-sicht', sicht() === 'datum' ? null : 'datum'); zeichne(); } }, 'Nach Datum'));
  const kopf = (f, unter, aktion, mehr) => [
    el('a', { class: 'zurueck nur-schmal', href: '#/' }, 'Vorlesungen'),
    el('header', { class: 'seitenkopf fu-kopf' },
      el('div', { 'data-fach': f }, el('div', { class: 'titel-zeile' }, glyph(f), el('h1', {}, f)), el('p', { class: 'unterzeile' }, [artLang(f), ...unter].filter((s, i, l) => s && l.indexOf(s) === i).map(s => el('span', {}, s)))),
      el('div', { class: 'kopf-aktionen' }, aktionenMehr(mehr), aktion))];

  // Reiter unter dem Fachkopf: die Ausgaben zum Lesen, die Lernzettel daraus zum Wiederholen (Adresse aus der Zeit, als dort nur Formeln standen) und alles für die Prüfung (pruefung.js)
  const ohneAusgaben = f => keine(f, einheit(f, HEUTE).art);
  const reiter = (f, hier) => el('nav', { class: 'fu-reiter', 'aria-label': 'Ansicht' }, [['', ohneAusgaben(f) ? 'Mitschriften' : 'Ausgaben'], !ohneAusgaben(f) && ['formeln', 'Lernzettel'], !betaWeg('pruefung') && GRUND[f] !== 'info' && ['pruefung', 'Prüfung'], !betaWeg('klausuren') && GRUND[f] !== 'info' && ['klausuren', 'Klausuren']]
    .filter(Boolean).map(([teil, name]) => el('a', { href: ['pruefung', 'klausuren'].includes(teil) ? `#/${teil}/${enc(f)}` : `#/${enc(f)}${teil && '/' + teil}`, 'aria-current': teil === hier ? 'page' : null }, name)));

  async function uebersicht(f, sektion, zettel) {
    const n = lauf;
    await Promise.all([laden(), vorLaden(f), standLaden()]);
    if (n !== lauf) return;  // inzwischen ist eine Ausgabe oder ein anderes Fach offen
    const e = einheit(f, HEUTE);
    if (keine(f, e.art)) return einheiten(f, sektion, e);
    const r = R[f], o = ordnen(f), vos = sicht() === 'vo' || r.ausgaben.length < 2, mit = o.gruppen.filter(g => g.ausgaben.length);
    if (!o.gruppen.length && !o.kommend.length || !mit.length && r.druckt) {  // die erste entsteht: Dauer, „Sag mir Bescheid“ und bis dahin eine Frage
      await altAusgabe(f, undefined, () => n === lauf);
      if (n === lauf && PROFIL.psAusgabe?.[f]) sektion.append(el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', onclick: () => psWahl(f, false) }, 'Wochenausgaben ausschalten')));
      return;
    }
    let ziel = null;  // Weiterlernen: die neueste Ausgabe mit offenen Teilen, sonst die neueste
    for (const g of [...mit].reverse()) { const s = stand(f, g.ausgaben[0]); if (s.offen != null) { ziel = { g, d: g.ausgaben[0], i: s.offen }; break; } }
    ziel ??= mit.length ? { g: mit.at(-1), d: mit.at(-1).ausgaben[0] } : null;
    const naechste = o.kommend[0], erw = aktuell(f)?.erwartung, ohne = o.gruppen.filter(g => !g.ausgaben.length);
    const zeile = g => {
      const [d, ...weitere] = g.ausgaben, v = d && info(f, d);
      if (!d) return eintrag({ klein: o.kuerzel, gross: g.nr, titel: g.titel || 'Noch keine Zusammenfassung', leer: true, ohne: !g.titel, meta: [kurz(g.tag)],
        nach: el('button', { class: !mit.length && g === ohne.at(-1) ? 'knopf voll' : 'bl-textknopf', type: 'button', disabled: !!r.druckt, onclick: () => drucke(f, g.tag) }, 'Zusammenfassen') });
      return eintrag({ klein: g.nr ? o.kuerzel : '', gross: g.nr || 'Vorab', href: `#/${enc(f)}/${d}`, dran: ziel?.d === d, bild: titelbild(f, d),
        titel: v.schlagzeile || g.titel || `Ausgabe vom ${kurz(d)}`, text: v.vorschau, themen: v.themen,
        meta: [kurz(o.kuerzel === 'Ausgabe' ? d : g.tag), minuten(f, d), fortschritt(f, d)],
        nach: weitere.length > 0 && el('p', { class: 'meta' }, weitere.length === 1 ? 'Ältere Fassung: ' : 'Ältere Fassungen: ',
          weitere.map((x, i) => [i ? ', ' : '', el('a', { href: `#/${enc(f)}/${x}` }, `vom ${kurz(x)}`)])) });
    };
    const liste = el('div', { class: 'fu-liste' });
    if (vos) {
      liste.append(el('ol', { class: 'fu-ol' }, o.gruppen.map(zeile),
        naechste && eintrag({ klein: o.kuerzel, gross: naechste.nr, leer: true, titel: naechste.titel || 'Kommt nach dem Termin',
          meta: [naechste.tag === HEUTE ? 'Heute' : kurz(naechste.tag), 'als Nächstes'] })),
        o.kommend.length > 1 && el('p', { class: 'meta fu-rest' }, `Danach noch ${o.kommend.length - 1} ${o.kommend.length === 2 ? o.kuerzel : mehrzahl(o.kuerzel)} bis ${kurz(o.kommend.at(-1).tag)}`));
    } else {
      const gruppeVon = d => o.gruppen.find(g => g.ausgaben.includes(d));
      const monate = new Map();
      for (const a of r.ausgaben) monate.set(a.datum.slice(0, 7), [...monate.get(a.datum.slice(0, 7)) || [], a.datum]);
      for (const [m, tage] of monate) liste.append(el('section', { class: 'fu-monat' }, el('h2', {}, datum(m + '-15', { month: 'long', year: 'numeric' })),
        el('ol', { class: 'fu-ol' }, tage.map(d => { const v = info(f, d), g = gruppeVon(d); return eintrag({ klein: datum(d, { weekday: 'short' }), gross: +d.slice(8), href: `#/${enc(f)}/${d}`,
          dran: ziel?.d === d, bild: titelbild(f, d), titel: v.schlagzeile || `Ausgabe vom ${kurz(d)}`, text: v.vorschau, themen: v.themen,
          meta: [g && o.kuerzel !== 'Ausgabe' && name(o, g), g && g.ausgaben[0] !== d && 'ältere Fassung', minuten(f, d), fortschritt(f, d)] }); }))));
    }
    sektion.replaceChildren(...[
      ...kopf(f, [o.kuerzel === 'Ausgabe' ? `${mit.length} ${mit.length === 1 ? 'Ausgabe' : 'Ausgaben'}` : `${mit.filter(g => g.nr).length} von ${o.gruppen.filter(g => g.nr).length} ${mehrzahl(o.kuerzel)} zusammengefasst`,
        naechste && `Nächste ${o.kuerzel} ${naechste.tag === HEUTE ? 'heute' : kurz(naechste.tag)}`, erw?.datum >= HEUTE && (/\d{1,2}\.\d{1,2}\./.test(erw.was) ? erw.was : `${erw.was} ${kurz(erw.datum)}`)],
        ziel && el('a', { class: 'knopf voll', href: `#/${enc(f)}/${ziel.d}`, onclick: () => { if (ziel.i != null) LERN_ZIEL = { key: `${f}/${ziel.d}`, i: ziel.i }; } },
          `${ziel.i != null ? 'Weiterlernen' : 'Wiederholen'} · ${name(o, ziel.g)}`),
        [GETRENNT && ['Mitschrift öffnen', `#/notizen/${enc(f)}`], ['Unterlagen', `#/unterlagen/${enc(f)}`],
          PROFIL.psAusgabe?.[f] && ['Wochenausgaben ausschalten', () => psWahl(f, false)]]),
      r.druckt && presse(f), r.druckt && BetaSerie.bescheid(f),
      r.fehler && el('p', { class: 'fehlertext' }, mitNeuLaden(r.fehler)),
      r.ausgaben.length > 0 && reiter(f, zettel ? 'formeln' : ''),
      ...zettel ? [zettelSeite(f, mit.map(g => { const d = g.ausgaben[0]; return { tag: d, name: g.nr ? name(o, g) : kurz(d), titel: info(f, d).schlagzeile || g.titel || `Ausgabe vom ${kurz(d)}` }; }))] : [
        werkzeug(r.ausgaben.length, liste, r.ausgaben.length > 1),
        liste,
        !r.druckt && el('details', { class: 'fu-nachtrag' }, el('summary', {}, 'Anderen Tag zusammenfassen'), nachtrag(f))]].filter(Boolean));
    if (!zettel) filtern(liste);
  }

  // Übungen (UE, Sprachkurse) und Proseminare: keine Wochenausgabe, sondern je Einheit die Unterlagen aus OLAT und die eigene Mitschrift
  const anriss = t => {  // erste ganze Sätze der Folien, ohne Seitenmarken, Bildbeschreibungen, Kopfzeilen und Copyright. Kein ganzer Satz: lieber keiner
    const absaetze = [''];
    for (const roh of String(t || '').replace(/\[Seite \d+\]|\[Abbildung:[^\]]*\]/g, '\n\n').split('\n')) {
      const x = roh.replace(/\s+/g, ' ').trim(), da = absaetze.at(-1);
      if (!x || /^[•▪–-]/.test(x) || da.length < 45 && !/^\p{Ll}/u.test(x)) absaetze.push('');  // neue Seite, neuer Punkt, oder davor stand eine Überschrift
      absaetze.push(`${absaetze.pop()} ${x.replace(/^[•▪–-] ?/, '')}`.trim());  // ein Satz läuft auf der Folie oft über mehrere Zeilen
    }
    const saetze = absaetze.flatMap(a => a.split(/(?<=[.!?])\d?\s+(?=[(„“"]?\p{Lu})/u)).map(x => x.replace(/([.!?])\d$/, '$1'))
      .filter(x => x.length > 40 && !/\||…|\.\.\.|\s\d{1,2}\.?$|\s\d \p{Lu}/u.test(x.replace(/\.$/, '')) && /^[(„“"]?\p{Lu}.*[.!?]$/u.test(x) && !/©|copyright|all rights/i.test(x) && !/\p{L}@\p{L}|\d\p{Lu}\p{Ll}|\p{Ll}\p{Lu}\p{Ll}/u.test(x));
    const s = saetze.join(' ');
    if (s.length <= 200) return s;
    const k = s.slice(0, 200), p = k.lastIndexOf('. ');
    return p > 90 ? k.slice(0, p + 1) : k.slice(0, k.lastIndexOf(' ')) + ' …';
  };
  const programm = t => {  // Thema ohne Titel im Kalender: die ersten zwei Punkte der Folie „Agenda“. Im Zweifel keiner, denn ein falscher Name ist schlimmer als der Name der Datei
    const WORT = /^[\s•▪–-]*(?:[\p{L}'’]+\s+){0,2}(?:Agenda|Inhalt|Gliederung|Programm|Outline|Contents)(?:\s+(?:für|der|des|for|of|heute|today|EH|UE|PS|VO|Input|Übung)(?!\p{L})[^:]*)?\s*(?::(?!\d).*)?$/iu;
    const WEG = /^(?:Rückblick|Wiederholung|Recap|EH ?\d)|\b(?:Seite|Folie|Page|Slide) ?\d|^\d{1,2}[:.]\d\d(?!\d)|\b\d{1,2}\. ?(?:\d{1,2}\.|(?:Jänner|Januar|Feb|März|April|Mai|Jun|Jul|Aug|Sept|Okt|Nov|Dez))|(?<!\p{L})(?:Mag|Dr|Prof|Institut|Universität|Fakultät)(?!\p{L})/iu;
    const zeilen = String(t || '').split(/\[Seite \d+\]/).slice(0, 6).map(x => x.split('\n')).find(l => l.some(z => WORT.test(z)));
    if (!zeilen) return '';
    const i = zeilen.findIndex(z => WORT.test(z)), danach = [zeilen[i].split(':').slice(1).join(':'), ...zeilen.slice(i + 1)];  // „Agenda: Preise“ nennt schon das Thema
    const punkte = (danach.some(z => z.trim().length > 4) ? danach : zeilen.slice(0, i)).map(z => z.replace(/\s+/g, ' ').trim()).filter(z => !WEG.test(z))
      .map(z => z.replace(/^(?:[^\p{L}\p{N}]|\d{1,2}(?:\.\d+)*[.)]? )+/u, '').replace(/^(?:(?:Input|Übung|Theorie|Diskussion)\s*(?:(?:&|und)\s*)?)+:\s*/i, '').trim())
      .filter(z => z.length > 4 && z.length < 80 && !WEG.test(z)).slice(0, 2);
    return punkte.some(z => z.endsWith('.')) ? '' : punkte.join(' · ');  // ganze Sätze sind keine Punkte einer Liste
  };
  const AUFGABEN = /task|aufgabe/i;
  async function einheiten(f, sektion, e) {
    const grund = keine(f, e.art), ps = grund === 'ps', n = lauf, an = [ps ? 'Wochenausgaben auch fürs PS' : 'Trotzdem Wochenausgaben', () => psWahl(f, true)];
    const [tag, q] = await Promise.all([api('mein-tag').catch(() => ({ liste: [] })), quelle(f).catch(() => ({ dateien: [] })),
      ps && !TESTS && testsLaden().then(t => { TESTS = t; }, () => {}), !NOTEN && darf('noten') && notenLaden().catch(() => {})]);
    if (n !== lauf) return;
    const alle = tag.liste.filter(x => x.fach === f && !x.zusatz).sort((a, b) => a.tag.localeCompare(b.tag));
    const frueher = R[f].ausgaben.length > 0 && el('p', { class: 'meta fu-alt' }, 'Frühere Wochenausgaben: ', R[f].ausgaben.map((a, i) => [i ? ', ' : '', el('a', { href: `#/${enc(f)}/${a.datum}` }, kurz(a.datum))]));
    const vo = ps && vorlesung(f), zuletzt = vo && R[vo]?.ausgaben[0]?.datum;
    // Fürs PS: was eine Frist hat (Abgaben, Tests) und wo der Syllabus liegt; die Ausgabe gibt es nur auf Wunsch
    const fristen = alleTermine().filter(t => t.fach === f && FRISTEN.has(t.art) && tageBis(t.datum) >= 0).sort((a, b) => a.datum.localeCompare(b.datum)).slice(0, 3), tests = ps ? kommendeTests(f).slice(0, 3) : [];
    const fuersPs = (ps || fristen.length > 0) && el('section', { class: 'fu-ps', 'aria-labelledby': 'fu-ps-k' },
      el('h2', { id: 'fu-ps-k' }, ps ? 'Fürs PS' : 'Was ansteht'),
      el('ul', {},
        fristen.map(t => el('li', {}, el('b', {}, kurz(t.datum)), ' · ', t.titel || t.art)),
        tests.map(t => el('li', {}, el('b', {}, t.bis ? kurz(t.bis.slice(0, 10)) : 'bald'), ' · ', t.titel, t.erwartet ? ' (vermutet)' : '')),
        !fristen.length && !tests.length && el('li', { class: 'meta' }, 'Gerade keine Abgabe und kein Test mit Frist.'),
        zuletzt && el('li', {}, 'Zuletzt in der Vorlesung: ', el('a', { href: `#/${enc(vo)}/${zuletzt}` }, info(vo, zuletzt).schlagzeile || kurz(zuletzt))),
        q.dateien.some(d => d.art === 'syllabus') && el('li', {}, el('a', { href: `#/unterlagen/${enc(f)}` }, 'Syllabus: Bewertung, Anwesenheit, Abgaben'))));
    // Fragen an die Unterlagen: eine Zeile neben den Fristen. Wer den Chat nicht hat, sieht hier keine Werbung dafür
    const frage = darf('chat') && zumLesen(q).length > 0 && el('section', { class: 'fu-frage', 'aria-labelledby': 'fu-frage-k' },
      el('h2', { id: 'fu-frage-k' }, 'Eine Frage stellen'), fragen(f, null, fristen), el('p', { class: 'meta' }, 'Antwortet aus deinen Unterlagen. Die KI kann sich irren.'));
    const oben = (fuersPs || frage) && el('div', { class: 'fu-oben' }, [fuersPs, frage].filter(Boolean));
    if (!alle.length) return sektion.replaceChildren(...[  // kein Termin im Kalender: nur der Grund und der Weg zu den Unterlagen
      ...kopf(f, [{ ps: 'Proseminar', uebung: 'Übung' }[grund]], el('a', { class: 'knopf voll', href: `#/unterlagen/${enc(f)}` }, 'Unterlagen ansehen'), [['Mitschrift öffnen', `#/notizen/${enc(f)}`], an]),
      R[f].druckt && presse(f), R[f].fehler && el('p', { class: 'fehlertext' }, mitNeuLaden(R[f].fehler)),  // von Hand erstellt
      reiter(f, ''), el('p', { class: 'fu-hinweis' }, WARUM[grund]), oben, frueher].filter(Boolean));
    const kuerzel = e.art || 'UE', vorbei = alle.filter(x => x.tag < HEUTE), weiter = alle.filter(x => x.tag >= HEUTE), jetzt = weiter[0];
    const heft = x => `#/notizen/${enc(f)}/${x.tag}/${enc(x.lv || '')}`;
    const zeile = x => {
      const n = alle.indexOf(x) + 1, texte = x.folien.map(d => q.dateien.find(y => y.datei === d.datei && (y.von || f) === d.von)?.text), thema = x.titel === x.lv && texte.map(programm).find(Boolean);
      const auf = x.folien.filter(d => AUFGABEN.test(d.datei)).length;
      return eintrag({ klein: kuerzel, gross: n, href: heft(x), dran: x === jetzt, leer: !x.folien.length, bild: el('span', { class: 'fu-heft' }, 'Mitschrift'),
        titel: !x.folien.length ? 'Noch keine Unterlagen auf OLAT' : x.titel !== x.lv ? x.titel : thema || x.folien[0].datei.split('/').pop().replace(/\.\w+$/, ''), text: !thema && x.folien.map((d, i) => !AUFGABEN.test(d.datei) && anriss(texte[i])).find(Boolean),  // ohne Thema stünde überall der Name der Lehrveranstaltung
        meta: [x.laufend ? 'läuft gerade' : x.tag === HEUTE ? 'Heute' : kurz(x.tag), x === jetzt && !x.laufend && x.tag !== HEUTE && 'als Nächstes',
          x.folien.length && `${x.folien.length - auf} ${x.folien.length - auf === 1 ? 'Foliensatz' : 'Foliensätze'}`, auf && `${auf === 1 ? 'Aufgabenliste' : auf + ' Aufgabenlisten'}`] });
    };
    const liste = el('div', { class: 'fu-liste' }, el('ol', { class: 'fu-ol' }, [jetzt, ...vorbei.reverse()].filter(Boolean).map(zeile)));
    const nun = jetzt?.laufend || jetzt?.tag === HEUTE, auf = nun || jetzt?.folien.length ? jetzt : vorbei[0] || jetzt;  // liegt zur nächsten noch nichts da, führt der Knopf zur letzten
    sektion.replaceChildren(...[
      ...kopf(f, [ps ? 'Proseminar' : 'Übung', `${vorbei.length} von ${alle.length} Einheiten vorbei`, jetzt && `Nächste Einheit ${jetzt.tag === HEUTE ? 'heute' : kurz(jetzt.tag)}`,
        weiter.length > 1 && `letzte ${kurz(weiter.at(-1).tag)}`],
        el('a', { class: 'knopf voll', href: heft(auf) }, nun ? 'Jetzt mitschreiben' : `Mitschrift zu ${kuerzel} ${alle.indexOf(auf) + 1}`),
        [f === 'Englisch' && wpSichtbar() && [el('span', { translate: 'no' }, 'Word Power'), '#/wordpower'], vo && ['Zur Vorlesung', `#/${enc(vo)}`],
          ['Unterlagen', `#/unterlagen/${enc(f)}`], an]),
      reiter(f, ''),
      el('p', { class: 'fu-hinweis' }, `${WARUM[grund]} Darunter stehen je Einheit die Folien und deine Mitschrift.`),
      oben,
      werkzeug(alle.length, liste),
      liste,
      frueher].filter(Boolean));
    filtern(liste);
  }

  BetaFach = { ohneAusgaben, laden, vorLaden, info, ordnen, name, stand, mehrzahl, kopf, reiter, anriss };

  let lauf = 0;
  ausgabeZeigen = async function (f, tag) {
    const n = ++lauf, r = R[f], sektion = $('ausgabe'), ziel = !tag && LERN_ZIEL?.key?.startsWith(f + '/') ? LERN_ZIEL.key.slice(f.length + 1) : null;
    if (tag === 'formeln') { SPION?.disconnect(); return uebersicht(f, sektion, true); }
    if (!tag && !ziel) { SPION?.disconnect(); if (suchFach !== f) { suche = ''; suchFach = f; } return uebersicht(f, sektion); }
    const [,,, weg, nr] = location.hash.split('/');
    if (weg === 'los') LERN_ZIEL = { key: `${f}/${tag}`, i: +nr };  // ältere Links führten zu einem einzelnen Teil, heute geht er in der Ausgabe auf, einmal
    const noch = () => n === lauf && r.ausgaben.length && decodeURIComponent(location.hash.split('/')[1] || '') === f;  // nicht inzwischen woanders oder neu gezeichnet
    const da = tag || ziel, bildSetzen = b => {  // ein leeres Blatt hält den Platz frei, solange noch eine Titelseite kommen kann: Sonst bricht der Titel beim Lesen neu um
      const kopf = noch() && sektion.querySelector('.ausgabe-kopf'), blatt = kopf && kopf.querySelector('span.titelbild');
      if (b && blatt) blatt.replaceWith(b); else if (b && kopf && !kopf.querySelector('.titelbild')) kopf.append(b); else if (!b) blatt?.remove();
    }, leer = () => el('span', { class: 'titelbild' });
    const steht = () => {
      if (!noch()) return;
      zettelDazu(f, da, sektion);
      if (KLAUSUR_FAECHER.has(f)) klausurInAusgabe(f, da, sektion);  // nicht warten: Der Text steht schon da
      bildSetzen(titelbild(f, da) || (!GELESEN || TITELBILD[`${f}/${da}`] === '') && leer());
      const zur = sektion.querySelector('.zurueck');
      if (zur) { Object.assign(zur, { href: `#/${enc(f)}`, textContent: `Alle Ausgaben in ${f}` }); zur.classList.remove('nur-schmal'); }
      if (weg === 'los') { history.replaceState(history.state, '', `#/${enc(f)}/${tag}`); ort = location.hash; }  // erst jetzt: Lädt sie nicht, gehört die Meldung zur alten Adresse
    };
    await Promise.all([altAusgabe(f, da, () => n === lauf).then(steht), vorLaden(f), standLaden(!TITELBILD[`${f}/${da}`])]).catch(e => { if (n === lauf) throw e; });
    if (!noch()) return;
    if (TITELBILD[`${f}/${da}`] !== '') bildSetzen(titelbild(f, da));  // von einem Link aus kommt die Liste der Titelseiten erst nach dem Text
    const warten = noch4 => {
      if (TITELBILD[`${f}/${da}`] === '' && noch4) setTimeout(async () => {  // eben erst geschrieben: Die Titelseite wird noch gezeichnet
        if (!noch()) return;
        await standLaden(true);
        titelbildDrucken(f, da, bildSetzen);
        warten(noch4 - 1);
      }, 12000);
      else if (!TITELBILD[`${f}/${da}`]) sektion.querySelector('span.titelbild')?.style.setProperty('visibility', 'hidden');  // vorerst keine: Das leere Blatt geht, sein Platz bleibt
    };
    warten(4);
    BetaLernen.ende();  // die nächste ungelesene Vorlesung steht erst jetzt fest
    netzMarkieren(sektion);  // nicht warten: Der Text steht schon da, die Begriffe werden kurz danach antippbar
  };
}
