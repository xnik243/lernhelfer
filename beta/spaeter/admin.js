// Admin-Ecke und Word Power. Lädt die Seite erst beim Öffnen (nachladen in beta/app.html)
let WP_LAEDT = false;

const wpDarf = f => darf(f, !wpVoll());

function wordpower() {
  const hoeren = wpDarf('wp-transkript'), text = wpDarf('wp-text');
  $('wp-normal').hidden = $('wp-modelle').hidden = !wpVoll();
  if (SERVER && !WP && !WP_LAEDT && hoeren) {  // Server: Prompts mit dem Tarif statt mit Passwort
    WP_LAEDT = true;
    api('geschuetzt/wordpower').then(j => { WP = j; }, e => status(e.message, true)).finally(() => { WP_LAEDT = false; if (WP && document.body.dataset.ansicht === 'wordpower') wordpower(); });
  }
  // Server: Vorlage für alle, Transkript ab Pro, den Hausaufgaben-Entwurf gibt es nur in der Admin-Ecke
  $('wp-tteil').hidden = !hoeren;
  $('wp-tsperre').replaceChildren(...hoeren ? [] : [sperrkarte('wp-transkript', true)]);
  $('wp-schritt2').hidden = !text; $('wp-vorlage').hidden = text;
  $('wp-zeile').textContent = text ? ue('Vom YouTube-Talk zum Hausaufgaben-Entwurf', 'From YouTube talk to homework draft') : hoeren ? ue('Talks mitschreiben, Vorlage mit deinen Wörtern', 'Transcribe talks, template with your words') : ue('Die Word-Power-Vorlage mit deinen Wörtern', 'The Word Power template with your words');
  const teile = wpTeile();
  if (!teile.some(([k]) => k === WPT.teil)) WPT.teil = 'journal';
  $('wp-teile').hidden = teile.length < 2;
  $('wp-teile').replaceChildren(...teile.map(([k, name]) => el('button', { type: 'button', 'aria-current': WPT.teil === k ? 'true' : null, onclick: () => wpTeil(k) }, name)));
  const journal = WPT.teil === 'journal';
  $('wp-sperre').hidden = !!WP || !journal; $('wp-werk').hidden = !journal || !SERVER && !WP; $('wp-extra').hidden = journal;
  if (!journal && WPT.gezeigt !== WPT.teil) wpExtra();
  $('wp-dl').disabled = !$('wp-out').value.trim();
  wpVorlage();
  eaZeigen();
}

// Vorlage: das Word Power Journal mit den eigenen Word Partnerships und leeren Feldern, ganz ohne KI
function wpVorlage() {
  const w = $('wp-woerter').value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 30), n = w.length;
  const feld = (name, wert = '') => el('p', {}, el('b', {}, name + ':'), ' ' + wert);
  $('wp-vblatt').replaceChildren(...[
    el('h2', {}, 'Word Power Journal: Week [X]'),
    feld('Name', '[ ] | Communication in Business'), feld('Talk', '[Speaker, Title] ([length])'), feld('Link'), feld('Summary'), feld('Accent checked', '[US / UK / …]'),
    el('h2', {}, 'Word partnerships'),
    w.flatMap((x, i) => [el('h3', {}, `${i + 1}. ${x} (≈ [mm:ss])`), feld('Sentence', '"[ ]"'), ...['Explanation', 'Antonym', 'Synonym', 'Association'].map(l => feld(l))]),
    el('h2', {}, 'Vocabulary learning strategies'), feld('Strategy 1'), feld('Strategy 2'), feld('Plan'),
    el('h2', {}, 'Progress'),
    el('table', {}, el('tr', {}, el('th', {}, 'Word partnership'), el('th', {}, 'Used in rehearsal video'), el('th', {}, 'Used in class')),
      w.map(x => el('tr', {}, el('td', {}, x), el('td'), el('td')))),
    feld('Number used', `__ / ${n}`), feld('Not used'), feld('Rehearsal video link'),
    el('h2', {}, 'After class'), feld('Word partnerships activated in class', `__ / ${n}`), feld('Final video link')].flat());
  $('wp-vblatt').hidden = !n; $('wp-vdl').disabled = !n;
  $('wp-vst').textContent = n ? `${n} Word Partnership${n === 1 ? '' : 's'}${n === 10 ? '' : ue(', die Vorlage im Kurs hat 10', ', the course template has 10')}` : '';
}

// Nur privat (Server: Admin-Ecke; eigene Version: Word Power entsperrt): die Aufgaben der Woche aus der Task List des Englischkurses
// finden und einzeln erledigen lassen, bei Rechercheaufgaben (etwa „such ein passendes YouTube-Video“) mit Websuche.
const EA = { liste: liesJson('en-aufgaben'), ergebnis: liesJson('en-ergebnisse') || {}, laeuft: null, hinweis: '', fehler: '', start: 0 };

const EA_FINDEN = tag => `Du bekommst alle Unterlagen eines Englischkurses (Communication in Business) an der Universität Innsbruck aus OLAT, darunter Aufgabenlisten (task lists, weekly tasks, homework). Heute ist ${tag}. Finde die Aufgaben, die als Nächstes zu erledigen sind, also diese Woche bzw. bis zur nächsten Einheit, mit allen Details aus der Aufgabenstellung.
Antworte ausschließlich mit JSON: {"woche": "z. B. Week 4, 21–27 October", "aufgaben": [{"titel": "kurz", "beschreibung": "die vollständige Aufgabenstellung mit allen Vorgaben (Umfang, Format, Abgabeweg)", "frist": "JJJJ-MM-TT oder null", "art": "recherche, schreiben, sprechen, lesen oder sonstiges"}]}
Ist nichts eindeutig, liefere die wahrscheinlichsten Aufgaben und schreib in die beschreibung, worauf du dich stützt.`;

const EA_MACHEN = `Du erledigst für einen Studenten (Wirtschaftsenglisch, Communication in Business, Universität Innsbruck, Niveau B2 bis C1) eine Hausaufgabe aus der Task List seines Kurses. Liefere das fertige Ergebnis auf Englisch in Markdown, so wie er es abgeben oder im Kurs verwenden kann, im Ton eines guten Studenten (nicht wie ein Lehrbuch).
Ist die Aufgabe, etwas zu finden (etwa ein passendes YouTube-Video, einen Artikel oder ein Beispiel), such im Web und nenn 2 bis 3 konkrete Treffer mit Titel, Link, Länge (wenn bekannt) und je zwei Sätzen, warum er passt; empfiehl einen davon. Erfinde keine Links und keine Videos: nur, was die Suche wirklich gefunden hat.
Am Ende ein kurzer Abschnitt "### Für dich" auf Deutsch: was er selbst noch tun, anpassen oder prüfen sollte, bevor er es abgibt.`;

const eaMerken = () => { merk('en-aufgaben', JSON.stringify(EA.liste)); merk('en-ergebnisse', JSON.stringify(EA.ergebnis)); };

async function eaLauf(was, arbeit) {
  if (EA.laeuft) return;
  Object.assign(EA, { laeuft: was, fehler: '', hinweis: 'Startet …', start: Date.now() });
  const uhr = setInterval(() => presseZeigen('ea', EA), 1000);
  eaZeigen(); await wach(true);
  try { await arbeit(); } catch (e) { EA.fehler = wpWarum(e); }
  clearInterval(uhr); wach(false); kosten();
  EA.laeuft = null; eaMerken(); eaZeigen();
}

const eaFinden = () => eaLauf('finden', async () => {
  const f = Object.keys(R).find(x => /englisch|english/i.test(x));
  if (!f) throw new Error('Kein Englisch-Fach gefunden. Erst den OLAT-Abgleich laufen lassen.');
  const q = await quelle(f);
  EA.hinweis = 'Liest die Task List …';
  const { text } = await strom({ ...MODELLE[Object.keys(MODELLE)[0]], feature: 'wp-text', response_format: { type: 'json_object' }, messages: [
    { role: 'system', content: EA_FINDEN(`${TAG} (${HEUTE})`) }, { role: 'user', content: zumLesen(q).map(d => `=== ${d.art.toUpperCase()}: ${d.datei} ===\n${d.text.slice(0, 40000)}`).join('\n\n') }] },
    () => { EA.hinweis = 'Schreibt die Liste …'; }, () => { EA.hinweis = 'Sucht die Aufgaben dieser Woche …'; });
  const j = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  EA.liste = { woche: String(j.woche || ''), aufgaben: (Array.isArray(j.aufgaben) ? j.aufgaben : []).filter(a => a?.titel), stand: HEUTE };
  EA.ergebnis = {};
});

const eaMachen = (i, notiz) => eaLauf(i, async () => {
  const a = EA.liste.aufgaben[i];
  const { text } = await strom({ model: wpModell('wpText'), ...wpDenken('wpText'), feature: 'wp-text', plugins: [{ id: 'web', max_results: 6 }], messages: [
    { role: 'system', content: EA_MACHEN },
    { role: 'user', content: `Aufgabe: ${a.titel}\n${a.beschreibung}${a.frist ? `\nFrist: ${a.frist}` : ''}${notiz ? `\n\nWünsche des Studenten: ${notiz}` : ''}` }] },
    t => { EA.hinweis = `Schreibt … ${t.split(/\s+/).length} Wörter`; }, () => { EA.hinweis = 'Sucht und denkt nach …'; });
  EA.ergebnis[i] = text;
});

function eaZeigen() {
  const s = $('wp-aufgaben'), offen = SERVER ? wpDarf('wp-text') : !!WP;
  s.hidden = !offen;
  if (!offen) return;
  const L = EA.liste;
  s.replaceChildren(el('h2', { id: 'wp-s4' }, el('span', { class: 'nr' }, '3'), ' Wochenaufgaben (privat)'),
    el('p', { class: 'klein' }, 'Liest die Task List aus deinen Englisch-Unterlagen, listet, was diese Woche ansteht, und erledigt jede Aufgabe auf Knopfdruck; Rechercheaufgaben wie „such ein passendes YouTube-Video“ mit Websuche. Nur für dich sichtbar.'),
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', type: 'button', disabled: !!EA.laeuft, onclick: eaFinden }, L ? 'Aufgaben neu suchen' : 'Aufgaben dieser Woche finden'),
      L && el('span', { class: 'meta' }, `${L.woche || 'Stand'} · gesucht am ${kurz(L.stand)}`)),
    EA.laeuft === 'finden' && presse('ea', EA), EA.fehler && el('p', { class: 'fehlertext' }, EA.fehler),
    L && (L.aufgaben.length ? el('ol', { class: 'ea-liste' }, L.aufgaben.map((a, i) => {
      const notiz = el('input', { type: 'text', placeholder: 'Wünsche, optional: z. B. Video höchstens 10 Minuten, britischer Akzent', autocomplete: 'off' });
      return el('li', { class: 'schritt' }, el('h3', {}, a.titel, a.frist && el('span', { class: 'meta' }, ` · bis ${kurz(a.frist)}`)), el('p', { class: 'klein' }, a.beschreibung),
        el('div', { class: 'knopfreihe' }, notiz, el('button', { class: 'knopf voll', type: 'button', disabled: !!EA.laeuft, onclick: () => eaMachen(i, notiz.value.trim()) }, EA.ergebnis[i] ? 'Neu machen' : 'Erledigen')),
        EA.laeuft === i && presse('ea', EA),
        EA.ergebnis[i] && [markdown(el('div', { class: 'text blatt-wp' }), EA.ergebnis[i]),
          el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', onclick: e => kopieren(e, EA.ergebnis[i]) }, 'Kopieren'))]);
    })) : el('p', { class: 'leer' }, 'Keine Aufgaben gefunden. Steht die Task List schon in OLAT?')));
}

const WPT = { teil: merk('wp-teil') || 'journal', gezeigt: null, runde: null, uhr: liesJson('wp-uhr'), ergebnis: null, laeuft: null };

const reflexionDa = () => !SERVER || !!TARIFE?.reflexion || wpVoll();

const wpTeile = () => [['journal', 'Journal'], ...wpExtrasDa() ? [['glossar', ue('Glossar', 'Glossary')], ['trainer', 'Trainer'], ['zeit', 'Time Log']] : [], reflexionDa() && ['reflexion', 'Reflection']].filter(Boolean);

function wpTeil(k) {
  WPT.teil = k; WPT.gezeigt = null; merk('wp-teil', k);
  if (SERVER && ICH && k !== 'journal') api('nutzung', { was: 'seite:wp-' + k }).catch(() => {});
  wordpower();
}

const wpSichern = () => WPJ_D.speichern().catch(e => status(e.message, true));

async function wpExtra() {
  const box = $('wp-extra');
  WPT.gezeigt = WPT.teil;
  if (!WPJ) {
    box.replaceChildren(el('p', { class: 'meta' }, ue('Lädt …', 'Loading …')));
    try { WPJ = await WPJ_D.laden(); } catch (e) { WPT.gezeigt = null; return box.replaceChildren(...ladeFehler(e, wpExtra)); }
    for (const k of ['eintraege', 'log', 'refl']) WPJ[k] ??= [];
  }
  box.replaceChildren(...({ glossar: wpGlossar, trainer: wpTrainer, zeit: wpZeit, reflexion: wpReflexion }[WPT.teil] || (() => []))());
}

const wpNeu = () => { WPT.gezeigt = null; if (document.body.dataset.ansicht === 'wordpower') wordpower(); };

// Der Satz aus dem Talk: aus dem Transkript, wenn der Ausdruck darin steht (ohne „to“ vorn, Groß- und Kleinschreibung egal)
function satzFinden(text, ausdruck) {
  const such = ausdruck.replace(/^to\s+/i, '').trim().toLowerCase();
  if (!such || !text) return '';
  const saetze = text.replace(/\[[^\]]*\]|\b\d{1,2}:\d\d(:\d\d)?\b/g, ' ').replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/);
  return (saetze.find(s => s.toLowerCase().includes(such)) || '').trim().slice(0, 400);
}

function wpGlossar() {
  const E = WPJ.eintraege, n = E.length, wochen = [...new Set(E.map(e => e.woche))].sort((a, b) => b - a);
  const naechste = (wochen[0] || 0) + 1;
  const f = el('form', { class: 'schritt wp-neu', onsubmit: e => {
    e.preventDefault();
    const x = e.target.elements, woche = Math.max(1, Math.round(+x.woche.value || naechste)), talk = x.talk.value.trim();
    const neu = x.woerter.value.split('\n').map(s => s.trim()).filter(Boolean).filter(a => !E.some(e => e.woche === woche && e.ausdruck.toLowerCase() === a.toLowerCase()));
    if (!neu.length) return status(ue('Schreib mindestens eine neue Word Partnership hinein, eine pro Zeile.', 'Enter at least one new word partnership, one per line.'), true);
    const transkript = $('wp-out').value;
    for (const a of neu) E.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), woche, talk, ausdruck: a.slice(0, 120), satz: satzFinden(transkript, a),
      erklaerung: '', synonym: '', antonym: '', assoziation: '', probe: false, kurs: false, box: 0, faellig: HEUTE });
    wpSichern(); status(ue(`${neu.length} im Glossar.`, `${neu.length} added to the glossary.`)); wpNeu();
  } },
    el('h2', {}, ue('Neue Woche ins Glossar', 'Add a week to the glossary')),
    el('div', { class: 'wp-felder schmal' }, el('label', { class: 'feld' }, ue('Woche', 'Week'), el('input', { name: 'woche', type: 'number', min: 1, max: 30, value: naechste })),
      el('label', { class: 'feld' }, 'Talk', el('input', { name: 'talk', type: 'text', value: wpTitel, autocomplete: 'off', placeholder: 'Speaker, Title' }))),
    el('label', { class: 'feld' }, ue('Word Partnerships, eine pro Zeile', 'Word partnerships, one per line'),
      el('textarea', { name: 'woerter', rows: 5, spellcheck: 'false', autocapitalize: 'off', placeholder: 'devolve into an argument\nraise awareness\n…' }, E.some(e => e.woche === naechste - 1) ? '' : $('wp-woerter').value)),
    el('p', { class: 'meta' }, ue('Den Satz aus dem Talk holt der Lernhelfer aus deinem Transkript, wenn du eins hast. Explanation, Synonym, Antonym und Association schreibst du selbst: Genau dabei lernst du die Wörter.',
      'The Lernhelfer takes the sentence from your transcript if you have one. You write the explanation, synonym, antonym and association yourself: that is exactly how you learn the words.')),
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll' }, ue('Ins Glossar übernehmen', 'Add to glossary'))));
  const feld = (e, k, name) => el('label', { class: 'feld' }, name, el('input', { type: 'text', value: e[k], autocomplete: 'off', spellcheck: 'true', lang: 'en', onchange: ev => { e[k] = ev.target.value.trim(); wpSichern(); } }));
  const karte = e => {
    const voll = ['erklaerung', 'synonym', 'antonym', 'assoziation'].filter(k => e[k]).length;
    return el('details', { class: 'wp-eintrag' }, el('summary', {}, el('b', {}, e.ausdruck),
      el('span', { class: 'meta' }, `${voll}/4`, e.probe && ue(' · im Probevideo', ' · in rehearsal'), e.kurs && ue(' · im Kurs', ' · in class'))),
      el('label', { class: 'feld' }, ue('Satz aus dem Talk', 'Sentence from the talk'), el('textarea', { rows: 2, lang: 'en', onchange: ev => { e.satz = ev.target.value.trim(); wpSichern(); } }, e.satz)),
      el('div', { class: 'wp-felder' }, feld(e, 'erklaerung', 'Explanation'), feld(e, 'synonym', 'Synonym'), feld(e, 'antonym', 'Antonym'), feld(e, 'assoziation', 'Association')),
      el('div', { class: 'knopfreihe' },
        el('label', { class: 'haken' }, el('input', { type: 'checkbox', checked: e.probe, onchange: ev => { e.probe = ev.target.checked; wpSichern(); } }), ue('im Probevideo benutzt', 'used in rehearsal video')),
        el('label', { class: 'haken' }, el('input', { type: 'checkbox', checked: e.kurs, onchange: ev => { e.kurs = ev.target.checked; wpSichern(); } }), ue('im Kurs benutzt', 'used in class')),
        el('button', { class: 'knopf', type: 'button', onclick: () => { if (!confirm(ue(`„${e.ausdruck}“ löschen?`, `Delete "${e.ausdruck}"?`))) return; E.splice(E.indexOf(e), 1); wpSichern(); wpNeu(); } }, ue('Löschen', 'Delete'))));
  };
  return [
    el('section', { class: 'block' }, el('div', { class: 'block-kopf' }, el('h2', {}, ue('Dein Glossar', 'Your glossary')), el('p', { class: 'meta' }, ue(`${n} von 120 Word Partnerships`, `${n} of 120 word partnerships`))),
      el('div', { class: 'arena-balken', role: 'progressbar', 'aria-label': ue('Fortschritt zum Kursziel 120', 'Progress towards the course goal of 120'), 'aria-valuemin': 0, 'aria-valuemax': 120, 'aria-valuenow': n },
        el('span', { style: `width:${Math.min(100, n / 1.2)}%` })),
      el('p', { class: 'meta' }, ue('Laut Syllabus sollst du im Semester 120 Ausdrücke aktivieren und ein Glossar anlegen. Hier hast du es an einem Ort, mit dem Satz aus dem Talk.',
        'According to the syllabus you activate 120 phrases this semester and create a glossary. Here it is in one place, with the sentence from the talk.'))),
    f,
    ...wochen.map(w => el('section', { class: 'block' }, el('div', { class: 'block-kopf' }, el('h2', {}, `Week ${w}`), el('p', { class: 'meta' }, E.find(e => e.woche === w && e.talk)?.talk || '')),
      el('div', { class: 'wp-liste' }, E.filter(e => e.woche === w).map(karte)))),
    n > 0 && el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', onclick: wpGlossarDatei }, ue('Glossar herunterladen (.html, öffnet in Word)', 'Download glossary (.html, opens in Word)'))),
  ].filter(Boolean);
}

function wpGlossarDatei() {
  const E = WPJ.eintraege, wochen = [...new Set(E.map(e => e.woche))].sort((a, b) => a - b), x = s => escHtml(s || '');
  const html = wochen.map(w => `<h2>Week ${w}${E.find(e => e.woche === w && e.talk) ? ': ' + x(E.find(e => e.woche === w && e.talk).talk) : ''}</h2><table><tr><th>Word partnership</th><th>Sentence</th><th>Explanation</th><th>Synonym</th><th>Antonym</th><th>Association</th></tr>`
    + E.filter(e => e.woche === w).map(e => `<tr><td><b>${x(e.ausdruck)}</b></td><td>${x(e.satz)}</td><td>${x(e.erklaerung)}</td><td>${x(e.synonym)}</td><td>${x(e.antonym)}</td><td>${x(e.assoziation)}</td></tr>`).join('') + '</table>').join('');
  speichern(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Word Power Glossary</title><style>${WP_DOC_CSS}</style></head><body><h1>Word Power Glossary</h1><p>${E.length} word partnerships</p>${html}</body></html>`,
    'word-power-glossar.html', 'text/html;charset=utf-8');
}

// Trainer: was fällig ist, nach 1, 2, 4, 8 und 16 Tagen wieder; was nicht sitzt, gleich nochmal
const WP_ABSTAND = [1, 2, 4, 8, 16];

function wpTrainer() {
  const E = WPJ.eintraege, faellig = E.filter(e => (e.faellig || HEUTE) <= HEUTE), luecke = E.filter(e => e.satz && satzLuecke(e));
  const R = WPT.runde;
  if (!E.length) return [el('p', { class: 'leer' }, ue('Erst Word Partnerships ins Glossar übernehmen, dann geht es hier los.', 'Add word partnerships to the glossary first, then training starts here.'))];
  const starten = (modus, alle) => {
    const pool = modus === 'luecke' ? (alle ? luecke : luecke.filter(e => faellig.includes(e))) : alle ? E : faellig;
    if (!pool.length) return status(ue('Dafür ist gerade nichts da.', 'Nothing to practise for this right now.'), true);
    WPT.runde = { modus, liste: mischen(pool).slice(0, 20), i: 0, gewusst: 0, falsch: [], um: false, antwort: null };
    wpNeu();
  };
  if (!R || R.i >= R.liste.length) return [
    R && el('p', { class: 'arena-lob' }, ue(`${R.gewusst} von ${R.liste.length} gewusst.`, `${R.gewusst} of ${R.liste.length} correct.`), R.falsch.length ? ue(` Noch nicht sicher: ${R.falsch.map(e => e.ausdruck).join(', ')}.`, ` Not yet sure: ${R.falsch.map(e => e.ausdruck).join(', ')}.`) : ''),
    el('div', { class: 'kacheln' }, kachel(ue('Heute dran', 'Due today'), faellig.length, ue('nach Wiederholplan', 'by review schedule')), kachel(ue('Im Glossar', 'In glossary'), E.length, ue('Word Partnerships', 'word partnerships')),
      kachel(ue('Sitzt', 'Learnt'), E.filter(e => e.box >= 3).length, ue('auch nach einer Woche noch gewusst', 'still known after a week'))),
    el('section', { class: 'block' }, el('h2', {}, ue('Karteikarten', 'Flashcards')), el('p', { class: 'klein' }, ue('Vorne der Ausdruck, hinten deine eigene Erklärung, Synonym, Antonym und der Satz aus dem Talk.', 'Front: the phrase. Back: your own explanation, synonym, antonym and the sentence from the talk.')),
      el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', type: 'button', disabled: !faellig.length, onclick: () => starten('karte') }, ue(`${faellig.length} fällige üben`, `Practise ${faellig.length} due`)),
        el('button', { class: 'knopf', type: 'button', onclick: () => starten('karte', true) }, ue('Alle mischen', 'Shuffle all')))),
    el('section', { class: 'block' }, el('h2', {}, ue('Lückentext', 'Fill the gap')), el('p', { class: 'klein' }, ue('Der Satz aus dem Talk mit einer Lücke. Du tippst den Ausdruck ein, als Hilfe steht deine Erklärung dabei.', 'The sentence from the talk with a gap. You type the phrase; your explanation is there as a hint.')),
      luecke.length ? el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', type: 'button', onclick: () => starten('luecke', true) }, ue(`${luecke.length} Sätze üben`, `Practise ${luecke.length} sentences`)))
        : el('p', { class: 'meta' }, ue('Dafür braucht ein Eintrag den Satz aus dem Talk, in dem der Ausdruck vorkommt.', 'For this an entry needs the sentence from the talk that contains the phrase.'))),
  ].filter(Boolean);
  const e = R.liste[R.i], weiter = gewusst => {
    if (gewusst) { R.gewusst++; e.box = Math.min(5, (e.box || 0) + 1); e.faellig = plusTage(WP_ABSTAND[e.box - 1]); }
    else { R.falsch.push(e); e.box = 0; e.faellig = HEUTE; }
    R.i++; R.um = false; R.antwort = null; wpSichern(); wpNeu();
  };
  const kopf = el('p', { class: 'fortschritt meta' }, `${R.i + 1} / ${R.liste.length}`);
  if (R.modus === 'karte') {
    const karte = el('button', { class: `karte${R.um ? ' um' : ''}`, type: 'button', 'aria-label': ue(`Karte ${e.ausdruck}. Tippen zum Umdrehen.`, `Card ${e.ausdruck}. Tap to flip.`),
      onclick: ev => { R.um = ev.currentTarget.classList.toggle('um'); ev.currentTarget.querySelector('.seite-h').setAttribute('aria-hidden', String(!R.um)); } },
      el('span', { class: 'innen' },
        el('span', { class: 'seite-v' }, el('span', { class: 'pille' }, `Week ${e.woche}`), el('span', { class: 'begriff', lang: 'en' }, e.ausdruck), el('span', { class: 'hinweis' }, ue('Tippen zum Umdrehen', 'Tap to flip'))),
        el('span', { class: 'seite-h', 'aria-hidden': String(!R.um) },
          el('span', { class: 'definition', lang: 'en' }, e.erklaerung || ue('Noch keine Erklärung: trag sie im Glossar ein.', 'No explanation yet: add it in the glossary.')),
          (e.synonym || e.antonym) && el('span', { class: 'hinweis', lang: 'en' }, [e.synonym && `≈ ${e.synonym}`, e.antonym && `≠ ${e.antonym}`].filter(Boolean).join(' · ')),
          e.satz && el('span', { class: 'hinweis', lang: 'en' }, '„', markiert(e.satz, e.ausdruck), '“'))));
    return [el('div', { class: 'lexikon-karte' }, kopf, karte, el('div', { class: 'karten-aktionen' },
      el('button', { class: 'knopf', type: 'button', onclick: () => weiter(false) }, ue('Nochmal', 'Again')), el('button', { class: 'knopf voll', type: 'button', onclick: () => weiter(true) }, ue('Gewusst', 'Knew it')))),
      el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', onclick: () => { WPT.runde = null; wpNeu(); } }, ue('Beenden', 'Stop')))];
  }
  const [vor, nach] = satzLuecke(e), eingabe = el('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', lang: 'en', 'aria-label': ue('Fehlender Ausdruck', 'Missing phrase'), value: R.antwort ?? '' });
  const pruefen = ev => { ev.preventDefault(); if (R.antwort != null) return; R.antwort = eingabe.value; wpNeu(); };
  const richtig = R.antwort != null && gleich(R.antwort, satzTreffer(e));
  return [el('form', { class: 'schritt wp-luecke', onsubmit: pruefen }, kopf,
    el('p', { class: 'wp-satz', lang: 'en' }, vor, el('span', { class: 'wp-gap' }, R.antwort == null ? '_____' : satzTreffer(e)), nach),
    e.erklaerung && el('p', { class: 'meta' }, ue('Deine Erklärung: ', 'Your explanation: '), el('span', { lang: 'en' }, e.erklaerung), ` · ${satzTreffer(e)[0]}…`),
    R.antwort == null ? el('div', { class: 'zeile' }, eingabe, el('button', { class: 'knopf voll' }, ue('Prüfen', 'Check')))
      : [el('p', { class: richtig ? 'arena-lob' : 'fehlertext' }, richtig ? ue('Richtig!', 'Correct!') : ue(`Gesucht war „${satzTreffer(e)}“, du hattest „${R.antwort}“.`, `The answer was "${satzTreffer(e)}", you wrote "${R.antwort}".`)),
        el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', type: 'button', autofocus: true, onclick: () => weiter(richtig) }, ue('Weiter', 'Next')),
          !richtig && el('button', { class: 'knopf', type: 'button', onclick: () => weiter(true) }, ue('Hatte ich doch richtig', 'I was right after all')))]),
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', onclick: () => { WPT.runde = null; wpNeu(); } }, ue('Beenden', 'Stop')))];
}

const satzTreffer = e => { const such = e.ausdruck.replace(/^to\s+/i, '').trim(), i = e.satz.toLowerCase().indexOf(such.toLowerCase()); return i < 0 ? '' : e.satz.slice(i, i + such.length); };

const satzLuecke = e => { const w = satzTreffer(e); if (!w) return null; const i = e.satz.indexOf(w); return [e.satz.slice(0, i), e.satz.slice(i + w.length)]; };

// Time Log: Stoppuhr (läuft auf dem Gerät weiter, auch nach dem Neuladen) und Einträge von Hand; Summen je Woche und fürs Semester
const wpArten = () => [['wordpower', 'Word Power', 50], ['reflexion', 'Reflection', 40], ['assignment', 'Assignment', 40], ['vorbereitung', ue('Vor- und Nachbereitung', 'Preparation and follow-up'), 40], ['sonst', ue('Sonstiges', 'Other'), 0]];

const wpArt = k => wpArten().find(a => a[0] === k)?.[1] || k;

const stunden = min => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} h`;

let WP_UHR_TICK = null;

function wpZeit() {
  const L = WPJ.log, U = WPT.uhr;
  clearInterval(WP_UHR_TICK);
  const anzeige = el('b', { class: 'arena-gross' }, U ? minuten(Date.now() - U.start) : '0:00');
  if (U) WP_UHR_TICK = setInterval(() => { if (document.body.dataset.ansicht !== 'wordpower' || WPT.teil !== 'zeit') return clearInterval(WP_UHR_TICK); anzeige.textContent = minuten(Date.now() - U.start); }, 1000);
  const eintragen = (datum, min, art, notiz) => { L.push({ id: Date.now().toString(36), datum, min, art, notiz: notiz.slice(0, 200) }); L.sort((a, b) => b.datum.localeCompare(a.datum)); wpSichern(); };
  const arten = wert => el('select', { name: 'art' }, wpArten().map(([k, n]) => el('option', { value: k, selected: k === wert }, n)));
  const uhrForm = el('form', { class: 'schritt', onsubmit: e => {
    e.preventDefault();
    if (U) {
      const min = Math.round((Date.now() - U.start) / 60e3);
      if (min > 0) eintragen(iso(new Date(U.start)), min, U.art, U.notiz);
      WPT.uhr = null; merk('wp-uhr', null); status(min > 0 ? ue(`${min} Minuten eingetragen.`, `${min} minutes logged.`) : ue('Weniger als eine Minute, nichts eingetragen.', 'Less than a minute, nothing logged.'));
    } else { WPT.uhr = { start: Date.now(), art: e.target.elements.art.value, notiz: e.target.elements.notiz.value.trim() }; merk('wp-uhr', JSON.stringify(WPT.uhr)); }
    wpNeu();
  } },
    el('h2', {}, ue('Stoppuhr', 'Stopwatch')),
    U ? el('p', {}, anzeige, el('span', { class: 'meta' }, ` · ${wpArt(U.art)}${U.notiz ? ' · ' + U.notiz : ''}`))
      : el('div', { class: 'wp-felder' }, el('label', { class: 'feld' }, ue('Woran', 'Activity'), arten('wordpower')), el('label', { class: 'feld' }, ue('Notiz ', 'Note '), el('input', { name: 'notiz', type: 'text', autocomplete: 'off', placeholder: ue('z. B. TED-Talk ausgesucht', 'e.g. chose a TED talk') }))),
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll' }, U ? ue('Stoppen und eintragen', 'Stop and log') : ue('Starten', 'Start')),
      U && el('button', { class: 'knopf', type: 'button', onclick: () => { WPT.uhr = null; merk('wp-uhr', null); wpNeu(); } }, ue('Verwerfen', 'Discard'))));
  const hand = el('form', { class: 'schritt', onsubmit: e => {
    e.preventDefault();
    const x = e.target.elements, min = Math.round(+x.min.value);
    if (!(min > 0 && min <= 24 * 60) || !x.datum.value) return status(ue('Bitte Datum und Minuten angeben.', 'Please enter date and minutes.'), true);
    eintragen(x.datum.value, min, x.art.value, x.notiz.value.trim()); wpNeu();
  } },
    el('h2', {}, ue('Von Hand eintragen', 'Add manually')),
    el('div', { class: 'zeile2' }, el('label', { class: 'feld' }, ue('Datum', 'Date'), el('input', { name: 'datum', type: 'date', value: HEUTE, max: HEUTE })),
      el('label', { class: 'feld' }, ue('Minuten', 'Minutes'), el('input', { name: 'min', type: 'number', min: 1, max: 1440, step: 1, inputmode: 'numeric' }))),
    el('div', { class: 'wp-felder' }, el('label', { class: 'feld' }, ue('Woran', 'Activity'), arten('wordpower')), el('label', { class: 'feld' }, ue('Notiz ', 'Note '), el('input', { name: 'notiz', type: 'text', autocomplete: 'off' }))),
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf' }, ue('Eintragen', 'Add'))));
  const summe = arten => L.filter(x => arten.includes(x.art)).reduce((s, x) => s + x.min, 0);
  const wochen = [...new Set(L.map(x => iso(new Date(new Date(x.datum + 'T12:00').getTime() - ((new Date(x.datum + 'T12:00').getDay() + 6) % 7) * 864e5))))].sort().reverse();
  const text = () => L.slice().sort((a, b) => a.datum.localeCompare(b.datum)).map(x => `${x.datum};${x.min};${wpArt(x.art)};${(x.notiz || '').replace(/;/g, ',')}`).join('\n');
  return [
    el('div', { class: 'kacheln' },
      kachel('Word Power', stunden(summe(['wordpower'])), ue('von 50 h laut Syllabus', 'of 50 h in the syllabus')),
      kachel(ue('Journal und Assignments', 'Journal and assignments'), stunden(summe(['reflexion', 'assignment', 'vorbereitung'])), ue('von 40 h laut Syllabus', 'of 40 h in the syllabus')),
      kachel(ue('Insgesamt', 'Total'), stunden(summe(wpArten().map(a => a[0]))), ue(`${L.length} Einträge`, `${L.length} entries`))),
    uhrForm, hand,
    ...wochen.map(m => {
      const liste = L.filter(x => x.datum >= m && x.datum < plusTageVon(m, 7));
      return el('section', { class: 'block' }, el('div', { class: 'block-kopf' }, el('h2', {}, ue('Woche ab ', 'Week from ') + new Date(m + 'T12:00').toLocaleDateString(EN ? 'en-GB' : 'de-AT', { day: 'numeric', month: 'short' })),
        el('p', { class: 'meta' }, stunden(liste.reduce((s, x) => s + x.min, 0)))),
        el('ul', { class: 'wp-log' }, liste.map(x => el('li', {}, el('span', {}, new Date(x.datum + 'T12:00').toLocaleDateString(EN ? 'en-GB' : 'de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' })),
          el('span', {}, wpArt(x.art), x.notiz && el('span', { class: 'meta' }, ' · ' + x.notiz)), el('b', {}, `${x.min} min`),
          el('button', { class: 'knopf', type: 'button', 'aria-label': ue('Eintrag löschen', 'Delete entry'), onclick: () => { L.splice(L.indexOf(x), 1); wpSichern(); wpNeu(); } }, '×')))));
    }),
    L.length > 0 && el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', onclick: () => speichern('\ufeffDatum;Minuten;Tätigkeit;Notiz\n' + text(), 'time-log.csv', 'text/csv;charset=utf-8') }, ue('Als Tabelle herunterladen (.csv)', 'Download as table (.csv)')),
      el('button', { class: 'knopf', type: 'button', onclick: e => kopieren(e, text().replace(/;/g, ' · ')) }, ue('Kopieren', 'Copy'))),
  ].filter(Boolean);
}

// Reflection-Feedback: die Richtlinien der Lehrenden als Maßstab; die KI zeigt nur, was fehlt oder falsch ist, und fragt nach
const WP_REFL_AUFTRAG = () => `Du gibst Studierenden Rückmeldung zu einer selbst geschriebenen Reflection für den Kurs „Communication in Business“ (Universität Innsbruck, Wirtschaftsenglisch, erwartetes Schreibniveau B2). Die Richtlinien der Lehrenden verlangen:
- mindestens eine Seite pro Woche (Schrift 11 oder 12, einfacher Zeilenabstand, grob 450 bis 600 Wörter);
- keine Zusammenfassung des Inhalts, sondern eigene Gedanken, Gefühle und Standpunkte: was spannend, auffällig oder langweilig war, die eigene Meinung begründet;
- Bezug auf das, was in und um die Stunde passiert: Inhalte, Aufgaben, Fortschritt, eigenes Verhalten, Zusammenarbeit, Gefühle, Learnings und Key Takeaways;
- Überlegungen zum künftigen Verhalten: nicht nur, was man ändern will, sondern auch wie;
- vor allem Kreativität, Originalität, Authentizität und Ehrlichkeit; sorgfältig Korrektur gelesen.
Hilfreiche Leitfragen der Lehrenden: Key Takeaway in einem Satz; Nutzen für die Karriere und was das Interesse geweckt hat; wann man selbst oder andere am besten waren; Schwierigkeiten und die nächsten Schritte; Zusammenhänge mit dem Studium und dem größeren Kontext.

Wichtig, ohne Ausnahme: Du schreibst nichts für die Person. Keine umformulierten oder verbesserten Sätze, keine Beispielsätze, keine Inhalte oder Ideen zum Übernehmen. Du zeigst nur, wo etwas fehlt oder nicht stimmt, und stellst offene Fragen, mit denen sie selbst weiterdenkt. Bei Sprachfehlern nennst du die Stelle, die Art des Fehlers und die Regel in einem Satz, nie die korrigierte Fassung.
Antworte ausschließlich mit einem JSON-Objekt:
{"woerter": Zahl, "laenge": "passt" oder "knapp" oder "zu kurz", "laenge_kommentar": "ein Satz",
 "reflektiert": {"urteil": "ja" oder "teilweise" oder "nein", "kommentar": "zwei bis drei Sätze, mit einer Stelle als Beleg"},
 "punkte": [{"punkt": "Key Takeaway", "urteil": "da" oder "teilweise" oder "fehlt", "kommentar": "ein bis zwei Sätze"}],
 "naechste_schritte": {"urteil": "konkret" oder "vage" oder "fehlen", "kommentar": "ein bis zwei Sätze"},
 "fragen": ["drei offene Fragen an die Person, die zum tieferen Reflektieren anregen, ohne Antworten vorzugeben"],
 "sprache": [{"zitat": "wörtlich, nur die betroffene Stelle", "art": "Grammatik, Wortwahl, Rechtschreibung, Zeichensetzung oder Stil", "hinweis": "die Regel in einem Satz, ohne Korrektur"}],
 "staerken": ["konkrete Stärke mit kurzem Beleg"]}
punkte: genau diese fünf in dieser Reihenfolge: Key Takeaway, Bezug zu Studium und Beruf, Beste Momente, Schwierigkeiten und nächste Schritte, Zusammenhänge und größerer Kontext. Nicht jede Reflection muss alle Leitfragen beantworten; „fehlt“ ist ein Hinweis, kein Fehler.
sprache: höchstens 15 Stellen, die wichtigsten zuerst. Ehrlich in beide Richtungen: Was gut ist, sagst du genauso klar.
Alle Kommentare, Hinweise und Fragen ${EN ? 'auf Englisch (britisches Englisch, einfach und klar)' : 'auf Deutsch'}, Zitate wörtlich aus dem Text.`;

const woerterVon = s => (s.match(/[\p{L}\p{N}'’-]+/gu) || []).length;

function wpReflexion() {
  const text = el('textarea', { rows: 14, lang: 'en', spellcheck: 'true', placeholder: ue('Deine fertige Reflection hier einfügen …', 'Paste your finished reflection here …'), oninput: e => { merk('wp-refl', e.target.value); zahl.textContent = zaehlung(e.target.value); } }, merk('wp-refl') || '');
  const zaehlung = s => { const n = woerterVon(s); return ue(`${n} Wörter`, `${n} words`) + (n ? ue(n >= 450 ? ' · etwa eine Seite oder mehr' : ' · weniger als eine Seite', n >= 450 ? ' · about one page or more' : ' · less than one page') : ''); };
  const zahl = el('span', { class: 'meta' }, zaehlung(text.value)), a = WPT.ergebnis, L = WPT.laeuft;
  const pille = (wert, gut, mittel) => el('span', { class: `pille ${wert === gut ? 'ok' : wert === mittel ? 'warn' : 'fehler'}` }, wert);
  const holen = async () => {
    if (woerterVon(text.value) < 40) return status(ue('Erst die Reflection einfügen, mindestens ein paar Sätze.', 'Paste the reflection first, at least a few sentences.'), true);
    WPT.laeuft = { hinweis: ue('Liest deine Reflection …', 'Reading your reflection …'), start: Date.now() }; WPT.fehler = ''; wpNeu();
    const uhr = setInterval(() => presseZeigen('wp-refl', WPT.laeuft), 1000);
    await wach(true);
    try {
      const { text: antwort } = await strom({ model: wpModell('wpReflexion'), ...wpDenken('wpReflexion'), feature: 'reflexion', response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: WP_REFL_AUFTRAG() }, { role: 'user', content: text.value }] }, () => { WPT.laeuft.hinweis = ue('Schreibt die Rückmeldung …', 'Writing the feedback …'); }, () => { WPT.laeuft.hinweis = ue('Denkt nach …', 'Thinking …'); });
      const j = JSON.parse(antwort.slice(antwort.indexOf('{'), antwort.lastIndexOf('}') + 1)), liste = x => Array.isArray(x) ? x.filter(Boolean) : [];
      WPT.ergebnis = { ...j, woerter: woerterVon(text.value), punkte: liste(j.punkte), fragen: liste(j.fragen), sprache: liste(j.sprache).filter(s => s.zitat), staerken: liste(j.staerken) };
      WPJ.refl.unshift({ datum: HEUTE, woerter: WPT.ergebnis.woerter, ergebnis: WPT.ergebnis }); WPJ.refl.length = Math.min(WPJ.refl.length, 10); wpSichern();
    } catch (e) { WPT.fehler = wpWarum(e); }
    clearInterval(uhr); wach(false); kosten(); WPT.laeuft = null; wpNeu();
  };
  if (!a && WPJ.refl[0]) WPT.ergebnis = WPJ.refl[0].ergebnis;
  const r = WPT.ergebnis;
  return [
    el('section', { class: 'schritt' }, el('h2', {}, ue('Deine Reflection', 'Your reflection')),
      el('p', { class: 'klein' }, ue('Du schreibst, die KI liest gegen: Länge, ob du reflektierst statt zusammenzufassen, die Leitfragen deiner Lehrenden und Sprachfehler. Sie schreibt keinen Satz um und gibt keine Inhalte vor; verbessern musst du selbst.',
        'You write, the AI reads it through: length, whether you reflect rather than summarise, your lecturer\'s guiding questions and language mistakes. It does not rewrite any sentence or suggest content; you improve it yourself.')),
      text, zahl,
      L ? presse('wp-refl', L) : el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', type: 'button', onclick: holen }, ue('Rückmeldung holen', 'Get feedback'))),
      WPT.fehler && el('p', { class: 'fehlertext' }, WPT.fehler)),
    r && el('section', { class: 'block wp-feedback' }, el('div', { class: 'block-kopf' }, el('h2', {}, ue('Rückmeldung', 'Feedback')), el('p', { class: 'meta' }, ue(`${r.woerter} Wörter`, `${r.woerter} words`))),
      el('ul', { class: 'vt-abgleich' },
        el('li', {}, el('div', { class: 'vt-b-kopf' }, el('span', { class: 'meta' }, ue('Länge', 'Length')), pille(r.laenge, 'passt', 'knapp')), el('p', {}, r.laenge_kommentar)),
        r.reflektiert && el('li', {}, el('div', { class: 'vt-b-kopf' }, el('span', { class: 'meta' }, ue('Reflektiert statt zusammengefasst', 'Reflects rather than summarises')), pille(r.reflektiert.urteil, 'ja', 'teilweise')), el('p', {}, r.reflektiert.kommentar)),
        r.punkte.map(p => el('li', {}, el('div', { class: 'vt-b-kopf' }, el('span', { class: 'meta' }, p.punkt), pille(p.urteil, 'da', 'teilweise')), el('p', {}, p.kommentar))),
        r.naechste_schritte && el('li', {}, el('div', { class: 'vt-b-kopf' }, el('span', { class: 'meta' }, ue('Nächste Schritte', 'Next steps')), pille(r.naechste_schritte.urteil, 'konkret', 'vage')), el('p', {}, r.naechste_schritte.kommentar))),
      r.fragen.length > 0 && [el('h3', {}, ue('Fragen zum Weiterdenken', 'Questions to think further')), el('ol', { class: 'vt-staerken' }, r.fragen.map(f => el('li', {}, f)))],
      r.sprache.length > 0 && [el('h3', {}, ue('Sprache: hier noch einmal hinschauen', 'Language: take another look here')),
        el('ul', { class: 'vt-befunde' }, r.sprache.map(s => el('li', { class: 'vt-befund' }, el('div', { class: 'vt-b-kopf' }, el('span', { class: 'vt-art' }, s.art)), el('p', { class: 'vt-zitat', lang: 'en' }, `„${s.zitat}“`), el('p', {}, s.hinweis))))],
      r.staerken.length > 0 && [el('h3', {}, ue('Das ist gut', 'What works well')), el('ul', { class: 'vt-staerken' }, r.staerken.map(s => el('li', {}, s)))]),
  ].filter(Boolean);
}

// Schlüssel und Zahlungsdaten des Servers: hier eintragen statt in /etc/lernhelfer.env. Geheime Werte schickt der Server nie zurück, nur ob sie gesetzt sind.
const SCHLUESSEL_FELDER = [
  ['LH_OR_KEY', 'OpenRouter-Schlüssel', 'Die KI für alle Konten. openrouter.ai → Keys, am besten mit Monatslimit.'],
  ['LH_PASS_WORDPOWER', 'Passwort Word Power', 'Dasselbe wie in deiner App.'],
  ['LH_BREVO', 'Brevo-API-Schlüssel', 'Für Mails (Bestätigung, Passwort, Zahlungen). brevo.com → SMTP & API → API Keys.'],
  ['LH_ABSENDER', 'Absender der Mails', 'Muss bei Brevo als Absender bestätigt sein.'],
  ['LH_GOOGLE_ID', 'Google: Client-ID', 'Für „Weiter mit Google“. console.cloud.google.com → Google Auth Platform → Clients. Endet auf .apps.googleusercontent.com.'],
  ['LH_GOOGLE_GEHEIM', 'Google: Clientschlüssel', 'Steht beim selben Client. Der Knopf erscheint, sobald beides gesetzt ist.'],
  ['LH_OR_VERWALTUNG', 'OpenRouter Management-Key', 'Nur für Ultra+. openrouter.ai → Settings → Management Keys.'],
  ['LH_AZ_URL', 'Azure-Endpunkt', 'DeepSeek über Azure statt OpenRouter. ai.azure.com → deine Ressource → Übersicht → Endpunkt, etwa https://name.services.ai.azure.com/'],
  ['LH_AZ_KEY', 'Azure-Schlüssel', 'Gleiche Seite, „API-Schlüssel“. Ohne Schlüssel läuft alles über OpenRouter, bei Fehlern auch.'],
  ['LH_AZ_MODELL', 'Azure-Deployment', 'Name des Deployments von DeepSeek V4.1 Flash. Leer: deepseek-v4.1-flash.'],
  ['LH_AZ_PREIS', 'Azure-Preis', '$ pro Mio. Token als Eingabe,Ausgabe, steht im Portal beim Modell. Leer: 0.3,1.2.'],
  ['LH_EMPFAENGER', 'Empfänger der Überweisung', 'Vor- und Nachname, steht auf der Tarifseite.'],
  ['LH_ANSCHRIFT', 'Anschrift für Bestellungen', 'Straße, PLZ Ort, Land. Pflicht in der Vertragsbestätigung und im Widerrufsformular (FAGG).'],
  ['LH_IBAN', 'IBAN', ''], ['LH_BIC', 'BIC', ''], ['LH_PAYPAL', 'PayPal', 'E-Mail-Adresse oder paypal.me-Link.'],
];

function schluesselForm(stand) {
  const hinweis = el('p', { class: 'klein', role: 'status' });
  const fehlt = SCHLUESSEL_FELDER.filter(([n]) => !stand[n]).map(x => x[1]);
  return el('details', { class: 'schritt schluessel', open: fehlt.length > 0 },
    el('summary', {}, el('b', {}, 'Schlüssel und Zahlungsdaten'), ' ', el('span', { class: 'meta' }, fehlt.length ? `${fehlt.length} fehlen` : 'alles gesetzt')),
    el('p', { class: 'klein' }, 'Gilt sofort, ohne Neustart. Gespeichert verschlüsselt auf dem Server; ein Feld leer lassen heißt: unverändert. Was hier steht, geht vor /etc/lernhelfer.env.'),
    el('form', { onsubmit: async e => {
      e.preventDefault();
      const f = e.target, k = f.querySelector('button.voll');
      k.disabled = true; hinweis.textContent = 'Speichere …';
      try { await api('admin/schluessel', Object.fromEntries(new FormData(f))); hinweis.textContent = 'Gespeichert.'; adminZeigen(); }
      catch (err) { hinweis.textContent = err.message; k.disabled = false; }
    } },
      SCHLUESSEL_FELDER.map(([n, name, info]) => {
        const geheim = typeof stand[n] === 'boolean';
        return el('label', { class: 'feld' }, el('span', {}, name, ' ', el('span', { class: 'opt' }, geheim ? (stand[n] ? 'gesetzt' : 'fehlt') : '')),
          el('input', { name: n, type: geheim ? 'password' : 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
            value: geheim ? null : stand[n], placeholder: geheim && stand[n] ? 'gesetzt, zum Ändern neu eintragen' : '' }),
          info && el('span', { class: 'meta' }, info));
      }),
      el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll' }, 'Speichern')), hinweis));
}

const eckeWechsel = () => { WP = null; kontoZeile(); zeichne(); };  // Prompts voll oder öffentlich neu laden

async function adminZeigen() {
  const s = $('admin');
  if (!ICH?.admin) return s.replaceChildren(el('p', { class: 'leer' }, 'Diese Seite gibt es nicht.'));
  if (!ICH.ecke) {
    const hinweis = el('p', { class: 'klein', role: 'status' }, 'Dashboard und volle Werkzeuge, danach 12 Stunden offen auf diesem Gerät.');
    return s.replaceChildren(el('header', { class: 'ausgabe-kopf' }, el('h1', {}, 'Admin-Ecke')),
      el('form', { class: 'sperre', onsubmit: async e => {
        e.preventDefault();
        const k = e.target.querySelector('button');
        k.disabled = true; hinweis.textContent = 'Prüfe …';
        try { ICH = await api('ecke', { passwort: e.target.elements.pw.value, konto:e.target.elements.konto?.value }); eckeWechsel(); }
        catch (err) { hinweis.textContent = err.message; k.disabled = false; }
      } },
        el('label', {}, 'Passwort', el('input', { name: 'pw', type: 'password', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', required: true })),
        el('div', {}, el('button', { class: 'knopf voll' }, 'Öffnen')), hinweis));
  }
  let d;
  try { d = await api('admin'); }
  catch (e) {
    if (e.status === 403) { ICH = await api('ich').catch(() => ICH); if (!ICH.ecke) return adminZeigen(); }  // nach 12 Stunden wieder zu
    return s.replaceChildren(...ladeFehler(e, adminZeigen));
  }
  if (document.body.dataset.ansicht !== 'admin') return;
  const F = d.forum, T = TARIFE.tarife, K = d.kennzahlen, G = d.geld, tag = x => x ? new Date(x).toLocaleDateString('de-AT') : '–', jetzt = Date.now();
  const tun = (pfad, body) => async e => {
    e.currentTarget.disabled = true;
    try { const r = await api(pfad, body); if (r.warnung) alert('Freigeschaltet, aber: ' + r.warnung); } catch (err) { alert(err.message); }
    const y = scrollY, x = [...s.querySelectorAll('.tabelle-rahmen')].map(t => t.scrollLeft);  // nach dem Neuzeichnen dieselbe Stelle, auch seitlich in der Tabelle
    await adminZeigen();
    scrollTo(0, y); s.querySelectorAll('.tabelle-rahmen').forEach((t, i) => { t.scrollLeft = x[i] || 0; });
  };
  ADMIN = d;
  const offen = d.bestellungen.filter(b => b.status !== 'bezahlt'), bezahlt = d.bestellungen.filter(b => b.status === 'bezahlt');
  const betrag = b => euro(b.betrag) + (b.rabatt ? ` (−${euro(b.rabatt)})` : '');
  const anteil = (a, b) => b ? `${Math.round(100 * a / b)} %` : '–';
  const kostet = usd => `${euro(-Math.round(usd * G.kurs * 100) || 0)} (${geld(usd)})`;
  const fix = Math.round(G.fixkosten * 100), komma = x => String(x).replace('.', ',');
  const nutzung = d.funktionen.filter(x => x.art !== 'Gesperrt angetippt');  // meistgenutzt zuerst, wie der Server sortiert
  // Neu dabei: wer neu ist, wer automatisch Ultra (Start) hat und ob die Person die App überhaupt schon benutzt
  const vor = x => { const n = Math.floor((jetzt - x) / 864e5); return n < 1 ? 'heute' : n === 1 ? 'gestern' : `vor ${n} Tagen`; };
  const rolle = k => el('label', { class: 'haken' }, el('input', { type: 'checkbox', checked: k.englisch_bis > jetzt, 'aria-label': `Word Power für ${k.email}`,
    onchange: e => tun('admin/tarif', { konto: k.id, tarif: 'englisch', tage: e.target.checked ? 3650 : 0 })({ currentTarget: e.target }) }), 'Word Power');
  const wer = k => el('span', { class: 'admin-wer' }, el('button', { class: 'admin-konto', type: 'button', title: 'Konto öffnen: Nutzung, Tarif von Hand, Sperren, Löschen', onclick: () => kontoNutzung(k.id) }, k.email),
    k.gesperrt ? el('span', { class: 'pille fehler' }, 'gesperrt') : '', ...kontoMarken(k));
  const neuListe = d.konten.filter(k => jetzt - k.erstellt < 14 * 864e5);
  const speichern = body => async e => {  // Formular mit Werten aus der Ecke
    e.preventDefault();
    e.target.elements.knopf.disabled = true;
    try { await api('admin/werte', body(e.target.elements)); } catch (err) { alert(err.message); }
    adminZeigen();
  };
  const startForm = el('form', { class: 'werte-form', onsubmit: speichern(f => ({ 'neu-ultra': f.an.checked ? f.tage.value : '0', tageslimit: f.tageslimit.value })) },
    el('label', { class: 'haken' }, el('input', { type: 'checkbox', name: 'an', checked: d.neuUltra > 0 }), 'Neue Konten bekommen automatisch Ultra (Start)'),
    el('label', {}, 'für so viele Tage', el('input', { name: 'tage', type: 'number', min: 1, step: 1, value: d.neuUltra || 60 })),
    el('label', {}, `Tagesbudget KI für alle in $ (0 = aus, heute ${komma(d.kiHeute)} $${d.azureUsd != null ? `; Azure bisher ${komma(d.azureUsd)} von 100 $` : ''})`, el('input', { name: 'tageslimit', type: 'text', inputmode: 'decimal', value: komma(d.tageslimit) })),
    el('button', { class: 'knopf', name: 'knopf' }, 'Speichern'));
  const werte = el('form', { class: 'werte-form', onsubmit: speichern(f => ({ fixkosten: f.fixkosten.value, kurs: f.kurs.value })) },
    el('label', {}, 'Fixkosten pro Monat in €', el('input', { name: 'fixkosten', type: 'text', inputmode: 'decimal', value: komma(G.fixkosten) })),
    el('label', {}, '1 $ KI kostet dich in €', el('input', { name: 'kurs', type: 'text', inputmode: 'decimal', value: komma(G.kurs) })),
    el('button', { class: 'knopf', name: 'knopf' }, 'Speichern'));
  const ZU = Object.keys(T).filter(t => T[t].preis), L = TARIFE.launch;
  const preise = el('form', { class: 'preis-form', onsubmit: async e => {
    e.preventDefault();
    const f = e.target.elements, body = { verkauf: f.verkauf.checked, launch: f.launch.checked, launchBis: f.launchBis.value };
    for (const t of ZU) body[t] = { launch: f['launch-' + t].value, regulaer: f['regulaer-' + t].value };
    f.knopf.disabled = true;
    try { Object.assign(TARIFE, await api('admin/preise', body)); } catch (err) { alert(err.message); }
    adminZeigen();
  } },
    tabelle(['Tarif', 'Launch-Preis in €', 'Regulär in €', 'Gilt jetzt'], ZU.map(t => [T[t].name,
      el('input', { name: 'launch-' + t, type: 'text', inputmode: 'decimal', value: komma((T[t].launchPreis / 100).toFixed(2)), 'aria-label': `${T[t].name} Launch-Preis` }),
      el('input', { name: 'regulaer-' + t, type: 'text', inputmode: 'decimal', value: komma((T[t].regulaer / 100).toFixed(2)), 'aria-label': `${T[t].name} regulär` }),
      euro(T[t].preis)])),
    el('label', { class: 'haken' }, el('input', { type: 'checkbox', name: 'verkauf', checked: TARIFE.verkauf }), 'Tarife verkaufen: Tarifseite, Bestellen, Ultra-Test und Freunde-Rabatt sichtbar. Ultra (Start) läuft dann wieder ab, frühestens nach 14 Tagen'),
    el('label', { class: 'haken' }, el('input', { type: 'checkbox', name: 'launch', checked: d.launchEin }), 'Launch-Angebot läuft: Launch-Preise, keine Rabatte dazu'),
    el('label', {}, el('span', {}, 'Endet nach diesem Tag ', el('span', { class: 'opt' }, 'leer: bis du es ausschaltest')), el('input', { name: 'launchBis', type: 'date', value: L.tag || '' })),
    el('button', { class: 'knopf', name: 'knopf' }, 'Preise speichern'));
  const englisch = el('form', { class: 'werte-form', onsubmit: speichern(f => ({ 'neu-englisch': f.an.checked ? f.tage.value : '0' })) },
    el('label', { class: 'haken' }, el('input', { type: 'checkbox', name: 'an', checked: d.neuEnglisch > 0 }), 'Neue Konten bekommen Englisch statt Base'),
    el('label', {}, 'für so viele Tage', el('input', { name: 'tage', type: 'number', min: 1, step: 1, value: d.neuEnglisch || 180 })),
    el('button', { class: 'knopf', name: 'knopf' }, 'Speichern'));
  const extras = el('form', { class: 'werte-form', onsubmit: async e => {
    e.preventDefault();
    const f = e.target.elements;
    f.knopf.disabled = true;
    try { await api('admin/werte', { 'wp-extras': f.extras.checked ? 1 : 0, reflexion: f.an.checked ? 1 : 0 }); TARIFE = await api('tarife'); } catch (err) { alert(err.message); }
    adminZeigen();
  } },
    el('label', { class: 'haken' }, el('input', { type: 'checkbox', name: 'extras', checked: d.wpExtras }), 'Glossar, Trainer und Time Log zeigen'),
    el('label', { class: 'haken' }, el('input', { type: 'checkbox', name: 'an', checked: d.reflexion }), 'Reflection-Feedback zeigen'),
    el('button', { class: 'knopf', name: 'knopf' }, 'Speichern'));
  const A = d.arena, P = A.preise;
  const arenaPreise = el('form', { class: 'werte-form', onsubmit: speichern(f => ({ 'arena-art': f.art.value, 'arena-p1': f.p1.value, 'arena-p2': f.p2.value, 'arena-p3': f.p3.value, 'arena-min': f.min.value })) },
    el('label', {}, 'Preis', el('select', { name: 'art' }, [[0, 'keine Preise'], [1, 'Tage Ultra'], [2, 'Rabatt in % auf einen Monat']].map(([w, n]) => el('option', { value: w, selected: P.art === w }, n)))),
    ['p1', 'p2', 'p3'].map((n, i) => el('label', {}, `Platz ${i + 1}`, el('input', { name: n, type: 'number', min: 0, step: 1, value: P.werte[i] }))),
    el('label', {}, 'ab so vielen XP in der Woche', el('input', { name: 'min', type: 'number', min: 0, step: 1, value: P.min })),
    el('button', { class: 'knopf', name: 'knopf' }, 'Speichern'));
  const arenaKnopf = (text, body, frage) => el('button', { class: 'knopf', type: 'button', onclick: e => (!frage || confirm(frage)) && tun('admin/arena', body)(e) }, text);
  const ankuendigung = el('form', { class: 'werte-form ank-form', onsubmit: async e => {
    e.preventDefault();
    const f = e.target.elements, leer = e.submitter?.name === 'weg';
    e.target.querySelectorAll('button').forEach(k => { k.disabled = true; });
    try { await api('admin/ankuendigung', { text: leer ? '' : f.text.value }); TARIFE = await api('tarife'); ankuendigungZeigen(); } catch (err) { alert(err.message); }
    adminZeigen();
  } },
    el('label', {}, 'Steht oben in der App, für alle (auch ohne Konto)', el('textarea', { name: 'text', rows: 3, maxlength: 600, placeholder: 'Etwa: Der OLAT-Abgleich ist bis Montag pausiert. Alles andere geht wie immer.' }, d.ankuendigung?.text || '')),
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', name: 'knopf' }, d.ankuendigung ? 'Ändern' : 'Anzeigen'), d.ankuendigung && el('button', { class: 'knopf', name: 'weg' }, 'Entfernen')));
  const wartung = el('form', { class: 'werte-form wartung-form', onsubmit: async e => {
    e.preventDefault();
    const an = e.submitter?.name !== 'aus';
    if (an && !d.wartung && !confirm('Die Seite jetzt für alle sperren? Alle sehen nur noch die Wartungsseite, auch wer gerade angemeldet ist. Du kommst weiter rein, die Präsentation bleibt offen.')) return;
    e.target.querySelectorAll('button').forEach(k => { k.disabled = true; });
    try { await api('admin/wartung', { an, bis: e.target.elements.bis.value }); } catch (err) { alert(err.message); }
    adminZeigen();
  } },
    el('label', {}, 'Voraussichtlich wieder online', el('input', { name: 'bis', maxlength: 120, placeholder: 'Etwa: heute ab 18 Uhr', value: d.wartung?.bis || '' })),
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', name: 'an' }, d.wartung ? 'Zeit ändern' : 'Seite sperren'), d.wartung && el('button', { class: 'knopf', name: 'aus' }, 'Wieder freigeben')));
  const olat = el('form', { class: 'werte-form', onsubmit: async e => {
    e.preventDefault();
    const aus = e.target.elements.aus.checked;
    if (aus && !confirm('Den Abgleich mit OLAT auf allen Geräten pausieren? Jedes Gerät hört damit bei seinem nächsten Lauf auf, OLAT zu öffnen, bis du ihn wieder freigibst.')) return;
    e.target.elements.knopf.disabled = true;
    try { await api('admin/werte', { 'olat-aus': aus ? 1 : 0 }); } catch (err) { alert(err.message); }
    adminZeigen();
  } },
    el('label', { class: 'haken' }, el('input', { type: 'checkbox', name: 'aus', checked: d.olatAus }), 'OLAT-Abgleich auf allen Geräten pausieren'),
    el('button', { class: 'knopf', name: 'knopf' }, 'Speichern'));

  const stilleForm = el('form', { class: 'werte-form', onsubmit: async e => {
    e.preventDefault();
    try { await api('admin/werte', { 'stille-fehler': e.target.elements.an.checked ? 1 : 0 }); TARIFE = await api('tarife'); } catch (err) { alert(err.message); }
    adminZeigen();
  } },
    el('label', { class: 'haken' }, el('input', { type: 'checkbox', name: 'an', checked: !!TARIFE.stilleFehler }), 'Stille Fehler zählen'),
    el('button', { class: 'knopf' }, 'Speichern'));

  // Zu tun: was auf dich wartet, mit Sprung in den passenden Reiter
  const gemeldet = offen.filter(b => b.status === 'gemeldet'), unbestaetigt = neuListe.filter(k => !k.bestaetigt), markiert = neuListe.filter(k => k.markiert);
  const fehlt = SCHLUESSEL_FELDER.filter(([n]) => ['LH_OR_KEY', 'LH_BREVO'].includes(n) && !d.schluessel[n]).map(x => x[1]);
  const mehr = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
  const zuTun = [
    d.wartung && ['!', 'Die Seite ist wegen Wartung gesperrt. Nur du und wer das Passwort kennt kommen rein.', 'einstellungen'],
    gemeldet.length && [gemeldet.length, `${mehr(gemeldet.length, 'Zahlung ist', 'Zahlungen sind')} als bezahlt gemeldet. Am Konto nachsehen, dann „Geld ist da“.`, 'geld'],
    offen.length > gemeldet.length && [offen.length - gemeldet.length, `${mehr(offen.length - gemeldet.length, 'Bestellung wartet', 'Bestellungen warten')} noch auf das Geld.`, 'geld'],
    d.fehler.length && [d.fehler.length, `${mehr(d.fehler.length, 'Fehlerbericht ist', 'Fehlerberichte sind')} offen, gleich hier darunter.`],
    d.geloest.length && [d.geloest.length, `${mehr(d.geloest.length, 'gelöster Fehlerbericht wartet', 'gelöste Fehlerberichte warten')} noch auf eine Nachricht an die Person, darunter.`],
    d.alarm.length > 0 && ['!', `Alarm: ${d.alarm.map(x => ({ platte: 'die Platte ist fast voll', sicherung: 'die Sicherung ist gescheitert', mail: 'Mails gehen nicht raus' })[x] || x).join(', ')}.`],
    fehlt.length && [fehlt.length, `Es fehlt: ${fehlt.join(', ')}. Ohne ${fehlt.length === 1 ? 'ihn' : 'sie'} gehen KI bzw. Mails nicht.`, 'einstellungen'],
    unbestaetigt.length && [unbestaetigt.length, `${mehr(unbestaetigt.length, 'neues Konto hat', 'neue Konten haben')} die E-Mail noch nicht bestätigt. Bis dahin schreibt die KI für sie nichts.`, 'konten'],
    markiert.length && [markiert.length, `${mehr(markiert.length, 'neues Konto bekam', 'neue Konten bekamen')} Base statt Ultra (Start): gleiches Gerät oder Netz wie frühere Konten. Pille „markiert“.`, 'konten'],
    K.startEndet && [K.startEndet, `Bei ${mehr(K.startEndet, 'Konto endet', 'Konten endet')} Ultra (Start) in den nächsten 7 Tagen.`, 'konten'],
    d.olatAus && ['!', 'Der OLAT-Abgleich ist auf allen Geräten pausiert.', 'einstellungen'],
    F.meldungen.length && [F.meldungen.length, `${mehr(F.meldungen.length, 'Forum-Beitrag ist', 'Forum-Beiträge sind')} gemeldet. Bitte bald ansehen: Als Betreiber musst du zügig reagieren.`, 'forum'],
  ].filter(Boolean);
  const reiterName = n => ADMIN_REITER.find(([x]) => x === n)[1];
  const zahl = { uebersicht: zuTun.length, konten: K.neu7, geld: offen.length, forum: F.meldungen.length };
  const aktiv = ADMIN_REITER.some(([n]) => n === location.hash.split('/')[2]) ? location.hash.split('/')[2] : 'uebersicht';
  const pfeile = e => {  // Pfeiltasten wandern durch die Reiter
    const i = ADMIN_REITER.findIndex(([n]) => n === e.target.id?.slice(3)), w = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (i < 0 || !w) return;
    e.preventDefault();
    const [n] = ADMIN_REITER[(i + w + ADMIN_REITER.length) % ADMIN_REITER.length];
    adminReiter(n); $('ar-' + n).focus();
  };
  const tafel = (n, ...inhalt) => el('section', { id: 'ap-' + n, class: 'admin-tafel', role: 'tabpanel', 'aria-labelledby': 'ar-' + n, hidden: n !== aktiv, tabindex: -1 }, ...inhalt);

  s.replaceChildren(
    el('header', { class: 'ausgabe-kopf admin-kopf' }, el('h1', {}, 'Admin-Ecke'),
      el('p', { class: 'unterzeile' }, el('span', {}, `Stand ${zeitpunkt(jetzt)}`), el('span', {}, 'Bleibt 12 Stunden nach dem Öffnen offen')),
      el('div', { class: 'knopfreihe' },
        el('button', { class: 'knopf', type: 'button', onclick: e => { e.currentTarget.disabled = true; adminZeigen(); } }, 'Aktualisieren'),
        el('a', { class: 'knopf', href: '/roadmap' }, 'Roadmap'),
        el('button', { class: 'knopf', type: 'button', onclick: async e => { e.currentTarget.disabled = true; ICH = await api('ecke-zu', {}).catch(() => ICH); eckeWechsel(); } }, 'Ecke sperren'))),
    el('div', { class: 'admin-reiter', role: 'tablist', 'aria-label': 'Bereiche der Admin-Ecke', onkeydown: pfeile },
      ADMIN_REITER.map(([n, name]) => el('button', { type: 'button', role: 'tab', id: 'ar-' + n, 'aria-controls': 'ap-' + n, 'aria-selected': String(n === aktiv), tabindex: n === aktiv ? 0 : -1, onclick: () => adminReiter(n) },
        name, zahl[n] ? el('span', { class: 'admin-zahl', 'aria-label': `(${zahl[n]})` }, String(zahl[n])) : ''))),

    tafel('uebersicht',
      el('h2', {}, 'Zu tun'),
      zuTun.length ? el('ul', { class: 'admin-todo' }, zuTun.map(([n, text, ziel]) => el('li', {}, el('b', { class: 'admin-zahl' }, String(n)), el('span', {}, text),
        ziel ? el('button', { class: 'knopf', type: 'button', onclick: () => adminReiter(ziel) }, `${reiterName(ziel)} öffnen`) : el('span'))))
        : el('p', { class: 'leer' }, 'Nichts offen: keine Zahlungen, keine Fehlerberichte, alle Schlüssel da.'),
      d.fehler.length > 0 && [el('h2', {}, `Fehlerberichte (${d.fehler.length})`),
        tabelle(['Beschreibung', 'Wann', 'Von', 'Seite', 'Meldungen', 'Gerät', ''], d.fehler.map(f => [el('span', { class: 'umbruch' }, f.text || '–'), zeitpunkt(f.zeit), f.kontakt || '–', f.seite || '–',
          el('span', { class: 'umbruch' }, f.meldung || '–'), el('span', { class: 'umbruch' }, f.geraet || '–'),
          el('span', { class: 'knopfreihe' }, adminMail(f) && el('a', { class: 'knopf', href: adminMail(f) }, 'Antworten'),
            el('button', { class: 'knopf', type: 'button', onclick: tun('admin/fehler', { id: f.id }) }, 'Erledigt'))])),
        el('p', { class: 'meta' }, 'Neue kommen auch per Mail.')],
      d.geloest.length > 0 && [el('h2', {}, `Gelöst, noch ohne Nachricht (${d.geloest.length})`),
        tabelle(['Gemeldet', 'Gelöst', 'Von', 'Seite', 'Beschreibung', ''], d.geloest.map(f => [zeitpunkt(f.zeit), zeitpunkt(f.erledigt), f.kontakt || '–', f.seite || '–',
          el('span', { class: 'umbruch' }, f.text || '–'),
          el('span', { class: 'knopfreihe' }, adminMail(f) && el('a', { class: 'knopf voll', href: adminMail(f) }, 'Schreiben'),
            el('button', { class: 'knopf', type: 'button', onclick: tun('admin/fehler', { id: f.id, abhaken: true }) }, 'Abhaken'))])),
        el('p', { class: 'meta' }, 'Geschrieben oder nicht nötig? Dann abhaken. Gelöste Berichte bleiben 90 Tage gespeichert.')],
      d.pannen.length > 0 && [el('h2', {}, 'Stille Fehler in den letzten 7 Tagen'),
        tabelle(['Wie oft', 'Seite', 'Stelle im Code', 'Art', 'Zuletzt'], d.pannen.map(p => [String(p.n), p.seite, p.stelle, el('span', { class: 'umbruch' }, p.meldung), kurz(p.tag)]))],
      el('h2', {}, 'Neu dabei'),
      neuListe.length ? tabelle(['Wer', 'Registriert', 'Zuletzt aktiv', 'Tarif', 'Rolle'], neuListe.map(k => [wer(k), vor(k.erstellt), k.zuletzt ? vor(k.zuletzt) : 'noch nie', kontoStand(k), rolle(k)]))
        : el('p', { class: 'leer' }, 'In den letzten 14 Tagen hat sich niemand neu registriert.'),
      el('p', { class: 'meta' }, d.neuUltra > 0 ? `Neue Konten bekommen gerade ${TARIFE.verkauf ? `${d.neuUltra} Tage Ultra (Start), danach Base` : 'Ultra (Start), ohne Ende, solange nichts verkauft wird'}. Ändern im Reiter Konten; verlängern oder beenden im Konto unter „Tarif von Hand“.`
        : 'Neue Konten starten gerade mit Base. Ultra (Start) für neue Konten schaltest du im Reiter Konten ein.'),
      el('h2', {}, 'Auf einen Blick'),
      el('div', { class: 'kacheln' },
        kachel('Konten', K.konten, `+${K.neu7} in 7 Tagen, +${K.neu30} in 30 Tagen`),
        kachel('Aktiv in 7 Tagen', K.aktiv7, `${K.aktiv30} in 30 Tagen`),
        kachel('Noch nie benutzt', K.nieAktiv, 'registriert, nie geöffnet'),
        kachel('Automatik wach', K.automatik.wach, `${K.automatik.schlaeft} schlafen, ${K.automatik.neu} noch nie genutzt`),
        kachel('Mit Start-Ultra', K.start, K.startEndet ? `${K.startEndet} enden in 7 Tagen` : d.neuUltra <= 0 ? 'für neue Konten aus' : TARIFE.verkauf ? `neue Konten: ${d.neuUltra} Tage` : 'läuft nicht ab'),
        kachel('Zahlende jetzt', Object.values(K.zahlend).reduce((a, b) => a + b, 0), Object.entries(K.zahlend).map(([t, n]) => `${T[t].name} ${n}`).join(', ')),
        kachel('Im Gratis-Test', K.imTest, `${K.testGenutzt} haben ihn genutzt`),
        kachel('Mit Englisch', K.englisch, d.neuEnglisch > 0 ? `neue Konten bekommen ${d.neuEnglisch} Tage` : 'Aktion für neue Konten aus'),
        kachel('Monatsumsatz (MRR)', euro(K.mrr), 'laufende Tarife mal Monatspreis'),
        kachel(`Gewinn im ${MONAT}`, euro(G.gewinn.monat), `seit Start ${euro(G.gewinn.gesamt)}`)),
      el('h2', {}, 'Vom Konto zur Zahlung'),
      el('div', { class: 'kacheln' }, [['Registriert', K.konten], ['E-Mail bestätigt', K.bestaetigt], ['Gratis-Test genutzt', K.testGenutzt], ['Mindestens einmal bezahlt', K.kunden]]
        .map(([n, x]) => kachel(n, x, `${anteil(x, K.konten)} der Konten`)))),

    tafel('konten',
      el('h2', {}, `Alle Konten (${d.konten.length})`),
      el('p', { class: 'meta' }, 'Adresse antippen: Nutzung Tag für Tag, Tarif von Hand (Beta, Englisch), Bestätigen, Sperren, Löschen.'),
      el('input', { type: 'search', class: 'konten-suche', placeholder: 'Suchen: Adresse, Tarif, „unbestätigt“, „gesperrt“ …', 'aria-label': 'Konten durchsuchen',
        oninput: e => { const q = e.target.value.trim().toLowerCase(); e.target.nextElementSibling.querySelectorAll('tbody tr').forEach(r => { r.hidden = !!q && !r.textContent.toLowerCase().includes(q); }); } }),
      tabelle(['Konto', 'Registriert', 'Zuletzt aktiv', 'Tarif', 'Rolle', `KI im ${MONAT}`, 'KI gesamt', 'Bezahlt', 'Speicher'], d.konten.map(k => [
        wer(k), tag(k.erstellt), tag(k.zuletzt), kontoStand(k), rolle(k),
        geld(k.ki_monat + (k.api?.monat || 0)), geld(k.ki_gesamt + (k.api?.gesamt || 0)), euro(k.bezahlt),
        `${(k.speicher / 1e6).toLocaleString('de-AT', { maximumFractionDigits: 1 })} MB`])),
      el('h2', {}, 'Für neue Konten'),
      el('h3', {}, 'Ultra (Start)'),
      el('p', { class: 'klein' }, d.neuUltra > 0 ? `An: Wer sich jetzt registriert, hat ${d.neuUltra} Tage Ultra (Start), ${TARIFE.verkauf ? 'danach Base' : 'und solange nichts verkauft wird, läuft es nicht ab'}. Ultra (Start) zählt wie Ultra, auch beim KI-Kontingent (6 $ im Monat je Konto).`
        : 'Aus: Neue Konten starten mit Base.'),
      startForm,
      el('h3', {}, 'Aktion Englisch'),
      el('p', { class: 'klein' }, 'Kostenlos: alles aus Base, dazu Vortrag analysieren und YouTube-Talks für Word Power transkribieren. Der Hausaufgaben-Entwurf bleibt bei dir. Einzelne Konten: im Konto unter „Tarif von Hand“ Englisch wählen; dort gibt es für Testerinnen und Tester auch Beta: Rechte wie Ultra, zu sehen nur die Bereiche, die du anhakst.'),
      el('p', { class: 'meta' }, d.neuEnglisch > 0 ? `An: Wer sich jetzt registriert, hat ${d.neuEnglisch} Tage Englisch. Gerade ${K.englisch} ${K.englisch === 1 ? 'Konto' : 'Konten'} mit Englisch.` : `Aus. Gerade ${K.englisch} ${K.englisch === 1 ? 'Konto' : 'Konten'} mit Englisch.`),
      englisch,
      vorstellenTeil(d.neuUltra)),

    tafel('geld',
      el('h2', {}, 'Offene Zahlungen'),
      offen.length ? tabelle(['Zweck', 'Konto', 'Tarif', 'Betrag', 'Stand', ''], offen.map(b => [b.zweck, b.email, `${T[b.tarif].name}, ${b.monate} Mon.`, betrag(b),
        b.status === 'gemeldet' ? `bezahlt gemeldet ${tag(b.gemeldet)}` : `offen seit ${tag(b.erstellt)}`,
        el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', type: 'button', onclick: tun('admin/bezahlt', { id: b.id }) }, 'Geld ist da'),
          el('button', { class: 'knopf', type: 'button', onclick: e => confirm(`${b.zweck} stornieren?`) && tun('admin/storno', { id: b.id })(e) }, 'Storno'))]))
        : el('p', { class: 'leer' }, 'Keine. Geht eine Zahlung ein, erst hier „Geld ist da“ tippen, dann ist der Tarif sofort frei.'),
      el('h2', {}, 'Bezahlt in den letzten 60 Tagen'),
      bezahlt.length ? tabelle(['Zweck', 'Konto', 'Tarif', 'Betrag', 'Am'], bezahlt.map(b => [b.zweck, b.email, `${T[b.tarif].name}, ${b.monate} Mon.`, betrag(b), tag(b.bezahlt)]))
        : el('p', { class: 'leer' }, 'Noch nichts.'),
      el('h2', {}, 'Einnahmen und Kosten'),
      tabelle(['', `Im ${MONAT}`, `Seit Start (${G.laufzeit} ${G.laufzeit === 1 ? 'Monat' : 'Monate'})`], [
        ['Einnahmen', euro(G.einnahmen.monat), euro(G.einnahmen.gesamt)],
        ['KI über den Server', kostet(G.ki.monat), kostet(G.ki.gesamt)],
        ['Ultra+-Schlüssel', kostet(G.api.monat), kostet(G.api.gesamt)],
        ['Fixkosten', euro(-fix || 0), euro(-fix * G.laufzeit || 0)],
        [el('b', {}, 'Gewinn'), el('b', {}, euro(G.gewinn.monat)), el('b', {}, euro(G.gewinn.gesamt))]]),
      el('p', { class: 'meta' }, `Einnahmen vor PayPal-Gebühren, Rabatte schon abgezogen (bisher ${euro(G.rabatte)}). KI-Kosten kommen in Dollar und werden mit deinem Wert umgerechnet.`),
      werte,
      el('h2', {}, 'Letzte sechs Monate'),
      tabelle(['Monat', 'Neue Konten', 'Einnahmen', 'KI-Kosten', 'Gewinn'], d.verlauf.map(v => [
        new Date(v.monat + '-15').toLocaleDateString('de-AT', { month: 'long', year: 'numeric' }), String(v.neu), euro(v.einnahmen), kostet(v.kiUsd), euro(v.gewinn)])),
      el('h2', {}, 'Preise und Launch-Angebot'),
      el('p', { class: 'meta' }, TARIFE.verkauf ? 'Verkauf an: Die Tarifseite ist für alle sichtbar.' : 'Verkauf aus: Niemand sieht Preise, die Tarifseite, den Ultra-Test oder den Freunde-Rabatt, und Bestellen geht nicht.'),
      el('p', { class: 'klein' }, L.aktiv ? `Das Launch-Angebot läuft${L.tag ? ` bis ${new Date(L.tag + 'T12:00').toLocaleDateString('de-AT')}` : ', bis du es ausschaltest'}: Die Tarifseite zeigt die Launch-Preise mit „später …“, Freundes-Rabatte und Gutscheine werden nicht abgezogen und bleiben für danach.`
        : 'Kein Launch-Angebot: Es gelten die regulären Preise, Freundes-Rabatte und Gutscheine werden abgezogen.'),
      preise),

    tafel('nutzung',
      el('h2', {}, 'Funktionen nach Nutzung'),
      el('p', { class: 'klein' }, `Letzte 30 Tage, ${K.aktiv30} aktive ${K.aktiv30 === 1 ? 'Konto' : 'Konten'}. Konten: wie viele verschiedene Konten etwas genutzt haben. Nutzungen: KI-Anfragen, Speichervorgänge oder Seitenaufrufe.`),
      el('div', { class: 'kacheln breit' }, [['Am meisten genutzt', nutzung.filter(x => x.k30).slice(0, 5)], ['Am wenigsten genutzt', nutzung.slice(-5).reverse()]].map(([titel, l]) =>
        el('div', { class: 'kachel' }, el('p', { class: 'meta' }, titel), l.length ? el('ol', { class: 'rangliste' }, l.map(x => el('li', {}, `${x.name}: ${x.k30} ${x.k30 === 1 ? 'Konto' : 'Konten'} `, el('span', {}, `(${x.art})`))))
          : el('p', { class: 'leer' }, 'Noch nichts.')))),
      tabelle(['Bereich', 'Art', 'Konten 7 T', 'Konten 30 T', 'Anteil der aktiven', 'Nutzungen 30 T', 'KI-Kosten 30 T'], d.funktionen.map(x => [x.name, x.art, String(x.k7), String(x.k30),
        el('span', {}, el('span', { class: 'anteil', 'aria-hidden': 'true' }, el('i', { style: `width: ${K.aktiv30 ? Math.min(100, Math.round(100 * x.k30 / K.aktiv30)) : 0}%` })), anteil(x.k30, K.aktiv30)),
        String(x.n30), x.usd30 ? geld(x.usd30) : '–']))),

    tafel('ki',
      el('h2', {}, 'Zur Auswahl'),
      el('p', { class: 'klein' }, 'Zwischen diesen Modellen wählen Pro und Ultra: bei der Wochenausgabe, im Chat, bei Videos und bei Thema lernen. Base schreibt immer mit dem Standard. Bei Thema lernen denkt jedes Modell nur kurz nach (low), damit die erste Erklärung nach Sekunden dasteht; was dort vorausgewählt ist, legst du mit dem Haken bei „Thema“ fest, ohne Haken ist es Gemini 3.8 Flash. Jede ID wird beim Tippen gegen OpenRouter geprüft, mit dem Preis einer Wochenausgabe. Gilt ab dem nächsten Laden der App.'),
      wahlKarte(),
      el('h2', {}, 'Standard, Transkript und Prüfen'),
      el('p', { class: 'klein' }, 'Gilt sofort für alle Konten. Wer selbst ein anderes Modell ausgewählt hat, behält es; neue und Base-Konten nehmen den Standard.'),
      modellKarte(modelle(), async neu => {
        await api('admin/schluessel', { LH_MODELL: neu.model, LH_MODELL_DENKEN: neu.denken, LH_MODELL_TRANSKRIPT: neu.transkript, LH_MODELL_CHECK: neu.check, weg: [!neu.transkript && 'LH_MODELL_TRANSKRIPT', !neu.check && 'LH_MODELL_CHECK'].filter(Boolean) });
        TARIFE = await api('tarife');
      }),
      el('h2', { id: 'admin-was-waere' }, 'Was hätte ein anderes Modell gekostet?'),
      el('p', { class: 'klein' }, 'Alle KI-Anfragen dieses Monats über den Server, die mit einem Modell gelaufen sind, umgerechnet auf ein anderes. Rechnet nur, ändert nichts.'),
      wasWaereKarte(d.kiTokens || [], d.kiTokensSeit),
      el('h2', { id: 'admin-wp-modelle' }, 'Word Power'),
      el('p', { class: 'klein' }, 'Ein eigenes Modell für jeden Schritt von Word Power. Leer lassen heißt: die Vorgabe (steht grau im Feld). Jede ID wird beim Tippen gegen OpenRouter geprüft: ob es das Modell gibt, ob es die Aufgabe kann und was ein Lauf ungefähr kostet. Gespeichert wird nur, wenn alles passt; es gilt ab der nächsten Anfrage für alle.'),
      wpModellKarte()),

    tafel('arena',
      el('h2', {}, 'Preise der Woche'),
      el('p', { class: 'klein' }, 'XP gibt es nur noch für das, was der Server selbst sieht: einmal am Tag fürs Öffnen (mit Serie), gemessene Fokus-Minuten (höchstens 240 am Tag), Speedruns mit Antworten und Zeit vom Server (3 am Tag zählen), Lernmethoden mit vom Server gestellter Aufgabe und KI-Urteil (6 am Tag zählen), „Hilfreich“ im Forum (5 XP, höchstens 25 am Tag) und Challenges, die daraus folgen. Jeden Montag bekommen die besten drei der Vorwoche ihren Preis automatisch, mit Mail; Ultra-Tage gelten sofort, Rabatte beim nächsten Bestellen.'),
      el('p', { class: 'meta' }, P.art ? `Gerade: Platz 1 bis 3 bekommen ${P.werte.join(', ')} ${P.art === 1 ? 'Tage Ultra' : '% Rabatt'}, ab ${P.min} XP.${P.art === 2 && !TARIFE.verkauf ? ' Achtung: Der Verkauf ist aus, Rabatte nützen gerade niemandem.' : ''}` : 'Gerade keine Preise.'),
      arenaPreise,
      el('h2', {}, `Mitmachende (${A.teilnehmer.length})`),
      A.teilnehmer.length ? tabelle(['Spitzname', 'Konto', 'XP diese Woche', 'XP gesamt', 'Serie', 'Stand', ''], A.teilnehmer.map(x => [x.name, x.email, String(x.woche), String(x.gesamt), String(x.serie),
        x.aus ? 'gesperrt' : 'dabei',
        el('div', { class: 'knopfreihe' },
          x.aus ? arenaKnopf('Entsperren', { konto: x.konto, sperren: false }) : [arenaKnopf('Entfernen', { konto: x.konto, entfernen: true }, `${x.name} aus der Bestenliste nehmen? Mitmachen geht danach wieder.`),
            arenaKnopf('Sperren', { konto: x.konto, sperren: true }, `${x.name} sperren? Dann erscheint das Konto nicht mehr in der Bestenliste und kann nicht wieder mitmachen.`)],
          x.woche > 0 && arenaKnopf('XP der Woche löschen', { konto: x.konto, xp: true }, `Alle XP von ${x.name} aus dieser Woche löschen?`))]))
        : el('p', { class: 'leer' }, 'Noch niemand.'),
      el('h2', {}, 'Gewinner'),
      A.gewinner.length ? tabelle(['Woche ab', 'Platz', 'Spitzname', 'XP', 'Preis'], A.gewinner.map(g => [new Date(g.woche + 'T12:00').toLocaleDateString('de-AT'), `${g.platz}.`, g.name, String(g.xp), g.preis]))
        : el('p', { class: 'leer' }, 'Noch keine Woche abgerechnet.')),

    tafel('forum',
      el('h2', {}, `Meldungen (${F.meldungen.length})`),
      el('p', { class: 'klein' }, 'Gemeldete Beiträge zügig prüfen. Entfernen braucht einen Grund, den alle sehen. Im Thread selbst geht dasselbe über „Entfernen“ und „Sperren“.'),
      F.meldungen.length ? tabelle(['Wann', 'Thread', 'Von', 'Gemeldet von', 'Grund', 'Text', ''], F.meldungen.map(m => [zeitpunkt(m.zeit), el('a', { href: `${location.origin.replace('//', '//old.').replace('lernfaul', 'lernhelfer').replace('.com', '.xyz')}/app#/forum/${m.thema}` }, m.titel),
        m.autor || '–', m.melder || '–', el('span', { class: 'umbruch' }, m.grund), el('span', { class: 'umbruch' }, m.weg === 1 ? '(selbst gelöscht)' : m.text.slice(0, 500)),
        el('div', { class: 'knopfreihe' },
          m.weg !== 1 && el('button', { class: 'knopf', type: 'button', onclick: e => { const g = prompt('Grund, den alle sehen:', m.grund.slice(0, 300)); if (g?.trim()) tun('admin/forum', { beitrag: m.beitrag, weg: true, grund: g })(e); } }, 'Entfernen'),
          el('button', { class: 'knopf', type: 'button', onclick: tun('admin/forum', { meldung: m.id }) }, 'Passt so'),
          m.konto && el('button', { class: 'knopf', type: 'button', onclick: e => confirm(`${m.autor} im Forum sperren? Lesen geht weiter.`) && tun('admin/forum', { konto: m.konto, sperren: true })(e) }, 'Sperren'))]))
        : el('p', { class: 'leer' }, 'Keine offenen Meldungen.'),
      el('h2', {}, 'Im Forum gesperrt'),
      F.gesperrt.length ? tabelle(['Name', 'Konto', ''], F.gesperrt.map(g => [g.name, g.email, el('button', { class: 'knopf', type: 'button', onclick: tun('admin/forum', { konto: g.konto, sperren: false }) }, 'Entsperren')]))
        : el('p', { class: 'leer' }, 'Niemand.')),

    tafel('termine',
      el('h2', {}, 'Mappen für Termine'),
      el('p', { class: 'klein' }, 'Uni (ZID), Rechtsberatung und Gründerservice: was du sagst, was du fragst, was du mitnimmst. Die Zahlen darin sind live. Die Mappen liegen nur auf dem Server.'),
      el('div', { id: 'termin-mappen' }, el('p', { class: 'leer' }, 'Lädt …'))),

    tafel('einstellungen',
      el('h2', {}, 'Wartung'),
      el('p', { class: 'klein' }, 'Notbremse, etwa wenn zu viele neue Konten das KI-Guthaben leeren: Alle sehen nur noch eine Wartungsseite, auch wer angemeldet ist. Offen bleiben du, die Präsentation mit Fernbedienung, geteilte Folien und der Abgleich am PC. Ohne Anmeldung kommst du über „Passwort“ unten rechts auf der Wartungsseite rein.'),
      wartung,
      el('p', { class: 'meta' }, d.wartung ? `Gesperrt seit ${zeitpunkt(d.wartung.zeit)}.` : 'Die Seite ist offen.'),
      el('h2', {}, 'Ankündigung'),
      ankuendigung,
      el('p', { class: 'meta' }, d.ankuendigung ? `Sichtbar seit ${zeitpunkt(d.ankuendigung.zeit)}. Wer sie wegklickt, sieht sie erst wieder, wenn du sie änderst.` : 'Gerade keine Ankündigung.'),
      el('h2', {}, 'OLAT-Abgleich'),
      olat,
      el('p', { class: 'meta' }, d.olatAus ? 'Pausiert: Die Programme am PC und Mac öffnen OLAT nicht, auch nicht von Hand. Schreib eine Ankündigung dazu, damit niemand denkt, es sei kaputt.'
        : 'Läuft. Für den Notfall, etwa wenn der ZID darum bittet: wirkt auf jedem Gerät ab seinem nächsten Lauf (ältere Programme erst nach ihrem nächsten Abgleich, dann haben sie die neue Fassung).'),
      el('h2', {}, 'Extras in Word Power'),
      el('p', { class: 'klein' }, 'Glossar, Trainer und Time Log: Ablage und Übung nur mit dem, was man selbst einträgt. Reflection-Feedback: Die KI liest eine fertige Reflection und sagt, ob sie lang genug ist, ob sie reflektiert statt zusammenfasst und wo Sprachfehler stehen; sie schreibt keinen Satz um. Beides ist aus, bis du es einschaltest; du selbst siehst alles in der Ecke immer. Sind beide aus, steht über Word Power keine Leiste mit Teilen.'),
      el('p', { class: 'meta' }, `Glossar, Trainer, Time Log: ${d.wpExtras ? 'an für alle' : 'aus'} · Reflection-Feedback: ${d.reflexion ? 'an für alle mit Pro, Ultra oder Englisch' : 'aus'}`),
      extras,
      el('h2', {}, 'Alarm und stille Fehler'),
      el('p', { class: 'klein' }, 'Stürzt der Server ab, wird die Platte voll, scheitert die Sicherung oder kostet die KI ungewöhnlich viel, bekommst du eine Mail. Fällt der ganze Server aus, schickt sie GitHub.'),
      el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', onclick: async e => {
        const knopf = e.currentTarget; knopf.disabled = true;
        try { await api('admin/probealarm', {}); knopf.textContent = 'Gesendet, schau in dein Postfach'; } catch (err) { alert(err.message); knopf.disabled = false; }
      } }, 'Probealarm schicken')),
      el('p', { class: 'klein' }, 'Stille Fehler sind solche, die niemand meldet. Der Server zählt sie je Tag mit Seite und Stelle im Code, ohne Konto und ohne Inhalt. Erst einschalten, wenn es in der Datenschutzerklärung steht.'),
      stilleForm,
      el('h2', {}, 'Volle Werkzeuge'),
      el('p', { class: 'klein' }, 'Nur für dich, solange die Ecke offen ist: Word Power mit Hausaufgaben-Entwurf (nur über den Knopf hier; über die Seitenleiste siehst du Word Power wie alle anderen). Alle anderen bekommen nur das Transkript.'),
      el('div', { class: 'knopfreihe' }, el('a', { class: 'knopf voll', href: '#/wordpower/voll' }, 'Word Power, voll')),
      el('h2', {}, 'Schlüssel und Zahlungsdaten'),
      schluesselForm(d.schluessel)));
  if (aktiv === 'termine') termineLaden();
}

// Reiter wechseln ohne neu zu laden; die Adresse merkt ihn fürs Neuladen und für „Aktualisieren“
const ADMIN_REITER = [['uebersicht', 'Übersicht'], ['konten', 'Konten'], ['geld', 'Geld'], ['nutzung', 'Nutzung'], ['ki', 'KI-Modelle'], ['arena', 'Arena'], ['forum', 'Forum'], ['termine', 'Termine'], ['einstellungen', 'Einstellungen']];

let ADMIN = null;  // letzter Stand der Ecke, fürs Konto-Fenster

// Termin-Mappen (Uni, Anwalt, Steuern) mit Live-Zahlen vom Server; geladen erst, wenn der Reiter aufgeht
async function termineLaden() {
  const t = $('termin-mappen');
  if (!t || t.dataset.geladen) return;
  t.dataset.geladen = '1';
  try {
    const { mappen } = await api('admin/termine');
    if (!mappen.length) return t.replaceChildren(el('p', { class: 'leer' }, 'Noch keine Mappen auf dem Server (Ordner termine bei den Daten).'));
    let aktiv = mappen[0];
    const ohneTitel = m => m.text.replace(/^# .*\n+/, ''), inhalt = el('div', { class: 'termin-mappe' });
    const zeigen = () => {
      const text = markdown(el('div', { class: 'text' }), ohneTitel(aktiv));
      inhalt.replaceChildren(el('nav', { class: 'termin-sprung', 'aria-label': 'Abschnitte' },
        [...text.querySelectorAll('h2')].map(h => el('button', { type: 'button', class: 'admin-konto', onclick: () => h.scrollIntoView() }, h.textContent))), text);
    };
    const wahl = el('div', { class: 'vt-filterreihe', role: 'group', 'aria-label': 'Termin' }, mappen.map(m => el('button', { type: 'button', class: 'vt-filter', 'aria-pressed': String(m === aktiv), onclick: e => {
      aktiv = m;
      for (const b of wahl.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
      zeigen();
    } }, m.titel)));
    zeigen();
    t.replaceChildren(el('div', { class: 'termin-kopf' }, wahl,
      el('button', { class: 'knopf', type: 'button', onclick: () => drucken(aktiv.titel, `<h1>${escHtml(aktiv.titel)}</h1>` + markdown(el('div'), ohneTitel(aktiv)).innerHTML) }, 'Drucken')), inhalt);
  } catch (e) { delete t.dataset.geladen; t.replaceChildren(...ladeFehler(e, termineLaden)); }
}

function adminReiter(name) {
  if (name === 'termine') termineLaden();
  for (const [n] of ADMIN_REITER) {
    const r = $('ar-' + n);
    r.setAttribute('aria-selected', String(n === name)); r.tabIndex = n === name ? 0 : -1;
    $('ap-' + n).hidden = n !== name;
  }
  history.replaceState(null, '', name === 'uebersicht' ? '#/admin' : `#/admin/${name}`);
  const t = $('ap-' + name);
  if (t.getBoundingClientRect().top < 0) t.scrollIntoView();
}

// Was gerade gilt und Marken wie „neu“ oder „Start-Ultra“; in der Liste und im Konto-Fenster gleich
const enAktion = k => k.englisch_bis > Date.now() && k.englisch_bis < Date.now() + 3 * 365 * 864e5;  // länger: Rolle per Haken, steht in der Spalte Rolle

function kontoStand(k) {
  const T = TARIFE.tarife, jetzt = Date.now(), tag = x => new Date(x).toLocaleDateString('de-AT');
  return [k.tarif && k.bis > jetzt ? T[k.tarif].name + (k.tarif === 'start' && !TARIFE.verkauf ? '' : ` bis ${tag(k.bis)}`) : k.test_bis > jetzt ? `Ultra-Test bis ${zeitpunkt(k.test_bis)}` : enAktion(k) ? null : k.test_bis ? 'Base, Test genutzt' : 'Base',
    enAktion(k) && `Englisch bis ${tag(k.englisch_bis)}`].filter(Boolean).join(', ');
}

// Ohne Konto ist der Kontakt freier Text, „@max auf Insta“ ist keine Adresse. Nach Zeichen gekürzt, damit kein Emoji zerfällt
const adminMail = f => /^\S+@\S+\.\S+$/.test(f.kontakt || '') && `mailto:${encodeURIComponent(f.kontakt).replace('%40', '@')}?subject=${encodeURIComponent('Dein Fehlerbericht zum Lernhelfer')}&body=${encodeURIComponent(`\n\nDu hast geschrieben:\n${[...f.text || f.seite || ''].slice(0, 800).join('')}`)}`;

const kontoMarken = k => { const jetzt = Date.now(); return [jetzt - k.erstellt < 7 * 864e5 && el('span', { class: 'pille akzent' }, 'neu'), k.tarif === 'start' && k.bis > jetzt && el('span', { class: 'pille gelb' }, 'Start-Ultra'),
  !k.zuletzt && el('span', { class: 'pille' }, 'nie benutzt'), !k.bestaetigt && el('span', { class: 'pille' }, 'unbestätigt'),
  k.markiert && el('span', { class: 'pille warn', title: k.markiert + ' → bekam Base. Echt? Dann „Tarif von Hand“.' }, 'markiert')].filter(Boolean); };

// Tarif von Hand, im Konto-Fenster: Tarif für n Tage, bei Beta die sichtbaren Bereiche
function tarifForm(k) {
  const T = TARIFE.tarife, jetzt = Date.now(), beta = JSON.parse(k.beta || '[]');
  const gilt = k.tarif && k.bis > jetzt ? k.tarif : k.englisch_bis > jetzt ? 'englisch' : 'base';  // was gerade gilt, vorausgewählt
  const haken = el('fieldset', { class: 'beta-wahl', hidden: gilt !== 'beta' }, el('legend', {}, 'Sieht in Beta'),
    BEREICHE.filter(v => v !== 'netz').map(v => el('label', {}, el('input', { type: 'checkbox', name: 'bereich', value: v, checked: beta.includes(v) }), v === 'stoff' ? 'Prüfungsstoff' : ANSICHTEN[v])));
  return el('form', { onsubmit: async e => {
    e.preventDefault();
    const f = e.target.elements;
    f.knopf.disabled = true;
    try { const r = await api('admin/tarif', { konto: k.id, tarif: f.tarif.value, tage: +f.tage.value, bereiche: [...beta.filter(v => !BEREICHE.includes(v)), ...[...e.target.querySelectorAll('[name=bereich]:checked')].map(x => x.value)] }); if (r.warnung) alert('Freigeschaltet, aber: ' + r.warnung); }
    catch (err) { alert(err.message); }
    await adminZeigen(); kontoNutzung(k.id);
  } },
    el('div', { class: 'admin-setzen' }, el('select', { name: 'tarif', 'aria-label': 'Tarif', onchange: e => { haken.hidden = e.target.value !== 'beta'; } },
      Object.keys(T).map(t => el('option', { value: t, selected: t === gilt }, T[t].name))),
      el('input', { name: 'tage', type: 'number', min: 0, value: 30, 'aria-label': 'Tage' }), el('span', { class: 'meta' }, 'Tage'), el('button', { class: 'knopf', name: 'knopf' }, 'Setzen')), haken,
    !TARIFE.verkauf && el('p', { class: 'meta' }, 'Ultra (Start) endet erst, wenn es Tarife zu kaufen gibt, oder mit 0 Tagen. Auf Zeit: Ultra oder Beta nehmen.'));
}

// Nur für den Admin: Spickzettel, wie man den Lernhelfer anderen zeigt und mit ihnen einrichtet (Stand 18.11.2026)
function vorstellenTeil(neuUltra) {
  const liste = (tag, punkte) => el(tag, { class: 'schritte klein' }, punkte.map(p => el('li', {}, p)));
  return el('details', { class: 'quellen' }, el('summary', {}, 'So stellst du den Lernhelfer anderen vor'),
    el('h3', {}, 'Vorher bei dir'),
    liste('ul', ['Einmal selbst „Abgleich starten“ und im Chrome-Fenster bei OLAT einloggen, damit deine eigene Ausgabe für die Vorführung frisch ist.',
      neuUltra > 0 ? `Neue Konten haben ${TARIFE.verkauf ? `${neuUltra} Tage ` : ''}Ultra (Start), also alles, auch Thema lernen, Probeklausur und Chat (bis 6 $ KI im Monat je Konto). ${TARIFE.verkauf ? 'Danach' : 'Ablaufen kann es erst, wenn es Tarife zu kaufen gibt, dann gilt'} Base: Wochenausgabe, Formeln erklären, Check-Fragen, Üben auf Zeit.`
        : 'Neue Konten haben nur Base: Wochenausgabe, Formeln erklären, Check-Fragen, Üben auf Zeit. Karteikarten, Kalender, Noten, Vortrag und Videos sind Pro, Thema lernen, Probeklausur und Chat Ultra. Mehr zeigen: im Konto unter „Tarif von Hand“ Beta vergeben (bis 6 $ KI im Monat je Konto, Base bis 2 $).']),
    el('h3', {}, 'Schritt für Schritt mit der Person'),
    liste('ol', ['Konto: lernhelfer.xyz öffnen, „Anmelden“, Konto mit E-Mail und Passwort anlegen, Haken setzen. Ohne Uni-Adresse dann die Bestätigungsmail anklicken, sonst schreibt die KI nichts. Die Mail liegt fast immer im Spam- bzw. Junk-Ordner, dort zusammen suchen.',
      'Das PC-Programm ist optional. Nur am eigenen Computer herunterladen. Datei und Code niemals weiterleiten.',
      'Bei einer Warnung abbrechen und die Unterlagen direkt hochladen.',
      'Chrome öffnet sich: einmal bei OLAT einloggen, wie immer mit 2FA. Warten, bis im schwarzen Fenster „Fertig“ steht (beim ersten Mal 5 bis 15 Minuten).',
      'Danach läuft es von selbst, etwa alle 12 Stunden, solange der Computer an ist. Ist die OLAT-Sitzung abgelaufen, öffnet sich Chrome wieder zum Einloggen.',
      'Handy oder iPad: lernhelfer.xyz mit demselben Konto anmelden. Am iPad Teilen → „Zum Home-Bildschirm“, dann ist es wie eine App.',
      'Benutzen: Fach öffnen, Wochenausgabe erstellen, Check-Fragen beantworten, Begriffe üben.',
      'Ohne Computer: unter „Unterlagen“ PDFs selbst hochladen.']),
    el('h3', {}, 'Was du dazu sagst'),
    liste('ul', ['Das Uni-Passwort bleibt auf dem eigenen Computer. Ich sehe es nie, der Server auch nicht.',
      'Der automatische OLAT-Login ist aus. Wer ihn unter „Konto“ einschaltet, liest und hakt vorher die Hinweise ab, auf eigenes Risiko.',
      'Privates Studierendenprojekt, kein Angebot der Uni, kostenlos.',
      'Die KI kann sich irren: Wichtiges in den Folien nachprüfen.']),
    el('h3', {}, 'Lieber noch nicht'),
    liste('ul', ['Bei Mac-Nutzer:innen allein einrichten lassen: Der Mac-Weg ist auf keinem echten Mac getestet. Nur gemeinsam und mit Geduld.',
      'Den Link öffentlich posten, solange Impressum, Datenschutzerklärung und Nutzungsbedingungen fehlen.']));
}

// Tage mit Uhrzeiten (Wiener Tag, neueste zuerst); davor, aus der Zeit ohne Uhrzeiten, nur die Zähler je Tag
const wienTag = z => new Date(z).toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' });

function nutzungTage(n) {
  const ab = n.zeiten.length ? new Date(n.zeiten.at(-1).zeit).toISOString().slice(0, 10) : '9999';  // Zähler laufen in UTC-Tagen
  return [...new Set(n.zeiten.map(z => wienTag(z.zeit)))].map(tag => ({ tag, zeiten: n.zeiten.filter(z => wienTag(z.zeit) === tag) })).concat(n.tage.filter(x => x.tag < ab));
}

// „14:02 Heute, 14:03 Mathematik ×2“: aufeinanderfolgende gleiche Schritte zusammen
function zeitenListe(zeiten) {
  const aus = [];
  for (const z of [...zeiten].reverse()) if (aus.at(-1)?.name === z.name) aus.at(-1).n++; else aus.push({ ...z, n: 1 });
  return el('span', { class: 'nutzung-zeiten' }, aus.map(z => el('span', {}, el('time', {}, new Date(z.zeit).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Vienna' })),
    ` ${z.name}${z.n > 1 ? ` ×${z.n}` : ''}`)));
}

// Admin-Ecke: was ein Konto in der App genutzt hat, je Bereich und Tag für Tag
async function kontoNutzung(id) {
  let n;
  try { n = await api('admin/konto', { konto: id }); } catch (e) { return alert(e.message); }
  const d = $('meldung'), tag = x => x ? new Date(x).toLocaleDateString('de-AT') : '–', mails = el('p', { class: 'meta' }, 'Lädt …');
  const aktion = (text, body, frage) => {  // ändern, dann Konto und Admin-Ecke neu zeichnen
    const los = async e => {
      if (frage && !confirm(frage)) return;
      e.currentTarget.disabled = true;
      try { await api('admin/konto-setzen', { konto: id, ...body }); } catch (err) { return alert(err.message); }
      await adminZeigen(); kontoNutzung(id);
    };
    return text ? el('button', { class: 'knopf', type: 'button', onclick: los }, text) : los;
  };
  const k = ADMIN?.konten.find(x => x.id === id);
  const loeschen = async e => {
    if (!confirm(`Konto ${n.email} mit allen Ausgaben, Vorträgen und Kalendern endgültig löschen? Das lässt sich nicht rückgängig machen.`)) return;
    e.currentTarget.disabled = true;
    try { await api('admin/konto-loeschen', { konto: id }); } catch (err) { e.target.disabled = false; return alert(err.message); }
    d.close(); adminZeigen();
  };
  d.replaceChildren(el('div', { class: 'innen breit' },
    el('h2', { id: 'm-titel' }, n.email),
    el('p', { class: 'meta' }, `Registriert ${tag(n.erstellt)} · zuletzt aktiv ${tag(n.zuletzt)}${n.arena.name ? ` · Arena: ${n.arena.name}${n.arena.aus ? ' (gesperrt)' : ''}` : ''} · ${n.arena.xp} XP · Serie ${n.arena.serie}, Rekord ${n.arena.bester}`),
    !n.ich && el('div', { class: 'knopfreihe konto-aktionen' },
      el('span', { class: `pille${n.gesperrt ? ' fehler' : n.bestaetigt ? ' ok' : ' warn'}` }, n.gesperrt ? 'gesperrt' : n.bestaetigt ? 'bestätigt' : 'nicht bestätigt'),
      el('a', { class: 'knopf', href: 'mailto:' + n.email }, 'E-Mail schreiben'),
      !n.bestaetigt && aktion('Bestätigen', { bestaetigt: true }),
      !n.bestaetigt && el('button', { class: 'knopf', type: 'button', onclick: async e => {
        e.currentTarget.disabled = true;
        try { await api('admin/bestaetigung', { konto: id }); e.target.textContent = 'Mail gesendet'; } catch (err) { alert(err.message); e.target.disabled = false; }
      } }, 'Bestätigung nochmal senden'),
      el('button', { class: 'knopf', type: 'button', onclick: e => { const neu = prompt('Neue E-Mail-Adresse (danach muss sie neu bestätigt werden; die Mail geht gleich raus):', n.email); if (neu && neu.trim() !== n.email) aktion('', { email: neu })(e); } }, 'Adresse ändern'),
      el('button', { class: 'knopf', type: 'button', onclick: async e => {  // für Leute, bei denen Mails abgelehnt werden
        const knopf = e.currentTarget;
        if (!confirm(`Link für ein neues Passwort erstellen (gilt 24 Stunden)? Schick ihn nur, wenn die Anfrage wirklich von ${n.email} kam: Absender lassen sich fälschen. Öffne die Mail, „Original anzeigen“: Bei SPF und DKIM muss PASS stehen, mit der Domain dieser Adresse.`)) return;
        try { await navigator.clipboard.writeText((await api('admin/passwort-link', { konto: id })).link); knopf.textContent = 'Link kopiert'; } catch (err) { alert(err.message); }
      } }, 'Passwort-Link kopieren'),
      n.gesperrt ? aktion('Entsperren', { gesperrt: false })
        : aktion('Sperren', { gesperrt: true }, `${n.email} sperren? Das Konto wird überall abgemeldet, der PC-Schlüssel gilt nicht mehr, und Anmelden geht erst wieder, wenn du entsperrst. Daten bleiben erhalten.`)),
    el('div', { class: 'knopfreihe' }, aktion(n.mac ? 'Mac wieder sperren' : 'Mac freigeben', { mac: !n.mac }, n.mac && 'Den Befehl für den Mac bekommt dieses Konto dann nicht mehr. Ein Mac, der schon verbunden ist, holt weiter.'),
      n.mac && el('span', { class: 'meta' }, !n.mac.schritt ? 'Mac: noch nicht eingerichtet' : `Mac: M${n.mac.schritt} am ${new Date(n.mac.schrittZeit).toLocaleString('de-AT')} · macOS ${n.mac.fassung || '?'} · ${n.mac.gemeldet ? `${n.mac.lage}, zuletzt ${new Date(n.mac.gemeldet).toLocaleString('de-AT')}` : 'noch nicht gemeldet'}${n.mac.weg ? ' · getrennt' : ''}`)),
    k && [el('h3', {}, 'Tarif von Hand'), el('p', { class: 'meta admin-wer' }, `Gerade: ${kontoStand(k)}`, ...kontoMarken(k)), tarifForm(k)],
    el('h3', {}, 'Nutzung'),
    n.nutzung.length ? tabelle(['Bereich', 'Art', '30 Tage', 'Gesamt', 'KI-Kosten', 'Zuletzt'], n.nutzung.map(x => [x.name, x.art, String(x.n30), String(x.n), x.usd ? geld(x.usd) : '–',
      new Date(x.zuletzt + 'T12:00').toLocaleDateString('de-AT')])) : el('p', { class: 'leer' }, 'Noch nichts genutzt.'),
    n.tage.length > 0 && [el('h3', {}, 'Die letzten 30 Tage'), el('p', { class: 'meta' }, 'Uhrzeiten in Wiener Zeit; gleiche Schritte direkt hintereinander zusammengefasst.'),
      el('ul', { class: 'nutzung-tage' }, nutzungTage(n).map(x => el('li', {},
        el('b', {}, new Date(x.tag + 'T12:00').toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'short' })), ' ',
        x.zeiten ? zeitenListe(x.zeiten) : x.liste.map(y => `${y.name}${y.n > 1 ? ` ×${y.n}` : ''}`).join(', '))))],
    el('h3', {}, 'Mails der letzten 30 Tage'), mails,
    el('div', { class: 'knopfreihe konto-fuss' }, el('button', { class: 'knopf voll', type: 'button', autofocus: true, onclick: () => d.close() }, 'Schließen'),
      !n.ich && el('button', { class: 'knopf loeschen', type: 'button', onclick: loeschen }, 'Konto löschen'))));
  if (!d.open) d.showModal();
  try {
    const m = await api('admin/mails', { konto: id });
    mails.replaceChildren(m.ohne ? el('p', { class: 'meta' }, 'Ohne Brevo-Schlüssel gibt es keine Zustellinfos.') : m.mails.length ? el('ul', { class: 'nutzung-tage' }, m.mails.map(x => el('li', {},
      el('b', {}, new Date(x.zeit).toLocaleString('de-AT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })), ` ${MAIL_ARTEN[x.art] || x.art} · ${x.betreff}`, x.grund && el('span', { class: 'meta' }, ` · ${x.grund}`))))
      : el('p', { class: 'meta' }, 'Keine Mails an diese Adresse.'));
  } catch (e) { mails.replaceChildren(el('p', { class: 'fehlertext' }, e.message)); }
}

const MAIL_ARTEN = { requests: 'abgeschickt', delivered: 'zugestellt', opened: 'geöffnet', clicks: 'Link geklickt', softBounces: 'abgelehnt (vorübergehend)', hardBounces: 'abgelehnt (Adresse gibt es nicht)',
  blocked: 'blockiert', spam: 'als Spam gemeldet', invalid: 'ungültige Adresse', deferred: 'verzögert', error: 'Fehler', unsubscribed: 'abgemeldet' };

// Modelle zur Auswahl ab Pro: Name, OpenRouter-ID (live geprüft, mit Preis einer Wochenausgabe), Nachdenken; dazu die Vorauswahl bei Thema lernen
const WAHL_PRUEFUNG = { kontext: 128000, lauf: 'eine Wochenausgabe', kosten: [90000, 30000] };

function wahlKarte() {
  const m = modelle(), hinweis = el('p', { class: 'klein', role: 'status' }), zeilen = el('div', { class: 'wahl-zeilen' });
  const stufen = (wert, name) => el('select', { 'aria-label': `${name}: Nachdenken` }, DENKSTUFEN.map(([w, t]) => el('option', { value: w, selected: wert === w }, t)));
  const thema = (model, name) => el('label', { class: 'wahl-thema' }, el('input', { type: 'radio', name: 'wahl-thema', value: model, checked: m.thema === model, 'aria-label': `${name} bei Thema lernen vorausgewählt` }),
    el('span', { class: 'nur-schmal' }, 'Vorauswahl bei Thema lernen'));
  const zeile = (x = { name: '', model: '', denken: 'low' }) => {
    const name = el('input', { value: x.name, maxlength: 40, placeholder: 'Name in der App', 'aria-label': 'Name in der App', autocomplete: 'off' });
    const id = el('input', { value: x.model, placeholder: 'anbieter/modell', 'aria-label': 'OpenRouter-ID', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    const info = el('span', { class: 'meta', role: 'status' }), radio = thema(x.model, x.name || 'Neues Modell');
    let nr = 0, warte;
    const pruefen = async () => {
      const n = ++nr;
      radio.firstChild.value = id.value.trim();
      info.textContent = 'Prüfe …'; info.className = 'meta';
      const r = await wpModellPruefen(WAHL_PRUEFUNG, id.value.trim());
      if (n === nr) { info.textContent = r.text; info.className = r.ok ? 'meta' : 'fehlertext'; }
      return r.ok;
    };
    id.oninput = () => { clearTimeout(warte); warte = setTimeout(pruefen, 400); };
    const z = el('div', { class: 'wahl-zeile' }, name, el('div', { class: 'wahl-id' }, id, info), stufen(x.denken, x.name || 'Neues Modell'), radio,
      el('button', { class: 'knopf', type: 'button', 'aria-label': `${x.name || 'Modell'} entfernen`, onclick: () => { z.remove(); hinweis.textContent = 'Entfernt. Gilt erst nach dem Speichern.'; } }, 'Entfernen'));
    Object.assign(z, { pruefen, wert: () => ({ name: name.value.trim(), model: id.value.trim(), denken: z.querySelector('select').value }) });
    if (x.model) pruefen();
    return z;
  };
  zeilen.append(...(m.liste || []).map(x => zeile(x)));
  return el('form', { class: 'wahl-form', onsubmit: async e => {
    e.preventDefault();
    const knopf = e.submitter, alle = [...zeilen.children], liste = alle.map(z => z.wert());
    if (!liste.length) { hinweis.textContent = 'Mindestens ein Modell muss in der Liste bleiben.'; return; }
    knopf.disabled = true; hinweis.textContent = 'Prüfe alle …';
    const ok = await Promise.all(alle.map(z => z.pruefen())), falsch = alle.findIndex((z, i) => !ok[i] || !liste[i].name);
    if (falsch >= 0) { hinweis.textContent = `Nicht gespeichert: ${liste[falsch].name || 'Ein Modell ohne Namen'} passt so nicht (rot markiert).`; alle[falsch].querySelector('input').focus(); knopf.disabled = false; return; }
    try {
      await api('admin/modelle', { liste, thema: e.target.querySelector('[name=wahl-thema]:checked')?.value || '' });
      TARIFE = await api('tarife'); standardModell(); modellWahl();
      hinweis.textContent = `Gespeichert. Zur Auswahl: ${liste.map(x => x.name).join(', ')}. Bei Thema lernen vorausgewählt: ${modelle().thema}.`;
    } catch (err) { hinweis.textContent = err.message; }
    knopf.disabled = false;
  } },
    el('div', { class: 'wahl-zeile wahl-kopf', 'aria-hidden': 'true' }, ['Name in der App', 'OpenRouter-ID', 'Nachdenken', 'Thema', ''].map(t => el('span', {}, t))),
    el('div', { class: 'wahl-zeile wahl-standard' }, el('b', {}, 'Standard'),
      el('div', { class: 'wahl-id' }, el('code', {}, m.model), el('span', { class: 'meta' }, 'Steht immer vorn und ist das einzige Modell für Base. Einstellen weiter unten.')),
      el('span', { class: 'meta' }, DENKSTUFEN.find(([w]) => w === m.denken)?.[1] || m.denken), thema(m.model, 'Standard'), el('span')),
    zeilen,
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', onclick: () => { const z = zeile(); zeilen.append(z); z.querySelector('input').focus(); } }, 'Modell hinzufügen'),
      el('button', { class: 'knopf voll' }, 'Auswahl speichern'), el('a', { class: 'knopf', href: 'https://openrouter.ai/models', target: '_blank', rel: 'noopener' }, 'Modelle auf OpenRouter')),
    hinweis);
}

// Was hätte ein anderes Modell gekostet? Die Tokens dieses Monats (Server: ki_tokens) zum Listenpreis eines anderen Modells bei OpenRouter
function wasWaereKarte(zeilen, seit) {
  const ab = seit ? new Date(seit).toLocaleDateString('de-AT') : 'heute';
  if (!zeilen.length) return el('p', { class: 'leer' }, `Noch keine Daten. Der Server zählt die Tokens seit ${ab}; nach der nächsten KI-Anfrage steht hier etwas.`);
  const gelaufen = [...new Set(zeilen.map(x => x.modell))], standard = modelle().model;
  const ist = el('select', { name: 'ist' }, gelaufen.map(m => el('option', { value: m, selected: m === standard }, m)));
  const vorschlag = [...(modelle().liste || []).map(x => x.model), 'openai/gpt-6-luna'].find(m => m !== ist.value);
  const statt = el('input', { name: 'statt', list: 'ww-modelle', value: vorschlag, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'openai/gpt-6-luna' });
  const liste = el('datalist', { id: 'ww-modelle' }), info = el('p', { role: 'status' }), ergebnis = el('div');
  const tok = x => x >= 1e6 ? `${(x / 1e6).toLocaleString('de-AT', { maximumFractionDigits: 1 })} Mio.` : x >= 1e3 ? `${Math.round(x / 1e3)}k` : String(x);
  let nr = 0;
  const rechnen = async () => {
    const n = ++nr, a = ist.value, b = statt.value.trim(), z = zeilen.filter(x => x.modell === a), or = await orModelle();
    if (n !== nr) return;
    ergebnis.replaceChildren();
    const m = or?.get(b), p = m?.pricing || {}, pe = +p.prompt, pa = +p.completion, pc = p.input_cache_read != null ? +p.input_cache_read : pe;
    if (!or) return info.replaceChildren('OpenRouter ist gerade nicht erreichbar; ohne Preise geht die Rechnung nicht.');
    if (!m) return info.replaceChildren(MODELL_ID.test(b) ? 'Dieses Modell gibt es auf OpenRouter nicht.' : 'Bitte eine OpenRouter-ID eingeben, etwa openai/gpt-6-luna.');
    if (!(pe >= 0 && pa >= 0)) return info.replaceChildren(`${m.name} hat keinen festen Preis, er hängt vom Anbieter ab.`);
    const preis = x => (x.ein - x.cache) * pe + x.cache * pc + x.aus * pa, summe = f => z.reduce((s, x) => s + f(x), 0), name = m.name.replace(/^[^:]+:\s*/, '');
    const echt = summe(x => x.usd), neu = summe(preis), anfragen = summe(x => x.n);
    const vergleich = !echt ? '' : neu > echt ? `, ${(neu / echt).toLocaleString('de-AT', { maximumFractionDigits: 1 })}-mal so viel` : neu < echt ? `, ${Math.round(100 * (1 - neu / echt))} % weniger` : ', gleich viel';
    info.replaceChildren(`Im ${MONAT} mit ${a}: `, el('b', {}, geld(echt)), ` für ${anfragen} ${anfragen === 1 ? 'Anfrage' : 'Anfragen'}. Mit ${name} wären es etwa `, el('b', {}, geld(neu)), ` gewesen${vergleich}.`);
    ergebnis.replaceChildren(tabelle(['Funktion', 'Anfragen', 'Tokens rein', 'davon Cache', 'Tokens raus', 'Tatsächlich', `Mit ${name}`],
      [...z.map(x => [x.name, String(x.n), tok(x.ein), tok(x.cache), tok(x.aus), geld(x.usd), geld(preis(x))]),
        [el('b', {}, 'Zusammen'), String(anfragen), tok(summe(x => x.ein)), tok(summe(x => x.cache)), tok(summe(x => x.aus)), el('b', {}, geld(echt)), el('b', {}, geld(neu))]]));
  };
  let warte;
  ist.onchange = rechnen;
  statt.oninput = () => { clearTimeout(warte); warte = setTimeout(rechnen, 400); };
  orModelle().then(or => or && liste.replaceChildren(...[...or.keys()].sort().map(id => el('option', { value: id }))));
  rechnen();
  return el('div', {},
    el('form', { class: 'modell-form', onsubmit: e => { e.preventDefault(); rechnen(); } },
      el('label', { class: 'feld' }, 'Gelaufen ist', ist),
      el('label', { class: 'feld' }, el('span', {}, 'Stattdessen ', el('span', { class: 'opt' }, 'OpenRouter-ID')), statt, liste)),
    info, ergebnis,
    el('p', { class: 'meta' }, `Gerechnet mit denselben Tokens zum Listenpreis bei OpenRouter, gezählt seit ${ab}. Ein anderes Modell denkt und zählt anders: Im Vergleich vom 29.11. brauchte dieselbe Mathe-Ausgabe je nach Modell 24 000 bis 56 000 Ausgabe-Tokens. Schnelle Priority-Anbieter kosten das Doppelte und mehr.`));
}

// Word Power: Modell je Aufgabe, jede ID live gegen die Modellliste von OpenRouter geprüft
let OR_LISTE = null;

const orModelle = () => OR_LISTE ??= fetch('https://openrouter.ai/api/v1/models').then(r => r.ok ? r.json() : Promise.reject())
  .then(j => new Map(j.data.map(m => [m.id, m])), () => { OR_LISTE = null; return null; });

async function wpModellPruefen(a, id) {  // → { ok, text }
  if (!MODELL_ID.test(id)) return { ok: false, text: 'So sieht keine OpenRouter-ID aus. Richtig wäre etwa google/gemini-3.8-flash: Anbieter, Schrägstrich, Modell.' };
  const liste = await orModelle();
  if (!liste) return { ok: true, text: 'OpenRouter ist gerade nicht erreichbar, nur das Format ist geprüft.' };
  const m = liste.get(id);
  if (!m) {  // ähnlichste ID vom selben Anbieter vorschlagen: längster gemeinsamer Anfang
    const gleich = s => { let i = 0; while (i < s.length && s[i] === id[i]) i++; return i; };
    const tipp = [...liste.keys()].filter(x => x.split('/')[0] === id.split('/')[0]).sort((x, y) => gleich(y) - gleich(x) || Math.abs(x.length - id.length) - Math.abs(y.length - id.length))[0];
    return { ok: false, text: `Dieses Modell gibt es auf OpenRouter nicht.${tipp ? ` Meintest du ${tipp}?` : ' Den Anbieter gibt es dort auch nicht.'}` };
  }
  const ein = m.architecture?.input_modalities || ['text'], p = m.supported_parameters || [];
  if (a.video && (!id.startsWith('google/') || !ein.includes('video'))) return { ok: false, text: `${m.name} kann keine YouTube-Videos ansehen. Fürs Transkript geht nur Gemini (google/…) mit Video-Eingabe.` };
  if (!(m.architecture?.output_modalities || ['text']).includes('text')) return { ok: false, text: `${m.name} schreibt keinen Text.` };
  if (a.json && !p.some(x => x === 'response_format' || x === 'structured_outputs')) return { ok: false, text: `${m.name} kann kein JSON liefern, das braucht dieser Schritt.` };
  if (m.context_length < a.kontext) return { ok: false, text: `${m.name} hat nur ${Math.round(m.context_length / 1000)}k Token Kontext, gebraucht werden mindestens ${a.kontext / 1000}k.` };
  const pe = +m.pricing?.prompt, pa = +m.pricing?.completion, preis = pe >= 0 && pa >= 0 ? ` · ${geld(pe * 1e6)} / ${geld(pa * 1e6)} pro Mio. Token rein/raus · ${a.lauf} ≈ ${geld(pe * a.kosten[0] + pa * a.kosten[1])}` : ' · Preis je nach Anbieter';
  return { ok: true, text: `✓ ${m.name}${preis}` };
}

function wpModellKarte() {
  const zeilen = WP_AUFGABEN.map(a => {
    const feld = el('input', { name: a.k, value: modelle()[a.k] || '', placeholder: wpVorgabe(a), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-describedby': 'wpm-' + a.k });
    const stufe = el('select', { name: a.k + 'Denken', 'aria-label': a.name + ': Nachdenken' }, el('option', { value: '' }, `Nachdenken: Vorgabe (${DENKSTUFEN.find(([w]) => w === a.denken)[1]})`),
      DENKSTUFEN.map(([w, t]) => el('option', { value: w, selected: modelle().wpDenken?.[a.k] === w }, 'Nachdenken: ' + t)));
    const info = el('p', { class: 'meta', id: 'wpm-' + a.k, role: 'status' }), jetzt = el('span', { class: 'meta' });
    let nr = 0;
    const pruefen = async () => {
      const n = ++nr, id = feld.value.trim() || wpVorgabe(a);
      jetzt.textContent = feld.value.trim() ? 'eigenes Modell' : 'Vorgabe';
      info.textContent = 'Prüfe …'; info.className = 'meta';
      const r = await wpModellPruefen(a, id);
      if (n === nr) { info.textContent = r.text; info.className = r.ok ? 'meta' : 'fehlertext'; }
      return r.ok;
    };
    let warte;
    feld.oninput = () => { clearTimeout(warte); warte = setTimeout(pruefen, 400); };
    pruefen();
    return { a, feld, stufe, pruefen, knoten: el('div', { class: 'wpm-zeile' },
      el('label', { class: 'feld' }, el('span', {}, el('b', {}, a.name), ' · ', jetzt), el('span', { class: 'meta' }, a.was),
        el('span', { class: 'zeile' }, feld, el('button', { class: 'knopf', type: 'button', onclick: () => { feld.value = ''; pruefen(); } }, 'Vorgabe')), stufe),
      info) };
  });
  const hinweis = el('p', { class: 'klein', role: 'status' });
  return el('form', { class: 'wpm-form', onsubmit: async e => {
    e.preventDefault();
    const knopf = e.submitter; knopf.disabled = true; hinweis.textContent = 'Prüfe alle …';
    const ok = await Promise.all(zeilen.map(z => z.pruefen()));
    const falsch = zeilen.find((z, i) => !ok[i]);
    if (falsch) { hinweis.textContent = `Nicht gespeichert: ${falsch.a.name} passt so nicht (rot markiert).`; falsch.feld.focus(); knopf.disabled = false; return; }
    const b = { weg: [] };
    for (const { a, feld, stufe } of zeilen) {
      feld.value.trim() ? b[a.schluessel] = feld.value.trim() : b.weg.push(a.schluessel);
      stufe.value ? b[a.schluessel + '_DENKEN'] = stufe.value : b.weg.push(a.schluessel + '_DENKEN');
    }
    try {
      await api('admin/schluessel', b); TARIFE = await api('tarife');
      hinweis.textContent = 'Gespeichert. ' + zeilen.map(({ a }) => `${a.name}: ${wpModell(a.k)} (${wpStufe(a.k)})`).join(' · ');
    } catch (err) { hinweis.textContent = err.message; }
    knopf.disabled = false;
  } }, zeilen.map(z => z.knoten),
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll' }, 'Word-Power-Modelle speichern'),
      el('a', { class: 'knopf', href: 'https://openrouter.ai/models', target: '_blank', rel: 'noopener' }, 'Modelle auf OpenRouter')), hinweis);
}
