
/* Beta: „Suchen und erklären“. Ein Feld für Begriff, Frage und YouTube-Link. Gesucht wird nur auf dem Gerät, sofort beim Tippen.
   An die KI geht nichts von selbst: erst ein Tipp auf den Knopf, am Computer auch Enter, wenn dort eine Frage steht. */

/* ---------- Rechnen, ohne Seite (beta/suche.test.mjs) ---------- */
// Gleich lang wie der Text, damit Fundstellen passen: klein, ohne Akzente und Umlautpunkte, „ß“ wie „s“. So findet „Märkte“ auch „Markt“
const suchNorm = s => { const k = s.toLowerCase(); return (k.length === s.length ? k : s).replace(/[^\x00-\x7f]/g, c => c === 'ß' ? 's' : c.normalize('NFD')[0]); };
const SUCH_FUELL = new Set(('aber alle alles also als am an auch auf aus bei beim bitte brauche brauchen da dabei damit dann das dass dazu dein deine dem den denn der des die dies diese diesem diesen dieser '
  + 'bedeuten bedeutet dieses doch dran drankam drankommt du durch ein eine einem einen einer eines einfach er erklar erklare erklaren erklart es fur funktionieren funktioniert gegen geht genau gerade gibt hab habe haben hat heisst heist ich ihr im in ist kam kann kannst kommt konntest '
  + 'lauft macht man mehr mein meine mich mir mit nach nicht noch nochmal nun nur ob oder ohne sehr sein seine sich sie sind so soll sowie uber um und uns unter unterschied unterschiede versteh verstehe verstehen vom von '
  + 'vor wann war warum was weil welche welchem welchen welcher welches wenn wer werden weshalb wie wieso wir wird wo wofur woher wozu wurde zu zum zur zwischen the of and what how why').split(' '));
const suchStamm = w => w.length < 5 ? w : w.replace(/(?<=.{4})(?:en|er|es|em|um|us|[ensoa])$/, '');  // Märkte, Konten, Elastizitäten: bis dorthin, wo sich die Formen gleichen
const suchWorte = q => { const alle = suchNorm(q).match(/[\p{L}\p{N}]+/gu) || [], l = alle.filter(w => !SUCH_FUELL.has(w)); return [...new Set((l.length ? l : alle).map(suchStamm))]; };
const suchMuster = w => { const kern = w.replace(/s+/g, 'ss?'); return new RegExp(w.length < 4 ? `(?<![\\p{L}\\p{N}])${kern}` : kern, 'gu'); };  // bis drei Zeichen nur am Wortanfang: „AG“ steckt sonst in jeder Frage
const suchFrage = q => /\?\s*$|^\s*(was|wie|warum|wieso|weshalb|wozu|wofür|wann|wer|wo|woher|welche[mnrs]?|erklär\w*|kannst|unterschied|vergleich\w*)\s/i.test(q) || q.trim().split(/\s+/).length > 4;

// Markdown → lesbarer Text. Formeln bleiben als \(…\) stehen und werden im Auszug gesetzt, die Suche sieht dort Leerzeichen
const FORMEL_RE = /\\\(([\s\S]+?)\\\)/g;
function suchText(md) {
  const text = String(md || '').replace(/```[\s\S]*?```/g, ' ').split(/(\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\))/).map((t, i) => i % 2 ? `\\(${t.slice(2, -2).trim()}\\)`
    : t.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^\s*(?:#{1,6}|>|[-*+]|\d+\.)\s+/gm, '').replace(/[*_`]/g, '').replace(/-{3,}|[#|]/g, ' ')).join('').replace(/\s+/g, ' ').trim();
  return { text, norm: suchNorm(text.replace(FORMEL_RE, f => ' '.repeat(f.length))) };
}
const suchEintrag = (titel, md, mehr) => ({ titel, ...suchText(md), titelNorm: suchNorm(titel), ...mehr });

// „Grenzkosten VWL“: Der Name eines Fachs grenzt ein, gesucht wird der Rest
function suchFach(worte, faecher) {
  const im = f => { const da = suchWorte(f), l = worte.filter(w => da.includes(w)); return l.some(w => w.length > 1) ? l : []; }, am = Math.max(0, ...faecher.map(f => im(f).length)), nur = faecher.filter(f => im(f).length === am), rest = worte.filter(w => !nur.some(f => im(f).includes(w)));
  return am && rest.length ? { rest, nur } : null;
}
// Vertippt: je Wort das nächste aus den Begriffen, höchstens zwei Buchstaben daneben → { worte, statt: ['Elastizität'] }
function suchNah(worte, begriffe) {
  const da = new Map(begriffe.flatMap(b => (b.titel.match(/[\p{L}\p{N}]{5,}/gu) || []).map(w => [suchStamm(suchNorm(w)), w]))), statt = [];
  const abstand = (a, b) => {
    let vor = [...b, 0].map((_, i) => i);
    for (let i = 1; i <= a.length; i++) { const z = [i]; for (let j = 1; j <= b.length; j++) z.push(Math.min(vor[j] + 1, z[j - 1] + 1, vor[j - 1] + (a[i - 1] !== b[j - 1]))); vor = z; }
    return vor.at(-1);
  };
  const l = worte.map(w => {
    let nah = w.length < 5 || da.has(w) ? 0 : w.length < 8 ? 2 : 3, gut = w;
    if (nah) for (const k of da.keys()) if (Math.abs(k.length - w.length) < nah) { const n = abstand(w, k); if (n < nah) { nah = n; gut = k; } }
    if (gut !== w) statt.push(da.get(gut));
    return gut;
  });
  return statt.length ? { worte: l, statt } : null;
}

// Das Passendste zuerst: Titel vor Text, ganzes Wort vor Wortteil, seltenes Wort vor häufigem. Kommt nirgends alles vor: was so heißt oder das meiste davon enthält
function suchFinden(liste, worte) {
  const muster = worte.map(suchMuster), im = worte.map(w => new RegExp(`([\\p{L}\\p{N}]*)${w.replace(/s+/g, 'ss?')}([\\p{L}\\p{N}]*)`, 'gu')), n = worte.map(() => 0), roh = [];
  for (const x of liste) {
    let etwas = false, heisst = false;
    const p = muster.map((re, i) => {
      let gut = 0;
      for (const [, vorne, hinten] of x.titelNorm.matchAll(im[i])) gut = Math.max(gut, !vorne ? hinten.length < 3 ? 8 : 5 : worte[i].length < 4 ? 0 : 3);
      heisst ||= gut === 8;
      re.lastIndex = 0;
      let oft = 0, ganz = 0;
      for (let m; oft < 6 && (m = re.exec(x.norm)); oft++) if (!/[\p{L}\p{N}]/u.test(x.norm[m.index - 1] || '') && /^[\p{L}\p{N}]{0,2}(?![\p{L}\p{N}])/u.test(x.norm.slice(re.lastIndex, re.lastIndex + 4))) ganz++;
      if (oft) gut += (ganz ? 2 : .5) + Math.log(ganz || oft);
      if (gut) { n[i]++; etwas = true; }
      return gut;
    });
    if (etwas) roh.push([x, p, heisst]);
  }
  const wert = n.map(k => Math.log(1 + liste.length / (k || 1))), alles = wert.reduce((a, b) => a + b, 0);
  const l = roh.map(([x, p, heisst]) => ({ x, heisst, voll: p.every(Boolean), da: p.reduce((a, g, i) => a + (g ? wert[i] : 0), 0), p: p.reduce((a, g, i) => a + g * wert[i], 0) + (suchWorte(x.titel).length === worte.length ? 1 : 0) }));
  const voll = l.some(t => t.voll);
  return { voll, treffer: l.filter(t => voll ? t.voll : t.heisst || t.da > alles / 2).sort((a, b) => b.p - a.p || (a.x.d < b.x.d ? 1 : -1)).map(t => t.x) };
}
// Begriffe, die genau so heißen wie das, was im Feld steht, auch zwei auf einmal („Unterschied Aufwand und Ausgabe“) und in jedem Fach, das sie kennt
function suchGenau(begriffe, worte) {
  const namen = b => { const [, vorne, kurz] = b.titel.match(/^(.+?)\s*\(([^()]+)\)$/) || [, b.titel]; return [b.titel, vorne, kurz].filter(Boolean).map(suchWorte); };
  const gleich = begriffe.flatMap(b => { const w = namen(b).filter(l => l.length && l.every(x => worte.includes(x))).sort((a, c) => c.length - a.length)[0]; return w ? [{ b, w }] : []; });
  const l = gleich.filter(({ w }) => !gleich.some(g => g.w.length > w.length && w.every(x => g.w.includes(x))));  // „Variable Kosten“, nicht auch noch „Kosten“
  return worte.every(x => l.some(({ w }) => w.includes(x))) ? l.map(({ b }) => b) : [];
}
// Die Stelle um den ersten Fund, ab dem Satzanfang, wenn er nah ist → [['text' | 'mark' | 'formel', Inhalt], …]. Schneidet nie durch eine Formel
function suchStelle({ text, norm }, worte, laenge = 170) {
  const funde = worte.map(suchMuster).flatMap(re => [...norm.matchAll(re)].map(m => [m.index, m.index + m[0].length + norm.slice(m.index + m[0].length).match(/^[\p{L}\p{N}]*/u)[0].length])).sort((a, b) => a[0] - b[0]);
  const i = funde[0]?.[0] ?? 0, satz = Math.max(...['. ', '! ', '? ', ': '].map(z => norm.lastIndexOf(z, i - 1))), formeln = [...text.matchAll(FORMEL_RE)].map(m => [m.index, m.index + m[0].length, m[1]]);
  let von = i <= 90 ? 0 : satz >= 0 && i - satz <= 90 ? satz + 2 : text.indexOf(' ', i - 60) + 1;
  const bis = von + laenge >= text.length ? text.length : Math.max(i + 20, text.lastIndexOf(' ', von + laenge));
  const mitten = von > 0 && von !== satz + 2;
  for (const [a, b] of formeln) if (von > a && von < b) von = a;
  const teile = mitten ? [['text', '… ']] : [];
  let pos = von;
  const bisHier = ende => { if (ende > pos) teile.push(['text', text.slice(pos, ende)]); };
  for (const [a, b, tex] of [...funde.map(f => [...f]), ...formeln].sort((x, y) => x[0] - y[0])) {
    if (a < pos || a >= bis) continue;
    bisHier(a); teile.push(tex ? ['formel', tex] : ['mark', text.slice(a, b)]); pos = b;
  }
  bisHier(Math.max(pos, bis));
  if (Math.max(pos, bis) < text.length) teile.push(['text', ' …']);
  return teile;
}

/* ---------- Seite ---------- */
const KEIN_VIDEO = /^https?:\/\/\S+$|(youtube\.com|youtu\.be)\//i;
const kuerzen = (s = '', n) => s.length > n + 2 ? s.slice(0, n).replace(/\s+\S*$/, '') + ' …' : s;
const SUCHE = { feld: null, q: '', uhr: 0, laden: null, fehler: null, alle: false, stoff: null, lauf: 0 };
const suchAuszug = (x, worte, laenge) => suchStelle(x, worte, laenge).map(([art, t]) => art === 'mark' ? el('mark', {}, t) : art === 'formel' && window.katex ? formelSpan(t) : t);
const suchFehlt = () => Object.values(R).some(r => r.ausgaben.some(a => !r.cache[a.datum]));

// Alles, was gerade geladen ist: je Begriff eines Fachs die neueste Fassung mit allen Ausgaben, in denen er steht, dazu jeder Teil jeder Zusammenfassung
const AUSGABE_TEILE = new WeakMap(), KARTE_TEXT = new WeakMap();
function sucheStoff() {
  const da = Object.entries(R).flatMap(([f, r]) => r.ausgaben.filter(a => r.cache[a.datum]).map(a => [f, a.datum, r.cache[a.datum]]));
  if (SUCHE.stoff && SUCHE.stoff.da.length === da.length && da.every(([, , a], i) => a === SUCHE.stoff.da[i][2])) return SUCHE.stoff;
  const begriffe = new Map(), teile = [];
  for (const [f, d, a] of da) {
    if (!AUSGABE_TEILE.has(a)) AUSGABE_TEILE.set(a, {
      begriffe: a.begriffe.map(b => suchEintrag(b.begriff, b.definition, { f, d, def: b.definition })),
      teile: abschnitt(a, 'zusammenfassung').split(/^(?=### )/m).filter(t => t.startsWith('### ')).map((t, i) => {
        const [kopf, ...rest] = t.split(/^#### Check:/m)[0].split('\n');  // die Check-Frage verrät der Auszug nicht
        return suchEintrag(suchText(kopf).text, rest.filter(z => !/^\W*Quelle:/.test(z)).join('\n'), { f, d, i });
      }) });
    const x = AUSGABE_TEILE.get(a);
    teile.push(...x.teile);
    for (const b of x.begriffe) { const k = `${f}|${b.titelNorm}`, alt = begriffe.get(k); if (alt) alt.tage.push(d); else begriffe.set(k, { ...b, tage: [d] }); }  // R[f].ausgaben: neueste zuerst
  }
  return SUCHE.stoff = { da, begriffe: [...begriffe.values()], teile };
}
const zuBegriff = (b, d, text) => el('a', { href: `#/${encodeURIComponent(b.f)}/${d}`, onclick: () => netzZiel(b.f, d, b.titel) }, text);

// Was man mit dem Text im Feld tun kann: ein Knopf und ein Satz dazu, was dann passiert
function sucheTun(q, genau) {
  const yt = ytLink(q), art = yt ? 'video' : 'thema', gast = SERVER && !ICH;
  if (!yt && KEIN_VIDEO.test(q)) return [el('p', { class: 'meta' }, 'Das ist kein Link zu einem einzelnen YouTube-Video.')];
  if (betaWeg(art)) return yt ? [el('p', { class: 'meta' }, 'Videos erklären ist gerade ausgeschaltet.')] : [];
  if (gesperrt(art)) return yt ? [sperrkarte(art, true)] : [];  // bei Begriffen und Fragen steht sie unter den Treffern: Gesucht ist auch ohne KI
  const j = !yt && THEMA.job, v = yt && vidVon(yt);
  if (j) return [el('p', { class: 'meta' }, 'Gerade entsteht schon eine Erklärung: ', el('a', { href: `#/thema/${j.t.id}` }, j.t.titel || j.runde.frage), '. Danach geht die nächste.')];
  if (yt && VID.job && VID.job.v !== v) return [el('p', { class: 'meta' }, 'Gerade entsteht schon eine Erklärung: ', el('a', { href: `#/video/${VID.job.v.id}` }, VID.job.v.titel), '. Danach geht das nächste Video.')];
  const faecher = [...new Set(genau.map(b => b.f))];
  const los = () => gast ? (location.hash = '#/registrieren') : yt ? vidStart(yt) : themaNeu({ frage: q, fach: faecher.length === 1 ? faecher[0] : null });
  return [el('button', { class: 'knopf voll su-los', type: 'button', onclick: los }, yt ? v?.zusammenfassung || v && VID.job ? 'Erklärung ansehen' : v?.zeilen.length ? 'Fertig erklären' : 'Video erklären' : suchFrage(q) ? 'Erklär’s mir' : `Erklär mir „${kuerzen(q, 40)}“`),
    el('span', { class: 'meta' }, gast ? 'Dafür brauchst du ein Konto. Es kostet nichts.' : v ? v.titel : yt ? 'Dauert 1 bis 4 Minuten, je nach Länge. Nur öffentliche Videos.' : 'Mit Bild, Beispiel und Frage. Dauert bis zu einer Minute.')];
}

const suchZurueck = () => el('a', { class: 't-zurueck meta', href: '#/suche' }, tIkon('zurueck'), ANSICHTEN.suche);
const suchKopf = titel => [suchZurueck(), el('header', { class: 'ausgabe-kopf' }, el('h1', {}, titel))];
const suchReihe = (href, titel, auszug, meta, mehr = {}) => el('li', { 'data-fach': mehr.fach || null }, el('a', { href, onclick: mehr.tun }, titel), auszug && el('p', { class: 'fo-auszug' }, auszug), meta && el('span', { class: 'meta' }, meta));
const suchTeil = (titel, ...inhalt) => el('section', { class: 'teil' }, el('div', { class: 'rubrik' }, el('h2', {}, titel)), ...inhalt);
function suchTreffer(worte, nur) {  // nur: diese Fächer
  const hier = l => nur ? l.filter(x => nur.includes(x.f)) : l, { begriffe, teile } = sucheStoff(), genau = suchGenau(hier(begriffe), worte), woche = x => `${x.f} · ${datum(x.d, { day: 'numeric', month: 'long' })}`, vorn = t => worte.every(w => (suchNorm(t).match(/[\p{L}\p{N}]+/gu) || []).some(x => x.startsWith(w)));
  const seiten = worte.join('').length < 2 ? [] : [...document.querySelectorAll('#seitenleiste a[href^="#/"]')].filter(a => !a.closest('[hidden]')).flatMap(a => a.dataset.gruppe
    ? reiter(a.dataset.gruppe).map(v => ({ href: '#/' + v, titel: ANSICHTEN[v], wort: GRUPPEN[a.dataset.gruppe][1][v], meta: `Seite · ${GRUPPEN[a.dataset.gruppe][0]}` }))
    : [{ href: a.getAttribute('href'), titel: ANSICHTEN[a.dataset.ansicht] || a.textContent.trim(), meta: 'Seite' }]).filter(x => x.href !== '#/suche' && vorn(`${x.titel} ${x.wort || ''}`)).slice(0, 3);
  const erklaert = suchFinden(sucheVerlauf().map(x => suchEintrag(x.titel, x.kern, x)), worte), { voll, treffer } = suchFinden(hier([...begriffe.filter(b => !genau.includes(b)), ...teile]), worte);
  const fragen = suchFinden(Object.values(KARTEN?.karten || {}).filter(k => k.art === 'frage').map(k => KARTE_TEXT.get(k) || KARTE_TEXT.set(k, suchEintrag(suchText(k.b).text, k.d, { k })).get(k)), worte);
  const zeigen = SUCHE.alle ? treffer : treffer.slice(0, 5);
  return { genau, voll: voll || genau.length > 0, l: [
    seiten.length > 0 && suchTeil('Seiten', el('ol', { class: 'fo-liste such-liste' }, seiten.map(x => suchReihe(x.href, x.titel, null, x.meta)))),
    genau.slice(0, 2).map(b => el('section', { class: 'su-begriff', 'data-fach': b.f }, el('div', { class: 'su-kopf' }, el('h2', {}, el('span', {}, b.titel)), el('span', { class: 'meta su-fach' }, b.f)), markdown(el('p', {}), b.def, true),
      el('p', { class: 'meta' }, 'Steht in: ', b.tage.slice(0, 3).map((d, i, l) => [el('span', { class: 'su-tag' }, zuBegriff(b, d, datum(d, { day: 'numeric', month: 'long' })), i < l.length - 1 && ','), ' ']),
        !betaWeg('netz') && darf('netz') && el('a', { class: 'su-netz', href: `#/netz/${[b.f, b.d, `${b.f}|${b.titel.trim().toLowerCase()}`].map(encodeURIComponent).join('/')}` }, 'Im Begriffsnetz ansehen')))),
    erklaert.voll && suchTeil('Schon erklärt', el('ol', { class: 'fo-liste such-liste' }, erklaert.treffer.slice(0, 3).map(x => suchReihe(x.href, x.titel, x.text && suchAuszug(x, worte), x.meta)))),
    zeigen.length > 0 && suchTeil(voll ? 'In deinen Vorlesungen' : 'Ähnliches in deinen Vorlesungen', el('ol', { class: 'fo-liste such-liste' }, zeigen.map(x => x.def
      ? suchReihe(`#/${encodeURIComponent(x.f)}/${x.d}`, x.titel, suchAuszug(x, worte), `Begriff · ${woche(x)}`, { fach: x.f, tun: () => netzZiel(x.f, x.d, x.titel) })
      : suchReihe(`#/${encodeURIComponent(x.f)}/${x.d}`, x.titel, suchAuszug(x, worte), woche(x), { fach: x.f, tun: () => { LERN_ZIEL = { key: `${x.f}/${x.d}`, i: x.i }; } }))),
      treffer.length > zeigen.length && el('button', { class: 'knopf su-mehr', type: 'button', onclick: () => { SUCHE.alle = true; sucheNeu(); } }, `Alle ${treffer.length} anzeigen`)),
    fragen.voll && suchTeil('Fragen dazu', fragen.treffer.slice(0, 3).map(({ k, titel }) => el('details', { class: 'liste' }, el('summary', {}, titel), markdown(el('div', { class: 'text' }), k.d))))].flat().filter(Boolean) };
}
// In den Ausgaben steht nichts davon: dann in den Folien selbst. Die sind groß, darum erst, wenn man aufhört zu tippen
async function sucheFolien(q, ort) {
  const lauf = ++SUCHE.lauf;
  await new Promise(ok => setTimeout(ok, 700));
  if (lauf !== SUCHE.lauf || !ort.isConnected || !Object.keys(R).length) return;
  const l = await themaQuellen(q).catch(() => []), worte = suchWorte(q);
  if (lauf !== SUCHE.lauf || !l.length) return;
  const titel = l.map(x => el('b', {}, x.datei.replace(/\.[a-z0-9]{2,4}$/i, ''), x.seite && `, Seite ${x.seite}`));
  ort.replaceChildren(suchTeil('In deinen Folien', el('ol', { class: 'fo-liste such-liste' }, l.map((x, i) => el('li', { 'data-fach': x.f }, titel[i],
    el('p', { class: 'fo-auszug' }, suchAuszug(suchText(x.text), worte, 420)), el('span', { class: 'meta' }, x.f))))));
  BetaLernen.folieKnoepfe(titel.map((e, i) => [e, l[i]]));
}

// Was schon erklärt ist, Themen und Videos, neueste zuerst
const sucheVerlauf = () => [...[...THEMA.ungesichert.values()].filter(t => !THEMEN_D.daten?.themen.some(x => x.id === t.id)).map(t => ({ href: `#/thema/${t.id}`, titel: themaName(t), kern: 'Noch nicht gespeichert.', tag: t.datum, fach: t.fach, meta: [t.fach, kurz(t.datum)].filter(Boolean).join(' · ') })),
  ...(THEMEN_D.daten?.themen || []).map(t => ({ href: `#/thema/${t.id}`, titel: t.titel, kern: t.kern, tag: t.datum, fach: t.fach, sitzt: t.sitzt, meta: [t.fach, kurz(t.datum)].filter(Boolean).join(' · ') })),
  ...Object.values(VID.alle).filter(v => v.zeilen.length).map(v => ({ href: `#/video/${v.id}`, titel: v.titel, kern: v.zusammenfassung ? suchText(v.zusammenfassung.split(/^## .*$/m)[1]).text : 'Noch nicht fertig erklärt.', tag: v.datum, fach: v.fach, meta: ['Video', v.fach, kurz(v.datum)].filter(Boolean).join(' · ') }))]
  .sort((a, b) => a.tag < b.tag ? 1 : a.tag > b.tag ? -1 : 0);
function sucheLeer() {
  const v = !gesperrt('thema') && !betaWeg('thema') && ICH !== null && themaVorlauf(), j = THEMA.job, l = sucheVerlauf(), zeigen = SUCHE.alle ? l : l.slice(0, 8), tipp = t => el('button', { class: 'vorschlag', type: 'button', onclick: () => { SUCHE.feld.value = t; SUCHE.feld.dispatchEvent(new Event('input')); SUCHE.feld.focus(); } }, t);
  const { begriffe } = sucheStoff(), oft = Object.keys(R).map(f => begriffe.filter(b => b.f === f && b.titel.length < 26).sort((a, b) => b.tage.length - a.tage.length)[0]).filter(Boolean).sort((a, b) => b.tage.length - a.tage.length).slice(0, 3), laedt = !SUCHE.laden?.fertig && !!ICH;
  return [
    j && el('p', { class: 'su-laeuft' }, 'Entsteht gerade: ', el('a', { href: `#/thema/${j.t.id}` }, j.t.titel || j.runde.frage)),
    VID.job && el('p', { class: 'su-laeuft' }, 'Entsteht gerade: ', el('a', { href: `#/video/${VID.job.v.id}` }, VID.job.v.titel)),
    el('p', { class: 'meta su-oft' }, oft.length ? 'Kommt in deinen Vorlesungen oft vor:' : 'Zum Beispiel:'),
    el('div', { class: 'vorschlaege su-tipps' }, v && vorlaufKnopf(v), oft.length ? oft.map(b => tipp(b.titel)) : T_BEISPIELE.slice(0, 3).map(tipp)),
    l.length > 0 ? suchTeil('Schon erklärt', el('ul', { class: 't-liste' }, zeigen.map(x => el('li', {}, el('a', { href: x.href }, el('span', { class: 'punkt', 'data-fach': x.fach || null, 'aria-hidden': 'true' }),
        el('span', { class: 't-l-text' }, el('span', { class: 't-l-titel' }, x.titel), x.kern && el('span', { class: 't-l-kern' }, tMd(x.kern, true))),
        el('span', { class: 't-l-meta' }, x.sitzt && el('span', { class: 'pille gelb' }, 'verstanden'), el('span', { class: 'meta' }, x.meta)))))),
      l.length > zeigen.length && el('button', { class: 'knopf su-mehr', type: 'button', onclick: () => { SUCHE.alle = true; sucheNeu(); } }, `Alle ${l.length} anzeigen`))
      : laedt ? el('p', { class: 'meta' }, 'Lädt …') : !betaWeg('thema') && (gesperrt('thema') ? sperrBuehne('thema') : suchTeil('So sieht eine Erklärung aus', el('p', { class: 'meta' }, T_BEISPIELE[0]), VORSCHAU.thema())),
    matchMedia('(hover: hover)').matches && !!ICH && el('p', { class: 'meta such-tasten' }, 'Von überall: ', el('kbd', {}, BEFEHL + ' K'), ' oder ', el('kbd', {}, '/'), '.')].flat().filter(Boolean);
}
function sucheNeu() {
  if (document.body.dataset.ansicht !== 'suche' || !SUCHE.feld) return;
  const { feld, tun, liste, stand, weg } = SUCHE, vorn = liste.contains(document.activeElement) && document.activeElement, q = feld.value.trim().replace(/\s+/g, ' '), link = !!ytLink(q) || KEIN_VIDEO.test(q), knapp = !/[\p{L}\p{N}]{2}/u.test(q), worte = link || knapp ? [] : suchWorte(q), fach = worte.length && !suchGenau(sucheStoff().begriffe, worte).length && suchFach(worte, Object.keys(R));  // „Deskriptive Statistik“ ist ein Begriff, auch wenn ein Fach Statistik heißt
  let t = worte.length ? fach && suchTreffer(fach.rest, fach.nur) : { genau: [], l: [] }, statt = null;
  if (!t?.voll && worte.length) {
    t = suchTreffer(worte);
    const nah = !t.voll && suchNah(worte, sucheStoff().begriffe), n = nah && suchTreffer(nah.worte);
    if (n && (n.voll || !t.l.length)) { t = n; statt = nah.statt; }
  }
  feld.style.height = 'auto'; feld.style.height = `${feld.scrollHeight + feld.offsetHeight - feld.clientHeight}px`;
  feld.setAttribute('enterkeyhint', link || suchFrage(q) ? 'go' : 'search');
  weg.hidden = !feld.value;
  tun.replaceChildren(...q && !knapp ? sucheTun(q, t.genau) : []);
  SUCHE.lauf++;
  const zeigen = (...l) => {
    liste.replaceChildren(...l.filter(Boolean), ...SUCHE.fehler ? ladeFehler(SUCHE.fehler, () => sucheZeigen(q)) : []);  // was ankam, steht trotzdem da
    if (vorn) ([...liste.querySelectorAll('a')].find(a => a.href === vorn.href && a.textContent === vorn.textContent) || matchMedia('(hover: hover)').matches && feld || null)?.focus({ preventScroll: true });  // wird das Laden erst fertig, wenn man schon auf einem Treffer steht
  };
  if (!worte.length) { stand.textContent = ''; return q ? liste.replaceChildren() : zeigen(...sucheLeer()); }
  const { l } = t, da = l.length > 0;
  stand.textContent = da ? `${statt ? `Das passt zu „${statt.join(' ')}“. ` : ''}${l.map(x => x.querySelectorAll('li, summary').length || 1).reduce((a, b) => a + b, 0)} Treffer` : '';
  const zu = gesperrt('thema') && !betaWeg('thema') && sperrkarte('thema', true);
  if (da) return zeigen(statt && el('p', { class: 'meta su-statt' }, `Zu „${kuerzen(q, 40)}“ steht nichts da. Das passt zu „${statt.join(' ')}“:`), ...l, zu);
  const folien = el('div', {});
  zeigen(el('p', { class: 'leer', role: 'status' }, Object.keys(R).length ? `In deinen Ausgaben steht nichts zu „${kuerzen(q, 40)}“.${suchFehlt() && !SUCHE.laden?.fertig ? ' Ältere laden noch …' : ''}` : 'Sobald du Vorlesungen hast, findest du hier auch jedes Wort daraus.'), folien, zu);
  sucheFolien(q, folien);
}
function sucheMerken() {  // die Adresse merkt sich, was im Feld steht. Erst in einer Tipp-Pause: Safari erlaubt nur 100 Änderungen in 30 Sekunden
  clearTimeout(SUCHE.uhr);
  if (document.body.dataset.ansicht !== 'suche') return;
  const q = SUCHE.q = SUCHE.feld.value.trim();
  history.replaceState(null, '', '#/suche' + (q ? '/' + encodeURIComponent(q) : '')); ort = location.hash;
  if (!ICH) GAST_HIN = location.hash;  // nach dem Anmelden steht die Frage wieder da
}
function sucheZeigen(q = '') {
  const s = $('suche');
  if (!SUCHE.feld) {
    const maus = matchMedia('(hover: hover)').matches;
    SUCHE.feld = el('textarea', { id: 'su-feld', rows: 1, maxlength: 600, placeholder: 'Begriff, Frage oder YouTube-Link', autocomplete: 'off', spellcheck: false,
      oninput: () => { SUCHE.alle = false; clearTimeout(SUCHE.uhr); SUCHE.uhr = setTimeout(sucheMerken, 500); sucheNeu(); }, onchange: sucheMerken,
      onkeydown: e => {
        if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
        e.preventDefault(); sucheMerken();
        const text = SUCHE.feld.value, los = SUCHE.tun.querySelector('.su-los'), erster = SUCHE.liste.querySelector('a:not(.sperrkarte a), .such-liste button');
        if (los && (ytLink(text) || suchFrage(text))) los.click();
        else if (!text.trim()) return;
        else if (maus) (erster || los)?.focus();  // der nächste Enter öffnet oder fragt, dieser noch nicht
        else if (!erster) los?.focus(); else SUCHE.feld.blur();  // am Handy geht die Tastatur zu und die Treffer sind zu sehen
      } });
    SUCHE.weg = el('button', { class: 'su-weg', type: 'button', 'aria-label': 'Feld leeren', hidden: true, onclick: () => { SUCHE.feld.value = ''; SUCHE.feld.dispatchEvent(new Event('input')); SUCHE.feld.focus(); } }, '×');
    Object.assign(SUCHE, { tun: el('div', { class: 'su-tun' }), liste: el('div', { class: 'su-liste' }), stand: el('p', { class: 'sr', role: 'status' }) });
  }
  const neu = ansicht !== 'suche' || !s.contains(SUCHE.feld);
  if (!s.contains(SUCHE.feld)) s.replaceChildren(el('header', { class: 'ausgabe-kopf' }, el('h1', {}, ANSICHTEN.suche)),
    el('div', { class: 't-feld gross su-feld' }, el('label', { for: 'su-feld', class: 'sr' }, 'Was willst du wissen?'), SUCHE.feld, SUCHE.weg), SUCHE.tun, SUCHE.stand, SUCHE.liste);
  if (SUCHE.q !== q) { clearTimeout(SUCHE.uhr); SUCHE.feld.value = SUCHE.q = q; SUCHE.alle = false; }  // ohne neue Adresse gilt, was im Feld steht: Beim Tippen zeichnet sich die Seite manchmal neu
  if (!ICH && SERVER) GAST_HIN = location.hash;
  const menge = () => Object.values(R).reduce((n, r) => n + r.ausgaben.length, 0), davor = menge();
  if (fertig() && (!SUCHE.laden || SUCHE.laden.fertig && (SUCHE.fehler || suchFehlt()))) {  // sonst kennt die App nur die neueste Ausgabe je Fach
    const alles = SUCHE.laden = Promise.allSettled([...Object.keys(R).flatMap(f => R[f].ausgaben.map(a => ausgabe(f, a.datum))), THEMEN_D.laden(), darf('karten') && kartenLaden(false), darf('video') && !VID.geladen && vidLaden()]);
    SUCHE.fehler = null;
    alles.then(l => { alles.fertig = true; SUCHE.fehler = l.find(x => x.reason)?.reason || null; document.body.dataset.ansicht === 'suche' && menge() > davor ? sucheZeigen(SUCHE.q) : sucheNeu(); });  // inzwischen kamen Fächer dazu: die auch noch
  }
  sucheNeu();
  if (neu && ICH && matchMedia('(hover: hover)').matches) setTimeout(() => SUCHE.feld.focus());  // nach zeichne(), das sonst den Fokus auf den Inhalt legt. Am Handy verdeckte die Tastatur gleich alles
}
