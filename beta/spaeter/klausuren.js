/* Alte Klausuren: „Würdest du heute bestehen?“ #/klausuren zeigt alle Fächer, #/klausuren/<Fach> den Stand, was reicht und was drankam, /ueben drei Aufgaben Schritt für Schritt,
   /k/<Datei> eine ganze Klausur, /uhr/<Datei> dieselbe mit Uhr. Zerlegt und gelöst hat sie der Server (server/klausur.mjs), gerechnet wird in beta/klausur.mjs. */
(() => {
  const enc = encodeURIComponent, zu = klausurAdresse, JOB = {}, FEHLER = {}, GEFRAGT = new Set();  // je Fach: was gerade gelesen wird, was dabei schiefging
  const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches, jetzt = () => new Date().toISOString();
  const btn = (text, fn, voll) => el('button', { class: 'knopf' + (voll ? ' voll' : ''), type: 'button', onclick: fn }, text), leise = (text, fn) => el('button', { class: 'bl-textknopf', type: 'button', onclick: fn }, text);
  const md = (s, k = 'div', klasse = 'text') => markdown(el(k, { class: klasse }), s, k !== 'div', true);
  const wort = n => ['null', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn'][n] || String(n), gross = s => s[0].toUpperCase() + s.slice(1);
  const pkt = n => `${dez(n, 1)} ${n === 1 ? 'Punkt' : 'Punkte'}`, und = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} und ${l.at(-1)}`;
  const hin = k => { mitFokus(k); k.scrollIntoView({ block: 'nearest', behavior: ruhig() ? 'instant' : 'smooth' }); };
  const wo = a => `${a.k.name}, Aufgabe ${a.nr}`, dran = x => new Set(KM.klausurDran(x.K, HEUTE).filter(a => !a.sicher).map(a => a.x));  // welche Klausuren der Server noch löst

  /* ---------- Das Blatt: je Aufgabe Zeilen nach ihren Punkten. Was zählt, ist angestrichen wie mit dem Marker ---------- */
  // strich: 2 zählt und ist angestrichen, 1 war einmal richtig und ist unterstrichen. vorher: wie es vor dieser Antwort war. Neues streicht sich an, der Stempel fällt nur, wenn er dazukam
  function bild(k, strich = [], vorher = strich) {
    const n = k.aufgaben.length, spalten = Math.ceil(n / 20), je1 = Math.ceil(n / spalten), breit = (94 - 7 * (spalten - 1)) / spalten; let aus = '', neu = 0;
    for (let s = 0; s < spalten; s++) {
      const l = k.aufgaben.slice(s * je1, (s + 1) * je1), summe = l.reduce((x, a) => x + a.punkte, 0) || 1, zeilen = l.map(a => Math.max(1, Math.round(17 * a.punkte / summe)));
      const luecke = l.length > 12 ? 1.6 : 3.6, h = Math.min(8, (134 - luecke * (l.length - 1)) / zeilen.reduce((x, y) => x + y, 0)); let y = 15 + h / 2;
      l.forEach((a, i) => {
        const nr = s * je1 + i, an = strich[nr], frisch = an > (vorher[nr] || 0);
        for (let z = 0; z < zeilen[i]; z++, y += h) {
          const letzte = z === zeilen[i] - 1 && zeilen[i] > 1, x = 13 + s * (breit + 7), b = breit * (letzte ? 0.45 + (nr * 37 % 40) / 100 : 0.94 + (nr + z) * 13 % 7 / 100), w = ((nr * 7 + z * 5) % 5 - 2) / 5;
          const d = `M${x.toFixed(1)} ${(y + w).toFixed(1)}q${(b / 4).toFixed(1)} ${(-0.9 - w).toFixed(1)} ${(b / 2).toFixed(1)} ${(-w / 2).toFixed(1)}t${(b / 2).toFixed(1)} ${(w / 2).toFixed(1)}`;
          if (an) aus += `<path class="kl-m${frisch ? ' neu' : ''}" d="${d}" pathLength="1" stroke-width="${(h * (an > 1 ? 0.95 : 0.4)).toFixed(1)}"${an > 1 ? '' : ` transform="translate(0 ${(h * 0.34).toFixed(1)})"`}${frisch ? ` style="--n:${neu++}"` : ''}/>`;
          aus += `<path class="kl-z" d="${d}"/>`;
        }
        y += luecke;
      });
    }
    const b = el('span', { class: 'kl-bild', 'aria-hidden': 'true' });
    b.innerHTML = `<svg viewBox="0 0 120 164">${aus}</svg>`;  // nur Zahlen, nichts von außen
    return b;
  }
  const standText = s => s.bestanden ? `${dez(s.punkte, 1)} von ${dez(s.von, 1)}` : `${dez(s.punkte, 1)} von ${dez(s.von, 1)}, noch ${dez(Math.ceil(s.fehlt * 10) / 10, 1)}`;
  function blatt(k, s, { vorher = s, href, fertig = true } = {}) {
    return el(href ? 'a' : 'span', { class: 'kl-blatt' + (s.bestanden ? ' kl-da' : '') + (s.bestanden && !vorher.bestanden ? ' frisch' : ''), href, 'aria-label': `${k.name}: ${dez(s.punkte, 1)} von ${pkt(k.punkte)}, ${s.bestanden ? 'bestanden' : `es fehlen ${dez(s.fehlt, 1)}`}` },
      el('span', { class: 'kl-seite' }, bild(k, s.strich, vorher.strich), s.bestanden && el('span', { class: 'kl-stempel', 'aria-hidden': 'true' }, 'Bestanden')),
      el('b', {}, k.name), el('span', { class: 'meta' }, fertig ? standText({ ...s, von: k.punkte }) : 'wird gelöst'));
  }

  /* ---------- Hineinlegen und lesen lassen ---------- */
  function waehlen(text, f, voll, klasse) {
    const feld = el('input', { type: 'file', multiple: true, hidden: true, accept: UL_LESBAR, onchange: () => { if (feld.files.length) hinein(f, [...feld.files]); feld.value = ''; } });
    return el('span', { class: 'bl-waehlen' }, el('button', { class: klasse || 'knopf' + (voll ? ' voll' : ''), type: 'button', disabled: !!JOB[f]?.lokal, onclick: () => feld.click() }, text), feld);
  }
  async function hinein(f, dateien) {
    const job = JOB[f] = { lokal: true, hinweis: 'Liest deine Klausur …', start: Date.now(), teile: [] };
    FEHLER[f] = []; neuZeichnen(f);
    try {
      const gelesen = await unterlagenLesen(f, 'altklausur', dateien, t => { job.hinweis = t; presseZeigen('klausuren', job); });
      FEHLER[f] = gelesen.filter(x => !x.text || x.luecke).map(x => `„${x.name}“: ${x.text ? x.luecke : x.fehler || 'Darin steht kein Text.'}`);
      delete JOB[f];
      if (gelesen.some(x => x.text)) await starten(f);
    } catch (e) { delete JOB[f]; FEHLER[f] = [wpWarum(e)]; }
    neuZeichnen(f);
  }
  async function starten(f, auto, alle) {  // der Server macht nur, was fehlt; auto: beim Öffnen der Seite, dann nicht gleich noch einmal, was schiefging; alle: diese Klausur auch lösen, obwohl sie älter ist
    const s = await api('klausuren', { fach: f, auto, alle });
    if (s.offen) FEHLER[f] = ['Beim letzten Mal ist nicht alles fertig geworden.'];
    if (!s.fertig) verfolgen(f, s);
  }
  const satz = teile => {
    const offen = teile.filter(t => !['fertig', 'Fehler', 'abgebrochen'].includes(t.was)), l = teile.filter(t => t.name.startsWith('Lösungen '));
    return !offen.length ? 'Gleich fertig …' : offen[0].name === 'Themen' ? 'Sucht, was sich wiederholt …' : l.includes(offen[0]) ? `Löst die Aufgaben, ${l.length - offen.length} von ${l.length} Teilen fertig …` : `Liest ${offen[0].name} …`;
  };
  // Fällt die KI aus, trifft es viele Teile auf einmal: ein Satz je Grund
  const gruende = l => [...new Set(l.map(t => t.fehler))].map(w => `${und([...new Set(l.filter(t => t.fehler === w).map(t => t.name))].map((n, i) => i ? n.replace(/^Lösungen /, '') : n))}: ${w}`);
  function verfolgen(f, a) {
    const job = JOB[f] = { auftrag: 'alles', start: a.start, teile: a.teile, hinweis: satz(a.teile) }, da = t => t.filter(x => x.was === 'fertig').length;
    clearInterval(job.uhr);
    job.uhr = setInterval(async () => {
      const l = await api('klausuren').catch(e => e.status === 401 ? { auftraege: [] } : null), s = l?.auftraege.find(x => x.fach === f && x.art !== 'wie');
      if (JOB[f] !== job) return clearInterval(job.uhr);
      if (!l) return;  // keine Antwort heißt nicht fertig: beim nächsten Mal noch einmal fragen, außer man ist abgemeldet
      if (s && !s.ende) {
        const mehr = da(s.teile) > da(job.teile);
        job.teile = s.teile; job.hinweis = satz(s.teile); presseZeigen('klausuren', job);
        if (mehr) { await klausurWissen(f, true).catch(() => {}); neuZeichnen(f); }  // was fertig ist, steht gleich da
        return;
      }
      clearInterval(job.uhr); delete JOB[f];
      FEHLER[f] = gruende((s?.teile || []).filter(t => t.fehler));
      if (!s) await starten(f, true).catch(e => { FEHLER[f] = [wpWarum(e)]; });  // der Server wurde neu gestartet und macht dort weiter, wo er war
      await klausurWissen(f, true).catch(() => {});
      if (document.hidden && !FEHLER[f].length && !JOB[f]) melden('Deine alten Klausuren sind gelöst.', 'Sieh nach, ob du heute bestehen würdest.', 'klausuren');
      neuZeichnen(f);
    }, 2000);
  }
  // Nur neu zeichnen, was gerade dasteht, nie mitten in einer Aufgabe
  const neuZeichnen = f => { const [, , fach, was] = location.hash.split('/').map(decodeURIComponent); if (document.body.dataset.ansicht === 'klausuren' && (!fach || fach === f && !was)) klausurenZeigen(fach); };
  const laeuft = f => JOB[f] && presse('klausuren', JOB[f]);
  const schief = f => (FEHLER[f] || []).length > 0 && el('div', { class: 'kl-schief', role: 'alert' }, FEHLER[f].map(t => el('p', { class: 'fehlertext' }, t)), !JOB[f] && leise('Noch einmal versuchen', async () => { FEHLER[f] = []; try { await starten(f); } catch (e) { FEHLER[f] = [wpWarum(e)]; } neuZeichnen(f); }));

  /* ---------- Zum Ausprobieren: drei erfundene Klausuren, auch ohne Konto. Gemerkt wird nur bis zum Neuladen ---------- */
  const BSP = '!beispiel';  // steht in der Adresse, wo sonst das Fach steht
  let bspX = null;
  const beispiel = async () => { await Promise.all([klausurModul(), nachladen('klausuren-beispiel')]); return bspX ||= { K: KLAUSUR_BEISPIEL, A: { t: { 'frei|Lage und Streuung': { s: 2, ok: true } } }, w: { verstanden: () => false, ziel: () => null, minuten: () => 5 } }; };

  /* ---------- Noch keine: was es bringt, an einem Beispiel ---------- */
  const MUSTER = [['Sommer', [12, 8, 10, 10], [1, 1, 0, 1]], ['Herbst', [5, 7, 4, 10, 14], [1, 1, 1, 0, 0]], ['Winter', [4, 4, 5, 7, 10, 5, 5], [1, 1, 1, 1, 0, 1, 0]]].map(([name, p, je]) => ({ k: { name, punkte: 40, aufgaben: p.map(punkte => ({ punkte })) }, s: { strich: je.map(n => n * 2), bestanden: p.reduce((x, y, i) => x + y * je[i], 0) >= 20 } }));
  const stapel = () => el('div', { class: 'kl-stapel', 'aria-hidden': 'true' }, MUSTER.map(({ k, s }) => el('span', { class: 'kl-blatt' }, el('span', { class: 'kl-seite' }, bild(k, s.strich), s.bestanden && el('span', { class: 'kl-stempel' }, 'Bestanden')))));
  // Keine zur Hand? Die liegen fast immer in der Gruppe des Kurses. Es öffnet sich WhatsApp mit dem Satz, abschicken muss man ihn selbst
  const fragen = f => el('a', { target: '_blank', rel: 'noopener noreferrer', href: 'https://wa.me/?text=' + enc(`Hat wer alte Klausuren${f ? ` für ${f}` : ''}? Ich lass mir daraus ausrechnen, was man für die Prüfung wirklich braucht: ${location.origin}/bestehen`) }, 'Frag in deiner Gruppe');
  const leer = f => el('section', { class: 'kl-leer' }, stapel(), el('div', {}, el('h2', {}, 'Würdest du heute bestehen?'),
    el('p', {}, 'Leg eine alte Klausur hinein. Du siehst, was immer wieder drankommt und wie wenig davon schon reicht. Jede Aufgabe wird Schritt für Schritt gelöst.'),
    el('div', { class: 'knopfreihe' }, f ? waehlen('Klausur hineinlegen', f, true) : BetaLernen.waehlen('Klausur hineinlegen', true, 'altklausur'), el('a', { class: 'knopf', href: zu(BSP) }, 'Beispiel ausprobieren')), el('p', { class: 'meta' }, 'PDF oder Fotos, alle Seiten auf einmal. Sie bleibt in deinem Konto, niemand sonst sieht sie. Keine zur Hand? ', fragen(f), '.')));

  /* ---------- Ein Fach: Stand, was reicht, was drankam ---------- */
  const lesen = (f, x, key, text = 'Nachlesen') => { const z = key && x.w.ziel(key); return z && el('a', { class: 'kl-lesen', href: `#/${enc(f)}/${z.datum}`, onclick: () => { LERN_ZIEL = z.i == null ? null : { key: `${f}/${z.datum}`, i: z.i }; } }, text); };
  const themaName = (x, key) => x.K.themen.find(t => t.key === key)?.name || '';
  function ueberschrift(n, von, schon) {
    const wieviel = n === von ? von === 1 ? 'sie' : von === 2 ? 'beide' : `alle ${wort(von)}` : `${wort(n)} von ${wort(von)}`;
    return von === 1 && !n ? ['Heute hättest du sie ', el('mark', {}, 'noch nicht'), ' bestanden'] : !n ? ['Heute hättest du ', el('mark', {}, 'noch keine'), ' bestanden'] : [schon ? 'Jetzt hättest du ' : 'Heute hättest du ', el('mark', {}, wieviel), ' bestanden'];
  }
  function reichtSatz(r, x) {
    if (!r.offen) return 'Das bleibt so, wenn du dranbleibst. Wiederhole, was am längsten her ist.';
    const min = r.themen.reduce((s, t) => s + x.w.minuten(t), 0), n = r.themen.length;
    if (!n) return 'Beantworte ein paar Aufgaben, dann siehst du, was noch fehlt.';
    return `${n === 1 ? 'Ein Thema' : `${gross(wort(n))} Themen`}, rund ${min} Minuten: ${!r.ganz ? 'Damit kommst du am weitesten.' : Object.keys(x.K.klausuren).length > 1 ? 'Damit hätte es jedes Mal gereicht.' : 'Damit hätte es gereicht.'}`;
  }
  function grenzeTeil(f, x, ks) {  // ab wann bestanden ist und wie gerechnet wird
    const g = KM.grenze(ks[0], x.A, x.w), proz = Math.round(100 * g.punkte / ks[0].punkte), feld = el('input', { type: 'number', name: 'grenze', min: 20, max: 95, value: proz, inputmode: 'numeric', 'aria-label': 'Bestanden ab wie viel Prozent' });
    const setzen = n => { x.A.grenze = n; sichern(f); klausurenZeigen(f); };
    return el('details', { class: 'quellen meta kl-grenze', id: 'kl-grenze' }, el('summary', {}, 'So wird gerechnet'),
      el('p', {}, 'Ein Thema zählt, wenn du es in der Ausgabe verstanden oder zweimal richtig gelöst hast, eine Aufgabe auch, wenn du sie ganz allein gelöst hast. Das ist keine Vorhersage: Es sagt nur, ob es bei diesen Klausuren gereicht hätte.'),
      el('p', {}, { du: `Bestanden ab ${proz} % der Punkte, von dir eingestellt.`, klausur: 'Ab wie vielen Punkten man bestanden hat, steht in der Klausur.', syllabus: `Bestanden ab ${proz} % der Punkte, so steht es im Syllabus.`, annahme: `Ab wie vielen Punkten man bestanden hat, steht nirgends. Gerechnet wird mit ${proz} %.` }[g.von]),
      el('form', { class: 'kl-form', onsubmit: e => { e.preventDefault(); const n = Math.round(feld.value); if (n >= 20 && n <= 95) setzen(n); } }, el('label', {}, 'Bestanden ab ', feld, ' %'), el('button', { class: 'knopf' }, 'Übernehmen'), g.von === 'du' && leise('Zurücksetzen', () => setzen(null))));
  }
  function musterTeil(f, x) {
    const m = KM.muster(x.K), ks = m.klausuren.slice(-6), ab = m.klausuren.length - ks.length, meist = Math.max(...m.zeilen.flatMap(z => z.je)), kurz = k => k.wann ? datum(k.wann + '-15', { month: 'short', year: '2-digit' }).replace('.', '') : k.name.slice(0, 7);
    const zeile = z => el('details', { class: 'kl-zeile' }, el('summary', {}, el('span', { class: 'kl-thema' + (KM.sitzt(z.key, x.A, x.w) ? ' kl-sitzt' : '') }, el('span', {}, z.name)),
      el('span', { class: 'kl-zellen', role: 'img', 'aria-label': z.in === m.klausuren.length ? 'in jeder Klausur' : `in ${z.in} von ${m.klausuren.length} Klausuren` }, z.je.slice(ab).map(p => el('i', { style: p ? `--p:${Math.sqrt(p / meist).toFixed(2)}` : null, title: p ? pkt(p) : null })))),
      el('div', { class: 'kl-innen' }, el('p', {}, z.saetze.join(' ') || `Kam mit ${pkt(z.punkte)} dran.`), el('ul', {}, z.aufgaben.slice(0, 8).map(a => el('li', {}, el('a', { href: zu(f, 'a', a.id) }, wo(a)), ` ${pkt(a.punkte)}`))),
        el('div', { class: 'knopfreihe' }, z.aufgaben.some(KM.loesbar) && el('a', { class: 'knopf', href: zu(f, 'ueben', z.key) }, 'Dieses Thema üben'), lesen(f, x, z.key, 'In der Ausgabe nachlesen'))));
    return el('section', { class: 'kl-muster', 'aria-labelledby': 'kl-m' }, el('h2', { id: 'kl-m' }, 'Was drankam'), el('p', { class: 'meta' }, 'Je größer das Kästchen, desto mehr Punkte. Angestrichen ist, was bei dir schon zählt.'),
      el('div', { class: 'kl-kopfzeile', 'aria-hidden': 'true' }, el('span'), el('span', { class: 'kl-zellen' }, ks.map(k => el('small', {}, kurz(k))))), m.zeilen.slice(0, 8).map(zeile),
      m.zeilen.length > 8 && el('details', { class: 'liste kl-rest', id: 'kl-rest' }, el('summary', {}, el('h3', {}, `${m.zeilen.length - 8} weitere Themen`)), m.zeilen.slice(8).map(zeile)));
  }
  function einFach(f, s, x) {
    const ks = KM.klausuren(x.K), st = ks.map(k => KM.stand(k, x.A, x.w)), n = st.filter(y => y.bestanden).length, r = KM.reicht(x.K, x.A, x.w), erste = KM.naechste(x.K, x.A, x.w, 1)[0], ziel = r.themen[0] || erste?.themen[0];
    const offen = ks.filter(k => KM.laeuft(k, HEUTE)), nochDran = JOB[f] ? dran(x) : new Set(), viele = ks.length > 6 ? 5 : ks.length;  // mehr als zwei Reihen am Handy verdecken, was reicht
    const blaetter = (von, bis) => ks.slice(von, bis).map((k, i) => el('li', {}, blatt(k, st[von + i], { href: zu(f, 'k', k.datei), fertig: !nochDran.has(x.K.klausuren[k.datei]) })));
    s.replaceChildren(...[...f === BSP ? [el('a', { class: 'zurueck', href: '#/klausuren' }, 'Alte Klausuren'), el('header', { class: 'seitenkopf fu-kopf' }, el('div', {}, el('h1', {}, 'Statistik'), el('p', { class: 'unterzeile' }, el('span', {}, 'Ein Beispiel zum Ausprobieren'), el('span', {}, 'drei erfundene Klausuren'))))]
      : [...BetaFach.kopf(f, [ks.length === 1 ? 'Eine alte Klausur' : `${ks.length} alte Klausuren`], null, [['Unterlagen', `#/unterlagen/${enc(f)}`]]), BetaFach.reiter(f, 'klausuren'), laeuft(f), schief(f)],
      el('section', { class: 'kl-stand', 'aria-labelledby': 'kl-h' }, el('div', { class: 'kl-text' }, el('h2', { id: 'kl-h' }, ueberschrift(n, ks.length)), el('p', {}, reichtSatz(r, x)),
        el('div', { class: 'knopfreihe' }, erste ? el('a', { class: 'knopf voll', href: zu(f, 'ueben') }, Object.keys(x.A.a || {}).length ? 'Weiter mit ' : 'Los mit ', themaName(x, ziel) || 'drei Aufgaben') : JOB[f] && el('p', { class: 'meta' }, 'Gleich geht es los, die ersten Aufgaben werden gerade gelöst.'))),
        el('ul', { class: 'kl-blaetter' }, blaetter(0, viele), f !== BSP && el('li', {}, waehlen([el('span', { class: 'kl-seite kl-plus', 'aria-hidden': 'true' }), el('b', {}, 'Dazulegen')], f, false, 'kl-blatt'))),
        viele < ks.length && el('details', { class: 'liste kl-aeltere', id: 'kl-aeltere' }, el('summary', {}, el('h3', {}, `${ks.length - viele} ältere Klausuren`)), el('ul', { class: 'kl-blaetter' }, blaetter(viele)))),
      offen.length > 0 && el('p', { class: 'kl-hinweis' }, `${und(offen.map(k => k.name))} läuft laut Text noch. Die Aufgaben daraus siehst du, Lösungen gibt es erst danach.`),
      el('div', { class: 'kl-raster' }, r.themen.length > 0 && el('section', { class: 'kl-reicht', 'aria-labelledby': 'kl-r' }, el('h2', { id: 'kl-r' }, r.ganz ? 'Das reicht' : 'Das bringt am meisten'),
        el('ol', {}, r.themen.map(key => { const z = x.K.themen.find(t => t.key === key), in_ = ks.filter(k => k.aufgaben.some(a => a.themen.includes(key))).length, ueben = KM.alleAufgaben(x.K).some(a => a.themen.includes(key) && KM.loesbar(a));
          return el('li', {}, el('div', {}, el('b', {}, z?.name || key.split('|').pop()), el('span', { class: 'meta' }, `rund ${x.w.minuten(key)} Minuten`, ks.length > 1 && `, in ${in_ === ks.length ? 'jeder' : `${in_} von ${ks.length}`}${in_ === ks.length ? ' Klausur' : ' Klausuren'}`)), el('div', { class: 'kl-wege' }, lesen(f, x, key), ueben && el('a', { href: zu(f, 'ueben', key) }, 'Üben'))); }))), musterTeil(f, x)),
      grenzeTeil(f, x, ks)].filter(Boolean));
  }

  /* ---------- Üben: drei Aufgaben, jede auf einem Blatt, das sich beim Lösen füllt ---------- */
  let RUNDE = null;
  const sichern = f => { if (f === BSP) return; KARTEN_NEU.add(KLAUSUR_D); clearTimeout(KARTEN_UHR); KARTEN_UHR = setTimeout(kartenSichern, 1500); };
  const alleStaende = x => KM.klausuren(x.K).map(k => ({ k, s: KM.stand(k, x.A, x.w) }));
  const auftrag = (a, mitVorspann = true) => el('div', { class: 'kl-aufgabe' }, mitVorspann && a.vorspann && md(a.vorspann), md(a.text), a.abbildung && el('p', { class: 'meta' }, 'Dazu gehört eine Abbildung. Sie steht nur im Original.'), a.pruefen && el('p', { class: 'meta' }, 'Hier steht eine Zahl, die in deiner Datei nicht zu finden war. Vergleich sie mit dem Original.'));
  const mischeln = l => l.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  // Eine Frage mit Antworten zum Antippen. fertig(richtig) folgt sofort, ein „Weiter“ braucht es nicht
  function wahl(frage, antworten, richtig, fertig) {
    const s = el('section', { class: 'kl-frage' }, el('h2', {}, frage)), knoepfe = antworten.map(t => btn('', () => {
      for (const [i, k] of knoepfe.entries()) { k.disabled = true; if (antworten[i] === richtig) k.classList.add('kl-gut'); else if (antworten[i] === t) k.classList.add('kl-falsch'); else k.classList.add('kl-weg'); }
      fertig(t === richtig, s);
    }));
    knoepfe.forEach((k, i) => markdown(k, antworten[i], true, true));
    s.append(el('div', { class: 'kl-wahl' }, knoepfe));
    return s;
  }
  const schritt = (z, nr, klasse = '', warum = true) => el('li', { class: klasse, value: nr }, md(z.tun, 'b', ''), md(z.weg), warum && z.warum && md(z.warum, 'p', 'meta'));
  const woher = a => a.geht === false ? '' : ({ klausur: 'Die Lösung steht so in der Klausur.', zweimal: 'Zweimal unabhängig gerechnet, beide Male dasselbe Ergebnis.', einmal: 'Von der KI gelöst. Im Zweifel gilt, was in deinen Unterlagen steht.', unsicher: 'Zwei Wege kamen hier auf Verschiedenes. Verlass dich nicht auf diese Lösung.' })[a.sicher] || '';

  function aufgabe(f, x, a, { fertig, erkennen = true }) {
    const blattl = el('div', { class: 'kl-loesen' }), nach = (...l) => { blattl.append(...l); hin(blattl.lastElementChild); }, eigene = KM.eigene(a, x.A), alles = a.schritte.length;
    let fehler = 0, allein = false;
    const ende = (ok, ganz) => fertig(ok, ganz, blattl);
    function auswahl() {
      const mehrere = a.richtig.length > 1, s = el('section', { class: 'kl-frage' }, el('h2', {}, mehrere ? 'Was stimmt? Es sind mehrere.' : 'Was stimmt?')), da = new Set();
      const zeig = () => {
        const ok = da.size === a.richtig.length && a.richtig.every(i => da.has(i));
        knoepfe.forEach((k, i) => { k.disabled = true; k.classList.add(a.richtig.includes(i) ? 'kl-gut' : da.has(i) ? 'kl-falsch' : 'kl-weg'); }); pruefen?.remove();
        nach(el('div', { class: 'kl-erklaert' }, a.schritte.map(z => md(z.weg)), !ok && a.falle && md('**Die Falle:** ' + a.falle, 'p', 'meta')));
        ende(ok, true);
      };
      const knoepfe = a.optionen.map((o, i) => markdown(btn('', e => { if (!mehrere) { da.add(i); return zeig(); } da.has(i) ? da.delete(i) : da.add(i); e.currentTarget.setAttribute('aria-pressed', String(da.has(i))); pruefen.disabled = !da.size; }), o, true, true)), pruefen = mehrere ? btn('Prüfen', zeig, true) : null;
      if (mehrere) { pruefen.disabled = true; knoepfe.forEach(k => k.setAttribute('aria-pressed', 'false')); }
      s.append(el('div', { class: 'kl-wahl' }, knoepfe), ...pruefen ? [el('div', { class: 'knopfreihe' }, pruefen)] : []); nach(s);
    }
    const ergebnis = () => a.ergebnis && el('div', { class: 'kl-ergebnis' }, a.art === 'offen' ? el('b', {}, 'So könnte die Antwort lauten') : 'Ergebnis: ', a.art === 'offen' ? md(a.ergebnis) : md(a.ergebnis, 'mark', ''));
    function schritte() {  // Rückwärts-Ausblenden: Zuerst ist alles bis auf den letzten Schritt vorgemacht, jedes Mal wird es weniger
      const weg = el('ol', { class: 'kl-schritte' }), n = alles - eigene, gegeben = a.schritte.slice(0, n);
      if (gegeben.length) weg.append(...gegeben.map((z, i) => schritt(z, i + 1, '', i > 0 || !drei)));  // das Warum zum ersten steht schon bei „Worum geht es?“
      if (gegeben.length || !blattl.children.length) nach(el('h2', { class: 'kl-h' }, gegeben.length ? alles - n === 1 ? 'Bis hierher vorgemacht' : 'Der Anfang ist vorgemacht' : 'Schritt für Schritt'), weg); else blattl.append(weg);
      const weiter = i => {
        if (i === alles) { const e = ergebnis(); if (e) nach(e); if (fehler && a.falle) blattl.append(md('**Die Falle:** ' + a.falle, 'p', 'meta')); return ende(!fehler, eigene === alles); }
        const z = a.schritte[i], eigen = ok => { if (!ok) fehler++; weg.append(schritt(z, i + 1, ok ? 'kl-ich neu' : 'neu')); weiter(i + 1); };
        if (z.falsch.length < 2) { weg.append(schritt(z, i + 1)); return weiter(i + 1); }
        const frage = wahl(i === alles - 1 && i ? 'Und der letzte Schritt?' : i ? 'Was kommt jetzt?' : 'Womit fängst du an?', mischeln([z.tun, ...z.falsch]), z.tun, (ok, s) => { ok ? (s.remove(), eigen(true)) : setTimeout(() => { s.remove(); eigen(false); }, ruhig() ? 700 : 1100); });
        nach(frage);
      };
      weiter(n);
    }
    function zahl() {  // ganz allein: erst das Ergebnis; wer nicht hinkommt, geht den Weg Schritt für Schritt
      const feld = el('input', { name: 'zahl', autocomplete: 'off', inputmode: 'decimal', required: true, 'aria-label': 'Dein Ergebnis' }), s = el('form', { class: 'kl-frage kl-zahl', onsubmit: e => {
        e.preventDefault(); const ok = KM.zahlPasst(feld.value, a.zahl);
        if (ok == null) { feld.setCustomValidity('Bitte eine Zahl.'); feld.reportValidity(); return feld.setCustomValidity(''); }
        for (const k of s.querySelectorAll('input, button')) k.disabled = true; feld.classList.add(ok ? 'kl-gut' : 'kl-falsch');
        if (ok) { nach(el('ol', { class: 'kl-schritte' }, a.schritte.map((z, i) => schritt(z, i + 1))), ergebnis()); return ende(true, true); }
        fehler++; nach(el('p', { class: 'kl-daneben' }, 'Das ist es nicht. Geh den Weg einmal mit:')); schritte();
      } }, el('h2', {}, 'Diesmal ganz allein: Was kommt heraus?'), el('div', { class: 'knopfreihe' }, feld, el('button', { class: 'knopf voll' }, 'Prüfen')), leise('Lieber Schritt für Schritt', () => { s.remove(); schritte(); }));
      nach(s);
    }
    const loesen = () => a.art === 'auswahl' ? auswahl() : a.art === 'rechnung' && a.zahl != null && eigene === alles ? zahl() : schritte(), drei = erkennen && KM.erkennen(a, x.K);
    if (!drei) queueMicrotask(loesen);
    else blattl.append(wahl('Worum geht es hier?', drei.map(t => t.name), themaName(x, a.themen[0]), (ok, s) => { const w = a.art !== 'auswahl' && a.schritte[0]?.warum; s.append(el('p', { class: 'kl-grund', role: 'status' }, ok ? 'Genau. ' : `Es ist ${themaName(x, a.themen[0])}. `, w || '')); loesen(); }));
    return el('div', { class: 'kl-tisch' }, el('div', { class: 'kl-links' }, el('p', { class: 'meta' }, a.wie ? 'Neue Aufgabe, gleiches Muster' : [wo(a), `, ${pkt(a.punkte)}`]), auftrag(a)), blattl);
  }
  // Was die Antwort bewirkt: welche Klausuren jetzt mehr Punkte hätten, oder wie weit es noch ist
  function wirkung(x, a, ok, vor) {
    const nach = alleStaende(x), mehr = nach.map((y, i) => ({ ...y, vor: vor[i].s })).filter(y => y.s.punkte > y.vor.punkte + 0.01), t = themaName(x, a.themen[0]), in_ = nach.filter(y => y.k.aufgaben.some(b => b.themen.includes(a.themen[0]))).length;
    const satz_ = el('p', {}, !ok ? 'Die kommt wieder dran, das nächste Mal mit mehr Hilfe.' : t && !KM.sitzt(a.themen[0], x.A, x.w) ? [`Noch einmal richtig, dann zählt `, el('b', {}, t), in_ > 1 ? ` in ${wort(in_)} Klausuren.` : '.'] : 'Das zählt bei dir schon.'), halb = ok ? nach.map((y, i) => ({ ...y, vor: vor[i].s })).filter(y => y.s.strich.some((n, i) => n > y.vor.strich[i])) : [];
    if (!mehr.length) return [satz_, halb.length > 0 && el('div', { class: 'kl-blaetter kl-klein' }, halb.slice(0, 4).map(y => blatt(y.k, y.s, { vorher: y.vor })))];
    const neu = mehr.filter(y => y.s.bestanden && !y.vor.bestanden), summe = mehr.reduce((s, y) => s + y.s.punkte - y.vor.punkte, 0);
    return [el('p', {}, neu.length ? [el('b', {}, und(neu.map(y => y.k.name))), ' hättest du jetzt bestanden.'] : mehr.length > 1 ? [el('b', {}, t || 'Das'), ` zählt jetzt in ${wort(mehr.length)} Klausuren, zusammen ${pkt(summe)}.`] : `${pkt(summe)} mehr in ${mehr[0].k.name}.`),
      el('div', { class: 'kl-blaetter kl-klein' }, mehr.slice(0, 4).map(y => blatt(y.k, y.s, { vorher: y.vor })))];
  }
  function runde(f, s, x, liste, { einzeln, nur } = {}) {
    const start = alleStaende(x), R1 = RUNDE = { hash: location.hash, ort: el('div', { class: 'kl-runde' }), n: 0, gut: 0, liste, wartet: null }, zurueck = zu(f);
    const oben = () => el('header', { class: 'kl-oben' }, el('a', { class: 'zurueck', href: zurueck }, 'Alte Klausuren'), !einzeln && el('p', { class: 'meta', role: 'status' }, `Aufgabe ${R1.n + 1} von ${R1.liste.length}`), !einzeln && el('span', { class: 'kl-fortschritt', 'aria-hidden': 'true' }, R1.liste.map((_, i) => el('i', { class: i < R1.n ? 'kl-da' : i === R1.n ? 'kl-dran' : null }))));
    const eine = () => {
      const a = R1.liste[R1.n];
      if (!a) return schluss();
      R1.ort.replaceChildren(oben(), aufgabe(f, x, a, { erkennen: R1.liste[R1.n - 1]?.themen[0] !== a.themen[0], fertig(ok, ganz, blattl) {  // gleiches Thema wie eben: die Frage danach wäre geschenkt
        const vor = alleStaende(x); KM.werten(x.A, a, ok, ganz, jetzt()); sichern(f); if (ok) R1.gut++;
        if (f !== BSP) { BetaSerie.melden('frage'); api('uni-antwort', { art: 'teil' }).catch(() => {}); }
        const letzte = R1.n === R1.liste.length - 1, unten = el('section', { class: 'kl-danach' + (ok ? ' kl-ok' : '') }, el('h2', {}, ok ? ganz && a.art !== 'auswahl' ? 'Richtig, ganz allein.' : 'Richtig.' : 'Noch nicht ganz.'), wirkung(x, a, ok, vor),
          el('div', { class: 'knopfreihe' }, einzeln ? el('a', { class: 'knopf voll', href: zurueck }, 'Fertig') : btn(letzte ? 'Zum Ergebnis' : 'Nächste Aufgabe', () => { R1.n++; eine(); scrollTo(0, 0); }, true), ok ? a.art !== 'offen' && f !== BSP && nochEine(a) : lesen(f, x, a.themen[0], 'In der Ausgabe nachlesen')),
          el('p', { class: 'kl-fuss' }, woher(a) && el('span', { class: 'meta' }, woher(a)), f !== BSP && stimmtNicht('Alte Klausuren', () => `${a.k?.name || ''} ${a.nr}: ${a.text}`)));
        blattl.append(unten); requestAnimationFrame(() => hin(unten));
      } }));
    };
    // Dieselbe Art mit anderen Zahlen: entsteht nebenbei und kommt am Ende der Runde dran, gewartet wird nicht
    const nochEine = a => { const k = leise('Noch so eine, andere Zahlen', async () => {
      k.disabled = true; k.textContent = 'Entsteht, kommt am Ende dran';
      try {
        await api('klausuren/wie', { fach: f, id: a.id });
        R1.wartet = (async () => { for (let i = 0; i < 90; i++) { await new Promise(r => setTimeout(r, 2000)); const j = (await api('klausuren').catch(() => ({}))).auftraege?.find(y => y.fach === f && y.art === 'wie'); if (j?.ende) { if (!j.neu) throw new Error(j.teile[0].fehler); const n = await klausurWissen(f, true); x.K = n.K; return n.K.wie.find(y => y.id === j.neu); } } throw new Error('Die neue Aufgabe braucht zu lange. Sie ist beim nächsten Mal da.'); })();
        R1.wartet.then(n => { if (RUNDE !== R1 || !n) return; R1.liste.push({ ...n, k: a.k }); R1.wartet = null; if (R1.fertig) { R1.fertig = false; eine(); } else if (einzeln) { location.hash = zu(f, 'a', n.id); } else R1.ort.querySelector('.kl-oben')?.replaceWith(oben()); }, e => { R1.wartet = null; if (k.isConnected) k.textContent = e.message; else status(e.message, true); });
      } catch (e) { k.textContent = wpWarum(e); }
    }); return k; };
    function schluss() {
      const nach = alleStaende(x), n = nach.filter(y => y.s.bestanden).length, mehr = nach.reduce((s, y, i) => s + y.s.punkte - start[i].s.punkte, 0), r = KM.reicht(x.K, x.A, x.w);
      R1.fertig = true;
      R1.ort.replaceChildren(el('header', { class: 'kl-oben' }, el('a', { class: 'zurueck', href: zurueck }, 'Alte Klausuren')), el('section', { class: 'kl-schluss' }, el('h1', {}, ueberschrift(n, nach.length, n > start.filter(y => y.s.bestanden).length)),
        el('p', {}, `${R1.gut === R1.liste.length ? 'Alles richtig.' : R1.gut ? `${gross(wort(R1.gut))} von ${wort(R1.liste.length)} richtig.` : 'Noch nichts richtig, aber jetzt weißt du, was gefragt wird.'} ${mehr > 0.01 ? `Zusammen ${pkt(mehr)} mehr als vorhin.` : nach.some(y => y.s.strich.includes(1)) ? 'Unterstrichenes zählt, sobald du es noch einmal kannst.' : ''} ${reichtSatz(r, x)}`), el('div', { class: 'kl-blaetter' }, nach.map((y, i) => blatt(y.k, y.s, { vorher: start[i].s }))),
        R1.wartet && el('p', { class: 'meta', role: 'status' }, 'Deine neue Aufgabe entsteht noch. Sie öffnet sich von selbst.'),
        el('div', { class: 'knopfreihe' }, f === BSP && BetaLernen.waehlen('Eigene Klausur hineinlegen', true, 'altklausur'), btn('Noch drei', () => { const l = KM.naechste(x.K, x.A, x.w, 3, nur); runde(f, s, x, l, { nur }); scrollTo(0, 0); }, f !== BSP), f !== BSP && el('a', { class: 'knopf', href: zurueck }, 'Für heute reicht es'))));
      hin(R1.ort.querySelector('h1'));
    }
    s.replaceChildren(R1.ort); eine();
  }
  addEventListener('keydown', e => {  // 1, 2, 3 am Computer
    if (document.body.dataset.ansicht !== 'klausuren' || !/^[1-9]$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, dialog')) return;
    [...document.querySelectorAll('#klausuren .kl-wahl')].at(-1)?.querySelectorAll('button:not(:disabled)')[e.key - 1]?.click();
  });

  /* ---------- Eine ganze Klausur ansehen ---------- */
  const eigeneArt = a => a.art === 'auswahl' ? el('ul', { class: 'kl-optionen' }, a.optionen.map(o => md(o, 'li', ''))) : null;
  const loesung = a => !a.sicher ? null : el('details', { class: 'kl-loesung' }, el('summary', {}, 'Lösung'), a.art === 'auswahl' && a.richtig?.length > 0 && el('p', {}, a.sicher === 'unsicher' ? 'Vermutlich: ' : 'Richtig: ', a.richtig.map((i, n) => [n ? '; ' : '', md(a.optionen[i], 'mark', '')])),
    a.schritte?.length > 0 ? el('ol', { class: 'kl-schritte' }, a.schritte.map((z, i) => schritt(z, i + 1))) : el('p', {}, a.geht === false ? 'Ohne die Abbildung oder die fehlende Angabe lässt sie sich nicht lösen.' : 'Dafür gibt es noch keine Lösung.'),
    a.ergebnis && el('div', { class: 'kl-ergebnis' }, a.art === 'offen' ? md(a.ergebnis) : ['Ergebnis: ', md(a.ergebnis, 'mark', '')]), el('p', { class: 'meta' }, woher(a)));
  const zeilen = (k, inhalt) => { let vor = ''; return el('ol', { class: 'kl-bogen' }, k.aufgaben.map((a, i) => { const v = a.vorspann && a.vorspann !== vor; vor = a.vorspann || ''; return inhalt(a, i, v); })); };
  function ganze(f, s, x, k) {
    const st = KM.stand(k, x.A, x.w), g = KM.grenze(k, x.A, x.w), probe = (x.A.proben || []).filter(p => p.datei === k.datei && p.h === k.h).at(-1), quelle_ = KM.klausurDatei(k.datei), mit = KM.klausuren(x.K).filter(y => KM.klausurDatei(y.datei) === quelle_);
    const mangel = [k.gelesen && `Lesen ließen sich nur Aufgaben für ${dez(k.gelesen, 1)} von ${dez(k.punkte, 1)} Punkten. Der Rest zählt als nicht geschafft.`, k.fehlt?.length > 0 && `Diese Nummern ließen sich nicht lesen: ${k.fehlt.join(', ')}.`, k.gekuerzt && 'Die Datei ist sehr lang, gelesen ist nur der Anfang.'].filter(Boolean).join(' ');
    const rest = f !== BSP && !JOB[f] && !KM.laeuft(k, HEUTE) && k.aufgaben.filter(a => !a.sicher).length;
    s.replaceChildren(el('a', { class: 'zurueck', href: zu(f) }, 'Alte Klausuren'), el('header', { class: 'seitenkopf fu-kopf' }, el('div', { 'data-fach': f }, el('h1', {}, k.name), el('p', { class: 'unterzeile' }, [f, k.minuten && `${k.minuten} Minuten`, pkt(k.punkte), `bestanden ab ${dez(g.punkte, 1)}`].filter(Boolean).map(t => el('span', {}, t)))),
      !KM.laeuft(k, HEUTE) && f !== BSP && k.aufgaben.every(a => a.sicher) && el('div', { class: 'kopf-aktionen' }, el('a', { class: 'knopf voll', href: zu(f, 'uhr', k.datei) }, 'Mit Uhr schreiben'))),
      el('p', { class: 'kl-bilanz' }, st.bestanden ? [el('mark', {}, 'Heute hättest du sie bestanden'), `: ${standText({ ...st, von: k.punkte })} Punkten zählen schon.`] : `Heute zählen ${standText({ ...st, von: k.punkte })} fehlen zum Bestehen.`, probe && ` Mit Uhr waren es zuletzt ${dez(probe.punkte, 1)} Punkte.`),
      mangel && el('p', { class: 'meta kl-mangel' }, mangel),
      rest > 0 && el('div', { class: 'kl-rest-loesen' }, el('p', { class: 'meta' }, `${rest === 1 ? 'Eine Aufgabe ist' : `${gross(wort(rest))} Aufgaben sind`} hier noch nicht gelöst. Von selbst löst der Lernhelfer nur die neuesten. Danach geht sie auch mit Uhr.`), btn('Auch lösen', async e => { e.currentTarget.disabled = true; try { await starten(f, false, k.datei); location.hash = zu(f); } catch (e) { status(wpWarum(e), true); klausurenZeigen(f); } })),
      zeilen(k, (a, i, v) => el('li', { class: st.je[i] ? 'kl-kann' : null, id: 'a-' + a.id }, v && el('div', { class: 'kl-vorspann' }, md(a.vorspann)), el('div', { class: 'kl-a' }, el('span', { class: 'kl-nr' }, a.nr || String(i + 1)), el('div', {}, auftrag(a, false), eigeneArt(a), loesung(a),
        el('p', { class: 'kl-fuss' }, KM.loesbar(a) && el('a', { href: zu(f, 'a', a.id) }, 'Schritt für Schritt lösen'), a.themen.map(t => el('span', { class: 'meta' }, themaName(x, t))))), el('span', { class: 'kl-p' }, dez(a.punkte, 1), el('small', {}, a.geschaetzt ? ' P. geschätzt' : ' P.'))))),
      el('details', { class: 'quellen meta' }, el('summary', {}, 'Diese Klausur'), el('p', {}, quelle_.replace('Hochgeladen/', '')), quelle_.startsWith('Hochgeladen/') && el('div', { class: 'knopfreihe' }, btn('Entfernen', async () => {
        if (!confirm(mit.length > 1 ? `In dieser Datei stehen ${wort(mit.length)} Klausuren: ${und(mit.map(y => y.name))}. Alle entfernen? Die Aufgaben verschwinden, deine Antworten dazu auch.` : `${k.name} entfernen? Die Aufgaben verschwinden, deine Antworten dazu auch.`)) return;
        try {
          const d = (await quelle(f)).dateien.find(d => d.datei === quelle_ && d.art === 'altklausur'); if (d) await unterlagenAendern(d.von || f, l => l.filter(y => y.datei !== quelle_));  // zusammengelegt: Sie liegt vielleicht noch im früheren Fach. Heißt dort eine andere genauso, bleibt die
          await starten(f).catch(e => status(wpWarum(e), true)); await klausurWissen(f, true); location.hash = zu(f); } catch (e) { status(wpWarum(e), true); }
      }))));
  }

  /* ---------- Mit Uhr ---------- */
  // Die Antworten liegen bis zur Abgabe im Gerät: Neu laden oder ein leerer Akku kosten nichts
  const uhrKey = () => `klausur-uhr:${ICH?.id}`;
  function mitUhr(f, s, x, k) {
    let P = liesJson(uhrKey()); if (P?.datei !== k.datei || P.fach !== f) P = null;
    const minuten_ = k.minuten || Math.max(20, Math.round(k.punkte / 10) * 10), merken = () => merk(uhrKey(), JSON.stringify(P)), g = KM.grenze(k, x.A, x.w);
    if (!P) return s.replaceChildren(el('a', { class: 'zurueck', href: zu(f, 'k', k.datei) }, k.name), el('section', { class: 'kl-bereit' }, el('h1', {}, 'Bereit?'), el('p', {}, `${minuten_} Minuten, ${pkt(k.punkte)}, bestanden ab ${dez(g.punkte, 1)}.${k.minuten ? '' : ' Die Dauer steht nicht in der Klausur, das ist geschätzt.'} Leg dir Papier und Taschenrechner hin. Du kannst jederzeit abgeben.`),
      el('div', { class: 'knopfreihe' }, btn('Uhr starten', () => { P = { fach: f, datei: k.datei, start: Date.now(), a: {} }; merken(); mitUhr(f, s, x, k); scrollTo(0, 0); }, true))));
    const uhr = el('b', { class: 'kl-uhr', role: 'timer' }), stand = el('span', { class: 'meta' }), ende = P.start + minuten_ * 60e3, zaehle = () => { stand.textContent = `${k.aufgaben.filter(a => P.a[a.id]?.length).length} von ${k.aufgaben.length} beantwortet`; };
    const tick = () => { if (!uhr.isConnected) return clearInterval(t); const r = ende - Date.now(); uhr.textContent = r > 0 ? minuten(r) : `${minuten(-r)} drüber`; uhr.classList.toggle('kl-knapp', r < 5 * 60e3); }, t = setInterval(tick, 1000);
    const feld = a => { const da = P.a[a.id], setz = v => { P.a[a.id] = v; merken(); zaehle(); };
      if (a.art === 'auswahl') return el('ul', { class: 'kl-optionen kl-kreuze' }, a.optionen.map((o, i) => el('li', {}, el('label', {}, el('input', { type: (a.richtig?.length || 1) > 1 ? 'checkbox' : 'radio', name: a.id, checked: da?.includes(i), onchange: e => setz([...e.target.closest('ul').querySelectorAll('input')].flatMap((y, n) => y.checked ? [n] : [])) }), md(o, 'span', '')))));
      return el('label', { class: 'feld' }, a.art === 'rechnung' ? 'Dein Ergebnis' : 'Stichworte reichen', el(a.art === 'rechnung' ? 'input' : 'textarea', { rows: 3, autocomplete: 'off', value: da || '', oninput: e => setz(e.target.value) }, a.art === 'rechnung' ? '' : da || '')); };
    s.replaceChildren(el('header', { class: 'kl-leiste' }, uhr, stand, btn('Abgeben', () => abgeben(), true)), el('h1', { class: 'kl-titel' }, k.name),
      zeilen(k, (a, i, v) => el('li', {}, v && el('div', { class: 'kl-vorspann' }, md(a.vorspann)), el('div', { class: 'kl-a' }, el('span', { class: 'kl-nr' }, a.nr || String(i + 1)), el('div', {}, auftrag(a, false), feld(a)), el('span', { class: 'kl-p' }, dez(a.punkte, 1), el('small', {}, ' P.'))))), el('div', { class: 'knopfreihe' }, btn('Abgeben', () => abgeben(), true)));
    tick(); zaehle();
    function abgeben() {
      const leer_ = k.aufgaben.filter(a => !P.a[a.id]?.length).length;
      if (leer_ && !confirm(`${leer_ === 1 ? 'Eine Aufgabe ist' : `${gross(wort(leer_))} Aufgaben sind`} noch leer. Trotzdem abgeben?`)) return;
      clearInterval(t);
      const dauer_ = Math.round((Date.now() - P.start) / 60e3), wert = new Map(), offen = [], am = jetzt();
      for (const a of k.aufgaben) {
        const da = P.a[a.id], sicher = a.sicher !== 'unsicher';
        if (!da?.length) wert.set(a.id, 0);
        else if (sicher && a.art === 'auswahl' && a.richtig?.length) wert.set(a.id, da.length === a.richtig.length && da.every(i => a.richtig.includes(i)) ? 1 : -(a.abzug || 0) / a.punkte);
        else if (sicher && a.art === 'rechnung' && a.zahl != null && KM.zahlPasst(da, a.zahl) != null) wert.set(a.id, KM.zahlPasst(da, a.zahl) ? 1 : 0);
        else offen.push(a.id);  // Erklären und Unsicheres bewertet man selbst, mit der Lösung daneben
      }
      const summe_ = () => Math.max(0, k.aufgaben.reduce((n, a) => n + a.punkte * (wert.get(a.id) || 0), 0)), kopf = el('section', { class: 'kl-schluss' });
      let abgelegt = null;
      const ablegen = () => {
        const p = Math.round(summe_() * 10) / 10, fertig = offen.every(i => wert.has(i)), ok = p >= g.punkte - 1e-9;
        kopf.replaceChildren(el('h1', {}, fertig ? ok ? el('mark', {}, 'Bestanden') : 'Diesmal nicht' : 'Fast fertig'), el('p', {}, `${dez(p, 1)} von ${dez(k.punkte, 1)} Punkten, bestanden ab ${dez(g.punkte, 1)}, in ${dauer_ || 1} Minuten.`, !fertig && ' Bewerte noch, was du selbst geschrieben hast.'), fertig && el('div', { class: 'knopfreihe' }, el('a', { class: 'knopf voll', href: zu(f, 'ueben') }, ok ? 'Drei Aufgaben üben' : 'Drei üben, die am meisten bringen')));
        if (!fertig || abgelegt) { if (abgelegt) { abgelegt.punkte = p; sichern(f); } return; }
        for (const a of k.aufgaben) if (a.sicher !== 'unsicher') KM.werten(x.A, a, wert.get(a.id) === 1, true, am);  // Unsicheres lässt sich nicht üben, ein „falsch“ bliebe für immer
        (x.A.proben ||= []).push(abgelegt = { datei: k.datei, h: k.h, am, punkte: p, max: k.punkte, minuten: dauer_ }); merk(uhrKey(), null); sichern(f); BetaSerie.melden('frage');
      };
      const selbst = a => { const z = el('div', { class: 'knopfreihe kl-selbst', role: 'group', 'aria-label': 'Wie viel davon hattest du?' }, [['Hatte ich', 1], ['Zur Hälfte', 0.5], ['Nein', 0]].map(([t_, w]) => el('button', { class: 'vt-filter', type: 'button', 'aria-pressed': 'false', onclick: e => { for (const b of z.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); wert.set(a.id, w); ablegen(); } }, t_))); return z; };
      s.replaceChildren(el('a', { class: 'zurueck', href: zu(f) }, 'Alte Klausuren'), kopf, zeilen(k, (a, i, v) => { const w = wert.get(a.id), da = P.a[a.id], meine = !da?.length ? 'Leer gelassen' : a.art === 'auswahl' ? ['Deine Antwort: ', da.map((n, j) => [j ? '; ' : '', md(a.optionen[n], 'span', '')])] : `Deine Antwort: ${da}`, l = loesung(a); if (l && w !== 1) l.open = true;
        return el('li', { class: w === 1 ? 'kl-kann' : null }, v && el('div', { class: 'kl-vorspann' }, md(a.vorspann)), el('div', { class: 'kl-a' }, el('span', { class: 'kl-nr' }, a.nr || String(i + 1)), el('div', {}, auftrag(a, false), el('p', { class: w === 1 ? 'kl-richtig' : 'kl-meine' }, meine), l, offen.includes(a.id) && selbst(a)), el('span', { class: 'kl-p' }, dez(a.punkte, 1), el('small', {}, ' P.')))); }),
        el('div', { class: 'knopfreihe' }, el('a', { class: 'knopf', href: zu(f) }, 'Fertig')));
      ablegen(); scrollTo(0, 0); hin(kopf);
    }
  }

  /* ---------- Alle Fächer ---------- */
  async function uebersicht(s, faecher) {
    const da = (await Promise.all(faecher.map(async f => ({ f, x: await klausurWissen(f) })))).filter(y => y.x), ohne = faecher.filter(f => !da.some(y => y.f === f));
    if (!da.length) return s.replaceChildren(el('header', { class: 'ausgabe-kopf' }, el('h1', {}, 'Alte Klausuren')), faecher.length === 1 ? leer(faecher[0]) : el('section', { class: 'kl-leer' }, stapel(), el('div', {}, el('h2', {}, 'Würdest du heute bestehen?'), el('p', {}, 'Leg eine alte Klausur hinein. Du siehst, was immer wieder drankommt und wie wenig davon schon reicht.'), el('p', {}, 'Für welches Fach hast du eine?'),
      el('ul', { class: 'kl-faecher' }, faecher.map(f => el('li', { 'data-fach': f }, el('a', { href: zu(f) }, glyph(f), el('b', {}, f))))))));
    s.replaceChildren(el('header', { class: 'ausgabe-kopf' }, el('h1', {}, 'Alte Klausuren')), el('ul', { class: 'kl-faecher kl-mit' }, da.map(({ f, x }) => { const l = alleStaende(x), n = l.filter(y => y.s.bestanden).length; return el('li', { 'data-fach': f }, el('a', { href: zu(f) }, glyph(f), el('span', {}, el('b', {}, f), el('span', { class: 'meta' }, l.length === 1 ? n ? 'Heute hättest du sie bestanden' : 'Heute hättest du sie noch nicht bestanden' : `Heute hättest du ${n ? `${n} von ${l.length}` : 'noch keine'} bestanden`)), el('span', { class: 'kl-mini', 'aria-hidden': 'true' }, l.slice(0, 4).map(y => bild(y.k, y.s.strich))))); })),
      ...ohne.length ? [el('div', { class: 'rubrik' }, el('h2', {}, 'Noch ohne alte Klausur')), el('ul', { class: 'kl-faecher' }, ohne.map(f => el('li', { 'data-fach': f }, el('a', { href: zu(f) }, glyph(f), el('b', {}, f)))))] : []);
  }

  function oeffnen(f, s, x, was, id) {
    const k = KM.klausuren(x.K).find(y => y.datei === id), a = was === 'a' && ([...KM.alleAufgaben(x.K), ...x.K.wie || []].find(y => y.id === id)), nur = was === 'ueben' && id || null;
    if (was === 'k' && k) return ganze(f, s, x, k);
    if (was === 'uhr' && k && !KM.laeuft(k, HEUTE) && f !== BSP && k.aufgaben.every(a => a.sicher)) return mitUhr(f, s, x, k);
    if (a && KM.loesbar(a)) return runde(f, s, x, [a], { einzeln: true });
    const l = was === 'ueben' ? KM.naechste(x.K, x.A, x.w, 3, nur) : [];
    if (l.length) return runde(f, s, x, l, { nur });
    if (was) return location.replace(zu(f));  // die Klausur gibt es nicht mehr
    einFach(f, s, x);
  }
  klausurenZeigen = async function (f) {
    const s = $('klausuren'), ort = location.hash, [, , , was, id] = ort.split('/').map(decodeURIComponent), da = () => document.body.dataset.ansicht === 'klausuren' && location.hash === ort;
    if (RUNDE && RUNDE.hash === ort && s.contains(RUNDE.ort) && was) return;  // mitten in einer Aufgabe: Ein Neuzeichnen von außen nimmt sie nicht weg
    RUNDE = null;
    if (f === BSP) try { const x = await beispiel(); return da() && oeffnen(f, s, x, was, id); } catch (e) { return s.replaceChildren(...ladeFehler(e, () => klausurenZeigen(f))); }
    if (!ICH || !eingerichtet()) return s.replaceChildren(el('header', { class: 'ausgabe-kopf' }, el('h1', {}, 'Alte Klausuren')), leer());  // noch kein Fach da: Das entsteht mit der Klausur
    const faecher = Object.keys(R).filter(y => (R[y].ausgaben.length || hatMaterial(y)) && GRUND[y] !== 'info');
    if (f && !Object.hasOwn(R, f)) return s.replaceChildren(el('header', { class: 'ausgabe-kopf' }, el('h1', {}, f)), el('p', {}, `${f} gibt es hier nicht.`), el('a', { class: 'knopf voll', href: '#/klausuren' }, 'Alte Klausuren'));
    if (s.dataset.ort !== ort) { s.replaceChildren(el('p', { class: 'meta', role: 'status' }, 'Lädt …')); s.dataset.ort = ort; }
    try {
      await Promise.all([standLaden(), BetaFach.laden()]);
      if (!f) return faecher.length ? await uebersicht(s, faecher) : s.replaceChildren(el('header', { class: 'ausgabe-kopf' }, el('h1', {}, 'Alte Klausuren')), leer());
      let x = await klausurWissen(f);
      if (!JOB[f] && !GEFRAGT.has(f) && (x || (await quelle(f)).dateien.some(d => d.art === 'altklausur'))) { GEFRAGT.add(f); await starten(f, true).catch(e => { if (!x || dran(x).size) FEHLER[f] = [wpWarum(e)]; }); }  // was vor diesem Bereich hochgeladen wurde oder beim letzten Mal liegen blieb
      if (!da()) return;
      if (!x) return s.replaceChildren(...[...BetaFach.kopf(f, [], null, [['Unterlagen', `#/unterlagen/${enc(f)}`]]), BetaFach.reiter(f, 'klausuren'), laeuft(f), schief(f), JOB[f] ? el('div', { class: 'kl-entsteht', 'aria-hidden': 'true' }, bild({ aufgaben: [4, 6, 5, 8, 7].map(punkte => ({ punkte })) })) : leer(f)].filter(Boolean));
      oeffnen(f, s, x, was, id);
    } catch (e) { if (da()) s.replaceChildren(...ladeFehler(e, () => klausurenZeigen(f))); }
  };
})();
