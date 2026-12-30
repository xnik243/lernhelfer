import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {semester} from './semester.mjs';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const db=new DatabaseSync(':memory:');
db.exec("create table konten(id integer primary key);insert into konten values(1);create table dateien(konto integer,pfad text primary key,inhalt blob,sha text);create table nutzung(konto integer,was text,tag text,n integer,usd real)");
function datei(path,obj,sha='v1'){db.prepare('insert or replace into dateien values(1,?,?,?)').run(path,Buffer.from(typeof obj==='string'?obj:JSON.stringify(obj)),sha);}
let heute='2026-12-01',uhr='09:00',anzahl=0,grenze=.4;
const config={db,ablegen:(id,p,b)=>datei(p,b.toString()),muss:k=>k,nein:(code,text)=>{throw Object.assign(new Error(text),{code});},kontoMit:id=>({id}),stufe:()=>({tarif:'a'}),budget:()=>grenze,monat:()=>heute.slice(0,7),
 heute:()=>heute,uhr:()=>uhr,plus:(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10),aktiv:new Map(),atomar:f=>f(),originale:{stand:()=>({})},
 ausgeben:async(k,x,alt,r,b)=>{assert.equal(r,.075);anzahl++;b(.07);const sha='a'+anzahl;datei('lernseiten/'+x.fach+'/'+x.tag+'.md','md',sha);return sha;}};
const fach=(f,t)=>datei('faecher/'+f+'.json',{dateien:[{datei:'VO/Kapitel.pdf',text:t+' Ein Satz zur Vorlesung.',art:'folien'}]});
fach('VWL','Angebot');
datei('kalender/OLAT.ics','BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:VO VWL\nDTSTART:20261201T090000\nDTEND:20261201T110000\nRRULE:FREQ=WEEKLY;COUNT=4\nEND:VEVENT\nEND:VCALENDAR');
let s=semester(config);
const k={id:1};
await s.tick();assert.equal(anzahl,0);
s.routen['POST /api/automatik']({k,b:{an:true,aus:[]}});
s.getan(1,'heft');  // ein genutztes Konto; was ohne Nutzung gilt, prüft der Teil „Kostenbremse“
const gelesen=(fach,tag)=>s.routen['POST /api/uni-antwort']({k,b:{art:'gelesen',fach,tag}});
await s.tick();assert.equal(anzahl,0);
assert.ok(s.tagStand(k).liste.some(x=>x.laufend));
uhr='12:00';s.tagStand(k);
db.exec("update uni_job set status='laeuft'");
s=semester(config);
await Promise.all([s.tick(),s.tick()]);assert.equal(anzahl,1);
await s.tick();assert.equal(anzahl,1);
fach('VWL','Ergänzung');await s.tick();assert.equal(anzahl,2);
heute='2026-12-10';await s.tick();assert.equal(anzahl,2);
gelesen('VWL','2026-12-01');gelesen('VWL','2026-12-01');await s.tick();
assert.deepEqual(s.tagStand(k).gelesen,['VWL/2026-12-01']);
assert.ok(s.tagStand(k).liste.some(x=>x.job==='pause'));
grenze=2;db.exec('update uni_job set ab=0');await s.tick();assert.equal(anzahl,3);
fach('Ethik','Einführung');await s.tick();assert.equal(anzahl,4);await s.tick();assert.equal(anzahl,4);
s.routen['POST /api/automatik']({k,b:{an:true,aus:['Ethik']}});
heute='2026-12-11';fach('Ethik','Neuer Stoff');await s.tick();assert.equal(anzahl,4);
// Prüfung geschafft (Profil fertig): keine neue Ausgabe mehr, bis er es zurücknimmt
const ethik=()=>{s.tagStand(k);return db.prepare("select count(*) n from uni_job where fach='Ethik' and tag='2026-12-11'").get().n;};
datei('profil.json',{fertig:{Ethik:'2026-12-11'}});s.routen['POST /api/automatik']({k,b:{an:true,aus:[]}});assert.equal(ethik(),0);datei('profil.json',{});assert.equal(ethik(),1);
db.exec("delete from uni_job where fach='Ethik' and tag='2026-12-11'");
console.log('Automatik OK · geschlossen, vor/nach VO, doppelter Start, Neustart, Nachtrag, halbes Budget, Themen, Fachpause');
// Fach-Übersicht: Vorschau einer Ausgabe und Übungen (UE) ohne Wochenausgabe, Einheiten aus „Week N“
import {vorschau,nummer} from './semester.mjs';
const md='Meta\n\n## Auf einen Blick\n- Letzte VO: **Elastizitäten** zeigen, wie stark die Nachfrage auf den Preis reagiert. Danach kommt mehr.\n\n## Zusammenfassung der letzten Einheit\n**Das Wichtigste:**\n- Punkt\n### Preiselastizität\nText\n### Kreuzpreis \\(e_{xy}\\)\nText\n\n## Übungsaufgaben\n### Nicht zählen\n\n```json\n{"schlagzeile":"Wie stark reagiert die Nachfrage?"}\n```';
const v=vorschau(md);
assert.equal(v.schlagzeile,'Wie stark reagiert die Nachfrage?');
assert.ok(v.vorschau.startsWith('Elastizitäten zeigen'),v.vorschau);
assert.deepEqual(v.themen,['Preiselastizität','Kreuzpreis e{xy}']);
assert.equal(v.teile,2);
assert.equal(nummer('UE Week 3/Feedback.pdf'),3);assert.equal(nummer('UE Task lists/Task list 10.docx'),10);assert.equal(nummer('VO/Folien 2026.pdf'),0);
db.exec('delete from dateien');heute='2026-10-20';uhr='12:00';
datei('faecher/Englisch.json',{dateien:[['UE Week 1/Corporate Language.pdf','Corporate language is the shared language of a company and its employees.'],
 ['UE Week 2/Small talk.pdf','Small talk builds relationships before business is discussed in a meeting.'],['UE Task lists/Task list 2.docx','Prepare three questions for your partner.']]
 .map(([d,text])=>({datei:d,text,art:'folien'}))});
datei('kalender/Uni.ics','BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:UE Englisch\nDTSTART:20261006T090000\nDTEND:20261006T110000\nRRULE:FREQ=WEEKLY;COUNT=3\nEND:VEVENT\nEND:VCALENDAR');
datei('lernseiten/Englisch/2026-10-14.md',md,'e1');
s.routen['POST /api/automatik']({k,b:{an:true,aus:[]}});
const ue=s.tagStand(k),eng=ue.liste.filter(x=>x.fach==='Englisch'&&!x.zusatz);
assert.deepEqual(ue.uebung,['Englisch']);
assert.deepEqual(eng.map(x=>x.titel),['Corporate Language','Small talk','UE Englisch']);
assert.equal(eng[1].folien.length,2);
assert.ok(eng.every(x=>!x.aktiv&&!x.da));
assert.equal(db.prepare("select count(*) n from uni_job where fach='Englisch'").get().n,0);
assert.equal(s.routen['GET /api/ausgaben-vorschau']({k}).faecher.Englisch[0].schlagzeile,'Wie stark reagiert die Nachfrage?');
console.log('Übersicht OK · Vorschau, Übung ohne Wochenausgabe');
// Fokus VO: ein reines PS-Fach bekommt keine Wochenausgabe, außer das Profil wünscht sie (psAusgabe); Einheiten aus „EH N“
assert.equal(nummer('PS Folien/EH 3 - KB.pdf'),3);assert.equal(nummer('PS Folien/EH 10 - KB.pdf'),10);
db.exec('delete from dateien');db.exec('delete from uni_job');
datei('faecher/BWL.json',{dateien:[['PS Folien/EH 1 - KB.pdf','Wissenschaftliches Arbeiten beginnt mit einer klaren Forschungsfrage.'],
 ['PS Folien/EH 2 - KB.pdf','Ein Absatz hat einen Kernsatz und belegt ihn mit Quellen nach APA.'],['PS Aufgabenliste/Aufgaben.pdf','Abgabe des Exposés bis Ende Oktober über OLAT.']]
 .map(([d,text])=>({datei:d,text,art:'ps'}))});
datei('kalender/Uni.ics','BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:PS BWL\nDTSTART:20261006T090000\nDTEND:20261006T110000\nRRULE:FREQ=WEEKLY;COUNT=3\nEND:VEVENT\nEND:VCALENDAR');
let p=s.tagStand(k),bwl=p.liste.filter(x=>x.fach==='BWL'&&!x.zusatz);
assert.deepEqual(p.ps,['BWL']);assert.equal(bwl.length,3);
assert.deepEqual(bwl[0].folien.map(x=>x.datei),['PS Folien/EH 1 - KB.pdf']);
assert.ok(bwl.every(x=>!x.aktiv));
assert.equal(db.prepare("select count(*) n from uni_job where fach='BWL'").get().n,0);
datei('profil.json',{psAusgabe:{BWL:true}});
p=s.tagStand(k);bwl=p.liste.filter(x=>x.fach==='BWL'&&!x.zusatz);
assert.deepEqual(p.ps,[]);assert.ok(bwl.every(x=>x.aktiv));
// Verschiebt OLAT einen Termin einer Serie, steht er für sich da (RECURRENCE-ID) und an seinem alten Tag nicht mehr. Eine andere Serie am selben Tag bleibt
datei('kalender/Uni.ics','BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:a\nSUMMARY:PS BWL\nDTSTART:20261006T090000\nDTEND:20261006T110000\nRRULE:FREQ=WEEKLY;COUNT=3\nEND:VEVENT\n'
 +'BEGIN:VEVENT\nUID:a\nRECURRENCE-ID;TZID=Europe/Vienna:20261013T090000\nSUMMARY:PS BWL\nDTSTART:20261015T090000\nDTEND:20261015T110000\nEND:VEVENT\nEND:VCALENDAR');
assert.deepEqual(s.tagStand(k).liste.filter(x=>x.fach==='BWL'&&!x.zusatz).map(x=>x.tag),['2026-10-06','2026-10-15','2026-10-20']);
console.log('PS OK · keine Wochenausgabe ohne Wunsch, Einheiten aus EH N, Opt-in');
// VO ohne Plan (Mathe): nur das neueste Thema samt PS dazu statt aller Kursdateien, Platz an den großen Foliensatz, nächste Termine aus dem Kalender
import {thema,aktuell,platzFuer} from './semester.mjs';
assert.equal(thema('Ressourcen VO/Thema-7-Wahrscheinlichkeitsrechnung.pdf'),7);assert.equal(thema('Ressourcen PS/PS-7a-W.pdf'),7);
assert.equal(thema('VO/WiSe2026_GL_vo11.pdf'),11);assert.equal(thema('VO_02-Geschichte-261007-08.pdf'),2);assert.equal(thema('VO/Kapitel.pdf'),0);
assert.equal(thema('Ressourcen VO/Thema-0-Syllabus.pdf'),0);assert.equal(thema('Lieferantenvo 3.pdf'),0);
const m=[['Ressourcen VO/Thema-6-Analysis2.pdf','folien'],['Ressourcen VO/Thema-7-W.pdf','folien'],['Ressourcen PS/PS-7a-W.pdf','ps'],['Ressourcen PS/PS-8-Vorschau.pdf','ps'],['FAQ/faq.html','folien']].map(([datei,art])=>({datei,art}));
assert.deepEqual(aktuell(m).map(x=>x.datei),['Ressourcen VO/Thema-7-W.pdf','Ressourcen PS/PS-7a-W.pdf']);
assert.equal(aktuell(m.slice(4)).length,1);
const gross={text:'x'.repeat(50000)},klein={text:'y'.repeat(2000)},pl=platzFuer([gross,klein],36000);
assert.equal(pl.get(klein),2000);assert.equal(pl.get(gross),34000);
db.exec('delete from dateien');db.exec('delete from uni_job');heute='2026-12-16';uhr='18:00';
const lang='Wahrscheinlichkeit '.repeat(3000);
datei('faecher/Mathematik.json',{dateien:[['Ressourcen VO/Thema-6-Analysis2.pdf','Partielle Ableitungen und Extremstellen.'],['Ressourcen VO/Thema-7-W.pdf',lang],
 ['Ressourcen/Thema-7-W.pdf',lang],['Ressourcen PS/PS-7a-W.pdf','Aufgabe: Verteilungsfunktion und Quantile berechnen.'],['Ressourcen VO/Thema-0-Syllabus.pdf','Syllabus mit allen Themen und Terminen.']]
 .map(([d,text])=>({datei:d,text,art:d.includes(' PS/')?'ps':'folien'}))});
datei('kalender/Uni.ics','BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:VO Mathematik\nDTSTART:20261209T131500\nDTEND:20261209T144500\nRRULE:FREQ=WEEKLY;COUNT=3\nEND:VEVENT\n'+
 'BEGIN:VEVENT\nSUMMARY:PS Mathematik\nDTSTART:20261221T164500\nDTEND:20261221T181500\nEND:VEVENT\nEND:VCALENDAR');
datei('profil.json',{});
let job;config.ausgeben=async(k,x,alt,r,b)=>{job=x;b(.01);const sha='m1';datei('lernseiten/'+x.fach+'/'+x.tag+'.md','md',sha);return sha;};
s=semester(config);s.getan(1,'heft');s.routen['POST /api/automatik']({k,b:{an:true,aus:[]}});await s.tick();
assert.equal(job?.tag,'2026-12-16');
assert.deepEqual(job.teile.map(x=>x.datei).sort(),['Ressourcen PS/PS-7a-W.pdf','Ressourcen VO/Thema-7-W.pdf','Ressourcen/Thema-7-W.pdf']);
assert.equal(job.naechste.VO.tag,'2026-12-23');assert.equal(job.naechste.PS.tag,'2026-12-21');assert.equal(job.naechste.PS.zeit,'16:45');
console.log('VO ohne Plan OK · neuestes Thema, Platz für große Folien, nächste Termine');
// Jedes Studium: Kalendertermine landen beim richtigen Fach, auch wenn ein Name im anderen steckt
import {fachZu} from '../beta/fach.mjs';
for(const [lv,faecher,soll] of [
  ['VO Mathematische Methoden der Physik 1',['Mathematik','Mathematische Methoden der Physik'],'Mathematische Methoden der Physik'],
  ['VO Mathematische Methoden der Physik 1',['Mechanik'],undefined],  // kein Fach des Kontos: keins erfinden
  ['VO Anorganische Chemie',['Organische Chemie','Anorganische Chemie'],'Anorganische Chemie'],
  ['VO Europäisches Recht',['Recht','Europäisches Recht'],'Europäisches Recht'],
  ['VO Physik II',['Physik I','Physik II'],'Physik II'],
  ['VO Experimentalphysik 1',['Physik'],'Physik'],
  ['VO Grundlagen der Volkswirtschaft',['BWL','VWL'],'VWL'],['PS Einführung in die Betriebswirtschaft',['BWL','VWL'],'BWL'],  // Namen von holen.py
  ['VO Strafrecht',['Recht'],'Recht'],['VO Theorien der Gerechtigkeit',['Statistik'],undefined],['VO Statistische Methoden',['Statistik'],'Statistik'],
  ['VO Statistik für Psychologie',['Psychologie','Statistik'],'Statistik'],  // was zuerst steht, ist das Fach
  ['VO Zoologie und Ökologie',['Ökologie','Zoologie'],'Zoologie'],
  ['VO Physik II',['Physik I'],undefined],['VO Physikalische Chemie',['Physik'],undefined],['VO Kultur und Raum',['R'],undefined],  // lieber keins als ein falsches
  ['VO Anorganische Chemie',['Organische Chemie'],undefined],['VO Theorien der Gerechtigkeit',['Recht'],undefined],
  ['VO Mathematische Methoden der Physik',['Mathematik','Physik'],'Mathematik'],  // dort liegen die Unterlagen von holen.py
  ['VO Mikroökonomik',['Makro','Mikro'],'Mikro'],['VO Biologie',['Bio'],'Bio'],  // selbst vergebene Kurznamen
  ['VO Biologie',['','–'],undefined]])
  assert.equal(fachZu(lv,faecher),soll,`${lv} bei ${faecher}`);
db.exec('delete from dateien');db.exec('delete from uni_job');heute='2026-10-20';
const bio=(...f)=>f.forEach(x=>datei(`faecher/${x}.json`,{dateien:[{datei:'VO/Kapitel.pdf',text:`Ein Satz zur Vorlesung ${x}.`,art:'folien'}]}));
const tage=f=>s.tagStand(k).liste.filter(x=>x.fach===f&&x.zeit).map(x=>x.tag);
const ics=(...l)=>datei('kalender/Uni.ics','BEGIN:VCALENDAR\n'+l.map(([lv,tag])=>`BEGIN:VEVENT\nSUMMARY:${lv} (LV 700100-0 26W)\nDTSTART:${tag}T090000\nDTEND:${tag}T100000\nEND:VEVENT\n`).join('')+'END:VCALENDAR');
bio('Organische Chemie','Anorganische Chemie');ics(['VO Organische Chemie','20261005'],['VO Anorganische Chemie','20261006']);
assert.deepEqual([tage('Organische Chemie'),tage('Anorganische Chemie')],[['2026-10-05'],['2026-10-06']]);
datei('profil.json',{aus:['Anorganische Chemie']});  // ausgeblendet: seine Termine gehören trotzdem nicht dem anderen Fach
assert.deepEqual(tage('Organische Chemie'),['2026-10-05']);
datei('profil.json',{teile:{'Anorganische Chemie':{'*':'Organische Chemie'}}});  // zusammengelegt: seine Termine ziehen mit
assert.deepEqual(tage('Organische Chemie'),['2026-10-05','2026-10-06']);
datei('profil.json',{});db.exec("delete from dateien where pfad glob 'faecher/*'");bio('Chemie');datei('faecher/Allgemeine Chemie.json',{dateien:[]});ics(['VO Allgemeine Chemie','20261005']);
assert.deepEqual(tage('Chemie'),[]);  // noch leeres Fach: seine Termine gehören trotzdem nicht dem anderen
// Kalender kommt erst später dazu: Vergangene Termine ohne eigene Datei holt die Automatik nicht nach, sonst entstünde neunmal dieselbe Ausgabe
db.exec('delete from dateien');db.exec('delete from uni_job');db.exec('delete from automatisch');bio('Chemie');uhr='12:00';
s.routen['POST /api/automatik']({k,b:{an:true,aus:[]}});await s.tick();
heute='2026-12-20';ics(...['20261102','20261109','20261116','20261123','20261130','20261207','20261214'].map(t=>['VO Chemie',t]));
s.tagStand(k);
assert.deepEqual(db.prepare("select tag from uni_job where tag>'2026-10-20'").all().map(x=>x.tag),['2026-12-14']);
// echte Titel aus dem öffentlichen Vorlesungsverzeichnis, aus allen Fakultäten: jeder findet unter allen anderen sein eigenes Fach
const TITEL=[
  'VO Architekturtheorie','VO Architekturtheorie 2','SL Baugeschichte 1','VO Städtebau',
  'VU CAD Aufbaukurs','VU CAD Vertiefung','VO Vermessungskunde','UE Vermessungskunde 1',
  'UE Vermessungskunde Rechenübungen','VO Infrastruktur - Straße','UE Infrastruktur - Straße','VO Infrastruktur - Schiene',
  'VU Signale und Systeme 1','VO Einführung in die Programmierung','VU Einführung in die Programmierung: Programmieren mit Python','VU Einführung in die Programmierung: Programmieren mit R',
  'VO Einführung in die Theoretische Informatik','VU Brückenkurs Mathematik (optional)','VU Brückenkurs Informatik','VO Moderne Physik',
  'VU Physik für Materialwissenschaften','VO Botanik','VO Zoologie','VO Mikrobiologie',
  'VO Ökologie','VO Ökologie der Mikroorganismen','VO Bodenmikrobiologie','VO Experimentalvorlesung Allgemeine Chemie',
  'VO Chemisches Rechnen','VO Analytische Chemie I','VO System Erde 1','VO Raum und Zeit',
  'VU Datenanalyse II: Analyse und Visualisierung geografischer Daten mit Datenbanken und Geoinformationssystemen','VU Geoinformationssysteme','VO Einführung in das Privatrecht','VO Einführung in das öffentliche Recht',
  'VO Juristische Methoden und ihre Anwendung','VU Praxisorientierte Einblicke in das Arbeits- und Sozialrecht','VO Gender, Diversität und Management','PS Gender, Diversity und Management',
  'SE Unternehmensführung','VU Wirtschaft integrativ verstehen (CU WiWi 07)','VO Nachhaltiges Tourismusmanagement','VU Operatives Innovationsmanagement',
  'VO Fundamentals of Economics','VU Microeconomics','SL Introduction to Economics','VO Soziologische Perspektiven und Denkweisen 1: Einführung in die Soziologie',
  'VU Quantitative Sozialforschung und Grundlagen der Statistik','VO Markt, Staat, soziale Institutionen','VU Programmieren, Visualisieren und Kommunizieren politikwissenschaftlicher Forschungsergebnisse','VU Markt- und Konsumpsychologie I',
  'VU Markt- und Konsumpsychologie II','VO Sportökonomik','VO Spezifische Aspekte der Sportwissenschaft: Sex und Gender','VO Gewalt und Konflikte in Erziehung und Bildung',
  'VO Disability Studies in Bildung und Erziehung','VO Grundlagen schulischer Inklusion','SE Bildung für nachhaltige Entwicklung','VO Einleitung in das Alte Testament',
  'VO Einleitung in das Neue Testament','VO Rechtliche Grundlagen von Bildung, Beratung und Seelsorge','SE Ethik II: Wirtschaftsethik','VO Hell: A Guided Tour',
  'UE Englisch Aufbaustufe IV (B2+)','UE Online-Kurs: English: Academic Writing for Medical Students','UE Bosnisch/Kroatisch/Montenegrinisch/Serbisch Ia','UE Russisch Ia',
  'UE Russisch Ib','UE Russisch III','UE Sprachkurs: Deutsch im Vergleich zu Japanisch und Chinesisch','VO Basiswissen Neuzeit',
  'VO Basiswissen Wirtschafts-, Sozial- und Umweltgeschichte','VO Ethik I','VO Formale Logik',
];
// Fächer heißen wie der ganze Titel oder gekürzt wie bei holen.py (kursname): ohne „Einführung in die“, bis zum Doppelpunkt, höchstens vier Wörter
const ganz=t=>t.slice(3),kurz=t=>ganz(t).replace(/^(?:(?:einführung|grundlagen)\s+(?:in\s+)?(?:(?:die|das|den|der)\s+)?)+/i,'').split(/:|\s[–-]\s/)[0].replaceAll('/','-').split(/\s+/).slice(0,4).join(' ');
for(const name of [ganz,kurz]){
  const namen=TITEL.map(name);
  for(const liste of [namen,namen.toReversed()])for(const t of TITEL)assert.equal(fachZu(t,liste),name(t));
}
console.log('Jedes Studium OK · Fach zum Termin, ausgeblendet, zusammengelegt');
// Kurse der Windows-App: Titel, Nummer der Lehrveranstaltung, Fach (kurse.json)
import {abrufLaeuft,doppelteFaecher,kursFach,kursTitel,kursWahl,lvNummer,ohneArt,ordnerNamen,pruefungAus,probenWahl,terminFach,wartetAufVorlesung} from '../beta/fach.mjs';
for(const [t,soll] of [['VO Statistik (LV 432002-0 26W)','2026W432002'],['VO Statistik (2026W432002 Gruppe 0)','2026W432002'],['2027S432002 VO Statistik','2027S432002'],
  ['VO Statistik',undefined],['Raum 2026W4320021',undefined],[undefined,undefined]])assert.equal(lvNummer(t),soll,String(t));
for(const [t,...soll] of [['2026W432001 VO Grundlagen der Volkswirtschaft','2026W432001','VO','Grundlagen der Volkswirtschaft'],['2026W432001-0  PR  Anatomie','2026W432001','PR','Anatomie'],
  ['PS Statistik',undefined,'PS','Statistik'],['IT Recht',undefined,undefined,'IT Recht'],['VOR dem Studium',undefined,undefined,'VOR dem Studium'],['Statistik (2026W432001)','2026W432001',undefined,'Statistik']]){
  const x=kursTitel(t);assert.deepEqual([x.lv,x.art,x.name],soll,t);}
// Ein Kurs nach dem anderen; da: Fächer, die es schon gibt, weg: Namen, an denen noch etwas hängt, funde: wo seine PDFs byte-gleich liegen
const zuordnen=(liste,da=[],weg=[])=>{let kurse=[];const wo=[];
  for(const [kurs,titel,funde=[],heisst,was] of liste){const x=kursFach({kurs,titel,funde,heisst,was},kurse,da,weg),i=kurse.findIndex(k=>k.kurs===kurs&&k.fach===x.fach);
    kurse=i<0?[...kurse,x]:kurse.with(i,x);wo.push(x.fach);}
  return {wo,kurse};};
const VWL='2026W432001 VO Grundlagen der Volkswirtschaft',VWLPS='2026W432002 PS Grundlagen der Volkswirtschaft',beide=[['VWL'],['VWL','BWL'],[]];
for(const [was,liste,da,weg,soll] of [
  ['bewiesen: das vorhandene Fach, die Übung kommt dazu',[['1',VWL,beide],['2',VWLPS]],['BWL','VWL'],[],['VWL','VWL']],
  ['eine von zwei PDFs beweist nichts',[['1',VWL,[['VWL'],[]]]],['VWL'],[],['Grundlagen der Volkswirtschaft']],
  ['hat der Kurs nur eine, genügt sie',[['1',VWL,[['VWL']]]],['VWL'],[],['VWL']],
  ['in zwei Fächern: kein Beweis',[['1',VWL,[['VWL','BWL'],['VWL','BWL']]]],['BWL','VWL'],[],['Grundlagen der Volkswirtschaft']],
  ['in einem anderen liegen nur zwei davon',[['1',VWL,[['VWL','BWL'],['VWL','BWL'],['VWL'],[],[]]]],['BWL','VWL'],[],['VWL']],['zwei von fünf genügen',[['1',VWL,[[],[],['VWL'],[],['VWL']]]],['BWL','VWL'],[],['VWL']],
  ['eine von fünf nicht',[['1',VWL,[[],[],['VWL'],[],[]]]],['BWL','VWL'],[],['Grundlagen der Volkswirtschaft']],
  ['Fach gibt es nicht mehr',[['1',VWL,[['VWL'],['VWL']]]],['BWL'],[],['Grundlagen der Volkswirtschaft']],
  ['zweite Vorlesung mit denselben PDFs bleibt getrennt',[['1',VWL,beide],['2','2026W432009 VO Volkswirtschaft',beide]],['BWL','VWL'],[],['VWL','Volkswirtschaft']],
  ['der Name allein ist kein Beweis',[['1','2026W1 VO Statistik'.replace('W1','W400001')]],['statistik'],[],['Statistik Winter 2026']],
  ['auch nicht der eines gelöschten Fachs mit Ausgaben',[['1','2026W400001 VO Statistik']],[],['Statistik'],['Statistik Winter 2026']],
  ['ohne Nummer keine gemeinsame Zeit, also getrennt',[['1','VO Statistik'],['2','PS Statistik'],['3','Statistik']],[],[],['Statistik','Statistik 2','Statistik 3']],
  ['dieselbe Vorlesung doppelt gehalten, dazu eine Übung',[['1','2026W400001 VO Recht I'],['2','2026W400002 VO Recht I'],['3','2026W400003 UE Recht I'],['4','2026W400004 VO Recht II']],[],[],['Recht I','Recht I','Recht I','Recht II']],
  ['neues Semester: neuer Kurs, neues Fach, auch mit denselben PDFs',[['1','2026W400001 VO Statistik',[['Statistik']]],['2','2027S400001 VO Statistik',[['Statistik'],['Statistik']]],['3','2027S400002 PS Statistik']],['Statistik'],[],['Statistik','Statistik Sommer 2027','Statistik Sommer 2027']],
  ['dieselbe Nummer, anderes Semester',[['1','2026W400001 VO Statistik'],['1','2027S400001 VO Statistik'],['1','2027S400001 VO Statistik und Daten']],[],[],['Statistik','Statistik Sommer 2027','Statistik Sommer 2027']],
  ['dieselbe Nummer, zurück ins erste Semester',[['1','2026W400001 VO Statistik'],['1','2027S400001 VO Statistik'],['1','2026W400001 VO Statistik'],['1','2026W400001 VO Statistik']],[],[],['Statistik','Statistik Sommer 2027','Statistik','Statistik']],
  ['ohne Nummer bewiesen, später zeigt sie ein anderes Semester',[['1','2026W400001 VO Statistik'],['2','UE Statistik',[['Statistik']]],['2','2027S400005 UE Statistik'],['2','2027S400005 UE Statistik']],['Statistik'],[],['Statistik Winter 2026','Statistik','Statistik','Statistik']],
  ['ohne Nummer bewiesen, das Fach hat ein anderes Semester',[['1','2026W400001 VO Statistik',[['Statistik']]],['2','UE Statistik',[['Statistik']]],['2','2027S400005 UE Statistik'],['2','2027S400005 UE Statistik']],['Statistik'],[],['Statistik','Statistik','Statistik Sommer 2027','Statistik Sommer 2027']],
  ['Übung ohne Nummer: nicht zur Vorlesung gleichen Namens',[['1','2026W400001 VO Statistik'],['2','PS Statistik']],[],[],['Statistik','Statistik 2']],
  ['Zeichen im Namen zählen',[['1','2026W700001 VO C++'],['2','2026W700002 PS C#'],['3','2026W700003 PS c++']],[],[],['C++','C#','C++']],
  ['dieselbe Nummer läuft weiter',[['1','2026W400001 VO Statistik'],['1','2026W400001 VO Statistik (läuft bis Juni)'],['1','Statistik']],[],[],['Statistik','Statistik','Statistik']],
  ['lange und verbotene Namen',[['1','2026W400001 VO Einführung in die Grundlagen der Volkswirtschaftslehre'],['2','2026W400002 VO Medien/Recht: Theorie?'],['3','2026W400003 VU '+'x'.repeat(60)],['4','2026W400004 VO ...'],['5','2027S400001 VO Datenanalyse II: Analyse und Visualisierung geografischer Daten']],[],[],
    ['Einführung in die Grundlagen','Medien-Recht- Theorie?'.replace('?',''),'x'.repeat(40),'Kurs','Datenanalyse II']]])
  assert.deepEqual(zuordnen(liste,da,weg).wo,soll,was);
// Der kurze Name von der KI: Vorlesung und Proseminar mit verschiedenen Titeln sind ein Fach, zwei verschiedene Vorlesungen nie. Vorhandenes geht vor
{const VO='2026W434001 VO Betriebswirtschaftliches Denken und Management',PS='2026W436307 PS Einführung in die Betriebswirtschaft',UE='2026W433302 UE Wirtschaftssprachliche Lehrveranstaltung: Wirtschaftsenglisch 1: Communication In Bu';
  for(const [was,liste,da,soll] of [['ein Fach',[['1',VO,[],'BWL'],['2',PS,[],'bwl']],[],['BWL','BWL']],['die Übung zuerst',[['2',PS,[],'BWL'],['1',VO,[],'BWL']],[],['BWL','BWL']],
    ['zweite Vorlesung',[['1',VO,[],'BWL'],['2','2026W434005 VO Rechnungswesen',[],'BWL']],[],['BWL','Rechnungswesen']],['Kurs ohne Nummer',[['1','Mathematik',[],'Mathematik'],['2','2026W436300 PS Mathematik A',[],'Mathematik'],['3','Mathe-Treff',[],'Mathematik']],[],['Mathematik','Mathematik','Mathe-Treff']],['anderes Semester',[['1',VO,[],'BWL'],['2','2027S436307 PS Einführung in die Betriebswirtschaft',[],'BWL']],[],['BWL','BWL Sommer 2027']],
    ['ein Angebot ist kein Teil der Vorlesung',[['1','2026W400001 VO Mathematik A',[],'Mathematik','vorlesung'],['2','Mathe-Treff',[],'Mathematik','angebot']],[],['Mathematik','Mathe-Treff']],
    ['zwei Vorlesungen verschiedener Art',[['1','2026W400001 VO Mathematik A',[],'Mathematik'],['2','2026W400002 VU Mathematik der Finanzmärkte',[],'Mathematik'],['3','2026W400003 PS Mathematik A',[],'Mathematik']],[],['Mathematik','Mathematik der Finanzmärkte','Mathematik']],
    ['auch nicht über das PS dazwischen',[['1','2026W400001 VO Mathematik für Wirtschaft',[],'Mathematik'],['2','2026W400002 PS Rechnen',[],'Mathematik'],['3','2026W400003 VU Mathematik der Finanzmärkte',[],'Mathematik'],['4','Vorkurs',[],'Mathematik','vorlesung']],[],['Mathematik','Mathematik','Mathematik der Finanzmärkte','Vorkurs']],
    ['früher ohne kurzen Namen geholt',[['1',VO],['1',VO,[],'BWL'],['2',PS,[],'BWL']],[],['Betriebswirtschaftliches Denken','Betriebswirtschaftliches Denken','Betriebswirtschaftliches Denken']],
    ['selbst angelegt: nur mit Beweis',[['1',VO,[],'BWL']],['BWL'],['BWL Winter 2026']],['gleiche PDFs gehen vor',[['1',VO,[['Mein Fach']],'BWL']],['Mein Fach'],['Mein Fach']],
    ['ohne die KI: das Genaue statt der Sammelbezeichnung',[['1',UE]],[],['Wirtschaftsenglisch 1']]])assert.deepEqual(zuordnen(liste,da).wo,soll,was);}
{const {kurse}=zuordnen([['1','2026W400001 VO Statistik'],['1','2027S400001 VO Statistik']]);assert.deepEqual(kurse.map(k=>k.lv),['2026W400001','2027S400001'],'der alte Eintrag bleibt für die alten Termine');}
{const alle=TITEL.map((t,i)=>[String(i),`2026W${400000+i} ${t}`]),{wo}=zuordnen(alle);  // jeder Kurs hat ein Fach, zusammen nur gleiche Titel mit anderer Art
  for(const [i,f] of wo.entries()){assert.ok(f&&f.length<=40&&!/[\\/:*?"<>|]/.test(f),f);for(let j=0;j<i;j++)assert.equal(wo[j].toLowerCase()===f.toLowerCase(),ganz(TITEL[i])===ganz(TITEL[j]),TITEL[i]+' / '+TITEL[j]);}}
// Termine: Die Nummer entscheidet, der Name nur ohne sie
const KURSE=[{kurs:'1',fach:'Mikro',lv:'2026W700100'},{kurs:'2',fach:'Leer',lv:'2026W700200'}];
assert.equal(terminFach('VO Chemie','2026W700100',['Chemie','Mikro'],KURSE),'Mikro');assert.equal(terminFach('VO Chemie','2026W700999',['Chemie','Mikro'],KURSE),'Chemie');
assert.equal(terminFach('VO Chemie',undefined,['Chemie'],KURSE),'Chemie');assert.equal(terminFach('VO Chemie','2026W700200',['Chemie'],KURSE),undefined,'Kurs ohne Dateien: lieber kein Fach als ein fremdes');
// zweite Übungsgruppe oder doppelt angelegter Kurs, noch ohne Dateien: nimmt dem vorhandenen Fach nichts weg
assert.equal(terminFach('VO Chemie','2026W700100',['Mikro'],[...KURSE,{kurs:'3',fach:'Mikro Winter 2026',lv:'2026W700100'}]),'Mikro');
{const K=[{kurs:'1',fach:'Statistik',titel:'2026W400001 VO Statistik',lv:'2026W400001'},{kurs:'2',fach:'Statistik Sommer 2027',titel:'2027S400001 VO Statistik',lv:'2027S400001'}],F=['Statistik','Statistik Sommer 2027','Recht'];
  for(const [lv,nr,k,soll] of [['PS Statistik','2027S400002',K,'Statistik Sommer 2027'],['PS Statistik','2026W400002',K,'Statistik'],['VO Statistik','2027S400001',K.slice(0,1),undefined],['VO Statistik','2027S400009',K.slice(0,1),undefined],
    ['PR Statistik','2027S400002',K,'Statistik Sommer 2027'],['VO Recht','2027S500000',K,'Recht'],['VO Statistik',undefined,K,'Statistik'],['VO Statistik','2027S400009',[{...K[0],lv:undefined}],'Statistik']])
    assert.equal(terminFach(lv,nr,F,k),soll,`${lv} ${nr}`);}
db.exec('delete from dateien');db.exec('delete from uni_job');heute='2026-10-20';bio('Chemie','Chemie Winter 2026');ics(['VO Chemie','20261005']);
assert.deepEqual([tage('Chemie'),tage('Chemie Winter 2026')],[['2026-10-05'],[]]);
datei('kurse.json',{kurse:[{kurs:'1',fach:'Chemie Winter 2026',lv:'2026W700100'}]});
assert.deepEqual([tage('Chemie'),tage('Chemie Winter 2026')],[[],['2026-10-05']]);
for(const kaputt of ['{',{Chemie:[{name:'x'}]},{kurse:[null,{}]}]){datei('kurse.json',kaputt);assert.deepEqual(tage('Chemie'),['2026-10-05']);}
// Dieselbe Datei aus zwei OLAT-Ordnern: Den zweiten Eintrag der App gibt es nur neben seinem Original nicht, einer anderen Woche fehlt er nicht. Einträge ohne kopie zählen wie immer
{const e=(datei,mehr)=>({datei,text:'Derselbe Satz zur Vorlesung Chemie.',art:'folien',...mehr}),g={geaendert:'2026-10-01T08:00'},c={...g,kopie:true};
  const zaehlt=(...l)=>{datei('faecher/Chemie.json',{dateien:l});return s.tagStand(k).liste.filter(x=>x.fach==='Chemie'&&x.zeit).map(x=>x.folien.map(x=>x.datei).join('+')).join('|');};
  for(const [was,soll,...l] of [
    ['Kopie neben dem Original','VO Folien/a.pdf',e('VO Folien/a.pdf'),e('VO Skript/a.pdf',c)],['auch davor','VO Folien/a.pdf',e('VO Skript/a.pdf',c),e('VO Folien/a.pdf',g)],
    ['zwei Kopien, das Original ist ersetzt','VO Neu/b.pdf+VO Skript/a.pdf',{...e('VO Neu/b.pdf',g),text:'Eine andere neue Fassung.'},e('VO Skript/a.pdf',c),e('VO Archiv/a.pdf',c)],
    ['vom bisherigen Programm','VO Folien/a.pdf+VO Skript/a.pdf',e('VO Folien/a.pdf',g),e('VO Skript/a.pdf',g)],['Original ist nur Syllabus','VO Folien/a.pdf',e('VO Orga/a.pdf',{art:'syllabus'}),e('VO Folien/a.pdf',c)]])
    assert.equal(zaehlt(...l),soll,was);
  bio('Chemie');ics(['UE Chemie','20261005'],['UE Chemie','20261012']);assert.equal(zaehlt(e('UE Week 1/Woerter.pdf'),e('UE Week 2/Woerter.pdf',c)),'UE Week 1/Woerter.pdf|UE Week 2/Woerter.pdf','jede Woche ihre');
  // ohne Termine zählt der Tag, an dem eine Datei kam: Für die Kopie gibt es keinen eigenen
  const geo=()=>s.tagStand(k).liste.filter(x=>x.fach==='Geologie').map(x=>x.tag),a=e('VO Folien/Steine.pdf',g),gemerkt=heute;
  heute='2026-10-20';datei('faecher/Geologie.json',{dateien:[a]});assert.deepEqual(geo(),['2026-10-20']);
  heute='2026-10-21';datei('faecher/Geologie.json',{dateien:[a,e('VO Skript/Steine.pdf',c)]});assert.deepEqual(geo(),['2026-10-20']);heute=gemerkt;}
console.log('Kurse OK · Titel, Fach nach Nummer und Beweisen, Semester getrennt, Termine über die Nummer');
// Ein Kurs kommt ins Konto: Welche PDFs zeigen sein Fach? n: Namen seiner PDFs, je älter, desto weiter hinten; da: { Fach: [Pfade] }
{const wahl=(n,da,{kurse=[],titel='2026W400001 VO Statistik',wunsch}={})=>probenWahl({kurs:'1',titel,wunsch},n.map((name,i)=>({stelle:'1',ordner:'Folien',name,geaendert:`2026-10-${30-i}T08:00`})),Object.entries(da).flatMap(([fach,l])=>l.map(datei=>({fach,datei}))),kurse,Object.keys(da),[]).join(' ');
  const viele=[1,2,3,4,5,6,7].map(i=>i+'.pdf'),vo=l=>l.map(n=>'VO Folien/'+n),eintrag={kurs:'1',fach:'Statistik',titel:'2026W400001 VO Statistik',art:'VO',lv:'2026W400001'};
  for(const [was,soll,...x] of [
    ['die ältesten zuerst, höchstens fünf','6 5 4 3 2',viele,{Statistik:vo(viele)}],['nur, was im Konto vorkommt','3 1',['neu.pdf','A.PDF','x.docx','b.pdf'],{Statistik:vo(['a.pdf','b.pdf'])}],
    ['kein Name kommt vor','',['1.pdf','2.pdf'],{Statistik:vo(['a.pdf'])}],['leeres Konto','',viele,{}],['ohne PDF','',['a.docx',undefined],{Statistik:vo(['a.pdf'])}],
    ['Kurs ist bekannt','',viele,{Statistik:vo(viele)},{kurse:[eintrag]}],['im anderen Semester zählt das nicht','6 5 4 3 2',viele,{Statistik:vo(viele)},{kurse:[{...eintrag,fach:'Alt',lv:'2025W400001'}]}],
    ['das Fach hat ein anderes Semester','',viele,{Statistik:vo(viele)},{kurse:[{...eintrag,kurs:'9',lv:'2025W400001'}]}],['dort ist schon eine Vorlesung','',viele,{Statistik:vo(viele)},{kurse:[{...eintrag,kurs:'9',lv:'2026W400009'}]}],
    ['er hat einen gewünschten Namen','',viele,{Statistik:vo(viele)},{wunsch:'Mikro'}],['die Übung kommt ohnehin zur Vorlesung','',viele,{Statistik:viele.map(n=>'PS Folien/'+n)},{titel:'2026W400002 PS Statistik',kurse:[{...eintrag,kurs:'9'}]}],
    ['zwei Merkblätter von vielen beweisen nichts','',viele,{BWL:vo(['1.pdf','2.pdf','a.pdf','b.pdf','c.pdf'])}],['dieselben in der Übung zählen für die Vorlesung nicht','',viele,{BWL:viele.map(n=>'PS Folien/'+n)}],
    ['von Hand hochgeladen','1 0',viele.slice(0,2),{BWL:['Hochgeladen/1.pdf','Hochgeladen/2.pdf']}],['eine von vielen beweist nichts','',viele,{BWL:vo(['1.pdf'])}],['hat er nur eine, genügt sie','0',['1.pdf'],{BWL:vo(['1.pdf','2.pdf','3.pdf'])}]])
    assert.equal(wahl(...x),soll,was);}
// Ordnernamen: je Stelle ein eigener, für immer. l: [Stelle, Wunschname, ...Dateinamen]
{const namen=(k,l,konto=[])=>ordnerNamen(k,l.flatMap(([stelle,ordner,...n])=>n.map(name=>({stelle,ordner,name}))),konto.map(datei=>({datei}))),VO={art:'VO'},A=['10','Folien','a.pdf'],B=['20','folien','a.pdf'],C=['30','Folien','c.pdf'];
  const eins=namen(VO,[A,B]);assert.deepEqual(eins,{10:'Folien',20:'folien 2'},'zwei gleiche, ohne Groß und Klein');
  for(const l of [[B,A],[B],[A,B,C],[C,B]])assert.deepEqual(namen({...VO,ordner:eins},l),{...eins,...l.includes(C)&&{30:'Folien 3'}},'einmal vergeben bleibt, in jeder Reihenfolge und ohne die andere');
  const konto=['VO Folien/a.pdf','VO Folien/b.pdf','VO Folien 2/a.pdf','VO Folien 2/x.pdf','VO Folien 2/Mappe/1.txt','PS Folien 3/a.pdf','VO Syllabus/Plan.pdf','VO Woche 1./w.pdf'];
  for(const [was,l,soll] of [
    ['die meisten gleichen Dateinamen, nicht die Reihenfolge',[['10','Folien','a.pdf','x.pdf'],['20','Folien','A.pdf','b.pdf']],{10:'Folien 2',20:'Folien'}],['auch über eine ZIP',[['10','Folien','Mappe.zip']],{10:'Folien 2'}],
    ['keine gleiche: ein neuer Ordner, der alte bleibt',[C],{30:'Folien 3'}],['ein anderer Ordner mit derselben Datei zählt nicht',[['10','Übung','a.pdf','b.pdf']],{10:'Übung'}],
    ['einzelne Datei ohne Namen',[['10','Syllabus',undefined],['11','Folien',undefined]],{10:'Syllabus',11:'Folien 3'}],['anders gesäubert',[['10','Woche 1','w.pdf']],{10:'Woche 1.'}]])
    assert.deepEqual(namen(VO,l,konto),soll,was);
  assert.deepEqual(namen({},[['10','Folien','a.pdf']],['Folien/a.pdf','VO Folien/a.pdf']),{10:'Folien'},'ohne Art');}
// Drei Einheiten, in jeder ein Ordner „Unterlagen“ mit gleichnamigen Dateien, vom bisherigen Programm von hinten nummeriert: Der Inhalt entscheidet, nicht die Reihenfolge
{const d=(stelle,...n)=>n.map(name=>({stelle,ordner:'Unterlagen',name})),alt=(o,...l)=>l.map(([name,hash])=>({fach:'Statistik',datei:`VO ${o}/${name}`,hash})),kurs={kurs:'1',titel:'2026W400001 VO Statistik'};
  const dateien=[...d('10','Angabe.pdf','Folien.pdf'),...d('20','Angabe.pdf','Folien.pdf'),...d('30','Angabe.pdf','Folien.pdf')],dort=[...alt('Unterlagen',['Angabe.pdf','A'],['Folien.pdf','3']),...alt('Unterlagen 2',['Angabe.pdf','A'],['Folien.pdf','2']),...alt('Unterlagen 3',['Angabe.pdf','A'],['Folien.pdf','1'])];
  const proben=(l,o,kurse=[],k=kurs)=>probenWahl(k,l,o,kurse,['Statistik'],[]).sort((a,b)=>a-b).join(' '),in_=(hash)=>(nr,pfad)=>dort.find(o=>o.datei===pfad).hash===hash[nr];
  assert.equal(proben(dateien,dort),'0 1 2 3 4 5','fünf als Beweis für das Fach, zuerst mit verschiedenen Namen, dazu je Einheit die PDF, die überall anders ist');
  // Heißt jede PDF gleich, sind es trotzdem mehrere Beweise
  const gleich=[1,2,3,4,5,6].map(n=>({stelle:`${n}0`,ordner:'Einheit '+n,name:'Folien.pdf'})),ihre=gleich.map((d,n)=>({fach:'Statistik',datei:`VO ${d.ordner}/Folien.pdf`,hash:'h'+n}));
  assert.equal(proben(gleich,ihre,[],{kurs:'1',titel:'2026W400001 VO Einführung'}),'0 1 2 3 4');
  assert.equal(proben([...gleich,...d('90','Probeklausur.pdf')],ihre,[],{kurs:'1',titel:'2026W400001 VO Einführung'}),'0 1 2 3 4','auch neben einer neuen mit anderem Namen');
  assert.deepEqual(ordnerNamen({art:'VO'},dateien,dort,in_({0:'A',1:'1',3:'2',5:'3'})),{10:'Unterlagen 3',20:'Unterlagen 2',30:'Unterlagen'});
  assert.deepEqual(ordnerNamen({art:'VO'},dateien,dort,in_({1:'1',3:'neu'})),{10:'Unterlagen 3',20:'Unterlagen',30:'Unterlagen 2'},'nur eine Probe passt');
  // Das Fach steht schon fest, über die Übung: Dann geht es nur noch um die Ordner. Danach ist nichts mehr offen
  const ue={kurs:'2',fach:'Statistik',titel:'2026W400002 PS Statistik',art:'PS',lv:'2026W400002'},eintrag={...ue,...kurs,art:'VO',lv:'2026W400001'};
  assert.equal(proben(dateien,dort,[ue]),'1 3 5');assert.equal(proben(dateien,dort,[{...eintrag,ordner:{10:'Unterlagen 3',20:'Unterlagen 2',30:'Unterlagen'}}]),'');
  assert.equal(proben(dateien.slice(0,2),dort.slice(0,2),[ue]),'','nur ein Ordner, nur eine Stelle');assert.equal(proben(dateien,dort.slice(0,2),[ue]),'0 2 4','drei Stellen für einen alten Ordner');
  assert.equal(proben([...d('10',undefined),...d('20',undefined)],[...alt('Unterlagen',['x.pdf','1']),...alt('Unterlagen 2',['y.pdf','2'])],[ue]),'0 1','Dokumente, deren Namen erst der Download zeigt');
  // Zweimal dieselbe Datei ist ein Beweis, nicht zwei
  const merk=[...d('10','Merkblatt.pdf','1.pdf','2.pdf'),...d('20','Merkblatt.pdf')],BWL=[{fach:'Statistik',datei:'VO Orga/Merkblatt.pdf',hash:'m'},{fach:'Statistik',datei:'VO Orga/Syllabus.pdf',hash:'s'}];
  assert.equal(proben(merk,BWL),'0 3');assert.equal(proben(d('10','Merkblatt.pdf'),BWL),'0');
  assert.deepEqual([1,2,9].map(pdfs=>kursFach({...kurs,funde:[['BWL']],pdfs},[],['BWL'],[]).fach),['BWL','Statistik','Statistik'],'eine genügt nur, wenn er nicht mehr hat');
  // Ohne LV-Nummer nennt das bisherige Programm die Art in seinen Ordnern nicht
  assert.equal(proben(d('10','1.pdf','2.pdf'),['1.pdf','2.pdf'].map(n=>({fach:'Statistik',datei:'Unterlagen/'+n,hash:n})),[],{kurs:'1',titel:'PS Statistik'}),'0 1');
  const psOhne={kurs:'1',titel:'PS Statistik'},blank=dort.map(o=>({...o,datei:o.datei.slice(3)})),ps={...psOhne,fach:'Statistik',art:'PS'},folien=[d('10','1.pdf'),d('20','1.pdf')];
  assert.equal(proben(dateien,blank,[],psOhne),'0 1 2 3 4 5');assert.equal(ohneArt(ps,blank,[]),true);
  assert.deepEqual(ordnerNamen({...ps,ohneArt:true},dateien,blank,(nr,pfad)=>blank.find(o=>o.datei===pfad).hash==={1:'1',3:'2',5:'3'}[nr]),{10:'Unterlagen 3',20:'Unterlagen 2',30:'Unterlagen'});
  // Nur, was das bisherige Programm angelegt hat, zählt. Und kein Kurs nimmt dem anderen seinen Ordner
  const vo={...ps,kurs:'9',titel:'VO Statistik',art:'VO',ordner:{10:'Unterlagen'}};
  for(const [was,soll,l,kurse=[]] of [['von Hand',false,['Hochgeladen/1.pdf','Tests/a']],['mit Art',false,['PS Unterlagen/1.pdf','Orga/2.pdf']],['vom anderen Kurs',false,['VO Unterlagen/1.pdf'],[vo]],['beide',true,['Unterlagen/1.pdf','Unterlagen 2/1.pdf'],[{...vo,ohneArt:true}]]])
    assert.equal(ohneArt(ps,l.map(datei=>({datei})),kurse),soll,was);
  assert.deepEqual(ordnerNamen({...ps,ohneArt:true},folien.flat(),[{datei:'Unterlagen/1.pdf'},{datei:'Unterlagen 2/1.pdf'}],undefined,[{...vo,ohneArt:true}]),{10:'Unterlagen 2',20:'Unterlagen 3'});}
// Eine Übung wartet auf ihre Vorlesung, solange die kein Fach hat
{const seit='2026-12-01T10:00:00.000Z',vl={kurs:'1',titel:'2026W400001 VO Statistik',lernpfad:false},ue={kurs:'2',titel:'2026W400002 PS statistik',lernpfad:false},wartet=(v,u=ue,{wahl,kurse=[]}={})=>wartetAufVorlesung('2',kursWahl([v,u],wahl,kurse,[],[],'2026-12-01'),seit);
  for(const [was,soll,...x] of [['noch kein Fach',true,vl],['hat eins',false,vl,ue,{kurse:[{kurs:'1',fach:'Statistik',titel:vl.titel,art:'VO',lv:'2026W400001'}]}],['ausgeschaltet',false,vl,ue,{wahl:{kurse:{1:{an:false}}}}],['anderer Name',false,{...vl,titel:'2026W400001 VO Statistik II'}],
    ['anderes Semester',false,{...vl,titel:'2027S400001 VO Statistik'}],['ohne Nummer gehört sie zu keiner',false,vl,{...ue,titel:'PS Statistik'}],['selbst eine Vorlesung',false,vl,{...ue,titel:'2026W400002 VO Statistik'}],
    ['anderer Titel, aber derselbe kurze Name',true,{...vl,titel:'2026W400001 VO Daten verstehen',heisst:'Statistik'},{...ue,heisst:'statistik'}],['darin liegt nichts',false,{...vl,gesamt:0,begonnen:'2026-12-01T10:05:00.000Z'}],['das war im letzten Lauf',true,{...vl,gesamt:0,begonnen:'2026-11-30T10:05:00.000Z'}]])assert.equal(wartet(...x),soll,was);}
console.log('Abgleich OK · Proben, Ordnernamen, Übung wartet auf die Vorlesung');
// Kurswahl: was geholt wird und in welcher Reihenfolge. Dahinter die ausgeschalteten mit ihrem Grund
const olat=(kurs,titel,mehr)=>({kurs,titel,lernpfad:false,...mehr}),waehlen=(liste,{wahl,kurse=[],faecher=[],heute='2026-11-10'}={})=>kursWahl(liste,wahl,kurse,faecher,[],heute);
const RECHT=olat('1','2026W400001 VO Recht'),ETHIK=olat('2','2027S400002 VO Ethik'),FREI=olat('3','Lernwerkstatt'),PFAD=olat('4','2026W400004 VO Chemie',{lernpfad:true}),UNKLAR=olat('5','Bibliothek',{lernpfad:null}),
  VL=olat('7','2026W400007 VO Statistik'),UE=olat('8','2026W400008 PS Statistik'),NEU=olat('9','2026W400009 VO Logik',{neueste:'2026-10-05T08:00'}),ALT=olat('10','2026W400010 VO Physik',{neueste:'2026-10-01T08:00'});
const PFADE=[PFAD,UNKLAR],FEB=[RECHT,ETHIK,FREI],REIHE=[RECHT,ALT,NEU,FREI];
for(const [was,liste,soll,dazu] of [
  ['Februar: Für das Wintersemester wird noch gelernt',FEB,'1 2 3',{heute:'2027-02-28'}],
  ['März: Das Wintersemester ist vorbei',FEB,'2 3 1:semester',{heute:'2027-03-01'}],['September',FEB,'2 3 1:semester',{heute:'2027-09-30'}],['Oktober',FEB,'3 1:semester 2:semester',{heute:'2027-10-01'}],
  ['beim ersten Mal die Vorlesungen vor allem anderen',[FREI,UE,RECHT],'1 3 8'],['schon geholt bleibt an',FEB,'1 2 3',{heute:'2027-03-01',kurse:[{kurs:'1',fach:'Recht',lv:'2026W400001'}]}],
  ['geholt hat er unter der Nummer ein anderes Semester',FEB,'2 3 1:semester',{heute:'2027-03-01',kurse:[{kurs:'1',fach:'Recht',lv:'2025W400001'}]}],
  ['eingeschaltet trotz altem Semester, ausgeschaltet trotz geholt',FEB,'1 3 2:aus',{heute:'2027-03-01',kurse:[{kurs:'2',fach:'Ethik',lv:'2027S400002'}],wahl:{kurse:{1:{an:true},2:{an:false}}}}],
  ['Lernpfad und unbekannte Art sind aus',PFADE,'4:lernpfad 5:unbekannt'],
  ['auch schon geholt, und eingeschaltet, als er noch ein normaler Kurs war',PFADE,'4:lernpfad 5:unbekannt',{kurse:[{kurs:'4',fach:'Chemie',lv:'2026W400004'}],wahl:{kurse:{4:{an:true},5:{an:true}}}}],
  ['nur mit genau dieser Zustimmung an',PFADE,'4 5',{wahl:{kurse:{4:{an:true,lernpfad:true},5:{an:true,lernpfad:true}}}}],['und wieder aus',PFADE,'4:lernpfad 5:unbekannt',{wahl:{kurse:{4:{an:false,lernpfad:true},5:{lernpfad:true}}}}],
  ['ohne Wahl: neueste Datei, dann wie in OLAT',REIHE,'9 10 1 3'],['das gewählte zuerst',REIHE,'3 9 10 1',{wahl:{zuerst:'3'}}],['ausgeschaltet ganz hinten, auch gewählt',REIHE,'10 1 3 9:aus',{wahl:{zuerst:'9',kurse:{9:{an:false}}}}],
  ['Vorlesung vor Übung, auch wenn die Übung gewählt ist',[RECHT,UE,NEU,VL],'7 8 9 1',{wahl:{zuerst:'8'}}],['die Übung hat die neueste Datei',[NEU,{...UE,neueste:'2026-11-01T08:00'},VL],'7 8 9'],
  ['die Vorlesung ist aus',[VL,NEU,UE],'8 9 7:aus',{wahl:{zuerst:'8',kurse:{7:{an:false}}}}],
  ...['x',5,null,{kurse:null},{zuerst:9,kurse:{1:null}},{zuerst:'99',kurse:{1:'x',10:{an:'nein',fach:7}}}].map(wahl=>['kaputte Wahl '+JSON.stringify(wahl),REIHE,'9 10 1 3',{wahl}])])
  assert.equal(waehlen(liste,dazu).map(k=>k.an?k.kurs:`${k.kurs}:${k.grund}`).join(' '),soll,was);
// Dasselbe Fach unter zwei Namen: nur eine Frage, und nur, wenn einer davon aus OLAT kommt
{const vwl='2026W432001 VO Grundlagen der Volkswirtschaft',k=(fach,titel,mehr)=>({kurs:'5',fach,titel,art:kursTitel(titel).art,lv:kursTitel(titel).lv,...mehr});
  for(const [was,faecher,kurse,soll] of [
    ['Kurzname, Nummer im Fachnamen',['VWL',vwl,'BWL','BWL VO'],[],`${vwl} > VWL`],['Kurs mit Eintrag',['Statistik','Statistik Winter 2026'],[k('Statistik Winter 2026','2026W400001 VO Statistik')],'Statistik Winter 2026 > Statistik'],
    ['eigener Kurzname',['Mikro','Mikroökonomik'],[k('Mikroökonomik','2026W400001 VO Einführung in die Mikroökonomik')],'Mikroökonomik > Mikro'],['anders geschrieben',['zell-biologie','Zell Biologie'],[k('Zell Biologie','VO Zell Biologie')],'Zell Biologie > zell-biologie'],
    ['abgetrennter Teil',['BWL','BWL PS'],[],''],['selbst angelegt, keiner aus OLAT',['VWL','Volkswirtschaft'],[],''],['Nummer im Namen',['Statistik','Statistik 2'],[k('Statistik 2','2026W400001 VO Statistik 2')],''],
    ['zwei passende',['VWL','Volkswirtschaft',vwl],[],`${vwl} > VWL; ${vwl} > Volkswirtschaft`],
    ...[['Recht','Rechtsphilosophie'],['Strafrecht','Strafrechtsgeschichte'],['Pathologie','Allgemeine Pathologie'],['Chemie','Chemiepraktikum'],['English','English Literature']].map(([a,b])=>[`${b} ist nicht ${a}`,[a,b],[k(b,'2026W400001 VO '+b)],'']),
    ['abgekürzt, aber dort liegt schon ein Kurs aus OLAT',['Mathe','Mathematik'],[k('Mathematik','2026W400001 VO Mathematik'),k('Mathe','2026W400002 PS Mathe',{kurs:'6'})],''],['abgekürzt',['Mathe','Mathematik'],[k('Mathematik','2026W400001 VO Mathematik')],'Mathematik > Mathe'],
    ['anderes Fach mit demselben Wort',['Psychologie','Statistik','Statistik für Psychologie'],[k('Statistik für Psychologie','2026W400001 VO Statistik für Psychologie')],''],['Ende eines Worts',['Recht','Europarecht'],[k('Europarecht','2026W400001 VO Europarecht')],''],
    ['Eigenschaftswort',['Physik','Physikalische'],[k('Physikalische','2026W400001 VO Physikalische')],''],['dort ist schon eine Vorlesung',['VWL',vwl],[k('VWL','2026W432009 VO Volkswirtschaftspolitik',{kurs:'6'})],''],
    ['dort ist ein anderes Semester',['Statistik','Statistik Winter 2026'],[k('Statistik Winter 2026','2026W400001 VO Statistik'),k('Statistik','2025W400001 VO Statistik',{kurs:'6'})],''],['nur Beiwerk',['Grundlagen','Einführung'],[k('Einführung','VO Einführung')],'']])
    assert.equal(doppelteFaecher(faecher,kurse).map(d=>`${d.fach} > ${d.zu}`).join('; '),soll,was);}
// Der Name dazu: gewünscht, sonst wie ihn kursFach vergibt. aehnlich ist die Frage „Gehört das zu …?“
{const mikro={kurs:'99',fach:'Mikro',titel:'2026W400099 VO Mikro',art:'VO',lv:'2026W400099'},wunsch=fach=>({kurse:{7:{fach}}});
  for(const [was,dazu,fach,aehnlich] of [
    ['frei',{wahl:wunsch(' Mikro/Makro ')},'Mikro-Makro'],['wie ein vorhandenes, anders geschrieben',{wahl:wunsch('mikro'),faecher:['Mikro']},'Mikro'],['dort ist schon eine Vorlesung',{wahl:wunsch('mikro'),kurse:[mikro]},'Statistik'],
    ['dort ist nur eine Übung',{wahl:wunsch('mikro'),kurse:[{...mikro,art:'PS'}]},'Mikro'],['dort ist ein anderes Semester',{wahl:wunsch('Mikro'),kurse:[{...mikro,art:'PS',lv:'2027S400099'}]},'Statistik'],['leer',{wahl:wunsch(' ')},'Statistik'],
    ['ohne Wunsch: das ähnliche nur als Frage',{faecher:['Statistik']},'Statistik Winter 2026','Statistik'],['mit Ja beantwortet',{wahl:wunsch('Statistik'),faecher:['Statistik']},'Statistik'],['mit eigenem Namen keine Frage mehr',{wahl:wunsch('Mikro'),faecher:['Statistik']},'Mikro'],
    ['das ähnliche hat schon eine Vorlesung',{faecher:['Statistik'],kurse:[{...mikro,fach:'Statistik'}]},'Statistik Winter 2026'],['schon geholt: behält sein Fach',{wahl:wunsch('Mikro'),faecher:['Statistik','VWL'],kurse:[{...mikro,kurs:'7',fach:'VWL'}]},'VWL']]){
    const [k]=waehlen([VL],dazu);assert.deepEqual([k.fach,k.aehnlich],[fach,aehnlich],was);}
  assert.deepEqual(waehlen([UE,VL]).map(k=>k.fach),['Statistik','Statistik']);
  const fach=(kurs,kurse)=>kursFach({kurs,titel:VL.titel,funde:[['VWL'],['VWL']],wunsch:'Mikro'},kurse,['VWL'],[]).fach;
  assert.equal(fach('7',[]),'Mikro','der Wunsch geht vor den Beweis');assert.equal(fach('7',[{...mikro,kurs:'7',fach:'Alt'}]),'Alt','ein bekannter Kurs zieht nicht um');assert.equal(fach('7',[mikro]),'VWL','belegt: wie ohne Wunsch');}
{const t=Date.parse('2026-12-01T10:00:00Z'),l=(min,lauf='laeuft')=>abrufLaeuft({lauf,zeit:new Date(t+min*60e3).toISOString()},t);
  assert.deepEqual([l(0),l(-34),l(34),l(-36),l(36),l(0,'fertig'),l(0,'abgebrochen'),abrufLaeuft({lauf:'laeuft'},t),abrufLaeuft({lauf:'laeuft',zeit:'x'},t),abrufLaeuft(undefined,t),abrufLaeuft(null,t)],[true,true,true,...Array(8).fill(false)]);}
// Kurze Namen für die Kursliste: nur für Kurse dieses Semesters, die noch keinen haben. Geht die KI nicht, heißen sie wie in OLAT
{const gefragt=[],q=semester({...config,kursnamen:async(k,titel,namen)=>{gefragt.push([titel,namen]);if(titel.includes('kaputt'))throw new Error('zu langsam');return titel.map(t=>t==='Rätsel'?undefined:{heisst:t.slice(0,3),was:'vorlesung'});}});
  const frage=(...kurse)=>q.routen['POST /api/kursnamen']({k,b:{kurse}}),alt=console.error;db.exec('delete from dateien');heute='2026-11-10';
  datei('abruf.json',{kurse:[{kurs:'1',titel:'x',heisst:'BWL',was:'vorlesung'},{kurs:'2',titel:'y'},null]});
  assert.deepEqual(await frage({kurs:'1',titel:'x'},{kurs:'2',titel:'Yoga'},{kurs:'3',titel:'2025S400001 VO Alt'},{kurs:'4',titel:'Rätsel'},{kurs:5,titel:'z'},null),{kurse:{2:{heisst:'Yog',was:'vorlesung'}}});assert.deepEqual(gefragt,[[['Yoga','Rätsel'],['BWL']]]);
  assert.deepEqual([await frage({kurs:'1',titel:'x'}),await q.routen['POST /api/kursnamen']({k,b:{}})],[{kurse:{}},{kurse:{}}]);assert.equal(gefragt.length,1);
  console.error=()=>{};assert.deepEqual(await frage({kurs:'9',titel:'kaputt'}),{kurse:{}});console.error=alt;}
// Prüfungstermin aus einem Satz im Syllabus: nur, wenn er genau einen Tag nennt
{const t=s=>{const x=pruefungAus(s,'2026-12-29');return x&&[x.datum,x.zeit,/voraus/.test(x.titel)];};
  assert.deepEqual(['Die Prüfung ist am Montag, 15.2., um 10:00 Uhr.','Voraussichtlich Freitag, 18.12.2026, um 10 Uhr.','Klausur am 15. Jänner 2027 von 9:30 bis 11:00 Uhr','Prüfung 3.2.2027'].map(t),[['2027-02-15','10:00',false],['2026-12-18','10:00',true],['2027-01-15','09:30',false],['2027-02-03',null,false]]);
  for(const s of ['Prüfungswoche: 11.12.2026 bis 18.12.2026','Prüfungswoche ab 1.2.','1.2.–8.2.','Am Ende der Vorlesung','Prüfung am 15.2.2024','Klausur am 05.02.24','Keine Prüfung am 15.2.2027','Die Prüfung am 15.2.2027 entfällt','Anmeldefrist: 15.1.2027','Anmeldeschluss 15.1.2027','Anmeldung: 15.1.2027','Prüfungsanmeldung: 10.1.2027','Prüfungsabmeldung spätestens 10.1.2027','Die Anmeldung zur Prüfung endet am 20.1.2027.','Abmeldung möglich spätestens 10.1.2027','Die Einsichtnahme ist am 3.3.2027','Klausur 05. 02. 24','Klausur am 5. Februar 24','Klausureinsicht am 20.2.2027','Dritter Termin: 25.9.'])assert.equal(t(s),null,s);
  assert.deepEqual(['Klausur am 05.02.27, 14:00','Abschlussprüfung am 5.2.27. Anmeldung über LFU:online','Klausur 5. 2. 27','Prüfung am 15.2. 10 Uhr','Prüfung am 15.2. 10–12 Uhr'].map(t),[['2027-02-05','14:00',false],['2027-02-05',null,false],['2027-02-05',null,false],['2027-02-15','10:00',false],['2027-02-15','10:00',false]]);}
console.log('Kurswahl OK · Semester, Lernpfad, Reihenfolge, Name, Abruf läuft');
// Läuft ein Abruf, wartet die Automatik auf den Rest eines Fachs. Danach kommt das gewählte zuerst
for(const t of ['dateien','uni_datei','uni_job','automatisch'])db.exec('delete from '+t);heute='2027-01-08';uhr='12:00';
const gemacht=[];config.ausgeben=async(k,x,alt,r,b)=>{b(.01);gemacht.push(x.fach);const sha='w'+gemacht.length;datei('lernseiten/'+x.fach+'/'+x.tag+'.md','md',sha);return sha;};
s=semester(config);s.routen['POST /api/automatik']({k,b:{an:true,aus:[]}});
s.getan(1,'heft');for(const f of ['Ethik','Recht','Chemie']){bio(f);s.tagStand(k);heute=config.plus(heute,1);}  // das Neueste kommt sonst zuerst
{const vor=min=>new Date(Date.now()-min*60e3).toISOString(),CH={kurs:'1',titel:'2026W700001 VO Chemie',lernpfad:false},CHPS={kurs:'2',titel:'2026W700002 PS Chemie',lernpfad:false},R={kurs:'3',titel:'2026W700003 VO Recht',lernpfad:false},E={kurs:'4',titel:'2026W700004 VO Ethik',lernpfad:false};
  const bekannt=[['1','Chemie',CH,'VO'],['2','Chemie',CHPS,'PS'],['3','Recht',R,'VO'],['4','Ethik',E,'VO']].map(([kurs,fach,{titel},art])=>({kurs,fach,titel,art,lv:titel.slice(0,11)}));
  const ab=(kurse,mehr)=>({lauf:'laeuft',zeit:vor(1),seit:vor(60),kurse,...mehr}),fertig={fertig:vor(5)},frueher={fertig:vor(600)},alle=[CH,CHPS,R,E].map(x=>({...x,...fertig}));
  const ticken=async()=>{for(let i=0;i<4;i++)await s.tick();return gemacht.join(' ');};
  const lauf=async({abruf,wahl={},kurse=bekannt,profil={}})=>{db.exec("delete from uni_job");db.exec("delete from dateien where pfad glob 'lernseiten/*' or pfad='abruf.json'");gemacht.length=0;
    if(abruf)datei('abruf.json',abruf);datei('kurswahl.json',wahl);datei('kurse.json',{kurse});datei('profil.json',profil);return ticken();};
  const ohne='Chemie Recht Ethik',offen=[{...CH,...fertig},CHPS,{...R,...fertig}],naturw={teile:{Chemie:{'*':'Naturwissenschaft'}}};
  for(const [was,soll,x] of [
    ['kein Abruf',ohne,{}],['alles fertig',ohne,{abruf:ab(alle)}],['Übung fehlt noch: Auch die fertige Vorlesung wartet','Recht Ethik',{abruf:ab(offen)}],
    ['fertig war sie nur im letzten Lauf','Recht Ethik',{abruf:ab([{...CH,...frueher}])}],['Übung ist neu und hat noch kein Fach','Recht Ethik',{abruf:ab(offen),kurse:bekannt.filter(k=>k.kurs!=='2')}],
    ['Fach steht nur in abruf.json','Chemie Recht',{abruf:ab([{kurs:'5',titel:'Ganz anders',lernpfad:false,fach:'Ethik'}])}],['Übung ausgeschaltet',ohne,{abruf:ab(offen),wahl:{kurse:{2:{an:false}}}}],
    ['App abgestürzt',ohne,{abruf:ab(offen,{zeit:vor(36)})}],['Lauf abgebrochen',ohne,{abruf:ab(offen,{lauf:'abgebrochen'})}],
    ['gewählt','Ethik Chemie Recht',{wahl:{zuerst:'4'}}],['gewählt, aber noch nicht fertig','Recht Ethik',{abruf:ab(offen),wahl:{zuerst:'1'}}],
    ['zusammengelegt, wartet','Recht Ethik',{abruf:ab(offen),profil:naturw}],['umbenannt, gewählt','Philosophie Chemie Recht',{profil:{teile:{Ethik:{'*':'Philosophie'}}},wahl:{zuerst:'4'}}],
    ...['{','null',{lauf:'laeuft',zeit:vor(1)},ab([null]),ab('x')].map(abruf=>['kaputter Stand '+JSON.stringify(abruf),ohne,{abruf}]),...['{','null','"x"',{zuerst:{}},{zuerst:'77'}].map(wahl=>['kaputte Wahl '+JSON.stringify(wahl),ohne,{wahl}])])
    assert.equal(await lauf(x),soll,was);
  await lauf({abruf:ab(offen)});
  assert.deepEqual({...db.prepare("select status,versuche,ab,fehler from uni_job where fach='Chemie'").get()},{status:'wartet',versuche:0,ab:0,fehler:''},'warten ist kein Versuch');
  datei('abruf.json',ab(alle));assert.equal(await ticken(),'Recht Ethik Chemie','danach geht es von selbst weiter');}
console.log('Automatik beim Abruf OK · wartet auf den Rest des Fachs, gewähltes Fach zuerst');
// Kostenbremse: Nur was ein Mensch tut, hält die Automatik wach
{const leeren=()=>{for(const t of ['dateien','uni_datei','uni_job','uni_aktiv','uni_kosten','nutzung','automatisch'])db.exec('delete from '+t);gemacht.length=0;};
  const lauf=async tag=>{heute=tag;const vorher=gemacht.length;for(let i=0;i<5;i++)await s.tick();return gemacht.slice(vorher).join(' ');};
  config.ausgeben=async(k,x,alt,r,b)=>{b(.01);gemacht.push(x.fach+x.tag.slice(4));const sha='w'+gemacht.length;datei('lernseiten/'+x.fach+'/'+x.tag+'.md','md',sha);return sha;};
  const mein=()=>s.tagStand(k).liste.filter(x=>x.haelt||x.oeffnen).map(x=>x.fach+x.tag.slice(4)+(x.haelt?' wartet':' öffnen'));
  let bilder=0;const seite=(usd=.0003)=>s.scan(1,async()=>{bilder++;db.exec(`insert into nutzung values(1,'abschrift-abruf','x',1,${usd})`);}).then(()=>true,e=>{assert.equal(e.code,429);return false;});
  const neu=()=>{leeren();heute='2027-01-13';bilder=0;  // montags Chemie, dienstags Recht, je Termin eine Datei
    const plan={},ics=[];
    for(const [f,start] of [['Chemie','2027-01-04'],['Recht','2027-01-05']]){
      const tage=[0,1,2,3,4,5].map(n=>config.plus(start,7*n));
      datei(`faecher/${f}.json`,{dateien:tage.map((_,n)=>({datei:`VO/Thema-${n+1}.pdf`,text:`Einheit ${n+1} der Vorlesung ${f}.`,art:'folien'}))});
      plan[f]={rahmen:{plan:tage.map((datum,n)=>({datum,datei:`Thema-${n+1}.pdf`}))}};
      ics.push(`BEGIN:VEVENT\nSUMMARY:VO ${f}\nDTSTART:${start.replaceAll('-','')}T090000\nDTEND:${start.replaceAll('-','')}T100000\nRRULE:FREQ=WEEKLY;COUNT=6\nEND:VEVENT\n`);}
    datei('pruefungsstoff.json',plan);datei('kalender/Uni.ics','BEGIN:VCALENDAR\n'+ics.join('')+'END:VCALENDAR');
    s=semester(config);s.routen['POST /api/automatik']({k,b:{an:true,aus:[]}});};
  neu();
  assert.equal(await lauf('2027-01-13'),'Recht-01-12 Chemie-01-11','nie geöffnet: in jedem Fach genau eine, die neueste Vorlesung');
  assert.equal(await lauf('2027-01-20'),'','auch eine Woche später');
  fach('Recht','Neue Fassung');s.routen['GET /api/mein-tag']({k});s.routen['GET /api/ausgaben-vorschau']({k});
  assert.equal(await lauf('2027-01-20'),'','neue Dateien und Vorladen zählen nicht als Nutzung');
  neu();await lauf('2027-01-13');await lauf('2027-01-20');
  assert.deepEqual(mein().sort(),['Chemie-01-11 öffnen','Chemie-01-18 wartet','Recht-01-12 öffnen','Recht-01-19 wartet']);
  assert.throws(()=>s.routen['POST /api/uni-antwort']({k,b:{art:'gelesen',fach:'Recht'}}));assert.equal(await lauf('2027-01-20'),'');
  gelesen('Recht','2027-01-12');
  assert.equal(await lauf('2027-01-20'),'Recht-01-19','gelesen: die nächste, je Fach höchstens eine ungelesene');
  gelesen('Chemie','2027-01-11');assert.equal(await lauf('2027-01-20'),'Chemie-01-18');
  assert.deepEqual(s.wachheit(),{wach:1,neu:0,schlaeft:0});
  assert.equal(await seite(),true,'wach: Scans werden gelesen');
  gelesen('Recht','2027-01-19');gelesen('Chemie','2027-01-18');  // heute ist der 20.
  heute='2027-02-04';assert.deepEqual(s.wachheit(),{wach:0,neu:0,schlaeft:1});
  assert.equal(await lauf('2027-02-04'),'','15 Tage Pause: keine');
  bilder=0;assert.equal(await seite(),false);assert.equal(bilder,0,'schlafendes Konto: keine Anfrage an die KI');assert.equal(s.scansFrei(1),false);
  assert.equal(await lauf('2027-02-03'),'Recht-02-02 Chemie-02-01','nach 14 Tagen noch wach');
  heute='2027-02-10';assert.equal(await lauf('2027-02-10'),'');s.getan(1,'frage');
  assert.equal(await lauf('2027-02-10'),'','geweckt, aber zwei liegen noch ungelesen da');
  gelesen('Recht','2027-02-02');assert.equal(await lauf('2027-02-10'),'Recht-02-09','gelesen: es geht weiter');
  db.exec("delete from dateien where pfad='lernseiten/Chemie/2027-02-01.md'");assert.equal(await lauf('2027-02-10'),'Chemie-02-08','gelöscht zählt nicht als Vorrat');
  // Bis zur ersten Nutzung: Scans höchstens 0,06 $, damit für die ersten Ausgaben genug bleibt, zusammen mit ihnen 0,25 $
  neu();let n=0;while(await seite(.002))n++;
  assert.ok(n*.002<=.06&&n>28,String(n));assert.equal(await lauf('2027-01-13'),'Recht-01-12 Chemie-01-11');assert.equal(await seite(.002),false);
  neu();db.exec("insert into uni_kosten values(1,'2027-01',.17)");assert.equal(await lauf('2027-01-13'),'Recht-01-12','der Deckel gilt für alle Fächer zusammen');
  assert.deepEqual(mein().sort(),['Chemie-01-11 wartet','Recht-01-12 öffnen'],'Deckel erreicht: Lies die, dann geht es weiter');
  gelesen('Recht','2027-01-12');assert.equal(await seite(),true,'nach der ersten Nutzung nicht mehr begrenzt');
  config.ausgeben=async(k,x,alt,r,b)=>{b(.03);gemacht.push('Versuch');throw Error('unvollständig');};neu();
  const schon=usd=>db.exec(`insert into uni_kosten values(1,'2027-01',${usd})`);schon(.15);
  await lauf('2027-01-13');db.exec('update uni_job set ab=0');await lauf('2027-01-13');db.exec('update uni_job set ab=0');
  assert.equal(await lauf('2027-01-13'),'','auch gescheiterte Versuche zählen');assert.deepEqual(gemacht,['Versuch']);
  // Abgerissen: Der Preis kommt erst später, bis dahin gilt die Vormerkung; danach ist ein neuer Versuch frei
  let spaeter;config.ausgeben=async(k,x,alt,r,b)=>{spaeter=b;gemacht.push('Abriss');throw Error('abgerissen');};neu();schon(.15);
  await lauf('2027-01-13');db.exec('update uni_job set ab=0');assert.equal(await lauf('2027-01-13'),'');
  spaeter(.002);assert.ok(Math.abs(db.prepare('select usd from uni_kosten').get().usd-.152)<1e-9);assert.equal(await lauf('2027-01-13'),'Abriss');
  // Früher einmal genutzt, aber es gibt nichts zu öffnen: wie neu, sonst wachte es nie auf
  config.ausgeben=async(k,x,alt,r,b)=>{b(.01);gemacht.push(x.fach);const sha='z';datei('lernseiten/'+x.fach+'/'+x.tag+'.md','md',sha);return sha;};
  neu();s.getan(1,'frage');heute='2027-02-10';
  s.routen['POST /api/automatik']({k,b:{an:true,aus:[]}});assert.equal(await lauf('2027-02-10'),'Recht');assert.deepEqual(s.wachheit(),{wach:0,neu:0,schlaeft:1});
  // Neu und der Abruf läuft noch: Jedes Fach bekommt seine erste, sobald es fertig geholt ist, das gewählte zuerst
  for(const [wahl,soll] of [[{},'Recht Chemie'],[{zuerst:'4'},'Recht Chemie'],[{zuerst:'3'},'Chemie Recht'],[{zuerst:'5'},'Recht Chemie']]){neu();const zeit=new Date().toISOString(),kurse=[['3','Chemie'],['4','Recht'],['5','Ethik']].map(([kurs,f],i)=>({kurs,titel:`2026W70000${i+1} VO ${f}`,lernpfad:false,...i<2&&{fertig:zeit}}));
    datei('kurse.json',{kurse:kurse.map(({kurs,titel})=>({kurs,titel,fach:titel.slice(15),art:'VO',lv:titel.slice(0,11)}))});datei('kurswahl.json',wahl);datei('abruf.json',{lauf:'laeuft',zeit,seit:new Date(Date.now()-6e4).toISOString(),kurse});
    assert.equal(await lauf('2027-01-13'),soll);}
  // Ist ein Kurs fertig, geht es gleich los, ohne auf den Takt zu warten, und derselbe Stand löst es nicht noch einmal aus
  {neu();heute='2027-01-13';const zeit=new Date().toISOString(),kurse=[['3','Chemie'],['4','Recht']].map(([kurs,f],i)=>({kurs,titel:`2026W70000${i+1} VO ${f}`,lernpfad:false}));
    datei('kurse.json',{kurse:kurse.map(({kurs,titel})=>({kurs,titel,fach:titel.slice(15),art:'VO',lv:titel.slice(0,11)}))});
    const stand=async fertig=>{datei('abruf.json',{lauf:'laeuft',zeit,seit:new Date(Date.now()-6e4).toISOString(),kurse:kurse.map((x,i)=>i<fertig?{...x,fertig:zeit}:x)});await s.kursFertig(1);return gemacht.join(' ');};
    assert.equal(await stand(0),'');assert.equal(await stand(1),'Chemie');
    db.exec("delete from dateien where pfad glob 'lernseiten/*';delete from uni_job");assert.equal(await stand(1),'Chemie','schon bekannt');
    datei('abruf.json','{');await s.kursFertig(1);await s.kursFertig(77);}
  // Ältere Datenbank ohne die Spalte: Was es schon gibt, gilt als gelesen. Abgerissen: Die Vormerkung kommt zurück
  neu();await lauf('2027-01-13');db.exec("alter table uni_job drop column gelesen;update uni_job set status='laeuft' where fach='Recht'");
  const usd=()=>db.prepare('select usd from uni_kosten').get().usd;db.exec('update uni_kosten set usd=.085');s=semester(config);
  assert.deepEqual(db.prepare('select distinct gelesen g from uni_job').all().map(x=>x.g),[1]);assert.ok(Math.abs(usd()-.01)<1e-9);s=semester(config);assert.ok(Math.abs(usd()-.01)<1e-9);}
console.log('Kostenbremse OK · je Fach eine zum Start, nächste nach dem Lesen, 14 Tage, Scans, 0,25 $');

// Ein Konto aus der Zeit vor den kurzen Namen richtet sich selbst, ohne neuen Abruf: Namen, Extras, Nummern, Syllabus, je Prüfungsfach eine erste Ausgabe
const legen=datei;
{let nr=0;const datei=(p,x,sha='v'+ ++nr)=>legen(p,x,sha);  // neuer Inhalt, neue Prüfsumme, wie in echt
  const leeren=()=>{for(const t of ['dateien','uni_datei','uni_job','uni_aktiv','uni_kosten','nutzung','automatisch','uni_urteil'])db.exec('delete from '+t);};
  const lies=p=>JSON.parse(Buffer.from(db.prepare('select inhalt from dateien where pfad=?').get(p).inhalt)),alt=console.error;
  let ruf,geschrieben,namen,sagt,inhalt,laeuft,da,kalender=false;
  const KURSE=[['1','2026W434001 VO Betriebliches Denken und Management','Betriebliches Denken','BWL'],['2','2026W436307 PS Einführung in die Betriebslehre','Einführung in die Betriebslehre','BWL'],['3','2026W432001 VO Grundlagen der Volkslehre','Grundlagen der Volkslehre','VWL'],
    ['4','2026W432010 PS Grundlagen der Volkslehre','Grundlagen der Volkslehre','VWL'],['5','Mathematik','Mathematik','Mathe'],['6','Labs - Informatik in der Praxis','Labs - Informatik in der Praxis','Labs'],['7','2026W433302 UE Sprachliche Lehrveranstaltung: Englisch 1','Sprachliche Lehrveranstaltung','Englisch 1']];
  const bau=(abruf={},dazu={})=>{leeren();for(const [p,x] of Object.entries(dazu))datei(p,x);heute='2026-12-30';uhr='12:00';ruf={namen:0,suche:[],syllabus:0,plan:0,inhalt:[]};geschrieben=[];sagt=t=>/^Labs/.test(t)?'angebot':/VO|^Mathe/.test(t)?'vorlesung':'uebung';laeuft=false;da=true;namen=t=>KURSE.find(k=>k[1]===t)[3];inhalt='stoff';
    datei('abruf.json',{lauf:'fertig',zeit:new Date().toISOString(),kurse:KURSE.map(([kurs,titel])=>({kurs,titel,lernpfad:false})),...abruf});
    datei('kurse.json',{kurse:KURSE.map(([kurs,titel,fach])=>{const [,lv,art]=titel.match(/^(\S{11}) (\S\S) /)||[];return {kurs,titel,fach,lv,art,ordner:{1:kurs==='5'?'Ressourcen VO':`${art?art+' ':''}Folien ${kurs}`}};})});
    for(const f of new Set(KURSE.map(k=>k[2])))datei(`faecher/${f}.json`,{dateien:KURSE.filter(k=>k[2]===f).flatMap(([kurs,titel])=>{const art=titel.match(/^\S{11} (\S\S) /)?.[1],o=kurs==='5'?'Ressourcen VO':`${art?art+' ':''}Folien ${kurs}`;
      return [{datei:o+'/Thema-1.pdf',text:`Kapitel 1 aus Kurs ${kurs}, lang genug.`,art:art==='PS'?'ps':'folien',geaendert:'2026-12-01T09:00'},...art==='VO'||kurs==='5'?[{datei:o+'/Syllabus.pdf',text:`Die Prüfung von Kurs ${kurs} ist im Februar.`,art:'syllabus',geaendert:'2026-10-01T09:00'}]:[]];})});
    s=semester({...config,ablegen:(id,p,b)=>datei(p,b.toString()),  // mit neuer Prüfsumme
      syllabus:()=>{ruf.syllabus++;},stundenplan:async()=>{ruf.plan++;await new Promise(r=>setImmediate(r));if(kalender)datei('kalender/LFU.ics','BEGIN:VCALENDAR\n'+['20261209','20261216'].map(t=>`BEGIN:VEVENT\nSUMMARY:VO Mathematik (LV 403100-0 26W)\nDTSTART:${t}T090000\nDTEND:${t}T100000\nEND:VEVENT\n`).join('')+'END:VCALENDAR');},
      kursnamen:async(k,titel)=>{ruf.namen++;if(!namen)throw new Error('weg');return titel.map(t=>({heisst:namen(t),was:sagt(t)}));},einordnen:async(k,x)=>{ruf.inhalt.push(x.fach);if(!inhalt)throw new Error('weg');return {kurs:inhalt,orga:[]};},
      laeuft:()=>laeuft,lvSuchen:async(kurs,titel)=>{ruf.suche.push(titel);return !da?null:kurs==='5'?[{lv:'2026W403101',art:'PS'},{lv:'2026W403100',art:'VO'}]:kurs==='6'?[{lv:'2026W703050',art:'PS'}]:[];},
      ausgeben:async(k,x,a,r,b)=>{b(.036);geschrieben.push(x.fach);const sha='h'+geschrieben.length;datei('lernseiten/'+x.fach+'/'+x.tag+'.md','md',sha);return sha;}});
    s.routen['POST /api/automatik']({k,b:{an:true,aus:[]}});};
  const laufen=async()=>{for(let i=0;i<8;i++){await s.tick();await new Promise(r=>setImmediate(r));}};
  bau({},{'noten.json':{pruefungen:[{id:'a',fach:'Betriebliches Denken',titel:'Prüfung',datum:'2027-02-05',quelle:'syllabus'}]},'pruefungsstoff.json':{'Betriebliches Denken':{rahmen:{h:'x'}}}});await laufen();
  assert.deepEqual(lies('profil.json').teile,{'Betriebliches Denken':{'*':'BWL'},'Einführung in die Betriebslehre':{'*':'BWL'},'Grundlagen der Volkslehre':{'*':'VWL'},Mathematik:{'*':'Mathe'},'Labs - Informatik in der Praxis':{'*':'Labs'},'Sprachliche Lehrveranstaltung':{'*':'Englisch 1'}});
  assert.deepEqual([lies('noten.json').pruefungen[0].fach,Object.keys(lies('pruefungsstoff.json'))],['BWL',['BWL']],'was schon gelesen ist, zieht mit');
  assert.deepEqual([lies('profil.json').aus,lies('profil.json').extras],[['Labs'],['Labs']],'ein freiwilliges Angebot ohne Prüfung: kein Fach');
  {const d=s.tagStand(k);assert.deepEqual([d.faecher.sort(),d.grund],[['BWL','Englisch 1','Mathe','VWL'],{'Englisch 1':'uebung'}]);assert.deepEqual([d.arten.BWL,d.arten.VWL,d.arten.Mathe],[['VO','PS'],['VO','PS'],['VO']]);}
  assert.deepEqual(geschrieben.sort(),['BWL','Mathe','VWL'],'jedes Prüfungsfach hat gleich eine Ausgabe, damit stehen auch Begriffsnetz und Karten');
  assert.equal(lies('kurse.json').kurse[4].lv,'2026W403100');assert.equal(lies('kurse.json').kurse[5].lv,undefined,'eine Übungsgruppe belegt nichts');
  assert.deepEqual([ruf.namen,ruf.suche,ruf.syllabus,ruf.plan,ruf.inhalt.sort()],[1,['Mathematik','Labs - Informatik in der Praxis'],1,1,['BWL','Mathe','VWL']],'alles genau einmal');
  // Zurückgeholt bleibt zurückgeholt. Kommt ein Test dazu, ist ein ausgeblendeter von selbst wieder da
  const labs='Labs - Informatik in der Praxis',profil=x=>datei('profil.json',{...lies('profil.json'),...x});
  profil({aus:[]});await laufen();assert.deepEqual(lies('profil.json').aus,[]);
  profil({aus:['Labs','Englisch 1']});datei(`faecher/${labs}.json`,{dateien:[...lies(`faecher/${labs}.json`).dateien,{datei:'Folien 6/Test 1',art:'test'}]});await laufen();
  assert.deepEqual([lies('profil.json').aus,lies('profil.json').extras],[['Englisch 1'],['Labs']],'was er selbst ausblendet, bleibt weg');
  // Kommt noch etwas dazu, entscheidet der Inhalt. Fächer mit Ausgabe, Wunsch oder eigener Aufteilung behalten ihren Namen, das PS kommt trotzdem zu seiner Vorlesung
  const vo=()=>'vorlesung';
  bau();sagt=vo;inhalt='info';await laufen();assert.deepEqual([ruf.inhalt[0],lies('profil.json').aus],['Labs',['Labs']],'gefragt wird vor jeder Ausgabe');
  inhalt='stoff';datei(`faecher/${labs}.json`,{dateien:[{datei:'Folien 6/Thema-2.pdf',text:'Kapitel 2, erst später hochgeladen.',art:'folien'}]});await laufen();
  assert.deepEqual([lies('profil.json').aus,lies('profil.json').extras],[[],['Labs']],'kommt Stoff dazu, ist er wieder da');
  bau();sagt=vo;await laufen();assert.deepEqual([ruf.inhalt[0],lies('profil.json').aus],['Labs',undefined],'Titel und Inhalt nennen Stoff: ein Fach');
  bau({},{'lernseiten/Mathematik/2026-12-01.md':'md','kurswahl.json':{kurse:{3:{fach:'Grundlagen der Volkslehre'}}},'profil.json':{teile:{'Betriebliches Denken':{PS:'Mein PS'}}}});await laufen();
  assert.deepEqual(lies('profil.json').teile,{'Betriebliches Denken':{PS:'Mein PS'},'Einführung in die Betriebslehre':{'*':'Betriebliches Denken'},[labs]:{'*':'Labs'},'Sprachliche Lehrveranstaltung':{'*':'Englisch 1'}});
  // Während ein Abruf läuft, schreibt nur die App. Antwortet die KI nicht, geht es mit den Amtstiteln weiter, und gefragt wird nicht bei jedem Takt
  bau({lauf:'laeuft'});await laufen();assert.deepEqual([ruf.namen,ruf.suche,db.prepare("select 1 from dateien where pfad='profil.json'").get()],[0,[],undefined]);
  bau();namen=inhalt=null;console.error=()=>{};await laufen();console.error=alt;assert.deepEqual([ruf.namen,ruf.inhalt.filter(f=>f===labs).length<3],[1,true]);assert.equal(db.prepare("select 1 from dateien where pfad='profil.json'").get(),undefined,'weiß es niemand, bleibt jedes Fach stehen');
  // Etwas Eigenes am Kurs, und er bleibt. Das Verzeichnis antwortet nicht: ein Versuch, nicht einer je Kurs
  for(const eigen of [{'noten.json':{pruefungen:[{id:'a',fach:'Labs',titel:'Test',datum:'2027-02-05'}]}},{'notizen/Labs/1.json':{}}]){bau({},eigen);da=false;await laufen();assert.deepEqual([lies('profil.json').aus,ruf.suche.length],[undefined,1]);}
  // Das PS bekommt seinen Namen erst später: Es zieht gleich zum neuen Namen der Vorlesung, sonst käme der alte zurück
  bau({},{'profil.json':{teile:{'Betriebliches Denken':{'*':'BWL'}},fassung:{Mathematik:{niveau:'kurz'}},pstest:{'Grundlagen der Volkslehre':true,Mathematik:false},extras:[labs]}});await laufen();
  assert.deepEqual([lies('profil.json').teile['Einführung in die Betriebslehre'],lies('profil.json').fassung.Mathe,lies('profil.json').aus,lies('profil.json').extras],[{'*':'BWL'},{niveau:'kurz'},undefined,['Labs']],'Einstellungen ziehen mit, Zurückgeholtes bleibt auch unter dem neuen Namen');assert.deepEqual([lies('profil.json').pstest.VWL,lies('profil.json').pstest.Mathe],[true,false]);
  // Was er zum PS entschieden hat, gilt nur dem PS: Die Vorlesung zieht nicht in ein ausgeblendetes oder geschafftes Fach. Eine Übung ohne Nummer bleibt stehen
  const ps='Einführung in die Betriebslehre';
  for(const wahl of [{aus:[ps]},{fertig:{[ps]:'2026-12-01'}},{psAusgabe:{[ps]:false}}]){bau({},{'profil.json':wahl});await laufen();assert.deepEqual([lies('profil.json').teile['Betriebliches Denken'],lies('profil.json').teile[ps],s.tagStand(k).grund['Betriebliches Denken'],geschrieben.length],[undefined,undefined,undefined,3],JSON.stringify(wahl));}
  bau();sagt=t=>/^Labs/.test(t)?'uebung':vo();inhalt='uebung';await laufen();assert.deepEqual([lies('profil.json').aus,s.tagStand(k).grund.Labs],[undefined,'uebung']);
  // Mit der gefundenen Nummer kommt erst der Kalender, dann die Ausgabe: zur letzten Vorlesung, nicht zu heute. Auch wenn das Fach schon ohne Kalender vorgemerkt war
  for(const vorher of [false,true]){bau();if(vorher)db.exec("insert into uni_job(konto,fach,tag,quelle,status) values(1,'Mathe','2026-12-30','x','wartet')");kalender=true;await laufen();kalender=false;assert.deepEqual(db.prepare("select tag from uni_job where fach='Mathe' and sha is not null").all().map(x=>x.tag),['2026-12-16']);}
  // Solange etwas entsteht, wartet beides: das Umbenennen und die nächste Ausgabe. Und wo er die Automatik ausgeschaltet hat, bleibt der Name, sonst griffe die Ausnahme nicht mehr
  bau();laeuft=true;await laufen();assert.deepEqual([db.prepare("select 1 from dateien where pfad='profil.json'").get(),geschrieben],[undefined,[]]);laeuft=false;await laufen();assert.equal(lies('profil.json').teile.Mathematik['*'],'Mathe');assert.equal(geschrieben.length,3);
  bau();s.routen['POST /api/automatik']({k,b:{an:true,aus:['Mathematik']}});await laufen();assert.deepEqual([lies('profil.json').teile.Mathematik,geschrieben.sort()],[undefined,['BWL','VWL']]);
  leeren();}
console.log('Bestehendes Konto OK · Namen, Extras, Nummern, Termine und je Fach eine Ausgabe kommen von selbst');

// Semesterplan ohne alle Daten: jede zweite Vorlesung nur mit Folien, eine an einem Feiertag, eine Ausgabe zum Thema einer anderen
import {ausgabeDa,einheitVon,planTage} from '../beta/fach.mjs';
{const n=(i,datum=null)=>({datum,titel:'Thema '+i,datei:`vo${i}.pdf`}),tage=x=>x.map(p=>p.datum.slice(5));
  const plan=[n(1),n(2,'2026-10-08'),n(3),n(4,'2026-10-15'),n(5),n(6,'2026-10-22'),n(7),n(8,'2026-10-29'),n(9)];
  const termine=['2026-10-05','2026-10-08','2026-10-12','2026-10-15','2026-10-19','2026-10-22','2026-10-29','2026-11-02','2026-11-05'];
  assert.deepEqual(tage(planTage(plan,termine)),['10-05','10-08','10-12','10-15','10-19','10-22','10-26','10-29','11-02']);
  assert.deepEqual(tage(planTage(plan,[])),['10-01','10-08','10-12','10-15','10-19','10-22','10-26','10-29','11-05'],'ohne Stundenplan: Mitte, am Rand eine Woche');
  assert.deepEqual(tage(planTage([n(1,'2026-10-05'),n(2),n(3),n(4,'2026-10-14')],['2026-10-07','2026-10-12'])),['10-05','10-07','10-12','10-14'],'zwei hintereinander');
  assert.deepEqual(tage(planTage([n(1,'2026-10-05'),n(2),n(3,'2026-10-06')],[])),['10-05','10-06'],'kein Platz: bleibt weg statt doppelt');
  assert.deepEqual(planTage([n(1),n(2)],termine),[],'gar kein Datum: kein Plan');
  assert.deepEqual(tage(planTage([n(1,'2026-13-01'),n(2,'2026-10-08'),null],[])),['10-01','10-08'],'unmögliches Datum: wie keines');for(const kaputt of [null,'x',{},5])assert.deepEqual(planTage(kaputt,termine),[]);
  assert.deepEqual(tage(planTage([n(1,'2026-10-05'),{...n(1),datum:null},{datum:null,titel:'Ohne Folien'}],termine)),['10-05'],'schon datiert oder ohne Folien');
  const p=planTage(plan,termine),t=p.map(x=>x.datum),a=(datum,quelle)=>({datum,quelle});
  assert.equal(einheitVon(p,t,a('2026-10-13','')),2);assert.equal(einheitVon(p,t,a('2026-10-13','VO Folien/vo2.pdf')),1);
  assert.equal(einheitVon(p,t,a('2026-10-13','Syllabus.pdf')),2,'unbekannte Quelle: der Tag zählt');assert.equal(einheitVon(p,t,a('2026-10-01','')),-1);
  assert.equal(ausgabeDa(p,t,1,[a('2026-10-13','vo2.pdf'),a('2026-10-09','vo2'),a('2026-10-10','vo3.pdf')],'2026-10-15'),'2026-10-09');
  assert.equal(ausgabeDa(p,t,2,[a('2026-10-09','vo3.pdf')],'2026-10-15'),'2026-10-09','von davor, aber zu diesen Folien');
  assert.equal(ausgabeDa(p,t,2,[a('2026-12-01','vo3.pdf')],'2026-10-15'),'2026-12-01','Wochen später nachgeholt');assert.equal(ausgabeDa(p,t,8,[a('2026-12-01','')],'2026-11-10'),undefined);
  assert.deepEqual(planTage([n(1,'2026-10-05'),n(2),n(3,'2026-10-19'),n(4,'2026-10-12')],[]).map(x=>x.datei+x.datum.slice(5)),['vo1.pdf10-05','vo3.pdf10-19','vo4.pdf10-12'],'nie an den Tag einer anderen');
  assert.deepEqual(tage(planTage([n(1,'2026-10-05'),n(2),n(2),n(3),n(3)],termine)),['10-05','10-08','10-12'],'Parallelgruppen zählen einmal');

  db.exec('delete from dateien;delete from uni_job;delete from uni_kosten;delete from uni_aktiv');heute='2026-10-30';uhr='12:00';grenze=2;
  const vevent=d=>`BEGIN:VEVENT\nSUMMARY:VO Ökologie\nDTSTART:${d.replaceAll('-','')}T090000\nDTEND:${d.replaceAll('-','')}T110000\nEND:VEVENT\n`;
  datei('kalender/Uni.ics','BEGIN:VCALENDAR\n'+termine.map(vevent).join('')+'END:VCALENDAR');
  const satz=' Ein Satz zur Vorlesung, lang genug zum Lesen.',folien=[...plan.map(x=>x.datei),'Strategie 14a.pdf','Strategie 14b.pdf'];
  const hochladen=l=>datei('faecher/Ökologie.json',{dateien:l.map(d=>({datei:'VO/'+d,text:d+satz,art:'folien'}))});hochladen(folien);
  const mitTitel=plan.map(x=>x.datei==='vo6.pdf'?{datum:x.datum,titel:'Strategie, Kräfte und Wertekette; Marken und Lieferketten'}:x);
  datei('pruefungsstoff.json',{Ökologie:{rahmen:{plan:mitTitel},dateien:{'VO/Strategie 14a.pdf':{rolle:'stoff',titel:'Strategie, Kräfte und Wertekette'},'VO/Strategie 14b.pdf':{rolle:'stoff',titel:'Marken und Lieferketten'},'VO/vo6.pdf':{rolle:'stoff',titel:'Etwas anderes'}}}});
  const ausgabe=(tag,q)=>datei('lernseiten/Ökologie/'+tag+'.md','## Zusammenfassung\n### A\nText\n*Quelle: '+q+', S. 1–2*\n### B\nText\n*Quelle: '+q+', S. 3*\n\n```json\n{"schlagzeile":"X","quellen":["vo1.pdf"]}\n```','s'+tag);
  ausgabe('2026-10-08','vo2.pdf');ausgabe('2026-10-12','vo3.pdf');ausgabe('2026-10-22','VO/vo8.pdf');ausgabe('2026-10-29','vo8.pdf');
  s=semester(config);s.routen['POST /api/automatik']({k,b:{an:true,aus:[]}});
  const l=s.tagStand(k).liste.filter(x=>x.fach==='Ökologie'),von=t=>l.find(x=>x.tag==='2026-'+t);
  assert.equal(l.length,9);assert.equal(von('10-08').da,'2026-10-08');assert.equal(von('10-12').da,'2026-10-12','eigene Vorlesung, keine ältere Fassung');
  assert.equal(von('10-26').da,undefined,'am Feiertag, noch ohne Ausgabe');assert.deepEqual(von('10-26').folien.map(x=>x.datei),['VO/vo7.pdf']);
  assert.equal(von('10-22').da,undefined,'dort liegt eine Ausgabe zu anderen Folien');assert.deepEqual(von('10-22').folien.map(x=>x.datei),['VO/Strategie 14a.pdf','VO/Strategie 14b.pdf'],'ohne Datei im Plan: über den Titel');
  assert.equal(von('10-29').da,'2026-10-29');
  assert.equal(db.prepare("select count(*) n from uni_job where tag='2026-10-22'").get().n,0,'die fremde Ausgabe wird nie überschrieben');
  hochladen(folien.filter(d=>/vo[1-57]\./.test(d)));db.exec("delete from dateien where pfad glob 'lernseiten/Ökologie/2026-10-2[29].md';update automatisch set seit='2026-10-29'");
  assert.deepEqual(s.tagStand(k).liste.find(x=>x.fach==='Ökologie'&&x.tag==='2026-10-29').folien,[],'Folien noch nicht da: keine statt die der Vorlesung davor');
  assert.equal(db.prepare("select count(*) n from uni_job where tag='2026-10-29'").get().n,0);hochladen(folien);s.tagStand(k);
  assert.equal(db.prepare("select status from uni_job where tag='2026-10-29'").get()?.status,'wartet','sobald sie da sind, geht es los');

  // Nur bezahlen, was fehlt. Ein neues Konto, die letzte Vorlesung ohne Folien, daneben Flyer und Altklausur: Es beginnt mit der letzten, die welche hat
  const jobs=()=>db.prepare('select tag from uni_job order by tag').all().map(x=>x.tag.slice(5)),frage=[...plan.slice(0,7),{datum:'2026-10-29',titel:'Fragestunde'}];
  const beginn=()=>{db.exec("delete from dateien where pfad glob 'lernseiten/*';delete from uni_job");s=semester(config);s.routen['POST /api/automatik']({k,b:{an:true,aus:[]}});s.tagStand(k);return jobs();};
  datei('pruefungsstoff.json',{Ökologie:{rahmen:{plan:frage}}});hochladen([...folien.slice(0,7),'Flyer.pdf','Prüfungsordnung.pdf']);assert.deepEqual(beginn(),['10-26']);
  hochladen([...folien.slice(0,7),'Flyer.pdf','VO_08_Fragen.pdf']);assert.deepEqual(beginn(),['10-29'],'nummeriert und noch ohne Vorlesung: gehört zur letzten');
  // Der Plan nennt später Datum oder Datei oder schreibt den Titel anders: dieselben Folien, also keine zweite Ausgabe. Aufträge von früher zählen weiter
  hochladen(folien);datei('pruefungsstoff.json',{Ökologie:{rahmen:{plan}}});assert.deepEqual(beginn(),['10-29']);
  const fertig=()=>db.exec("update uni_job set status='fertig',sha='s2026-10-29'"),stand=()=>{s.tagStand(k);return db.prepare('select status from uni_job').get().status;};
  ausgabe('2026-10-29','vo8.pdf');fertig();datei('pruefungsstoff.json',{Ökologie:{rahmen:{plan:planTage(plan,termine).map(({geschaetzt,...x})=>({...x,titel:x.titel+' neu'}))}}});assert.equal(stand(),'fertig');
  const eintrag={datum:'2026-10-29',titel:'Thema 8 neu',datei:'vo8.pdf'},{createHash}=await import('node:crypto'),h=x=>createHash('sha256').update(x).digest('hex');
  db.prepare('update uni_job set quelle=?').run(h('VO/vo8.pdf'+h('vo8.pdf'+satz)+JSON.stringify(eintrag)));assert.equal(stand(),'fertig','Fassung bis 27.12.2026');
  hochladen(folien);datei('faecher/Ökologie.json',{dateien:folien.map(d=>({datei:'VO/'+d,text:d+satz+' Neu.',art:'folien'}))});assert.equal(stand(),'wartet','neue Folien schon');
  datei('lernseiten/Ökologie/notiz.md','Kein Datum');s.tagStand(k);}
console.log('Semesterplan OK · Vorlesungen ohne Datum, Feiertag, Folien über den Titel, Ausgabe zu einer anderen Vorlesung');

// Welche Fächer: Wochenausgaben nur, wo laufend Stoff dazukommt. Die Art sagen Kalender oder Ordner, sonst entscheidet der Inhalt
{db.exec('delete from dateien;delete from uni_job;delete from uni_datei;delete from uni_aktiv;delete from uni_kosten;delete from automatisch');heute='2026-11-02';uhr='12:00';grenze=2;
  const lege=(f,...l)=>datei('faecher/'+f+'.json',{dateien:l.map(d=>({datei:d,text:`${d}: ein Satz, der lang genug ist.`,art:'folien'}))});
  let antwort={kurs:'stoff',orga:[]};const gefragt=[],geschrieben=[];
  let dabei=()=>{};  // was während der Frage geschieht
  config.einordnen=async(k,x,kosten)=>{gefragt.push([x.fach,x.art,x.dateien.map(d=>d.datei)]);dabei();kosten(.001);db.exec("insert into nutzung values(1,'einordnung','x',1,.001)");if(antwort instanceof Error)throw antwort;
    return {kurs:antwort.kurs,orga:x.dateien.flatMap((d,i)=>/Syllabus|Organisation/.test(d.datei)||antwort.orga==='alle'?[i]:[])};};
  config.ausgeben=async(k,x,alt,r,b)=>{b(.01);geschrieben.push([x.fach,x.teile.map(t=>t.datei).join()]);const sha='w'+geschrieben.length;datei('lernseiten/'+x.fach+'/'+x.tag+'.md','md',sha);return sha;};
  s=semester(config);const los=()=>s.routen['POST /api/automatik']({k,b:{an:true,aus:[]}}),lies=(...f)=>{for(const x of f)db.prepare("update uni_job set gelesen=1 where fach=?").run(x);};
  const laufen=async()=>{for(let i=0;i<4;i++){s.tagStand(k);lies(...new Set(geschrieben.map(x=>x[0])));await s.tick();}};
  // Ohne Kalender sagen es die Ordner, wenn jede Datei die Art vorn hat. Eine Vorlesung darunter genügt
  datei('kurse.json',{kurse:[{kurs:'1',fach:'Labor',art:'PR',titel:'PR Labor',ordner:{a:'Geräte'}}]});
  lege('Schreiben','UE Week 1/a.pdf','UE Week 2/b.pdf');lege('Labor','PR Skript/a.pdf','Geräte/b.pdf');lege('Beides','PS Blatt/a.pdf','VO Folien/b.pdf');lege('Seminar','PS Texte/a.pdf');
  s.getan(1,'heft');los();await laufen();
  assert.deepEqual(s.tagStand(k).grund,{Schreiben:'uebung',Labor:'uebung',Seminar:'ps'});assert.deepEqual([s.tagStand(k).uebung.sort(),s.tagStand(k).ps],[['Labor','Schreiben'],['Seminar']]);
  assert.deepEqual(geschrieben,[['Beides','PS Blatt/a.pdf,VO Folien/b.pdf']]);assert.deepEqual(gefragt.map(x=>x[0]),['Beides'],'nur, wo eine Ausgabe entstünde');
  assert.ok(!s.tagStand(k).liste.some(x=>x.fach==='Schreiben'),'ohne Termin keine Einheiten nach dem Tag, an dem die Dateien kamen');
  assert.ok(!JSON.stringify(s.tagStand(k)).includes('lang genug'),'die Texte bleiben am Server');
  // Weiß es niemand („IT Recht“ ist ein Ordner, keine Art), sagt es der Inhalt. Nur Information: keine Ausgabe, und gefragt wird erst wieder, wenn etwas dazukommt
  antwort={kurs:'info',orga:[]};gefragt.length=geschrieben.length=0;lege('Rat und Hilfe','IT Recht/a.pdf','Links/b.pdf');await laufen();
  assert.deepEqual([gefragt,geschrieben,s.tagStand(k).grund['Rat und Hilfe']],[[['Rat und Hilfe','Thema',['IT Recht/a.pdf','Links/b.pdf']]],[],'info']);
  assert.ok(s.tagStand(k).faecher.includes('Rat und Hilfe'),'das Fach verschwindet nicht');
  datei('profil.json',{psAusgabe:{'Rat und Hilfe':true}});await laufen();assert.equal(geschrieben.length,1,'der Wunsch des Studenten geht vor');assert.equal(s.tagStand(k).grund['Rat und Hilfe'],undefined);
  const wunsch=(f,an)=>{datei('profil.json',{psAusgabe:{[f]:an}});return s.tagStand(k).grund[f];};
  assert.equal(wunsch('Rat und Hilfe',false),'info','ausgeschaltet ist aus, auch wenn er schon eine gelesen hat');assert.equal(wunsch('Rat und Hilfe'),undefined,'was er schon liest, bleibt');
  db.exec('update uni_job set gelesen=0');assert.equal(wunsch('Rat und Hilfe'),'info');
  // Nennt die KI alle Dateien organisatorisch, gilt der Wunsch trotzdem
  // Was die KI zur Kursliste gesagt hat, gilt vor jeder Ausgabe. Haben die Dateien schon etwas anderes gezeigt, gilt das
  {const sagt=(was,mehr={})=>{datei('abruf.json',{kurse:[{kurs:'77',titel:'Treff',was}]});datei('kurse.json',{kurse:[{kurs:'1',fach:'Labor',art:'PR',titel:'PR Labor',ordner:{a:'Geräte'}},{kurs:'77',fach:'Treff',titel:'Treff',ordner:{1:'Links'},...mehr}]});const d=s.tagStand(k);return [d.grund.Treff,d.arten.Treff];};
    const vorher=db.prepare("select pfad,inhalt from dateien where pfad in ('profil.json','abruf.json','kurse.json')").all();
    gefragt.length=geschrieben.length=0;lege('Treff','Links/b.pdf');
    assert.deepEqual([sagt('angebot'),sagt('uebung'),sagt('vorlesung'),sagt(undefined)],[['info',[]],['uebung',[]],[undefined,['VO']],[undefined,[]]],'ein freiwilliges Angebot ist kein Fach, eine Übung schon');
    assert.equal(sagt('uebung',{lv:'2026W700009'})[0],'uebung');assert.equal(sagt(undefined,{lv:'2026W700009'})[0],undefined);
    assert.deepEqual(sagt('angebot',{art:'VO'}),[undefined,['VO']],'die Art im Titel gilt');
    sagt('angebot');await laufen();assert.deepEqual([gefragt,geschrieben],[[],[]],'ein Angebot kostet nichts');assert.deepEqual(JSON.parse(Buffer.from(db.prepare("select inhalt from dateien where pfad='profil.json'").get().inhalt)).aus,['Treff']);datei('profil.json',{});
    db.exec("insert or replace into uni_urteil(konto,fach,kurs,stand) values (1,'Treff','stoff','alt')");assert.equal(sagt('uebung',{lv:'2026W700009'})[0],undefined,'der Inhalt zeigte Stoff: Eine neue Datei macht daraus keine Übung');db.exec("delete from uni_urteil where fach='Treff'");
    datei('kurse.json',{kurse:[{kurs:'1',fach:'Treff',art:'PS',titel:'PS Treff',ordner:{a:'Links'}},{kurs:'77',fach:'Treff',titel:'Treff',ordner:{1:'Links'}}]});datei('abruf.json',{kurse:[{kurs:'77',titel:'Treff',was:'vorlesung'}]});
    {const d=s.tagStand(k);assert.deepEqual([d.grund.Treff,d.arten.Treff],[undefined,['VO']],'„Links“ ist nicht „PS Links“');}
    datei('profil.json',{psAusgabe:{Treff:true}});assert.equal(sagt('angebot')[0],undefined);
    for(const p of ['profil.json','abruf.json','kurse.json','faecher/Treff.json'])db.prepare('delete from dateien where pfad=?').run(p);for(const x of vorher)datei(x.pfad,Buffer.from(x.inhalt).toString());db.exec("delete from uni_job where fach='Treff'");}
  antwort={kurs:'info',orga:'alle'};geschrieben.length=0;lege('Nur Infos','Links/b.pdf');await laufen();assert.deepEqual([geschrieben,s.tagStand(k).grund['Nur Infos']],[[],'info']);
  wunsch('Nur Infos',true);await laufen();assert.deepEqual(geschrieben,[['Nur Infos','Links/b.pdf']]);wunsch('Nur Infos',false);
  // Dieselbe Datei mit neuem Inhalt: neue Antwort
  antwort={kurs:'stoff',orga:[]};gefragt.length=geschrieben.length=0;datei('faecher/Nur Infos.json',{dateien:[{datei:'Links/b.pdf',text:'Kapitel 1 und 2, jetzt mit Inhalt.',art:'folien'}]});
  wunsch('Nur Infos');await laufen();assert.deepEqual([gefragt.length,geschrieben.length],[1,1]);
  // Während der Frage kommt eine Datei dazu: Die Antwort gilt nicht mehr, also noch einmal fragen, bevor etwas entsteht. Schaltet er die Automatik aus, entsteht auch ohne Antwort nichts
  antwort={kurs:'info',orga:[]};gefragt.length=geschrieben.length=0;lege('Spät','a.pdf');dabei=()=>{dabei=()=>{};lege('Spät','a.pdf','b.pdf');};await laufen();
  assert.deepEqual([gefragt.map(x=>x[2].length),geschrieben,s.tagStand(k).grund['Spät']],[[1,2],[],'info']);
  antwort=new Error('weg');lege('Aus','a.pdf');dabei=()=>db.exec('delete from automatisch');const leise=console.error;console.error=()=>{};await laufen();console.error=leise;assert.deepEqual(geschrieben,[]);
  dabei=()=>{};db.exec("delete from dateien where pfad='faecher/Aus.json'");los();db.exec('update uni_job set gelesen=1');
  antwort={kurs:'stoff',orga:[]};gefragt.length=geschrieben.length=0;heute='2026-11-03';lege('Rat und Hilfe','IT Recht/a.pdf','Links/b.pdf','Kapitel 1.pdf');await laufen();
  assert.equal(s.tagStand(k).grund['Rat und Hilfe'],undefined,'neue Dateien, neue Antwort');assert.deepEqual([gefragt.length,geschrieben],[1,[['Rat und Hilfe','Kapitel 1.pdf']]]);
  // Eine Vorlesung laut Kalender: Aus dem Syllabus allein entsteht nichts. Kommt er zu fertigen Folien dazu, bleibt die Ausgabe, wie sie ist
  gefragt.length=geschrieben.length=0;datei('kalender/Uni.ics','BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:VO Statik\nDTSTART:20261103T090000\nDTEND:20261103T110000\nEND:VEVENT\nEND:VCALENDAR');
  antwort={kurs:'info',orga:[]};lege('Statik','Allgemeines/Syllabus.pdf');await laufen();assert.deepEqual([geschrieben,gefragt.length,s.tagStand(k).grund.Statik],[[],1,undefined],'eine Vorlesung bleibt eine');
  lege('Statik','Allgemeines/Syllabus.pdf','Folien/Balken.pdf');await laufen();assert.deepEqual(geschrieben,[['Statik','Folien/Balken.pdf']]);
  assert.equal(wunsch('Statik',false),'aus','auch eine Vorlesung lässt sich ausschalten');wunsch('Statik');
  lege('Statik','Allgemeines/Syllabus.pdf','Allgemeines/Syllabus neu.pdf','Folien/Balken.pdf');gefragt.length=0;await laufen();assert.deepEqual([geschrieben.length,gefragt.length],[1,1]);
  // Eine Ausgabe von früher, als noch niemand fragte: Der Syllabus zählt nicht mehr mit, trotzdem entsteht sie nicht noch einmal
  db.exec("update uni_datei set orga=null where fach='Statik'");const alt=s.tagStand(k)&&db.prepare("select quelle from uni_job where fach='Statik'").get().quelle;db.exec("update uni_job set status='fertig' where fach='Statik'");
  db.exec("update uni_datei set orga=pfad glob '*Syllabus*' where fach='Statik'");s.tagStand(k);assert.deepEqual({...db.prepare("select status,quelle!=? anders from uni_job where fach='Statik'").get(alt)},{status:'fertig',anders:1});
  // Auch dann nicht, wenn erst jetzt ein Syllabus zu einer solchen Ausgabe dazukommt
  lege('Statik','Folien/Balken.pdf');s.tagStand(k);db.exec("update uni_datei set orga=null where fach='Statik'");db.exec("update uni_job set status='fertig' where fach='Statik'");
  geschrieben.length=gefragt.length=0;lege('Statik','Allgemeines/Syllabus WS.pdf','Folien/Balken.pdf');await laufen();assert.deepEqual([geschrieben,gefragt.length,db.prepare("select status from uni_job where fach='Statik'").get().status],[[],1,'fertig']);
  // Nummeriert ist nur das Organisatorische: Die Ausgabe entsteht aus dem Rest, die Einheit zeigt beide
  lege('Statik','VO 1 Organisation.pdf','Einleitung.pdf');await laufen();assert.deepEqual(geschrieben,[['Statik','Einleitung.pdf']]);
  assert.deepEqual(s.tagStand(k).liste.find(x=>x.fach==='Statik').folien.map(x=>x.datei),['Einleitung.pdf','VO 1 Organisation.pdf']);
  // Kommt nur ein Blatt mit höherer Nummer dazu, zählt kurz dieses. Danach gilt wieder die fertige Ausgabe, sie entsteht nicht noch einmal
  lege('Statik','VO_13.pdf');await laufen();geschrieben.length=0;lege('Statik','VO_13.pdf','VO_14_Organisation.pdf');await laufen();
  assert.deepEqual([geschrieben,db.prepare("select status from uni_job where fach='Statik'").get().status],[[],'fertig']);
  // Liegen in einer Vorlesung nur alte Prüfungen, entsteht daraus nichts
  datei('faecher/Statik.json',{dateien:['Juni.pdf','Oktober.pdf'].map(d=>({datei:'Hochgeladen/'+d,text:d+': Aufgabe 1 mit zehn Punkten.',art:'altklausur'}))});await laufen();assert.deepEqual([geschrieben,s.tagStand(k).grund.Statik],[[],undefined]);
  // Selbst Hochgeladenes nimmt einer Vorlesung ihre Art nicht
  antwort={kurs:'sammlung',orga:[]};geschrieben.length=0;lege('Bau','VO Folien/a.pdf','Hochgeladen/b.pdf');await laufen();assert.equal(geschrieben.length,1);
  // Antwortet die KI nicht, entsteht die Ausgabe trotzdem, die Frage zählt zu den Kosten, und ohne neue Dateien fragt sie an diesem Tag nicht noch einmal
  antwort=new Error('weg');geschrieben.length=gefragt.length=0;lege('Neu','Kapitel 1.pdf');const still=console.error;console.error=()=>{};await laufen();
  db.exec("update uni_job set status='wartet',ab=0,sha=null where fach='Neu';delete from dateien where pfad glob 'lernseiten/Neu/*'");const usd=()=>db.prepare('select total(usd) u from uni_kosten').get().u,davor=usd();
  await laufen();console.error=still;assert.deepEqual([geschrieben,gefragt.length],[[['Neu','Kapitel 1.pdf'],['Neu','Kapitel 1.pdf']],1]);assert.ok(Math.abs(usd()-davor-.01)<1e-9);
  // Ist sie nur gerade voll, wartet ein Fach ohne bekannte Art eine Stunde und fragt noch einmal. Steht dieselbe Datei zweimal da, fragt sie trotzdem nur einmal je Durchgang
  antwort=Object.assign(new Error('voll'),{code:503});geschrieben.length=gefragt.length=0;lege('Voll','Kapitel 1.pdf');console.error=()=>{};await laufen();
  assert.deepEqual([geschrieben.length,gefragt.length,db.prepare("select status from uni_job where fach='Voll'").get().status],[0,1,'pause']);
  db.exec("update uni_job set ab=0 where fach='Voll'");await laufen();console.error=still;assert.deepEqual([geschrieben,gefragt.length],[[['Voll','Kapitel 1.pdf']],2]);
  // Bleibt alles gesperrt, auch das Schreiben, fragt sie später noch einmal, statt ohne Antwort zu schreiben
  const schreiben=config.ausgeben,echt=Date.now;let spaeter=0;Date.now=()=>echt()+spaeter;config.ausgeben=async()=>{throw Object.assign(new Error('voll'),{code:503});};s=semester(config);
  geschrieben.length=gefragt.length=0;lege('Gesperrt','a.pdf');console.error=()=>{};for(let i=0;i<3;i++){s.tagStand(k);await s.tick();spaeter+=3700000;}console.error=still;
  config.ausgeben=schreiben;s=semester(config);antwort={kurs:'info',orga:[]};await laufen();assert.deepEqual([geschrieben,s.tagStand(k).grund.Gesperrt],[[],'info']);
  // Eine Datei kommt dazu und verschwindet wieder: Zum alten Stand fragt sie noch einmal
  const vorher=gefragt.length;lege('Gesperrt','a.pdf','b.pdf');await laufen();lege('Gesperrt','a.pdf');await laufen();assert.deepEqual([geschrieben,gefragt.length-vorher,s.tagStand(k).grund.Gesperrt],[[],2,'info']);Date.now=echt;
  antwort={kurs:'stoff',orga:[]};geschrieben.length=gefragt.length=0;datei('faecher/Zwilling.json',{dateien:['eins','zwei'].map(t=>({datei:'K.pdf',text:t+': ein Satz, der lang genug ist.',art:'folien'}))});
  s.tagStand(k);await s.tick();assert.deepEqual([gefragt.length,geschrieben.length],[1,1]);
  // Ein neues Konto hat seine Scans schon verbraucht: Die Frage nimmt der ersten Ausgabe den Platz nicht weg
  for(const t of ['dateien','uni_datei','uni_job','uni_urteil','uni_aktiv','uni_kosten','nutzung','automatisch'])db.exec('delete from '+t);geschrieben.length=gefragt.length=0;
  s=semester(config);los();lege('Erstes','Kapitel 1.pdf');db.exec("insert into nutzung values(1,'abschrift-abruf','x',80,.0249)");s.tagStand(k);await s.tick();assert.deepEqual([gefragt.length,geschrieben.length],[1,1]);}
console.log('Welche Fächer OK · Art aus Kalender und Ordnern, sonst nach dem Inhalt, Wunsch, kein Syllabus, nichts doppelt');

// Ergebnisse aus OLAT (onlinetests.json): Fach, Lehrveranstaltung, was bekannt ist, was nicht hineingehört. Alles erfunden
import {ergebnisDazu,ergebnisFach,ergebnisLesen} from '../beta/fach.mjs';
{
  const kurse=[{kurs:'1',fach:'VWL',titel:'2026W432001 VO Grundlagen der Volkswirtschaft',art:'VO',lv:'2026W432001'},{kurs:'2',fach:'VWL',titel:'2026W432002 PS Grundlagen der Volkswirtschaft',art:'PS',lv:'2026W432002'},
    {kurs:'3',fach:'BWL',titel:'2026W431001 VO Marketing und Absatz',art:'VO',lv:'2026W431001',heisst:'BWL'},{kurs:'4',fach:'Alt',titel:'2025W431001 VO Physik',art:'VO',lv:'2025W431001'}];
  for(const [k,soll] of [[{kurs:'2',titel:'x'},'VWL'],[{kurs:'9',titel:'GP VO Marketing und Absatz 15.12.2026'},'BWL'],[{kurs:'9',titel:'Gesamtprüfung Dezember',heisst:'bwl'},'BWL'],[{kurs:'9',titel:'Marketing'},undefined],[{kurs:'9',titel:'2026W431001 GP VO Physik'},undefined]])
    assert.equal(ergebnisFach(k,kurse),soll,k.titel);
  const jetzt=Date.parse('2026-12-20T10:00Z'),basis={fach:'VWL',kurs:'1',kurstitel:kurse[0].titel,eltern:'Kurs',baustein:'11',titel:'Onlinetest 1',art:'test'};
  const start='Onlinetest 1\nVerfügbarkeit: 08.10.2026, 16:30 bis 12.10.2026, 18:00\nVerbleibend: 2\nMax. Punktzahl: 3',fertig=start+'\nDies sind Ihre Testresultate\nErreichte Punktzahl\n2,5 von 3 Punkten';
  const alt=[{fach:'VWL',titel:'Onlinetest 1',art:'test',lv:null,startseite:'alt',eigen:1},{fach:'BWL',titel:'Onlinetest 1',art:'test'}];
  let r=ergebnisDazu({...basis,text:start},alt,kurse,jetzt);
  assert.equal(r.neu,undefined);assert.equal(r.alle.length,2);assert.deepEqual(alt[0].startseite,'alt');
  assert.deepEqual({...r.alle[0],startseite:0},{fach:'VWL',titel:'Onlinetest 1',art:'test',lv:'PS',startseite:0,eigen:1,kurs:'1',baustein:'11',von:'2026-10-08T16:30',bis:'2026-10-12T18:00',punkte:3,verbleibend:2,ergebnis:false,uebung:false,seit:undefined});
  assert.equal(ergebnisDazu({...basis,text:start},JSON.parse(JSON.stringify(r.alle)),kurse,jetzt).alle,undefined);  // nichts Neues: nichts schreiben
  r=ergebnisDazu({...basis,text:fertig},r.alle,kurse,jetzt);
  assert.equal(r.neu,true);assert.equal(r.alle[0].seit,'2026-12-20T10:00:00.000Z');assert.match(r.alle[0].startseite,/Erreichte Punktzahl\s*2,5 von 3 Punkt/);
  const spaeter=ergebnisDazu({...basis,text:fertig.replace('Verbleibend: 2','Verbleibend: 1')},r.alle,kurse,jetzt+864e5);
  assert.equal(spaeter.neu,undefined);assert.equal(spaeter.alle[0].seit,r.alle[0].seit);
  assert.equal(ergebnisDazu({...basis,kurs:'2',baustein:'5',text:start},r.alle,kurse,jetzt).alle.at(-1).titel,'Onlinetest 1 (2)');  // in der Übung heißt auch einer so
  for(const [text,von,bis] of [['Verfügbarkeit:\nBis 12.10.2026, 18:00',null,'2026-10-12T18:00'],['Verfügbarkeit: Ab 12.10.2026, 18:00','2026-10-12T18:00',null],['Test',null,null]]){const x=ergebnisDazu({...basis,text},[],kurse,jetzt).alle[0];assert.deepEqual([x.von,x.bis],[von,bis],text);}
  // Rückgabe: Name und Matrikelnummer bleiben draußen, die Punkte nicht. Der Zusatz im Namen sagt, wozu sie zählt
  const beleg={...basis,baustein:'12',titel:'Testergebnisse',art:'rueckgabe',datei:'PS-2b-Test.html',datum:'2026-10-29',text:'Klausurergebnisse\nName: Muster Maxi\nMatrikelnummer: 01234567\nKlausur-ID: ab-1\nPunkte: 7'};
  r=ergebnisDazu(beleg,[],kurse,jetzt);
  assert.deepEqual([r.neu,r.alle],[true,[{fach:'VWL',titel:'PS-2b-Test',art:'bewertung',lv:'PS',kurs:'1',baustein:'12',datei:'PS-2b-Test.html',datum:'2026-10-29',bis:'2026-10-29',startseite:'OLAT-Bewertung „PS-2b-Test“ (PS)\nRückgabe vom 29.10.2026\n\nKlausurergebnisse\n\nPunkte: 7',seit:'2026-12-20T10:00:00.000Z'}]]);
  r=ergebnisDazu({...beleg,datum:'2026-10-29T14:05'},r.alle,kurse,jetzt);  // korrigiert am selben Tag: dieselbe, mit neuer Uhrzeit
  assert.deepEqual([r.alle.length,r.alle[0].datum,r.alle[0].bis],[1,'2026-10-29T14:05','2026-10-29']);assert.match(r.alle[0].startseite,/Rückgabe vom 29\.10\.2026\n/);
  // OLAT auf Englisch, Wörter aus dem Quellcode von OpenOlat
  const englisch=ergebnisDazu({...basis,text:'Test 1\nAvailability: Until 12.10.2026, 18:00 (is pulled in automatically)\nRemaining: 1\nMax. score: 3 points\nThese are your test results\nYour score\n2.5 of 3 points'},[],kurse,jetzt);
  assert.equal(englisch.neu,true);assert.deepEqual((({von,bis,punkte,verbleibend,ergebnis})=>[von,bis,punkte,verbleibend,ergebnis])(englisch.alle[0]),[null,'2026-10-12T18:00',3,1,true]);assert.match(englisch.alle[0].startseite,/Erreichte Punktzahl\s*2\.5 von 3 Punkt/);
  const {bewertungLesen:lies}=await import('../beta/fach.mjs');assert.deepEqual(lies(ergebnisDazu({...basis,art:'bewertung',text:'Score\n12 of 15 points'},[],kurse,jetzt).alle[0].startseite),{punkte:12,max:15,note:null});
  r=ergebnisDazu(beleg,[],kurse,jetzt);
  assert.equal(ergebnisDazu({...beleg,datei:'vo-2026-12-18.html',text:'Note: 4\nPunkte: 50'},r.alle,kurse,jetzt).alle[1].lv,'VO');
  for(const text of ['Grade: 4','Beginn: 18. Dezember 2026, 10:00\nSitzplatz: 7'])assert.equal(ergebnisDazu({...beleg,datei:'Beleg.html',text},[],kurse,jetzt).alle[0].lv,'VO',text);
  assert.equal(ergebnisDazu({...beleg,datei:'Beleg.html',text:'Note: 4'},[],kurse,jetzt).alle[0].lv,'VO');  // in der Vorlesung gibt es nur auf ihre Prüfung eine Note
  // Bewertung: Wer sie eingetragen hat, bleibt draußen, der Tag nicht
  r=ergebnisDazu({...basis,baustein:'13',titel:'Termin/Sitzplatz',art:'bewertung',text:'Bewertet\nBeginn: 18. Dezember 2026 (Fr), 10:00\nÄnderungsverlauf\nFr\n23\nOKT.\n\nMM\nMuster, Maxi   Betreuer:in\num 16:39, 23.10.2026\nPunktzahl: 12.0\nKommentar für Teilnehmende: Name: Muster Maxi'},[],kurse,jetzt);
  assert.equal(r.alle[0].titel,'Termin-Sitzplatz');assert.doesNotMatch(r.alle[0].startseite,/Muster|MM/);assert.match(r.alle[0].startseite,/um 16:39, 23\.10\.2026\s+Punktzahl: 12\.0/);
  assert.equal(ergebnisDazu({...basis,art:'bewertung',text:'Noch nicht bewertet\nPunkte: 0'},[],kurse,jetzt).neu,undefined);
  // Was sich nicht mehr ändert, öffnet die App nicht bei jedem Abruf
  const e={kurs:'1',baustein:'11',art:'test'},vor=n=>new Date(jetzt-n*864e5).toISOString();
  for(const [t,soll] of [[{},true],[{ergebnis:true,seit:vor(1)},true],[{ergebnis:true,seit:vor(15)},false],[{ergebnis:true,bis:vor(20),seit:vor(0)},false],[{bis:vor(20)},true],[{bis:vor(36)},false],[{uebung:true},false]])
    assert.equal(ergebnisLesen(e,[{kurs:'1',baustein:'11',...t}],jetzt),soll,JSON.stringify(t));
  assert.equal(ergebnisLesen(e,[],jetzt),true);assert.equal(ergebnisLesen({...e,art:'bewertung'},[{kurs:'1',baustein:'11',ergebnis:true,seit:vor(99)}],jetzt),true);
}
  // Punkte: „12 von 15“, sonst aus der Auswertung jeder Frage, sonst aus dem Syllabus. Die Note der Vorlesungsprüfung steht dabei
  const {bewertungLesen,sitzplatzLesen,uebungTermine}=await import('../beta/fach.mjs'), klausur=(note,punkte,...fragen)=>`Klausurergebnisse\n${note}Punkte: ${punkte}\nAuswertung\nFrage Punkte Gegebene Antwort Richtige Antwort\n${fragen.join('\n')}\nPrüfungsbeleg`;
  assert.deepEqual(bewertungLesen('Bewertet\nPunkte\n\n12 von 15 Punkten\nÄnderungsverlauf\num 16:39, 23.10.2026\nPunktzahl: 12.0'),{punkte:12,max:15,note:null});
  assert.deepEqual(bewertungLesen(klausur('Note: 4\n','10','1 5 _b___ _b___','2 0 ___d_ _b___','3 5 a____ a____','4 0 _____ a____')),{punkte:10,max:20,note:4});
  assert.deepEqual(bewertungLesen(klausur('','-1','1 -1 __c__ a____'),7),{punkte:-1,max:7,note:null},'alles falsch: möglich ist, was der Syllabus sagt');
  assert.equal(bewertungLesen(klausur('','-1','1 -1 __c__ a____')),null);assert.deepEqual(bewertungLesen('Note: 2'),{punkte:null,max:null,note:2});assert.equal(bewertungLesen('Noch nicht bewertet\nMax. Punktzahl: 15'),null);
  assert.deepEqual(bewertungLesen('Erreichte Punkte 12,5\nMax. Punktzahl: 15'),{punkte:12.5,max:15,note:null});
  assert.deepEqual(sitzplatzLesen('Bewertet\nKommentar\nBeginn: 18. Dezember 2026 (Fr), 10:00\nOrt: Olympiaworld\nSitzplatz: 457\num 16:30, 10.12.2026','2026-12-11'),{datum:'2026-12-18',zeit:'10:00',ort:'Olympiaworld, Sitzplatz 457'});
  assert.equal(sitzplatzLesen('Punkte: 5\num 16:30, 10.12.2026','2026-12-11'),null);
  assert.deepEqual(uebungTermine([{titel:'Klausur',datum:'2027-02-02'},{titel:'Test 2',datum:'2027-01-20'},{titel:'Abgabe 7',datum:'2027-01-11'},{titel:'Klausur und Abgabe 8',datum:'2027-01-25'}],[{titel:'PS-Klausur am 1. und 2. Februar',datum:'2027-02-01'}],'PS').map(t=>t.titel),['PS: Test 2','Abgabe 7','PS: Klausur und Abgabe 8']);
  console.log('Ergebnisse aus OLAT OK · Fach, Lehrveranstaltung, Zeitraum, ohne Namen');
