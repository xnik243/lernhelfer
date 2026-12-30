// Prüfung, Termine und Noten, Üben. Lädt die Seite erst beim Öffnen (nachladen in beta/app.html)
const wochenMontag = (n, nochWas) => { const w = (heute.getDay() + 6) % 7; return new Date(heute.getFullYear(), heute.getMonth(), heute.getDate() - w + 7 * (n + (w > 4 && !nochWas))); };  // Sa/So: schon die nächste Woche, außer an diesem Wochenende steht noch etwas an

let NOTE_VOR = null;  // Vorschlag fürs Eintragen-Formular aus einem Teil einer Karte: { lv, titel, max }

const feldWert = x => x == null ? '' : String(Math.round(x * 100) / 100).replace('.', ',');

async function notenAendern(fn) {  // ändern, speichern, neu zeichnen; geht das Speichern schief, gilt wieder der Stand im Speicher
  fn();
  try { await notenSpeichern(); } catch (e) { status(e.message, true); NOTEN = null; NOTEN_P = null; NOTEN_D.vergessen(); }
  notenZeigen();
}

// Notenschnitt aus Endnoten und Prognosen: nach ECTS gewichtet, sobald alle ECTS haben, sonst ungewichtet
const nachEcts = lvs => lvs.filter(l => l.note).every(l => l.c.ects > 0);

const notenSchnitt = lvs => {
  const m = lvs.filter(l => l.note), w = l => nachEcts(lvs) ? l.c.ects : 1;
  return m.length ? m.reduce((s, l) => s + l.note * w(l), 0) / m.reduce((s, l) => s + w(l), 0) : null;
};

function notenVerlauf(lvs) {
  const e = notenAktiv().sort((a, b) => a.datum.localeCompare(b.datum));
  if (e.length < 2) return el('p', { class: 'leer' }, 'Ab zwei Einträgen steht hier dein Verlauf.');
  // so breit wie der Platz, damit die Schrift im Bild so groß bleibt wie daneben
  const W = Math.round(Math.min(940, Math.max(300, $('noten').clientWidth || 640))), H = 230, L = 42, RA = 12, O = 12, U = 28;
  const tg = d => Date.parse(d + 'T12:00'), t0 = tg(e[0].datum), t1 = tg(e.at(-1).datum);
  const X = d => (L + (W - L - RA) * (t1 > t0 ? (tg(d) - t0) / (t1 - t0) : 0.5)).toFixed(1);
  const Y = p => (O + (H - O - U) * (1 - Math.min(100, Math.max(0, p)) / 100)).toFixed(1);
  const pz = q => 100 * q.punkte / q.max, esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), tag = d => esc(datum(d, { day: '2-digit', month: '2-digit' }));
  let P = 0, M = 0;
  const gesamt = e.map(q => { P += q.punkte; M += q.max; return `${X(q.datum)},${Y(100 * P / M)}`; });
  const svg = [
    ...[0, 50, 100].map(p => `<line class="${p === 50 ? 'grenze' : 'achse'}" x1="${L}" x2="${W - RA}" y1="${Y(p)}" y2="${Y(p)}"/><text x="${L - 8}" y="${+Y(p) + 4}" text-anchor="end">${p} %</text>`),
    ...lvs.filter(l => l.e.length).map(l => {
      const q = l.e.slice().sort((a, b) => a.datum.localeCompare(b.datum));
      return `<g class="nl" data-fach="${esc(l.fach)}">${q.length > 1 ? `<polyline points="${q.map(x => `${X(x.datum)},${Y(pz(x))}`).join(' ')}"/>` : ''}`
        + q.map(x => `<circle cx="${X(x.datum)}" cy="${Y(pz(x))}" r="4"><title>${esc(`${l.name}, ${x.titel}: ${dez(pz(x), 0)} %`)}</title></circle>`).join('') + '</g>';
    }),
    `<polyline class="gesamt" points="${gesamt.join(' ')}"/>`,
    ...e.filter(q => q.schnitt != null).map(q => `<circle class="kurs" cx="${X(q.datum)}" cy="${Y(100 * q.schnitt / q.max)}" r="4.5"><title>${esc(`Kursschnitt ${q.titel}: ${dez(100 * q.schnitt / q.max, 0)} %`)}</title></circle>`),
    `<text x="${L}" y="${H - 8}">${tag(e[0].datum)}</text>`, t1 > t0 ? `<text x="${W - RA}" y="${H - 8}" text-anchor="end">${tag(e.at(-1).datum)}</text>` : '',
  ].join('');
  const bild = el('div');
  bild.innerHTML = `<svg class="notenbild" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Verlauf in Prozent der möglichen Punkte, ${e.length} Einträge vom ${datum(e[0].datum, { day: 'numeric', month: 'long' })} bis ${datum(e.at(-1).datum, { day: 'numeric', month: 'long' })}, insgesamt ${dez(100 * P / M, 0)} Prozent`)}">${svg}</svg>`;
  return [bild, el('ul', { class: 'legende' }, lvs.filter(l => l.e.length).map(l => el('li', { 'data-fach': l.fach || null }, el('i'), l.name)),
    el('li', {}, el('i', { class: 'ges' }), 'Insgesamt, laufend'), e.some(q => q.schnitt != null) && el('li', {}, el('i', { class: 'kurs' }), 'Kursschnitt'))];
}

// Was jede Note verlangt (Note 4 bis 1): Punktgrenze, was noch fehlt und ob sie sicher, noch drin oder verpasst ist
const notenStufen = l => l.c.gesamt > 0 && l.offen != null && !l.c.note ? l.s.map((g, i) => {
  const pt = g / 100 * l.c.gesamt, noch = pt - l.p;
  return { n: 4 - i, pt, noch, z: noch <= 0 ? 'sicher' : noch > l.offen + 1e-9 ? 'weg' : 'offen' };
}) : null;

const stufeText = s => s.z === 'sicher' ? 'sicher' : s.z === 'weg' ? 'verpasst' : `noch ${dez(s.noch)}`;

const stufenListe = (st, ziel) => el('ul', { class: 'l-liste' }, st.map(s => el('li', { 'data-z': s.z, 'data-ziel': s.n === ziel || null }, el('b', {}, `Note ${s.n}`), ' ', stufeText(s))));

const lvVerpasst = l => Math.max(0, (l.c.gesamt || 0) - l.p - (l.offen || 0));

const lvMeta = l => l.c.note ? `Endnote: ${NOTEN_NAMEN[l.c.note]}${l.c.note === l.amt ? ', aus OLAT' : ''}`
  : [l.c.gesamt > 0 ? `${dez(l.p)} von ${dez(l.c.gesamt)} Punkten sicher` : l.stand != null && `${dez(l.p)} von ${dez(l.m)} Punkten`, l.offen > 0 && `${dez(l.offen)} noch zu holen`,
    lvVerpasst(l) > 0.05 && l.c.gesamt > 0 && `${dez(lvVerpasst(l))} verpasst`,
    l.stand == null ? 'noch keine Ergebnisse' : l.frueh ? `erst ${dez(100 * l.anteil, 0)} % bewertet` : `bisher ${dez(l.stand, 0)} %`].filter(Boolean).join(' · ');

// Endnote oder Prognose im gezeichneten Kreis, wie vom Lehrer an den Rand geschrieben
const lvNote = l => el('span', { class: 'lv-note', 'data-art': l.c.note ? 'end' : l.note ? 'prognose' : 'offen' },
  el('small', {}, l.c.note ? 'Endnote' : l.note ? 'Prognose' : l.frueh ? 'Prognose: zu früh' : 'noch keine Note'),
  l.note ? el('b', { role: 'img', 'aria-label': `Note ${l.note}, ${NOTEN_NAMEN[l.note]}` }, String(l.note)) : null);

// Variante A: Punkte-Lineal von 0 bis zu den Gesamtpunkten. Textmarker = sicher, schraffiert = noch zu holen, durchgestrichen = verpasst;
// die Striche sind die Notengrenzen, darunter was bis dorthin fehlt (schmal stattdessen als Liste darunter)
const lvAnteil = (l, x) => `${(100 * Math.min(l.c.gesamt, Math.max(0, x)) / l.c.gesamt).toFixed(2)}%`;

const lvBahn = l => el('span', { class: 'l-bahn' },
  el('i', { class: 'l-sicher', style: `width: ${lvAnteil(l, l.p)}` }),
  el('i', { class: 'l-offen', style: `left: ${lvAnteil(l, l.p)}; width: ${lvAnteil(l, l.offen)}` }),
  lvVerpasst(l) > 0.05 ? el('i', { class: 'l-weg', style: `left: ${lvAnteil(l, l.p + l.offen)}; right: 0` }) : null);

function lineal(l, st, ziel) {
  const g = l.c.gesamt, weg = lvVerpasst(l), w = x => lvAnteil(l, x);
  return el('div', { class: 'lineal' },
    el('div', { class: 'l-skala', role: 'img', 'aria-label': `${dez(l.p)} von ${dez(g)} Punkten sicher, ${dez(l.offen)} noch zu holen${weg > 0.05 ? `, ${dez(weg)} verpasst` : ''}. ${st.map(s => `Note ${s.n} ab ${dez(s.pt)} Punkten: ${stufeText(s)}`).join(', ')}` },
      lvBahn(l),
      st.map(s => el('span', { class: 'l-marke', 'data-z': s.z, 'data-ziel': s.n === ziel || null, style: `left: ${w(s.pt)}` }, el('b', {}, String(s.n)), el('small', {}, stufeText(s))))),
    el('div', { 'aria-hidden': 'true' }, stufenListe(st, ziel)));
}

// je Teilleistung eine Zeile: zählende Punkte, Regel, was noch drin ist und wann; Eintragen für alles, was nicht von selbst aus OLAT kommt
function lvTeile(l) {
  if (!l.teile?.length) return null;
  return el('ul', { class: 'lv-teile' }, l.teile.map(t => {
    const offen = t.offen > 0, regel = t.zaehlen && t.anzahl ? `beste ${t.zaehlen} von ${t.anzahl}` : t.zaehlen ? `die besten ${t.zaehlen}` : t.anzahl > 1 ? `${t.anzahl} ×${t.je != null ? ` ${dez(t.je)}` : ''}` : '';
    return el('li', { 'data-z': offen ? 'offen' : 'fertig' },
      el('span', { class: 'lt-name' }, t.titel),
      el('span', { class: 'lt-punkte' }, el('b', {}, dez(t.p)), t.max != null ? ` / ${dez(t.max)}` : ''),
      el('span', { class: 'lt-regel' }, [regel, t.da.length > 0 && `${t.da.length} eingetragen`, t.art === 'onlinetest' && 'kommt aus OLAT'].filter(Boolean).join(' · ')),
      el('span', { class: 'lt-noch' }, offen ? [el('b', {}, `+${dez(t.offen)}`), ' möglich', t.termin?.datum ? el('small', {}, `nächster ${kurz(t.termin.datum)}`) : null] : t.da.length ? 'fertig' : '–'),
      t.art !== 'onlinetest' && offen ? el('button', { class: 'lt-ein', type: 'button', onclick: () => teilEintragen(l, t) }, 'Eintragen') : el('span'));
  }));
}

function teilEintragen(l, t) {  // PS-Tests, Klausuren und Präsentationen gibt es in OLAT oft nicht: hier mit passendem Namen eintragen
  NOTE_ID = null; NOTE_VOR = { lv: l.name, titel: `${t.suche || t.titel}${t.anzahl > 1 ? ` ${t.da.length + 1}` : ''}`, max: t.je ?? t.max };
  notenZeigen(); const f = $('noten-form'); f.scrollIntoView({ block: 'center' }); f.elements.punkte.focus({ preventScroll: true });
}

function lvEinst(l) {  // Notenschlüssel, Gesamtpunkte, ECTS und Endnote von Hand
  const zahlFeld = (text, name, wert) => el('label', {}, text, el('input', { name, inputmode: 'decimal', autocomplete: 'off', value: feldWert(wert) }));
  const form = el('form', { class: 'lv-einst', onsubmit: e => {
    e.preventDefault();
    const f = e.target.elements, s = [0, 1, 2, 3].map(i => zahl(f['s' + i].value));
    notenAendern(() => { NOTEN.lv[l.name] = { ects: zahl(f.ects.value), gesamt: zahl(f.gesamt.value), schluessel: s.every(Number.isFinite) ? s.sort((a, b) => a - b) : null, note: +f.note.value === l.amt ? null : +f.note.value || null }; });  // was OLAT sagt, darf OLAT auch ändern
  } },
    zahlFeld('ECTS', 'ects', l.c.ects), zahlFeld('Gesamtpunkte', 'gesamt', l.c.gesamt),
    [4, 3, 2, 1].map((n, i) => zahlFeld(`Note ${n} ab %`, 's' + i, l.s[i])),
    el('label', {}, 'Endnote', el('select', { name: 'note' }, ['', 1, 2, 3, 4, 5].map(n => el('option', { value: n, selected: (l.c.note || '') === n }, n ? `${n}, ${NOTEN_NAMEN[n]}` : 'noch offen')))),
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf' }, 'Speichern')));
  return el('details', { class: 'lv-schluessel' }, el('summary', {}, 'Notenschlüssel und ECTS'),
    el('p', { class: 'meta' }, l.b ? 'Aus dem Syllabus gelesen' : 'Ohne eigenen Schlüssel gilt ab 50 % Note 4', R[l.fach] ? [', steht in der ', el('a', { href: `#/${encodeURIComponent(l.fach)}` }, `Ausgabe ${l.fach}`), ' unter Stammdaten.'] : '.'), form);
}

// Wunschnote wählen; je Lehrveranstaltung eine Zeile mit dem, was dafür noch fehlt, und einem kleinen Lineal mit der Grenze der Wunschnote.
// Aufgeklappt: das ganze Lineal mit allen Notengrenzen, die Teilleistungen und der Notenschlüssel
const notenZiel = () => [1, 2, 3, 4].includes(+merk('noten-ziel')) ? +merk('noten-ziel') : 2;

// Die Vorlesungsprüfung ist geschrieben, die Note aber noch nicht da: Dann fehlen keine Punkte mehr, sondern nur das Ergebnis
const lvWartet = l => {
  if (!/ VO$/.test(l.name) || l.c.note || l.p > 0) return false;
  const p = NOTEN.pruefungen.filter(x => x.fach === l.fach && !x.weg && !BetaPruefung.KEINE.test(x.titel || '') && !BetaPruefung.TEIL.test(x.titel || ''));
  return !!PROFIL.fertig?.[l.fach] || p.length > 0 && p.every(x => x.datum < HEUTE) && p.some(x => x.datum > (PROFIL.nochmal?.[l.fach] || ''));
};

function lvZeile(l, ziel) {
  const wartet = lvWartet(l), st = wartet ? null : notenStufen(l), s = st?.find(x => x.n === ziel), r = s?.z === 'offen' ? s.noch / l.offen : null, geht = st?.filter(x => x.z !== 'weg').at(-1);
  // Was vom Rest nötig ist, neben dem, was du bisher geschafft hast; keine feste Wertung wie „machbar“: Vor der VO-Prüfung ist das nur die
  // Notengrenze und sagt nichts darüber, wie schwer es wird. Hängt alles an einem Teil (VO-Prüfung, PS-Klausur), steht dieser da
  const rest = l.teile?.filter(t => t.offen > 0), eins = rest?.length === 1 && rest[0];
  const wort = !s ? (l.c.note ? '' : wartet ? 'Prüfung geschrieben, die Note fehlt noch' : 'Gesamtpunkte fehlen noch') : s.z === 'sicher' ? `Note ${ziel} hast du sicher` : s.z === 'weg' ? (geht ? `nicht mehr drin, Note ${geht.n} geht noch` : 'nicht mehr drin')
    : [eins ? `${eins.suche || eins.titel}: ${dez(100 * r, 0)} % nötig` : `${dez(100 * r, 0)} % ${l.stand != null ? 'vom Rest' : 'aller Punkte'} nötig`, l.stand != null && `bisher ${dez(l.stand, 0)} %`].filter(Boolean).join(' · ');
  return el('details', { class: 'ziel-zeile', 'data-fach': l.fach || null, 'data-z': s?.z || 'ohne' },
    el('summary', {},
      el('span', { class: 'zz-name' }, el('b', {}, l.name), el('span', { class: 'meta' }, l.c.gesamt > 0 && !l.c.note && !wartet ? `${dez(l.p)} von ${dez(l.c.gesamt)} sicher · ${dez(l.offen)} offen` : wartet ? `${dez(l.c.gesamt || 0)} Punkte möglich`.replace(/^0 .*/, '') : lvMeta(l))),
      el('span', { class: 'zz-noch' }, s?.z === 'offen' ? [el('b', {}, dez(s.noch)), el('small', {}, 'Punkte fehlen')] : el('b', { class: 'zz-zeichen' }, s?.z === 'sicher' ? 'geschafft' : l.c.note ? 'fertig' : '–')),
      el('span', { class: 'zz-rest' }, st && el('span', { class: 'zz-balken', 'aria-hidden': 'true' }, lvBahn(l), s && el('span', { class: 'zz-strich', style: `left: ${lvAnteil(l, s.pt)}` })), el('small', {}, wort)),
      lvNote(l)),
    el('div', { class: 'zz-innen' },
      st && lineal(l, st, ziel),
      !l.c.gesamt && !l.c.note && el('p', { class: 'klein' }, 'Mit den Gesamtpunkten aus dem Syllabus steht hier, was dir für jede Note noch fehlt.'),
      lvTeile(l),
      l.b?.bedingung && el('p', { class: 'lv-zettel' }, el('b', {}, 'Achtung: '), l.b.bedingung),
      lvEinst(l)));
}

// Proseminare und Vorlesungen getrennt (Name endet auf „PS“, „VO“ …); was keine Art im Namen hat, kommt zu „Weitere“
const LV_GRUPPEN = [['Proseminare und Übungen', /\s(PS|UE|VU|SE|UV|KS)$/], ['Vorlesungen', /\sVO$/]];

function lvZiel(lvs) {
  const ziel = notenZiel();
  return [el('div', { class: 'ziel-wahl', role: 'group', 'aria-label': 'Deine Wunschnote' }, el('span', {}, 'Deine Wunschnote'),
    [1, 2, 3, 4].map(n => el('button', { type: 'button', class: 'vt-filter', 'aria-pressed': String(n === ziel), onclick: () => { merk('noten-ziel', String(n)); notenZeigen(); } }, el('b', {}, String(n)), NOTEN_NAMEN[n]))),
    el('ul', { class: 'legende l-legende' }, el('li', {}, el('i', { class: 'l-sicher' }), 'hast du sicher'), el('li', {}, el('i', { class: 'l-offen' }), 'noch zu holen'),
      el('li', {}, el('i', { class: 'l-weg' }), 'verpasst'), el('li', {}, el('i', { class: 'l-grenze' }), 'Grenze deiner Wunschnote')),
    el('div', { class: 'ziel-blatt' }, [...LV_GRUPPEN.map(([titel, re]) => [titel, lvs.filter(l => re.test(l.name))]), ['Weitere', lvs.filter(l => !LV_GRUPPEN.some(([, re]) => re.test(l.name)))]]
      .filter(([, l]) => l.length).map(([titel, l]) => [el('h3', { class: 'zz-gruppe' }, titel), l.map(x => lvZeile(x, ziel))]))];
}

function notenForm() {
  const b = NOTE_ID && NOTEN.eintraege.find(e => e.id === NOTE_ID), v = b || NOTE_VOR;
  const fehler = el('p', { class: 'fehlertext', role: 'alert', hidden: true });
  const feld = (text, name, extra) => el('label', { class: 'feld' }, text, el('input', { name, autocomplete: 'off', ...extra }));
  return el('form', { class: 'schritt', id: 'noten-form', novalidate: true, onsubmit: e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target)), punkte = zahl(d.punkte), max = zahl(d.max);
    const s = d.schnitt.trim(), proz = /%\s*$/.test(s), sz = zahl(s.replace(/%\s*$/, ''));
    const warum = !d.lv.trim() ? 'Bitte die Lehrveranstaltung angeben.' : !(max > 0) ? 'Bitte angeben, wie viele Punkte möglich waren.'
      : !Number.isFinite(punkte) ? 'Bitte deine Punkte als Zahl angeben.' : s && !Number.isFinite(sz) ? 'Den Kursschnitt bitte als Zahl, etwa 6,5 oder 65 %.' : '';
    if (warum) { fehler.textContent = warum; fehler.hidden = false; return; }
    const neu = { ...b, hand: b?.olat ? true : undefined, id: b?.id || crypto.randomUUID(), lv: d.lv.trim(), titel: d.titel.trim() || 'Ohne Titel', datum: d.datum || HEUTE, punkte, max, schnitt: s ? (proz ? sz * max / 100 : sz) : null };
    notenAendern(() => { const i = NOTEN.eintraege.findIndex(x => x.id === neu.id); if (i < 0) NOTEN.eintraege.push(neu); else NOTEN.eintraege[i] = neu; NOTE_ID = null; NOTE_VOR = null; });
  } },
    el('div', { class: 'noten-form' },
      feld('Lehrveranstaltung', 'lv', { list: 'lv-liste', value: v?.lv || '', placeholder: 'Mathematik PS' }),
      el('datalist', { id: 'lv-liste' }, [...new Set([...notenLVs().map(l => l.name), ...Object.keys(R).flatMap(f => [`${f} PS`, `${f} VO`])])].map(x => el('option', { value: x }))),
      feld('Was', 'titel', { value: v?.titel || '', placeholder: 'z. B. PS-Test 1' }),
      feld('Datum', 'datum', { type: 'date', value: b?.datum || HEUTE }),
      feld('Deine Punkte', 'punkte', { inputmode: 'decimal', value: feldWert(b?.punkte) }),
      feld('Möglich', 'max', { inputmode: 'decimal', value: feldWert(v?.max) }),
      el('label', { class: 'feld' }, el('span', {}, 'Kursschnitt ', el('span', { class: 'opt' }, 'optional')),
        el('input', { name: 'schnitt', inputmode: 'decimal', autocomplete: 'off', placeholder: '6,5 oder 65 %', value: feldWert(b?.schnitt) }))),
    el('p', { class: 'klein' }, 'Zählt ein Teil mit Prozent statt Punkten, trag ihn als Anteil ein: 20 von 25 für einen Teil mit 25 %. Minuspunkte gehen auch.'),
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll' }, b ? 'Speichern' : 'Eintragen'),
      v && el('button', { class: 'knopf', type: 'button', onclick: () => { NOTE_ID = null; NOTE_VOR = null; notenZeigen(); } }, 'Abbrechen')),
    fehler);
}

async function notenZeigen() {
  const s = $('noten'), kopf = satz => el('header', {}, el('div', { class: 'rubrik' }, el('h2', {}, 'Noten')), satz && el('p', { class: 'schlagzeile' }, satz));
  if (!NOTEN) {
    s.replaceChildren(kopf('Lade deine Noten …'));
    try { await notenLaden(); } catch (e) { return s.replaceChildren(kopf(), ...ladeFehler(e, notenZeigen)); }
    if (s.hidden) return;
  }
  const lvs = notenLVs(), g = notenSchnitt(lvs), alle = notenAktiv(), P = summe(alle, 'punkte'), M = summe(alle, 'max');
  const mitS = alle.filter(e => e.schnitt != null), sm = summe(mitS, 'max'), abst = sm ? 100 * (summe(mitS, 'punkte') - summe(mitS, 'schnitt')) / sm : null;
  const mitNote = lvs.filter(l => l.note).length, ects = lvs.filter(l => l.c.note && l.c.note <= 4).reduce((x, l) => x + (l.c.ects || 0), 0);
  const vergleich = lvs.filter(l => l.du != null), liest = Object.keys(R).some(f => BEW_LAEUFT.has(f) && !NOTEN.bewertung?.[f]);
  s.replaceChildren(...[
    kopf(g && `Du steuerst auf einen Schnitt von ${dez(g)} zu`),
    lvs.length > 0 && ABGLEICH?.ok === false && el('p', { class: 'noten-abgleich' }, el('b', {}, 'Ergebnisse aus OLAT fehlen noch. '),
      `Der letzte Abgleich ging nicht: ${ABGLEICH.text} Bis dahin fehlen hier etwa die Punkte der PS-Tests; du kannst sie auch selbst eintragen.`),
    ...lvs.length ? lvZiel(lvs) : [el('p', {}, 'Alle deine Punkte an einem Ort: Onlinetests, PS-Tests und Klausuren kommen von selbst dazu, sobald sie in OLAT bewertet sind. Was dort nicht steht, trägst du ein.')],
    el('p', { class: 'meta' }, `Notenschlüssel und Teilleistungen liest der Lernhelfer aus dem Syllabus${liest ? ' (liest gerade …)' : ''}. Die Prognose ist keine offizielle Note.`),
    betaWeg('onlinetests') && el('div', { class: 'klappe' }, el('h3', {}, 'Prüfungen'), kommendePruefungen().length > 0 && el('ul', { class: 'testzeilen pr-fach' }, kommendePruefungen().map(pruefungZeile)), pruefungForm()),  // sonst stehen sie bei den Tests
    el('div', { class: 'zeilen pf-zeilen' },
      klappe('noten-neu', NOTE_ID ? 'Eintrag ändern' : 'Punkte eintragen', !NOTE_ID && 'was nicht aus OLAT kommt', NOTE_ID || NOTE_VOR, notenForm()),
      (g || M > 0 || ects > 0) && klappe('noten-verlauf', 'Verlauf und Schnitt', M > 0 && `${dez(100 * P / M, 0)} % aller Punkte`, false,
        el('div', { class: 'kacheln' },
          kachel('Notenschnitt', g ? dez(g, 2) : '–', g ? `aus ${mitNote} ${mitNote === 1 ? 'Lehrveranstaltung' : 'Lehrveranstaltungen'}, ${nachEcts(lvs) ? 'nach ECTS gewichtet' : 'ungewichtet, bis alle ECTS haben'}` : 'sobald Punkte da sind'),
          kachel('Punkte insgesamt', M ? `${dez(100 * P / M, 0)} %` : '–', `${dez(P)} von ${dez(M)} möglichen Punkten`),
          kachel('Gegen den Kursschnitt', abst == null ? '–' : `${abst >= 0 ? '+' : '−'}${dez(Math.abs(abst), 0)}`, abst == null ? 'Schreib bei einem Eintrag den Kursschnitt dazu' : `Prozentpunkte ${abst >= 0 ? 'über' : 'unter'} dem Schnitt`),
          ects > 0 && kachel('Positiv abgeschlossen', `${dez(ects)} ECTS`, 'mit eingetragener Endnote')),
        el('div', {}, el('h4', {}, 'Verlauf'), el('p', { class: 'meta' }, 'Jeder Punkt ein Eintrag, in Prozent der möglichen Punkte'), notenVerlauf(lvs)),
        vergleich.length > 0 && el('div', {}, el('h4', {}, 'Du gegen den Kursschnitt'), el('p', { class: 'meta' }, 'Nur Einträge, bei denen der Schnitt dabeisteht'), el('div', { class: 'vergleich' }, vergleich.map(l =>
          el('div', { class: 'vg-zeile', 'data-fach': l.fach || null }, el('span', {}, l.name),
            el('div', { class: 'vg-balken', role: 'img', 'aria-label': `Du ${dez(l.du, 0)} Prozent, Kursschnitt ${dez(l.schnitt, 0)} Prozent` },
              el('i', { style: `width: ${Math.min(100, Math.max(1, l.du))}%` }), el('i', { class: 'kurs', style: `width: ${Math.min(100, Math.max(1, l.schnitt))}%` })),
            el('span', { class: 'meta' }, `Du ${dez(l.du, 0)} %, Kurs ${dez(l.schnitt, 0)} %`)))))),
      alle.length > 0 && klappe('noten-alle', 'Alle Einträge', `${alle.length}, neueste zuerst`, false,
        tabelle(['Datum', 'Lehrveranstaltung', 'Was', 'Punkte', '%', 'Kursschnitt', ''], alle.slice().sort((a, b) => b.datum.localeCompare(a.datum)).map(e => [
          datum(e.datum, { day: '2-digit', month: '2-digit', year: '2-digit' }), e.lv, [e.titel, e.olat && el('span', { class: 'pille' }, 'aus OLAT')],
          `${dez(e.punkte)} von ${dez(e.max)}`, `${dez(100 * e.punkte / e.max, 0)} %`, e.schnitt != null ? `${dez(100 * e.schnitt / e.max, 0)} %` : '–',
          el('div', { class: 'knopfreihe' },
            el('button', { class: 'knopf', type: 'button', onclick: () => { NOTE_ID = e.id; notenZeigen(); $('noten-form').scrollIntoView({ block: 'center' }); $('noten-form').querySelector('input').focus({ preventScroll: true }); } }, 'Ändern'),
            el('button', { class: 'knopf', type: 'button', onclick: () => confirm(`„${e.titel}“ (${e.lv}) löschen?`)
              && notenAendern(() => { if (e.olat) e.weg = true; else NOTEN.eintraege.splice(NOTEN.eintraege.indexOf(e), 1); if (NOTE_ID === e.id) NOTE_ID = null; }) }, 'Löschen'))])))),
  ].filter(Boolean));
  if (TESTS && !$('onlinetests').hidden && !location.hash.split('/')[2]) testUebersicht();  // die Prüfungen stehen dort in derselben Liste. Ist inzwischen ein einzelner Test offen, bleibt er
  if (!$('kalender').hidden) kalenderZeigen();  // eine gelöschte oder verschobene Prüfung fällt auch oben weg
  if (location.hash === '#/noten') bewertungenPruefen();  // fragt je Fach die KI. Auf der ganzen Seite sonst erst, wenn jemand bis hierher rollt (SICHT)
}

const pruefungForm = () => el('details', { class: 'pruefung-neu', id: 'pruefung-neu', open: !!$('pruefung-neu')?.open }, el('summary', {}, 'Prüfung eintragen'), el('form', { class: 'pruefung-form', onsubmit: e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  if (!d.titel.trim() || !d.datum) return;
  $('pruefung-neu').open = false;
  notenAendern(() => NOTEN.pruefungen.push({ id: crypto.randomUUID(), fach: d.fach, titel: d.titel.trim(), datum: d.datum, zeit: d.zeit || null }));
} },
  el('label', { class: 'feld' }, 'Fach', el('select', { name: 'fach' }, Object.keys(R).map(f => el('option', { value: f }, f)))),
  el('label', { class: 'feld' }, 'Was', el('input', { name: 'titel', required: true, autocomplete: 'off', placeholder: 'VO-Prüfung' })),
  el('label', { class: 'feld' }, 'Datum', el('input', { name: 'datum', type: 'date', required: true, min: HEUTE })),
  el('label', { class: 'feld' }, el('span', {}, 'Uhrzeit ', el('span', { class: 'opt' }, 'optional')), el('input', { name: 'zeit', type: 'time' })),
  el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf' }, 'Eintragen'))));

const punktePille = x => x != null && el('span', { class: 'wann pille' }, `bis ${dez(x)} P.`);

function pruefungZeile(p) {
  const n = tageBis(p.datum);
  return el('li', { 'data-fach': p.fach }, el('details', { class: 'pr-zeile', id: 'pr-' + p.id, open: !!$('pr-' + p.id)?.open },
    el('summary', { class: 'testzeile' },
      el('b', { class: n <= 7 ? 'bald' : null }, tageText(n)),
      el('span', {}, el('span', { class: 'pr-titel' }, p.titel), el('span', { class: 'ort' }, `${p.fach} · ${kurz(p.datum)}${p.zeit ? `, ${p.zeit} Uhr` : ''}`)),
      punktePille(terminPunkte(p.fach, p.titel)) || el('span')),
    el('div', { class: 'pr-innen' }, lernplan(p),
      el('button', { class: 'knopf', type: 'button', onclick: () => confirm(`${p.fach}: ${p.titel} löschen?`)
        && notenAendern(() => { p.weg = true; }) }, 'Termin löschen'))));
}

// Rückwärts von der Prüfung: alle Ausgaben des Fachs gleichmäßig auf die Wochen bis dahin, die letzten zwei Tage zum Üben
function lernplan(p) {
  if (/präsentation|referat|vortrag/i.test(p.titel)) return el('ol', { class: 'lernplan' },  // da fragt niemand den Stoff ab
    el('li', {}, el('b', {}, tageBis(p.datum) > 7 ? 'Bis eine Woche davor: ' : 'Jetzt: '), el('a', { href: '#/praesentation' }, 'Folien erstellen'), ' lassen oder selbst machen.'),
    el('li', {}, el('b', {}, 'Danach: '), el('a', { href: '#/vortrag' }, 'laut proben'), ' und aufnehmen. Du bekommst eine Note und drei Tipps.'));
  const einheiten = (R[p.fach]?.ausgaben || []).map(x => x.datum).filter(d => d <= p.datum).sort(), frei = tageBis(p.datum) - 2;
  const je = Math.ceil(einheiten.length / Math.max(1, Math.ceil(frei / 7))), plan = [];
  const link = d => el('a', { href: `#/${encodeURIComponent(p.fach)}/${d}` }, datum(d, { day: '2-digit', month: '2-digit' }));
  if (frei > 0) for (let w = 0; w * je < einheiten.length; w++)
    plan.push(el('li', {}, el('b', {}, `Bis ${datum(plusTage(Math.min(frei, (w + 1) * 7) - 1), { weekday: 'short', day: '2-digit', month: '2-digit' })}: `),
      'Ausgaben vom ', einheiten.slice(w * je, (w + 1) * je).flatMap((d, i) => [i ? ', ' : '', link(d)]), ' wiederholen, Übungsaufgaben ohne Lösung rechnen, Karteikarten.'));
  plan.push(el('li', {}, el('b', {}, frei > 0 ? 'Die letzten zwei Tage: ' : 'Jetzt: '), pruefBereit(p.fach)
    ? [el('a', { href: `#/pruefung/${encodeURIComponent(p.fach)}` }, 'Probeklausur schreiben'), ', Fehler nacharbeiten, Formeln und Begriffe ein letztes Mal.']
    : 'alle Übungsaufgaben ohne Lösung rechnen, Formeln und Begriffe ein letztes Mal.', ' Am Tag davor: ', el('a', { href: `#/briefing/${encodeURIComponent(p.fach)}` }, 'Das Nötigste'), '.'));
  return el('ol', { class: 'lernplan' }, !einheiten.length && el('li', {}, `Noch keine Ausgaben für ${p.fach}.`), plan);
}

// Unterlagen (mit Syllabus) einmal je Sitzung holen, nur für Fächer mit Häkchen und kommendem PS
const psQuellen = () => Promise.all(Object.keys(R).filter(f => PROFIL.pstest?.[f] && (aktuell(f)?.termine || []).some(t => t.art === 'PS' && t.datum >= HEUTE))
  .map(f => quelle(f).catch(() => null)));

// „Das Wichtigste“ einer Ausgabe; alte Ausgaben ohne den Kasten liefern ihre Zwischenüberschriften
const briefWichtig = z => { const kopf = z.split(/^### /m)[0].split(/\*\*Das Wichtigste:?\*\*:?/)[1] || '';
  const p = kopf.split('\n').map(l => l.match(/^\s*[-*]\s+(.+)/)?.[1]).filter(Boolean); return p.length ? p : (z.match(/^### .+/gm) || []).map(h => h.slice(4)); };

async function briefingZeigen(f) {
  const s = $('briefing');
  s.replaceChildren(el('p', { class: 'meta' }, 'Lädt …'));
  const faecher = Object.keys(R).filter(x => R[x].ausgaben.length);
  await Promise.all([psQuellen(), darf('noten') && notenLaden().catch(() => {}), ...(f && R[f] ? [f] : faecher).map(x => R[x].ausgaben[0] && ausgabe(x, R[x].ausgaben[0].datum).catch(() => {}))]);  // die neueste Ausgabe nennt die Prüfung
  const anlaesse = briefAnlaesse(400);
  if (!f && faecher.length) return location.replace(`#/briefing/${encodeURIComponent(anlaesse.find(x => faecher.includes(x.fach))?.fach || faecher[0])}`);
  if (!f) return s.replaceChildren(el('p', { class: 'leer' }, 'Hier steht vor einer Prüfung das Wichtigste aus deinen Wochenausgaben auf einem Bildschirm. Es gibt noch keine.'), ersteAusgabeKnopf());
  const a = anlaesse.find(x => x.fach === f) || { fach: f, was: 'Prüfung', alles: true }, wann = a.datum && wannText(a);
  const kopf = el('header', { class: 'ausgabe-kopf' }, el('a', { class: 'zurueck', href: `#/${betaWeg('pruefung') ? '' : 'pruefung/'}${encodeURIComponent(f)}` }, betaWeg('pruefung') ? f : `Prüfung in ${f}`), el('h1', {}, 'Das Nötigste'), el('p', { class: 'schlagzeile' }, `${f}: ${a.was}`),
    el('p', { class: 'meta brief-wann' }, wann && el('b', {}, wann[0].toUpperCase() + wann.slice(1)), wann && ' · ',
      a.alles ? 'Aus allen Wochenausgaben des Semesters.' : 'Aus den letzten zwei Wochenausgaben, denn der Test fragt den Stoff davor.'));
  if (!R[f]) return s.replaceChildren(kopf, el('p', { class: 'leer' }, `${f} gibt es hier nicht.`));
  s.replaceChildren(kopf, el('p', { class: 'meta' }, 'Lädt …'));
  const liste = R[f].ausgaben.slice(0, a.alles ? undefined : 2);
  let aus;
  try { aus = await Promise.all(liste.map(x => ausgabe(f, x.datum))); if (darf('karten')) await kartenLaden(false); }
  catch (e) { return s.replaceChildren(kopf, ...ladeFehler(e, () => briefingZeigen(f))); }
  const listen = aus.map((x, i) => {
    const alle = briefWichtig(abschnitt(x, 'zusammenfassung')), saetze = alle.filter(t => /[.!?]\W*$|=/.test(t));  // „Unternehmen vs. Plattform“ ist eine Überschrift, davon hat man am Abend davor nichts
    const begriffe = (x.begriffe || []).filter(b => b.begriff && b.definition).slice(0, 3).map(b => `**${b.begriff}:** ${b.definition}`);
    return (saetze.length ? saetze : begriffe.length ? begriffe : alle).map(text => ({ text, datum: liste[i].datum }));
  }), punkte = [];
  for (let i = 0; punkte.length < 10 && listen.some(l => l[i]); i++) for (const l of listen) if (l[i] && punkte.length < 10) punkte.push(l[i]);  // reihum: von jeder Ausgabe erst das Wichtigste
  const formeln = new Map();
  for (const x of aus) for (const t of (abschnitt(x, 'zusammenfassung') + '\n' + abschnitt(x, 'formeln')).split(/^(?=### )/m))
    for (const m of t.matchAll(/\\\[([\s\S]+?)\\\]/g)) {
      const gleich = m[1].replace(/\\[,;:! ]|\\q?quad|\\left|\\right|[\s{}]|[.,]\s*$/g, '');  // dieselbe Formel, nur anders gesetzt, steht einmal da
      if (formeln.size < 12 && !formeln.has(gleich)) formeln.set(gleich, [m[1].trim(), t.match(/^### (.+)/)?.[1] || '']);
    }
  const karten = darf('karten') && KARTEN ? Object.values(KARTEN.karten).filter(k => k.f === f).sort((x, y) => (x.box || 9) - (y.box || 9) || (y.t || 0) - (x.t || 0)).slice(0, 4) : [];
  const rubrik = (titel, zusatz) => el('div', { class: 'rubrik' }, el('h2', {}, titel), zusatz && el('p', { class: 'meta' }, zusatz));
  const kurzDatum = d => datum(d, { day: 'numeric', month: 'numeric' });
  // Spickzettel: links der gelbe Zettel mit dem Wichtigsten, daneben (am Handy darunter) die Karten zum Umdrehen, Formeln quer darunter
  s.replaceChildren(...[kopf,
    el('div', { class: 'brief-blatt' },
      el('section', { class: 'brief-zettel', 'aria-label': 'Das Wichtigste' }, rubrik('Das Wichtigste', liste.length > 1 ? `aus ${liste.length} Ausgaben, je Ausgabe zuerst das Zentrale` : null),
        punkte.length
          ? el('ol', { class: 'brief-punkte' }, punkte.map(p => el('li', {}, el('span', {}, tMd(p.text, true)),
            el('a', { class: 'brief-quelle', href: `#/${encodeURIComponent(f)}/${p.datum}`, 'aria-label': `aus der Ausgabe vom ${kurzDatum(p.datum)}` }, kurzDatum(p.datum)))))
          : el('p', { class: 'leer' }, `Für ${f} gibt es noch keine Wochenausgabe.`)),
      darf('karten') && el('section', { class: 'brief-karten', 'aria-label': 'Deine schwächsten Karten' }, rubrik(karten.some(k => k.t) ? 'Deine wackligen Karten' : 'Zum Abfragen', karten.length ? 'Antippen zeigt die Antwort' : null),
        karten.length
          ? [el('div', { class: 'brief-stapel' }, karten.map(k => karteKnopf(k, el('span', { class: 'pille' }, k.box ? k.box === 1 ? 'Wackelt noch' : 'Fast sicher' : 'Noch nie abgefragt')))),
            el('a', { class: 'knopf voll', href: '#/karten', onclick: () => { UE.fach = f; UE.woche = ''; STAPEL = null; } }, 'Alle Karten abfragen')]
          : el('p', { class: 'leer' }, 'Noch keine Karteikarten für dieses Fach.'))),
    formeln.size > 0 && el('section', { class: 'teil' }, rubrik('Formeln', 'Antippen erklärt jedes Zeichen'), el('div', { class: 'brief-formeln' },
      [...formeln.values()].map(([tex, titel]) => el('div', {}, titel && el('p', { class: 'meta' }, titel), formelTafel(tex, 'text') || tMd(`\\[${tex}\\]`)))))].filter(Boolean));
  document.querySelectorAll('.brief-formeln').forEach(formelPassen);  // zu breite kommen in mehrere Zeilen oder werden kleiner
}

const UE = { fach: '', woche: '' };  // „Nur ein Fach“, dort auch nur eine Woche

const wocheVon = d => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return iso(x); };  // Montag der Woche

const kartenPasst = k => (!UE.fach || k.f === UE.fach) && (!UE.woche || wocheVon(k.datum) === UE.woche);

const ausStelle = x => ({ id: x.id, stelle: x, k: { f: x.fach, art: 'frage', b: x.frage, d: x.antwort || x.erklaerung || '', datum: x.tag.slice(0, 10), ...BetaLernen.planVon(x) } });  // die Erklärung dazu steht hinter „Nachlesen“

const stapelAlle = () => [...darf('karten') && KARTEN ? Object.entries(KARTEN.karten).map(([id, k]) => ({ id, k })) : [], ...BetaLernen.stellen().map(ausStelle)];

// Heute dran, in dieser Reihenfolge: heute schon einmal falsch, fällig, neu. Ein Fach mit Prüfung in den nächsten zwei Wochen zuerst, sonst das Neueste zuerst.
// Wer ein Fach wählt, will genau das: Dann gilt keine Tagesgrenze, und auch ein geschafftes fragt wieder
function stapelRest() {
  const nah = {}, deckel = (n, z) => UE.fach ? Infinity : Math.max(0, n - heuteSchon(z));
  for (const t of BetaLernen.termine()) if (t.art === 'Test') nah[t.fach] ??= t.datum;
  const zuerst = (a, b) => (nah[a.k.f] || '9').localeCompare(nah[b.k.f] || '9');
  const alle = stapelAlle().filter(({ k }) => kartenPasst(k) && (UE.fach || !PROFIL.fertig?.[k.f]));  // nach „Geschafft“ fragt das Fach nichts mehr
  const dran = alle.filter(({ k }) => k.box > 0 && k.faellig <= HEUTE), nochmal = x => heuteFalsch(x.k);  // heute falsch: kommt immer, zählt nicht
  return [...dran.filter(nochmal), ...dran.filter(x => !nochmal(x)).sort((a, b) => zuerst(a, b) || a.k.faellig.localeCompare(b.k.faellig)).slice(0, deckel(WDH_PRO_TAG, 'wdh')),
    ...alle.filter(({ k }) => !k.box).sort((a, b) => zuerst(a, b) || b.k.datum.localeCompare(a.k.datum)).slice(0, deckel(NEU_PRO_TAG, 'neu'))];
}

const packen = (liste = stapelRest().slice(0, PAECKCHEN)) => { STAPEL = { liste, n: liste.length, gewusst: 0 }; };

// Strichliste wie mit dem Stift: je Karte im Päckchen ein Strich, der fünfte geht quer. Blass wartet noch, in Tinte ist geschafft
const STRICHE = ['M6 4c1 8-1 15 0 23', 'M14 3c-1 9 1 16 0 25', 'M22 5c1 7 0 15 1 22', 'M31 3c-1 8 0 17-1 24', 'M1 23C12 18 25 12 37 7'];

function strichliste(n, da, wort = 'gewusst') {
  const s = el('span', { class: 'striche', role: 'img', 'aria-label': `${da} von ${n} ${wort}` });
  s.innerHTML = Array.from({ length: Math.ceil(n / 5) }, (_, g) => `<svg viewBox="0 0 38 31" aria-hidden="true">${STRICHE.slice(0, n - g * 5).map((d, i) =>
    `<path pathLength="1" d="${d}"${g * 5 + i < da ? ' data-an' : ''}${g * 5 + i === da - 1 ? ' data-neu' : ''}/>`).join('')}</svg>`).join('');
  return s;
}

const kartenText = quizlet => Object.values(KARTEN.karten).filter(kartenPasst)
  .map(k => [k.b, k.d, ...quizlet ? [] : [k.f]].map(x => x.replace(/\s+/g, ' ')).join('\t')).join('\n');

const anzahlKarten = n => n === 1 ? 'eine Karte' : `${n} Karten`;

// Auf Zeit und Laut erklären haben eine eigene Adresse. „Nur ein Fach“ gilt auch dort, sonst bleiben geschaffte Fächer weg, außer es gibt nur noch solche
const ueKopf = name => [el('a', { class: 'zurueck', href: '#/karten' }, 'Üben'), el('header', { class: 'ausgabe-kopf' }, el('h1', {}, name), UE.fach && el('p', { class: 'meta' }, `Nur ${UE.fach}`))];

const ueFaecher = alle => { const l = alle.filter(f => UE.fach ? f === UE.fach : !PROFIL.fertig?.[f]); return l.length || UE.fach ? l : alle; };

async function kartenZeigen(teil) {
  if (!['zeit', 'laut'].includes(teil)) teil = '';
  const s = $('karten'), kasten = darf('karten'), hier = () => document.body.dataset.ansicht === 'karten' && !['zeit', 'laut'].includes(location.hash.split('/')[2]);
  const steht = teil || STAPEL, neuHier = ort !== location.hash, kopf = el('header', { class: 'ausgabe-kopf' }, el('h1', {}, 'Üben'));
  if (steht && s.steht === steht && (!neuHier || !teil && STAPEL.liste.length)) return;  // liegt schon da: eine umgedrehte Karte, ein halber Satz
  s.steht = null;
  if (teil) return teil === 'zeit' ? zeitZeigen(s) : lautZeigen(s);
  if (!STAPEL?.liste.length) {
    STAPEL = null;
    s.replaceChildren(kopf, el('p', { class: 'meta', role: 'status' }, 'Dein Stapel wird geladen …'));
    if (fachLaden) return;  // start() zeichnet noch einmal, sobald die Vorlesungen da sind
    try {
      await Promise.all([BetaLernen.stand.laden(), kasten && kartenLaden('neueste')]);
      if (kasten && stapelRest().length < PAECKCHEN) await kartenLaden(true);
    } catch (e) { return hier() && s.replaceChildren(kopf, ...ladeFehler(e, () => kartenZeigen())); }
    if (!hier() || s.steht) return;
    if (UE.fach && !stapelAlle().some(x => kartenPasst(x.k))) UE.fach = UE.woche = '';  // die letzte Stelle dieses Fachs ist weg, die Auswahl stünde nicht mehr da
    packen();
  }
  const p = s.steht = STAPEL, leer = !Object.values(R).some(r => r.ausgaben.length);  // leer: noch keine Vorlesung zusammengefasst
  const zahl = el('p', { class: 'meta', role: 'status' }), striche = el('span', {}), dazu = el('p', { class: 'meta ue-quelle' }), mehr = el('div', { class: 'zeilen pf-zeilen ue-mehr' });
  const stand = () => {
    const n = p.liste.length, m = Math.max(1, Math.round(n / 4)), { k, stelle } = p.liste[0] || {};
    zahl.textContent = !n ? '' : n === p.n && !p.gewusst ? `${n === 1 ? 'Eine Karte' : `${n} Karten`}, etwa ${m === 1 ? 'eine Minute' : `${m} Minuten`}` : `Noch ${anzahlKarten(n)}`;
    if (p.n > 1 && striche.dataset.da !== String(p.gewusst)) { striche.dataset.da = p.gewusst; striche.replaceChildren(strichliste(p.n, p.gewusst)); }
    dazu.replaceChildren(...k && (stelle || R[k.f]?.ausgaben.some(x => x.datum === k.datum)) ? ['Nachlesen: ', el('a', { href: stelle ? `#/notizen/${encodeURIComponent(stelle.fach)}/${stelle.tag}//${stelle.id}` : `#/${encodeURIComponent(k.f)}/${k.datum}` },
      `${k.f} vom ${datum(k.datum, { day: 'numeric', month: 'long' })}`)] : []);
  };
  const neuPacken = async () => { STAPEL = null; if (hier()) await kartenZeigen(); };
  const ende = () => {
    if (leer && !p.n) return [el('p', {}, 'Karten kommen mit deiner ersten Vorlesung.'), ersteAusgabeKnopf()];
    const rest = stapelRest().length, offen = p.n - p.gewusst, morgen = stapelAlle().filter(({ k }) => kartenPasst(k) && k.box > 0 && k.faellig <= plusTage(1) && (UE.fach || !PROFIL.fertig?.[k.f])).length;
    const satz = [p.n > 1 && (offen ? `${p.gewusst} von ${p.n} gewusst.` : `Alle ${p.n} gewusst.`), rest ? offen > 0 && 'Der Rest kommt morgen wieder.'
      : morgen > 0 && (p.n || kasten) && (morgen > PAECKCHEN ? 'Morgen geht es weiter.' : `Morgen ${morgen === 1 ? 'kommt eine Karte' : `kommen ${morgen} Karten`} wieder.`)].filter(Boolean).join(' ');  // „80 Karten“ macht niemand auf
    return [blankoKarte(el('h2', { class: p.n ? 'bl-stempel' : null }, p.n ? 'Geschafft' : kasten ? 'Für heute liegt nichts da' : 'Zehn Begriffe auf Zeit'), satz && el('p', {}, satz)),
      el('div', { class: 'karten-aktionen' }, rest ? el('button', { class: 'knopf voll', type: 'button', onclick: nachTipp(async () => { await neuPacken(); mitFokus(s.querySelector('.stapel-buehne .knopf')); }) }, rest >= PAECKCHEN ? 'Zehn weitere' : rest === 1 ? 'Eine weitere' : `${rest} weitere`)
        : p.n ? el('a', { class: 'knopf voll', href: '#/', onclick: nachTipp() }, 'Zu deinen Vorlesungen') : el('a', { class: 'knopf voll', href: '#/karten/zeit' }, kasten ? 'Zehn Begriffe auf Zeit' : 'Los'))];
  };
  const buehne = stapelBuehne({ ende, rest: () => p.liste.length - 1, antwort: g => { STAPEL = p; kartenAntwort(g); stand(); }, karte: () => {  // STAPEL = p: Kommt inzwischen eine Klausur zurück (kartenDazu), geht es trotzdem hier weiter
    const x = p.liste[0], k = x && (x.stelle ? x.k : KARTEN.karten[x.id]);
    return k && karteKnopf(k, el('span', { class: 'pille', 'data-fach': k.f }, k.f), x.stelle && BetaLernen.ausschnitt(x.stelle));
  } });
  const waehlen = async (was, wert) => { UE[was] = wert; if (was === 'fach') UE.woche = ''; await neuPacken(); s.querySelector(`select[name="${was}"]`)?.focus({ preventScroll: true }); };
  function mehrZeigen() {  // darunter leise: nur ein Fach, die beiden anderen Arten, zum Mitnehmen, die markierten Stellen
    const alle = stapelAlle(), meine = alle.filter(x => !x.stelle && kartenPasst(x.k)).map(x => x.k), sitzt = el('p', { class: 'meta' });
    const faecher = [...new Set(alle.map(x => x.k.f))].sort((a, b) => a.localeCompare(b, 'de')), wochen = UE.fach ? [...new Set(alle.filter(x => x.k.f === UE.fach).map(x => wocheVon(x.k.datum)))].sort().reverse() : [];
    const wahl = (name, was, werte) => el('label', { class: 'pf-weiter ue-wahl' }, name, el('select', { name: was, onchange: e => waehlen(was, e.target.value) }, werte.map(([w, t]) => el('option', { value: w, selected: w === UE[was] }, t))));
    const weg = (href, name, satz) => el('a', { class: 'pf-weiter', href }, name, el('span', { class: 'meta' }, satz));
    const stellen = BetaLernen.stellenListe(UE.fach, l => { packen(l.map(ausStelle)); kartenZeigen(); scrollTo(0, 0); }, async () => {
      await neuPacken();
      const d = s.querySelector('.bl-stelle')?.closest('details');  // eine Stelle entfernt: Die Liste bleibt offen, die nächste ist gleich darunter
      if (d) { d.open = true; mitFokus(d); d.scrollIntoView({ block: 'nearest' }); }
    });
    mehr.replaceChildren(
      faecher.length > 1 && wahl('Fach', 'fach', [['', 'Alle'], ...faecher.map(f => [f, f])]),
      wochen.length > 1 && wahl('Woche', 'woche', [['', 'Alle'], ...wochen.map(w => [w, w === wocheVon(HEUTE) ? 'Diese Woche' : `ab ${datum(w, { day: 'numeric', month: 'long' })}`])]),
      !leer && p.n > 0 && weg('#/karten/zeit', 'Auf Zeit', 'Zehn Begriffe, die Uhr läuft mit'),
      !leer && weg('#/karten/laut', 'Laut erklären', 'Du redest, die KI fragt nach'),
      meine.length > 0 && darf('export') && el('details', { class: 'liste', ontoggle: () => { const n = meine.filter(k => k.box >= 3).length; sitzt.textContent = `${meine.length} ${meine.length === 1 ? 'Karte' : 'Karten'}${n ? `, ${n === 1 ? 'eine sitzt' : `${n} sitzen`} schon` : ''}.`; } },
        el('summary', {}, 'Für Anki und Quizlet'), sitzt, el('div', { class: 'knopfreihe' },
          el('button', { class: 'knopf', type: 'button', onclick: () => speichern('#separator:tab\n#html:false\n#tags column:3\n' + kartenText(false), `Lernhelfer Karteikarten${UE.fach ? ' ' + UE.fach : ''}.txt`, 'text/plain;charset=utf-8') }, 'Für Anki herunterladen'),
          el('button', { class: 'knopf', type: 'button', onclick: e => kopieren(e, kartenText(true)) }, 'Für Quizlet kopieren'))),
      stellen, !kasten && sperrkarte('karten', true));
  }
  stand(); mehrZeigen();
  s.replaceChildren(kopf, el('div', { class: 'karten-seite' }, p.n > 0 && el('div', { class: 'ue-stand' }, zahl, striche), buehne, dazu, mehr));
  // Ältere Ausgaben kommen nach, für das nächste Päckchen. Was unten gerade offen ist, bleibt offen
  if (kasten) kartenLaden(true).then(() => { if (s.steht === p && !mehr.querySelector('details[open]') && !mehr.contains(document.activeElement)) mehrZeigen(); }, () => {});
}

const sekunden = ms => (ms / 1000).toLocaleString('de-AT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

let ZEIT_UHR = null;

async function zeitZeigen(s) {
  clearInterval(ZEIT_UHR);
  const hier = () => document.body.dataset.ansicht === 'karten' && location.hash === '#/karten/zeit', kopf = ueKopf('Auf Zeit');
  s.replaceChildren(...kopf, el('p', { class: 'meta', role: 'status' }, 'Die Begriffe werden gemischt …'));
  if (fachLaden) return;
  const ausgaben = ueFaecher(Object.keys(R).filter(f => R[f].ausgaben.length)).flatMap(f => R[f].ausgaben.slice(0, UE.fach ? 3 : 1).map(x => [f, x.datum]));  // nur ein Fach: die letzten drei Vorlesungen, sonst je Fach die letzte
  let alle;
  try { alle = await Promise.all(ausgaben.map(([f, d]) => ausgabe(f, d))); } catch (e) { return hier() && s.replaceChildren(...kopf, ...ladeFehler(e, () => zeitZeigen(s))); }
  if (!hier()) return;
  s.steht = 'zeit';
  const fragen = mischen(alle.flatMap((a, i) => BetaLernen.zumTippen(ausgaben[i][0], a))).slice(0, PAECKCHEN), falsch = new Set();
  if (fragen.length < 4) return s.replaceChildren(...kopf, el('p', {}, 'Dafür braucht es ein paar Begriffe mehr. Sie kommen mit der nächsten Vorlesung.'), el('a', { class: 'knopf voll', href: '#/karten' }, 'Zurück'));
  const uhr = el('p', { class: 'meta' }, 'Die Uhr startet beim ersten Tipp'), striche = el('span', {}), platz = el('div', { class: 'zeit-frage' }), sagt = el('p', { class: 'sr', role: 'status' });
  let i = 0, start = 0, strafe = 0;
  const zeit = () => start ? performance.now() - start + strafe : 0;
  const anfangen = () => { start = performance.now(); uhr.className = 'zeit-uhr'; uhr.ariaHidden = 'true'; uhr.textContent = sekunden(0); ZEIT_UHR = setInterval(() => { if (!hier() || !uhr.isConnected) return clearInterval(ZEIT_UHR); uhr.textContent = sekunden(zeit()); }, 100); };
  function frage() {
    const q = fragen[i], dort = platz.contains(document.activeElement);
    if (!q) return fertig();
    const satz = BetaLernen.luecken(markdown(el('p', { class: 'zeit-satz', id: 'zeit-satz' }), q.frage, false, true));
    striche.replaceChildren(strichliste(fragen.length, i, 'geschafft'));
    sagt.textContent = '';
    platz.replaceChildren(el('p', { class: 'meta' }, satz.querySelector('.bl-luecke') ? 'Was fehlt?' : 'Welcher Begriff passt?'), satz, el('div', { class: 'zeit-wahl', role: 'group', 'aria-labelledby': 'zeit-satz' }, mischen(q.wahl).map(w => el('button', { class: 'knopf', type: 'button', onclick: nachTipp(e => {
      const k = e.currentTarget;
      if (k.ariaDisabled) return;
      if (!start) anfangen();
      if (w === q.antwort) { i++; return frage(); }
      strafe += 5000; k.ariaDisabled = 'true'; sagt.textContent = `${w} passt nicht, fünf Sekunden dazu.`;
      uhr.dataset.plus = ''; setTimeout(() => delete uhr.dataset.plus, 700);
      if (!falsch.has(q)) { falsch.add(q); begriffAntwort(q.fach, q.antwort, false); }
    }) }, w))));
    if (dort) platz.querySelector('button').focus({ preventScroll: true });
  }
  function fertig() {
    clearInterval(ZEIT_UHR);
    const ms = zeit(), key = `zeit:${UE.fach}`, alt = Number(merk(key)), voll = fragen.length === PAECKCHEN, neu = voll && (!alt || ms < alt), kasten = darf('karten');
    if (neu) merk(key, String(Math.round(ms)));
    BetaSerie.melden('karte', fragen.length);
    s.replaceChildren(...kopf, el('div', { class: 'karten-seite' }, blankoKarte(el('h2', { class: 'zeit-uhr' }, `${sekunden(ms)} Sekunden`),
      el('p', {}, neu ? alt ? `Neue Bestzeit, ${sekunden(alt - ms)} Sekunden schneller.` : 'Deine erste Bestzeit.' : alt ? `Deine Bestzeit: ${sekunden(alt)} Sekunden.` : `${fragen.length} Begriffe geschafft.`),
      falsch.size > 0 && el('p', { class: 'meta' }, `${kasten ? 'Liegt jetzt in deinem Stapel' : 'Schau dir noch an'}: ${[...falsch].map(q => q.antwort).join(', ')}`)),
      el('div', { class: 'karten-aktionen' }, el('a', { class: 'knopf', href: '#/karten', onclick: nachTipp() }, kasten ? 'Zum Stapel' : 'Fertig'),
        el('button', { class: 'knopf voll', type: 'button', onclick: nachTipp(async () => { await zeitZeigen(s); mitFokus(s.querySelector('.zeit-wahl .knopf')); }) }, 'Noch einmal'))));
    mitFokus(s.querySelector('.knopf.voll'));
  }
  s.replaceChildren(...kopf, el('div', { class: 'karten-seite' }, el('div', { class: 'ue-stand' }, striche, uhr), platz, sagt));
  frage();
}

const LAUT = { lauf: null, antwort: '', ergebnis: null, prueft: false, stoff: null, ...liesJson('laut') };  // das offene Gespräch übersteht das Neuladen

const lautMerken = () => merk('laut', LAUT.lauf ? JSON.stringify({ lauf: LAUT.lauf, antwort: LAUT.antwort }) : null);

const lautHier = () => document.body.dataset.ansicht === 'karten' && location.hash === '#/karten/laut';

function hoerenUmschalten() {
  if (OHR.an) { hoerenAus(); return OHR.zeigen(); }
  const r = OHR.rec = new ERKENNUNG();
  let basis = LAUT.antwort.trim();
  Object.assign(r, { lang: 'de-DE', continuous: true, interimResults: true });
  r.onresult = e => { if (OHR.rec !== r) return; LAUT.antwort = [basis, [...e.results].map(x => x[0].transcript).join('').trim()].filter(Boolean).join(' '); lautMerken(); OHR.zeigen(); };
  r.onerror = e => {  // ohne Mikrofon oder ohne Netz finge onend sonst endlos von vorn an
    if (OHR.rec !== r || /no-speech|aborted/.test(e.error)) return;
    hoerenAus();
    status(e.error === 'not-allowed' ? 'Das Mikrofon ist gesperrt. Erlaub es in den Einstellungen des Browsers oder tipp deine Antwort.'
      : e.error === 'audio-capture' ? 'Hier ist kein Mikrofon zu finden. Schließ eins an oder tipp deine Antwort.' : 'Das Mitschreiben geht gerade nicht. Tipp deine Antwort.', true);
    OHR.zeigen();
  };
  r.onend = () => { if (OHR.an && OHR.rec === r) { basis = LAUT.antwort.trim(); try { r.start(); } catch { hoerenAus(); OHR.zeigen(); } } };  // Chrome hört nach Pausen von selbst auf
  OHR.an = true;
  try { r.start(); } catch { OHR.an = false; }
  OHR.zeigen();
}

// Je Kernpunkt ein Platz: Er füllt sich mit dem ersten Wort, das gefallen ist. Angestrichen ist, was die KI als erklärt zählt
function lautKerne({ verlauf, woerter, abgedeckt }) {
  const gesagt = [...verlauf.map(x => x.antwort || ''), LAUT.antwort].join(' ').toLowerCase(), da = new Set();
  return woerter.map((ws, i) => {
    const ok = abgedeckt.includes(i + 1), wort = ws.find(w => !da.has(w.toLowerCase()) && gesagt.includes((w.length > 6 ? w.slice(0, -2) : w).toLowerCase()));
    if (wort) da.add(wort.toLowerCase());
    return el('li', { 'data-art': ok ? 'ok' : wort ? 'da' : null }, wort || (ok ? 'Erklärt' : el('span', { class: 'sr' }, 'fehlt noch')));
  });
}

async function lautSenden(body) {  // ein neuer Abschnitt, eine Antwort oder die Abgabe
  if (LAUT.prueft) return;
  hoerenAus(); OHR.rec = null;  // ein spätes Ergebnis gehört zur alten Antwort und darf das leere Feld der nächsten nicht füllen
  LAUT.prueft = true; wach(true); status('');
  if (lautHier()) lautZeigen($('karten'));
  try {
    const schicken = b => api('arena/methode', { ...b, lauf: LAUT.lauf?.start });
    let j = await schicken(body).catch(e => { if (body.schritt && e.status === 409) return {}; throw e; });  // die Antwort kam schon an, nur die Nachfrage nicht zurück
    if (j.methode) { Object.assign(LAUT, { lauf: j.methode, antwort: '', ergebnis: null }); lautMerken(); }
    if (!j.ergebnis && (!j.methode || j.methode.aufgabe.verlauf.at(-1).antwort != null)) j = await schicken({});  // keine Nachfrage mehr: alles gesagt
    if (j.ergebnis) {
      Object.assign(LAUT, { lauf: null, antwort: '', ergebnis: j.ergebnis });
      if (j.ergebnis.ernsthaft) BetaSerie.melden('teil', 10);
    }
  } catch (e) { status(e.message, true); }  // was du gesagt hast, bleibt stehen, auch wenn das Gespräch inzwischen abgelaufen ist
  LAUT.prueft = false; wach(false); lautMerken();
  if (!lautHier()) return;
  lautZeigen($('karten')); scrollTo(0, 0);
  mitFokus($('karten').querySelector('.laut-frage, .laut-fazit'));
}

const lautVerlauf = v => el('ol', { class: 'laut-verlauf' }, v.map(x => el('li', {}, el('b', {}, x.frage), x.antwort && el('p', {}, x.antwort))));

async function lautZeigen(s) {
  const kopf = ueKopf('Laut erklären'), zeigen = (...x) => { s.steht = 'laut'; s.replaceChildren(...kopf, el('div', { class: 'laut' }, ...x)); };
  const knopf = (text, fn, art = ' voll') => el('button', { class: 'knopf' + art, type: 'button', onclick: fn }, text), liest = text => el('p', { class: 'presse', role: 'status' }, text);
  const { lauf: l, ergebnis: e } = LAUT, wo = x => el('p', { class: 'meta' }, `${x.fach} · ${x.teil}`);
  if (l) {
    const v = l.aufgabe.verlauf, offen = v.at(-1).antwort == null, kerne = el('ul', { class: 'kerne', 'aria-label': 'Kernpunkte' }, lautKerne(l.aufgabe));
    const feld = el('textarea', { id: 'laut-antwort', rows: 6, maxlength: 4000, readonly: LAUT.prueft, placeholder: ERKENNUNG ? 'Hier steht, was du sagst. Du kannst auch tippen.' : 'Ich würde sagen …', oninput: () => { LAUT.antwort = feld.value; lautMerken(); fuellen(); haupt(); } });
    const mic = ERKENNUNG && knopf('Laut antworten', hoerenUmschalten, ' laut-mic');
    mic && mic.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>');
    const fuellen = () => { const alt = [...kerne.children]; lautKerne(l.aufgabe).forEach((neu, i) => { if (neu.outerHTML !== alt[i].outerHTML) alt[i].replaceWith(neu); }); };
    feld.value = LAUT.antwort;
    OHR.zeigen = () => {  // beim Sprechen nur Feld und Kernpunkte, damit nichts flackert
      if (feld.value !== LAUT.antwort) { feld.value = LAUT.antwort; feld.scrollTop = feld.scrollHeight; fuellen(); }
      if (mic) { mic.classList.toggle('an', OHR.an); mic.lastChild.data = OHR.an ? 'Zuhören beenden' : 'Laut antworten'; }
      haupt();
    };
    const abschicken = knopf('Antwort abschicken', () => senden()), haupt = () => { const leer = !!mic && !LAUT.antwort.trim(); mic && mic.classList.toggle('voll', leer); abschicken.classList.toggle('voll', !leer); };  // erst reden, dann abschicken
    const senden = () => LAUT.antwort.trim().length < 20 ? status('Erklär noch ein bisschen mehr, ein paar Sätze.', true) : lautSenden({ schritt: v.length <= 3, frage: v.at(-1).frage, antwort: LAUT.antwort.trim() });  // die dritte Nachfrage ist die letzte
    haupt();
    return zeigen(wo(l), offen && el('h2', { class: 'laut-frage' }, v.at(-1).frage), offen && IN_APP && !LAUT.prueft && el('p', {}, 'Klick ins Feld, drück Windows-Taste + H und rede los. Tippen geht auch.'),
      offen && el('div', { class: 'laut-feld' }, !LAUT.prueft && mic, el('label', { class: 'sr', for: 'laut-antwort' }, 'Deine Antwort'), feld),
      LAUT.prueft ? liest('Die KI hört sich deine Antwort an …') : el('div', { class: 'knopfreihe' }, offen ? abschicken : knopf('Zur Rückmeldung', () => lautSenden({})),
        offen && v.length > 1 && knopf('Schon fertig, zur Rückmeldung', () => lautSenden({ frage: v.at(-1).frage, antwort: LAUT.antwort.trim() }), ' leise')),
      offen && !IN_APP && el('p', { class: 'meta' }, ERKENNUNG ? 'Beim Sprechen kann dein Browser Ton an einen externen Dienst senden. Beim Abschicken erhält die KI deinen Antworttext.'
        : 'Dein Browser schreibt Gesprochenes nicht mit, darum tippst du hier. In Chrome oder Safari geht es auch laut.'),
      el('section', {}, el('h3', {}, `${l.aufgabe.woerter.length} Begriffe gehören dazu`), kerne),
      v.length > 1 && el('details', { class: 'liste' }, el('summary', {}, 'Bisher gesagt'), lautVerlauf(v.slice(0, offen ? -1 : undefined))),
      !LAUT.prueft && el('p', {}, el('button', { class: 'bl-textknopf', type: 'button', onclick: () => {
        if ((v.length > 1 || LAUT.antwort.trim()) && !confirm('Dieses Gespräch verwerfen?')) return;
        hoerenAus(); Object.assign(LAUT, { lauf: null, antwort: '' }); lautMerken(); status(''); lautZeigen(s);
      } }, 'Anderer Abschnitt')));
  }
  if (e) {
    const ok = e.punkte.filter(p => p.stand === 'ok').length;
    return zeigen(wo(e), el('p', { class: 'laut-fazit' }, el('b', {}, `${ok} von ${e.punkte.length} Kernpunkten erklärt.`), ' ', e.fazit),
      el('ol', { class: 'laut-punkte' }, e.punkte.map(p => el('li', { 'data-stand': p.stand }, el('b', {}, p.begriff), el('span', { class: 'meta' }, { ok: 'erklärt', teil: 'zum Teil' }[p.stand] || 'fehlte'), el('p', {}, p.kern), p.rueck && el('p', { class: 'klein' }, p.rueck)))),
      el('div', { class: 'knopfreihe' }, knopf('Noch ein Abschnitt', () => { LAUT.ergebnis = null; lautZeigen(s); }), el('a', { class: 'knopf leise', href: '#/karten' }, darf('karten') ? 'Zum Stapel' : 'Fertig')),
      el('details', { class: 'liste' }, el('summary', {}, 'Das Gespräch'), lautVerlauf(e.verlauf)),
      el('details', { class: 'liste' }, el('summary', {}, 'Abschnitt nachlesen'), markdown(el('div', { class: 'text' }), e.lesen)));
  }
  if (LAUT.prueft) return zeigen(liest('Die erste Frage entsteht …'));
  if (!LAUT.stoff) {
    s.replaceChildren(...kopf, el('p', { class: 'meta', role: 'status' }, 'Deine Vorlesungen werden geladen …'));
    try { LAUT.stoff = await api('arena/stoff'); } catch (x) { return lautHier() && s.replaceChildren(...kopf, ...ladeFehler(x, () => lautZeigen(s))); }
    if (!lautHier() || LAUT.lauf || LAUT.prueft) return;
  }
  const faecher = ueFaecher(Object.keys(LAUT.stoff).filter(f => LAUT.stoff[f].length));
  if (!faecher.length) return zeigen(el('p', {}, 'Dafür braucht es eine zusammengefasste Vorlesung.'), el('a', { class: 'knopf voll', href: '#/karten' }, 'Zurück'));
  const wahl = el('select', {}, el('option', { value: '' }, 'Überrasch mich'), faecher.map(f => el('optgroup', { label: f }, LAUT.stoff[f].map(t => el('option', { value: JSON.stringify([f, t]) }, t)))));
  zeigen(el('p', {}, 'Erklär einen Abschnitt in eigenen Worten, ohne nachzuschauen, wie in der mündlichen Prüfung. Die KI fragt bis zu dreimal nach.'), el('label', { class: 'feld' }, 'Worüber?', wahl),
    el('div', { class: 'knopfreihe' }, knopf('Los', () => { const [fach, teil] = wahl.value ? JSON.parse(wahl.value) : [mischen(faecher)[0], '']; lautSenden({ start: 'sprechen', fach, teil }); })));
}

const pruefBereit = f => !!R[f]?.ausgaben.length && darf('probeklausur') && !bereichWeg('pruefung');



async function kalenderHochladen(dateien) {
  try {
    for (const d of dateien) {
      const text = await d.text();
      if (!text.includes('BEGIN:VCALENDAR')) { status(`${d.name} ist keine Kalenderdatei (.ics).`, true); continue; }
      const name = d.name.replace(/\.ics$/i, '').replace(/[^\p{L}\p{N} ._-]/gu, '_') + '.ics';
      const alt = KAL?.find(k => k.name + '.ics' === name);
      await nacheinander(() => gh(`kalender/${name}`, { method: 'PUT', roh: false, body: { message: `Kalender ${name}`, content: base64(text), sha: alt?.sha } }));
    }
    await kalenderLaden(true);
  } catch (e) { status(e.message, true); }
  kalenderZeigen();
}

async function kalenderLoeschen(k) {
  if (!confirm(`Kalender „${k.name}“ aus der App entfernen?`)) return;
  try {
    await nacheinander(() => gh(`kalender/${k.name}.ics`, { method: 'DELETE', roh: false, body: { message: `Kalender ${k.name} entfernt`, sha: k.sha } }));
    await kalenderLaden(true);
  } catch (e) { status(e.message, true); }
  kalenderZeigen();
}

async function gruppeWaehlen(x, gruppe, knopf) {
  const alle = knopf.parentElement.querySelectorAll('button');
  alle.forEach(b => b.disabled = true);
  try {
    const r = await api('stundenplan', { lv: x.lv, gruppe });
    GRUPPE_NEU = null;
    await kalenderLaden(true);
    status(r.da ? `${x.titel}: Gruppe ${gruppe} steht im Kalender.` : 'Gemerkt. LFU:online antwortet gerade nicht, die Termine kommen später von selbst.');
  } catch (e) { alle.forEach(b => b.disabled = false); return status(e.message, true); }
  if (!$('kalender').hidden) kalenderZeigen();
}

// Welche Übungsgruppe? Steht sie nicht im Kurstitel, fragt der Kalender einmal, eine nach der anderen. Was eine eigene Datei schon hat, braucht keine Antwort
function gruppenFrage() {
  const eigene = new Set((KAL || []).filter(k => !['LFU', 'OLAT'].includes(k.name)).flatMap(k => k.termine.map(t => t.nummer)));
  const x = UE_GRUPPEN.find(x => x.lv === GRUPPE_NEU) || UE_GRUPPEN.find(x => !x.meine.length && !eigene.has(x.lv));
  return x && el('section', { class: 'kal-panel kal-gruppe', 'aria-labelledby': 'kal-gruppe' },
    el('h2', { id: 'kal-gruppe' }, `Welche Gruppe hast du in ${x.titel}?`),
    el('div', { class: 'knopfreihe' }, x.gruppen.map(g => el('button', { class: 'knopf', type: 'button', 'aria-pressed': String(x.meine.includes(g.nr)), onclick: e => gruppeWaehlen(x, g.nr, e.currentTarget) },
      el('b', {}, `Gruppe ${g.nr}`), el('span', {}, [g.wann, g.wer].filter(Boolean).join(' · '))))));
}

// Kalenderdatei mit Erinnerungen, damit das iPad auch bei geschlossener App an Fristen erinnert
const terminId = t => 'lh' + [...`${t.fach}|${t.datum}|${t.zeit || ''}|${t.art}|${t.code || ''}`]
  .reduce((h, c) => Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0, 2166136261).toString(36) + '@lernhelfer';

function icsExport(termine) {
  const text = s => String(s || '').replace(/[\\;,]/g, m => '\\' + m).replace(/\r?\n/g, '\\n');
  const stempel = d => `${iso(d).replace(/-/g, '')}T${zwei(d.getHours())}${zwei(d.getMinutes())}00`;
  const zeilen = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lernhelfer//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Lernhelfer'];
  for (const t of termine) {
    const frist = FRISTEN.has(t.art), mitZeit = /^\d{1,2}:\d{2}$/.test(t.zeit || '');
    const start = new Date(`${t.datum}T${mitZeit ? t.zeit.padStart(5, '0') : '12:00'}`);
    const ende = new Date(+start + (mitZeit ? (frist ? 0 : 90 * 6e4) : 864e5));
    zeilen.push('BEGIN:VEVENT', `UID:${terminId(t)}`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
      mitZeit ? `DTSTART:${stempel(start)}` : `DTSTART;VALUE=DATE:${t.datum.replace(/-/g, '')}`,
      mitZeit ? `DTEND:${stempel(ende)}` : `DTEND;VALUE=DATE:${iso(ende).replace(/-/g, '')}`,
      `SUMMARY:${text(`${t.fach} ${t.code || t.art}${frist ? ' · Frist' : ''}: ${t.titel || ''}`)}`,
      t.ort && `LOCATION:${text(t.ort)}`, t.info && `DESCRIPTION:${text(t.info)}`,
      // Fristen: einen Tag und zwei Stunden vorher; ganztägige um 9 Uhr am Vortag
      ...(frist ? (mitZeit ? ['-P1D', '-PT2H'] : ['-PT15H']) : []).flatMap(v => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(t.titel || t.art)}`, `TRIGGER:${v}`, 'END:VALARM']),
      'END:VEVENT');
  }
  zeilen.push('END:VCALENDAR');
  const inhalt = zeilen.filter(Boolean).map(z => z.match(/.{1,36}/gu).join('\r\n ')).join('\r\n') + '\r\n';
  const a = el('a', { href: URL.createObjectURL(new Blob([inhalt], { type: 'text/calendar;charset=utf-8' })), download: 'lernhelfer-termine.ics' });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  termine.forEach(t => merk('ics:' + terminId(t), '1'));
  status(`${termine.length} Fristen als Kalenderdatei geladen. Auf dem iPad die Datei öffnen und „Alle hinzufügen“ tippen.`);
  kalenderZeigen();
}

// Termine, die sich zeitlich überschneiden, stehen in einer Zeile nebeneinander; ganztägige für sich
function nebeneinander(liste) {
  const min = (d, z) => Date.parse(d) / 6e4 + +z.slice(0, 2) * 60 + +z.slice(3, 5);
  const zeilen = [];
  let bis = -Infinity;
  for (const t of liste) {
    const mitZeit = z => /^\d{2}:\d{2}/.test(z || ''), von = mitZeit(t.zeit) && min(t.datum, t.zeit), ende = mitZeit(t.ende) ? min(t.datum, t.ende) : von + 30;
    if (mitZeit(t.zeit) && von < bis) { zeilen.at(-1).push(t); bis = Math.max(bis, ende); }
    else { zeilen.push([t]); bis = mitZeit(t.zeit) ? ende : -Infinity; }
  }
  return zeilen;
}

// Eine leere Woche sieht aus wie ein Fehler. Darum steht darunter, was als Nächstes kommt
function nichts(alle, montag) {
  const t = alle.find(t => t.datum > montag && t.datum >= HEUTE);
  if (!t) return alle.length ? 'In dieser Woche steht nichts an, und danach auch nichts mehr.' : holtApp() ? 'Noch kein Termin da. Den Stundenplan holt der Lernhelfer nach dem ersten Abruf von selbst aus LFU:online.' : 'Noch kein Termin da. Unter „Eigene Kalender“ lädst du deinen Stundenplan hoch.';
  return [`In dieser Woche steht nichts an. Weiter geht es ${datum(t.datum, { weekday: 'long', day: 'numeric', month: 'long' })} mit ${t.fach}. `, el('button', { class: 'bl-textknopf', type: 'button', onclick: () => { woche += Math.floor((Date.parse(t.datum) - Date.parse(montag)) / 6048e5); kalenderZeigen(); } }, 'Dorthin')];
}

function kalenderZeigen() {
  const s = $('kalender'), unten = s.getBoundingClientRect().bottom;
  const alle = kalenderTermine().sort(nachZeit), sonntag = plusTage((7 - heute.getDay()) % 7);
  const montag = wochenMontag(woche, alle.some(t => t.datum >= HEUTE && t.datum <= sonntag));
  // Mo–Fr; Samstag und Sonntag nur, wenn dort ein Termin liegt (Blocktermin, Klausur, Test). Abgaben vom Wochenende nimmt sonst der Freitag mit
  const tage = Array.from({ length: 7 }, (_, i) => new Date(montag.getFullYear(), montag.getMonth(), montag.getDate() + i))
    .filter((d, i) => i < 5 || alle.some(t => t.datum === iso(d) && t.art !== 'Abgabe'));
  const kuenftig = alleTermine().filter(t => FRISTEN.has(t.art) && tageBis(t.datum) >= 0);
  const neue = kuenftig.filter(t => !merk('ics:' + terminId(t))), neuText = `${neue.length} ${neue.length === 1 ? 'neue Frist' : 'neue Fristen'}`;
  const eintrag = (t, tag) => el('button', { class: `kal-eintrag${FRISTEN.has(t.art) ? ' ist-frist' : ''}`, 'data-fach': t.fach, type: 'button', onclick: () => meldung(t, false) },
    el('span', { class: 'zeit' }, t.datum !== tag ? `${datum(t.datum, { weekday: 'short' })} ` : '', t.zeit ? `${t.zeit}${t.ende ? '–' + t.ende : ''}` : 'ganztägig'),
    el('span', { class: 'kal-titel' }, terminTitel(t)),
    el('b', {}, `${t.fach}${t.code ? ' ' + t.code : ''}${FRISTEN.has(t.art) ? ', Frist' : ''}`),
    t.ort && el('span', { class: 'meta' }, t.ort));
  const ohneZahl = KAL ? Object.keys(R).filter(f => ohneNummer(f) && !ohneVorlesung(f) && !KAL.some(k => k.termine.some(t => t.fach === f))) : [];
  s.replaceChildren(
    el('header', { class: 'seitenkopf' },
      el('div', {}, el('h1', {}, 'Kalender'),
        el('p', { class: 'unterzeile' }, el('span', {}, `Kalenderwoche ${kw(montag)}`), el('span', {}, `${montag.toLocaleDateString('de-AT', { day: 'numeric', month: 'long' })} bis ${tage.at(-1).toLocaleDateString('de-AT', { day: 'numeric', month: 'long', year: 'numeric' })}`))),
      el('div', { class: 'kal-nav' },
        el('button', { class: 'knopf', type: 'button', onclick: () => { woche--; kalenderZeigen(); } }, 'Woche zurück'),
        el('button', { class: 'knopf', type: 'button', disabled: woche === 0, onclick: () => { woche = 0; kalenderZeigen(); } }, 'Diese Woche'),
        el('button', { class: 'knopf', type: 'button', onclick: () => { woche++; kalenderZeigen(); } }, 'Woche vor'))),
    gruppenFrage(),
    el('div', { class: `woche${KAL ? '' : ' laedt'}`, style: `--tage: ${tage.length}` }, tage.map((d, i) => {
      // Freitag nimmt Fristen vom Wochenende mit, damit keine verloren geht
      const liste = alle.filter(t => t.datum === iso(d) || (i === 4 && FRISTEN.has(t.art) && [1, 2].includes(tageBis(t.datum) - tageBis(iso(d))) && !tage.some(x => iso(x) === t.datum)));
      return el('section', { class: `kal-tag${iso(d) === HEUTE ? ' heute' : ''}${liste.length ? '' : ' ohne'}`, 'aria-label': datum(iso(d), { weekday: 'long', day: 'numeric', month: 'long' }) },
        el('h2', {}, d.toLocaleDateString('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit' }), iso(d) === HEUTE ? ', heute' : ''),
        nebeneinander(liste).map(z => z.length > 1 ? el('div', { class: 'kal-block' }, z.map(t => eintrag(t, iso(d)))) : eintrag(z[0], iso(d))));
    })),
    KAL && !alle.some(t => t.datum >= iso(montag) && t.datum <= iso(new Date(montag.getFullYear(), montag.getMonth(), montag.getDate() + 6))) && el('p', { class: 'meta kal-leer' }, nichts(alle, iso(tage[0]))),
    ohneZahl.length > 0 && el('p', { class: 'meta kal-leer' }, `Ohne Termine: ${ohneZahl.join(', ')}. In OLAT steht dazu keine Nummer, mit der man den Stundenplan findet. Unter „Eigene Kalender“ lädst du ihn dazu.`),
    el('div', { class: 'zeilen pf-zeilen' },
      klappe('kal-ipad', 'In den iPad-Kalender', neue.length > 0 && neuText, false,
        el('p', { class: 'klein' }, 'Lädt alle kommenden Fristen (Abgaben und Tests) aus den Ausgaben als Kalenderdatei. Auf dem iPad öffnen und „Alle hinzufügen“ tippen. Sie erinnern dann einen Tag und zwei Stunden vorher, auch wenn die App zu ist.'),
        el('div', { class: 'knopfreihe' },
          el('button', { class: 'knopf', type: 'button', disabled: !neue.length, onclick: () => icsExport(neue) }, neue.length ? `${neuText} übernehmen` : kuenftig.length ? 'Alle Fristen übernommen' : 'Noch keine Fristen'),
          kuenftig.length > neue.length && el('button', { class: 'knopf', type: 'button', onclick: () => icsExport(kuenftig) }, 'Alle noch einmal'))),
      klappe('kal-eigene', 'Eigene Kalender', KAL?.length > 0 && String(KAL.length), false,
        el('p', { class: 'klein' }, 'Dein Stundenplan: Holt die Windows-App deine Kurse, kommt er von selbst. Sonst lädst du ihn hier hoch, in LFU:online eine .ics-Datei je Lehrveranstaltung. Er steht dann auf allen deinen Geräten.'),
        KAL == null ? el('p', { class: 'meta' }, 'Lade Kalender …') : el('ul', { class: 'kal-liste' }, KAL.map(k => el('li', {},
          el('span', {}, `${k.name === 'OLAT' ? 'OLAT-Kalender (vom PC-Abgleich)' : k.name === 'LFU' ? 'Von selbst aus LFU:online' : new Set(k.termine.map(t => t.lv)).size === 1 ? k.termine[0].lv : kalName(k)}, ${k.termine.length} Termine`),
          k.selbst ? UE_GRUPPEN.filter(x => x.meine.length).map(x => el('button', { class: 'knopf', type: 'button', onclick: () => { GRUPPE_NEU = x.lv; kalenderZeigen(); document.querySelector('.kal-gruppe button')?.focus(); } }, `Gruppe ändern: ${x.titel}`))
            : el('button', { class: 'knopf', type: 'button', onclick: () => kalenderLoeschen(k) }, 'Entfernen')))),
        el('div', { class: 'knopfreihe' }, el('label', { class: 'knopf' }, 'ICS-Datei hinzufügen',
          el('input', { type: 'file', accept: '.ics,text/calendar', multiple: true, class: 'sr', onchange: e => kalenderHochladen([...e.target.files]) }))))));
  if (unten < 0) scrollBy(0, s.getBoundingClientRect().bottom - unten);  // wer weiter unten liest oder tippt, bleibt dort, auch wenn der Kalender wächst
  if (!KAL) kalenderLaden().then(() => $('kalender').hidden || kalenderZeigen()).catch(() => { KAL = []; kalHinweis(KAL_FEHLT); });
}

async function onlinetestsZeigen(id) {
  if (!TESTS) {
    const kopf = satz => el('div', { class: 'rubrik' }, el('h2', {}, id ? 'Onlinetest' : 'Als Nächstes'), satz && el('p', { class: 'meta' }, satz));
    $('onlinetests').replaceChildren(kopf('Lade die Tests …'));
    try { TESTS = await testsLaden(); } catch (e) { return $('onlinetests').replaceChildren(kopf(), ...ladeFehler(e, () => onlinetestsZeigen(id))); }
    if ($('onlinetests').hidden) return;
  }
  const t = id && TESTS.find(x => testId(x) === id);
  if (id && !t) return location.replace('#/onlinetests');  // gelöscht oder umbenannt: zur ganzen Seite, nicht nur zur Liste
  t ? testZeigen(t) : testUebersicht();
}

// Was als Nächstes zählt: Onlinetests und Prüfungen in einer Liste, das Nächste zuerst
function testUebersicht() {
  const gruppen = { offen: [], bald: [], uebung: [], fertig: [], bewertung: [] };
  for (const t of TESTS) gruppen[teststand(t).gruppe].push(t);
  gruppen.bald.push(...erwarteteTests());
  gruppen.fertig.sort((a, b) => (b.bis || '').localeCompare(a.bis || ''));
  gruppen.uebung.sort((a, b) => !!b.fragen - !!a.fragen);  // zuerst, was man hier lesen kann
  const zeile = t => {
    const st = teststand(t), kommt = ['offen', 'bald'].includes(st.gruppe), tag = t.bis || st.gruppe === 'bald' && t.von, n = kommt && tag ? tageBis(tag.slice(0, 10)) : null;  // ohne Ende zählt, ab wann er offen ist
    const wann = t.erwartet ? `vermutlich bis ${zeitpunkt(t.bis)}, noch nicht freigeschaltet` : st.gruppe === 'bald' && t.bis ? `${st.text} bis ${zeitpunkt(t.bis)}` : st.gruppe === 'fertig' ? [t.bis && `bis ${zeitpunkt(t.bis)}`, erreicht(t) || punkte(t)].filter(Boolean).join(' · ') : st.gruppe === 'uebung' && !t.fragen ? erreicht(t) || 'nur in OLAT' : st.text;
    return el('li', { class: 'testzeile', 'data-fach': t.fach }, el('b', { class: n != null && n <= 7 ? 'bald' : null }, !kommt ? t.fach : n == null ? 'offen' : tageText(n)),
      el('span', {}, t.erwartet ? el('span', { class: 'pr-titel' }, t.titel) : el('a', { href: `#/onlinetests/${encodeURIComponent(testId(t))}`, onclick: () => history.replaceState(history.state, '', '#/onlinetests') }, t.titel),  // die Zurück-Taste führt wieder zur Liste, nicht zum Kalender ganz oben
        el('span', { class: 'ort' }, [kommt && t.fach, wann, t.eigen && 'per Foto'].filter(Boolean).join(' · '))),
      st.gruppe === 'fertig' ? el('span', { class: 'wann pille' }, st.text) : kommt && punktePille(t.punkte));
  };
  const liste = l => el('ul', { class: 'testzeilen pr-fach' }, l), noten = eingerichtet() && darf('noten') && !betaWeg('noten') && !!NOTEN, zeig = 6;
  const kommt = [...gruppen.offen.map(t => [t.bis || '9', zeile(t)]), ...gruppen.bald.map(t => [t.bis || t.von, zeile(t)]),  // ohne Frist zuletzt, sonst stehen sie vor dem, was morgen fällig ist
    ...(noten ? kommendePruefungen() : []).map(p => [p.datum + (p.zeit ? 'T' + p.zeit : ''), pruefungZeile(p)])]
    .sort((a, b) => a[0].localeCompare(b[0])).map(x => x[1]);
  $('onlinetests').replaceChildren(...[
    el('div', { class: 'rubrik' }, el('h2', {}, 'Als Nächstes'), kommt.length > 0 && el('p', { class: 'meta' }, noten ? 'Onlinetests und Prüfungen' : 'Onlinetests')),
    TESTS.length > 0 && abgleichAlt() > 0 && el('p', { class: 'abgleich warnung' }, `${abgleichSeit()} kein OLAT-Abgleich: Neue Tests fehlen hier vielleicht. Läuft der Computer mit dem Lernhelfer-Programm?`),
    kommt.length > 0 && liste(kommt.slice(0, zeig)),
    kommt.length > zeig && el('details', { class: 'test-spaeter', id: 'test-spaeter', open: !!$('test-spaeter')?.open }, el('summary', {}, `${kommt.length - zeig} spätere anzeigen`), liste(kommt.slice(zeig))),
    !kommt.length && el('p', { class: 'leer' }, TESTS.length ? 'Gerade ist kein Test offen.' : holtApp() ? 'Gerade steht nichts an. Neue Onlinetests findet die App beim nächsten Abruf.' : ABGLEICH ? 'Noch keine Tests. Der PC oder Mac liest sie beim nächsten Abgleich aus OLAT.' : 'Ob gerade ein Test offen ist, siehst du nur in OLAT. Hier steht er mit Frist, sobald dein PC oder Mac verbunden ist.',
      noten && ' Prüfungstermine kommen von selbst aus dem Syllabus, oder du trägst sie hier ein.'),
    !TESTS.length && !ABGLEICH && !holtApp() && el('div', { class: 'knopfreihe' }, el('a', { class: noten ? 'knopf' : 'knopf voll', href: '#/start' }, 'Mit OLAT verbinden')),
    noten && pruefungForm(),
    gruppen.uebung.length + gruppen.fertig.length > 0 && el('div', { class: 'zeilen pf-zeilen' },
      gruppen.uebung.length > 0 && klappe('test-ueben', 'Selbsttests', `${gruppen.uebung.length}, zählen nicht`, false, liste(gruppen.uebung.map(zeile))),
      gruppen.fertig.length > 0 && klappe('test-fertig', 'Erledigte Tests', `${gruppen.fertig.length}`, false, liste(gruppen.fertig.map(zeile)))),
  ].filter(Boolean));
}

function olatText(knoten, s) {
  if (!window.katex || !window.DOMPurify) { knoten.textContent = s; return knoten; }
  const fs = [], merke = (f, block) => `\uE000${fs.push(formel(f, block)) - 1}\uE001`;
  s = (s || '').replace(/\\begin\{(eqnarray\*?|align\*?|aligned|gather\*?|equation\*?|array)\}[\s\S]*?\\end\{\1\}|\\\[([\s\S]+?)\\\]|\$\$([\s\S]+?)\$\$/g,
    (m, umgebung, b1, b2) => merke((b1 ?? b2 ?? m).replace(/\\begin\{eqnarray\*?\}/g, '\\begin{array}{rcl}').replace(/\\end\{eqnarray\*?\}/g, '\\end{array}'), true));
  s = s.replace(/\\\(([\s\S]+?)\\\)/g, (_, f) => merke(f, false));
  const stark = w => !/:\/\/|www\./.test(w) && /\\[a-zA-Z]+|\^|_\{|[a-zA-Z0-9)]_[a-zA-Z0-9](?![a-zA-Z])|=/.test(w);
  const schwach = w => !/^[a-zA-Z]\.$/.test(w) && /^[-+*/=<>()'|0-9.,a-zA-Z]+$/.test(w) && (w.match(/[a-zA-Z]/g) || []).length <= (/[^a-zA-Z]/.test(w) ? 3 : 1);
  const esc = x => x.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
    .replace(/\[(-?[\d.,]*)\]/g, (_, w) => `<span class="eingabe">${w}</span>`);
  const html = s.split('\n').map(zeile => {
    const t = zeile.split(/(\s+)/), raus = [];  // Wörter auf geraden Plätzen, Abstände dazwischen
    for (let i = 0; i < t.length; i += 2) {
      let j = i;
      while (j < t.length && t[j] && (stark(t[j]) || schwach(t[j]))) j += 2;
      if (j > i && t.slice(i, j).some((w, k) => k % 2 === 0 && stark(w))) {
        const f = t.slice(i, j - 1).join(''), satz = f.match(/[.,;:!?]+$/)?.[0] || '';
        raus.push(`<span class="nw">${merke(f.slice(0, f.length - satz.length).replace(/(\d) ([a-zA-Z])/g, '$1\\,$2'), false)}${esc(satz)}</span>`, t[j - 1] || '');  // 9539 m^3; Satzzeichen bleibt an der Formel
        i = j - 2;
      } else raus.push(esc(t[i]), t[i + 1] || '');
    }
    return raus.join('');
  }).join('\n').replace(/\uE000(\d+)\uE001/g, (_, i) => fs[i]);
  knoten.innerHTML = DOMPurify.sanitize(html);
  return knoten;
}

// „Frage N“, dann „Nicht beantwortet“, „Max. 1 Punkt“ und die Nummer: das wird zum Kopf, der Rest ist die Aufgabe
function fragenListe(t) {
  const text = t.fragen || (t.ergebnis ? t.startseite : '');
  if (!text) return [];
  const teile = text.split(/^Frage (\d+)[ \t]*$/m);
  if (teile.length < 3) return [{ nr: null, text: text.trim() }];
  const liste = [];
  for (let i = 1; i < teile.length; i += 2) {
    const zeilen = teile[i + 1].split('\n');
    let max = null;
    while (zeilen.length && /^\s*(Nicht beantwortet|Beantwortet|Max\. [\d.,]+ Punkte?|\d+)?\s*$/.test(zeilen[0])) { const z = zeilen.shift(); max ??= z.match(/Max\. ([\d.,]+)/)?.[1] ?? null; }
    liste.push({ nr: +teile[i], max, text: zeilen.join('\n').replace(/^Unbeantwortet\t.*$|^\[x\][ \t]*$|^[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim() });
  }
  return liste;
}

function testZeigen(t) {
  const st = teststand(t), id = testId(t), fragen = fragenListe(t);
  const n = Math.min(Math.max(+merk('test-pos:' + id) || 0, 0), Math.max(fragen.length - 1, 0)), q = fragen[n];
  const geh = i => {
    merk('test-pos:' + id, String(i)); testZeigen(t);
    if ($('frage-karte').getBoundingClientRect().top < 0) $('frage-karte').scrollIntoView({ block: 'start' });
    $('frage-titel').focus({ preventScroll: true });
  };
  const ueber = q?.nr == null ? (t.ergebnis ? 'Test mit Lösung' : 'Aufgabenstellung') : `Frage ${q.nr}`;
  $('onlinetests').replaceChildren(...[
    el('a', { class: 'zurueck', href: '#/onlinetests' }, 'Termine und Noten'),
    el('header', { class: 'ausgabe-kopf' }, el('h1', {}, t.titel),
      el('p', { class: 'unterzeile' }, [t.fach, st.text, punkte(t), st.gruppe === 'bald' && t.bis && `bis ${zeitpunkt(t.bis)}`].filter(Boolean).map(x => el('span', {}, x)))),
    t.fragen && t.startseite && el('details', { class: 'quellen hinweise' }, el('summary', {}, 'Hinweise der Startseite: Rundung und Eingabe'),
      olatText(el('div', { class: 'aufgabentext' }), t.startseite)),
    t.eigen && eigenerTestBearbeiten(t),
    !t.fragen && (t.ergebnis || st.gruppe === 'uebung') && q?.nr == null ? testOhneFragen(t)
    : !q ? [el('p', { class: 'leer' }, st.gruppe === 'bald' ? `Der Test beginnt ${zeitpunkt(t.von)}.`
      : st.gruppe === 'offen' ? 'Die Fragen eines laufenden bewerteten Tests liest der Lernhelfer nicht aus.' : 'Zu diesem Test zeigt OLAT keine Fragen.'),
      ['bald', 'offen'].includes(st.gruppe) && aktuell(t.fach) && !gesperrt('briefing') && !betaWeg('briefing') && el('div', { class: 'knopfreihe' }, el('a', { class: 'knopf voll', href: `#/briefing/${encodeURIComponent(t.fach)}` }, 'Das Nötigste dafür'))]
    : el('section', { class: 'frage-karte', id: 'frage-karte', 'aria-labelledby': 'frage-titel' },
      fragen.length > 1 && el('nav', { class: 'fragen-nav', 'aria-label': 'Fragen' }, fragen.map((x, i) =>
        el('button', { type: 'button', 'aria-current': i === n ? 'step' : null, 'aria-label': `Frage ${x.nr}`, onclick: () => geh(i) }, String(x.nr)))),
      el('div', { class: 'frage-kopf' },
        el('h2', { id: 'frage-titel', tabindex: '-1' }, ueber, fragen.length > 1 && el('span', { class: 'meta' }, ` von ${fragen.length}`)),
        q.max && el('span', { class: 'pille' }, `Max. ${q.max} ${q.max === '1' ? 'Punkt' : 'Punkte'}`)),
      q.nr == null && t.ergebnis && el('p', { class: 'klein' }, 'So zeigt OLAT den Test nach Ablauf: deine Antworten in Kästchen, danach die Lösung.'),
      olatText(el('div', { class: 'aufgabentext' }), q.text),
      q.nr != null && st.gruppe === 'uebung' && darf('thema') && el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', type: 'button', onclick: () => themaNeu({ frage: `So eine Aufgabe, mit anderen Zahlen: ${q.text.split(/\n\s*a\. /)[0].slice(0, 900)}`, fach: t.fach }) }, 'So eine Aufgabe üben')),  // das Ergebnis selbst nennt die KI nie (REGEL am Server)
      fragen.length > 1 && el('div', { class: 'schritte-nav' },
        el('button', { class: 'knopf', type: 'button', disabled: n === 0, onclick: () => geh(n - 1) }, el('span', { class: 'pfeil links', 'aria-hidden': 'true' }), 'Zurück'),
        el('span', { class: 'meta' }, `${n + 1} von ${fragen.length}`),
        el('button', { class: 'knopf', type: 'button', disabled: n === fragen.length - 1, onclick: () => geh(n + 1) }, 'Weiter', el('span', { class: 'pfeil', 'aria-hidden': 'true' })))),
  ].flat().filter(Boolean));
}

// „5 von 5 Punkten“, wie es nach dem Test auf der Startseite steht
const erreicht = t => (t.startseite?.match(/^Punkte\s*\n\s*([\d.,]+ von [\d.,]+ Punkt\S*)/m)?.[1] || '').replaceAll('.', ',');
// OLAT zeigt nur das Ergebnis, oder die Fragen gibt es nur dort: offen sagen und den Stoff dazu anbieten statt der rohen Startseite
function testOhneFragen(t) {
  const thema = t.startseite?.match(/bezieht sich auf ([^\n]+?)(?: und wird (?:nicht )?bewertet)?\./)?.[1];
  const bisTag = (t.bis || HEUTE).slice(0, 10), aus = (R[t.fach]?.ausgaben || []).filter(a => a.datum <= bisTag).slice(0, 2);
  return el('section', { class: 'frage-karte' },
    el('h2', {}, erreicht(t) || (t.ergebnis ? 'Fragen auf OLAT nicht mehr verfügbar' : 'Diesen Test machst du in OLAT')),
    el('p', {}, `${t.ergebnis ? 'Die Fragen zeigt OLAT nach dem Test nicht mehr.' : 'Er zählt nicht, die Fragen stehen nur dort.'} ${thema ? `Laut Startseite geht es um ${thema}.` : ''}`),
    aus.length ? [el('p', {}, 'Zum Üben passt:'), el('ul', {}, aus.map(a => el('li', {},
      el('a', { href: `#/${encodeURIComponent(t.fach)}/${a.datum}` }, `Wochenausgabe vom ${datum(a.datum, { day: 'numeric', month: 'numeric' })}`), ': Zusammenfassung lesen, Übungsaufgaben ohne Lösung rechnen')))]
      : el('p', { class: 'meta' }, `Für ${t.fach} gibt es aus dieser Zeit noch keine Wochenausgabe.`),
    el('div', { class: 'knopfreihe' }, darf('thema') && el('button', { class: 'knopf voll', type: 'button',
      onclick: () => themaNeu({ frage: `Übungsfragen im Stil von ${t.titel}${thema ? ` zu ${thema}` : ''}`, fach: t.fach }) }, 'Übungsfragen dazu'),
      pruefBereit(t.fach) && el('a', { class: 'knopf', href: `#/pruefung/${encodeURIComponent(t.fach)}` }, 'Probeklausur')),
    el('details', { class: 'quellen hinweise' }, el('summary', {}, 'Was OLAT noch zeigt'), olatText(el('div', { class: 'aufgabentext' }), t.startseite || '')));
}

function eigenerTestBearbeiten(t) {  // falsch gelesen? Text korrigieren oder den Test löschen
  const fehler = el('p', { class: 'fehlertext', role: 'alert', hidden: true });
  const tun = async (e, aendern) => {  // aendern(Liste, Index) → neue Liste
    e.preventDefault();
    const knopf = e.submitter || e.currentTarget;
    knopf.disabled = true;
    try {
      const d = await EIGENE_D.laden(), vorher = d.tests, i = vorher.findIndex(x => x.erstellt === t.erstellt);
      if (i < 0) throw new Error('Den Test gibt es nicht mehr.');
      d.tests = aendern(vorher.slice(), i);
      try { await EIGENE_D.speichern(); } catch (err) { d.tests = vorher; throw err; }
      TESTS = null;
      const bleibt = d.tests.find(x => x.erstellt === t.erstellt), ziel = bleibt ? `#/onlinetests/${encodeURIComponent(testId(bleibt))}` : '#/onlinetests';
      if (location.hash === ziel) zeichne(); else location.hash = ziel;
    } catch (err) { fehler.textContent = err.message; fehler.hidden = false; knopf.disabled = false; }
  };
  return el('details', { class: 'quellen' }, el('summary', {}, `Per Foto hinzugefügt am ${new Date(t.erstellt).toLocaleDateString('de-AT')}: bearbeiten oder löschen`),
    el('form', { class: 'stil-form', novalidate: true, onsubmit: e => tun(e, (l, i) => {
      const f = e.target.elements;
      l[i] = { ...l[i], titel: f.titel.value.trim() || t.titel, startseite: f.startseite.value.trim(), fragen: f.fragen.value.trim() || null, bis: f.bis.value || null };
      return l;
    }) },
      el('label', { class: 'feld' }, 'Titel', el('input', { name: 'titel', value: t.titel, maxlength: 120 })),
      el('label', { class: 'feld' }, el('span', {}, 'Bearbeitbar bis ', el('span', { class: 'opt' }, 'optional')), el('input', { name: 'bis', type: 'datetime-local', value: t.bis || '' })),
      el('label', { class: 'feld' }, 'Startseite', el('textarea', { name: 'startseite', rows: 4 }, t.startseite || '')),
      el('label', { class: 'feld' }, 'Fragen (jede beginnt mit einer Zeile „Frage N“)', el('textarea', { name: 'fragen', rows: 10 }, t.fragen || '')),
      el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll' }, 'Speichern'),
        el('button', { class: 'knopf', type: 'button', onclick: e => confirm(`„${t.titel}“ löschen?`) && tun(e, (l, i) => l.filter((_, j) => j !== i)) }, 'Test löschen')),
      fehler));
}
