let betaStand, GELESEN = null, TITELBILD = {}, GRUND = JSON.parse(merk('grund') || '{}'), ARTEN = {};  // ARTEN: Fach → was darin steckt, ['VO', 'PS'].
// GRUND: Fach → warum es keine Wochenausgaben bekommt (ps, uebung, info, sammlung, aus).
// GELESEN: „Fach/Datum“ jeder Ausgabe, die schon einmal offen war (Server). TITELBILD: „Fach/Datum“ → Nummer ihres Titelbilds, leer: wird gerade gezeichnet
const titelbild = (f, tag, neu) => TITELBILD[f + '/' + tag] ? el('img', { class: 'titelbild' + (neu ? ' frisch' : ''), src: 'api/titelbild?id=' + TITELBILD[f + '/' + tag], alt: '', width: 448, height: 592, loading: neu ? 'eager' : 'lazy',
  onerror: e => e.target.replaceWith(e.target.closest('.vo-bild') ? glyph(f) : '') }) : null;  // ohne Netz: wie ohne Titelbild
// Der Server hat Fächer umbenannt oder ausgeblendet, während die Seite offen war (heilen in server/semester.mjs): neu laden, einmal je Fachliste
let faecherWie = '';
async function faecherNeu(d) {
  const wie = d.faecher?.join('|'), alt = { ...R };
  if (!wie || fachLaden || faecherWie === wie || !Object.keys(alt).length || Object.values(alt).some(r => r.druckt) || d.faecher.every(f => R[f]) && !Object.keys(alt).some(f => hatMaterial(f) && !d.faecher.includes(f))) return;
  faecherWie = wie;
  for (const f in alt) delete R[f];
  TESTS = null; NOTEN = null; NOTEN_P = null; NOTEN_D.vergessen(); PROFIL_D.vergessen(); STOFF_D.vergessen();
  try { await laden(); } catch { faecherWie = ''; return void Object.assign(R, alt); }  // nächstes Mal wieder
  const teile = location.hash.split('/').map(t => { const z = PROFIL.teile?.[decodeURIComponent(t)]?.['*']; return z ? encodeURIComponent(z) : t; }).join('/');
  if (teile !== location.hash) history.replaceState(history.state, '', teile);  // die offene Seite des Fachs heißt jetzt anders
  await kalenderLaden(true).catch(() => {});
  zeichneNebenbei();
}
const standDa = d => { faecherNeu(d); GELESEN = new Set(d.gelesen); TITELBILD = d.bilder || {}; GRUND = d.grund || {}; KLAUSUR_FAECHER = new Set(d.klausuren); merk('grund', JSON.stringify(GRUND)); ARTEN = d.arten || {}; faecherMarken(); if (d.farben && ICH) { ICH.farben = d.farben; fachFarben(); } };  // die Farben liegen erst mit der ersten Titelseite fest
// Was ein Fach ist, steht überall gleich hinter seinem Namen: VO, PS, UE wie an der Uni, was keine Lehrveranstaltung mit Stoff ist, heißt Extra
const ART_NAME = { VO: 'Vorlesung', PS: 'Proseminar', UE: 'Übung', VU: 'Vorlesung mit Übung', SE: 'Seminar', KS: 'Konversatorium', AG: 'Arbeitsgemeinschaft' };
const artKurz = f => LV_ART.test(f) ? '' : ARTEN[f]?.join(' + ') || { info: 'Extra', uebung: 'Übung' }[GRUND[f]] || '';
const artLang = f => ARTEN[f]?.map(a => ART_NAME[a] || a).join(' und ') || { info: 'Freiwilliges Angebot', uebung: 'Übung' }[GRUND[f]] || '';
const artZeichen = f => artKurz(f) ? [' ', el('span', { class: 'art', title: artLang(f) }, artKurz(f))] : [];
const ohneVorlesung = f => ARTEN[f]?.length ? !ARTEN[f].some(a => a[0] === 'V') : ['ps', 'uebung', 'info'].includes(GRUND[f]);  // dort gibt es keine Prüfung über eine Vorlesung
const standLaden = neu => !neu && GELESEN && !Object.values(TITELBILD).includes('') || api('mein-tag').then(standDa).catch(() => {});
// Wird ein Bild fertig, während man zusieht: erst laden, dann an seinen Platz, einmal von links nach rechts gedruckt
const titelbildDrucken = (f, tag, einsetzen) => { const b = titelbild(f, tag, true); b?.decode().then(() => einsetzen(b), () => {}); };
if(GETRENNT) (() => {
 const E=el, button=(t,fn,full=false)=>E('button',{type:'button',class:'knopf'+(full?' voll':''),onclick:async e=>{
  try{await fn(e.currentTarget)}catch(x){status(x.message,true)}
 }},t), link=(t,href,full=false)=>E('a',{href,class:'knopf'+(full?' voll':'')},t),
 small=t=>E('span',{class:'t-klein'},t),row=(...kids)=>E('div',{class:'t-row'},...kids),uniq=l=>[...new Set(l)];
 const box=E('section',{id:'tagneu','aria-label':'Deine Vorlesungen'});$('titelblatt').prepend(box);
 let seq=0,data=null,lauf=null,gezeigt=true,reload,active=false,nochmal=false,nachsehen;
 const ruhig=()=>'faul' in document.documentElement.dataset;  // die zweite Oberfläche: Vorn stehen nur die Wochenausgaben, die Frage wartet unter „Üben“
 const activated=()=>document.body.dataset.ansicht==='titelblatt'&&ICH;
 const heft=x=>'#/notizen/'+encodeURIComponent(x.fach)+'/'+x.tag+'/'+encodeURIComponent(x.lv||'');
 // Wochenausgaben-Automatik: auf der Startseite zugeklappt anbieten, danach nur noch unter Konto
 function automatik(d,neu){
  const ohne=d.faecher.filter(f=>d.uebung?.includes(f)||d.ps?.includes(f)), link2=f=>E('a',{href:'#/'+encodeURIComponent(f)},f);
  const opts=d.faecher.filter(f=>!ohne.includes(f)).map(f=>[f,E('input',{type:'checkbox',checked:!d.ausnahmen.includes(f)})]);
  const save=async an=>{neu(await api('automatik',{an,aus:opts.filter(([,b])=>!b.checked).map(([f])=>f)}));status(an?'Gespeichert.':'Automatik ausgeschaltet.')};
  return [E('p',{class:'klein'},'Sobald neue Folien da sind, schreibt die KI die Ausgabe von selbst. Dafür bekommt sie deine Kurstexte. Sie braucht höchstens die Hälfte deines Monatskontingents, das Tageslimit gilt weiter, und sie wartet, bis du die letzte Ausgabe des Fachs geöffnet hast.'),
   E('div',{class:'knopfreihe'},...opts.map(([f,b])=>E('label',{class:'haken'},b,f))),
   ohne.length>0&&E('p',{class:'klein'},'Ohne Wochenausgabe: ',ohne.map((f,i)=>[i?', ':'',link2(f)]),'. Den Grund liest du im Fach, dort kannst du es ändern.'),
   E('div',{class:'knopfreihe'},button(d.an?'Auswahl speichern':'Automatik einschalten',()=>save(true),true),d.an&&button('Ausschalten',()=>save(false)))]
 }
 const konto=E('div',{id:'t-konto'}),altProfil=profilZeigen;
 profilZeigen=function(){
  altProfil();
  if(!ICH||!fertig())return konto.remove();
  $('stil-teil').after(konto);
  const klappe=(titel,...inhalt)=>E('details',{open:[...konto.querySelectorAll('details[open]>summary')].some(s=>s.textContent===titel)},E('summary',{},titel),...inhalt);
  const zeig=d=>konto.replaceChildren(klappe('Wochenausgaben automatisch',...automatik(d,zeig)),
   klappe('Originalfolien',E('p',{class:'klein'},(d.pdf||appZeile()?'Die echten Folien kommen mit den Unterlagen aus OLAT von selbst dazu. ':'Die echten Folien kommen mit, sobald dein PC die Unterlagen aus OLAT holt. Eine einzelne PDF öffnest du in der Mitschrift. ')+(d.platz/1e6).toLocaleString('de-AT',{maximumFractionDigits:1})+' von '+Math.round(d.grenze/1e6)+' MB belegt.')));
  api('mein-tag').then(zeig,()=>{});
 };
 function neueste(d){
  const recent=d.liste.filter(x=>x.laufend||(!x.zusatz&&!d.ps?.includes(x.fach)&&x.fertig)||x.tag===HEUTE),reihung=(a,b)=>Number(!!b.laufend)-Number(!!a.laufend)||Number(!!b.da)-Number(!!a.da)||b.tag.localeCompare(a.tag);
  for(const [f,r] of Object.entries(R))if(r.ausgaben[0]&&!d.uebung?.includes(f)&&!d.ps?.includes(f)&&!recent.some(x=>x.fach===f&&x.da===r.ausgaben[0].datum))recent.push({fach:f,tag:r.ausgaben[0].datum,da:r.ausgaben[0].datum,folien:[],titel:aktuell(f)?.schlagzeile||f});
  return recent.sort(reihung)
 }
 const L=BetaLernen,S=BetaSerie;
 const aktiv=()=>{active=true};
 const fertigTag=()=>{active=false;betaStand(false)};
 // Je Vorlesung eine Zeile mit der neuesten Wochenausgabe. Eine steht groß oben: die mit einer Prüfung in zwei Tagen, sonst die neueste ungelesene. Am Tag davor ist es das Briefing. Ist alles gelesen, steht dort die Frage.
 const geschafft=f=>!!PROFIL.fertig?.[f];  // Prüfung geschafft (pruefung.js): Das Fach steht ganz unten und stellt keine Fragen mehr
 const offen=(d,f)=>{const t=R[f].ausgaben[0]?.datum;return !!t&&!geschafft(f)&&(!GELESEN?.has(f+'/'+t)||d.liste.some(x=>x.fach===f&&x.da===t&&x.oeffnen))};
 // „Gelesen“ meldet der Server schon nach zehn Sekunden. Was wirklich sitzt, sagen die verstandenen Teile
 const teileStand=f=>{const t=R[f].ausgaben[0]?.datum,a=t&&R[f].cache[t],alle=a?L.teile(a).map(x=>x.i):[],da=lernStand(f,t),weiter=alle.find(i=>!da.includes(i));return {n:alle.filter(i=>da.includes(i)).length,alle:alle.length,weiter}};
 const angefangen=f=>{const s=teileStand(f);return s.n>0&&s.n<s.alle};
 const wann=t=>{const n=tageBis(t.datum),w=n<=6?faellig(n):kurz(t.datum);return w[0].toUpperCase()+w.slice(1)+(t.zeit?', '+t.zeit+' Uhr':'')};
 const vom=(f,t)=>{const n=-tageBis(t);return (artKurz(f)?f+' '+artKurz(f):f)+' · '+(n===0?'heute':n===1?'gestern':n>0&&n<7?datum(t,{weekday:'long'}):datum(t,{day:'numeric',month:'long'}))};
 function skizze(f,a){  // Titelbild der Ausgabe. Bis es gezeichnet ist: ihr erstes Schaubild, sonst das Zeichen des Fachs
  const bild=a&&titelbild(f,a.datum),b=!bild&&a&&abschnitt(a,'zusammenfassung').match(/^```bild[\s\S]*?^```/m);
  return E('span',{class:'vo-bild','aria-hidden':'true','data-vo':a&&TITELBILD[f+'/'+a.datum]===''?f+'/'+a.datum:null},bild||b&&markdown(E('div'),b[0]).querySelector('svg')||glyph(f));
 }
 const punkte=l=>E('ul',{},l.map(x=>markdown(E('li',{}),x.satz,false,true)));
 const briefing=t=>E('article',{class:'vo-zeile vo-gross'},E('a',{class:'vo-link',href:'#/briefing/'+encodeURIComponent(t.fach)},skizze(t.fach,aktuell(t.fach)),
  E('span',{class:'vo-text'},small(t.titel||t.text||t.art),E('h2',{},wann(t)+': '+t.fach),punkte(L.wichtigstes(aktuell(t.fach))),E('span',{class:'knopf voll'},'Kurz wiederholen'))));
 function zeile(f,d,neu,termin,gross){
  const tag=R[f]?.ausgaben[0]?.datum,a=tag&&R[f].cache[tag],weiter=gross&&!offen(d,f)&&angefangen(f),gelesen=tag&&!offen(d,f)&&!weiter,saetze=a?L.wichtigstes(a):[],teil=a?teileStand(f):{n:0,alle:0};
  const lesen=a&&L.lesedauer(a),ohne=!tag&&(d.ps?.includes(f)||d.uebung?.includes(f));
  const stand=!neu||neu.laufend?'':neu.haelt?(tag?'Noch nicht vorbereitet':''):['wartet','laeuft'].includes(neu.job)?'Neue Ausgabe wird vorbereitet':neu.job==='pause'?'Automatik pausiert':neu.job==='fehler'?'Erstellung prüfen':neu.tag===HEUTE&&neu.zeit?'Heute um '+neu.zeit+' Uhr':'';
  const war=!termin&&BetaPruefung.vorbei(f);
  const fuss=[war&&E('a',{href:'#/pruefung/'+encodeURIComponent(f),class:'vo-termin'},'Prüfung vorbei: Wie ist sie gelaufen?'),termin&&(tag||!ohne)&&E('a',{href:termin.art==='Test'&&a?'#/briefing/'+encodeURIComponent(f):'#/kalender',class:'vo-termin'},wann(termin)+': '+(termin.titel||termin.text||termin.art)),
   KLAUSUR_FAECHER.has(f)&&!geschafft(f)&&E('a',{href:klausurAdresse(f),class:'vo-termin','data-klausur':f},klausurSatz(f)),
   stand&&E('span',{},stand),neu?.fehler&&E('span',{},neu.fehler),
   d.liste.some(x=>x.fach===f&&x.oeffnen)&&E('span',{},L.OEFFNEN)].filter(Boolean);
  return E('article',{class:'vo-zeile'+(gross?' vo-gross':'')+(gelesen?' vo-gelesen':'')},
   E('a',{class:'vo-link',href:'#/'+encodeURIComponent(f)+(tag?'/'+tag:''),onclick:()=>{if(weiter)LERN_ZIEL={key:f+'/'+tag,i:teil.weiter}}},skizze(f,a),
    E('span',{class:'vo-text'},small(tag?vom(f,tag):[ohne&&!termin?'':f,artLang(f)].filter(Boolean).join(' · ')),E('h2',{},a?.schlagzeile||(tag?'Wochenausgabe':ohne?termin?.titel||f:'Noch keine Wochenausgabe')),
     weiter?E('span',{class:'vo-satz'},teil.n+' von '+teil.alle+' Teilen verstanden'):gross&&saetze.length>1?punkte(saetze):a?!gelesen&&saetze[0]&&markdown(E('div',{class:'vo-satz'}),saetze[0].satz,false,true):!tag&&E('span',{class:'vo-satz'},R[f]?.druckt?'Wird gerade geschrieben. In ein paar Minuten kannst du sie lesen.':ohne?termin?wann(termin):'Hier findest du deine Unterlagen und Mitschriften.':hatMaterial(f)?d.an&&!d.ausnahmen?.includes(f)&&Object.values(R).some(r=>r.ausgaben.length)?'Kommt von selbst, sobald du eine andere gelesen hast. Oder erstell sie hier gleich.':'Deine Unterlagen sind da. Hier kannst du die erste erstellen.':'Kommt, sobald es Unterlagen gibt.'),
     gross&&a&&E('span',{class:'knopf voll'},weiter?'Weiter bei Teil '+(teil.weiter+1):gelesen?'Noch einmal lesen':'Lesen, '+lesen)),
    !gross&&a&&E('span',{class:'vo-zeit'},!gelesen?lesen:geschafft(f)||teil.n===teil.alle?[E('i',{class:'vo-haken','aria-hidden':'true'}),geschafft(f)?'geschafft':teil.alle?'verstanden':'gelesen']:teil.n?teil.n+' von '+teil.alle+' Teilen':'angesehen')),
   fuss.length>0&&E('p',{class:'vo-fuss'},fuss))
 }
 const paarName=p=>[p.fach,p.zu].sort().join(' | ');
 async function zweiFaecher(p){
  const alt=PROFIL;
  PROFIL_D.daten=PROFIL={...PROFIL,zweiFaecher:{...PROFIL.zweiFaecher,[paarName(p)]:true}};
  try{await PROFIL_D.speichern()}catch(e){PROFIL_D.daten=PROFIL=alt;status(e.message,true)}
  zeichne();
 }
 function render(d){
  if(!activated())return;
  const app=appZeile('OLAT · ');  // die Windows-App meldet ihren Stand selbst (kurse.js)
  const sync=!!app||ABGLEICH?.ok===true;
  const wartet=!ABGLEICH&&(ICH.pc||ICH.kopplung),selbst=ABGLEICH?.ok===false&&!ABGLEICH.autologin&&/abgelaufen/.test(ABGLEICH.text||'');  // jedes Mal selbst anmelden: Dagegen gibt es etwas
  const warning=app?'':ABGLEICH?.ok===false?'OLAT-Anmeldung prüfen':abgleichAlt()?'Letzten Abgleich prüfen':'';
  const recent=neueste(d).filter(x=>!geschafft(x.fach)),termine=L.termine().filter(t=>!geschafft(t.fach)||t.art!=='Test'||BetaPruefung.TEIL.test(t.titel||'')),plan=L.plan(recent,termine);
  const uebt=f=>(d.ps?.includes(f)||d.uebung?.includes(f))&&!R[f]?.ausgaben.length,alle=uniq([...Object.keys(R),...recent.map(x=>x.fach)]).filter(f=>!fachFehler||R[f]?.ausgaben.length);  // laden die Fächer nicht, wäre „Noch keine Ausgabe“ falsch
  const juengste=f=>R[f]?.ausgaben[0]?.datum||'',faecher=[...alle].sort((a,b)=>Number(geschafft(a))-Number(geschafft(b))||Number(uebt(a))-Number(uebt(b))||juengste(b).localeCompare(juengste(a))||a.localeCompare(b,'de'));
  const leer=!faecher.length&&!sync&&!wartet&&!warning&&!fachFehler;
  const info=app||warning||(sync?'Stand aus OLAT: '+new Date(ABGLEICH.zeit).toLocaleString('de-AT',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'}):wartet?'Warte auf ersten Abgleich':'Folien automatisch aus OLAT holen');
  const feed=E('div',{class:'vo-liste'}),karte=app&&abrufKarte('t-next'),kommt=karte&&abrufErste();  // kommt: Die erste Ausgabe entsteht gerade, mehr steht dann nicht da
  if(karte)feed.append(karte);
  if(fachFehler)feed.append(E('p',{role:'alert',class:'fehlertext'},fachFehler),button('Erneut versuchen',()=>location.reload(),true));
  if(leer)feed.append(E('section',{class:'t-next'},E('h2',{},'Deine erste Vorlesung'),E('p',{},'Such die Folien auf diesem Gerät aus. In ein paar Minuten liest du, was dran war.'),L.rein(),!IN_APP&&L.woher(),KLAUSUREN_AN&&E('p',{class:'t-oder'},'Schon beim Lernen? ',E('a',{href:'#/klausuren'},'Leg eine alte Klausur hinein'),' und sieh, was davon reicht.')));
  else if(wartet&&!sync||warning){
   const hinweis=!warning?'Der Zugang ist vorbereitet. Öffne die Einrichtung auf deinem PC oder Mac und melde dich bei OLAT an. Wir warten noch auf die erste Rückmeldung.':
    ABGLEICH?.ok===false?'Öffne das PC-Programm und melde dich erneut bei OLAT an.'+(selbst?' Damit das nicht wieder passiert, kann es das ab jetzt für dich tun.':''):'Schalte deinen Computer ein und prüfe das PC-Programm.';
   feed.append(E('section',{class:'t-next'},E('h2',{},warning||'Ein letzter Schritt am Computer'),E('p',{},hinweis),
    row(selbst?link('Automatische Anmeldung einschalten','#/einstellungen',true):link('Einrichtung prüfen','#/start',true),Object.assign(link('Unterlagen hochladen','#/unterlagen'),{ onclick:ulAuf }))))
  }
  if(d.warnung)feed.append(E('p',{role:'alert'},d.warnung));
  const lesbar=faecher.filter(juengste),dran=lesbar.filter(f=>!geschafft(f)),pruefung=termine.find(t=>t.art==='Test'&&tageBis(t.datum)<=2&&juengste(t.fach)),live=recent.find(x=>x.laufend);
  const nah=pruefung&&tageBis(pruefung.datum)<=1&&pruefung,morgen=nah&&aktuell(nah.fach)&&!gesperrt('briefing')&&!betaWeg('briefing')&&nah,oben=morgen?null:pruefung?.fach||lesbar.find(f=>offen(d,f))||dran.find(angefangen)||ruhig()&&(dran[0]||lesbar[0]);
  const reihe=f=>zeile(f,d,recent.find(x=>x.fach===f&&(x.laufend||!x.da&&x.tag>juengste(f))),termine.find(t=>t.fach===f&&t!==morgen),f===oben);
  const jetzt=live&&E('p',{class:'vo-gruss'},live.fach+' läuft gerade. ',E('a',{href:heft(live)},'Mitschreiben')),bei=f=>({fach:f,tag:juengste(f)});
  if(!lesbar.length){if(jetzt)feed.append(jetzt);if(!kommt)L.empfehlung(plan,feed,d)}
  else {
   // Eine Frage reicht für den Tag. Darum steht sie offen da, am PC neben der großen Karte, am Handy darunter
   const frage=E('section',{class:'t-quiz',tabindex:'-1','aria-label':'Eine Frage'}),gross=morgen||oben,zurueck=!d.tage&&!S.serie()&&GELESEN.size>0;  // wer nur Karten übt, war nicht weg
   const gruss=!live&&(faecher.every(geschafft)?'Alle Prüfungen geschafft. Genieß die freie Zeit.':!dran.length?'':zurueck?'Schön, dass du wieder da bist. Fang mit dem hier an, der Rest kann warten.'
    :!gross&&(S.geschafft()?'Für heute bist du fertig. Wer mag, nimmt noch eine Frage mit.':'Alles gelesen. Eine Frage, damit es hängen bleibt.'));
   if(dran.length&&!ruhig())L.blitz(oben?bei(oben):R[plan.fach]?.cache[plan.tag]?plan:bei(morgen?.fach||dran[0]),frage,aktiv,fertigTag,!!gross);  // die Frage gehört zur großen Karte: erst drei Sätze, dann antippen
   if(jetzt||gruss)feed.append(jetzt||E('p',{class:'vo-gruss'},gruss));
   feed.append(E('div',{class:'vo-oben'},gross&&(morgen?briefing(morgen):reihe(oben)),!ruhig()&&dran.length>0&&!(gross&&zurueck)&&frage,!ruhig()&&!nah&&S.karte));  // nach einer Pause wirklich nur eine Sache, vor einer Prüfung keine Erinnerung an morgen Abend
  }
  const paar=KURSE_DA&&FACHREGEL.doppelteFaecher?.(faecher,KURSE).find(p=>!PROFIL.teile?.[p.fach]&&!PROFIL.zweiFaecher?.[paarName(p)]),fertige=paar&&R[paar.fach]?.ausgaben.length;  // wieder getrennt heißt auch: zwei Fächer
  if(paar)feed.append(E('section',{class:'b-erinnern vo-doppelt','aria-labelledby':'vo-doppelt'},E('h3',{id:'vo-doppelt'},`Ist „${paar.fach}“ dasselbe Fach wie ${paar.zu}?`),
   E('p',{},`${fertige?`Bei Ja ${fertige>1?`sind die ${fertige} fertigen Ausgaben davon`:'ist die fertige Ausgabe davon'} ausgeblendet, bis du wieder trennst. `:''}Trennen geht jederzeit unter „Unterlagen“.`),
   E('div',{class:'knopfreihe'},button('Ja, zusammenlegen',()=>teileSetzen(paar.fach,'*',paar.zu,`${paar.fach} gehört jetzt zu ${paar.zu}.`)),button('Nein, zwei Fächer',()=>zweiFaecher(paar)))));
  // In der Liste stehen Ausgaben. Ein Proseminar hat keine: Es bekommt nur eine Zeile, wenn dort bald etwas fällig ist, sonst steht es klein darunter
  const klein=f=>lesbar.length>0&&uebt(f)&&!termine.some(t=>t.fach===f&&tageBis(t.datum)<=7),still=faecher.filter(klein);
  if(!kommt)for(const f of faecher)if(f!==oben&&!klein(f))feed.append(reihe(f));
  if(!kommt&&still.length)feed.append(E('p',{class:'vo-still'},'Ohne Wochenausgabe: ',still.map((f,i)=>[i?', ':'',E('a',{href:'#/'+encodeURIComponent(f)},artKurz(f)?f+' '+artKurz(f):f)])));
  if(sync&&!karte&&!faecher.length)feed.append(E('h2',{},'Bereit für deine erste Vorlesung'),E('p',{},'Neue Unterlagen erscheinen hier nach dem Abgleich.'),link('Jetzt mitschreiben','#/notizen',true));
  // Alles Weitere bleibt da, aber zugeklappt: Serie und Freunde
  const counts=Object.entries(R).flatMap(([f,r])=>r.ausgaben.map(x=>lernStand(f,x.datum).length)).reduce((a,b)=>a+b,0),ueben=E('div',{class:'t-right'},S.block,counts>0&&E('p',{class:'klein'},counts+(counts===1?' Lernabschnitt':' Lernabschnitte')+' bearbeitet'),S.freunde);
  const zu=(name,titel,...inhalt)=>E('details',{class:'vo-zu',id:'zu-'+name,open:!!$('zu-'+name)?.open},E('summary',{},titel),...inhalt);
  const mehr=E('div',{class:'vo-mehr',hidden:leer},
   !d.an&&d.faecher.some(f=>!d.ps?.includes(f)&&!d.uebung?.includes(f))&&zu('automatik','Neue Vorlesungen von selbst erklären lassen',E('section',{class:'t-auto'},...automatik(d,n=>{data=n;render(n)}))),
   ruhig()&&!nah&&S.karte,zu('ueben',S.titel,ueben));
  box.replaceChildren(E('header',{class:'t-head'},E('h1',{},'Deine Vorlesungen'),E('span',{id:'t-serie'},S.kurz())),feed,mehr,E('div',{class:'t-work',hidden:leer},E('a',{href:app?'#/kurse':'#/start'},info)));
  clearTimeout(reload);
  const refresh=async()=>{
   if(!activated())return;
   if(document.hidden||active||box.querySelector('details[open]')||!navigator.onLine){reload=setTimeout(refresh,30000);return}
   try{
    const vorher=JSON.stringify(data),ok=ABGLEICH?.ok;
    await holen();
    if(!ok)await abgleichHolen();
    if(activated()&&!active&&(nochmal||JSON.stringify(data)!==vorher||ok!==ABGLEICH?.ok)){
     nochmal=true;await Promise.all([laden(),kalenderLaden(true).catch(()=>{})]);nochmal=false;await abgleichHolen();betaStand();return
    }
    gezeigt=true;
    for(const x of box.querySelectorAll('[data-vo]'))titelbildDrucken(x.dataset.vo.slice(0,-11),x.dataset.vo.slice(-10),b=>{x.removeAttribute('data-vo');x.replaceChildren(b)});
   }catch{}
   reload=setTimeout(refresh,60000);
  };
  nachsehen=refresh;reload=setTimeout(refresh,30000);
 }
 addEventListener('hashchange',()=>{active=false});
 // Wer nach einer Mitteilung zurückkommt, sieht gleich, was neu ist, nicht erst beim nächsten Nachsehen in 30 s
 addEventListener('visibilitychange',()=>{if(!document.hidden){clearTimeout(reload);(nachsehen||betaStand)()}});
 // Beim Öffnen rufen vier Stellen fast zugleich. Darum gibt es nur eine Anfrage auf einmal, und was sie bringt, wird erst gezeigt, bevor die nächste losgeht.
 // Sie beginnt schon, während die Fächer noch laden. frisch=false: nur neu zeichnen, weil Kalender oder Abgleich da sind.
 const holen=()=>lauf??=(tag=>Promise.all([tag,abrufLaden(tag).catch(()=>{}),lernLaden(),L.stand.laden().catch(()=>{})]))(api('mein-tag'))
  .then(([{bilder,farben,...d}])=>{data=d;standDa({...d,bilder,farben});gezeigt=false}).finally(()=>{lauf=null});
 betaStand=async(frisch=true)=>{
  if(!activated())return;
  if(!box.children.length)box.append(E('p',{role:'status',class:'meta'},'Deine Vorlesungen werden geladen …'));
  const n=frisch?++seq:seq;  // neu zeichnen mit dem, was da ist, überholt keine laufende Anfrage
  try{
   if(!data||frisch&&gezeigt)await holen();
   if(fachLaden||n!==seq||!activated())return;
   await Promise.all(data.liste.filter(x=>x.da&&R[x.fach]&&!R[x.fach].ausgaben.some(a=>a.datum===x.da)).map(async x=>{R[x.fach].ausgaben=await ausgabenListe(x.fach)})).catch(()=>{});  // fertig geworden, während die Seite offen war
   const p=L.plan(neueste(data),L.termine());
   await Promise.all([...Object.entries(R).filter(([,r])=>r.ausgaben.length).map(([f,r])=>[f,r.ausgaben[0].datum]),...p.fehler?[[p.fach,p.tag]]:[]].map(([f,t])=>ausgabe(f,t).catch(()=>{})));if(n!==seq||!activated())return;  // für Titel, Vorschau und die Frage, die zuletzt falsch war
   if(!active){gezeigt=true;render(data);vorratZu(true)}
   if(!NOTEN&&darf('noten'))notenLaden().then(()=>betaStand(false)).catch(()=>{});  // selbst eingetragene Prüfungen: erst danach, denn dafür lädt die App auch alle Onlinetests
  }catch(e){if(!box.querySelector('.vo-liste'))box.replaceChildren(E('p',{},e.message),link('Mitschrift öffnen','#/notizen',true),button('Erneut versuchen',betaStand));else status(e.message,true)}
 };
})();
