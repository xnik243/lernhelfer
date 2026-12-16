// Isolierter Lesedienst. Nur dieser Prozess kann die Quelldatenbank öffnen.
// Einmalige Autorisierung mit der soeben geprüften Sitzung. Kein Passwort oder Cookie auf Platte.
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';
import { chmodSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const hash = s => createHash('sha256').update(s).digest('hex');
export function leser(quelle, rechte) {
  const alt = new DatabaseSync(quelle,{ readOnly:true }), frei = new DatabaseSync(rechte);
  alt.exec('pragma query_only=on; pragma busy_timeout=3000');
  frei.exec('create table if not exists rechte (wer text primary key, nutzer integer, code text unique)');
  const ok = (k,wer) => k && !k.gesperrt && k.bestaetigt && hash(k.id+':'+k.code) === wer;
  return ({wer, cookie, schluessel, weg, gesehen={}}) => {
    if (!/^[a-f0-9]{64}$/.test(wer)) return {fehler:403};
    if (cookie) {
      const k=alt.prepare("select k.id,k.code,k.gesperrt,k.bestaetigt from konten k join marken m on m.konto=k.id where m.art='sitzung' and m.bis>? and m.hash=?").get(Date.now(),hash(cookie));
      if(!ok(k,wer)) return {fehler:403};
      const token=randomBytes(32).toString('hex');
      frei.prepare('insert or replace into rechte values(?,?,?)').run(wer,k.id,hash(token));
      return {token};
    }
    const r=frei.prepare('select nutzer from rechte where wer=? and code=?').get(wer,hash(String(schluessel)));
    if (!r) return {fehler:403};
    if(weg){frei.prepare('delete from rechte where wer=?').run(wer);return {ok:true};}
    const k=alt.prepare('select id,code,gesperrt,bestaetigt from konten where id=?').get(r.nutzer);
    if(!ok(k,wer))return {fehler:403};
    const dateien=[];
    let summe=0;
    for(const d of alt.prepare("select pfad,inhalt,sha from dateien where konto=? and (pfad in ('abgleich.json','kalender/OLAT.ics','onlinetests.json') or pfad glob 'faecher/*.json')").iterate(k.id)){
      if (gesehen[d.pfad]===d.sha) continue;
      if ((summe+=d.inhalt.byteLength)>200e6) return {fehler:413};
      let text=Buffer.from(d.inhalt).toString('utf8');
      if(d.pfad.startsWith('faecher/')){
        if (!/^faecher\/[^/\\]+\.json$/.test(d.pfad)) continue;
        text=JSON.stringify({dateien:(JSON.parse(text).dateien||[]).filter(x=>typeof x?.datei==='string'&&!x.datei.startsWith('Hochgeladen/'))});
      }
      dateien.push({pfad:d.pfad,sha:d.sha,text});
    }
    return {dateien};
  };
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const lese=leser('/var/lib/lernhelfer/lernhelfer.db','/var/lib/lh-beta-leser/rechte.db');
  const sock='/run/lh-beta-leser/quelle.sock';
  createServer(async(req,res)=>{
    try{
      let s='';
      for await(const b of req){s+=b;if(s.length>512000)throw Error();}
      res.end(JSON.stringify(lese(JSON.parse(s))));
    }catch{res.end('{"fehler":503}');}
  }).listen(sock,()=>chmodSync(sock,0o660));
}
