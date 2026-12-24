let betaStand;
if(GETRENNT) (() => {
 const E=el, button=(t,fn,full=false)=>E('button',{type:'button',class:'knopf'+(full?' voll':''),onclick:async e=>{
  try{await fn(e.currentTarget)}catch(x){status(x.message,true)}
 }},t), link=(t,href,full=false)=>E('a',{href,class:'knopf'+(full?' voll':'')},t),
 small=t=>E('span',{class:'t-klein'},t),row=(...kids)=>E('div',{class:'t-row'},...kids),uniq=l=>[...new Set(l)];
 const box=E('section',{id:'tagneu','aria-label':'Mein Tag'});$('titelblatt').prepend(box);
 for(const a of document.querySelectorAll('a[data-ansicht=titelblatt]'))for(const t of a.childNodes)if(t.nodeType===3&&t.textContent.trim()==='Heute')t.textContent='Mein Tag';
 let seq=0,data,reload,active=false;
 const activated=()=>document.body.dataset.ansicht==='titelblatt'&&ICH;
 const heft=x=>'#/notizen/'+encodeURIComponent(x.fach)+'/'+x.tag+'/'+encodeURIComponent(x.lv||'');
 // Wochenausgaben-Automatik: einmal auf Mein Tag anbieten, danach nur noch unter Konto
 function automatik(d,neu){
  const opts=d.faecher.filter(f=>!d.uebung?.includes(f)&&!d.ps?.includes(f)).map(f=>[f,E('input',{type:'checkbox',checked:!d.ausnahmen.includes(f)})]);
  const save=async an=>{neu(await api('automatik',{an,aus:opts.filter(([,b])=>!b.checked).map(([f])=>f)}));status(an?'Gespeichert.':'Automatik ausgeschaltet.')};
  return [E('p',{class:'klein'},(d.an?'':'Einmal bestätigen. ')+'Nach einem Termin werden passende Kurstexte zur Aufbereitung an die KI gesendet, sobald du die letzte Ausgabe des Fachs geöffnet hast. Ohne Stundenplan werden neue Dateien gebündelt. Dafür ist höchstens die Hälfte deines monatlichen KI-Kontingents verfügbar. Das Tageslimit gilt weiter.'),
   E('div',{class:'knopfreihe'},...opts.map(([f,b])=>E('label',{class:'haken'},b,f))),
   E('div',{class:'knopfreihe'},button(d.an?'Auswahl speichern':'Automatik einschalten',()=>save(true),true),d.an&&button('Ausschalten',()=>save(false)))]
 }
 const konto=E('div',{id:'t-konto'}),altProfil=profilZeigen;
 profilZeigen=function(){
  altProfil();
  if(!ICH||!fertig())return konto.remove();
  $('stil-teil').before(konto);
  const zeig=d=>konto.replaceChildren(E('h3',{},'Wochenausgaben automatisch'),...automatik(d,zeig),
   E('h3',{},'Originalfolien'),E('p',{class:'klein'},(d.pdf?'Dein PC-Programm schickt die echten Folien bei jedem Abgleich mit. Neue PDFs aus OLAT kommen von selbst dazu. ':'Die echten Folien kommen über das PC-Programm (oben einrichten), danach schickt jeder Abgleich die PDFs mit. ')+(d.platz/1e6).toLocaleString('de-AT',{maximumFractionDigits:1})+' von '+Math.round(d.grenze/1e6)+' MB belegt.'));
  api('mein-tag').then(zeig,()=>{});
 };
 const ART={VO:'Vorlesung',PS:'Proseminar',UE:'Übung',VU:'Vorlesung mit Übung',SE:'Seminar',KS:'Kurs',AG:'Arbeitsgemeinschaft'};
 function neueste(d){
  const recent=d.liste.filter(x=>x.laufend||(!x.zusatz&&!d.ps?.includes(x.fach)&&x.fertig)||x.tag===HEUTE).sort((a,b)=>Number(b.laufend)-Number(a.laufend)||Number(!!b.da)-Number(!!a.da)||b.tag.localeCompare(a.tag));
  for(const [f,r] of Object.entries(R))if(r.ausgaben[0]&&!d.uebung?.includes(f)&&!d.ps?.includes(f)&&!recent.some(x=>x.fach===f&&x.da===r.ausgaben[0].datum))recent.push({fach:f,tag:r.ausgaben[0].datum,da:r.ausgaben[0].datum,folien:[],titel:aktuell(f)?.schlagzeile||f});
  return recent
 }
 const L=BetaLernen;
 const aktiv=()=>{active=true};
 const fertigTag=()=>{active=false;betaStand()};
 function render(d){
  if(!activated())return;
  const app=appZeile('OLAT · ');  // die Windows-App meldet ihren Stand selbst (kurse.js)
  const sync=!!app||ABGLEICH?.ok===true;
  const wartet=!ABGLEICH&&(ICH.pc||ICH.kopplung);
  const warning=app?'':ABGLEICH?.ok===false?'OLAT-Anmeldung prüfen':abgleichAlt()?'Letzten Abgleich prüfen':'';
  const date=heute.toLocaleDateString('de-AT',{weekday:'long',day:'numeric',month:'long'});
  const recent=neueste(d),termine=L.termine(),plan=L.plan(recent,termine);
  const ready=recent.filter(x=>x.da),docs=uniq(d.originale.map(x=>x.fach+'/'+x.datei)).length;
  const counts=Object.entries(R).flatMap(([f,r])=>r.ausgaben.map(x=>lernStand(f,x.datum).length)).reduce((a,b)=>a+b,0);
  const frage=E('section',{class:'t-quiz',tabindex:'-1'});
  L.blitz(plan,frage,aktiv,fertigTag);
  const quick=button('Nur eine Frage',()=>{frage.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});frage.focus({preventScroll:true})});
  const head=E('header',{class:'t-head'},E('div',{},small(date),E('h1',{},'Mein ',E('span',{},'Tag'))),row(quick,link('Mitschrift öffnen',plan.einheit?heft(plan.einheit):'#/notizen')));
  const info=app||warning||(sync?'OLAT · '+new Date(ABGLEICH.zeit).toLocaleString('de-AT',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'}):wartet?'Warte auf ersten Abgleich':'OLAT verbinden');
  const work=E('div',{class:'t-work'},E('a',{href:app?'#/kurse':'#/start'},info+' ↗'),small([docs+' '+(docs===1?'Foliensatz':'Foliensätze'),ready.length+' '+(ready.length===1?'Vorlesung':'Vorlesungen')+' bereit'].join(' · ')));
  const feed=E('div',{class:'t-feed'}),right=E('div',{class:'t-right'},frage);
  L.empfehlung(plan,feed,aktiv,fertigTag,d);
  const karte=app&&abrufKarte(feed.childElementCount?'t-next':'t-first');
  if(karte)feed.append(karte);
  if(!sync||warning){
   const titel=warning||(wartet?'Ein letzter Schritt am Computer':'Hol dir deine eigenen Folien');
   const hinweis=warning?(ABGLEICH?.ok===false?'Öffne das PC-Programm und melde dich erneut bei OLAT an.':'Schalte deinen Computer ein und prüfe das PC-Programm.'):wartet?
    'Der Zugang ist vorbereitet. Öffne die Einrichtung auf deinem PC oder Mac und melde dich bei OLAT an. Wir warten noch auf die erste Rückmeldung.':
    'Einmal am PC oder Mac einrichten. Danach kannst du auch auf dem Handy und iPad mit deinen Vorlesungen lernen.';
   feed.append(E('section',{class:feed.childElementCount||ready.length?'t-next':'t-first'},E('h2',{},titel),E('p',{},hinweis),
    row(link(wartet||warning?'Einrichtung prüfen':'OLAT einrichten','#/start',true),link('Unterlagen hochladen','#/unterlagen'))))
  }
  if(!d.an&&d.faecher.some(f=>!d.ps?.includes(f)&&!d.uebung?.includes(f)))feed.append(E('section',{class:'t-auto'},E('h2',{},'Nach jeder VO automatisch vorbereiten'),...automatik(d,n=>{data=n;render(n)})));
  const lines=recent.filter(x=>x.laufend||!x.da||x.da!==plan.tag||x.fach!==plan.fach||!feed.querySelector('.bl-jetzt')||plan.heft).slice(0,5);
  // „VO 7“ = siebter VO-Termin des Fachs (Stundenplan bzw. Syllabus); ohne Termine keine Nummer
  const nr=x=>{const art=x.art||'VO',n=ART[art]&&d.liste.filter(y=>y.fach===x.fach&&y.art===art&&!y.zusatz===!x.zusatz&&y.tag<=x.tag).length;return n?art+' '+n:''};
  for(const [i,x] of lines.entries()){
   const r=R[x.fach],a=r?.cache[x.da],pdf=d.originale.some(o=>x.folien.some(f=>f.datei===o.datei&&f.von===o.fach));
   const subtitle=x.laufend?'Läuft gerade':x.da?'Für dich vorbereitet':x.haelt?'Noch nicht vorbereitet':x.job==='wartet'||x.job==='laeuft'?'Wird vorbereitet':x.job==='pause'?'Automatik pausiert':x.job==='fehler'?'Erstellung prüfen':x.zeit&&x.tag===HEUTE?x.zeit+' Uhr':'Unterlagen';
   const label=a?.schlagzeile||(x.titel!==x.lv&&x.titel!==x.fach&&x.titel)||(ART[x.art]||'Einheit')+' '+x.fach;  // nie nur „VO Mathematik, 403100-0“: Thema, sonst Art + Fach
   const url='#/'+encodeURIComponent(x.fach)+(x.da?'/'+x.da:'');
   const minutes=a?Math.max(1,Math.ceil((abschnitt(a,'zusammenfassung')||a.roh).split(/\s+/).length/210)):null;
   feed.append(E('article',{class:(x.laufend||i===0&&!feed.childElementCount?'t-first':'t-next')+' t-einheit'},
    E('div',{class:'t-datum'},E('span',{},x.tag===HEUTE?'Heute':datum(x.tag,{weekday:'short'})),E('time',{datetime:x.tag},datum(x.tag,{day:'2-digit',month:'2-digit'})),nr(x)&&E('span',{class:'t-nr'},nr(x))),
    E('div',{},E('h2',{},label),small([x.fach,subtitle].filter(Boolean).join(' · ')),
     x.fehler&&E('p',{},x.fehler),
     x.oeffnen&&E('p',{},L.OEFFNEN),
     row(x.da&&!x.laufend&&link(minutes?'In ca. '+minutes+' Min. nachholen':'Jetzt nachholen',url,true),
      link(x.laufend?'Mitschreiben':pdf?'Folien öffnen':'Mitschrift öffnen',heft(x),x.laufend||!x.da),
      !x.da&&r&&link('Lernstoff',url)))))
  }
  if(sync&&!karte&&!recent.length)feed.append(E('h2',{},'Bereit für deine erste Vorlesung'),E('p',{},'Neue Unterlagen erscheinen hier nach dem Abgleich.'),link('Jetzt mitschreiben','#/notizen',true));
  const deadlines=termine.slice(0,3);
  const wann=t=>{const n=tageBis(t.datum),w=n<=6?faellig(n):'';return (w&&w[0].toUpperCase()+w.slice(1)+', ')+kurz(t.datum)+(t.zeit?', '+t.zeit+' Uhr':'')};
  if(deadlines.length)right.prepend(E('section',{class:'t-due'},small('Bald fällig'),...deadlines.map(t=>E('a',{href:t.art==='Test'&&aktuell(t.fach)?'#/briefing/'+encodeURIComponent(t.fach):'#/kalender',class:'t-deadline'},E('b',{},wann(t)),t.fach+' · '+(t.titel||t.text||t.art)))));
  right.append(E('section',{class:'t-stats'},small('Dein Fortschritt'),E('p',{},E('b',{},String(counts)),' Lernabschnitte bearbeitet'),E('p',{},E('b',{id:'tag-anzahl'},String(d.fragen.heute.filter(x=>x.gut).length)),' heute selbst gelöst'),E('p',{},E('b',{},String(d.tage)),' von 7 Tagen aktiv')));
  if(sync&&!app&&!d.originale.length&&d.faecher.length)feed.append(E('p',{},'Noch keine Originalfolien. Das PC-Programm übernimmt verfügbare PDFs beim Abgleich.'));
  if(d.warnung)feed.append(E('p',{role:'alert'},d.warnung));
  L.heftListe(right,aktiv,fertigTag);
  right.append(link('Beispiel mit Freunden teilen','#/runde/umsatz'),L.schreiben());
  box.replaceChildren(head,work,E('div',{class:'t-grid'},feed,right));
  clearTimeout(reload);
  const refresh=async()=>{
   if(!activated())return;
   if(document.hidden||active||box.querySelector('.t-auto:focus-within,.bl-eigen[open]')||!navigator.onLine){reload=setTimeout(refresh,30000);return}
   try{
    const next=await api('mein-tag');
    const vorher=ABGLEICH;
    if(!vorher?.ok)await abgleichHolen();
    if(activated()&&!active&&(JSON.stringify(next)!==JSON.stringify(data)||vorher?.ok!==ABGLEICH?.ok)){
     await Promise.all([laden(),kalenderLaden(true).catch(()=>{})]);await abgleichHolen();betaStand();return
    }
   }catch{}
   reload=setTimeout(refresh,60000);
  };
  reload=setTimeout(refresh,30000);
 }
 addEventListener('hashchange',()=>{active=false});
 betaStand=async()=>{
  if(!activated())return;
  if(!box.children.length)box.append(E('p',{role:'status',class:'meta'},'Dein Tag wird vorbereitet …'));
  if(fachLaden)return;
  const n=++seq;
  try{
   const [d]=await Promise.all([api('mein-tag'),typeof abrufLaden==='function'&&abrufLaden().catch(()=>{}),lernLaden(),L.stand.laden().catch(()=>{}),darf('noten')&&notenLaden().catch(()=>{})]);if(n!==seq||!activated())return;
   const recent=neueste(d),p=L.plan(recent,L.termine());
   await Promise.all([...recent.slice(0,6),{fach:p.fach,da:p.tag}].filter(x=>x.da&&R[x.fach]).map(x=>ausgabe(x.fach,x.da).catch(()=>{})));if(n!==seq||!activated())return;  // Schlagzeilen auch älterer Ausgaben
   if(!active){data=d;render(d)}
  }catch(e){if(!box.querySelector('.t-grid'))box.replaceChildren(E('p',{},e.message),link('Mitschrift öffnen','#/notizen',true),button('Erneut versuchen',betaStand));else status(e.message,true)}
 };
})();
