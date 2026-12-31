/* Beta: Prüfung. #/pruefung zeigt je Fach den Termin und den Stand, #/pruefung/<Fach> alles für diese Prüfung auf einer Seite:
   wann sie ist, wie viel noch fehlt, was drankommt, Probeklausur, Übungen und Lernskript. Das Briefing bleibt eine eigene Seite für den Abend davor. */
/* Alte Klausuren: klausuren/<Fach>.json schreibt nur der Server, die Antworten dazu (klausurstand.json) die App. Gerechnet wird in klausur.mjs, die Seite steht in spaeter/klausuren.js */
let KM = null, klausurenZeigen, KLAUSUR_FAECHER = new Set();  // Fächer mit alten Klausuren, sagt „mein-tag“
const KLAUSUREN = {}, KLAUSUR_D = datei('klausurstand.json', () => ({}), (hier, dort) => KM.mischen(hier, dort)), klausurModul = async () => KM ||= await import('./beta/klausur.mjs').catch(netzFehler);
async function klausurWissen(f, frisch) {  // K: die Klausuren, A: deine Antworten, w: was du laut Ausgaben schon kannst und wo es steht. null: noch keine da
  await klausurModul();
  if (frisch) delete KLAUSUREN[f];
  const K = await (KLAUSUREN[f] ??= gh(`klausuren/${f}.json`, { frisch }).then(t => t ? JSON.parse(t) : null, e => { delete KLAUSUREN[f]; throw e; }));
  if (!K || !KM.klausuren(K).length) { KLAUSUR_FAECHER.delete(f); return null; }
  KLAUSUR_FAECHER.add(f);
  const [D] = await Promise.all([KLAUSUR_D.laden(), stoffModul(), lernLaden(), BetaFach.laden(), BetaFach.vorLaden(f), ...R[f].ausgaben.map(a => ausgabe(f, a.datum).catch(() => null))]);
  const x = STOFF_D.daten?.[f], teile = stoffAusgabenTeile(f), echte = Object.entries(x?.dateien || {}).filter(([, e]) => e?.rolle === 'stoff').map(([datei, e]) => ({ d: { datei }, e })), wo = new Map();
  ST.stoffZuordnung(echte, teile, einheit(f, HEUTE).eintraege || x?.rahmen?.plan || []).forEach((z, n) => echte[n].e.themen.forEach((th, i) => wo.set(`${echte[n].d.datei}|${th.titel}`, { th, z: z.ziele[i] })));
  const ziel = key => wo.has(key) ? wo.get(key).z || null : key.startsWith('frei|') && teile.find(t => ST.stoffTitel(key.slice(5), t.ix)) || null;  // der Teil der Ausgabe, der das Thema erklärt
  const w = { ziel, minuten: key => { const z = ziel(key), v = z?.i != null && BetaFach.info(f, z.datum); return 5 + (v?.minuten ? Math.max(3, Math.round(v.minuten / (v.teile || 1))) : 5); },  // lesen und zwei Aufgaben dazu
    verstanden(key) {  // dieselben Haken wie bei „Was drankommt“
      const z = ziel(key), da = z?.i != null && lernStand(f, z.datum).includes(z.i), th = wo.get(key)?.th;
      return th ? (th.punkte.length ? th.punkte.map(p => p.titel) : ['']).every(p => x.haken[ST.stoffHash(`${key}|${p}`)] ?? da) : da;
    }, grenze: KM.grenzeAus(x?.rahmen?.pruefung) };
  const A = KM.umziehen(K, D[f] ??= {}), l = KM.klausuren(K);
  merk('kl:' + f, `${l.filter(k => KM.stand(k, A, w).bestanden).length}/${l.length}`);
  for (const e of document.querySelectorAll(`[data-klausur="${CSS.escape(f)}"]`)) e.textContent = klausurSatz(f);
  return { K, A, w };
}
const klausurSatz = f => { const [n, von] = (merk('kl:' + f) || '').split('/').map(Number); return !von ? 'Würdest du heute bestehen?' : von === 1 ? `Heute hättest du die alte Klausur ${n ? '' : 'noch nicht '}bestanden` : `Heute hättest du ${n ? `${n} von ${von}` : 'noch keine der'} alten Klausuren bestanden`; };
const klausurAdresse = (f, ...teile) => `#/klausuren/${[f, ...teile].map(encodeURIComponent).join('/')}`;
async function klausurInAusgabe(f, tag, sektion) {  // in der Ausgabe steht bei jedem Teil, wann genau das schon in einer alten Klausur kam
  const x = await klausurWissen(f).catch(() => null), teile = sektion.querySelectorAll('.lernteil'), je = new Map();
  if (x) for (const z of KM.muster(x.K).zeilen) { const o = x.w.ziel(z.key); if (o?.datum === tag && teile[o.i]) je.set(o.i, [...je.get(o.i) || [], z]); }
  for (const [i, l] of je) {
    const aufgaben = [...new Map(l.flatMap(z => z.aufgaben).map(a => [a.id, a])).values()].reverse(), namen = [...new Set(aufgaben.map(a => a.k.name))], punkte = Math.round(aufgaben.reduce((s, a) => s + a.punkte, 0) * 10) / 10;
    teile[i].querySelector('summary').append(el('span', { class: 'kl-mal' }, `${namen.length}× in alten Klausuren`));
    teile[i].insertBefore(el('p', { class: 'kl-kam' }, el('b', {}, 'Kam dran: '), `${namen.join(', ')}${punkte ? `, zusammen ${String(punkte).replace('.', ',')} ${punkte === 1 ? 'Punkt' : 'Punkte'}` : ''}. `, el('a', { href: klausurAdresse(f, 'ueben', l[0].key) }, 'An einer davon üben')), teile[i].querySelector(':scope > .lern-fuss'));
  }
}

const BetaPruefung = (() => {
  const enc = encodeURIComponent, adresse = f => `#/pruefung/${enc(f)}`, OFFEN = new Set(), hier = key => `${location.hash}|${key}`;  // was aufgeklappt war, bleibt es beim Neuzeichnen, je Fach
  const merkOffen = (key, ort = hier(key)) => ({ open: OFFEN.has(ort), ontoggle: e => e.target.open ? OFFEN.add(ort) : OFFEN.delete(ort) });
  const KEINE = /^(?!.*(?:klausur|(?<!\p{L})(?:test|prüfung)(?!\p{L}))).*(?:präsentation|referat|vortrag|abgabe)/isu;  // zählt für die Note, fragt aber nicht den Stoff ab. „PS-Klausur und Abgabe 7“ schon
  const TEIL = /(?<!\p{L})(?:PS|UE|UV|SE|KS|AG)(?!\p{L})|Proseminar|Übung|Zwischentest/iu;  // danach geht das Fach weiter, außer es ist selbst ein Proseminar
  const rum = p => p.datum < HEUTE || p.datum === HEUTE && /^\d{1,2}:\d{2}$/.test(p.zeit || '') && new Date(`${p.datum}T${p.zeit.padStart(5, '0')}`) < Date.now() - 72e5;  // zwei Stunden nach Beginn ist sie vorbei
  const tagText = d => datum(d, { day: 'numeric', month: 'long' }), wannText = p => `${datum(p.datum, { weekday: 'long', day: 'numeric', month: 'long' })}${p.zeit ? `, ${p.zeit} Uhr` : ''}`;
  // „PS-Klausur am 1. und 2. Februar“: Der Tag steht schon im Titel und soll nicht doppelt dastehen
  const terminText = p => {
    const [, was, wann] = (p.titel || 'Prüfung').match(/^(.+?)[\s,(]+am\s+(?:\p{L}+,?\s+)?(\d{1,2}\.\s*(?:\d|\p{L}).*?)\)?$/iu) || [];
    const [, monat, tag] = p.datum.split('-').map(Number), da = r => new RegExp(r, 'i').test(wann);
    const gilt = wann && da('\\b(?:und|oder|bis)\\b|[–/-]') && da(`\\b0?${tag}\\.`) && da(`\\.\\s*0?${monat}\\.|${['j[äa]n', 'feb', 'm[äa]r', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dez'][monat - 1]}`);  // von Hand verschoben gilt das neue Datum
    return [was || p.titel || 'Prüfung', gilt ? `am ${wann}${p.zeit && !/\d:\d\d|Uhr/.test(wann) ? `, ${p.zeit} Uhr` : ''}` : wannText(p)];
  };
  const kurzText = p => { const [was, wann] = terminText(p); return `${was} ${wann.startsWith('am ') ? wann : `am ${tagText(p.datum)}`}`; };
  // „Präsentationen am 13. Jänner, am 20. Jänner“: Was gleich heißt, steht einmal da. vor: Termin, der schon genannt ist
  const reiheText = (l, vor) => l.map((p, i) => { const v = l[i - 1] || vor; return v && terminText(v)[0] === terminText(p)[0] ? `am ${tagText(p.datum)}` : kurzText(p); }).join(', ');
  let FRISCH = null;  // Fach, das man gerade geschafft hat: Nur dann fällt der Stempel
  const OFFENER_TERMIN = 'Für die Prüfung zur Vorlesung steht noch kein Termin in deinen Unterlagen';
  let AENDERN = null;  // Fach, dessen Termin man gerade einträgt

  // Alle Prüfungen eines Fachs, auch vergangene: der Notentracker, dazu die neueste Ausgabe. Was dort gelöscht ist, bleibt weg
  function termine(f, auch) {  // auch: mit Abgaben und Präsentationen
    const eigene = (NOTEN?.pruefungen || []).filter(p => p.fach === f), da = new Set(eigene.map(p => p.datum)), a = aktuell(f);
    const ausgabe = [...a?.pruefungen || [], ...(a?.termine || []).filter(t => t.art === 'Test' && /klausur|prüfung/i.test(t.titel || ''))];  // ältere Ausgaben nennen sie nur unter den Terminen
    return [...eigene.filter(p => !p.weg), ...ausgabe.filter(p => p.datum && !da.has(p.datum) && da.add(p.datum))].filter(p => auch || !KEINE.test(p.titel || '')).sort(nachZeit);
  }
  // Die letzte Prüfung, nach der die Seite fragt: kein Zwischentest, und nicht schon mit „Ich trete noch einmal an“ beantwortet
  const letzte = (f, alle) => alle.filter(p => rum(p) && p.datum > (PROFIL.nochmal?.[f] || '') && (!TEIL.test(p.titel || '') || TEIL.test(f) || BetaFach.ordnen(f).kuerzel === 'PS')).at(-1);
  // Für die Startseite: Sie ist vorbei, keine weitere in Sicht, und noch hat niemand gesagt, wie sie war
  const vorbei = f => { const alle = termine(f), p = !PROFIL.fertig?.[f] && alle.every(rum) && letzte(f, alle); return p && tageBis(p.datum) > -60 && p; };
  // Wer die Anmeldung verpasst, darf nicht mitschreiben: Der Satz aus dem Syllabus steht oben, solange sein letztes Datum nicht vorbei ist
  function anmeldung(f) {
    const bis = s => FACHREGEL?.datenIn?.(s, HEUTE).sort().at(-1);
    const alle = STOFF_D.daten?.[f]?.rahmen?.pruefung?.filter(p => p.was === 'Anmeldung') || [];
    return (alle.find(p => bis(p.text) >= HEUTE) || alle.find(p => !bis(p.text)))?.text;  // ohne lesbares Datum lieber zeigen als verschweigen
  }
  // Neben der Vorlesung gibt es ein Proseminar oder eine Übung, die für sich weiterläuft → „Proseminar“
  const uebungDazu = f => { const a = !ohneVorlesung(f) && ARTEN[f]?.find(a => a[0] !== 'V'); return a ? ART_NAME[a] || a : ''; };
  const die = n => /^(?:Übung|Arbeitsg)/.test(n), im = n => `${die(n) ? 'in der' : 'im'} ${n}`, laeuftWeiter = n => `${die(n) ? 'Die' : 'Das'} ${n} läuft für sich weiter.`;
  function lage(f) {
    // Ohne Vorlesung oder nach ihrer Prüfung bleibt, was das Proseminar verlangt, auch Abgaben und Präsentationen. Sonst zählt die Prüfung, für die man lernt
    const fertig = PROFIL.fertig?.[f], offen = termine(f, true).filter(p => !rum(p)), nurUebung = p => KEINE.test(p.titel || '') || TEIL.test(p.titel || '');
    const alle = termine(f), kommt = ohneVorlesung(f) ? fertig ? [] : offen : fertig ? offen.filter(nurUebung) : alle.filter(p => !rum(p)), haupt = !fertig && !ohneVorlesung(f) && kommt.find(p => !TEIL.test(p.titel || '')), o = BetaFach.ordnen(f), gelesen = d => GELESEN?.has(`${f}/${d}`);
    const war = letzte(f, alle), vos = o.gruppen.filter(g => g.ausgaben.length).map(g => {
      const d = g.ausgaben[0], s = BetaFach.stand(f, d), t = s.t || 1, n = s.t ? s.n : gelesen(d) ? 1 : 0;  // eine alte Ausgabe ohne Teile gilt mit dem Öffnen als gelesen
      return { d, nr: g.nr || '0', name: BetaFach.name(o, g), t, n, i: s.offen, rest: (BetaFach.info(f, d).minuten || 5) * (1 - n / t) };
    });
    return { ohne: o.gruppen.length - vos.length, kommt: haupt ? [haupt, ...kommt.filter(p => p !== haupt)] : kommt, naechste: kommt[0], nurTeil: !fertig && !haupt && !war && !ohneVorlesung(f) && kommt.length > 0, war, einheit: BetaFach.mehrzahl(o.kuerzel), vos, offen: vos.filter(v => v.n < v.t),
      anteil: vos.reduce((x, v) => x + v.n / v.t, 0) / (o.gruppen.length || 1), fertig, weiter: uebungDazu(f), dazu: fertig ? [] : offen.filter(p => KEINE.test(p.titel || '') && !kommt.includes(p)), anmelden: !fertig && anmeldung(f) };
  }
  const balken = l => el('div', { class: 'pf-balken', role: 'img', 'aria-label': `${Math.round(100 * l.anteil)} Prozent verstanden`, style: `--weit: ${l.anteil}` });
  // Je Vorlesung ein Kästchen: So sieht man, was fehlt, und ist mit einem Tipp dort
  const kaestchen = (f, l) => el('ol', { class: 'pf-vos', 'aria-label': 'Deine Vorlesungen' }, l.vos.map(v => el('li', {}, el('a', { href: `#/${enc(f)}/${v.d}`, class: v.n >= v.t ? 'pf-da' : v === l.offen[0] ? 'pf-dran' : null, style: `--weit: ${v.n / v.t}`,
    'aria-label': `${v.name}${v.n >= v.t ? ', verstanden' : v.n ? `, ${v.n} von ${v.t} Teilen verstanden` : ''}` }, v.nr))));
  const dauer = min => min < 1.5 ? 'eine Minute' : min < 7.5 ? `${Math.round(min)} Minuten` : min < 55 ? `${5 * Math.round(min / 5)} Minuten` : min < 90 ? 'eine Stunde' : `${dez(Math.round(min / 30) / 2)} Stunden`;
  // Wie viel noch fehlt, in Zeit statt in Prozent, und was das am Tag heißt: Eine kleine Zahl fängt man an
  function rest(l) {
    const n = l.offen.length, tage = l.kommt[0] ? tageBis(l.kommt[0].datum) : 0, fehlt = l.ohne ? ` Zu ${l.ohne === 1 ? 'einer Einheit' : `${l.ohne} ${l.einheit}`} gibt es noch keine Ausgabe.` : '';
    if (!n && l.ohne) return `Alles gelesen, was da ist.${fehlt}`;
    if (!n) return !l.vos.length ? '' : darf('probeklausur') ? 'Alles gelesen. Ob es reicht, zeigt die Probeklausur.' : 'Alles gelesen.';
    const was = `Noch ${n > 1 ? `${n} ${l.einheit}` : +l.offen[0].nr ? l.offen[0].name : 'eine Ausgabe'}, rund ${dauer(summe(l.offen, 'rest'))} Lesezeit.`;
    return (tage < 2 ? was : `${was} ${n === 1 ? '' : tage >= 2 * n ? `Eine alle ${Math.floor(tage / n)} Tage reicht.` : tage >= n ? 'Eine am Tag reicht.' : `Das sind ${Math.ceil(n / tage)} am Tag.`}`.trim()) + fehlt;
  }
  const stand = (f, l) => l.vos.length > 0 && [kaestchen(f, l), el('p', {}, rest(l))];
  // Der eine nächste Schritt: am Tag davor das Briefing, sonst die erste offene Vorlesung, danach die Probeklausur
  function schritt(f, l) {
    const v = l.offen[0], nah = l.naechste && tageBis(l.naechste.datum) <= 1;
    if (l.fertig || !l.kommt[0] && l.war || !l.vos.length) return null;
    if (nah && !betaWeg('briefing')) return el('a', { class: 'knopf voll', href: `#/briefing/${enc(f)}` }, 'Das Nötigste wiederholen');
    if (v) return el('a', { class: 'knopf voll', href: `#/${enc(f)}/${v.d}`, onclick: () => { if (v.i != null) LERN_ZIEL = { key: `${f}/${v.d}`, i: v.i }; } }, `${v.n ? 'Weiter' : 'Los'} mit ${v.name}`);
    return darf('probeklausur') && !bereichWeg('pruefung') && el('button', { class: 'knopf voll', type: 'button', onclick: () => { if ($('pf-probe')) return zeigen('probe'); OFFEN.add(`${adresse(f)}|probe`); location.hash = adresse(f); } }, 'Probeklausur schreiben');
  }
  function zeigen(key) { const d = $('pf-' + key); if (!d) return; d.open = true; d.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); d.querySelector('summary').focus({ preventScroll: true }); }

  // fertig: Die Automatik lässt das Fach aus (server/semester.mjs), die Startseite stellt es nach unten. nochmal: Tag der Prüfung, nach der niemand mehr fragt
  async function profil(f, was, tag) {
    const alt = PROFIL;
    PROFIL_D.daten = PROFIL = { ...PROFIL, [was]: { ...PROFIL[was], [f]: tag } };
    FRISCH = was === 'fertig' && tag ? f : null;
    try { await PROFIL_D.speichern(); } catch (e) { PROFIL_D.daten = PROFIL = alt; status(e.message, true); }
    zeichne().finally(() => { FRISCH = null; });
  }
  async function terminSetzen(f, alt, tag) {
    try {
      await notenLaden();
      const titel = alt?.titel || 'Prüfung', am = d => NOTEN.pruefungen.filter(p => p.fach === f && p.datum === d && p.titel === titel);  // am selben Tag kann noch eine andere sein
      if (alt && tag !== alt.datum) am(alt.datum).length ? am(alt.datum).forEach(p => { p.weg = true; }) : NOTEN.pruefungen.push({ id: crypto.randomUUID(), fach: f, titel: alt.titel, datum: alt.datum, zeit: alt.zeit, weg: true });
      const da = am(tag);
      if (da.length) da.some(p => !p.weg) || delete da[0].weg;  // zurückgestellt: Der alte Eintrag gilt wieder, samt Uhrzeit
      else NOTEN.pruefungen.push({ id: crypto.randomUUID(), fach: f, titel, datum: tag, zeit: tag === alt?.datum ? alt.zeit : null });
      await notenSpeichern();
    } catch (e) { NOTEN = null; NOTEN_P = null; NOTEN_D.vergessen(); return status(e.message, true); }
    AENDERN = null;
    if (PROFIL.fertig?.[f]) return profil(f, 'fertig');
    zeichne();
  }
  const davor = l => l.kommt.slice(1).filter(x => nachZeit(x, l.kommt[0]) < 0).map(kurzText).join(', ');  // die Klausur im Proseminar kommt oft vor der Prüfung zur Vorlesung
  const laut = f => STOFF_D.daten?.[f]?.rahmen?.pruefung?.find(p => p.was === 'Termin')?.text;
  function terminForm(f, alt) {
    return el('form', { class: 'pf-form', onsubmit: e => { e.preventDefault(); terminSetzen(f, alt, e.target.tag.value); } },
      el('label', { class: 'feld' }, 'Wann ist die Prüfung?', el('input', { name: 'tag', type: 'date', required: true, min: HEUTE, value: alt?.datum || '' })),
      el('button', { class: 'knopf' }, 'Speichern'),
      AENDERN === f && el('button', { class: 'bl-textknopf', type: 'button', onclick: () => { AENDERN = null; zeichne(); } }, 'Abbrechen'),
      laut(f) && el('p', { class: 'meta' }, `Im Syllabus steht: „${laut(f)}“`));
  }
  const note = (f, l) => (NOTEN?.eintraege || []).filter(e => e.note && !e.weg && / VO$/.test(e.lv) && e.olat?.split('|')[0] === f && e.datum >= l.war.datum).at(-1)?.note;
  const endnote = f => NOTEN && notenLVs().find(l => l.fach === f && / VO$/.test(l.name))?.c.note;  // aus OLAT oder selbst eingetragen
  const wieWar = (f, l, voll) => el('div', { class: 'pf-war' }, el('p', {}, `Die Prüfung am ${tagText(l.war.datum)} ist vorbei. ${note(f, l) ? `In OLAT steht deine Note: ${note(f, l)}, ${NOTEN_NAMEN[note(f, l)]}.` : 'Wie ist sie gelaufen?'}`),
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf' + (voll ? ' voll' : ''), type: 'button', onclick: () => profil(f, 'fertig', HEUTE) }, 'Geschafft'),
      el('button', { class: 'knopf', type: 'button', onclick: async () => { await profil(f, 'nochmal', l.war.datum); location.hash = adresse(f); } }, 'Ich trete noch einmal an')));
  function terminTeil(f, l) {
    const p = l.kommt[0];
    const hat = endnote(f);
    if (l.fertig) return el('section', { class: 'pf-termin' + (FRISCH === f ? ' frisch' : '') }, el('p', { class: 'bl-stempel', 'aria-hidden': 'true' }, 'Geschafft'), el('h2', {}, l.weiter ? 'Die Vorlesung ist geschafft' : 'Das Fach ist geschafft'),
      l.weiter && el('p', {}, laeuftWeiter(l.weiter), p && [' Als Nächstes: ', el('b', {}, terminText(p)[0]), `, ${terminText(p)[1]}${l.kommt.length > 1 ? `. Danach ${reiheText(l.kommt.slice(1, 4), p)}` : ''}.`]),
      hat && el('p', {}, `Deine Note: ${hat}, ${NOTEN_NAMEN[hat]}.`),
      el('p', { class: 'meta' }, 'Auf der Startseite steht es jetzt ganz unten, neue Ausgaben entstehen keine mehr. Lesen kannst du alles weiter.'),
      el('div', { class: 'knopfreihe' }, !hat && !betaWeg('noten') && !gesperrt('noten') && el('a', { class: 'knopf', href: '#/noten' }, 'Note eintragen'), el('button', { class: 'bl-textknopf', type: 'button', onclick: () => profil(f, 'fertig') }, 'Doch noch nicht')));
    if (AENDERN === f || !p && !l.war) return el('section', { class: 'pf-termin' }, ohneVorlesung(f) && el('p', {}, 'Eine Vorlesungsprüfung gibt es hier nicht. Hast du trotzdem einen Test, trag ihn ein.'), darf('noten') && terminForm(f, AENDERN === f ? p : null),
      !p && PROFIL.nochmal?.[f] && el('p', { class: 'meta' }, `Du trittst noch einmal an. `, el('button', { class: 'bl-textknopf', type: 'button', onclick: () => profil(f, 'nochmal') }, `Doch nicht, zurück zur Prüfung am ${tagText(PROFIL.nochmal[f])}`)), stand(f, l));
    if (!p) return el('section', { class: 'pf-termin' }, wieWar(f, l, true));
    const n = tageBis(p.datum), danach = l.kommt.slice(1).filter(x => nachZeit(x, p) >= 0).slice(0, 2), [was, wann] = terminText(p);
    return el('section', { class: 'pf-termin' }, el('h2', {}, n < 2 ? faellig(n).replace(/^./, c => c.toUpperCase()) : `In ${n} Tagen`),
      el('p', {}, el('b', {}, was), `, ${wann} `, darf('noten') && el('button', { class: 'bl-textknopf', type: 'button', onclick: () => { AENDERN = f; zeichne(); } }, 'Ändern')),
      l.war && el('p', { class: 'meta' }, `Die Prüfung am ${tagText(l.war.datum)} schon bestanden? `, el('button', { class: 'bl-textknopf', type: 'button', onclick: () => profil(f, 'fertig', HEUTE) }, 'Geschafft')),
      davor(l) && el('p', { class: 'meta' }, `Davor: ${davor(l)}`), danach.length > 0 && el('p', { class: 'meta' }, `Danach ${reiheText(danach, p)}`), l.dazu.length > 0 && el('p', { class: 'meta' }, `Dazu ${im(l.weiter || 'Kurs')}: ${reiheText(l.dazu.slice(0, 3))}`), p.ort && el('p', { class: 'meta' }, p.ort), l.nurTeil && el('p', { class: 'meta' }, OFFENER_TERMIN), l.anmelden && el('p', { class: 'pf-anmelden' }, l.anmelden), stand(f, l));
  }

  // Zugeklappte Zeilen wie unter einer Ausgabe; rechts, was man vor dem Öffnen wissen will
  const fehlerVon = (st, art) => st.fehler && st.art === art && el('p', { class: 'fehlertext', role: 'alert' }, st.fehler);  // beim Knopf, nicht oben: Dort sieht ihn am Handy niemand
  const zeile = (key, titel, meta, ...inhalt) => el('details', { class: 'liste', id: 'pf-' + key, ...merkOffen(key) }, el('summary', {}, el('h3', {}, titel), meta && el('span', { class: 'meta' }, meta)), ...inhalt);
  function probe(f, st) {
    const meine = PK?.fach === f, laeuft = meine && !PK.ergebnis, alt = (NOTEN?.proben || []).filter(x => x.fach === f), zuletzt = alt.at(-1);
    if (laeuft || st.job?.art === 'pk' || meine && st.probe !== PK) { OFFEN.add(hier('probe')); st.probe = PK; }  // läuft sie oder ist sie gerade korrigiert, steht sie offen da
    return zeile('probe', 'Probeklausur', laeuft ? 'läuft' : zuletzt && `zuletzt ${dez(100 * zuletzt.punkte / zuletzt.max, 0)} %`, !darf('probeklausur') ? sperrkarte('probeklausur', true) : [pkTeil(f, st, alt), fehlerVon(st, 'pk')]);
  }
  // Was laut Syllabus feststeht: je Art eine Zeile, zu sieht man die erste Angabe, offen alle mit ihrer Stelle in den Unterlagen
  function regeln(f) {
    const arten = new Map();
    for (const p of STOFF_D.daten?.[f]?.rahmen?.pruefung || []) arten.set(p.was, [...(arten.get(p.was) || []), p]);
    const bewertet = STOFF_D.daten?.[f]?.uebung?.bewertung || [], n = uebungDazu(f);
    return [bewertet.length > 0 && zeile('bewertung', n ? `So entsteht die Note ${im(n)}` : 'So entsteht die Note', null, el('ul', { class: 'stoff-rahmen' }, bewertet.map(t => el('li', {}, t)))), arten.size > 0 && zeile('regeln', 'So läuft die Prüfung', null, el('ul', { class: 'stoff-rahmen' }, [...arten].map(([was, l]) => el('li', {}, el('details', { class: 'stoff-art' },
      el('summary', {}, el('b', {}, was), el('span', { class: 'stoff-vorschau' }, l[0].text), l.length > 1 && el('span', { class: 'meta' }, `+${l.length - 1}`)),
      el('ul', {}, l.map(p => el('li', {}, el('details', {}, el('summary', {}, p.text), el('p', { class: 'meta' }, p.exakt ? `Textstelle aus der Unterlage · „${p.beleg}“` : 'Ältere Angabe. Bitte im Original prüfen', p.datei && ` · ${p.datei}`))))))))))];
  }

  async function uebungLaden(f) {
    const st = PT[f] ??= {};
    if (st.geladen || !darf('probeklausur')) return;
    st.geladen = true;
    try { const [tr, sk] = await Promise.all([gh(`training/${f}.md`), gh(`lernskripte/${f}.md`)]); st.training ??= tr; st.skript ??= sk; } catch (e) { st.weg = e; }
  }
  async function einFach(f, s, mehrere) {
    const l = lage(f), st = PT[f] ??= {}, da = l.vos.length > 0;
    const weg = st.weg;
    if (weg) { st.weg = null; st.geladen = false; }  // sonst sähe es aus, als gäbe es noch nichts, und er ließe es noch einmal erstellen
    const stoff = el('section', { class: 'stoff', id: 'pf-stoff', 'aria-labelledby': 'pf-stoff-k', hidden: true }), geschafft = l.vos.length - l.offen.length;
    s.replaceChildren(...[...BetaFach.kopf(f, [!da ? GRUND[f] ? 'Ohne Wochenausgabe' : 'Noch keine Wochenausgabe' : geschafft ? `${geschafft} von ${l.vos.length + l.ohne} ${l.einheit} verstanden` : l.vos.length === 1 ? 'Eine Ausgabe zum Lernen' : `${l.vos.length} ${l.einheit} zum Lernen`], schritt(f, l),
      [GETRENNT && ['Mitschrift öffnen', `#/notizen/${enc(f)}`], ['Unterlagen', `#/unterlagen/${enc(f)}`], mehrere && ['Alle Prüfungen', '#/pruefung']]),
      BetaFach.reiter(f, 'pruefung'),
      el('div', { class: 'pf-raster' }, el('div', {}, terminTeil(f, l),
        weg && !st.job && el('div', {}, ladeFehler(weg, pruefungNeu)),
        el('div', { class: 'zeilen pf-zeilen' }, !ohneVorlesung(f) && !betaWeg('klausuren') && el('a', { class: 'pf-weiter', href: klausurAdresse(f) }, el('h3', {}, 'Alte Klausuren'), el('span', { class: 'meta', 'data-klausur': KLAUSUR_FAECHER.has(f) ? f : null }, KLAUSUR_FAECHER.has(f) ? klausurSatz(f) : 'Würdest du heute bestehen?')), regeln(f), da && !bereichWeg('pruefung') && [probe(f, st),
          darf('probeklausur') && !(weg && !st.job) && [zeile('training', 'Übungen zu deinen Schwächen', st.job?.art === 'training' && 'entsteht', trainingTeil(f, st), fehlerVon(st, 'training')),
            zeile('skript', 'Lernskript', st.job?.art === 'skript' && 'entsteht', skriptTeil(f, st), fehlerVon(st, 'skript'))]],
          da && !betaWeg('briefing') && el('a', { class: 'pf-weiter', href: `#/briefing/${enc(f)}` }, el('h3', {}, 'Das Nötigste'), el('span', { class: 'meta' }, 'für den Abend davor')))),
        stoff)].filter(Boolean));
    if (PK && !PK.ergebnis) pkUhr();
    if (!bereichWeg('stoff') && (!ohneVorlesung(f) || STOFF_D.daten?.[f]?.stand)) stoffTeil(f, stoff);  // in einer Übung kommt kein Vorlesungsstoff dran
  }

  // Alle Fächer: zuerst, was kommt, dann die Frage zu dem, was war
  function uebersicht(faecher, s) {
    const alle = faecher.map(f => ({ f, l: lage(f) })), offen = alle.filter(x => !x.l.fertig || x.l.kommt[0]);  // die Vorlesung ist geschafft, im Proseminar kommt noch etwas
    const kommt = offen.filter(x => x.l.kommt[0]).sort((a, b) => nachZeit(a.l.kommt[0], b.l.kommt[0])), war = offen.filter(x => !x.l.kommt[0] && x.l.war), [nur, ohne] = [true, false].map(w => offen.filter(x => !x.l.kommt[0] && !x.l.war && ohneVorlesung(x.f) === w));
    const karte = ({ f, l }, gross) => {
      const p = l.kommt[0], n = p && tageBis(p.datum), dazu = p ? [l.fertig && 'Vorlesung geschafft', terminText(p).join(', '), davor(l) && `Davor: ${davor(l)}`, l.nurTeil && OFFENER_TERMIN].filter(Boolean).join('. ') : l.fertig ? [endnote(f) && `Note ${endnote(f)}, ${NOTEN_NAMEN[endnote(f)]}`, l.weiter && `Vorlesung geschafft. ${laeuftWeiter(l.weiter)}`].filter(Boolean).join('. ') : l.war ? '' : ohneVorlesung(f) ? `${artLang(f)}. In deinen Unterlagen steht kein Termin.`.replace(/^\. /, '') : laut(f) || 'In deinen Unterlagen steht noch kein Termin. Sobald einer dazukommt, steht er hier.';
      return el('li', { class: 'pf-karte' + (gross ? ' pf-gross' : ''), 'data-fach': f }, el('a', { href: adresse(f) },
        glyph(f), el('span', { class: 'pf-text' }, el('b', {}, f), dazu && el('span', { class: 'meta' }, dazu)),
        p && el('span', { class: 'pf-tage' + (n <= 7 ? ' bald' : '') }, el('b', {}, n ? String(n) : 'heute'), !n ? '' : n === 1 ? ' Tag' : ' Tage')),
        !l.fertig && (p || !l.war) && l.vos.length > 0 && balken(l), gross && !l.fertig && l.vos.length > 0 && [el('p', {}, rest(l)), el('div', { class: 'knopfreihe' }, schritt(f, l))], !p && l.war && !l.fertig && wieWar(f, l),
        PK && !PK.ergebnis && PK.fach === f && el('div', { class: 'knopfreihe' }, el('a', { class: 'knopf', href: adresse(f) }, 'Zurück zur Probeklausur')));
    };
    const liste = (titel, l) => l.length > 0 && el('section', { class: 'teil' }, titel && el('div', { class: 'rubrik' }, el('h2', {}, titel)), el('ul', { class: 'pf-liste' }, l.map((x, i) => karte(x, !titel && i === 0))));
    s.replaceChildren(...[liste('', kommt), liste('Schon vorbei', war), liste('Termin noch offen', ohne), liste('Ohne Vorlesungsprüfung', nur), liste('Geschafft', alle.filter(x => x.l.fertig && !x.l.kommt[0]))].filter(Boolean));
  }

  pruefungZeigen = async function (wahl) {
    const s = $('pruefung'), ort = location.hash, da = () => document.body.dataset.ansicht === 'pruefung' && location.hash === ort;
    const faecher = Object.keys(R).filter(f => R[f].ausgaben.length || hatMaterial(f)), f = wahl;
    if (AENDERN && AENDERN !== f) AENDERN = null;
    if (f && !Object.hasOwn(R, f)) return s.replaceChildren(el('header', { class: 'ausgabe-kopf' }, el('h1', {}, f)), el('p', {}, `${f} gibt es hier nicht.`), el('a', { class: 'knopf voll', href: '#/pruefung' }, 'Alle Prüfungen'));
    if (!f && faecher.length === 1) return location.replace(adresse(faecher[0]));
    if (!f && !faecher.length) return s.replaceChildren(ersteAusgabeKnopf());
    if (!s.childElementCount || s.dataset.fach !== (f || '')) s.replaceChildren(el('p', { class: 'meta' }, 'Lädt …'));
    s.dataset.fach = f || '';
    try {
      await Promise.all([f && uebungLaden(f), BetaFach.laden(), standLaden(), lernLaden(), darf('noten') && notenLaden(), ...(f ? [f] : faecher).flatMap(x => [BetaFach.vorLaden(x), R[x].ausgaben[0] && ausgabe(x, R[x].ausgaben[0].datum)])]);
    } catch (e) { if (da()) s.replaceChildren(...ladeFehler(e, () => pruefungZeigen(wahl))); return; }
    if (!da()) return;
    if (PK?.ergebnis && PK.am && NOTEN && !NOTEN.proben.some(x => x.id === PK.id)) pkAblegen(PK).then(pruefungNeu);  // beim Abgeben war das Netz weg
    return f ? einFach(f, s, faecher.length > 1) : uebersicht(faecher, s);
  };
  // Wird die Themenliste fertig, während jemand eine Probeklausur schreibt, zeichnet sich nur die Liste neu
  const stoffNeu = () => PK && !PK.ergebnis && $('pf-stoff') ? stoffTeil($('pruefung').dataset.fach, $('pf-stoff')) : pruefungNeu();

  /* ---------- Was drankommt: alle Themen aus den Folien, Vorlesung für Vorlesung. Was man in der Ausgabe verstanden hat, ist schon abgehakt ---------- */
  async function stoffTeil(f, s) {
    let D, q;
    let kl;
    try { [D, q, kl] = await Promise.all([STOFF_D.laden(), stoffQuellen(f), KLAUSUR_FAECHER.has(f) && klausurWissen(f), stoffModul()]); }
    catch (e) { s.hidden = false; return s.replaceChildren(...ladeFehler(e, () => stoffTeil(f, s))); }
    if (SERVER && !STOFF.geholt && !STOFF.job) {  // ein Auftrag, der beim Schließen der App noch lief
      STOFF.geholt = true;
      const a = (await api('stoff').catch(() => ({}))).auftraege?.find(x => !x.ende);
      if (a && !STOFF.job) return stoffVerfolgen(a);
    }
    if (!q.stoff.length) return;  // Fächer ohne Folien aus der Vorlesung, etwa ein reines Proseminar
    await Promise.all(R[f].ausgaben.map(a => ausgabe(f, a.datum).catch(() => null)));
    if (!s.isConnected) return;
    s.hidden = false;
    const x = D[f], job = STOFF.job, rubrik = (titel, ...zusatz) => el('div', { class: 'rubrik' }, el('h2', { id: titel === 'Was drankommt' ? 'pf-stoff-k' : null }, titel), ...zusatz);
    const lauf = job?.fach === f && el('div', { class: 'stoff-lauf' }, presse('stoff', job), job.auftrag && stoffZettel(job.teile.length), stoffDateienListe(job));
    const knopf = (text, alles) => el('button', { class: 'knopf', type: 'button', disabled: !!job,
      onclick: () => (!alles || confirm(`Die ganze Liste für ${f} neu erstellen? Deine Haken bleiben, wo die Themen gleich heißen.`)) && stoffErstellen(f, alles) }, text);
    if (!x?.stand) return s.replaceChildren(...[rubrik('Was drankommt'), lauf || el('p', {}, `Jedes Thema aus ${q.stoff.length === 1 ? 'deinem Foliensatz' : `deinen ${q.stoff.length} Foliensätzen`}, mit der Stelle in der Ausgabe, die es erklärt. Mit alten Klausuren siehst du auch, was schon drankam. Das dauert rund zehn Minuten, die App darfst du inzwischen zumachen.`),
      !lauf && el('div', { class: 'knopfreihe' }, knopf('Themen sammeln')), job && !lauf && el('p', { class: 'meta' }, `Gerade entsteht die Liste für ${job.fach}.`)].filter(Boolean));

    const haken = x.haken, themen = [], zaehler = [], zahl = el('p', { class: 'meta pf-zahl', role: 'status' });
    const verstanden = z => z?.i != null && lernStand(f, z.datum).includes(z.i), an = new Map();  // Haken von Hand gehen vor, auch ein entfernter
    // Altklausuren: wie oft ein Unterthema drankam; „Nur, was drankam“ blendet den Rest aus
    // shortcut: Der frühere Abgleich bleibt, wo es den Bereich „Alte Klausuren“ noch nicht gibt; weg, sobald klausurenAn() überall gilt
    const altDa = q.alt.length > 0, altAktuell = altDa && x.alt?.h === ST.stoffAltHash(q.alt), altN = new Map(), altKey = (d, th) => `${d.datei}|${th.titel}`;
    for (const a of kl ? KM.alleAufgaben(kl.K) : KLAUSUREN_AN ? [] : x.alt?.aufgaben || []) for (const key of a.themen) altN.set(key, (altN.get(key) || 0) + 1);
    const nurAlt = altN.size > 0 && merk('stoff-alt') === '1', fertig = ids => ids.every(i => an.get(i));
    const zaehlen = () => {  // gezählt werden Unterthemen; eins ist fertig, wenn alle seine Punkte abgehakt sind
      zahl.textContent = `${themen.filter(fertig).length} von ${themen.length} ${nurAlt ? 'Themen aus alten Klausuren' : 'Themen'} abgehakt. Was du in einer Ausgabe verstanden hast, zählt schon mit.`;
      for (const [k, von, bis] of zaehler) {
        const l = themen.slice(von, bis), n = l.filter(fertig).length;
        k.textContent = `${n} / ${l.length}`;
        k.toggleAttribute('data-fertig', l.length > 0 && n === l.length);
      }
    };
    const setzen = (i, wert) => { haken[i] = wert; an.set(i, wert); };
    const teile = stoffAusgabenTeile(f), alleTitel = ST.stoffIndex(Object.values(x.dateien).flatMap(e => [e.titel, e.de, ...e.themen.flatMap(th => [th.titel, th.de])]).join(' '));
    const zuTeil = (z, text) => el('a', { class: 'stoff-ziel', href: stoffZu(f, z.datum), onclick: () => { LERN_ZIEL = z.i == null ? null : { key: `${f}/${z.datum}`, i: z.i }; } }, text);
    const tagKurz = d => datum(d, { day: 'numeric', month: 'numeric' }), kurzTag = t => datum(t, { weekday: 'short', day: 'numeric', month: 'short' });
    const unter = (d, e, th, ziel) => {  // ein Unterthema mit seinen Punkten; der Haken oben setzt alle Punkte
      const key = altKey(d, th), nA = altN.get(key) || 0;
      if (nurAlt && !nA) return null;
      const kids = th.punkte.map(p => ST.stoffHash(`${d.datei}|${th.titel}|${p.titel}`)), ids = kids.length ? kids : [ST.stoffHash(`${d.datei}|${th.titel}|`)];
      for (const i of ids) an.set(i, haken[i] ?? verstanden(ziel));
      themen.push(ids);
      const boxen = kids.map(i => el('input', { type: 'checkbox', checked: an.get(i), onchange: ev => { setzen(i, ev.target.checked); oben(); stoffMerken(); } }));
      const ob = el('input', { type: 'checkbox', onchange: ev => { for (const [n, i] of ids.entries()) { setzen(i, ev.target.checked); if (boxen[n]) boxen[n].checked = ev.target.checked; } oben(); stoffMerken(); } });
      const oben = () => { const n = ids.filter(i => an.get(i)).length; ob.checked = n === ids.length; ob.indeterminate = n > 0 && n < ids.length; zaehlen(); };
      queueMicrotask(oben);
      const name = el('span', { id: `st-${ids[0]}` }, stoffNamen(th)), meta = el('span', { class: 'meta' }, [nA > 0 && (KLAUSUREN_AN ? el('a', { class: 'pille', href: klausurAdresse(f, 'ueben', key) }, `${nA}× in alten Klausuren`) : el('span', { class: 'pille' }, `${nA}× in Altklausuren`)), e.echt && th.teile.length > 0 && `S. ${ST.stoffBereich(th.teile)}`,
        ziel ? zuTeil(ziel, `Ausgabe ${tagKurz(ziel.datum)}${ziel.i == null ? '' : `, Teil ${ziel.i + 1}`}`) : 'in keiner Ausgabe', kids.length > 0 && `${kids.length} ${kids.length === 1 ? 'Punkt' : 'Punkte'}`].filter(Boolean).flatMap((y, n) => n ? [' · ', y] : [y]));
      const beleg = p => p.beleg && e.h === ST.stoffHash(d.text) ? el('details', { class: 'meta' }, el('summary', {}, 'Textstelle anzeigen'), el('p', {}, '„' + p.beleg + '“ · ' + ST.stoffKurz(d.datei))) : el('span', { class: 'meta' }, 'Bitte im Original prüfen');
      if (!kids.length) return el('li', {}, el('div', { class: 'stoff-zeile' }, el('label', { class: 'haken' }, ob, name), meta), beleg(th));
      ob.setAttribute('aria-labelledby', name.id);  // zugeklappt: Antippen des Titels klappt auf, der Haken hakt alle Punkte ab
      return el('li', {}, el('details', { class: 'stoff-thema', ...merkOffen(ids[0]) }, el('summary', { class: 'stoff-zeile' }, el('span', { class: 'haken' }, ob, name), meta),
        beleg(th), el('ul', { class: 'stoff-punkte' }, th.punkte.map((p, n) => el('li', {}, el('label', { class: 'haken' }, boxen[n], el('span', {}, stoffNamen(p))), beleg(p))))));
    };
    // Jede Vorlesung bekommt ihren Tag: laut Semesterplan, sonst die erste Ausgabe, die sie erklärt (Regeln in stoff.mjs)
    const infos = q.stoff.map(d => ({ d, e: x.dateien[d.datei] })), echte = infos.filter(i => i.e?.rolle === 'stoff'), plan = einheit(f, HEUTE).eintraege || x.rahmen?.plan || [];
    const zu = new Map(ST.stoffZuordnung(echte, teile, plan).map((z, n) => [echte[n], z]));
    const hilfen = infos.filter(i => i.e && i.e.rolle !== 'stoff'), titelZahl = new Map();
    for (const { e } of echte) titelZahl.set(e.titel, (titelZahl.get(e.titel) || 0) + 1);  // gleich betitelte Dateien zeigen ihren Dateinamen
    const teilText = (d, nr) => { const w = tWorte(ST.stoffMarken(d.text).teile[nr] || '').slice(0, 6).join(' '); return w ? `ab „${w} …“` : `Teil ${nr}`; };
    const vorlesung = ({ d, e, z }) => {  // zu: Titel, Termin, Stand; offen: die Unterthemen mit Haken
      if (!e) return el('li', { class: 'stoff-vl stoff-leise' }, el('p', {}, ST.stoffKurz(d.datei)), el('p', { class: 'meta' }, 'Neue Folien, noch nicht eingelesen'));
      if (nurAlt && !e.themen.some(th => altN.get(altKey(d, th)))) return null;
      const fehlend = e.themen.filter((th, n) => !z.ziele[n]), aus = [...new Set(z.ziele.filter(Boolean).map(y => y.datum))].sort();
      const von = themen.length, inhalt = [
        el('p', { class: 'meta stoff-datei' }, ST.stoffKurz(d.datei), ' · ', aus.length ? ['Erklärt in der Ausgabe vom ', ...aus.slice(0, 3).flatMap((a, n) => [n ? ', ' : '', el('a', { href: stoffZu(f, a) }, tagKurz(a))]), aus.length > 3 ? ' …' : ''] : 'Noch in keiner Ausgabe erklärt'),
        R[f].druckt ? presse(f) : fehlend.length > 0 && el('div', { class: 'knopfreihe stoff-nachholen' },
          el('button', { class: 'knopf', type: 'button', onclick: () => stoffAusgabe(f, d, e, aus.length ? fehlend : null) },
            aus.length ? `${fehlend.length} ${fehlend.length === 1 ? 'fehlendes Thema' : 'fehlende Themen'} als Ausgabe nachholen` : 'Wochenausgabe dazu erstellen')),
        el('ol', { class: 'stoff-liste' }, e.themen.map((th, n) => unter(d, e, th, z.ziele[n]))),
        (e.offen?.length > 0 || e.weg.length > 0 || e.ohne.length > 0) && el('div', { class: 'stoff-fuss' },
          e.offen?.length > 0 && el('p', { class: 'stoff-offen' }, el('b', {}, 'Selbst ansehen: '), e.echt ? `S. ${ST.stoffBereich(e.offen)}` : e.offen.map(nr => teilText(d, nr)).join(', '), ' konnte keinem Thema zugeordnet werden.'),
          e.echt && e.ohne.length > 0 && el('p', { class: 'meta' }, `Ohne Prüfungsstoff: S. ${ST.stoffBereich(e.ohne.map(o => o.teil))} (${[...new Set(e.ohne.map(o => o.grund).filter(Boolean))].slice(0, 4).join(', ')})`),
          e.weg.length > 0 && el('details', { class: 'meta' }, el('summary', {}, `${e.weg.length} ${e.weg.length === 1 ? 'Eintrag' : 'Einträge'} ohne Beleg in den Folien weggelassen`),
            el('p', {}, 'Die KI hat sie genannt, aber nicht wörtlich in der Datei gezeigt. Steht davon doch etwas in den Folien, nimm es selbst mit: ', stoffText(e.weg.join(' · ')))))];
      const stand = el('span', { class: 'stoff-zahl' });
      zaehler.push([stand, von, themen.length]);
      return el('li', { class: 'stoff-vl' }, el('details', { class: 'stoff-auf', ...merkOffen(`${f}|${d.datei}`) },
        el('summary', {}, el('span', { class: 'stoff-vl-titel' }, stoffNamen(e)), stand,
          el('span', { class: 'meta' }, [z.datum && kurzTag(z.datum), (!z.datum || titelZahl.get(e.titel) > 1) && ST.stoffKurz(d.datei)].filter(Boolean).join(' · '),
            e.h !== ST.stoffHash(d.text) && [' ', el('span', { class: 'pille warn' }, 'Folien geändert')])), inhalt));
    };
    // In der Reihenfolge des Semesters; Termine laut Syllabus ohne Folien stehen leise dazwischen
    const planDatum = d => plan.find(p => p.datum && p.datei && ST.stoffName(p.datei) === ST.stoffName(d.datei))?.datum || null;
    const zeilen = [...infos.filter(i => !i.e).map(i => ({ ...i, datum: planDatum(i.d) })), ...echte.map(i => ({ ...i, z: zu.get(i), datum: zu.get(i).datum })),
      ...plan.filter(p => !p.datei && !ST.stoffTitel(p.titel, alleTitel)).map(p => ({ p, datum: p.datum }))].map((y, n) => ({ ...y, n }));
    zeilen.sort((a, b) => !a.datum - !b.datum || (a.datum || '').localeCompare(b.datum || '') || a.n - b.n);
    const liste = el('ol', { class: 'stoff-vls' }, zeilen.map(y => y.p ? !nurAlt && el('li', { class: 'stoff-vl stoff-leise' }, el('p', {}, y.p.titel), el('p', { class: 'meta' }, `${y.p.datum ? `${kurzTag(y.p.datum)} · ` : ''}noch keine Folien`)) : vorlesung(y)));
    const neu = q.stoff.filter(d => x.dateien[d.datei]?.h !== ST.stoffHash(d.text)).length + (q.rahmen.length && x.rahmen?.h !== ST.stoffRahmenHash(q) ? 1 : 0);
    s.replaceChildren(...[rubrik('Was drankommt'), lauf, zahl,
      el('div', { class: 'knopfreihe pf-alt' },
        altN.size > 0 && el('button', { class: 'vt-filter', type: 'button', 'aria-pressed': String(nurAlt), onclick: () => { merk('stoff-alt', nurAlt ? '0' : '1'); stoffTeil(f, s); } }, `Nur die ${altN.size} Themen aus alten Klausuren`),
        KLAUSUREN_AN ? !kl && el('a', { class: 'bl-textknopf', href: klausurAdresse(f) }, 'Mit alten Klausuren abgleichen')
        : altDa ? !altAktuell && el('button', { class: 'knopf', type: 'button', disabled: !!job, onclick: () => stoffErstellen(f, false, true) }, x.alt ? 'Neue Altklausuren abgleichen' : 'Mit alten Klausuren abgleichen')
        : el('a', { class: 'bl-textknopf', href: `#/unterlagen/${enc(f)}`, onclick: () => { UL.art = 'altklausur'; } }, 'Alte Klausur hochladen')),
      liste,
      hilfen.length > 0 && el('p', { class: 'meta' }, 'Kein eigener Stoff, aber gut zu kennen: ', hilfen.map(({ e }) => e.titel).join(', ')),
      el('details', { class: 'quellen meta pf-ende', ...merkOffen('ende') }, el('summary', {}, `Stand ${tagText(x.stand.slice(0, 10))}`),
        el('p', {}, `Neue Folien kommen von selbst dazu. Jeder Eintrag hat eine Textstelle in deinen Folien. Erklärungen und Abschriften der KI bitte im Original prüfen.`),
        el('div', { class: 'knopfreihe' }, !KLAUSUREN_AN && altDa && el('a', { class: 'knopf', href: `#/unterlagen/${enc(f)}`, onclick: () => { UL.art = 'altklausur'; } }, 'Noch eine alte Klausur hochladen'), knopf('Ganz neu erstellen', true))),
      neu > 0 && el('div', { class: 'knopfreihe' }, knopf(`${neu} ${neu === 1 ? 'neue oder geänderte Datei' : 'neue oder geänderte Dateien'} einlesen`))].filter(Boolean));
    zaehlen();
    // Bei zwanzig Vorlesungen hört man auf zu lesen: vorn die nächsten drei, der Rest in der Reihenfolge des Semesters dahinter
    const alleLi = [...liste.children], vorn = alleLi.filter(li => li.querySelector('.stoff-zahl:not([data-fertig])')).slice(0, 3);
    if (alleLi.length > 6 && vorn.length === 3) {
      const mehr = el('details', { class: 'liste', ...merkOffen('rest') }, el('summary', {}, el('h3', {}, 'Alle anderen Vorlesungen'), el('span', { class: 'meta' }, String(alleLi.length - 3))), el('ol', { class: 'stoff-vls' }, alleLi.filter(li => !vorn.includes(li))));
      liste.after(mehr);
    }
  }
  return { zeigen, vorbei, stoffNeu, KEINE, TEIL };
})();
