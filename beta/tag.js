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
  return [E('p',{class:'klein'},(d.an?'':'Einmal bestätigen. ')+'Nach jedem Termin werden passende Kurstexte zur Aufbereitung an die KI gesendet. Ohne Stundenplan werden neue Dateien gebündelt. Dafür ist höchstens die Hälfte deines monatlichen KI-Kontingents verfügbar. Das Tageslimit gilt weiter.'),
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
 const feedback=(label,extra)=>{
  const mark=E('span',{class:'t-done','aria-hidden':'true'});
  mark.innerHTML='<svg width="48" height="42" viewBox="0 0 48 42"><path fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M5 22 Q12 25 18 35 Q27 17 43 6"/></svg>';
  return E('div',{class:'t-end',role:'status'},mark,E('b',{},label),E('p',{},extra))
 };
 function quiz(d,wrap){
  const past=d.fragen.alt.filter(a=>tageBis(a.tag)===-1),done=d.fragen.heute;
  const terms=Object.keys(R).flatMap(f=>(aktuell(f)?.begriffe||[]).filter(b=>b.definition.length<600).map(b=>({fach:f,frage:b.definition,antwort:b.begriff})));
  const learn=[...past,...terms].filter((x,i,a)=>i===a.findIndex(b=>x.fach===b.fach&&x.frage===b.frage));
  const stats=()=>{const el=$('tag-anzahl');if(el)el.textContent=done.filter(a=>a.gut).length};
  const go=()=>{
   const q=learn.find(x=>!done.some(y=>y.fach===x.fach&&y.frage===x.frage))||learn[done.length%learn.length]||{fach:'Beispiel',frage:'Wie nennt man die Reaktion der nachgefragten Menge auf eine Preisänderung, gemessen in Prozent?',antwort:'Preiselastizität'};
   const demo=!learn.length,old=past.includes(q),known=done.some(x=>x.frage===q.frage&&x.fach===q.fach);
   const other=demo?['Marktanteil','Fixkosten']:uniq(terms.filter(x=>x.fach===q.fach&&x.antwort!==q.antwort).map(x=>x.antwort)).slice(0,2);
   const choices=E('div',{class:'t-options'}),msg=E('p',{role:'status'});
   const title=old?'Weißt du’s noch?':'Nur eine Frage';
   wrap.replaceChildren(small(q.fach+(old?' · von gestern':demo?' · ohne Wertung':' · Blitzrunde')),E('h2',{},title),E('p',{},'Welcher Begriff passt?'),E('p',{class:'t-question'},q.frage),choices,msg);
   let first=true;
   const answer=async (value,b)=>{
    active=true;
    const good=value===q.antwort;
    if(first&&!demo&&!known){
     const result={art:'frage',fach:q.fach,frage:q.frage,antwort:q.antwort,gut:good};
     done.push(result);stats();
     api('uni-antwort',result).catch(()=>{done.splice(done.indexOf(result),1);stats();msg.textContent='Heute nur lokal geübt.'})
    }
    if(!good){
     b.disabled=true;first=false;
     msg.textContent='Fast. Der Begriff beginnt mit „'+q.antwort.slice(0,2)+'…“. Versuch es noch einmal.';
     return
    }
    const label=first?(old&&!q.gut&&!known?'Gestern mit Hilfe, heute allein!':'Genau!'):'Mit Hinweis gelöst.';
    choices.replaceChildren(feedback(label,q.antwort+' passt hier. '+(demo?'Mit deinem Stoff übst du genauso.':known?'Du hast den Begriff wiederholt.':'Morgen kommt die Frage noch einmal.')));
    msg.replaceChildren(button('Noch eine',()=>{active=false;go()}),button('Fertig',()=>{active=false;wrap.replaceChildren(feedback('Runde geschafft',q.antwort+' wiederholt.'),button('Nur eine Frage',go))}));
   };
   if(!other.length){choices.append(button('Antwort aufdecken',()=>{choices.replaceChildren(E('strong',{},q.antwort),button('Weiter',go))}));return}
   const a=other.slice();a.splice(Math.floor(Math.random()*(a.length+1)),0,q.antwort);
   for(const v of a)choices.append(button(v,b=>answer(v,b)));
  };go()
 }
 function render(d){
  if(!activated())return;
  const sync=!!(ICH.verbunden||ICH.pc||ICH.kopplung||ABGLEICH?.ok&&!ICH.gespiegelt);
  const warning=ICH.gespiegelt&&!ICH.verbunden?'Abgleich einmal dauerhaft freigeben':ICH.abgleichFehler?ICH.abgleichFehler:ABGLEICH?.ok===false?'OLAT-Anmeldung prüfen':abgleichAlt()?'Letzten Abgleich prüfen':'';
  const date=heute.toLocaleDateString('de-AT',{weekday:'long',day:'numeric',month:'long'});
  const recent=neueste(d);
  const ready=recent.filter(x=>x.da),docs=uniq(d.originale.map(x=>x.fach+'/'+x.datei)).length;
  const counts=Object.entries(R).flatMap(([f,r])=>r.ausgaben.map(x=>lernStand(f,x.datum).length)).reduce((a,b)=>a+b,0);
  const frage=E('section',{class:'t-quiz',tabindex:'-1'});
  quiz(d,frage);
  const quick=button('Nur eine Frage',()=>{frage.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});frage.focus({preventScroll:true})});
  const head=E('header',{class:'t-head'},E('div',{},small(date),E('h1',{},'Mein ',E('span',{},'Tag'))),row(quick,link('Mitschrift öffnen','#/notizen')));
  const info=sync?(warning||'OLAT'+(ABGLEICH?.zeit?' · '+new Date(ABGLEICH.zeit).toLocaleString('de-AT',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'}):' verbunden')):'OLAT verbinden';
  const work=E('div',{class:'t-work'},E('a',{href:'#/einstellungen'},info+' ↗'),small([docs+' '+(docs===1?'Foliensatz':'Foliensätze'),ready.length+' '+(ready.length===1?'Ausgabe':'Ausgaben')+' bereit'].join(' · ')));
  const feed=E('div',{class:'t-feed'}),right=E('div',{class:'t-right'},frage);
  if(!sync||warning){
   feed.append(E('section',{class:'t-first'},small('Einmal am Computer'),E('h2',{},warning||'Deine Folien warten schon auf OLAT.'),E('p',{},warning?'Bestätige die Verbindung unter Konto. Deine bisherigen Unterlagen bleiben verfügbar.':'Verbinde dein Studium. Der Lernhelfer holt neue Unterlagen zweimal täglich, solange dein Computer läuft. Danach kannst du überall weitermachen.'),row(link('OLAT einrichten','#/einstellungen',true),link('Unterlagen hochladen','#/unterlagen'))))
  }
  const lines=recent.slice(0,5);
  // „VO 7“ = siebter VO-Termin des Fachs (Stundenplan bzw. Syllabus); ohne Termine keine Nummer
  const nr=x=>{const art=x.art||'VO',n=ART[art]&&d.liste.filter(y=>y.fach===x.fach&&y.art===art&&!y.zusatz===!x.zusatz&&y.tag<=x.tag).length;return n?art+' '+n:''};
  for(const [i,x] of lines.entries()){
   const r=R[x.fach],a=r?.cache[x.da],pdf=d.originale.some(o=>x.folien.some(f=>f.datei===o.datei&&f.von===o.fach));
   const subtitle=x.laufend?'Läuft gerade':x.da?'Für dich vorbereitet':x.job==='wartet'||x.job==='laeuft'?'Wird vorbereitet':x.job==='pause'?'Automatik pausiert':x.job==='fehler'?'Erstellung prüfen':x.zeit&&x.tag===HEUTE?x.zeit+' Uhr':'Unterlagen';
   const label=a?.schlagzeile||(x.titel!==x.lv&&x.titel!==x.fach&&x.titel)||(ART[x.art]||'Einheit')+' '+x.fach;  // nie nur „VO Mathematik, 403100-0“: Thema, sonst Art + Fach
   const url='#/'+encodeURIComponent(x.fach)+(x.da?'/'+x.da:'');
   const minutes=a?Math.max(1,Math.ceil((abschnitt(a,'zusammenfassung')||a.roh).split(/\s+/).length/210)):null;
   feed.append(E('article',{class:(i===0?'t-first':'t-next')+' t-einheit'},
    E('div',{class:'t-datum'},E('span',{},x.tag===HEUTE?'Heute':datum(x.tag,{weekday:'short'})),E('time',{datetime:x.tag},datum(x.tag,{day:'2-digit',month:'2-digit'})),nr(x)&&E('span',{class:'t-nr'},nr(x))),
    E('div',{},E('h2',{},label),small([x.fach,subtitle].filter(Boolean).join(' · ')),
     x.fehler&&E('p',{},x.fehler),
     row(x.da&&!x.laufend&&link(minutes?'In ca. '+minutes+' Min. nachholen':'Jetzt nachholen',url,true),
      link(x.laufend?'Mitschreiben':pdf?'Folien öffnen':'Mitschrift öffnen',heft(x),x.laufend||!x.da),
      !x.da&&r&&link('Lernstoff',url)))))
  }
  if(sync&&!lines.length)feed.append(E('h2',{},'Bereit für deine erste Vorlesung'),E('p',{},'Neue Unterlagen erscheinen hier nach dem Abgleich.'),link('Jetzt mitschreiben','#/notizen',true));
  const deadlines=kommende().filter(t=>FRISTEN.has(t.art)&&!merk(fristSchluessel(t))).slice(0,3);
  const wann=t=>{const n=tageBis(t.datum),w=n<=6?faellig(n):'';return (w&&w[0].toUpperCase()+w.slice(1)+', ')+kurz(t.datum)+(t.zeit?', '+t.zeit+' Uhr':'')};
  if(deadlines.length)right.prepend(E('section',{class:'t-due'},small('Bald fällig'),...deadlines.map(t=>E('a',{href:'#/kalender',class:'t-deadline'},E('b',{},wann(t)),t.fach+' · '+(t.titel||t.text||t.art)))));
  right.append(E('section',{class:'t-stats'},small('Dein Fortschritt'),E('p',{},E('b',{},String(counts)),' Lernabschnitte bearbeitet'),E('p',{},E('b',{id:'tag-anzahl'},String(d.fragen.heute.filter(x=>x.gut).length)),' heute selbst gelöst'),E('p',{},E('b',{},String(d.tage)),' von 7 Tagen aktiv')));
  if(sync&&!d.originale.length&&d.faecher.length)feed.append(E('p',{},'Der Folientext ist schon da. Die echten Folien kommen mit dem nächsten Abgleich deines PC-Programms.'));
  if(d.warnung)feed.append(E('p',{role:'alert'},d.warnung));
  if(!d.an&&d.faecher.length)feed.append(E('section',{class:'t-auto'},E('h2',{},'Wochenausgaben automatisch vorbereiten'),...automatik(d,n=>{data=n;render(n)})));
  box.replaceChildren(head,work,E('div',{class:'t-grid'},feed,right));
  clearTimeout(reload);
  const refresh=async()=>{
   if(!activated())return;
   if(document.hidden||active||box.querySelector('.t-auto:focus-within')||!navigator.onLine){reload=setTimeout(refresh,30000);return}
   try{
    const next=await api('mein-tag');
    if(activated()&&JSON.stringify(next)!==JSON.stringify(data)){
     await laden();await abgleichHolen();betaStand();return
    }
   }catch{}
   reload=setTimeout(refresh,60000);
  };
  reload=setTimeout(refresh,30000);
 }
 betaStand=async()=>{
  if(!activated())return;const n=++seq;
  try{
   const [d]=await Promise.all([api('mein-tag'),lernLaden()]);if(n!==seq||!activated())return;
   await Promise.all(neueste(d).slice(0,5).filter(x=>x.da&&R[x.fach]).map(x=>ausgabe(x.fach,x.da).catch(()=>{})));if(n!==seq||!activated())return;  // Schlagzeilen auch älterer Ausgaben
   data=d;render(d)
  }catch(e){if(!box.children.length)box.append(E('p',{},e.message),link('Mitschrift öffnen','#/notizen',true),button('Erneut versuchen',betaStand));else status(e.message,true)}
 };
})();
