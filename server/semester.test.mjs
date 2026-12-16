import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {semester} from './semester.mjs';
import {leser} from './beta-leser.mjs';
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
const temp=mkdtempSync(join(tmpdir(),'lh-rechte-')),q=join(temp,'quelle.db'),z=join(temp,'rechte.db');
const m=new DatabaseSync(q);
m.exec("create table konten(id integer,code text,bestaetigt integer,gesperrt integer);create table marken(konto integer,hash text,art text,bis integer);create table dateien(konto integer,pfad text,inhalt blob,sha text);insert into konten values(1,'ABC',1,0),(2,'XYZ',1,0)");
const hash=x=>createHash('sha256').update(x).digest('hex');
m.prepare('insert into marken values(?,?,?,?)').run(1,hash('beispiel'),'sitzung',Date.now()+1000);
for(const [id,p] of [[1,'abgleich.json'],[2,'abgleich.json'],[1,'privat.json']])m.prepare("insert into dateien values(?,?,?,'1')").run(id,p,Buffer.from('{}'));
const wer=hash('1:ABC');
let lesen=leser(q,z);
assert.equal(lesen({wer:hash('2:XYZ'),cookie:'beispiel'}).fehler,403);
const schluessel=lesen({wer,cookie:'beispiel'}).token;
m.exec('delete from marken');
const zeit=Date.now();Date.now=()=>zeit+15*86400000;
lesen=leser(q,z);
assert.equal(lesen({wer,schluessel}).dateien.length,1);
assert.equal(lesen({wer,schluessel,weg:true}).ok,true);
assert.equal(lesen({wer,schluessel}).fehler,403);
console.log('Lesedienst OK · Tag 15 ohne Hauptsitzung, fremdes Konto, Widerruf');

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
