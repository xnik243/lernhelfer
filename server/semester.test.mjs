import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {semester} from './semester.mjs';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const db=new DatabaseSync(':memory:');
db.exec("create table konten(id integer primary key);insert into konten values(1);create table dateien(konto integer,pfad text primary key,inhalt blob,sha text)");
function datei(path,obj,sha='v1'){db.prepare('insert or replace into dateien values(1,?,?,?)').run(path,Buffer.from(typeof obj==='string'?obj:JSON.stringify(obj)),sha);}
let heute='2026-12-01',uhr='09:00',anzahl=0;
const config={db,muss:k=>k,kontoMit:id=>({id}),stufe:()=>({tarif:'a'}),tarife:{a:{budget:.4}},monat:()=>heute.slice(0,7),
 heute:()=>heute,uhr:()=>uhr,plus:(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10),aktiv:new Map(),atomar:f=>f(),originale:{stand:()=>({})},
 ausgeben:async(k,x,alt,r,b)=>{assert.equal(r,.075);anzahl++;b(.07);const sha='a'+anzahl;datei('lernseiten/'+x.fach+'/'+x.tag+'.md','md',sha);return sha;}};
const fach=(f,t)=>datei('faecher/'+f+'.json',{dateien:[{datei:'VO/Kapitel.pdf',text:t+' Ein Satz zur Vorlesung.',art:'folien'}]});
fach('VWL','Angebot');
datei('kalender/OLAT.ics','BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:VO VWL\nDTSTART:20261201T090000\nDTEND:20261201T110000\nRRULE:FREQ=WEEKLY;COUNT=4\nEND:VEVENT\nEND:VCALENDAR');
let s=semester(config);
const k={id:1};
await s.tick();assert.equal(anzahl,0);
s.routen['POST /api/automatik']({k,b:{an:true,aus:[]}});
await s.tick();assert.equal(anzahl,0);
assert.ok(s.tagStand(k).liste.some(x=>x.laufend));
uhr='12:00';s.tagStand(k);
db.exec("update uni_job set status='laeuft'");
s=semester(config);
await Promise.all([s.tick(),s.tick()]);assert.equal(anzahl,1);
await s.tick();assert.equal(anzahl,1);
fach('VWL','Ergänzung');await s.tick();assert.equal(anzahl,2);
heute='2026-12-10';await s.tick();assert.equal(anzahl,2);
assert.ok(s.tagStand(k).liste.some(x=>x.job==='pause'));
config.tarife.a.budget=2;db.exec('update uni_job set ab=0');await s.tick();assert.equal(anzahl,3);
fach('Ethik','Einführung');await s.tick();assert.equal(anzahl,4);await s.tick();assert.equal(anzahl,4);
s.routen['POST /api/automatik']({k,b:{an:true,aus:['Ethik']}});
heute='2026-12-11';fach('Ethik','Neuer Stoff');await s.tick();assert.equal(anzahl,4);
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
s=semester(config);s.routen['POST /api/automatik']({k,b:{an:true,aus:[]}});await s.tick();
assert.equal(job?.tag,'2026-12-16');
assert.deepEqual(job.teile.map(x=>x.datei).sort(),['Ressourcen PS/PS-7a-W.pdf','Ressourcen VO/Thema-7-W.pdf','Ressourcen/Thema-7-W.pdf']);
assert.equal(job.naechste.VO.tag,'2026-12-23');assert.equal(job.naechste.PS.tag,'2026-12-21');assert.equal(job.naechste.PS.zeit,'16:45');
console.log('VO ohne Plan OK · neuestes Thema, Platz für große Folien, nächste Termine');
