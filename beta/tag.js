let betaStand, GELESEN = null;  // GELESEN: „Fach/Datum“ jeder Ausgabe, die schon einmal offen war (Server)
if(GETRENNT) (() => {
 const E=el, button=(t,fn,full=false)=>E('button',{type:'button',class:'knopf'+(full?' voll':''),onclick:async e=>{
  try{await fn(e.currentTarget)}catch(x){status(x.message,true)}
 }},t), link=(t,href,full=false)=>E('a',{href,class:'knopf'+(full?' voll':'')},t),
 small=t=>E('span',{class:'t-klein'},t),row=(...kids)=>E('div',{class:'t-row'},...kids),uniq=l=>[...new Set(l)];
 const box=E('section',{id:'tagneu','aria-label':'Deine Vorlesungen'});$('titelblatt').prepend(box);
 let seq=0,data,reload,active=false;
 const activated=()=>document.body.dataset.ansicht==='titelblatt'&&ICH;
 const heft=x=>'#/notizen/'+encodeURIComponent(x.fach)+'/'+x.tag+'/'+encodeURIComponent(x.lv||'');
 // Wochenausgaben-Automatik: auf der Startseite zugeklappt anbieten, danach nur noch unter Konto
 function automatik(d,neu){
  const opts=d.faecher.filter(f=>!d.uebung?.includes(f)&&!d.ps?.includes(f)).map(f=>[f,E('input',{type:'checkbox',checked:!d.ausnahmen.includes(f)})]);
  const save=async an=>{neu(await api('automatik',{an,aus:opts.filter(([,b])=>!b.checked).map(([f])=>f)}));status(an?'Gespeichert.':'Automatik ausgeschaltet.')};
  return [E('p',{class:'klein'},(d.an?'':'Einmal bestätigen. ')+'Nach einem Termin werden passende Kurstexte zur Aufbereitung an die KI gesendet, sobald du die letzte Ausgabe des Fachs geöffnet hast. Ohne Stundenplan werden neue Dateien gebündelt. Dafür ist höchstens die Hälfte deines monatlichen KI-Kontingents verfügbar. Das Tageslimit gilt weiter.'),
   E('div',{class:'knopfreihe'},...opts.map(([f,b])=>E('label',{class:'haken'},b,f))),
   E('div',{class:'knopfreihe'},button(d.an?'Auswahl speichern':'Automatik einschalten',()=>save(true),true),d.an&&button('Ausschalten',()=>save(false)))]
 }
 // Lernserie klein neben der Überschrift, sobald es eine gibt
 const serieKlein=()=>{const n=serie(),ort=$('t-serie');if(ort)ort.replaceChildren(...n?[E('i',{class:'vo-flamme','aria-hidden':'true'}),n+(n===1?' Tag':' Tage')]:[])},altSerie=serieZeigen;
 serieZeigen=function(){altSerie();serieKlein()};
 const konto=E('div',{id:'t-konto'}),altProfil=profilZeigen;
 profilZeigen=function(){
  altProfil();
  if(!ICH||!fertig())return konto.remove();
  $('stil-teil').before(konto);
  const zeig=d=>konto.replaceChildren(E('h3',{},'Wochenausgaben automatisch'),...automatik(d,zeig),
   E('h3',{},'Originalfolien'),E('p',{class:'klein'},(d.pdf?'Dein PC-Programm schickt die echten Folien bei jedem Abgleich mit. Neue PDFs aus OLAT kommen von selbst dazu. ':'Die echten Folien kommen über das PC-Programm (oben einrichten), danach schickt jeder Abgleich die PDFs mit. ')+(d.platz/1e6).toLocaleString('de-AT',{maximumFractionDigits:1})+' von '+Math.round(d.grenze/1e6)+' MB belegt.'));
  api('mein-tag').then(zeig,()=>{});
 };
 function neueste(d){
  const recent=d.liste.filter(x=>x.laufend||(!x.zusatz&&!d.ps?.includes(x.fach)&&x.fertig)||x.tag===HEUTE).sort((a,b)=>Number(b.laufend)-Number(a.laufend)||Number(!!b.da)-Number(!!a.da)||b.tag.localeCompare(a.tag));
  for(const [f,r] of Object.entries(R))if(r.ausgaben[0]&&!d.uebung?.includes(f)&&!d.ps?.includes(f)&&!recent.some(x=>x.fach===f&&x.da===r.ausgaben[0].datum))recent.push({fach:f,tag:r.ausgaben[0].datum,da:r.ausgaben[0].datum,folien:[],titel:aktuell(f)?.schlagzeile||f});
  return recent
 }
 const L=BetaLernen;
 const aktiv=()=>{active=true};
 const fertigTag=()=>{active=false;betaStand()};
 // Je Vorlesung eine Zeile mit der neuesten Wochenausgabe. Eine steht groß oben: die mit einer Prüfung in den nächsten zwei Tagen, die gerade läuft, sonst die neueste ungelesene.
 const offen=(d,f)=>{const t=R[f].ausgaben[0]?.datum;return !!t&&(!GELESEN.has(f+'/'+t)||d.liste.some(x=>x.fach===f&&x.da===t&&x.oeffnen))};
 const wann=t=>{const n=tageBis(t.datum),w=n<=6?faellig(n):kurz(t.datum);return w[0].toUpperCase()+w.slice(1)+(t.zeit?', '+t.zeit+' Uhr':'')};
 const vom=(f,t)=>{const n=-tageBis(t);return f+(n===0?' von heute':n===1?' von gestern':n>0&&n<7?' vom '+datum(t,{weekday:'long'}):' vom '+datum(t,{day:'numeric',month:'long'}))};
 function skizze(f,a){  // Vorschau: das erste Schaubild der Ausgabe, sonst das Zeichen des Fachs
  const b=a&&abschnitt(a,'zusammenfassung').match(/^```bild[\s\S]*?^```/m);
  return E('span',{class:'vo-bild','aria-hidden':'true'},b&&markdown(E('div'),b[0]).querySelector('svg')||glyph(f));
 }
 function zeile(f,d,neu,termin,gross){
  const tag=R[f]?.ausgaben[0]?.datum,a=tag&&R[f].cache[tag],gelesen=tag&&!offen(d,f),saetze=a?L.wichtigstes(a).map(x=>x.satz):[];
  const minuten=a&&Math.max(1,Math.ceil((abschnitt(a,'zusammenfassung')||a.roh).split(/\s+/).length/210)),lesen=minuten+(minuten===1?' Minute':' Minuten');
  const stand=!neu?'':neu.laufend?'Läuft gerade':neu.haelt?'Noch nicht vorbereitet':['wartet','laeuft'].includes(neu.job)?'Neue Ausgabe wird vorbereitet':neu.job==='pause'?'Automatik pausiert':neu.job==='fehler'?'Erstellung prüfen':neu.tag===HEUTE&&neu.zeit?'Heute um '+neu.zeit+' Uhr':'';
  const fuss=[termin&&E('a',{href:termin.art==='Test'&&a?'#/briefing/'+encodeURIComponent(f):'#/kalender',class:'vo-termin'},wann(termin)+': '+(termin.titel||termin.text||termin.art)),
   stand&&E('span',{},stand,neu.laufend&&[' ',E('a',{href:heft(neu)},'Mitschreiben')]),neu?.fehler&&E('span',{},neu.fehler),
   d.liste.some(x=>x.fach===f&&x.oeffnen)&&E('span',{},L.OEFFNEN)].filter(Boolean);
  return E('article',{class:'vo-zeile'+(gross?' vo-gross':'')+(gelesen?' vo-gelesen':'')},
   E('a',{class:'vo-link',href:'#/'+encodeURIComponent(f)+(tag?'/'+tag:'')},skizze(f,a),
    E('span',{class:'vo-text'},small(tag?vom(f,tag):f),E('h2',{},a?.schlagzeile||(tag?'Wochenausgabe':'Noch keine Wochenausgabe')),
     gross&&saetze.length>1?E('ul',{},saetze.map(s=>markdown(E('li',{}),s,false,true))):a?saetze[0]&&markdown(E('div',{class:'vo-satz'}),saetze[0],false,true):!tag&&E('span',{class:'vo-satz'},R[f]?.druckt?'Wird gerade geschrieben. In ein paar Minuten kannst du sie lesen.':hatMaterial(f)?'Deine Unterlagen sind da. Hier kannst du die erste erstellen.':'Kommt, sobald es Unterlagen gibt.'),
     gross&&a&&E('span',{class:'knopf voll'},gelesen?'Noch einmal lesen':'Lesen, '+lesen)),
    !gross&&a&&E('span',{class:'vo-zeit'},gelesen?[E('i',{class:'vo-haken','aria-hidden':'true'}),'gelesen']:lesen)),
   fuss.length>0&&E('p',{class:'vo-fuss'},fuss))
 }
 function render(d){
  if(!activated())return;
  const app=appZeile('OLAT · ');  // die Windows-App meldet ihren Stand selbst (kurse.js)
  const sync=!!app||ABGLEICH?.ok===true;
  const wartet=!ABGLEICH&&(ICH.pc||ICH.kopplung);
  const warning=app?'':ABGLEICH?.ok===false?'OLAT-Anmeldung prüfen':abgleichAlt()?'Letzten Abgleich prüfen':'';
  const recent=neueste(d),termine=L.termine(),plan=L.plan(recent,termine);
  const uebt=f=>(d.ps?.includes(f)||d.uebung?.includes(f))&&!R[f]?.ausgaben.length,alle=uniq([...Object.keys(R),...recent.map(x=>x.fach)]);
  const juengste=f=>R[f]?.ausgaben[0]?.datum||'',faecher=[...alle].sort((a,b)=>Number(uebt(a))-Number(uebt(b))||juengste(b).localeCompare(juengste(a))||a.localeCompare(b,'de'));
  const leer=!faecher.length&&!sync&&!wartet&&!warning&&!fachFehler;
  const info=app||warning||(sync?'OLAT · '+new Date(ABGLEICH.zeit).toLocaleString('de-AT',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'}):wartet?'Warte auf ersten Abgleich':'Folien automatisch aus OLAT holen');
  const feed=E('div',{class:'vo-liste'}),karte=app&&abrufKarte('t-next');
  if(karte)feed.append(karte);
  if(fachFehler)feed.append(E('p',{role:'alert',class:'fehlertext'},fachFehler),button('Erneut versuchen',()=>location.reload(),true));
  if(leer)feed.append(E('section',{class:'t-next'},E('h2',{},'Deine erste Vorlesung'),E('p',{},'Such die Folien auf diesem Gerät aus. In ein paar Minuten liest du, was dran war.'),L.rein(),
   !IN_APP&&!matchMedia('(pointer:coarse)').matches&&E('p',{class:'klein'},E('a',{href:'#/start'},'Lieber automatisch aus OLAT holen'))),
   E('h2',{class:'bl-zwischen'},'So wird aus einer Folie ein Satz'),L.folie());
  else if(wartet&&!sync||warning){
   const hinweis=!warning?'Der Zugang ist vorbereitet. Öffne die Einrichtung auf deinem PC oder Mac und melde dich bei OLAT an. Wir warten noch auf die erste Rückmeldung.':
    ABGLEICH?.ok===false?'Öffne das PC-Programm und melde dich erneut bei OLAT an.':'Schalte deinen Computer ein und prüfe das PC-Programm.';
   feed.append(E('section',{class:'t-next'},E('h2',{},warning||'Ein letzter Schritt am Computer'),E('p',{},hinweis),
    row(link('Einrichtung prüfen','#/start',true),link('Unterlagen hochladen','#/unterlagen'))))
  }
  if(d.warnung)feed.append(E('p',{role:'alert'},d.warnung));
  const lesbar=faecher.filter(juengste),pruefung=termine.find(t=>t.art==='Test'&&tageBis(t.datum)<=2&&juengste(t.fach)),live=recent.find(x=>x.laufend);
  const oben=pruefung?.fach||live?.fach||lesbar.find(f=>offen(d,f))||lesbar[0];
  if(!lesbar.length)L.empfehlung(plan,feed,d);
  for(const f of oben?[oben,...faecher.filter(x=>x!==oben)]:faecher){
   const neu=recent.find(x=>x.fach===f&&(x.laufend||!x.da&&x.tag>juengste(f)));
   feed.append(zeile(f,d,neu,termine.find(t=>t.fach===f),f===oben))
  }
  if(sync&&!karte&&!faecher.length)feed.append(E('h2',{},'Bereit für deine erste Vorlesung'),E('p',{},'Neue Unterlagen erscheinen hier nach dem Abgleich.'),link('Jetzt mitschreiben','#/notizen',true));
  // Alles Weitere bleibt da, aber zugeklappt: eine Frage, Lasso-Stellen, Fortschritt, Teilen, Erinnerung
  const frage=E('section',{class:'t-quiz',tabindex:'-1'}),ueben=E('div',{class:'t-right'},frage),faelligeStellen=L.stellen().filter(L.heuteDran).length;
  L.blitz(plan,frage,aktiv,fertigTag);
  L.heftListe(ueben,aktiv,fertigTag);
  const counts=Object.entries(R).flatMap(([f,r])=>r.ausgaben.map(x=>lernStand(f,x.datum).length)).reduce((a,b)=>a+b,0);
  ueben.append(E('section',{class:'t-stats'},small('Dein Fortschritt'),E('p',{},E('b',{},String(counts)),' Lernabschnitte bearbeitet'),E('p',{},E('b',{id:'tag-anzahl'},String(d.fragen.heute.filter(x=>x.gut).length)),' heute selbst gelöst'),E('p',{},E('b',{},String(d.tage)),' von 7 Tagen aktiv')),
   ...[$('b-tag')].filter(Boolean),link('Beispiel mit Freunden teilen','#/runde/umsatz'),L.schreiben());
  const zu=(name,titel,...inhalt)=>E('details',{class:'vo-zu',id:'zu-'+name,open:!!$('zu-'+name)?.open},E('summary',{},titel),...inhalt);
  const mehr=E('div',{class:'vo-mehr',hidden:leer},
   !d.an&&d.faecher.some(f=>!d.ps?.includes(f)&&!d.uebung?.includes(f))&&zu('automatik','Wochenausgaben automatisch erstellen lassen',E('section',{class:'t-auto'},...automatik(d,n=>{data=n;render(n)}))),
   zu('ueben','Üben und Fortschritt'+(faelligeStellen?', '+faelligeStellen+' fällig':''),ueben));
  box.replaceChildren(E('header',{class:'t-head'},E('h1',{},'Deine Vorlesungen'),E('span',{id:'t-serie'})),feed,mehr,E('div',{class:'t-work',hidden:leer},E('a',{href:app?'#/kurse':'#/start'},info)));
  serieKlein();
  clearTimeout(reload);
  const refresh=async()=>{
   if(!activated())return;
   if(document.hidden||active||box.querySelector('details[open]')||!navigator.onLine){reload=setTimeout(refresh,30000);return}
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
  if(!box.children.length)box.append(E('p',{role:'status',class:'meta'},'Deine Vorlesungen werden geladen …'));
  if(fachLaden)return;
  const n=++seq;
  try{
   const [d]=await Promise.all([api('mein-tag'),typeof abrufLaden==='function'&&abrufLaden().catch(()=>{}),lernLaden(),L.stand.laden().catch(()=>{}),darf('noten')&&notenLaden().catch(()=>{})]);if(n!==seq||!activated())return;
   GELESEN=new Set(d.gelesen);
   await Promise.all(Object.entries(R).filter(([,r])=>r.ausgaben.length).map(([f,r])=>ausgabe(f,r.ausgaben[0].datum).catch(()=>{})));if(n!==seq||!activated())return;  // für Titel und Vorschau
   if(!active){data=d;render(d)}
  }catch(e){if(!box.querySelector('.vo-liste'))box.replaceChildren(E('p',{},e.message),link('Mitschrift öffnen','#/notizen',true),button('Erneut versuchen',betaStand));else status(e.message,true)}
 };
})();
