// Vorlesungen, Wiederholungen und die Hintergrundwarteschlange der Beta.
import { klausurenAn } from './lernfaul.mjs';
import { createHash } from 'node:crypto';
import { abrufLaeuft, ausgabeDa, kursWahl, kurseAus, kurzeNamen, lvNummer, ohneDoppelte, planTage, semesterAm, terminFach, vorArt } from '../beta/fach.mjs';
import { stoffIndex, stoffQuelle, stoffTitel } from '../stoff.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const iso=d=>[d.getFullYear(),zwei(d.getMonth()+1),zwei(d.getDate())].join('-');
const lesen=(x,leer={})=>{try{return JSON.parse(Buffer.from(x))??leer}catch{return leer}};
const norm=s=>String(s||'').toLocaleLowerCase('de').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const tag=x=>/^\d{4}-\d{2}-\d{2}$/.test(x);
// Parallelgruppen sind eine Einheit (VWL: dieselben Folien Mo und Mi, der Plan nennt beide): es zählt der Tag im eigenen Stundenplan, sonst der erste. Wie einheit() in index.html
export const einmal=(plan,lv)=>{const bei=p=>lv.some(t=>t.datum===p.datum&&t.art!=='PS');
  return plan.filter(p=>{const k=p.datei||p.titel,gleich=k?plan.filter(q=>(q.datei||q.titel)===k):[p];return gleich.some(bei)?bei(p):gleich[0]===p;});};
// „UE Week 3/Feedback.pdf“, „Task list 3.docx“, „PS Folien/EH 3 - KB.pdf“ → 3: Übungen und Sprachkurse ordnen ihre Unterlagen nach Einheiten statt nach Datum
export const nummer=p=>+(String(p).match(/\b(?:week|woche|einheit|unit|session|lektion|kapitel|chapter|task ?list|aufgabenblatt|eh)\s*0?(\d{1,2})\b/i)?.[1])||0;
// „Thema-7-…“, „VO_03_…“, „GL_vo11.pdf“, „PS-7a-…“ → Themennummer aus dem Dateinamen
export const thema=p=>+(String(p).split('/').pop().match(/(?:^|[^\p{L}])(?:thema|vo|ps|kapitel|chapter|lektion|einheit|teil|unit|woche|week|session)[\s_-]*0?(\d{1,2})(?!\d)/iu)?.[1])||0;
// Platz je Datei: kleine ganz, der Rest gleichmäßig an die großen (gleich viel für alle ließ vom Foliensatz nur die Titelfolien übrig)
export const platzFuer=(l,gesamt)=>{const m=new Map();let rest=gesamt;
  [...l].sort((a,b)=>a.text.length-b.text.length).forEach((t,i,s)=>{const n=Math.min(t.text.length,Math.floor(rest/(s.length-i)));m.set(t,n);rest-=n;});return m;};
// Aufgeteiltes Fach (profil.teile, wie wohin in app.html): In welchem Fach zählt diese Datei?
export const wohin=(teile,von,datei)=>{const t=teile?.[von];return(!datei.startsWith('Hochgeladen/')&&t?.[datei.match(/^([A-Z]{2}) /)?.[1]||datei.split('/')[0]])||t?.['*']||von;};
// VO ohne Plan: nur das neueste Thema (höchste Nummer bei den Folien) samt PS-Unterlagen dazu, nicht alle Dateien des Kurses.
// ponytail: ältere VOs ohne zugeordnete Datei holt die Automatik darum nicht nach; Plan mit Dateinamen (Prüfungsstoff) wäre genauer
export const aktuell=l=>{const n=Math.max(0,...l.filter(x=>x.art!=='ps').map(x=>thema(x.datei)));return n?l.filter(x=>thema(x.datei)===n):l;};
// Liegt eine PDF in zwei OLAT-Ordnern, legt die Windows-App den zweiten Eintrag als Kopie an. Neben ihrem Original zählt sie nicht, sonst stellte sie die letzte Ausgabe neu an
const ohneKopien=l=>l.filter((x,i)=>!x.kopie||!l.some((y,j)=>y!==x&&y.sha===x.sha&&(!y.kopie||j<i)));
const stand=l=>l.map(x=>x.datei+x.sha).sort().join('\n');  // woran man erkennt, ob sich die Unterlagen einer Einheit geändert haben
const ohneMd=s=>String(s||'').replace(/\\[()[\]]/g,'').replace(/\*\*|[*_`#>]/g,'').replace(/\s+/g,' ').trim();
const kuerzen=(s,n)=>{if(s.length<=n)return s;const t=s.slice(0,n),satz=t.lastIndexOf('. ');return satz>n*0.45?t.slice(0,satz+1):t.slice(0,t.lastIndexOf(' '))+' …';};
// Vorschau einer Ausgabe für die Fach-Übersicht: Schlagzeile, ein bis zwei Sätze, die Teile der Zusammenfassung (gleiche Zählung wie der Lernstand)
export function vorschau(md){
  const sek=n=>md.split(/^## /m).find(s=>s.toLowerCase().startsWith(n))||'';
  const zf=sek('zusammenfassung'), blick=sek('auf einen blick');
  let json={};
  try{json=JSON.parse(md.match(/```json[\s\S]*?```/g)?.at(-1)?.slice(7,-3)||'{}')||{};}catch{}
  // Aus welchen Folien: was die Teile am häufigsten als Quelle nennen, sonst die erste Quelle der ganzen Ausgabe
  const zahl={};
  for(const [,q] of zf.matchAll(/^[^\w\n]*Quellen?[^\w\n]*:[^\w\n]*(.+)$/gim)){const n=stoffQuelle(q)[0]?.name;if(n)zahl[n]=(zahl[n]||0)+1;}
  const oft=Object.entries(zahl).sort((a,b)=>b[1]-a[1])[0], quelle=oft?.[1]>1?oft[0]:json.quellen?.[0];
  const themen=[...zf.matchAll(/^### (.+)$/gm)].map(m=>ohneMd(m[1]));
  const letzte=blick.match(/^[-*]\s*(?:Letzte|Zuletzt)[^:\n]{0,30}:\s*(.+)$/mi)?.[1], wichtig=zf.match(/^[-*]\s+(.+)$/m)?.[1];
  return {quelle:String(quelle||'').split('/').pop().slice(0,200), schlagzeile:ohneMd(String(json.schlagzeile||'')).slice(0,200), vorschau:kuerzen(ohneMd(letzte||wichtig||zf.split('\n').find(l=>l.trim().length>60)||''),230),
    themen:themen.slice(0,12), teile:themen.length, minuten:Math.max(1,Math.ceil((zf||md).split(/\s+/).length/210))};
}
// Ein Fach ohne Termine: „UE Week 3/…“ → UE, oder der Ordner gehört laut kurse.json zu einer Übung. Eine Vorlesung darunter genügt, sonst muss es von jeder Datei feststehen, ein Ordner „IT Recht“ ist keine Art
const kursVon=({von,datei},kurse)=>{const in_=vor=>kurse.find(k=>k.fach===von&&Object.values(k.ordner||{}).some(o=>datei.startsWith(vor(k)+o+'/')));return in_(vorArt)||in_(()=>'');};  // „PS Folien“ und „Folien“ sind zwei Kurse: zuerst der ganze Name
const ordnerArten=(material,kurse)=>{
  const da=new Set(['VO','PS','UE','VU','SE','KS','AG',...kurse.map(k=>k.art)]);
  const l=material.map(m=>{const a=m.datei.match(/^([A-Z]{2}) /)?.[1];return a&&da.has(a)?a:kursVon(m,kurse)?.art;});
  return l.every(Boolean)||l.some(a=>a?.[0]==='V')?l.filter(Boolean):[];
};
const zwei = n => String(n).padStart(2, '0');
const uhr = d => `${zwei(d.getHours())}:${zwei(d.getMinutes())}`;

const TERMINE_MAX = 20000;  // je Konto und Durchgang; ein volles Semester hat unter 500, jeder Termin zählt höchstens doppelt. Die Datei schreibt das Gerät, sie darf den Server nicht beschäftigen
function icsLesen(text, name, faecher, kurse, frei = { n: TERMINE_MAX }) {
  const lies = w => {  // 20261014 / 20261014T081500 / 20261014T071500Z → lokales Datum
    const m = (w || '').match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{2}(Z)?)?/);
    if (!m) return null;
    // ponytail: TZID wird als Zeitzone des Geräts gelesen (Innsbruck); fremde Zeitzonen bräuchten eine Tabelle
    return { d: m[6] ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])) : new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)), ganz: !m[4] };
  };
  const klar = s => (s || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').trim();
  const aus = [], zeilen = text.replace(/\r?\n[ \t]/g, '');
  // Ein verschobener Termin einer Serie steht für sich, mit dem Tag, den er ersetzt (RECURRENCE-ID)
  const ersetzt = new Set(zeilen.split('BEGIN:VEVENT').map(t => [t.match(/^UID:(.*)$/m)?.[1].trim(), lies(t.match(/^RECURRENCE-ID[^:\n]*:(\S+)/m)?.[1])]).filter(([, r]) => r).map(([uid, r]) => `${uid}|${+r.d}`));
  let e = null, tiefe = 0;
  for (const z of zeilen.split(/\r?\n/)) {
    if (z === 'BEGIN:VEVENT') { if (--frei.n < 0) break; e = {}; tiefe = 0; continue; }
    if (!e) continue;
    if (z === 'END:VEVENT') {
      const start = lies(e.DTSTART), ende = lies(e.DTEND);
      if (start && e.STATUS!=='CANCELLED') {
        const dauer = ende ? ende.d - start.d : 0, ex = new Set((e.EXDATE || []).map(w => +lies(w)?.d));
        const r = Object.fromEntries((e.RRULE || '').split(';').filter(Boolean).map(p => p.split('=')));
        let tage = [start.d];
        if (r.FREQ === 'DAILY' || r.FREQ === 'WEEKLY') {  // ponytail: nur tägliche/wöchentliche Serien, sonst erster Termin
          const u = lies(r.UNTIL), bis = u ? new Date(+u.d + (u.ganz ? 864e5 - 1 : 0)) : new Date(start.d.getFullYear() + 1, start.d.getMonth(), start.d.getDate());
          const max = Math.min(+r.COUNT || Infinity, 400), schritt = Math.max(1,Math.floor(+r.INTERVAL || 1)) * (r.FREQ === 'WEEKLY' ? 7 : 1);
          const wt = r.FREQ === 'WEEKLY' && r.BYDAY ? r.BYDAY.split(',').map(t => ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'].indexOf(t.slice(-2))).filter((t, i, l) => l.indexOf(t) === i) : [null];
          tage = [];
          for (const w = new Date(start.d); w <= bis && w.getFullYear() <= start.d.getFullYear()+3 && tage.length < max; w.setDate(w.getDate() + schritt))
            for (const t of wt) {
              const d = new Date(w);
              if (t != null) d.setDate(w.getDate() - (w.getDay() + 6) % 7 + t);
              if (d >= start.d && d <= bis && tage.length < max) tage.push(d);
            }
        }
        if ((frei.n -= tage.length) < 0) break;
        // „VO Grundlagen der Volkswirtschaft (LV 432002-0 26W)“ bzw. aus OLAT „(2026W432002 Gruppe 0)“ → VWL, VO; den Titel liefert später die Ausgabe (Thema der Einheit)
        const lv = klar(e.SUMMARY).replace(/\s*\((?:LV |\d{4}[WS]\d{6}\b)[^)]*\)\s*$/, '') || 'Termin', art = lv.match(/^(VO|PS|UE|VU|SE|KS|AG)\b/)?.[1];
        const nummer = lvNummer(e.SUMMARY), fach = terminFach(lv, nummer, faecher, kurse);
        for (const d of tage.filter(d => !ex.has(+d) && (e['RECURRENCE-ID'] || !ersetzt.has(`${e.UID?.trim()}|${+d}`))))
          aus.push({ datum: iso(d), zeit: start.ganz ? null : uhr(d), ende: !start.ganz && dauer ? uhr(new Date(+d + dauer)) : null,
            titel: fach && art ? null : lv, ort: klar(e.LOCATION) || null, info: null, lv, nummer, fach: fach || name, art: art || 'Termin', code: art || '' });
      }
      e = null; continue;
    }
    if (/^BEGIN:/.test(z)) { tiefe++; continue; }  // VALARM u. Ä. im Termin überspringen
    if (/^END:/.test(z)) { tiefe = Math.max(0, tiefe - 1); continue; }
    const m = !tiefe && z.match(/^((?:[^:"]|"[^"]*")*):(.*)$/);
    if (!m) continue;
    const kopf = m[1].split(';')[0];
    if (kopf === 'EXDATE') (e.EXDATE ||= []).push(...m[2].split(',')); else e[kopf] = m[2];
  }
  return aus;
}

const RESERVE=0.075, VORAB=0.25, BILDER=0.06, SEITE=0.002;  // $: eine Ausgabe samt zweitem Versuch und Gegenlesen (gemessen 0,008 bis 0,036, ohne zweiten), alles vor der ersten Nutzung, davon Abschriften beim Abruf, eine Seite Abschrift (gemessen 0,0003)
export function semester({titelseiten=()=>({}),budget,db,nein,muss,kontoMit,stufe,monat,heute,uhr,plus,aktiv,ausgeben,originale,atomar,einordnen,kursnamen,lvSuchen,ablegen,laeuft=()=>false,syllabus=()=>{},stundenplan=()=>{}}) {
  db.exec(`
    create table if not exists automatisch(konto integer primary key references konten(id) on delete cascade,seit text,aus text);
    create table if not exists uni_job(konto integer references konten(id) on delete cascade,fach text,tag text,quelle text,
      status text, sha text, versuche integer default 0, ab integer default 0, fehler text default '',gelesen integer not null default 0,primary key(konto,fach,tag));
    create table if not exists uni_kosten(konto integer references konten(id) on delete cascade,monat text,usd real,primary key(konto,monat));
    create table if not exists uni_datei(konto integer references konten(id) on delete cascade,fach text,pfad text,sha text,tag text,
      primary key(konto,fach,pfad));
    create table if not exists uni_frage(konto integer references konten(id) on delete cascade,tag text,id text,fach text,
      frage text,antwort text,gut integer,primary key(konto,tag,id));
    create table if not exists uni_aktiv(konto integer references konten(id) on delete cascade,tag text,art text,primary key(konto,tag,art));
    update uni_kosten set usd=max(0,usd-${RESERVE}) where konto in (select konto from uni_job where status='laeuft') and monat='${monat()}';
    update uni_job set status='wartet' where status='laeuft';
  `);  // Abgerissen: Die Vormerkung bekommt ihren Preis nie, sonst bekäme ein neues Konto seine erste Ausgabe nicht mehr
  // Lohnen sich Wochenausgaben? orga: 1, wenn die Datei keinen Lernstoff hat. uni_urteil: was für ein Kurs das ist, wenn es kein Kalender und kein Ordner sagt, bei diesem Stand der Dateien.
  // davor: woraus die fertige Ausgabe entstand, während sie auf neue Unterlagen wartet
  for(const spalte of ['uni_datei add column orga integer','uni_job add column davor text'])try{db.exec('alter table '+spalte);}catch{}
  db.exec('create table if not exists uni_urteil(konto integer references konten(id) on delete cascade,fach text,kurs text,stand text,primary key(konto,fach))');
  try{db.exec('alter table uni_job add column gelesen integer not null default 0;update uni_job set gelesen=1');}catch{}  // ältere Datenbank: Was es schon gibt, gilt als gelesen
  const ein=(id,pfad)=>db.prepare('select inhalt,sha from dateien where konto=? and pfad=?').get(id,pfad);
  const automatik=id=>db.prepare('select * from automatisch where konto=?').get(id);
  const kosten=id=>db.prepare('select usd from uni_kosten where konto=? and monat=?').get(id,monat())?.usd||0;
  const buchen=(id,wert)=>db.prepare('insert into uni_kosten values(?,?,?) on conflict(konto,monat) do update set usd=max(0,usd+excluded.usd)').run(id,monat(),wert);
  const VORSCHAU=new Map();
  function blick(id,pfad,sha){
    if(!VORSCHAU.has(sha)){
      if(VORSCHAU.size>5000)VORSCHAU.clear();  // ponytail: grob geleert statt LRU; reicht für die Beta
      VORSCHAU.set(sha,vorschau(Buffer.from(ein(id,pfad).inhalt).toString()));
    }
    return VORSCHAU.get(sha);
  }
  // Kostenbremse: Es zählt nur, was ein Mensch tut (uni_aktiv: gelesen, geantwortet, mitgeschrieben), nie App-Start, Abruf oder Vorladen.
  const getan=(id,art)=>db.prepare('insert or ignore into uni_aktiv values (?,?,?)').run(id,heute(),art);
  const gemacht=id=>!!db.prepare('select 1 from uni_job where konto=? and sha is not null').get(id);
  // wach: in den letzten 14 Tagen genutzt · neu: noch nie, oder es gibt noch nichts, womit man es wecken könnte · schlaeft: bis zur nächsten Nutzung keine KI
  function lage(id){
    const letzte=db.prepare('select max(tag) t from uni_aktiv where konto=?').get(id).t;
    if(letzte&&letzte>=plus(heute(),-14))return 'wach';
    return !letzte||!gemacht(id)&&!db.prepare("select 1 from dateien where konto=? and pfad glob 'lernseiten/*/*.md'").get(id)?'neu':'schlaeft';
  }
  // Automatische Ausgabe, die noch niemand offen hatte: die neueste des Fachs, ohne Fach die des Kontos. Gelöscht oder von Hand ersetzt zählt nicht
  const ungelesen=(id,fach=null)=>db.prepare(`select j.fach,j.tag from uni_job j join dateien d on d.konto=j.konto and d.pfad='lernseiten/'||j.fach||'/'||j.tag||'.md' and d.sha=j.sha
    where j.konto=?1 and (?2 is null or j.fach=?2) and j.gelesen=0 order by j.tag desc`).get(id,fach);
  // Bis zur ersten Nutzung höchstens VORAB $ für Automatik und Scans beim Abruf zusammen; für je eine erste Ausgabe in jedem Prüfungsfach. Die Fragen, was für ein Fach das ist (je unter 1 Cent), kommen bis 2 Cent dazu: Sonst nähmen sie ihr den Platz
  const vorab=id=>db.prepare("select (select total(usd) from uni_kosten where konto=?1)+(select total(usd) from nutzung where konto=?1 and was='abschrift-abruf')-min(0.02,(select total(usd) from nutzung where konto=?1 and was='einordnung')) usd").get(id).usd;
  const SCANS=new Map();  // Konto → Seiten, die die KI gerade abschreibt
  function scansFrei(id){
    const z=lage(id);
    if(z!=='neu')return z==='wach';
    const bilder=db.prepare("select total(usd) usd from nutzung where konto=? and was='abschrift-abruf'").get(id).usd;  // eigener Deckel: Der Rest gehört den ersten Ausgaben
    const dazu=((SCANS.get(id)||0)+1)*SEITE;
    return bilder+dazu<=BILDER&&vorab(id)+dazu<=VORAB;
  }
  async function scan(id,fn){  // eine Seite aus dem Abruf der Windows-App. Abgelehnt bleibt sie offen, beta/bote.html holt sie später nach
    if(!scansFrei(id))nein(429,'Eingescannte Seiten und Abbildungen liest die KI, sobald du eine Ausgabe geöffnet hast.');
    SCANS.set(id,(SCANS.get(id)||0)+1);
    try{return await fn();}finally{SCANS.set(id,SCANS.get(id)-1);}
  }
  // Hängt etwas Eigenes an dem Fach: Ausgabe, Mitschrift, eigene Themenliste, Punkte oder eine Prüfung? Eine, die in den Unterlagen stand, zählt nur mit auch
  function eigenes(id){
    const namen=new Set(db.prepare("select pfad from dateien where konto=? and pfad not glob 'faecher/*'").all(id).flatMap(x=>x.pfad.split('/').map(s=>s.replace(/\.(?:md|json)$/,'')))), l=x=>Array.isArray(x)?x:[];
    const S=lesen(ein(id,'pruefungsstoff.json')?.inhalt), N=lesen(ein(id,'noten.json')?.inhalt);
    return (f,auch)=>namen.has(f)||!!S[f]?.stand||l(N.eintraege).some(e=>!e?.weg&&typeof e?.olat==='string'&&e.olat.split('|')[0]===f)||l(N.pruefungen).some(p=>p?.fach===f&&(auch||p.weg||!['syllabus','ausgabe'].includes(p.quelle)));
  }
  function daten(id,mitExtras){  // mitExtras: auch die Kurse, die heilen ausgeblendet hat
    const profil=lesen(ein(id,'profil.json')?.inhalt), stoff=lesen(ein(id,'pruefungsstoff.json')?.inhalt), weg=(Array.isArray(profil.aus)?profil.aus:[]).filter(f=>!mitExtras||!profil.extras?.includes(f));
    let eigen;
    const aus=automatik(id), ausnahmen=JSON.parse(aus?.aus||'[]');
    const map=new Map(), alle=new Set(), kalender=[], fertig=new Map(), jetzt=heute(), mitTest=new Set(), unklar=[], extras=[];
    for(const {pfad,inhalt} of db.prepare("select pfad,inhalt from dateien where konto=? and (pfad glob 'faecher/*.json' or pfad glob 'kalender/*.ics')").iterate(id)){
      if(pfad.startsWith('kalender/')){kalender.push({name:pfad.slice(9,-4),text:Buffer.from(inhalt).toString()});continue;}
      const von=pfad.slice(8,-5);
      alle.add(von);
      for(const x of lesen(inhalt).dateien||[]){
        if(!x||!x.datei||typeof x.datei!=='string')continue;
        const f=wohin(profil.teile,von,x.datei);
        if(x.art==='test'){mitTest.add(f);continue;}
        if(!f||typeof f!=='string'||/[\/\\\0]/.test(f)||f.length>100||weg.includes(f))continue;
        if(!map.has(f))map.set(f,[]);
        const text=String(x.text||''), sha=hash(text);
        const vorher=db.prepare('select tag,sha,orga from uni_datei where konto=? and fach=? and pfad=?').get(id,von,x.datei);
        if(vorher?.sha!==sha)db.prepare('insert or replace into uni_datei(konto,fach,pfad,sha,tag) values (?,?,?,?,?)').run(id,von,x.datei,sha,jetzt);
        map.get(f).push({von,datei:x.datei,text,art:x.art,sha,kopie:x.kopie,neu:vorher?.sha===sha?vorher.tag:jetzt,orga:vorher?.sha===sha?vorher.orga:null});
      }
    }
    // auch ausgeblendete, zusammengelegte und noch leere Fächer: Ihre Termine sollen nicht bei einem ähnlich benannten landen
    const namen=[...new Set([...alle,...map.keys(),...Object.keys(profil.teile||{}),...profil.aus||[]])];
    const kurse=kurseAus(lesen(ein(id,'kurse.json')?.inhalt));  // Kurse der Windows-App
    const frei={n:TERMINE_MAX}, termine=ohneDoppelte(kalender.map(c=>({name:c.name,termine:icsLesen(c.text,'',namen,kurse,frei)}))).flatMap(c=>c.termine);
    if(frei.n<0)console.error(`Kalender von Konto ${id} gekürzt: mehr als ${TERMINE_MAX} Termine.`);
    for(const t of termine){
      const p=profil.teile?.[t.fach];t.fach=p?.[t.art]||p?.['*']||t.fach;
    }
    for(const x of db.prepare("select pfad,sha from dateien where konto=? and pfad glob 'lernseiten/*/*.md'").iterate(id))fertig.set(x.pfad,x.sha);
    const liste=[],grund={},arten={};  // grund: Fächer ohne Wochenausgaben, ps | uebung | info | sammlung · arten: was im Fach steckt, VO vorn. Nennt kein Titel die Art, zählt, was die KI dazu gesagt hat
    const abruf=lesen(ein(id,'abruf.json')?.inhalt), was=new Map((Array.isArray(abruf.kurse)?abruf.kurse:[]).map(k=>[k?.kurs,k?.was]));
    for(const [fach,material] of map){
      const lv=termine.filter(x=>x.fach===fach&&x.art!=='Termin');
      const plaene=einmal(planTage(stoff[fach]?.rahmen?.plan||[],lv.filter(t=>t.art==='VO').map(t=>t.datum)),lv);
      const plan=!lv.length||plaene.some(p=>!p.geschaetzt&&lv.some(t=>t.datum===p.datum))?plaene:[];
      const lesbar=material.filter(d=>d.art!=='syllabus' && d.text.trim().length>12 && !d.text.startsWith('(Text nicht lesbar'));
      const wunsch=profil.psAusgabe?.[fach], stoffig=d=>d.orga!==1&&d.art!=='altklausur';  // aus Organisatorischem und alten Prüfungen allein entsteht keine Ausgabe
      const alles=wunsch&&!lesbar.some(stoffig), mitStoff=l=>alles?l:l.filter(stoffig);  // ausdrücklich gewünscht, und es gibt nichts anderes: dann daraus
      const artenHier=[...lv.map(t=>t.art),...ordnerArten(material,kurse)];  // eine Vorlesung darunter genügt
      const art=plan.length||lv.some(t=>t.art==='VO')?'VO':artenHier.find(a=>a[0]==='V')||artenHier[0];
      const seine=[...new Set(material.map(m=>kursVon(m,kurse)))].filter(Boolean), sagt=seine.filter(k=>!k.art).map(k=>was.get(k.kurs)).filter(Boolean);  // was die KI zu den Kursen ohne Art gesagt hat
      arten[fach]=[...new Set([...artenHier,...sagt.includes('vorlesung')&&!artenHier.some(a=>a[0]==='V')?['VO']:[]])].sort((a,b)=>(b[0]==='V')-(a[0]==='V')||a.localeCompare(b));
      // Wochenausgaben gibt es, wo laufend Stoff zum Verstehen dazukommt. Ein PS, eine Übung oder ein Seminar lebt vom Mitmachen, und ohne bekannte Art entscheidet der Inhalt (einordnen).
      // Der Wunsch des Studenten geht vor (Profil psAusgabe, true oder false, gilt für jedes Fach), und was er ohne Termine schon von selbst bekam und liest, bleibt
      const urteil=art?null:db.prepare('select kurs,stand from uni_urteil where konto=? and fach=?').get(id,fach), offen=!art&&urteil?.stand!==hash(stand(lesbar));
      const liest=()=>!!db.prepare('select 1 from uni_job where konto=? and fach=? and sha is not null and gelesen=1').get(id,fach);
      // Vielleicht nur ein Kurs, in dem man eingeschrieben ist: keine Nummer und keine Art, kein Syllabus, kein Test, nichts Eigenes. Ein freiwilliges Angebot ist nie ein Fach, sonst entscheidet der Inhalt (den fragt heilen gleich).
      // Weiß es niemand, bleibt er: Ein Fach zu viel stört, ein fehlendes kostet eine Prüfung
      const lose=!art&&seine.length>0&&!seine.some(k=>k.lv)&&!mitTest.has(fach)&&!material.some(d=>['syllabus','altklausur'].includes(d.art)||d.datei.startsWith('Hochgeladen/'))&&!(eigen??=eigenes(id))(fach,true);
      const gilt=urteil&&(!offen||urteil.kurs==='stoff'), nie=lose&&sagt.length>0&&sagt.every(a=>a==='angebot');
      const extra=nie||lose&&gilt&&urteil.kurs==='info', fragen=lose&&!nie&&offen&&lesbar.length>0;
      if(fragen)unklar.push({fach,lesbar});
      if(extra&&!fragen&&wunsch===undefined)extras.push(fach);
      const ohne=wunsch?'':art?art==='PS'?'ps':art[0]==='V'?'':'uebung':extra?'info':gilt?urteil.kurs==='stoff'?'':urteil.kurs:sagt.length===seine.length&&sagt.length?sagt.every(a=>a==='angebot')?'info':sagt.includes('vorlesung')?'':'uebung':'';  // aus: von Hand ausgeschaltet. Ein freiwilliges Angebot bekommt von Anfang an keine
      const keine=wunsch===false?ohne||'aus':ohne&&!lv.length&&liest()?'':ohne, uebung=!!keine&&keine!=='ps';
      if(keine)grund[fach]=keine;
      const kalenderTage=lv.filter(t=>t.art===art);
      for(const event of lv.filter(t=>t.art!==art)){
        const passend=material.filter(m=>event.art==='PS'?m.art==='ps':m.art!=='ps');
        liste.push({fach,tag:event.datum,titel:event.lv,lv:event.lv,art:event.art,zeit:event.zeit,ende:event.ende,
          folien:passend.map(({von,datei})=>({von,datei})),aktiv:false,zusatz:true,
          fertig:event.datum<jetzt||event.datum===jetzt&&!!event.ende&&event.ende<=uhr(),
          laufend:event.datum===jetzt&&event.zeit<=uhr()&&event.ende>uhr()});
      }
      const dates=[...new Set((plan.length?plan:kalenderTage).map(x=>x.datum))].sort();
      const mitTermin=dates.length>0;
      if(!mitTermin&&!keine)dates.push(...new Set(ohneKopien(mitStoff(lesbar)).map(d=>d.neu).sort()));
      const vorbei=dates.filter(d=>d<jetzt || d===jetzt&&(!mitTermin||kalenderTage.some(t=>t.datum===d&&t.ende&&t.ende<=uhr())));
      const alt=[...fertig.keys()].filter(p=>p.startsWith('lernseiten/'+fach+'/')).map(p=>p.slice(12+fach.length,-3)).filter(tag).sort().reverse();
      const ausgaben=alt.map(a=>{const pfad='lernseiten/'+fach+'/'+a+'.md';return {datum:a,quelle:plan.length?blick(id,pfad,fertig.get(pfad)).quelle:''};});
      const daVon=i=>ausgabeDa(plan,dates,i,ausgaben,dates[i+1]||plus(dates[i],8));
      const fehlt=vorbei.filter(d=>!daVon(dates.indexOf(d))&&!fertig.has('lernseiten/'+fach+'/'+d+'.md'));
      const heisst=new Map(lesbar.map(x=>[x,norm(x.datei)])), genannt=plan.map(q=>norm(q.datei)).filter(Boolean);
      const frei=lesbar.filter(x=>!genannt.some(q=>heisst.get(x).includes(q)));  // Folien, die der Plan keiner Einheit gibt: Fehlen einer ihre, bekommt sie nie die einer anderen
      const nachTitel=t=>{const ix=stoffIndex(String(t));return frei.filter(x=>{const e=stoff[fach]?.dateien?.[x.datei];return e?.rolle==='stoff'&&stoffTitel(String(e.titel),ix);});};  // Titel aus dem Prüfungsstoff
      const letzte=vorbei.at(-1);
      const folienZu=d=>{
        const p=plan.find(p=>p.datum===d),datei=norm(p?.datei),titel=norm(p?.titel);
        const l=lesbar.filter(x=>datei&&heisst.get(x).includes(datei) || titel.length>=5&&heisst.get(x).includes(titel) || x.datei.includes(d));
        return l.length||!titel||datei?l:nachTitel(p.titel);
      };
      // Die letzte Vorlesung nimmt auch Folien, die noch niemand zugeordnet hat. Nennt der Plan sonst Dateien, nur nummerierte: Der Rest sind Flyer, Prüfungsordnung, Altklausuren
      const vergeben=new Set(plan.flatMap(p=>folienZu(p.datum))), uebrig=plan.some(p=>p.datei)?frei.filter(x=>x.art==='folien'&&thema(x.datei)&&!vergeben.has(x)):frei;
      const startZiel=fehlt.findLast(d=>!mitTermin||mitStoff(folienZu(d)).length||d===letzte&&mitStoff(uebrig).length);
      const schonVorbereitet=db.prepare('select tag,sha from uni_job where konto=? and fach=?').all(id,fach).some(j=>j.sha||dates.includes(j.tag));  // eine Vormerkung aus der Zeit vor dem Kalender zählt nicht: Ihren Tag gibt es nicht mehr
      for(const [i,d] of dates.entries()){
        const event=kalenderTage.find(t=>t.datum===d);
        const p=plan.find(p=>p.datum===d), titel=p?.titel||'';
        const passt=folienZu(d);
        let teile=passt.length?passt:mitTermin?[...aktuell(mitStoff(uebrig)),...alles?[]:aktuell(uebrig).filter(x=>!stoffig(x))]:ohneKopien(lesbar).filter(x=>x.neu===d);
        if(keine&&mitTermin)teile=lesbar.filter(x=>nummer(x.datei)===i+1);  // ponytail: n-ter Termin = Einheit n; versetzt, wenn ein Termin ohne Ordner ausfällt
        const alle=ohneKopien(teile);
        teile=mitStoff(alle);  // aus einem Syllabus entsteht keine Ausgabe
        if(!teile.length&&!mitTermin)continue;
        const folien=alle.map(x=>({von:x.von,datei:x.datei}));
        const thema=uebung&&teile.filter(x=>!/task|aufgabe/i.test(x.datei)).map(x=>x.datei.split('/').pop().replace(/\.[^.]+$/,'').replace(/_/g,' ').replace(/[\s-]*\b(?:reduced size|compressed|komprimiert|final|v\d+)$/i,'').trim()).join(' · ');
        const name=titel||thema||(!mitTermin?teile[0]?.datei.split('/').pop().replace(/\.[^.]+$/,''):event?.lv)||fach;
        const da=uebung?undefined:daVon(i);
        const quelle=hash(stand(teile));
        const ziel='lernseiten/'+fach+'/'+d+'.md';
        const job=db.prepare('select * from uni_job where konto=? and fach=? and tag=?').get(id,fach,d);
        if(job&&job.quelle!==quelle&&[hash(stand(alle)),hash(stand(alle)+JSON.stringify(p||{}))].includes(job.quelle))db.prepare('update uni_job set quelle=? where konto=? and fach=? and tag=?').run(job.quelle=quelle,id,fach,d);  // geschrieben, bevor feststand, was davon Stoff ist, oder vor dem 27.12.2026, als der Eintrag im Plan mitzählte: Dieselbe Ausgabe entsteht nicht noch einmal
        const einheit={fach,tag:d,titel:name,lv:event?.lv,art:mitTermin&&art||'Thema',zeit:event?.zeit,ende:event?.ende,folien,da,quelle,teile,unklar:offen||teile.some(x=>x.orga==null)?lesbar:null,
          aktiv:!!aus&&!ausnahmen.includes(fach)&&!profil.fertig?.[fach]&&!keine, fertig:vorbei.includes(d),laufend:d===jetzt&&event?.zeit<=uhr()&&event?.ende>uhr(),
          job:job?.status,fehler:job?.fehler};
        liste.push(einheit);
        if(!einheit.aktiv || !einheit.fertig || !teile.length || (d<aus.seit&&!job&&(schonVorbereitet||d!==startZiel)))continue;
        if(da && (!job?.sha || fertig.get(ziel)!==job.sha))continue;
        if(!da && !job?.sha && fertig.has(ziel))continue;  // dort liegt die Ausgabe zu einer anderen Vorlesung, sie wird nie überschrieben
        if(job?.quelle===quelle)continue;
        // Für ältere Einheiten nur explizit zugeordnete Dateien berücksichtigen: Sonst bekäme jeder vergangene Termin dasselbe neueste Thema.
        if((job||mitTermin) && d!==letzte && !passt.length)continue;
        if(!mitTermin && !job && alt.some(t=>t<=d) && d<=aus.seit)continue;
        db.prepare("insert into uni_job(konto,fach,tag,quelle,status) values (?,?,?,?,'wartet') on conflict(konto,fach,tag) do update set davor=case when status='fertig' then quelle else davor end,quelle=excluded.quelle,status=case when status!='fertig' and davor=excluded.quelle and sha is not null then 'fertig' else 'wartet' end,ab=0,versuche=0,fehler=''").run(id,fach,d,quelle);
      }
    }
    return {liste,aus,ausnahmen,faecher:[...map.keys()].sort((a,b)=>a.localeCompare(b,'de')),grund,arten,kurse,ordner:[...alle],unklar,extras};
  }
  function fragen(id){
    const alt=db.prepare('select * from uni_frage where konto=? and tag>=? order by tag desc').all(id,plus(heute(),-7));
    return {heute:alt.filter(x=>x.tag===heute()),alt:alt.filter(x=>x.tag<heute())};
  }
  function bremse(id,liste){  // für „Mein Tag“: Was wartet (haelt), und welche Ausgabe man dafür öffnen muss (oeffnen)
    const z=lage(id);
    if(z==='neu'&&!gemacht(id))return;
    const satt=z==='schlaeft'||z==='neu'&&vorab(id)+RESERVE>VORAB;  // dann geht es erst weiter, wenn er irgendeine liest, sonst Fach für Fach
    for(const x of liste.filter(x=>!x.zusatz&&x.aktiv&&x.fertig&&x.teile.length&&['wartet','pause'].includes(x.job))){
      const u=ungelesen(id,satt?null:x.fach);
      if(!satt&&(!u||u.tag===x.tag))continue;
      x.haelt=true;
      const auf=u?liste.find(y=>!y.zusatz&&y.fach===u.fach&&y.da===u.tag):liste.filter(y=>!y.zusatz&&y.da).sort((a,b)=>b.da.localeCompare(a.da))[0];
      if(auf)auf.oeffnen=true;
    }
  }
  function tagStand(k){
    const id=k.id,{liste,aus,ausnahmen,faecher,grund,arten}=daten(id), ohne=was=>Object.keys(grund).filter(f=>(grund[f]==='ps')===was);
    bremse(id,liste);
    return {an:!!aus,ausnahmen,faecher,uebung:ohne(false),ps:ohne(true),grund,arten,liste:liste.map(({teile,quelle,unklar,...x})=>x),
      ...originale.stand(id), kosten:kosten(id), limit:budget(k,stufe(k))/2,fragen:fragen(id),
      ...titelseiten(id),gelesen:db.prepare("select distinct substr(art,9) a from uni_aktiv where konto=? and art like 'gelesen:%'").all(id).map(x=>x.a),
      klausuren:klausurenAn()?db.prepare("select substr(pfad,11,length(pfad)-15) f from dateien where konto=? and pfad like 'klausuren/%.json'").all(id).map(x=>x.f):[],
      tage:db.prepare('select count(distinct tag) n from uni_aktiv where konto=? and tag>=?').get(id,plus(heute(),-6)).n};
  }
  function relevant(id){
    if(db.prepare('select 1 from uni_aktiv where konto=? and tag=?').get(id,heute()))return false;
    return !!db.prepare("select 1 from uni_job where konto=? and status='fertig' and tag>=?").get(id,plus(heute(),-1))||
      !!db.prepare('select 1 from uni_frage where konto=? and tag=?').get(id,plus(heute(),-1))||
      Object.values(lesen(ein(id,'karten.json')?.inhalt).karten||{}).some(x=>x.faellig&&x.faellig<=heute());
  }
  const routen={
    'GET /api/mein-tag':({k})=>tagStand(muss(k)),
    'GET /api/ausgaben-vorschau':({k})=>{  // je Fach und Ausgabe die Vorschau, aus dem Speicher, solange sich die Datei nicht ändert
      const id=muss(k).id,faecher={};
      for(const {pfad,sha} of db.prepare("select pfad,sha from dateien where konto=? and pfad glob 'lernseiten/*/*.md'").all(id)){
        const m=pfad.match(/^lernseiten\/(.+)\/(\d{4}-\d{2}-\d{2})\.md$/);
        if(!m)continue;
        (faecher[m[1]]??=[]).push({datum:m[2],...blick(id,pfad,sha)});
      }
      return {faecher};
    },
    // Vor jedem Abruf schickt beta/bote.html die Kursliste. → { kurse: { Nummer: { heisst, was } } } für Kurse, die noch keinen kurzen Namen haben; leer, wenn die KI gerade nicht kann
    'POST /api/kursnamen':async({k,b})=>{
      const id=muss(k).id, liste=Array.isArray(b.kurse)?b.kurse.filter(x=>typeof x?.kurs==='string'&&typeof x.titel==='string'&&x.titel.trim()):[];
      const alt=lesen(ein(id,'abruf.json')?.inhalt).kurse, da=new Map((Array.isArray(alt)?alt:[]).filter(x=>x?.was).map(x=>[x.kurs,x.heisst]));
      const neu=liste.filter(x=>{const lv=lvNummer(x.titel);return !da.has(x.kurs)&&(!lv||lv.slice(0,5)>=semesterAm(heute()));}).slice(0,60), kurse={};
      if(neu.length)try{(await kursnamen(k,neu.map(x=>x.titel),[...new Set(liste.map(x=>da.get(x.kurs)).filter(x=>typeof x==='string'))].slice(0,40))).forEach((x,i)=>{if(x)kurse[neu[i].kurs]=x;});}
      catch(e){console.error('Kurse ohne kurzen Namen:',e.message);}
      return {kurse};
    },
    'POST /api/automatik':({k,b})=>{
      const id=muss(k).id;
      if(typeof b.an!=='boolean'||!Array.isArray(b.aus)||b.aus.some(f=>typeof f!=='string'||f.length>100))nein(400,'Bitte Fächer prüfen.');
      if(b.an)db.prepare('insert into automatisch values(?,?,?) on conflict(konto) do update set aus=excluded.aus').run(id,heute(),JSON.stringify(b.aus));
      else db.prepare('delete from automatisch where konto=?').run(id);
      for(const a of db.prepare("select fach from uni_job where konto=? and status='laeuft'").all(id))
        if(!b.an||b.aus.includes(a.fach))aktiv.get(id+'|'+a.fach)?.halt?.abort();
      return tagStand(k);
    },
    'POST /api/uni-antwort':({k,b})=>{
      const id=muss(k).id;
      if(!['frage','heft','teil','gelesen'].includes(b.art))nein(400,'Unbekannte Aktion.');
      if(b.art==='gelesen'){  // zehn Sekunden sichtbar offen, auch eine von Hand erstellte
        if(typeof b.fach!=='string'||!tag(b.tag))nein(400,'Fach oder Datum fehlt.');
        db.prepare('update uni_job set gelesen=1 where konto=? and fach=? and tag=?').run(id,b.fach,b.tag);
        getan(id,`gelesen:${b.fach.slice(0,100)}/${b.tag}`);  // für die Startseite: welche Ausgabe schon offen war, auf allen Geräten
      }
      if(b.art==='frage'){
        if(!b.frage||!b.antwort||!b.fach||typeof b.gut!=='boolean')nein(400,'Frage unvollständig.');
        const frage=String(b.frage).slice(0,800),fach=String(b.fach).slice(0,100),antwort=String(b.antwort).slice(0,1400);
        db.prepare('insert or ignore into uni_frage values(?,?,?,?,?,?,?)').run(id,heute(),hash(fach+frage),fach,frage,antwort,+b.gut);
      }
      getan(id,b.art);
    }
  };
  // Fächer, zu denen der laufende Abruf der Windows-App noch Dateien bringt: Jede würde die Ausgabe neu entstehen lassen, das kostet doppelt.
  // Auch das Fach, das ein neuer Kurs erst bekommt (kursWahl): Die Übung gehört zur Vorlesung, die schon fertig ist
  function unterwegs(id,wahl,kurse,ordner){
    const abruf=lesen(ein(id,'abruf.json')?.inhalt);
    if(!abrufLaeuft(abruf))return [];
    try{return kursWahl(abruf.kurse,wahl,kurse,ordner,[],heute()).filter(k=>k.an&&!(k.fertig>=abruf.seit)).flatMap(k=>[k.fach,abruf.kurse.find(x=>x.kurs===k.kurs).fach]);}
    catch{return [];}  // kaputte Datei: wie ohne Abruf
  }
  let beschaeftigt=false;
  // Hat die Datei Stoff, und wenn es niemand sagt: Was für ein Kurs ist das? Die KI liest dafür nur die Anfänge, einmal je Datei. Geht das nicht, entsteht die Ausgabe wie ohne Antwort
  async function einteilen(k,x,job){
    const da=()=>kontoMit(k.id)?.erstellt===k.erstellt;
    try{
      const {kurs,orga}=await einordnen(k,{fach:x.fach,art:x.art,dateien:x.unklar},usd=>{if(da())buchen(k.id,usd);});  // auch eine unbrauchbare Antwort kostet
      if(!da())return;
      atomar(()=>{
        x.unklar.forEach((d,i)=>d.orga==null&&db.prepare('update uni_datei set orga=? where konto=? and fach=? and pfad=? and sha=?').run(+orga.includes(i),k.id,d.von,d.datei,d.sha));
        db.prepare('insert or replace into uni_urteil values(?,?,?,?)').run(k.id,x.fach,kurs,hash(stand(x.unklar)));
        // Kam zu einer fertigen Ausgabe nur Organisatorisches dazu, bleibt sie, wie sie ist
        const rest=hash(stand(x.teile.filter(d=>d.orga==null&&!orga.includes(x.unklar.indexOf(d))||d.orga===0)));
        if(job.sha&&job.davor===rest)db.prepare("update uni_job set status='fertig',quelle=? where konto=? and fach=? and tag=? and quelle=?").run(rest,k.id,x.fach,x.tag,x.quelle);
      });
    }catch(e){
      console.error('Fach nicht eingeordnet:',e.message);
      if(![429,503].includes(e.code||e.status))return;
      return x.art==='Thema'&&!job.versuche?'warten':'voll';  // Kein Termin nennt die Art, da zählt die Antwort am meisten: eine Stunde später noch einmal, danach geht es ohne
    }
  }
  // Was der Student sonst selbst richten müsste. Nur für Kurse der Windows-App und nie, während ein Abruf läuft: Dann schreibt beta/bote.html
  const VERSUCHT=new Map(), versuch=(id,was,stand,ms)=>{const x=VERSUCHT.get(id+'|'+was),n=x?.stand===stand?x.n+1:1;if(n>1&&x.bis>Date.now())return false;if(VERSUCHT.size>5000)VERSUCHT.clear();VERSUCHT.set(id+'|'+was,{stand,n,bis:n<3?Date.now()+ms:Infinity});return true;};  // je Stand höchstens dreimal, dazwischen die Frist
  const GEHEILT=new Map(), SUCHT=new Set();  // Konto → Stand der Dateien, zu dem alles gerichtet ist · Konten, deren Nummern gerade gesucht werden
  async function heilen(k){  // false: noch nicht fertig, mit neuen Ausgaben besser warten
    const id=k.id, lies=p=>lesen(ein(id,p)?.inhalt), frei=()=>!abrufLaeuft(lies('abruf.json'))&&kontoMit(id)?.erstellt===k.erstellt;
    if(!ein(id,'kurse.json')||!frei())return;
    if(SUCHT.has(id))return false;
    const jetzt=hash(db.prepare("select pfad||sha x from dateien where konto=? and pfad not glob 'lernseiten/*' order by pfad").all(id).map(x=>x.x).join())+Math.floor(Date.now()/3600e3);
    if(GEHEILT.get(id)===jetzt)return;
    const kurse=kurseAus(lies('kurse.json')), da=new Set(kurse.map(x=>x.kurs)), jetzig=t=>{const lv=lvNummer(t);return !lv||lv.slice(0,5)>=semesterAm(heute());};
    const liste=()=>{const l=lies('abruf.json').kurse;return Array.isArray(l)?l.filter(x=>typeof x?.kurs==='string'&&typeof x.titel==='string'):[];};
    const gefragtUm=()=>lage(id)==='neu'&&(vorab(id)+RESERVE>VORAB||db.prepare("select total(usd) usd from nutzung where konto=? and was='einordnung'").get(id).usd>.06);  // die Fragen sollen den ersten Ausgaben nicht den Platz nehmen
    // 1. Wie heißen die Kurse kurz, und was sind sie? Beim ersten Abruf fragt das POST /api/kursnamen
    const ohne=liste().filter(x=>!x.was&&da.has(x.kurs)&&jetzig(x.titel)).slice(0,60);
    if(kursnamen&&ohne.length&&!gefragtUm()&&versuch(id,'namen',ohne.map(x=>x.kurs).join(),6*3600e3))try{
      const antwort=await kursnamen(k,ohne.map(x=>x.titel),[...new Set(liste().map(x=>x.heisst).filter(x=>typeof x==='string'))].slice(0,40)), neu=new Map(ohne.map((x,i)=>[x.kurs,antwort[i]]));
      if(!frei())return;
      const abruf=lies('abruf.json');
      ablegen(id,'abruf.json',Buffer.from(JSON.stringify({...abruf,kurse:abruf.kurse.map(x=>({...x,...neu.get(x?.kurs)}))})));
    }catch(e){console.error('Kurse ohne kurzen Namen:',e.message);}
    // 2. Fächer mit Amtstitel bekommen den kurzen Namen. Umgezogen wird nichts, profil.teile leitet um, und unter „Unterlagen“ lässt es sich wieder trennen
    const namen=new Map(liste().filter(x=>x.was).map(x=>[x.kurs,{heisst:x.heisst,was:x.was}]));
    if(namen.size){
      const profil=lies('profil.json'), teile=profil.teile||{}, wahl=lies('kurswahl.json').kurse||{}, eigen=eigenes(id), ohneAutomatik=JSON.parse(automatik(id)?.aus||'[]'), faecher=[...new Set(kurse.map(x=>x.fach))];
      const wunsch=f=>profil.aus?.includes(f)||ohneAutomatik.includes(f)||['psAusgabe','fertig','nochmal'].some(x=>profil[x]?.[f]!==undefined);  // gilt nur für dieses Fach: Es zieht nicht um, und keines zieht dazu
      const fest=new Set(faecher.filter(f=>teile[f]||Object.values(teile).some(t=>Object.values(t||{}).includes(f))||eigen(f)||wunsch(f)||kurse.some(x=>x.fach===f&&wahl[x.kurs]?.fach)));
      const vergeben=[...new Set([...db.prepare("select pfad from dateien where konto=? and pfad glob 'faecher/*.json'").all(id).map(x=>x.pfad.slice(8,-5)),...faecher,...Object.entries(teile).flatMap(([f,t])=>[f,...Object.values(t||{})])])].filter(x=>typeof x==='string');
      // profil.teile leitet nur eine Stufe um: Heißt das Ziel selbst schon anders, gilt gleich dessen Name
      const um=Object.assign(Object.create(null),Object.fromEntries(Object.entries(kurzeNamen(kurse,namen,vergeben,fest)).map(([f,z])=>[f,teile[z]?.['*']||z]).filter(([f,z])=>f!==z&&!wunsch(z))));
      if(Object.keys(um).length&&laeuft(id))return false;  // was gerade entsteht, landete noch unter dem alten Namen
      if(Object.keys(um).length)atomar(()=>{
        const dazu=o=>({...o,...Object.fromEntries(Object.entries(o).filter(([f])=>um[f]).map(([f,x])=>[um[f],x]))}), neu={...profil,teile:{...teile,...Object.fromEntries(Object.entries(um).map(([f,z])=>[f,{'*':z}]))}};
        for(const x of ['fassung','pstest'])if(profil[x])neu[x]=dazu(profil[x]);
        for(const f in um)if(profil.pstest?.[f])neu.pstest[um[f]]=true;  // VO und PS kommen zusammen: Der Haken beim PS gilt
        if(Array.isArray(profil.extras))neu.extras=profil.extras.map(f=>um[f]||f);
        ablegen(id,'profil.json',Buffer.from(JSON.stringify(neu)));
        const N=lies('noten.json'), S=lies('pruefungsstoff.json');  // was schon aus dem Syllabus gelesen ist, zieht mit
        if(Array.isArray(N.pruefungen)&&N.pruefungen.some(p=>um[p?.fach]))ablegen(id,'noten.json',Buffer.from(JSON.stringify({...N,pruefungen:N.pruefungen.map(p=>um[p?.fach]?{...p,fach:um[p.fach]}:p)})));
        if(Object.keys(um).some(f=>S[f])){for(const [f,z] of Object.entries(um))if(S[f]){S[z]??=S[f];delete S[f];}ablegen(id,'pruefungsstoff.json',Buffer.from(JSON.stringify(S)));}
      });
    }
    // 3. Kurse ohne Nummer im Titel („Mathematik“): Das öffentliche Verzeichnis nennt zu jeder Lehrveranstaltung ihren OLAT-Kurs. Mit der Nummer kommt der Stundenplan von selbst
    // Je Suche vergehen Sekunden, darum nebenher: Die anderen Konten warten nicht darauf
    const suchen=lvSuchen?kurse.filter(x=>!x.lv).slice(0,40).filter(x=>versuch(id,'lv|'+x.kurs,x.titel,864e5)):[];
    if(suchen.length){
      SUCHT.add(id);
      let gefunden=false;
      (async()=>{for(const x of suchen){
        const funde=await lvSuchen(x.kurs,x.titel);
        if(!funde)break;  // Verzeichnis nicht erreichbar: morgen wieder
        const lv=funde.find(f=>f.art[0]==='V')?.lv;  // nur die Vorlesung: Welche von vielen Übungsgruppen seine ist, weiß hier niemand
        if(!lv||!frei())continue;
        const datei=lies('kurse.json');
        ablegen(id,'kurse.json',Buffer.from(JSON.stringify({...datei,kurse:datei.kurse.map(y=>y?.kurs===x.kurs&&!y.lv?{...y,lv}:y)})));
        gefunden=true;
      }
      if(gefunden)await stundenplan();})()  // erst mit dem Kalender weiter, sonst entstünde die Ausgabe zum falschen Tag
       .catch(e=>console.error('Nummer eines Kurses nicht gesucht:',e.message)).finally(()=>{SUCHT.delete(id);los(id);});  // gleich weiter, nicht erst beim nächsten Takt
      return false;
    }
    // 4. Kurse, in denen er nur eingeschrieben ist, verschwinden aus seinen Fächern, jeder höchstens einmal: Holt er ihn unter „Kurse“ zurück, bleibt er. Kommt Syllabus, Test, Nummer oder Stoff dazu, ist er wieder da
    for(const {fach,lesbar} of einordnen?daten(id,true).unklar:[])
      if(!gefragtUm()&&versuch(id,'inhalt|'+fach,hash(stand(lesbar)),864e5))await einteilen(k,{fach,art:'Thema',unklar:lesbar,teile:[]},{});
    if(!frei())return;
    const profil=lies('profil.json'), aus=Array.isArray(profil.aus)?profil.aus:[], schon=Array.isArray(profil.extras)?profil.extras:[], d=daten(id,true);
    const weg=d.extras.filter(f=>!schon.includes(f)), doch=schon.filter(z=>aus.includes(z)&&d.arten[z]&&!d.extras.includes(z)&&!d.unklar.some(x=>x.fach===z));
    if(weg.length||doch.length)ablegen(id,'profil.json',Buffer.from(JSON.stringify({...profil,aus:[...aus.filter(f=>!doch.includes(f)),...weg],extras:[...schon,...weg]})));
    // 5. Prüfungstermine und Abgaben stehen im Syllabus. Gelesen wird er sonst erst, wenn eine neue Datei kommt
    const pf=[...pruefungsfaecher(id),...[...uebungsfaecher(id).keys()].map(f=>'Übung '+f)];
    if(pf.length&&versuch(id,'syllabus',pf.join('|'),864e5))syllabus(id);
    GEHEILT.set(id,jetzt);
  }
  const gefragt=new Map();  // Konto und Fach → bis wann sie zu diesem Stand der Dateien nicht noch einmal fragt: Kam nichts Brauchbares zurück, fragt sie erst am nächsten Tag wieder. shortcut: nach einem Neustart vergessen, das kostet höchstens eine Frage mehr
  async function arbeit(id){
    const k=kontoMit(id);
    if(!k||k.gesperrt||!automatik(id))return;
    if(lage(id)!=='schlaeft'&&await heilen(k).catch(e=>console.error('Konto richtet sich nicht selbst:',e.message))===false)return;
    const {liste,kurse,ordner}=daten(id), wahl=lesen(ein(id,'kurswahl.json')?.inhalt);
    const warten=unterwegs(id,wahl,kurse,ordner), zuerst=wahl.zuerst&&kurse.findLast(k=>k.kurs===wahl.zuerst)?.fach;
    const kommtAus=(x,faecher)=>x.teile.some(t=>faecher.includes(t.von));
    const jobs=db.prepare("select * from uni_job where konto=? and status in ('wartet','pause') and ab<=? order by versuche,tag desc").all(id,Date.now())
      .map(job=>({job,x:liste.find(t=>!t.zusatz&&t.fach===job.fach&&t.tag===job.tag&&t.aktiv&&t.fertig&&t.quelle===job.quelle)}))
      .filter(({x})=>x?.teile.length&&!kommtAus(x,warten)).sort((a,b)=>kommtAus(b.x,[zuerst])-kommtAus(a.x,[zuerst]));  // das gewählte Fach zuerst
    const z=lage(id);
    if(z==='schlaeft'||z==='neu'&&vorab(id)+RESERVE>VORAB)return;  // Ein neues Konto bekommt in jedem Prüfungsfach gleich eine (ungelesen, unten)
    for(const {job,x} of jobs){
      const u=ungelesen(id,x.fach);
      if(u&&u.tag!==x.tag)continue;  // höchstens eine auf Vorrat je Fach; dieselbe darf neu entstehen, wenn Unterlagen dazukommen
      if(aktiv.has(id+'|'+x.fach)&&!aktiv.get(id+'|'+x.fach).ende)continue;
      const ziel='lernseiten/'+x.fach+'/'+x.tag+'.md';
      const alt=ein(id,ziel);
      if((alt?.sha||null)!==job.sha || x.da&&!alt)continue;
      const ae=(status,fehler='',ab=0,n=0,sha=job.sha)=>db.prepare('update uni_job set status=?,fehler=?,ab=?,versuche=?,sha=? where konto=? and fach=? and tag=? and quelle=?')
        .run(status,fehler,ab,n,sha,id,x.fach,x.tag,x.quelle);
      const zustand=stufe(k);
      if(kosten(id)+RESERVE>budget(k,zustand)/2){ae('pause','Automatik-Budget erreicht',Date.now()+3600000);return;}
      const jetzt=x.unklar&&hash(stand(x.unklar)),zuletzt=gefragt.get(id+'|'+x.fach);
      if(einordnen&&x.unklar&&!(zuletzt?.stand===jetzt&&Date.now()<zuletzt.bis)){
        const klar=await einteilen(k,x,job);
        if(klar==='warten'){ae('pause','Wartet auf KI-Kontingent',Date.now()+3600000,1);return;}
        if(gefragt.size>5000)gefragt.clear();
        gefragt.set(id+'|'+x.fach,{stand:jetzt,bis:Date.now()+(klar==='voll'?60000:86400000)});
        return arbeit(id);  // mit dem Stand von jetzt: Unterlagen, Einstellungen und Konto können sich während der Frage geändert haben
      }
      const bald=art=>liste.filter(t=>t.fach===x.fach&&t.art===art&&t.tag>x.tag).sort((a,b)=>a.tag.localeCompare(b.tag))[0];
      x.naechste={VO:bald('VO'),PS:bald('PS')};  // für „Nächste Vorlesung/Nächstes Proseminar“ aus dem Kalender
      const startMonat=monat();
      atomar(()=>{ae('laeuft');buchen(id,RESERVE);});
      let preis=null,ende=false,gebucht=RESERVE;  // der Preis kann nach dem Ende noch einmal wachsen: nur den Unterschied buchen
      const verrechnen=()=>{if(monat()===startMonat && preis!==null && kontoMit(id)){buchen(id,preis-gebucht);gebucht=preis;}};
      try{
        const sha=await ausgeben(k,x,job.sha,RESERVE,usd=>{preis=usd;if(ende)verrechnen();});  // nach einem Abbruch kommt der Preis erst später
        ae('fertig','',0,0,sha);
        db.prepare('update uni_job set gelesen=0 where konto=? and fach=? and tag=?').run(id,x.fach,x.tag);
      }catch(e){
        const warten=[429,503].includes(e.code);
        const n=job.versuche+(warten?0:1);
        ae(n>=3?'fehler':warten?'pause':'wartet',warten?'Wartet auf KI-Kontingent':'Ausgabe noch nicht vollständig',Date.now()+(warten?3600000:120000*Math.max(n,1)),n);
      }finally{
        ende=true;verrechnen();
      }
      return;
    }
  }
  const dran=new Set(), stehtBei=new Map();  // Konten, an denen die Automatik gerade arbeitet · Konto → welche Kurse zuletzt fertig waren
  async function los(id){
    if(dran.has(id))return;
    dran.add(id);
    try{await arbeit(id);}catch{console.error('Automatik konnte ein Fach nicht vorbereiten.');}finally{dran.delete(id);}
  }
  // Die Windows-App hat abruf.json geschrieben. Ist wieder ein Kurs fertig, beginnt seine Ausgabe gleich: Auf die erste wartet jemand, und der Takt arbeitet ein Konto nach dem anderen ab
  function kursFertig(id){
    const a=lesen(ein(id,'abruf.json')?.inhalt), stand=[a?.lauf,...(Array.isArray(a?.kurse)?a.kurse:[]).map(k=>k?.fertig)].join();
    if(stehtBei.get(id)===stand)return;
    if(stehtBei.size>5000)stehtBei.clear();
    stehtBei.set(id,stand);
    return los(id);
  }
  async function tick(){
    if(beschaeftigt)return;
    beschaeftigt=true;
    try{
      for(const {konto} of db.prepare('select konto from automatisch order by random()').all()){
        await los(konto);
      }
    }finally{beschaeftigt=false;}
  }
  const wachheit=()=>{const n={wach:0,neu:0,schlaeft:0};for(const {konto} of db.prepare('select konto from automatisch').all())n[lage(konto)]++;return n;};  // für die Admin-Ecke
  // Fächer mit Prüfung am Ende, für die der Server den Syllabus von selbst liest: nur mit eingeschalteter Automatik und nicht für Konten, die niemand mehr nutzt
  const pruefungsfaecher=id=>{if(!automatik(id)||lage(id)==='schlaeft')return [];const d=daten(id);return d.faecher.filter(f=>!d.grund[f]&&!d.ausnahmen.includes(f));};
  // Fächer mit Proseminar, Übung oder Seminar: Fach → ob es sonst nichts gibt, also keine Vorlesung. Dort zählen Abgaben, Tests und Präsentationen
  const uebungsfaecher=id=>{if(!automatik(id)||lage(id)==='schlaeft')return new Map();const d=daten(id);return new Map(d.faecher.filter(f=>(d.arten[f]?.some(a=>a[0]!=='V')||['ps','uebung'].includes(d.grund[f]))&&d.grund[f]!=='info'&&!d.ausnahmen.includes(f)).map(f=>[f,!d.arten[f]?.some(a=>a[0]==='V')]));};
  return {routen,tick,kursFertig,pruefungsfaecher,uebungsfaecher,relevant,tagStand,getan,scan,scansFrei,wachheit};
}
