// Gemeinsame Übungen und private Lernwege der Beta. Der öffentliche Link enthält nie Kontodaten.
const BetaLernen = (() => {
  const E = el, enc = encodeURIComponent;
  const btn = (label, fn, voll = false) => E('button', { type:'button', class:'knopf' + (voll ? ' voll' : ''), onclick:fn }, label);
  const link = (label, href, voll = false) => E('a', { class:'knopf' + (voll ? ' voll' : ''), href }, label);
  const row = (...kinder) => E('div', { class:'knopfreihe bl-reihe' }, ...kinder);
  const meta = text => E('p', { class:'meta' }, text);
  const text = s => markdown(E('div', { class:'text' }), s, false, true);
  const reduziert = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function zeigen(k) {
    k.tabIndex = -1;
    k.focus({ preventScroll:true });
    if (k.getBoundingClientRect().bottom > innerHeight - 55 || k.getBoundingClientRect().top < 0)
      k.scrollIntoView({ block:'nearest', behavior:reduziert() ? 'instant' : 'smooth' });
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
      const titel = gut ? 'Genau!' : i < 0 ? 'So geht’s' : 'Fast. Schau mal.';
      const erg = E('div',{ class:'bl-loesung', role:'status' }, E('strong',{}, titel, ' ', q.wahl[q.richtig]),
        rechnung(q),
        E('p',{},q.erklaerung),meta(q.thema));
      optionen.remove();
      stelle.replaceChildren(erg, row(btn('Noch eine ausprobieren',weiter,true)),
        E('details',{class:'bl-teilen'},E('summary',{},'Diese Aufgabe teilen'),teilen(id)));
      zeigen(erg);
      geloest?.(q,gut);
    }
    optionen.append(...q.wahl.map((w,i) => btn(w,()=>antwort(i))),btn('Keine Ahnung',()=>antwort(-1)));
    wrap.replaceChildren(meta(q.fach + (id.startsWith('e-') ? ' · ungeprüft' : ' · Beispiel')),E('h2',{},q.frage.replace(/(\d) %/g,'$1\u00a0%')),optionen,stelle);
  }
  function einstieg(id) {
    const ort = $('start');
    if (ort.querySelector('.bl-gast') && ort.dataset.runde === id) return;
    ort.dataset.runde = id;
    document.title = 'Nur eine Frage – Lernhelfer';
    const karte = E('section',{ class:'bl-gast', 'aria-label':'Aufgabe' });
    const ids = Object.keys(faelle);
    id ||= ids[0];
    const weiter = () => { location.hash = '#/runde/' + ids[(ids.indexOf(id)+1)%ids.length]; };
    fall(karte,id,weiter);
    ort.replaceChildren(E('header',{ class:'ausgabe-kopf' },E('h1',{},'Nur eine ',E('mark',{},'Frage')),
      link(ICH ? 'Mein Tag' : 'Anmelden',ICH ? '#/' : '#/einstellungen')),
      karte, E('section',{ class:'bl-weiter' },E('h2',{},'Mit deinen Vorlesungen weiterlernen'),
        E('p',{},'Hol eine verpasste VO nach oder lass dir eine Stelle auf deinen Folien erklären.'),
        link(ICH ? 'Zu meinen Fächern' : 'Mit eigenen Folien lernen',ICH ? '#/' : '#/einstellungen',true)),
      schreiben(),E('p',{ class:'meta' },E('a',{href:'#/recht'},'Datenschutz und Impressum')));
  }


  // Private Fragen im normalen Kontospeicher. Beim Parallelbetrieb gewinnt je Stelle die letzte Änderung.
  const stand = datei('lernstellen.json', () => ({}), (hier, dort) => {
    for (const [id,x] of Object.entries(dort)) if (x.zeit > (hier[id]?.zeit || 0)) hier[id] = x;
  });
  const liste = () => Object.values(stand.daten || {}).filter(x => x && !x.weg);
  const stellen = f => liste().filter(x => x.art === 'heft' && (!f || x.fach === f))
    .sort((a,b) => Number(!!a.gut)-Number(!!b.gut) || a.faellig.localeCompare(b.faellig) || b.zeit-a.zeit);
  const heuteDran = x => x.faellig <= HEUTE;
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
        ort.replaceChildren('Morgen auf „Mein Tag“. ',btn('Entfernen',async () => {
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
      const [frage, antwort] = s.split(/^####\s+Lösung\s*$/mi);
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
    const begriffe = (a.begriffe || []).filter(b=>b.begriff && b.definition);
    for (const b of begriffe) {
      const m = t.find(y=>(y.titel+' '+y.inhalt).toLowerCase().includes(b.begriff.toLowerCase()));
      const andere = [...new Set(begriffe.map(v=>v.begriff))].filter(v=>v!==b.begriff).slice(0,2);
      if (!andere.length) continue;
      const pos = (fragen.length + b.begriff.length) % (andere.length+1);
      andere.splice(pos,0,b.begriff);
      fragen.push({ frage:b.definition, antwort:b.begriff, wahl:andere, i:m?.i, titel:b.begriff, art:'begriff' });
    }
    return fragen.map(q=>({...q, fach, tag:a.datum, id:frageId(fach,a,q)}));
  }
  // Nur eine kompakte Kennung in der Lernstandsdatei, auch bei mehrseitigen Lösungswegen.
  function frageId(fach,a,q) {
    let h=2166136261, k=5381;
    for (const c of JSON.stringify([fach,a.datum,q.art,q.frage,q.antwort])) {
      h=Math.imul(h^c.codePointAt(0),16777619);
      k=Math.imul(k,33)^c.codePointAt(0);
    }
    return 'vo-'+(h>>>0).toString(36)+'-'+(k>>>0).toString(36);
  }
  function rang(x) {
    const alt = stand.daten?.[x.id];
    return !alt ? 1 : !alt.gut ? 0 : heuteDran(alt) ? 2 : 3;
  }
  const ziel = (f,tag,modus,i=0) => '#/'+enc(f)+'/'+tag+'/'+modus+'/'+i;
  function ausschnitt(q) {
    if (q.art!=='heft') return null;
    const img=E('img',{ class:'bl-bild', alt:'Deine Markierung auf Seite '+q.seite });
    const sichtbar=new IntersectionObserver(async eintraege=>{
      if (!eintraege.some(e=>e.isIntersecting)) return;
      sichtbar.disconnect();
      try {
        const bild=await gh(bildPfad(q.id),{roh:false});
        if (bild) img.src='data:image/jpeg;base64,'+bild.content;
        else img.remove();
      } catch { img.alt='Ausschnitt gerade nicht verfügbar'; }
    },{rootMargin:'200px'});
    sichtbar.observe(img);
    return img;
  }

  // Nur der erste Versuch zählt für die Tagesstatistik. Selbsteinschätzungen bleiben getrennt.
  async function werten(q, gut, direkt, hinweis) {
    const x = q.art === 'heft' ? q : { id:q.id, art:q.art, fach:q.fach, tag:q.tag, i:q.i };
    try {
      await sichern({...x, gut, faellig:plusTage(gut ? 3 : 1), tagAntwort:HEUTE, direkt});
      await api('uni-antwort', direkt ? {art:'frage', fach:q.fach, frage:q.frage, antwort:q.antwort, gut} : {art:'teil'});
      if (direkt && gut && $('tag-anzahl')) {
        const d=await api('mein-tag');
        if ($('tag-anzahl')) $('tag-anzahl').textContent=String(d.fragen.heute.filter(x=>x.gut).length);
      }
      hinweis.textContent = gut ? 'In drei Tagen wiederholen.' : 'Morgen nochmal auf „Mein Tag“.';
    } catch { hinweis.textContent = 'Speichern fehlgeschlagen. Prüfe deine Verbindung.'; }
  }
  function runde(wrap, fragen, { ende, wechsel, abbruch, aktiv, danach, kompakt=false } = {}) {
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
      const kopf = q.art === 'heft' ? 'Aus deiner Mitschrift' : q.fall ? 'Was denkst du?' : q.wahl ? 'Welcher Begriff passt?' : q.titel;
      const info = E('span',{ class:'meta', role:'status' });
      const naechste = () => { n++; frage(); };
      let bewertet = false;
      function wert(ok) {
        if (bewertet) return;
        bewertet = true;
        if (ok) { gut++; if (q.wahl) direkt++; }
        werten(q,ok,!!q.wahl,info);
        const weiter = btn(n+1===fragen.length ? 'Runde abschließen' : 'Nächste Frage',naechste,true);
        aktionen.replaceChildren(weiter,info);
        zeigen(weiter);
      }
      const aktionen = row();
      function aufloesen(wahl) {
        aktiv?.();
        if (selbst) selbst.readOnly = true;
        const loesung = E('div',{ class:'bl-loesung', role:'status' },
          E('strong',{},q.wahl ? wahl === q.antwort ? 'Genau!' : 'Die richtige Antwort' : 'Zum Vergleichen'),text(q.antwort),rechnung(q),
          q.erklaerung && text(q.erklaerung));
        unten.replaceChildren(loesung,aktionen);
        if (q.fall) unten.append(E('details',{class:'bl-teilen'},E('summary',{},'Beispiel teilen'),teilen(q.fall)));
        if (q.wahl) wert(wahl===q.antwort);
        else aktionen.append(btn('Nochmal üben',()=>wert(false)),btn('Konnte ich',()=>wert(true),true));
        zeigen(loesung);
      }
      if (q.wahl) unten.append(E('div',{class:'bl-optionen'},q.wahl.map(w=>btn(w,()=>aufloesen(w))),btn('Keine Ahnung',()=>aufloesen(null))));
      else unten.append(row(btn('Lösung zeigen',()=>aufloesen(null),true), q.art==='heft' && btn('Hinweis',e=>e.currentTarget.replaceWith(text(q.erklaerung)))));
      wrap.replaceChildren(...[meta(q.fach+(q.fall?' · Beispiel':'')+' · '+(n+1)+' von '+fragen.length),E('h2',{},kopf),ausschnitt(q),text(q.frage),
        selbst && E('details',{ ontoggle:e=>{if(e.target.open) aktiv?.();} }, E('summary',{},'Antwort aufschreiben'),selbst),
        unten, abbruch?.(q)].filter(Boolean));
      if (n>0 && !kompakt) zeigen(wrap);
    };
    frage();
  }


  // Die lange Fassung bleibt im DOM. Beim Wechsel bleiben auch angefangene Antworten und der Abschnitt erhalten.
  function tempo(f, a, sektion, sprung) {
    const [,,,wunsch,nr] = location.hash.split('/');
    const t = teile(a), fragen = aufgaben(f,a), key = 'weg:'+ICH.id+':'+f+':'+a.datum;
    const offen = t.find(x=>!lernStand(f,a.datum).includes(x.i));
    const alt = liesJson(key);
    let i = t[sprung]?.i ?? t[Number(nr)]?.i ?? t[alt?.i]?.i ?? offen?.i ?? 0;
    const lang = [...sektion.querySelectorAll('.artikel .lernteil')];
    const inhalt = E('div',{ class:'bl-inhalt' });
    const menue = E('div',{ class:'bl-tempo', role:'group', 'aria-label':'Lernweg wählen' });
    const block = E('section',{ class:'bl-weg' },menue,inhalt);
    const modi = { kurz:'Ich hab 2 Minuten', ganz:'Ich war nicht da', test:'Ich muss das können' };
    const knoepfe = Object.entries(modi).map(([m,name])=>btn(name,()=>wechsel(m,true)));
    menue.append(...knoepfe);
    sektion.querySelector('.ausgabe-kopf')?.after(block);
    // Die VO-Wahl bleibt bei allen drei Geschwindigkeiten erreichbar.
    const vos = sektion.querySelector('.fu-vos');
    if (vos) block.before(vos);
    const merke = () => merk(key,JSON.stringify({i}));
    let modus, letzteRunde = null, letzteFrage;
    const bezug = x => 'Teil '+(x.i+1)+' von '+t.length;
    const weiter = (m,j) => { wechsel(m,true,j); };
    function kurz() {
      const z = abschnitt(a,'zusammenfassung');
      const kern = z.split(/^### /m)[0].split(/\*\*Das Wichtigste:?\*\*/i)[1] || '';
      const liste = [...kern.matchAll(/^\s*[-*]\s+(.+)$/gm)].slice(0,3).map(m=>({satz:m[1]}));
      const frei = t.map(x=>x.inhalt.replace(/^\*?(?:Quelle|Gefragt in):.*$/gmi,'').replace(/```[\s\S]*?```/g,'')
        .split(/\n\n|(?<=[.!?])\s+(?=[A-ZÄÖÜ])/).map(y=>y.trim().replace(/^[-*] /,'')).filter(y=>y.length>12&&!y.startsWith('####')));
      for (let j=0;j<3 && liste.length<3;j++) for (const x of t) {
        const satz=frei[x.i][j];
        if (satz && liste.length<3 && !liste.some(p=>p.satz===satz)) liste.push({satz,i:x.i});
      }
      if (!liste.length) liste.push({satz:a.schlagzeile || 'Für diese Einheit liegt noch keine Kurzfassung vor.'});
      return E('article',{ class:'bl-kurz' },E('h2',{},'Das Wichtigste'),E('ol',{},liste.map(p=>E('li',{},text(p.satz),
        p.i!=null && lang[p.i] && btn('Genauer erklären',()=>weiter('ganz',p.i))))),
        t[i] && meta('Weiter bei „'+t[i].titel+'“'),
        row(btn('Weiterlesen',()=>wechsel('ganz',true)),btn('Mich testen',()=>wechsel('test',true),true)));
    }
    function gefuehrt() {
      const x = t[i];
      if (!x) return kurz();
      const lehrteil = E('article',{ class:'bl-lesen' },meta(bezug(x)),E('h2',{},x.titel),text(x.inhalt));
      const passend = fragen.filter(q=>q.i===i);
      const danach = t[i+1] && link('Nächster Teil',ziel(f,a.datum,'los',i+1),true);
      const probe = E('div',{class:'bl-probe'});
      const folge = t.slice(i+1,i+3);
      const los = btn('Jetzt ausprobieren',()=>{
        los.remove();
        runde(probe,(passend.length ? passend : fragen).slice(0,3),{ danach, ende:()=>{location.hash='#/';}, wechsel:q=>{i=q.i??i;merke();} });
        zeigen(probe);
      },true);
      return E('div',{},lehrteil,
        row(fragen.length ? los : danach,btn('Ganze VO lesen',()=>wechsel('ganz',true))),probe,
        folge.length ? meta('Danach · '+folge.map(y=>y.titel).join(' · ')) : null);
    }
    function training() {
      const heft = stellen(f).filter(q=>q.tag.slice(0,10)===a.datum);
      const sortiert = [...fragen].sort((a,b)=>Number(b.i===i)-Number(a.i===i) || rang(a)-rang(b) ||
        Number(a.art==='begriff')-Number(b.art==='begriff'));
      const r = E('article',{class:'bl-training'});
      const alle = [...sortiert,...heft];
      if (alle.length) runde(r,alle,{
        wechsel:q=>{ i=q.i??i; letzteFrage=q; merke(); },
        abbruch:()=>row(btn('Zum Lernstoff',()=>wechsel('ganz',true)),link('Prüfungstraining','#/pruefung/'+enc(f))),
        ende:()=>{ location.hash='#/'; }
      });
      else r.append(E('h2',{},'Welche drei Dinge sind dir geblieben?'),
        E('p',{},'Erklär sie kurz in eigenen Worten und vergleiche dann mit der Kurzfassung.'),
        row(btn('Vergleichen',()=>wechsel('kurz',true)),link('Prüfungstraining','#/pruefung/'+enc(f),true)));
      return r;
    }
    function wechsel(m,scroll,teil) {
      if (teil!=null) i=teil;
      modus=m;
      block.dataset.modus=m;
      knoepfe.forEach((b,j)=>b.setAttribute('aria-pressed',String(Object.keys(modi)[j]===m)));
      inhalt.replaceChildren();
      if (m==='ganz') {
        if (lang[i]) {
          lang.forEach((d,j)=>d.open=j===i);
          inhalt.append(row(btn('Zu „'+t[i].titel+'“',()=>lang[i].scrollIntoView({block:'start'})),
            btn('Diesen Teil üben',()=>wechsel('test',true))));
        }
      } else if (m==='test') {
        if (!letzteRunde || (letzteFrage?.i!=null && letzteFrage.i!==i)) letzteRunde=training();
        inhalt.append(letzteRunde);
      } else inhalt.append(m==='los' ? gefuehrt() : kurz());
      netzMarkieren(inhalt);
      merke();
      if (scroll) {
        const ziel = m==='ganz' && lang[i] ? lang[i] : block;
        ziel.scrollIntoView({ block:'start', behavior:'instant' });
      }
    }
    lang.forEach((d,j)=>{
      d.addEventListener('toggle',()=>{ if (d.open && modus==='ganz') {i=j;merke();} });
      d.querySelector('.lern-fuss')?.prepend(btn('Diesen Teil üben',()=>weiter('test',j)));
    });
    wechsel(wunsch==='los' || Object.hasOwn(modi,wunsch) ? wunsch : 'ganz',false);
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
    const offen = stellen().filter(heuteDran);
    const fehler = liste().filter(x=>x.art!=='heft' && !x.gut && R[x.fach]?.ausgaben.some(a=>a.datum===x.tag))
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
  function heftRunde(wrap, fragen, aktiv, fertig) {
    aktiv();
    runde(wrap,fragen,{ ende:fertig, abbruch:q=>row(link('Ins Heft','#/notizen/'+enc(q.fach)+'/'+q.tag+'//'+q.id),btn('Beenden',fertig)) });
    zeigen(wrap);
  }
  function heftListe(ort, aktiv, fertig, fach) {
    const alle = stellen(fach);
    if (!alle.length) return;
    const kasten = E('section',{class:'bl-stellen'});
    const filter = E('select',{'aria-label':'Fach für die Wiederholung'},
      E('option',{value:''},'Alle Fächer'),[...new Set(alle.map(x=>x.fach))].map(f=>E('option',{value:f},f)));
    filter.value = fach || '';
    const angebot = E('div',{});
    function listeZeigen() {
      const gruppe = stellen(filter.value);
      const offen = gruppe.filter(heuteDran);
      const beginnen = a => heftRunde(kasten,a,aktiv,fertig);
      angebot.replaceChildren(meta(gruppe.length+' markiert · '+offen.length+' fällig'),
        row(offen.length ? btn('Fällige üben',()=>beginnen(offen),true) : null,btn('Alle wiederholen',()=>beginnen(gruppe),!offen.length)),
        E('details',{ontoggle:e=>{if(e.target.open) aktiv?.();}},E('summary',{},'Stellen ansehen'),gruppe.map(q=>
          E('div',{class:'bl-stelle'},meta(q.fach+' · '+kurz(q.tag.slice(0,10))+' · Seite '+q.seite),ausschnitt(q),text(q.frage),
            row(btn('Üben',()=>beginnen([q])),btn('Entfernen',async ()=>{
              try {await entfernen(q.id);fertig();}
              catch {status('Entfernen fehlgeschlagen. Prüfe deine Verbindung.',true);}
            }))))));
    }
    filter.onchange = ()=>{aktiv();listeZeigen();};
    listeZeigen();
    kasten.append(E('h2',{},'Deine Lasso-Stellen'),filter,angebot);
    ort.append(kasten);
  }
  const OEFFNEN = 'Die nächste Ausgabe entsteht, sobald du diese geöffnet hast.';
  function empfehlung(p, ort, aktiv, fertig, d) {
    const {fach,tag,heft,pruefung,live} = p;
    const a = R[fach]?.cache[tag];
    if (!fach || live) return;
    const ohneAusgabe=!heft && !a;
    const ps=d.ps?.includes(fach)||d.uebung?.includes(fach);
    if (ohneAusgabe && !pruefung && (ps||!hatMaterial(fach))) return;
    const grund = pruefung ? fach+' · '+(pruefung.titel||'Prüfung')+' '+wannText(pruefung) :
      fach+' · '+(heft ? 'Aus deiner Mitschrift' : tag ? kurz(tag) : 'Deine Unterlagen sind da');
    const k = E('section',{class:'t-first bl-jetzt'},meta(grund));
    if (heft) {
      const gruppe = stellen(fach).filter(heuteDran);
      k.append(E('h2',{},'Kannst du’s jetzt alleine?'),ausschnitt(heft),text(heft.frage),
        row(btn('Ausprobieren',()=>heftRunde(k,gruppe,aktiv,fertig),true),btn('Nochmal erklären',e=>{
          aktiv(); e.currentTarget.replaceWith(text(heft.erklaerung));
        })));
    } else if (a) {
      const t = teile(a), fragen=aufgaben(fach,a);
      const falsch = fragen.find(x=>x.id===p.fehler?.id);
      const x = t[falsch?.i] || t.find(y=>!lernStand(fach,tag).includes(y.i) && !fragen.some(q=>q.i===y.i && q.art==='check' && stand.daten?.[q.id]?.gut)) || t[0];
      const i = x?.i || 0;
      const n = Math.min(3,fragen.filter(q=>q.i===i).length || fragen.length);
      const min = Math.max(1,Math.ceil((x?.inhalt||'').split(/\s+/).length/160)+n);
      k.append(E('h2',{},falsch?.titel || x?.titel || a.schlagzeile || fach+' wiederholen'),
        E('p',{},falsch ? 'Hier bist du zuletzt hängen geblieben. Versuch es noch einmal.' :
          'Eine Erklärung'+(n ? ' und '+(n===1?'eine Frage':n+' Fragen') : '')+' · ca. '+min+' Min.'),
        row(link('Einfach anfangen',ziel(fach,tag,falsch?'test':'los',i),true),link('Kurzfassung',ziel(fach,tag,'kurz',i))));
      if (d.liste.some(x=>x.fach===fach && x.da===tag && x.oeffnen)) k.append(meta(OEFFNEN));
      if (t[i+1]) k.append(meta('Danach · '+t.slice(i+1,i+3).map(u=>u.titel).join(' · ')));
    } else {
      const laeuft=R[fach]?.druckt || d.liste.some(x=>x.fach===fach && !x.haelt && ['wartet','laeuft'].includes(x.job));
      const bereit=R[fach] && !ps && hatMaterial(fach) && !laeuft;
      k.append(E('h2',{},fach+' vorbereiten'),E('p',{},laeuft ? 'Die Zusammenfassung entsteht. Du kannst schon die Folien öffnen.' :
        bereit ? 'Die KI macht aus deinen Unterlagen eine Erklärung und Fragen zum Üben.' : 'Öffne die Unterlagen zum Termin.'),
        bereit ? btn('Erste VO zusammenfassen',()=>drucke(fach),true)
          : link(laeuft ? 'Stand ansehen' : 'Unterlagen ansehen','#/'+(laeuft?'':'unterlagen/')+enc(fach),true));
    }
    if (pruefung && a) k.append(E('a',{class:'bl-brief',href:'#/briefing/'+enc(fach)},'Zum Prüfungsüberblick'));
    ort.append(k);
  }
  function blitz(p,wrap,aktiv,fertig) {
    const a = R[p.fach]?.cache[p.tag];
    const direkt = a && aufgaben(p.fach,a).sort((a,b)=>rang(a)-rang(b) || Number(!!b.wahl)-Number(!!a.wahl));
    if (direkt?.length) {
      runde(wrap,direkt.slice(0,3),{ ende:fertig, aktiv, kompakt:true });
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
  return { OEFFNEN, einstieg, schreiben, merken, tempo, stand, termine, plan, empfehlung, heftListe, blitz, ziel };
})();
