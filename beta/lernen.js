// Gemeinsame Übungen und private Lernwege der Beta. Der öffentliche Link enthält nie Kontodaten.
const BetaLernen = (() => {
  const E = el, enc = encodeURIComponent;
  const btn = (label, fn, voll = false) => E('button', { type:'button', class:'knopf' + (voll ? ' voll' : ''), onclick:fn }, label);
  const link = (label, href, voll = false) => E('a', { class:'knopf' + (voll ? ' voll' : ''), href }, label);
  const row = (...kinder) => E('div', { class:'knopfreihe bl-reihe' }, ...kinder);
  const meta = text => E('p', { class:'meta' }, text);
  const text = s => markdown(E('div', { class:'text' }), s, false, true);
  const reduziert = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function zeigen(k, ganz=k) {
    mitFokus(k);
    ganz.scrollIntoView({ block:'nearest', behavior:reduziert() ? 'instant' : 'smooth' });
  }

  // Eigenständig verfasste Fälle. Nur diese IDs und bewusst eingetippte Aufgaben dürfen in einen Link.
  const faelle = {
    umsatz: { fach:'VWL', thema:'Preiselastizität', frage:'Du erhöhst den Preis um 10 %. Du verkaufst 5 % weniger. Steigt dein Umsatz?',
      wahl:['Ja','Nein'], richtig:0, zeilen:[['Vorher','100 × 10 €','1.000 €'],['Danach','95 × 11 €','1.045 €']],
      erklaerung:'Du verkaufst weniger und nimmst trotzdem 45 € mehr ein. Die Menge reagiert hier schwächer als der Preis. Das nennt man unelastische Nachfrage.' },
    kaffee: { fach:'VWL', thema:'Nachfragekurve', frage:'Die Mensa senkt nur den Kaffeepreis. Jetzt kaufen mehr Leute Kaffee. Was passiert im Diagramm?',
      wahl:['Die Kurve verschiebt sich','Du bewegst dich auf der Kurve'], richtig:1,
      erklaerung:'Auf derselben Kurve liest du beim niedrigeren Preis eine größere Menge ab. Würde Tee als Ersatz für Kaffee teurer, könnte sich die ganze Nachfragekurve für Kaffee verschieben.' },
    kino: { fach:'VWL', thema:'Opportunitätskosten', frage:'Du gehst für 12 € ins Kino. In der Zeit könntest du 30 € verdienen. Was kostet dich der Kinobesuch insgesamt?',
      wahl:['12 €','30 €','42 €'], richtig:2, zeilen:[['Eintritt','','12 €'],['Entgangener Lohn','','30 €'],['Zusammen','','42 €']],
      erklaerung:'Auch der entgangene Lohn zählt. Diese 30 € sind die Opportunitätskosten deiner Zeit, wenn der Job die beste Alternative war.' },
    rabatt: { fach:'Mathematik', thema:'Prozentrechnung', frage:'Erst 20 % Rabatt, dann 20 % Preiserhöhung. Kostet der Pulli wieder gleich viel?',
      wahl:['Ja','Nein, weniger','Nein, mehr'], richtig:1, zeilen:[['Rabatt','100 € × 0,8','80 €'],['Erhöhung','80 € × 1,2','96 €']],
      erklaerung:'Beim zweiten Mal beziehen sich die 20 % auf den kleineren Preis. Du sparst am Ende 4 €.' },
    muenze: { fach:'Mathematik', thema:'Wahrscheinlichkeit', frage:'Eine faire Münze zeigt viermal Kopf. Wie wahrscheinlich ist beim nächsten unabhängigen Wurf Zahl?',
      wahl:['Unter 50 %','50 %','Über 50 %'], richtig:1,
      erklaerung:'Die Münze hat kein Gedächtnis. Jede Seite bleibt bei jedem unabhängigen Wurf gleich wahrscheinlich.' },
    deckung: { fach:'BWL', thema:'Deckungsbeitrag', frage:'Ein Kaffee bringt 4 € Umsatz und kostet pro Becher 1 € an Zutaten und Verpackung. Wie viele Becher decken 90 € Fixkosten?',
      wahl:['23','30','90'], richtig:1, zeilen:[['Pro Becher','4 € − 1 €','3 €'],['Fixkosten','90 € ÷ 3 €','30 Becher']],
      erklaerung:'Nach den variablen Kosten bleiben pro Becher 3 € für die Fixkosten. Das ist der Stückdeckungsbeitrag. Beim 30. Becher erreichst du die Gewinnschwelle.' }
  };
  const grenzen = [180,70,70,280];
  function eigene(id) {
    if (!/^e-[\w-]{1,1600}$/.test(id)) return null;
    try {
      const a = JSON.parse(ausBase64(id.slice(2).replaceAll('-','+').replaceAll('_','/')));
      if (!Array.isArray(a) || a.length !== 5 || ![0,1].includes(a[4]) ||
          grenzen.some((n,i) => typeof a[i] !== 'string' || a[i].length > n || !a[i].trim()) || a[1] === a[2]) return null;
      return { fach:'Geteilte Aufgabe', thema:'Auflösung des Verfassers', frage:a[0], wahl:a.slice(1,3), erklaerung:a[3], richtig:a[4] };
    } catch { return null; }
  }
  function teilen(id) {
    const url = location.origin + '/app#/runde/' + id;
    const meldung = E('span', { class:'meta', role:'status' });
    const kopie = btn('Link kopieren', async () => {
      try { await navigator.clipboard.writeText(url); meldung.textContent = 'Link kopiert.'; }
      catch {
        const feld = E('input', { readonly:true, value:url, 'aria-label':'Link zur Aufgabe' });
        meldung.replaceChildren(feld); feld.select();
      }
    });
    const wa = link('Per WhatsApp teilen', 'https://wa.me/?text=' + enc('Schaffst du diese Aufgabe? ' + url));
    wa.target = '_blank'; wa.rel = 'noopener noreferrer';
    return row(wa, kopie, meldung);
  }
  function schreiben() {
    const formular = E('form', { class:'bl-form' });
    const felder = ['Deine Frage','Antwort A','Antwort B','Kurze Erklärung'].map((name,i) => {
      const input = E(i===0 || i===3 ? 'textarea' : 'input', { required:true, maxlength:grenzen[i], rows:2 });
      formular.append(E('label',{}, name, input)); return input;
    });
    const richtig = E('select', {}, E('option',{ value:'0' },'Antwort A'), E('option',{ value:'1' },'Antwort B'));
    const fertig = E('div',{ role:'status' });
    formular.append(E('label',{},'Welche stimmt?',richtig),meta('Alle mit dem Link sehen Frage, Antworten und Erklärung. Verwende nur eigene Texte und keine privaten Angaben.'),
      E('button',{ type:'submit', class:'knopf voll' },'Link erstellen'),fertig);
    formular.oninput = () => fertig.replaceChildren();
    formular.onsubmit = e => {
      e.preventDefault();
      const a = felder.map(f => f.value.trim());
      const id = 'e-' + base64(JSON.stringify([...a, +richtig.value])).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
      if (!eigene(id)) return fertig.replaceChildren('Fülle alle Felder aus, kürze lange Texte und gib zwei unterschiedliche Antworten ein.');
      fertig.replaceChildren(E('a',{ href:'#/runde/'+id },'Selbst ausprobieren'),teilen(id));
    };
    return E('details',{ class:'bl-eigen' },E('summary',{},'Eigene Aufgabe teilen'),formular);
  }
  function rechnung(q) {
    return q.zeilen && E('div',{ class:'bl-rechnung' }, q.zeilen.map(z =>
      E('div',{}, E('span',{},z[0]), E('span',{},z[1]), E('b',{},z[2]))));
  }
  function fall(wrap, id, weiter, geloest) {
    const q = Object.hasOwn(faelle,id) ? faelle[id] : eigene(id);
    if (!q) {
      wrap.replaceChildren(E('h2',{},'Dieser Link ist unvollständig.'), link('Andere Aufgabe ausprobieren','#/runde/umsatz',true));
      return;
    }
    const stelle = E('div',{ class:'bl-antwort' });
    const optionen = E('div',{ class:'bl-optionen' });
    function antwort(i) {
      const gut = i === q.richtig;
      const titel = gut ? 'Genau!' : 'Richtig ist:';
      const erg = E('div',{ class:'bl-loesung', role:'status' }, !gut && E('p',{class:'bl-daneben'},E('s',{},q.wahl[i])), E('strong',{class:gut?'bl-genau':null}, titel, ' ', gut ? q.wahl[q.richtig] : kringel(q.wahl[q.richtig])),
        rechnung(q),
        E('p',{},q.erklaerung),meta(q.thema));
      optionen.remove();
      stelle.replaceChildren(erg, row(btn('Noch eine ausprobieren',weiter,true)),
        E('details',{class:'bl-teilen'},E('summary',{},'Diese Aufgabe teilen'),teilen(id)));
      zeigen(erg);
      if (ICH) BetaSerie.melden('frage');
      geloest?.(q,gut);
    }
    optionen.append(...q.wahl.map((w,i) => btn(w,()=>antwort(i))),btn('Keine Ahnung',()=>antwort(-1)));
    wrap.replaceChildren(meta(q.fach + (id.startsWith('e-') ? ' · ungeprüft' : ' · Beispiel')),E('h2',{},q.frage.replace(/(\d) %/g,'$1\u00a0%')),optionen,stelle);
  }
  // Die Seite ohne Konto: eine Folie zum Antippen, darunter das Beispiel und die eigenen Folien. Wer über einen geteilten Link kommt, sieht zuerst dessen Frage.
  function einstieg(id) {
    const ort = $('start'), neu = !id;
    GAST_HIN = undefined;
    if (ort.querySelector('.bl-gast') && ort.dataset.runde === id) return;
    ort.dataset.runde = id;
    document.title = neu ? 'Vorlesung verpasst? – Lernhelfer' : 'Nur eine Frage – Lernhelfer';
    const karte = E('section',{ class:'bl-gast', 'aria-label':'Aufgabe' });
    const ids = Object.keys(faelle);
    id ||= ids[0];
    const weiter = () => { location.hash = '#/runde/' + ids[(ids.indexOf(id)+1)%ids.length]; };
    fall(karte,id,weiter);
    if (neu) return ort.replaceChildren(
      E('header',{ class:'ausgabe-kopf bl-kopf' },E('h1',{},'Vorlesung ',E('mark',{},'verpasst?')),
        E('p',{ class:'schlagzeile' },'Folien rein, und du verstehst, was dran war. Probier es: Tipp auf eine Zeile.')),
      folie(),
      IN_APP ? row(link('Kostenlos starten','#/registrieren',true),link('Beispiel lesen','#/beispiel')) : row(link('Beispiel lesen','#/beispiel',true),waehlen('Eigene Folien hochladen')),
      meta('Kostenlos, für jedes Fach an der Uni Innsbruck.'+(IN_APP ? '' : ' Für eigene Folien legst du ein Konto an, dein Uni-Passwort brauchst du nicht.')),
      ...KLAUSUREN_AN ? [E('h2',{ class:'bl-zwischen' },'Prüfung bald?'),E('p',{},'Löse drei Aufgaben aus alten Klausuren und sieh, wie wenig zum Bestehen reicht. Ohne Konto.'),row(link('Würdest du heute bestehen?','#/klausuren/!beispiel'))] : [],
      E('h2',{ class:'bl-zwischen' },'Oder nur eine Frage'),karte);
    ort.replaceChildren(E('header',{ class:'ausgabe-kopf' },E('h1',{},'Nur eine ',E('mark',{},'Frage'))),
      karte, E('section',{ class:'bl-weiter' },ICH ? null : E('h2',{},'Vorlesung verpasst?'),
        ICH ? null : E('p',{},'Folien rein, und du verstehst, was dran war. In jedem Fach.'),
        ICH ? link('Zu meinen Vorlesungen','#/',true) : link('Beispiel lesen','#/beispiel',true)),
      schreiben());
  }

  // Eine Folie, wie man sie kennt: Zeile antippen, und der Zettel daneben sagt, was sie heißt
  function folie() {
    const zeilen = [
      ['Ebbinghaus (1885): Vergessenskurve','Am ersten Tag vergisst du am meisten. Danach wird die Kurve flach.'],
      ['Savings: 20 min 58\u00a0%, 1 d 34\u00a0%','Beim zweiten Mal lernst du schneller: nach 20 Minuten sparst du 58 % der Zeit, nach einem Tag 34 %.'],
      ['Testing effect (R&K 2006)','Wer sich abfragt, weiß nach einer Woche mehr als jemand, der noch einmal liest: 56 statt 42 %.'],
      ['Spacing > Massing','Zweimal kurz mit Pause dazwischen hält länger als einmal lang.']
    ];
    const satz = E('p',{ class:'bl-satz', role:'status' },zeilen[0][1]);
    const blatt = E('div',{ class:'bl-blatt', role:'group', 'aria-label':'Beispielfolie' },E('p',{ class:'bl-blatt-titel' },'Vergessen'),
      zeilen.map(([zeile,klar],i) => E('button',{ type:'button', 'aria-pressed':String(!i), onclick:e => {
        if (e.currentTarget.getAttribute('aria-pressed') === 'true') return;
        blatt.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed',String(b === e.currentTarget)));
        ort.style.setProperty('--zeile',i);
        satz.textContent = klar;
        satz.getAnimations().forEach(a => a.cancel());
        satz.animate(reduziert() ? [{ opacity:.3 },{ opacity:1 }] : [{ opacity:0, transform:'translateY(-7px) rotate(-1.4deg)' },{ opacity:1, transform:'none' }],{ duration:220, easing:'cubic-bezier(.23,1,.32,1)' });
      } },E('span',{},zeile))),
      E('p',{ class:'bl-blatt-fuss', 'aria-hidden':'true' },E('span',{},'Lernpsychologie'),E('span',{},'14')));
    const ort = E('div',{ class:'bl-folie' },blatt,
      E('div',{ class:'bl-zettel' },zeilen.map(z => E('p',{ class:'bl-mass', 'aria-hidden':'true' },z[1])),satz));
    return ort;
  }

  // Eine Vorlesung zum Lesen ohne Konto: dieselbe Ansicht wie bei eigenen Folien, der Text selbst geschrieben.
  // Zahlen: Ebbinghaus 1885 (nach Murre und Dros 2015, Tabelle 3; die Kurve hat seine Form und geht durch die zwei gezeigten Messwerte), Roediger und Karpicke 2006 (Versuch 1), Cepeda u. a. 2008 (freier Abruf).
  const BEISPIEL = `*Beispiel*

## Zusammenfassung

**Das Wichtigste**

- Am ersten Tag vergisst du am meisten. Danach geht es viel langsamer.
- Wer sich abfragt, weiß nach einer Woche mehr als jemand, der noch einmal liest.
- Zweimal kurz mit Pause dazwischen hält länger als einmal lang.

### Am ersten Tag geht am meisten verloren

Hermann Ebbinghaus lernte 1885 sinnlose Silben auswendig, wartete und lernte sie dann noch einmal. Je mehr hängen geblieben war, desto schneller ging es. Diese gesparte Zeit heißt **Ersparnis**: nach 20 Minuten 58 %, nach einem Tag 34 %, nach einem Monat immer noch 21 %.

\`\`\`bild
{"titel":"Was vom Lernen übrig bleibt","x":"Tage danach","y":"Ersparnis in %","von":0,"bis":7,"ymin":0,"ymax":100,"kurven":[{"f":"412/(log(x*1440+1)^1.82+4.12)","name":"Vergessenskurve"}],"punkte":[{"x":1,"y":34,"name":"1 Tag"},{"x":6,"y":25,"name":"6 Tage"}]}
\`\`\`

**Einfach gesagt:** An einem Tag verlierst du mehr als im ganzen Monat danach.

#### Check: Nach einem Tag ist die Ersparnis 34 %. Was heißt das?

Beim zweiten Lernen brauchst du 34 % weniger Zeit. Wie viel du noch auswendig kannst, sagt die Zahl nicht. Genau das wird in Prüfungen gern verwechselt.

### Abfragen schlägt noch einmal Lesen

Roediger und Karpicke ließen 2006 Studierende einen kurzen Text lesen. Die einen lasen ihn danach noch einmal, die anderen schrieben auf, was sie noch wussten. So viel konnten sie später:

| Test nach | noch einmal gelesen | selbst abgefragt |
|---|---|---|
| 5 Minuten | **81 %** | 75 % |
| 2 Tagen | 54 % | **68 %** |
| 1 Woche | 42 % | **56 %** |

Kurz danach gewinnt das Lesen, darum fühlt es sich richtig an. Zwei Tage später hat es sich gedreht. Das ist der **Testeffekt**: Etwas aus dem Kopf zu holen macht es fester.

**Einfach gesagt:** Buch zu und aufschreiben, was du noch weißt.

#### Check: Du hast ein Kapitel gelesen, die Prüfung ist in einer Woche. Was bringt mehr?

Zuklappen und aufschreiben. Nach einer Woche waren das im Versuch 56 statt 42 %. Dass sich Lesen sicherer anfühlt, heißt nicht, dass mehr hängen bleibt.

### Zweimal kurz schlägt einmal lang

Dieselbe Lernzeit bringt mehr, wenn du sie aufteilst. Das heißt **verteiltes Lernen**. Wie lang die Pause sein soll, hängt davon ab, wie weit die Prüfung weg ist. Cepeda und sein Team haben das 2008 mit über 1350 Leuten gemessen:

| Prüfung in | beste Pause |
|---|---|
| 1 Woche | 1 Tag |
| 5 Wochen | 11 Tage |
| 10 Wochen | 3 Wochen |

**Einfach gesagt:** Je später die Prüfung, desto länger darfst du warten. Nur nicht bis zum letzten Abend.

#### Check: Deine Prüfung ist in fünf Wochen. Wann wiederholst du den Stoff von heute?

In etwa elf Tagen. Heute Abend ist zu früh, da sitzt noch zu viel. Am Abend davor ist das meiste weg, und du fängst von vorne an.

\`\`\`json
{"schlagzeile":"Warum du fast alles wieder vergisst und was dagegen hilft",
"begriffe":[
{"begriff":"Vergessenskurve","definition":"Zeigt, wie viel vom Gelernten mit der Zeit übrig bleibt: erst fällt sie steil, dann wird sie flach."},
{"begriff":"Ersparnis","definition":"Wie viel Zeit du beim zweiten Lernen sparst, in Prozent der ersten Lernzeit."},
{"begriff":"Testeffekt","definition":"Wer sich abfragt, behält auf Dauer mehr als jemand, der noch einmal liest."},
{"begriff":"Verteiltes Lernen","definition":"Dieselbe Lernzeit auf mehrere Tage aufgeteilt. Hält länger als alles am Stück."},
{"begriff":"Massiertes Lernen","definition":"Alles in einer langen Runde, etwa am Abend vor der Prüfung. Reicht für morgen, aber kaum für später."}],
"erwartung":{"was":"Klausur Lernpsychologie","stoff":["Ersparnis ist gesparte Zeit, nicht wie viel du noch weißt","Wann Lesen gewinnt (gleich danach) und ab wann Abfragen (nach zwei Tagen)","Je weiter die Prüfung weg ist, desto länger die beste Pause"],"aufgaben":["Eine Kurve lesen und in einem Satz erklären","Einen Lernplan für fünf Wochen begründen"],"beispiel":"Nach 20 Minuten beträgt die Ersparnis 58 %. Die erste Runde hat 10 Minuten gedauert. Wie lange dauert die zweite? Lösung: 10 Minuten minus 58 %, also 4,2 Minuten."}}
\`\`\``;
  const PROBEN = [
    { wahl:['Ich weiß noch 34 % davon','Ich lerne es in 34 % weniger Zeit neu'], richtig:1 },
    { wahl:['Noch einmal lesen','Zuklappen und aufschreiben, was ich noch weiß'], richtig:1 },
    { wahl:['Heute Abend','In etwa elf Tagen','Am Abend davor'], richtig:1 }
  ];
  function beispiel() {
    const ort = $('ausgabe'), a = zerlege(BEISPIEL,HEUTE);
    SPION?.disconnect();
    document.title = 'Beispiel – Lernhelfer';
    if (ort.querySelector('#beispiel')) return;  // steht schon da: angefangene Teile bleiben offen
    const probe = (nr,loesung,gewusst,weiter) => {
      const q = PROBEN[nr], letzte = nr === PROBEN.length-1;
      const antwort = i => {
        const gut = i === q.richtig, urteil = E('p',{ class:'check-urteil', role:'status', 'data-art':gut ? 'ja' : null },E('b',{},gut ? 'Genau.' : 'Richtig ist: '+q.wahl[q.richtig]+'.'));
        wahl.replaceWith(urteil);
        loesung.hidden = false;
        loesung.append(row(btn(letzte ? 'Weiter' : 'Nächster Teil',() => { weiter(); if (letzte) ort.querySelector('.klar').scrollIntoView({ block:'start', behavior:reduziert() ? 'instant' : 'smooth' }); },true)));
        if (gut) gewusst();
        zeigen(urteil);
      };
      const wahl = E('div',{ class:'bl-optionen' },q.wahl.map((w,i) => btn(w,() => antwort(i))),btn('Keine Ahnung',() => antwort(-1)));
      return wahl;
    };
    ort.replaceChildren(
      E('header',{ class:'ausgabe-kopf', id:'beispiel' },E('div',{},E('div',{ class:'titel-zeile' },glyph('Psychologie'),E('h1',{},'Psychologie')),
        E('p',{ class:'schlagzeile' },a.schlagzeile),E('p',{ class:'unterzeile' },E('span',{},'Beispiel'),E('span',{},'3 Minuten')))),
      E('article',{ class:'artikel' },aufbereiten(markdown(E('div',{ class:'text' }),abschnitt(a,'zusammenfassung')),'text',{ f:'Beispiel', datum:HEUTE, probe })),
      klarTeil('Beispiel',HEUTE,a),
      E('section',{ class:'teil', 'aria-labelledby':'bei-karten' },E('div',{ class:'rubrik' },E('h2',{ id:'bei-karten' },'Karteikarten')),lexikon('Beispiel',a.begriffe)),
      E('section',{ class:'bl-ende' },E('h2',{},'Jetzt mit deinen Folien'),E('p',{},'Lade eine PDF hoch. In zwei bis vier Minuten liest du sie genau so.'),
        row(waehlen('Folien wählen',true)),meta('Kostenlos. Geht am Handy, ohne Uni-Passwort.')));
  }

  // Erst die Datei, dann das Konto: Der Knopf öffnet gleich die Dateiauswahl. Gelesen wird auf dem Gerät, gespeichert erst mit „Erklären lassen“.
  const NEU = { dateien:[], dann:'', fach:'', art:'folien', laeuft:'', fehler:'', anmelden:false }, istKlausur = () => KLAUSUREN_AN && NEU.art === 'altklausur';
  function waehlen(label,voll,art = 'folien') {
    const feld = E('input',{ type:'file', multiple:true, hidden:true, accept:UL_LESBAR, onchange:() => {
      if (!feld.files.length) return;
      Object.assign(NEU,{ dateien:[...feld.files], fach:'', fehler:'', art });
      if (location.hash === '#/unterlagen') zeichne(); else location.hash = '#/unterlagen';
    } });
    return E('span',{ class:'bl-waehlen' },btn(label,() => feld.click(),voll),feld);
  }
  // Der eine Weg zur ersten Vorlesung. In der Windows-App ist das OLAT, sonst die Datei auf diesem Gerät.
  const rein = () => IN_APP ? row(link('Mit OLAT verbinden','#/start',true),waehlen('Folien wählen')) : row(waehlen('Folien wählen',true),link('Beispiel lesen','#/beispiel'));
  const woher = () => E('p',{ class:'meta' },matchMedia('(pointer:coarse)').matches ? 'Liegen sie in OLAT? Öffne sie dort und tipp auf „Teilen“, dann auf „In Dateien sichern“.'
    : ['Liegen sie in OLAT? Lade sie dort herunter',ICH ? [' oder ',E('a',{ href:'#/start' },'lass sie automatisch holen')] : '','.']);
  // Seiten, die von Vorlesungen leben, solange es keine gibt: was hier einmal steht, ein Stück davon zum Ausprobieren und der Weg dorthin
  const LEER_SATZ = {
    karten:'Aus jeder Vorlesung werden Karten. Was du weißt, kommt seltener.',
    pruefung:'Wann sie ist, was drankommt und Aufgaben wie in der echten.',
    briefing:'Am Abend vor der Prüfung das Wichtigste auf einem Bildschirm.',
    klausuren:'',  // zeichnet sich selbst (spaeter/klausuren.js)
    netz:'Welcher Begriff baut auf welchem auf? Das zeigt das Netz aus deinen Vorlesungen.',
    suche:''  // zeigt sich auch ohne Vorlesung selbst: Fragen und Videos brauchen keine
  };
  function leer(v) {
    if (v === 'suche') return sucheZeigen(decodeURIComponent(location.hash.split('/')[2] || ''));
    const ort = $(v);
    if (!ICH) GAST_HIN = location.hash;  // nach dem Anmelden wieder hierher
    if (v === 'klausuren') return klausurenZeigen(decodeURIComponent(location.hash.split('/')[2] || ''));
    if (!!ort.querySelector('.bl-leer > .meta') === !!ICH) ort.replaceChildren();
    if (ort.querySelector('.bl-leer')) return;  // schon da: die umgedrehte Karte bleibt umgedreht
    const karte = v === 'karten' && lexikon('Beispiel',zerlege(BEISPIEL,HEUTE).begriffe);
    ort.replaceChildren(E('header',{ class:'ausgabe-kopf' },E('h1',{},ANSICHTEN[v]),E('p',{ class:'schlagzeile' },LEER_SATZ[v])),
      E('div',{ class:'bl-leer' },E('p',{},'Dafür brauchst du eine Vorlesung.'),rein(),!ICH && E('p',{ class:'meta' },'Schon ein Konto? ',E('a',{ href:'#/anmelden' },'Anmelden'))),
      ...v === 'karten' ? [E('h2',{ class:'bl-zwischen' },'So ist eine Karte'),karte] : v === 'pruefung' ? [E('h2',{ class:'bl-zwischen' },'Zum Beispiel'),zwischendurch()] : []);
  }
  // Eine Frage, während etwas anderes entsteht. Dasselbe Element bleibt, sonst wäre eine offene Antwort beim nächsten Zeichnen weg.
  let FRAGE;
  function zwischendurch() {
    if (FRAGE) return FRAGE;
    FRAGE = E('section',{ class:'bl-gast', 'aria-label':'Frage' });
    const ids = Object.keys(faelle), frage = i => fall(FRAGE,ids[i%ids.length],() => frage(i+1));
    frage(0);
    return FRAGE;
  }
  // Fach aus dem Dateinamen: ohne Nummern, Semester und Wörter wie „VO“ oder „Folien“. Ein vorhandenes Fach geht vor.
  const FUELL = /^(vo|vl|vu|ps|ue|se|kv|ws|ss|wise|sose|kw|vorlesung|proseminar|übung|uebung|aufgaben?|blatt|folien|foliensatz|slides?|lecture|chapter|skript|skriptum|kapitel|kap|einheit|teil|part|woche|week|handout|unterlagen|scan|img|image|photo|foto|bild|dokument|document|final|neu|kopie|copy|version|von|und|the|student|students|print|alte|altklausur|altklausuren|klausur|klausuren|prüfung|pruefung|prüfungen|exam|test|probe|lösung|loesung|lösungen|musterlösung|angabe|termin|jänner|januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)$/i;
  function fachAus(name) {
    const klein = name.toLowerCase(), da = Object.keys(R).find(f => f.length > 4 ? klein.includes(f.toLowerCase())
      : new RegExp('(?<!\\p{L})'+f.replace(/[.*+?^${}()|[\]\\/]/g,'\\$&')+'(?!\\p{L})','iu').test(name));  // kurze Namen nur als ganzes Wort: „IT“ steckt auch in „Einheit“
    if (da) return da;
    const worte = [];
    for (const w of name.replace(/\.\w+$/,'').normalize('NFC').split(/[^\p{L}\d&]+/u)) {
      if (/\d/.test(w)) { if (worte.length) break; }  // ab der Nummer folgt meist das Thema der Einheit
      else if (w && !FUELL.test(w)) worte.push(w);
    }
    let s = worte.slice(0,4).join(' ');
    while (s.length > 40) s = s.slice(0,Math.max(0,s.lastIndexOf(' ')));
    return s.length > 2 ? s[0].toUpperCase()+s.slice(1) : '';
  }
  // Vorschau: die erste Seite als Blatt mit der Seitenzahl. Zeigt gleich, dass die richtige Datei da ist, noch ohne KI und ohne Konto.
  function blatt(d) {
    const bild = E('span',{ class:'bl-seite' },E('b',{},(d.name.match(/\.(\w+)$/)?.[1] || 'Datei').toUpperCase())), text = E('span',{ class:'meta' });
    const e = E('li',{},bild,E('span',{ class:'bl-datei' },E('span',{},d.name),text));
    if (d.kaputt) text.textContent = d.kaputt;
    else (async () => {
      if (/^image\//.test(d.type)) {
        const b = await createImageBitmap(d), c = E('canvas'), z = 360/Math.max(b.width,b.height);
        c.width = b.width*z; c.height = b.height*z; c.getContext('2d').drawImage(b,0,0,c.width,c.height);
        return bild.replaceChildren(c);
      }
      if (!/\.pdf$/i.test(d.name)) return;
      await pdfjsLaden();
      const pdf = await pdfjsLib.getDocument({ data:new Uint8Array(await d.arrayBuffer()), isEvalSupported:false }).promise;
      try {
        text.textContent = pdf.numPages === 1 ? '1 Seite' : pdf.numPages+' Seiten';
        bild.replaceChildren(await seitenBild(await pdf.getPage(1),520));
      } finally { pdf.destroy(); }
    })().catch(x => {
      text.textContent = d.kaputt = x.name === 'PasswordException' ? 'Mit einem Passwort geschützt. Speichere sie ohne und wähl sie neu.' : x.name === 'InvalidPDFException' ? 'Die PDF ist beschädigt.' : '';
      if (d.kaputt && NEU.dateien.every(y => y.kaputt)) hochladen();  // nichts Lesbares dabei: nicht erst nach einem Konto fragen
    });
    return e;
  }
  function hochladen() {
    const ort = $('unterlagen'), n = NEU.dateien.length, alt = istKlausur() && (n > 0 || !!NEU.laeuft), los = alt ? 'lösen lassen' : 'erklären lassen';
    document.title = `${alt ? 'Deine alte Klausur' : 'Deine Folien'} – Lernhelfer`;
    const kopf = (...inhalt) => E('header',{ class:'ausgabe-kopf' },E('h1',{},alt ? 'Deine alte ' : 'Deine ',E('mark',{},alt ? 'Klausur' : 'Folien')),...inhalt);
    if (NEU.laeuft) {
      if (!$('bl-laeuft')) ort.replaceChildren(kopf(),E('p',{ class:'presse', id:'bl-laeuft', role:'status' },NEU.laeuft));
      return;
    }
    const wartet = ICH && !ICH.bestaetigt && dannFach();
    if (!n) return wartet ? ort.replaceChildren(kopf(E('p',{ class:'schlagzeile' },wartet+' ist gespeichert. Sobald deine E-Mail-Adresse bestätigt ist, geht es hier von selbst weiter.')),row(link('Bis dahin: Beispiel lesen','#/beispiel')),E('p',{ class:'meta' },E('a',{ href:'#/unterlagen/'+encodeURIComponent(wartet) },'Unterlagen ansehen'))) : ort.replaceChildren(
      kopf(E('p',{ class:'schlagzeile' },'Such eine PDF, PowerPoint oder ein Foto aus. In ein paar Minuten liest du, was dran war.')),
      rein(),
      woher());
    const blaetter = () => E('ul',{ class:'bl-blaetter'+(n > 1 ? ' viele' : '') },NEU.dateien.slice(0,3).map(blatt),n > 3 && E('li',{ class:'meta' },'und '+(n-3)+' weitere'));
    if (NEU.dateien.every(d => d.kaputt)) return ort.replaceChildren(kopf(E('p',{ class:'schlagzeile', role:'alert' },n > 1 ? 'Diese Dateien lassen sich nicht lesen.' : 'Diese Datei lässt sich nicht lesen.')),blaetter(),row(waehlen('Andere Datei wählen',true,NEU.art)));
    NEU.fach ||= NEU.dateien.map(d => fachAus(d.name)).find(Boolean) || '';
    const mail = kontoFeld('email','E-Mail','email',{ autocomplete:NEU.anmelden ? 'username' : 'email', inputmode:'email', placeholder:NEU.anmelden ? null : 'am besten die der Uni' }), tipp = vorschlagHinweis(mail.querySelector('input'));
    const fehler = E('p',{ class:'fehlertext', role:'alert', hidden:!NEU.fehler },NEU.fehler);
    const nein = (text,feld) => { fehler.textContent = text; fehler.hidden = false; feld?.focus(); };
    const drin = async () => {
      NEU.laeuft = 'Öffnet dein Konto …';
      await offlineLeeren();
      await start();  // ohne Neuladen: Die gewählten Dateien liegen nur in dieser Seite
      scrollTo(0,0);
    };
    const mitGoogle = e => {  // aus demselben Grund in einem Fenster daneben, das sich danach selbst schließt (#/fertig, kontoStart)
      const f = e.target.closest('form').elements, falsch = fachFalsch(NEU.fach = f.fach.value.trim().replace(/\s+/g,' '));
      if (falsch) return nein(falsch,f.fach);
      NEU.art = f.art.value; NEU.fehler = '';
      NEU.google?.close();
      NEU.google = new BroadcastChannel('konto');
      NEU.google.onmessage = async () => { NEU.google.close(); NEU.google = null; await drin(); if (ICH) return erklaeren(NEU.fach); NEU.laeuft = ''; NEU.fehler = 'Dein Konto lädt gerade nicht. Versuch es bitte noch einmal.'; hochladen(); };
      open(googleLink('#/fertig'));
    };
    ort.replaceChildren(kopf(),E('form',{ class:'bl-neu einrichten', novalidate:true, onsubmit:async e => {
      e.preventDefault();
      const f = e.target.elements, fach = NEU.fach = f.fach.value.trim().replace(/\s+/g,' ');
      NEU.art = f.art.value; NEU.fehler = '';
      const falsch = fachFalsch(fach);
      if (falsch) return nein(falsch,f.fach);
      if (!ICH) {
        if (!NEU.anmelden && tipp.offen()) return nein('Schau kurz auf deine E-Mail-Adresse: Stimmt sie so?');
        const k = e.target.querySelector('button.voll');
        k.disabled = true; fehler.hidden = true;
        try { await (NEU.anmelden ? api('anmelden',{ email:f.email.value, passwort:f.passwort.value }) : api('registrieren',{ email:f.email.value, passwort:f.passwort.value, code:f.code?.value || '', agb:f.agb.checked })); }
        catch(x) { k.disabled = false; return nein(x.message); }
        merk('ref',null);
        await drin();
      }
      await erklaeren(fach);
    } },
      blaetter(),
      E('label',{ class:'feld' },'Fach',E('input',{ name:'fach', type:'text', required:true, maxlength:40, autocomplete:'off', list:'bl-faecher', value:NEU.fach, placeholder:'z. B. Statistik' })),
      E('datalist',{ id:'bl-faecher' },Object.keys(R).map(f => E('option',{ value:f }))),
      ICH ? null : [TARIFE?.google && !IN_APP && E('div',{ class:'g-teil' },googleKnopf('',mitGoogle),E('p',{ class:'g-oder meta' },'oder mit E-Mail')),mail,tipp,kontoFeld('passwort',NEU.anmelden ? 'Passwort' : 'Neues Passwort, mindestens 10 Zeichen','password',NEU.anmelden ? { autocomplete:'current-password' } : { autocomplete:'new-password', minlength:10 }),
        !NEU.anmelden && merk('ref') && E('label',{ class:'feld' },'Freundescode',E('input',{ name:'code', autocomplete:'off', autocapitalize:'characters', spellcheck:'false', value:merk('ref') })),
        !NEU.anmelden && zustimmung()],
      E('details',{},E('summary',{},alt ? 'Es ist keine alte Klausur' : 'Es sind keine Vorlesungsfolien'),E('label',{ class:'feld' },'Was ist es?',E('select',{ name:'art' },Object.entries(UL_ARTEN).map(([k,v]) => E('option',{ value:k, selected:NEU.art===k },v))))),
      fehler,
      row(E('button',{ class:'knopf voll' },ICH || NEU.anmelden ? los[0].toUpperCase()+los.slice(1) : 'Konto erstellen und '+los),waehlen('Andere Datei',false,NEU.art)),
      E('p',{ class:'meta' },(ICH || NEU.anmelden ? '' : 'Kostenlos, und die Adresse ist nur für dein Konto. ')+(alt ? 'Die Klausur sieht niemand außer dir.' : ICH || NEU.anmelden ? 'Dauert zwei bis vier Minuten.' : 'Sobald sie bestätigt ist, dauert es zwei bis vier Minuten.')),
      ICH ? null : E('p',{ class:'meta' },NEU.anmelden ? 'Neu hier? ' : 'Schon ein Konto? ',E('button',{ type:'button', class:'bl-textknopf', onclick:() => { NEU.anmelden = !NEU.anmelden; NEU.fach = ort.querySelector('[name=fach]').value; hochladen(); } },NEU.anmelden ? 'Konto erstellen' : 'Anmelden'))));
  }
  const dannFach = () => merk('dann')?.split('\n')[0];  // dahinter steht die Datei, die noch nicht ganz gelesen ist
  const neueFolien = fach => !ICH || !!NEU.laeuft || NEU.dateien.length > 0 || !ICH.bestaetigt && !fach && !!merk('dann') || !fachLaden && !fachFehler && !eingerichtet();  // sonst die Seite mit allen Unterlagen
  const bestaetigt = () => NEU.dateien.length > 0 && /bestätig/i.test(NEU.fehler) && !NEU.laeuft && (erklaeren(NEU.fach),true);  // Fotos liest erst die KI, und die wartet auf die Bestätigung
  async function erklaeren(fach) {
    const dateien = NEU.dateien, vorher = NEU.dann, sag = t => { NEU.laeuft = t; const p = $('bl-laeuft'); if (p) p.textContent = t; };
    sag(istKlausur() ? 'Liest deine Klausur …' : 'Liest deine Folien …');
    hochladen();
    try {
      if (fachFehler) { await laden(); fachFehler = ''; }  // erst wissen, welche Fächer es schon gibt
      fach = fachWie(fach);
      const gelesen = await unterlagenLesen(fach,NEU.art,dateien,sag), warum = x => x?.fehler || x?.luecke, wartet = ICH && !ICH.bestaetigt && gelesen.find(x => /bestätig/i.test(warum(x))), schlecht = wartet || gelesen.find(x => !x.text);
      NEU.dann = wartet && gelesen.some(x => x.text) ? wohin(fach,'Hochgeladen/') : '';
      if (NEU.dann && !istKlausur()) merk('dann',NEU.dann+'\n'+wartet.name);  // öffnet der Mail-Link einen anderen Tab, beginnt es dort ohne die Bilder
      if (!gelesen.some(x => x.text) || wartet) throw Error((schlecht?.name ? '„'+schlecht.name+'“: ' : '')+(warum(schlecht) || 'Darin steht kein Text.'));
      if (schlecht) HINWEIS = `„${schlecht.name}“ fehlt: ${schlecht.fehler || 'Darin steht kein Text'}.`;  // steht nach dem Seitenwechsel oben
      fach = wohin(fach,'Hochgeladen/');  // zusammengelegt: Die Ausgabe entsteht im anderen Fach
      const anderswo = vorher === fach && dannFach() !== fach;  // ein anderer Tab hat inzwischen begonnen
      if (anderswo) await laden().catch(() => {});
      const alt = istKlausur();
      Object.assign(NEU,{ laeuft:'', art:'folien' },NEU.dateien === dateien && { dateien:[], fach:'' });
      if (alt && R[fach]) return void (location.hash = klausurAdresse(fach));  // die Seite dort lässt sie zerlegen und lösen
      if (ICH?.bestaetigt && R[fach]) {
        const schon = anderswo || R[fach].druckt;
        if (vorher === fach) merk('dann',null);
        if (schon) HINWEIS = 'Gespeichert. Die Ausgabe von heute kennt diese Dateien noch nicht. Tipp auf „Neu erstellen“, sobald sie fertig ist.'+(schlecht ? ' '+HINWEIS : '');
        location.hash = '#/'+encodeURIComponent(fach);
        if (!schon) drucke(fach);
      }
      else { merk('dann',fach); hochladen(); }  // dannWeiter macht weiter, sobald die Adresse bestätigt ist
    } catch(x) { NEU.laeuft = ''; if (NEU.dateien === dateien) NEU.fehler = wpWarum(x); else status(wpWarum(x),true); hochladen(); }
  }


  // Private Fragen im normalen Kontospeicher. Beim Parallelbetrieb gewinnt je Stelle die letzte Änderung.
  const stand = datei('lernstellen.json', () => ({}), (hier, dort) => {
    for (const [id,x] of Object.entries(dort)) if (x.zeit > (hier[id]?.zeit || 0) || x.weg && hier[id]?.tagAntwort) hier[id] = x;  // anderswo entfernt: Eine Antwort holt sie nicht zurück
  });
  const liste = () => Object.values(stand.daten || {}).filter(x => x && !x.weg);
  const stellen = f => liste().filter(x => x.art === 'heft' && (!f || x.fach === f))
    .sort((a,b) => Number(!!a.gut)-Number(!!b.gut) || a.faellig.localeCompare(b.faellig) || b.zeit-a.zeit);
  // Eine Stelle liegt im selben Stapel wie die Begriffe (#/karten) und folgt demselben Plan (einordnen). Ältere kennen nur gewusst oder nicht
  const planVon = x => ({ box:x.box ?? (x.gut ? 2 : 1), faellig:x.faellig, gut:x.gut, t:x.tagAntwort ? Date.parse(x.tagAntwort+'T12:00') : 0 });
  function stelleAntwort(x, k, gut) {
    stand.daten[x.id] = {...x, box:k.box, faellig:k.faellig, gut, tagAntwort:HEUTE, zeit:Date.now()};
    KARTEN_NEU.add(stand); kartenSichern();
    api('uni-antwort',{art:'teil'}).catch(()=>{});
  }
  const heuteDran = x => x.faellig <= HEUTE, ohneFertige = x => !PROFIL.fertig?.[x.fach];  // was nach der Prüfung „Geschafft“ ist, fragt nichts mehr (pruefung.js)
  async function sichern(x) {
    const daten = await stand.laden();
    const alt = daten[x.id], neu = {...x, zeit:Date.now()};
    daten[x.id] = neu;
    try { await stand.speichern(); }
    catch(e) {
      if (daten[x.id]===neu) {
        if (alt) daten[x.id]=alt;
        else delete daten[x.id];
      }
      throw e;
    }
  }
  // Die Bilder nur bei Bedarf holen. Sonst würde jede Antwort alle bisherigen Folienausschnitte neu übertragen.
  const bildPfad = id => {
    if (!/^heft-[\da-f]{64}$/.test(id)) throw Error('Unbekannte Markierung');
    return 'lernstellen/'+id+'.jpg';
  };
  async function entfernen(id) {
    const pfad=bildPfad(id), bild=await gh(pfad,{roh:false});
    if (bild) await gh(pfad,{method:'DELETE',roh:false,body:{sha:bild.sha}});
    await sichern({id,weg:true});
  }
  async function merken({fach, tag, seite, satz, index, neben, bild, o}, ort) {
    const id = 'heft-' + Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode([fach,tag,seite,satz,neben,bild].join('|')))), b=>b.toString(16).padStart(2,'0')).join('');
    const kopie = new Image();
    kopie.src = bild;
    await kopie.decode();
    const c = document.createElement('canvas'), faktor = Math.min(1,480/kopie.width,280/kopie.height);
    c.width = Math.max(1,Math.round(kopie.width*faktor)); c.height = Math.max(1,Math.round(kopie.height*faktor));
    c.getContext('2d').drawImage(kopie,0,0,c.width,c.height);
    const content = c.toDataURL('image/jpeg',.78).split(',')[1];
    const x = { id, art:'heft', fach, tag, seite, satz, index, neben,
      erklaerung:String(o.erklaerung), frage:String(o.frage), antwort:String(o.antwort), faellig:plusTage(1) };
    const speichern = async () => {
      ort.textContent = 'Wird vorgemerkt …';
      try {
        const pfad=bildPfad(id);
        if (!await gh(pfad,{roh:false})) await gh(pfad,{method:'PUT',roh:false,body:{content}});
        await sichern(x);
        ort.replaceChildren('Morgen beim Üben. ',btn('Entfernen',async () => {
          try { await entfernen(id); ort.replaceChildren(btn('Wieder vormerken',speichern)); }
          catch { ort.textContent = 'Entfernen fehlgeschlagen. Prüfe deine Verbindung.'; }
        }));
      } catch { ort.replaceChildren('Speichern fehlgeschlagen. ',btn('Erneut sichern',speichern)); }
    };
    await speichern();
  }

  // Rechenaufgaben und Checks aus dem passenden Abschnitt. Kein KI-Auftrag beim Öffnen.
  const kurzText = s => s.replace(/[*_#\x60]|\\[()[\]]/g,'').trim();
  function teile(a) {
    const z = abschnitt(a,'zusammenfassung');
    const t = z.split(/^### /m).slice(1);
    return (t.length ? t : z ? [(a.schlagzeile || 'Überblick')+'\n'+z] : []).map((s,i) => {
      const [titel,...rest] = s.split('\n');
      const inhalt = rest.join('\n');
      const check = /^####\s+(?:\*\*)?Check:\s*(?:\*\*)?([^\n]+)\n([\s\S]*)/mi.exec(inhalt);
      const antwort = check?.[2].split(/^#{1,4} /m)[0].trim();
      return { i, titel:kurzText(titel), inhalt:inhalt.split(/^####\s+(?:\*\*)?Check:/mi)[0].trim(),
        check:antwort ? { frage:check[1].trim(), antwort } : null };
    });
  }
  function aufgaben(fach, a) {
    const u = abschnitt(a,'übungsaufgaben').split(/^### /m).slice(1).map(s => {
      const [frage, antwort] = s.split(/^####\s+Lösung(?: und Rechenweg)?\s*$/mi);
      return antwort?.trim() && { frage:frage.trim(), antwort:antwort.trim() };
    }).filter(Boolean);
    const t = teile(a);
    const fragen = [];
    for (const [id,q] of Object.entries(faelle)) {
      if (!fach.toLowerCase().startsWith(q.fach.toLowerCase())) continue;
      const m = t.find(y=>(y.titel+' '+y.inhalt).toLowerCase().includes(q.thema.toLowerCase()));
      if (m) fragen.push({...q, fall:id, i:m.i, titel:q.thema, antwort:q.wahl[q.richtig], art:'beispiel'});
    }
    fragen.push(...t.filter(x=>x.check).map(x=>({...x.check, i:x.i, titel:x.titel, art:'check'})));
    for (const x of u) {
      // Bei einer passenden Überschrift bleibt die Aufgabe am selben Thema, sonst gehört sie zur ganzen VO.
      const m = t.find(y=>y.titel.length>4 && kurzText(x.frage).toLowerCase().includes(y.titel.toLowerCase()));
      fragen.push({...x, i:m?.i, titel:m?.titel || 'Übung zur Vorlesung', art:'aufgabe'});
    }
    const begriffe = (a.begriffe || []).filter(b=>b.begriff && b.definition), namen = [...new Set(begriffe.map(b=>b.begriff))];
    const steckt = (x,y) => x.toLowerCase().includes(y.toLowerCase());
    for (const b of begriffe) {
      const m = t.find(y=>steckt(y.titel+' '+y.inhalt,b.begriff));
      // Daneben stehen verwandte Begriffe, sonst die Nachbarn aus dem Lexikon. Immer dieselben zwei, und die Antwort wäre jedes Mal der neue.
      const n = namen.indexOf(b.begriff), fern = v => (staemme(b.begriff).some(w=>steckt(v,w)) ? 0 : 1000)+Math.abs(namen.indexOf(v)-n);
      const andere = namen.filter(v=>!steckt(v,b.begriff) && !steckt(b.begriff,v) && !dasselbe(b,begriffe.find(w=>w.begriff===v))).sort((x,y)=>fern(x)-fern(y)).slice(0,2);
      if (!andere.length) continue;
      const frage = verdeckt(b.definition,b.begriff,andere);
      if (frage.split(LUECKE).length>3 || woerter(E('p',{},frage))<3 || verraet(frage,b.begriff,andere) || woertlich(b.definition,frage).some(w=>andereArt(w,b.begriff))) continue;  // zu viele Lücken: nicht mehr zu verstehen
      const pos = (fragen.length + b.begriff.length) % (andere.length+1);
      andere.splice(pos,0,b.begriff);
      fragen.push({ frage, ganz:b.definition, antwort:b.begriff, wahl:andere, i:m?.i, titel:b.begriff, art:'begriff', heisst:w=>begriffe.find(v=>v.begriff===w)?.definition });
    }
    return fragen.map(q=>({...q, fach, tag:a.datum, id:frageId(fach,a,q)}));
  }
  // Vier von zehn Erklärungen nennen ihren eigenen Begriff. Beim Fragen steht dort eine Lücke, und die Antwort schreibt sich hinein.
  const LUECKE = '\uE000', sicher = s => s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const staemme = s => (s.toLowerCase().match(/\p{L}{5,}/gu) || []).map(w=>w.slice(0,Math.max(5,w.length-2)));
  function verdeckt(satz, begriff, andere) {
    const dort = andere.join(' ').toLowerCase(), wort = `[${BUCHSTABEN}]`;
    const muster = [sicher(begriff)+`(?:e[snrm]?|s|n)?(?!${wort})`, ...(begriff.match(/\p{Lu}[\p{Lu}\d]+/gu) || []).map(k=>sicher(k)+`(?![${BUCHSTABEN}\\d])`),
      ...staemme(begriff).filter(w=>!dort.includes(w)).map(w=>`${wort}*${sicher(w)}${wort}*`)];
    const rest = `${wort}*(?:${[...staemme(begriff).map(sicher),LUECKE].join('|')})${wort}*`;  // „Das ___ Integral“: Was daneben noch vom Begriff steht, gehört zur Lücke
    return satz.replace(new RegExp(`(?<!${wort})(?:${muster.join('|')})`,'giu'),LUECKE).replace(new RegExp(`${LUECKE}(?:[\\s-]+${rest})+|(?:${rest}[\\s-]+)+${LUECKE}`,'giu'),LUECKE);
  }
  // Was in den Lücken wirklich stand: „380 Euro Gesamtkosten“, nicht überall der ganze Begriff, sonst wird aus einem richtigen Satz ein falscher
  function woertlich(ganz, frage) {
    const t = frage.split(LUECKE);
    let p = t[0].length;
    return t.slice(1).map((x,i) => {
      const e = i===t.length-2 ? ganz.length-x.length : ganz.indexOf(x,p+1), w = ganz.slice(p,e);
      p = e+x.length;
      return w;
    });
  }
  // „sind kontinuitätsfester als …“: In diese Lücke passt „Kontinuität“ nicht, sie wäre nicht zu beantworten
  function andereArt(dort, begriff) {
    const [w,b] = [dort,begriff].map(s=>s.trim().split(/[\s-]+/).at(-1));
    return /^\p{Lu}/u.test(b) && /^\p{Ll}/u.test(w) && !b.toLowerCase().startsWith(w.slice(0,-1));
  }
  // Steht trotz Lücke noch die ganze Antwort da („Der private Wert ist …“) oder ein Wort, das nur zu ihr passt, ist es keine Frage
  function verraet(frage, begriff, andere) {
    const worte = frage.toLowerCase().match(/\p{L}{3,}/gu) || [], dort = andere.join(' ').toLowerCase();
    const teile = (begriff.match(/\p{Lu}\p{L}{2,}|\p{L}{4,}/gu) || []).map(w=>w.toLowerCase().slice(0,w.length>4 ? Math.max(4,w.length-2) : 4));
    const da = teile.filter(w=>worte.some(x=>w.length>4 ? x.includes(w) : x.startsWith(w)));
    return da.length>0 && (da.length===teile.length || da.some(w=>!dort.includes(w)));
  }
  // „Put-Option ist die englische Bezeichnung für eine Verkaufsoption“: Beide zur Wahl wären zwei richtige Antworten
  const dasselbe = (x,y) => [[x,y],[y,x]].some(([v,w])=>new RegExp('(?:bezeichnung|name|synonym|entspricht|gleichbedeutend|auch|steht für|umsetzung|englisch|deutsch)[^.;]{0,40}'+sicher(w.begriff),'i').test(v.definition));
  function luecken(k) {
    const w = document.createTreeWalker(k,NodeFilter.SHOW_TEXT), stellen = [];
    for (let n; (n = w.nextNode());) if (n.data.includes(LUECKE)) stellen.push(n);
    for (const n of stellen) n.replaceWith(...n.data.split(LUECKE).flatMap((x,i)=>i ? [E('span',{class:'bl-luecke', role:'img', 'aria-label':'Lücke'}),x] : [x]));
    return k;
  }
  // Nur eine kompakte Kennung in der Lernstandsdatei, auch bei mehrseitigen Lösungswegen.
  function frageId(fach,a,q) {
    let h=2166136261, k=5381;
    for (const c of JSON.stringify([fach,a.datum,q.art,q.ganz || q.frage,q.antwort])) {
      h=Math.imul(h^c.codePointAt(0),16777619);
      k=Math.imul(k,33)^c.codePointAt(0);
    }
    return 'vo-'+(h>>>0).toString(36)+'-'+(k>>>0).toString(36);
  }
  function rang(x) {
    const alt = stand.daten?.[x.id];
    return !alt ? 1 : !alt.gut ? 0 : heuteDran(alt) ? 2 : 3;
  }
  const BILDER = {};  // die Startseite zeichnet beim Öffnen mehrmals: jedes Bild nur einmal holen, sonst flackert es
  function ausschnitt(q) {
    if (q.art!=='heft') return null;
    const img=E('img',{ class:'bl-bild', alt:'Deine Markierung auf Seite '+q.seite });
    const sichtbar=new IntersectionObserver(async eintraege=>{
      if (!eintraege.some(e=>e.isIntersecting)) return;
      sichtbar.disconnect();
      try {
        const bild=await (BILDER[q.id] ??= gh(bildPfad(q.id),{roh:false}).catch(e=>{delete BILDER[q.id];throw e;}));
        if (bild) img.src='data:image/jpeg;base64,'+bild.content;
        else img.remove();
      } catch { img.alt='Ausschnitt gerade nicht verfügbar'; }
    },{rootMargin:'200px'});
    sichtbar.observe(img);
    return img;
  }

  // Nur der erste Versuch zählt für die Tagesstatistik. Selbsteinschätzungen bleiben getrennt.
  async function werten(q, gut, direkt, hinweis) {
    const heft = q.art === 'heft', k = heft ? planVon(q) : {};
    if (heft) einordnen(k,gut);
    if (!heft) k.faellig = plusTage(gut ? 3 : 1); else if (!gut) k.faellig = plusTage(1);  // hier kommt sie nicht noch einmal
    if (q.art === 'begriff' && !gut) begriffAntwort(q.fach,q.antwort,false);  // im Stapel heute noch einmal
    const x = heft ? {...q, box:k.box} : { id:q.id, art:q.art, fach:q.fach, tag:q.tag, i:q.i };
    BetaSerie.melden('frage');  // sofort: Wer gleich danach zumacht, hat den Tag trotzdem geschafft
    try {
      await sichern({...x, gut, faellig:k.faellig, tagAntwort:HEUTE, direkt});
      await api('uni-antwort', direkt ? {art:'frage', fach:q.fach, frage:q.ganz || q.frage, antwort:q.antwort, gut} : {art:'teil'});
      hinweis.textContent = `Kommt ${faellig(tageBis(k.faellig))} wieder.`;
    } catch { hinweis.textContent = 'Speichern fehlgeschlagen. Prüfe deine Verbindung.'; }
  }
  // leise: Daneben steht schon ein Hauptknopf. folge: eine einzelne Frage in der Ausgabe; danach kommt, was folge liefert, statt der nächsten Frage.
  function runde(wrap, fragen, { ende, wechsel, abbruch, aktiv, danach, folge, kompakt=false, leise=false } = {}) {
    let n=0, gut=0, direkt=0;
    const frage = () => {
      const q = fragen[n];
      if (!q) {
        wrap.replaceChildren(E('h2',{},'Runde geschafft'), E('p',{},direkt+' direkt richtig · '+(gut-direkt)+' selbst gewusst · '+(n-gut)+' zum Wiederholen'),
          row(danach,btn('Fertig',ende || (()=>location.hash='#/'),!danach),btn('Nochmal üben',()=>{n=gut=direkt=0; frage();})));
        zeigen(wrap); return;
      }
      wechsel?.(q);
      const unten = E('div',{ class:'bl-unten' });
      const selbst = q.wahl ? null : E('textarea',{ rows:2, maxlength:1500, placeholder:'In eigenen Worten …', 'aria-label':'Deine Antwort', oninput:aktiv });
      const kopf = q.art === 'heft' ? 'Aus deiner Mitschrift' : q.fall ? 'Was denkst du?' : q.wahl ? q.frage.includes(LUECKE) ? 'Was fehlt?' : 'Welcher Begriff passt?' : q.titel;
      const einSatz = q.frage.length < 260 && !/\n\s*\n|^\s*(?:[-*|>]|\d+\.)\s|\$\$|```/m.test(q.frage);  // dann ist die Frage selbst die Überschrift
      const info = E('span',{ class:'meta', role:'status' });
      const naechste = () => { n++; frage(); };
      let bewertet = false;
      function wert(ok) {
        if (bewertet) return;
        bewertet = true;
        if (ok) { gut++; if (q.wahl) direkt++; }
        werten(q,ok,!!q.wahl,info);
        const weiter = folge ? folge() : btn(n+1===fragen.length ? 'Runde abschließen' : 'Nächste Frage',naechste,!leise);
        aktionen.replaceChildren(...[weiter,info].filter(Boolean));
        if (weiter) zeigen(weiter);
      }
      const aktionen = row();
      function aufloesen(wahl) {
        aktiv?.();
        if (selbst) selbst.readOnly = true;
        const dort = q.ganz ? woertlich(q.ganz,q.frage) : [];
        wrap.querySelectorAll('.bl-luecke').forEach((l,i) => { l.removeAttribute('role'); l.removeAttribute('aria-label'); l.textContent = dort[i] || q.antwort; });
        const loesung = E('div',{ class:'bl-loesung', role:'status' },
          ...q.wahl ? [wahl && wahl!==q.antwort && E('p',{class:'bl-daneben'},E('s',{},wahl)),E('strong',{class:wahl===q.antwort?'bl-genau':null},wahl===q.antwort?'Genau: ':'Richtig ist: ',wahl && wahl!==q.antwort ? kringel(q.antwort) : q.antwort),
            wahl!==q.antwort && q.heisst?.(wahl) && markdown(E('p'),'„'+wahl+'“ heißt: '+q.heisst(wahl),false,true)] : [E('strong',{},'Zum Vergleichen'),text(q.antwort)],rechnung(q),
          q.erklaerung && text(q.erklaerung));
        unten.replaceChildren(...[loesung,aktionen,q.art!=='heft' && !q.fall && stimmtNicht('Übungsfrage',() => [q.frage,q.antwort,q.erklaerung].filter(Boolean).join(' · '))].filter(Boolean));
        if (q.fall) unten.append(E('details',{class:'bl-teilen'},E('summary',{},'Beispiel teilen'),teilen(q.fall)));
        if (q.wahl) wert(wahl===q.antwort);
        else aktionen.append(btn('Nochmal üben',()=>wert(false)),btn('Konnte ich',()=>wert(true),!leise));
        zeigen(loesung,unten);  // samt „Nächste Frage“
      }
      if (q.wahl) unten.append(E('div',{class:'bl-optionen'},q.wahl.map(w=>btn(w,()=>aufloesen(w))),btn('Keine Ahnung',()=>aufloesen(null))));
      else unten.append(row(btn('Lösung zeigen',()=>aufloesen(null),!leise), q.art==='heft' && btn('Hinweis',e=>e.currentTarget.replaceWith(text(q.erklaerung)))));
      wrap.replaceChildren(...[meta(folge ? kopf : q.fach+(q.fall?' · Beispiel':'')+(einSatz&&!q.fall?' · '+kopf:'')+(kompakt?'':' · '+(n+1)+' von '+fragen.length)),...einSatz?[luecken(markdown(E(folge ? 'p' : 'h2',{class:'bl-frage'}),q.frage,false,true)),ausschnitt(q)]:[E('h2',{},kopf),ausschnitt(q),luecken(text(q.frage))],
        selbst && E('details',{ ontoggle:e=>{if(e.target.open) aktiv?.();} }, E('summary',{},'Antwort aufschreiben'),selbst),
        unten, abbruch?.(q)].filter(Boolean));
      if (n>0 && !kompakt) zeigen(wrap);
    };
    frage();
  }


  // Das Wichtigste einer Ausgabe in höchstens drei Sätzen: aus ihrem Kasten, sonst die ersten Sätze der Teile
  function wichtigstes(a) {
    const t = teile(a), kern = abschnitt(a,'zusammenfassung').split(/^### /m)[0].split(/\*\*Das Wichtigste:?\*\*/i)[1] || '';
    const liste = [...kern.matchAll(/^\s*[-*]\s+(.+)$/gm)].slice(0,3).map(m=>({satz:m[1]}));
    const frei = t.map(x=>x.inhalt.replace(/^\*?(?:Quelle|Gefragt in):.*$/gmi,'').replace(/```[\s\S]*?```/g,'')
      .split(/\n\n|(?<=[\p{Ll}\d)%“"]{2}[.!?])\s+(?=[\p{Lu}„])/u).map(y=>y.trim()).filter(y=>y.length>12 && y.length<260 && /[.!?][“"*)]*$/.test(y) && !/\n|^(?:[#>|]|[-*] |\d+\. |\\\[|\$\$)/.test(y)));  // ganze Sätze, keine Listen, Tabellen und Formeln
    for (let j=0;j<3 && liste.length<3;j++) for (const x of t) {
      const satz=frei[x.i][j];
      if (satz && liste.length<3 && !liste.some(p=>p.satz===satz)) liste.push({satz,i:x.i});
    }
    return liste;
  }
  // Die nächste Vorlesung mit einer Ausgabe, die noch nie offen war; die neueste zuerst
  const naechste = f => Object.keys(R).filter(x=>x!==f && R[x].ausgaben.length && !GELESEN?.has(x+'/'+R[x].ausgaben[0].datum))
    .sort((x,y)=>R[y].ausgaben[0].datum.localeCompare(R[x].ausgaben[0].datum))[0];

  const minuten = a => Math.max(1,Math.ceil((abschnitt(a,'zusammenfassung') || a.roh).split(/\s+/).length/210));
  const lesedauer = a => minuten(a)+(minuten(a)===1 ? ' Minute' : ' Minuten');

  /* ---------- Die echten Folien zu einem Teil ---------- */
  // Zu sehen sind Folien, deren PDF im Konto liegt (Windows-App, PC-Programm, Mitschrift). Geholt wird eine Seite erst, wenn sie ins Bild kommt.
  let wo = null;  // einmal abgewartet, danach erneuert sie sich nebenbei
  const originale = () => {
    if (!SERVER || !ICH) return [];
    const neu = api('original/wo').then(x=>(wo = { konto:ICH?.id, dateien:x.dateien }).dateien,()=>[]);
    return wo?.konto===ICH.id ? wo.dateien : neu;
  };
  // „Quelle: Einheit 3.pdf, S. 4–6, 9; Einheit 4.pdf, S. 2“ → [{ hash, n }]
  const seitenAus = (quelle, dateien) => quelle.replace(/^Quelle:\s*/,'').split(';').flatMap(x=>{
    const [,name,rest] = x.match(/([^/]+\.pdf)\s*,(.*)/i) || [], hash = name && dateien.find(o=>o.datei.split('/').pop()===name.trim())?.hash;
    return !hash ? [] : [...rest.matchAll(/(\d+)(?:\s*[–-]\s*(\d+))?/g)].flatMap(([,von,bis=von])=>
      Array.from({ length:Math.min(40,Math.max(1,bis-von+1)) },(_,i)=>({ hash, name:name.trim(), n:+von+i })));
  });
  const PDFS = new Map();
  const pdf = hash => PDFS.get(hash) || PDFS.set(hash,pdfjsLaden().then(()=>pdfjsLib.getDocument({ url:'api/original?hash='+hash, disableStream:true, disableAutoFetch:true,
    isEvalSupported:false }).promise).catch(e=>{ PDFS.delete(hash); throw e; })).get(hash);
  async function folienBild({ hash, n }, px) {
    const seite = await (await pdf(hash)).getPage(n), c = await seitenBild(seite,px), src = c.toDataURL('image/jpeg',.9);
    c.width = 0; seite.cleanup();
    return src;
  }
  const imBild = new IntersectionObserver(l=>l.forEach(({ isIntersecting, target:b })=>{
    if (!isIntersecting) return;
    imBild.unobserve(b);
    const reihe = b.parentElement, weg = x=>{ x.remove(); if (!reihe.children.length) reihe.remove(); };  // Die Zeile „Quelle“ steht noch da
    folienBild(b.seite,1400).then(src=>b.append(E('img',{ src, alt:'' })),()=>b.append('Folie '+b.seite.n));  // bleibt stehen: Der Text rutscht nicht, und Antippen versucht es noch einmal
    pdf(b.seite.hash).then(p=>[...reihe.children].filter(x=>x.seite.hash===b.seite.hash && x.seite.n>p.numPages).forEach(weg),()=>{});
  }),{ rootMargin:'200px' });
  function folien(text, dateien) {
    for (const q of text.querySelectorAll('.teil-quelle:not(.teil-gefragt)')) {
      const l = seitenAus(q.textContent,dateien);
      if (!l.length) continue;
      const knoepfe = l.map(x=>Object.assign(E('button',{ type:'button', class:'folie', 'aria-label':`Folie ${x.n} vergrößern`,
        onclick:e=>{ const da = [...e.currentTarget.parentElement.children]; folieGross(da,da.indexOf(e.currentTarget)); } }),{ seite:x }));
      q.before(E('div',{ class:'folien', role:'group', 'aria-label':'Folien zu diesem Teil' },knoepfe));
      knoepfe.forEach(b=>imBild.observe(b));
    }
  }
  // Groß: am Handy zum Schieben mit dem Finger, am PC so breit wie das Fenster. „Zurück“ am Handy schließt sie
  let gross;
  function folieGross(knoepfe, i) {
    if (!gross) {
      gross = E('dialog',{ class:'folie-gross', 'aria-label':'Folie', onclose:()=>{ gross.nr = null; if (history.state?.folie) history.back(); } });
      document.body.append(gross);
      for (const e of ['popstate','hashchange']) addEventListener(e,()=>gross.open && gross.close());
    }
    const blatt = E('div',{ class:'blatt', tabindex:0 }), nummer = E('span',{ class:'meta', role:'status' });
    blatt.onclick = e => {  // erst die ganze Folie, ein Tipp holt die Stelle näher
      const bild = e.target.closest('img'), r = bild?.getBoundingClientRect();
      if (bild && blatt.classList.toggle('nah')) blatt.scrollTo((e.clientX-r.left)/r.width*bild.offsetWidth-blatt.clientWidth/2,(e.clientY-r.top)/r.height*bild.offsetHeight-blatt.clientHeight/2);
    };
    const zeige = j => {
      const b = knoepfe[j], nr = gross.nr = {}, klein = b.querySelector('img');
      i = j;
      blatt.classList.remove('nah');
      nummer.textContent = `Folie\u00a0${b.seite.n}`+(knoepfe.length>1 ? ` · ${j+1}\u00a0von\u00a0${knoepfe.length}` : ''); nummer.title = b.seite.name;
      vor.disabled = !j; weiter.disabled = j===knoepfe.length-1;
      if (document.activeElement?.disabled) blatt.focus();  // sonst sind am Ende der Reihe die Pfeiltasten tot
      const zeigen = src => { blatt.replaceChildren(E('img',{ src, alt:`Folie ${b.seite.n} aus ${b.seite.name}` })); blatt.scrollTo(0,0); };
      if (klein) zeigen(klein.src); else blatt.replaceChildren(E('p',{ class:'meta' },'Folie lädt …'));
      folienBild(b.seite,2600).then(src=>{ if (gross.nr===nr) { const { scrollLeft:x, scrollTop:y } = blatt; zeigen(src); blatt.scrollTo(x,y); } },
        ()=>{ if (gross.nr===nr && !klein) blatt.replaceChildren(E('p',{ class:'meta' },'Diese Folie lädt gerade nicht. Bist du online?')); });
    };
    const vor = btn('Vorige',()=>zeige(i-1)), weiter = btn('Nächste',()=>zeige(i+1));
    gross.onkeydown = e=>{ e.stopPropagation(); if (e.key==='ArrowLeft' && i) zeige(i-1); if (e.key==='ArrowRight' && i<knoepfe.length-1) zeige(i+1); };
    gross.replaceChildren(blatt,E('div',{ class:'fuss-reihe' },knoepfe.length>1 && [vor,weiter],nummer,btn('Schließen',()=>gross.close(),true)));
    zeige(i);
    const r = knoepfe[i].getBoundingClientRect();
    gross.style.transformOrigin = `${r.left+r.width/2}px ${r.top+r.height/2}px`;
    gross.showModal();
    history.pushState({ folie:1 },'');
  }

  // Suche und Erklärungen: Liegt das PDF im Konto, wird aus „Kapitel 7, Seite 3“ ein Knopf, der die Folie groß zeigt. l: [[Element, { f, datei, seite }], …]
  async function folieKnoepfe(l) {
    const da = await originale();
    for (const [e, { f, datei, seite }] of l) {
      const o = seite && da.find(o=>wohin(o.fach,o.datei)===f && o.datei.split('/').pop()===datei);
      if (!o) continue;
      const b = E('button',{ type:'button', class:e.className, onclick:()=>folieGross([b],0) },[...e.childNodes]);
      b.seite = { hash:o.hash, name:datei, n:seite };
      e.replaceWith(b);
    }
  }

  /* ---------- Fragen in der Ausgabe ---------- */
  // Kein Stück Text ist länger als 120 Wörter. Steht dort kein Bild und kein Beispiel, kommt abwechselnd eine Frage zu dem, was gerade da stand
  // (sie bringt selbst bis zu 34 Wörter mit), und ein Halt: Der Rest des Teils erscheint erst nach einem Tipp.
  const BRUCH = '.fw-frage, .lern-fuss, .bild, .folien, .bl-mitten, .bl-halt', FRAGE_MAX = 34, HOECHSTENS = 116;
  const beispielhaft = e => /^((zahlen|alltags|rechen)?beispiel|(ein|zum) beispiel|(angenommen|stell dir vor|nimm an)\b)/i.test(e.textContent.trim());
  // Einen Absatz am Satzende oder eine Liste zwischen zwei Punkten teilen, nach höchstens n Wörtern. Zurück kommt die hintere Hälfte.
  function trennen(e, n) {
    const hinten = e.cloneNode(false);
    if (e.matches('ul, ol')) {
      let k = 0;
      const i = [...e.children].findIndex(x=>(k+=woerter(x))>n);
      if (i<1) return null;
      if (e.matches('ol')) hinten.start = e.start+i;
      hinten.append(...[...e.children].slice(i));
    } else if (e.matches('p')) {
      const r = document.createRange();
      let ziel = null;
      for (const x of e.childNodes) for (const m of x.nodeType===3 ? x.data.matchAll(/(?<=[\p{Ll}\d)%“"]{2})(?<!bzw|vgl|Vgl|Abb|inkl|evtl|ggf|Nr|Kap|Tab)[.!?]\s+(?=[\p{Lu}„])/gu) : []) {
        r.setStart(e,0); r.setEnd(x,m.index+1);
        if (woerter(r.cloneContents())<=n) ziel = [x,m.index+m[0].length];
      }
      if (!ziel) return null;
      r.setStart(...ziel); r.setEndAfter(e.lastChild);
      hinten.append(r.extractContents());
    } else return null;
    e.after(hinten);
    return hinten;
  }
  // stelle(nr, gelesen, kommt): was dort hinkommt; null: ein Halt, den man schon weggetippt hat. danach: Wörter, die gleich folgen. erst: so viele vor der ersten Stelle
  function dazwischen(teil, stelle, danach = 0, erst = HOECHSTENS-FRAGE_MAX) {
    const bruch = e => e.matches(BRUCH) || beispielhaft(e);
    const folgt = e => { let s = '', w = 0; for (; e && w<HOECHSTENS; e = e.nextElementSibling) { s += ' '+e.textContent; w += woerter(e); } return s; };
    const bisBruch = e => { let w = 0; for (; e && !bruch(e); e = e.nextElementSibling) w += woerter(e); return e ? w : w+danach; };
    let n = 0, nr = 0, gelesen = '', e = teil.firstElementChild;
    while (e) {
      const w = woerter(e), platz = nr%2 ? HOECHSTENS : erst, davor = e.previousElementSibling;
      if (e.matches('summary, .lern-stand') || bruch(e)) n = 0;
      else if (n+w<=platz || n+bisBruch(e)<=HOECHSTENS) n += w;
      else if (!((n<35 || w>platz) && trennen(e,platz-n)) && n>8) {
        const titel = davor.matches('p') && /:\s*$/.test(davor.textContent) && woerter(davor)<9;  // „Typische Fehler:“ bleibt bei seiner Liste
        (titel ? davor : e).before(stelle(nr++,gelesen,folgt(titel ? davor : e)) || '');
        n = titel ? woerter(davor) : 0;
        continue;  // e kommt noch einmal dran, jetzt mit frischem Platz
      } else {
        e.after(stelle(nr++,gelesen+' '+e.textContent,folgt(e.nextElementSibling)) || '');
        n = 0;
      }
      if (!e.matches('summary, .lern-stand, .teil-quelle, .bl-mitten')) gelesen += ' '+e.textContent;  // Titel, Quelle und die Antworten einer Frage erklären nichts
      e = e.nextElementSibling;
    }
    for (const h of [...teil.querySelectorAll(':scope > .bl-halt')].reverse()) {
      if (!h.nextElementSibling) { h.remove(); continue; }
      while (h.nextSibling) h.rest.append(h.nextSibling);
      h.after(h.rest);
    }
  }
  const GEFRAGT = new WeakMap();  // je Ausgabe: Beim Neuzeichnen bleiben es dieselben Fragen, samt Antwort, und Weggetipptes bleibt offen
  // Oben die erste Frage, zwischen langen Stellen kurze, am Ende, was geschafft ist und wie es weitergeht. „Üben“ (…/test) steht allein da;
  // die Ausgabe bleibt dabei im DOM: Angefangene Antworten gehen nicht verloren.
  let endeZeigen = null;
  function wege(f, a, sektion, dateien) {
    const t = teile(a), fragen = aufgaben(f,a), text = sektion.querySelector('.artikel > .text'), lang = [...text.querySelectorAll(':scope > .lernteil')];
    const dazu = l => folien(text,l.filter(o=>wohin(o.fach,o.datei)===f));
    if (dateien.then) dateien.then(dazu); else dazu(dateien);  // beim ersten Mal kommt die Liste etwas nach dem Text
    const schon = GEFRAGT.get(a) || GEFRAGT.set(a,{ stellen:new Map(), genutzt:new Set(), offen:new Set() }).get(a), { stellen:orte, genutzt, offen } = schon;
    const roh = s => /[∫^_\\]/.test(s.replace(/\\\([\s\S]*?\\\)|\$[^$]*\$/g,''));  // eine Formel als Text liest niemand
    const kurz = fragen.filter(q=>q.wahl && !genutzt.has(q.id) && q.frage.length<260 && woerter(E('p',{},q.frage))<=FRAGE_MAX && !roh(q.frage));
    const schwer = q => Number(q.frage.split(LUECKE).length>2)+Number(q.frage.includes('='));  // zwei Lücken oder eine Gleichung: nur, wenn sonst nichts passt
    const nennt = (s, q) => s.toLowerCase().includes(q.antwort.toLowerCase());
    const passend = (l, gelesen, kommt = '') => l.filter(q=>!genutzt.has(q.id) && rang(q)<3 && (gelesen==null || q.art==='begriff' && nennt(gelesen,q)) && !nennt(kommt,q)).sort((x,y)=>rang(x)-rang(y) || schwer(x)-schwer(y) || x.frage.length-y.frage.length)[0];
    const stelle = (ort, waehle, klasse, folge) => {
      if (!orte.has(ort)) {
        const q = waehle(), k = q && E('aside',{ class:'bl-probe '+klasse, 'aria-label':'Kurze Frage' });
        if (!q) return null;
        genutzt.add(q.id);
        runde(k,[q],{ kompakt:true, leise:true, folge });
        orte.set(ort,k);
      }
      return orte.get(ort);
    };
    const halt = (ort, leise) => {
      if (offen.has(ort)) return null;
      const weg = () => { offen.add(ort); k.remove(); };
      const k = E('p',{ class:'bl-halt' },E('button',{ type:'button', class:leise ? 'bl-textknopf' : 'knopf', onclick:()=>{ weg(); rest.hidden = false; rest.classList.add('frisch'); rest.focus({ preventScroll:true }); } },'Weiterlesen'));
      const rest = k.rest = E('div',{ class:'bl-rest', hidden:'until-found', tabindex:-1, onbeforematch:weg });  // die Suche im Browser findet auch, was noch zu ist
      return k;
    };
    const dran = () => lang.findIndex(d=>!d.classList.contains('fertig'));
    const weiterBei = i => btn(i<0 ? 'Weiterlesen' : `Weiter bei Teil ${i+1}`,()=>{
      const ziel = lang[i] || $('teil-ueberblick');
      if (lang[i]) lang[i].open = true;
      ziel.scrollIntoView({ block:'start', behavior:reduziert() ? 'instant' : 'smooth' });
      mitFokus(ziel);
    },true);
    // Der Kasten zeigt zuerst ein, zwei Punkte: So steht die Frage dazu schon auf dem ersten Bildschirm. Passt dazu keine oder steht sie am PC daneben, zeigt er mehr
    const kern = sektion.querySelector('.kern'), kasten = kern?.querySelector('.wichtig'), punkte = [...kasten?.querySelectorAll('li') || []];
    const bis = max => { let w = 2; return punkte.filter((x,i)=>(w+=woerter(x))<=max || !i).map(x=>x.textContent).join(' '); };
    const mass = schon.mass ??= [kern?.clientWidth>=1040 ? HOECHSTENS-FRAGE_MAX : 45,HOECHSTENS-FRAGE_MAX].find(m=>passend(kurz,bis(m))) || 45;
    const oben = stelle('oben',()=>passend(kurz,bis(mass)) || passend(kurz,kern?.textContent || '') || passend(kurz.filter(q=>q.art==='beispiel')) || passend(kurz.filter(q=>!q.i)),'bl-oben',
      ()=>weiterBei(lang.some(d=>d.open) ? lang.findIndex(d=>d.open) : dran()));
    if (oben) kern ? kern.firstChild.append(oben) : sektion.querySelector('.ausgabe-kopf').after(oben);  // am PC steht sie neben „Das Wichtigste“
    (lang.length ? lang : [text]).forEach((teil,i)=>{
      dazwischen(teil,(nr,gelesen,kommt)=>nr%2===0 && stelle(i+'.'+nr,()=>passend(kurz,gelesen,kommt) || passend(kurz.filter(q=>q.art==='begriff' && q.i<i),null,kommt),'bl-mitten',()=>null) || halt(i+'.'+nr));
    });
    if (kasten) {
      const erst = Math.max(mass,woerter(punkte[0] || kasten.firstElementChild)+3);
      dazwischen(kasten,nr=>halt('kern.'+nr,true),HOECHSTENS-erst,erst);
      for (const h of kasten.querySelectorAll('.bl-halt')) {
        const n = h.rest.querySelectorAll('li').length;
        if (n) h.firstChild.textContent = n===1 ? 'Noch ein Punkt' : `Noch ${n} Punkte`;
      }
    }

    // Übungen: dieselbe Antwort wie bei jeder Frage, dann geht die nächste auf
    const rechnen = fragen.filter(q=>q.art==='aufgabe'), blaetter = [...sektion.querySelectorAll('#teil-uebungen .aufgabe')];
    blaetter.filter(x=>x.querySelector('.loesung')).forEach((blatt,j)=>{
      const q = rechnen[j], info = E('span',{ class:'meta', role:'status' });
      if (!q) return;
      blatt.classList.toggle('fertig',!!stand.daten?.[q.id]?.gut);
      const wert = gut => {
        werten(q,gut,false,info);
        reihe.replaceChildren(info);
        blatt.classList.toggle('fertig',gut); blatt.classList.toggle('frisch',gut);
        const n = blaetter[blaetter.indexOf(blatt)+1];
        if (gut) { blatt.open = false; if (n) n.open = true; blatt.scrollIntoView({ block:'start' }); }
        mitFokus(gut ? n || blatt : reihe);
      };
      const reihe = row(btn('Nochmal üben',()=>wert(false)),btn('Konnte ich',()=>wert(true),true));
      const l = blatt.querySelector('.loesung'); l.insertBefore(reihe,l.querySelector(':scope > .stimmt-nicht'));
    });

    const block = E('section',{ class:'bl-weg', hidden:true }), inhalt = E('div',{ class:'bl-inhalt' });
    block.append(inhalt);
    sektion.querySelector('.ausgabe-kopf').after(block);
    let training, geuebt;
    const ueben = an => {
      const i = Math.max(0,lang.findIndex(d=>d.open));
      if (an && (!training || (geuebt ?? i)!==i)) inhalt.replaceChildren(training = trainieren(i));
      block.hidden = !an;
      if (!an && lang[geuebt]) lang.forEach((d,j)=>d.open=j===geuebt);
      history.replaceState(history.state,'','#/'+enc(f)+'/'+a.datum+(an ? '/test' : '')); ort = location.hash;  // Zeichnet die Seite neu, bleibt man, wo man ist
      const ziel = an ? block : lang[geuebt ?? i] || text;
      ziel.scrollIntoView({ block:'start', behavior:'instant' });
      mitFokus(ziel);
    };
    function trainieren(i) {
      const sortiert = [...fragen].sort((x,y)=>Number(y.i===i)-Number(x.i===i) || rang(x)-rang(y) || Number(x.art==='begriff')-Number(y.art==='begriff'));
      const alle = [...sortiert,...stellen(f).filter(q=>q.tag.slice(0,10)===a.datum)], r = E('article',{ class:'bl-training' });
      const zurueck = ()=>row(btn('Zurück zur Ausgabe',()=>ueben(false)),link('Zur Prüfung','#/pruefung/'+enc(f)));
      // Zehn auf einmal wie bei den Karten: Vor „1 von 45“ macht man zu
      const los = ab => { const bis = alle.length-ab<13 ? alle.length : ab+10, noch = alle.length-bis; runde(r,alle.slice(ab,bis),{ wechsel:q=>{ geuebt = q.i ?? geuebt; }, abbruch:zurueck, ende:()=>{ location.hash='#/'; },
        danach:noch>0 && btn(noch<13 ? 'Die letzten '+noch : 'Zehn weitere',()=>los(bis),true) }); };
      if (alle.length) los(0);
      else r.append(E('h2',{},'Welche drei Dinge sind dir geblieben?'),E('p',{},'Erklär sie kurz in eigenen Worten und vergleiche dann mit „Das Wichtigste“.'),zurueck());
      return r;
    }

    // Das Ende der Ausgabe: der Stempel, sobald alles verstanden ist, und die nächste ungelesene Vorlesung
    const ende = E('section',{ class:'bl-ende' });
    let zahl = null;
    endeZeigen = () => {
      const danach = naechste(f), voll = zahl && zahl.n===zahl.alle, i = dran();
      ende.replaceChildren(...[voll && E('p',{ class:'bl-stempel', 'aria-hidden':'true' },'Verstanden'),
        zahl?.n>0 && E('h2',{},voll ? 'Alle '+zahl.alle+' Teile verstanden' : zahl.n+' von '+zahl.alle+' Teilen verstanden'),
        row(i>=0 ? weiterBei(i)
          : danach && link('Weiter mit '+danach,'#/'+enc(danach)+'/'+R[danach].ausgaben[0].datum,true),btn('Diese Vorlesung üben',()=>ueben(true)))].filter(Boolean));
    };
    const fertig = lernStand(f,a.datum).filter(i=>i<lang.length).length;
    if (lang.length) zahl = { n:fertig, alle:lang.length };
    text.addEventListener('lernstand',e=>{ zahl = e.detail; ende.classList.toggle('frisch',zahl.n===zahl.alle); endeZeigen(); });
    endeZeigen();
    $('teil-ueberblick').after(ende);
    if (location.hash.split('/')[3]==='test') ueben(true);
  }

  // Termine aus den Unterlagen, dem Kalender und dem Notentracker. Alle Angaben gelten in Ortszeit.
  const vorbei = t => t.datum<HEUTE || (t.datum===HEUTE && t.zeit && t.zeit<=new Date().toTimeString().slice(0,5));
  function termine() {
    const ausgaben = kommende().filter(t=>FRISTEN.has(t.art) && !merk(fristSchluessel(t)));
    const kalender = (KAL||[]).flatMap(k=>k.termine).map(t=>({...t,fach:lvFach(t)})).filter(t=>R[t.fach] && tageBis(t.datum)<=14 &&
      /\b(?:klausur|prüfung|zwischenprüfung|abschlussprüfung|test|[vV][oO]-prüfung)\b/i.test(t.lv || t.titel))
      .map(t=>({...t, art:'Test', titel:t.titel||t.lv}));
    const alle = [...briefAnlaesse(14).map(t=>({...t,art:'Test',titel:t.was})),...ausgaben,...kalender];
    return alle.filter(t=>!vorbei(t)).sort((a,b)=>(a.datum+(a.zeit||'99')).localeCompare(b.datum+(b.zeit||'99')))
      .filter((t,i,l)=>i===l.findIndex(x=>x.fach===t.fach && x.datum===t.datum && x.art===t.art && x.zeit===t.zeit));
  }
  function plan(recent,termine) {
    const pruefung = termine.find(t=>t.art==='Test' && tageBis(t.datum)<=7);
    const live = recent.find(x=>x.laufend);
    const offen = stellen().filter(heuteDran).filter(ohneFertige);
    const fehler = liste().filter(x=>x.art!=='heft' && !x.gut && ohneFertige(x) && R[x.fach]?.ausgaben.some(a=>a.datum===x.tag))
      .sort((a,b)=>b.zeit-a.zeit);
    const lesen = recent.filter(x=>x.da && R[x.fach]);
    const naechste = lesen.find(x=>{
      const a = R[x.fach]?.cache[x.da];
      return a && teile(a).some(t=>!lernStand(x.fach,x.da).includes(t.i));
    }) || lesen[0];
    const besonders = pruefung && tageBis(pruefung.datum)<=2;
    const fach = (besonders && pruefung.fach) || live?.fach || offen[0]?.fach || fehler[0]?.fach || pruefung?.fach || naechste?.fach || recent[0]?.fach;
    const heft = offen.find(x=>x.fach===fach);
    const fehlerfach = fehler.find(x=>x.fach===fach);
    const einheit = live?.fach===fach && live || lesen.find(x=>x.fach===fach && x.da===fehlerfach?.tag) ||
      lesen.find(x=>x.fach===fach && naechste===x) || lesen.find(x=>x.fach===fach);
    const tag = fehlerfach?.tag || einheit?.da || aktuell(fach)?.datum;
    return { fach, tag, heft, einheit, fehler:fehlerfach, live:!besonders && live, pruefung:pruefung?.fach===fach ? pruefung : null };
  }
  // Unter dem Stapel (#/karten): was du dir im Heft markiert hast, zum Ansehen, einzeln Üben und Wegnehmen
  function stellenListe(fach, ueben, neu) {
    const alle = stellen(fach);
    return alle.length > 0 && E('details',{ class:'liste' },E('summary',{},'Deine markierten Stellen',E('span',{ class:'meta' },String(alle.length))),
      alle.length > 1 && row(btn('Alle üben',() => ueben(alle))),
      alle.map(q => E('div',{ class:'bl-stelle' },meta(q.fach+' · '+kurz(q.tag.slice(0,10))+' · Seite '+q.seite),ausschnitt(q),text(q.frage),
        row(btn('Üben',() => ueben([q])),link('Ins Heft','#/notizen/'+enc(q.fach)+'/'+q.tag+'//'+q.id),btn('Entfernen',async () => {
          try { await entfernen(q.id); neu(); }
          catch { status('Entfernen fehlgeschlagen. Prüfe deine Verbindung.',true); }
        })))));
  }
  const zumTippen = (f, a) => aufgaben(f,a).filter(q => q.art === 'begriff');  // „Auf Zeit“: der Begriff zu seiner Erklärung
  const OEFFNEN = 'Die nächste Ausgabe entsteht, sobald du diese geöffnet hast.';
  function empfehlung({ fach }, ort, d) {  // noch keine einzige Ausgabe: der eine Schritt zur ersten
    const ps=d.ps?.includes(fach)||d.uebung?.includes(fach);
    if (!fach || ps || !hatMaterial(fach)) return;
    const laeuft=R[fach]?.druckt || d.liste.some(x=>x.fach===fach && !x.haelt && ['wartet','laeuft'].includes(x.job));
    ort.append(E('section',{class:'t-next bl-jetzt'},E('h2',{},fach+' vorbereiten'),
      E('p',{},laeuft ? 'Die Zusammenfassung entsteht. Du kannst schon die Folien öffnen.' : ICH && !ICH.bestaetigt ? 'Deine Unterlagen sind da. Sobald deine E-Mail-Adresse bestätigt ist, geht es hier weiter.' : 'Die KI macht aus deinen Unterlagen eine Erklärung und Fragen zum Üben.'),
      laeuft ? link('Stand ansehen','#/'+enc(fach),true) : ICH && !ICH.bestaetigt ? link('Bis dahin: Beispiel lesen','#/beispiel') : btn('Erste Ausgabe erstellen',()=>{ location.hash='#/'+enc(fach); drucke(fach); },true)));  // dort sieht man, wie weit sie ist und woran es hakt
  }
  function blitz(p,wrap,aktiv,fertig,leise) {
    const a = R[p.fach]?.cache[p.tag];
    // Zuerst, was du dir selbst markiert hast und heute dran ist, dann Fragen zum Antippen: Eine Antwort ist ein Tipp
    const direkt = [...stellen().filter(heuteDran).filter(ohneFertige), ...a ? aufgaben(p.fach,a).sort((a,b)=>Number(rang(a)===3)-Number(rang(b)===3) || Number(!!b.wahl)-Number(!!a.wahl) || rang(a)-rang(b)) : []];
    if (direkt.length) {
      runde(wrap,direkt.slice(0,3),{ ende:fertig, aktiv, kompakt:true, leise, danach:link('Weiter üben','#/karten',!leise) });  // am Handy führt sonst nur „Mehr“ zum Stapel
      return;
    }
    const ids = Object.keys(faelle).filter(id=>!p.fach || p.fach.startsWith(faelle[id].fach));
    if (!ids.length) {
      wrap.replaceChildren(E('h2',{},'Nur eine Frage'),link('Beispiel ausprobieren','#/runde/umsatz'));
      return;
    }
    let i = 0;
    const go = () => fall(wrap,ids[i%ids.length],()=>{i++;go();},aktiv);
    go();
  }
  return { OEFFNEN, teile, lesedauer, originale, folieKnoepfe, sichern, ende:() => endeZeigen?.(), einstieg, beispiel, waehlen, rein, woher, leer:v => Object.hasOwn(LEER_SATZ,v) && leer, zwischendurch, hochladen, neueFolien, bestaetigt, schreiben, merken, wege, stand, termine, plan, empfehlung, stellen, stellenListe, planVon, stelleAntwort, ausschnitt, luecken, zumTippen, heuteDran, blitz, wichtigstes };
})();
