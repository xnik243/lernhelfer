// Private Originale liegen getrennt vom 200-MB-Textspeicher. Die Aufgabe am Rechner
// darf nur bekannte Dateinamen vergleichen und deren PDFs ergänzen.
import { createHash } from 'node:crypto';
const MB=1e6, BLOCK=4000000;
export function originalDienst({db,nein,json,atomar,sha256,zufall,lies,muss,kontoMit,limit=500*MB}) {
  db.exec(`
    create table if not exists folien_pc(konto integer references konten(id) on delete cascade, art text, token text unique, bis integer, primary key(konto,art));
    create table if not exists original(konto integer references konten(id) on delete cascade, hash text, daten blob, primary key(konto,hash));
    create table if not exists original_version(konto integer references konten(id) on delete cascade, fach text, datei text, hash text, zeit integer, primary key(konto,fach,datei,hash));
    create table if not exists original_teil(konto integer references konten(id) on delete cascade, hash text,n integer, daten blob, zeit integer, primary key(konto,hash,n));
    create table if not exists original_status(konto integer primary key references konten(id) on delete cascade, text text);
  `);
  const vergeben=(id,art,dauer)=>{
    const code=zufall();
    db.prepare('insert or replace into folien_pc values(?,?,?,?)').run(id,art,sha256(code),Date.now()+dauer);
    return code;
  };
  const geraet=id=>vergeben(id,'pdf',365*86400000);
  const bekannt=id=>db.prepare("select * from folien_pc where konto=? and art='pdf' and bis>?").get(id,Date.now());
  const katalog=(id)=>db.prepare('select fach,datei,hash,zeit,length(daten) as bytes from original_version join original using(konto,hash) where konto=? order by zeit desc').all(id);
  const stand=id=>({pdf:!!bekannt(id),originale:katalog(id),grenze:limit,platz:belegt(id),warnung:db.prepare('select text from original_status where konto=?').get(id)?.text});
  const belegt=id=>db.prepare('select coalesce(sum(length(daten)),0) n from original where konto=?').get(id).n;
  const felder=id=>{
    const pdf=[];
    for(const d of db.prepare("select pfad,inhalt from dateien where konto=? and pfad glob 'faecher/*.json'").iterate(id)){
      const fach=d.pfad.slice(8,-5);
      try {
        for(const x of JSON.parse(Buffer.from(d.inhalt)).dateien){
          if(!['folien','syllabus','ps','uebung','skript'].includes(String(x.art).toLowerCase()) && x.art!=='übung')continue;
          if(!/^[^/\\]+\/[^/\\]+\.pdf$/i.test(x.datei)||/^(Tests|Hochgeladen)\//i.test(x.datei))continue;
          pdf.push({fach,datei:x.datei});
        }
      } catch{}
    }
    return pdf;
  };
  function kunde(req){
    const token=sha256(req.headers.authorization?.match(/^Bearer ([\w-]{43})$/)?.[1]||'');
    const id=db.prepare("select konto from folien_pc where art='pdf' and token=? and bis>?").get(token,Date.now())?.konto;
    if(!id||kontoMit(id)?.gesperrt)nein(401,'PDF-Verbindung getrennt.');
    db.prepare('update folien_pc set bis=? where token=?').run(Date.now()+365*86400000,token);
    return id;
  }
  const routen={
    'POST /api/original/code':({k})=>({code:vergeben(muss(k).id,'wahl',900000)}),
    'POST /api/original/trennen':({k})=>{db.prepare('delete from folien_pc where konto=?').run(muss(k).id);},
    'POST /api/original/koppeln':({b})=>atomar(()=>{
      const k=db.prepare("delete from folien_pc where art='wahl' and token=? and bis>? returning konto").get(sha256(String(b.code)),Date.now());
      if(!k)nein(401,'Bitte neuen Einmalcode holen.');
      return {pdf:geraet(k.konto)};
    }),
    'GET /api/original/liste':({req})=>{
      const id=kunde(req);
      const aktuell=new Map();
      for(const x of katalog(id).reverse())aktuell.set(x.fach+'/'+x.datei,x.hash);
      return {block:BLOCK,dateien:felder(id).map(x=>({...x,hash:aktuell.get(x.fach+'/'+x.datei)}))};
    }
  };
  async function original(req,res,k,url){
    const h=url.searchParams.get('hash');
    if(!/^[a-f0-9]{64}$/.test(h))nein(400,'Ungültige PDF-Kennung.');
    if(req.method==='GET'){
      const id=muss(k).id;
      const d=db.prepare('select daten from original where konto=? and hash=?').get(id,h);
      if(!d)nein(404,'Die Folien sind noch nicht da.');
      res.writeHead(200,{'Content-Type':'application/pdf','Cache-Control':'private, no-store','Content-Disposition':'attachment; filename="Folien.pdf"'});
      return res.end(d.daten);
    }
    if(req.method!=='PUT')nein(405,'Methode fehlt.');
    const id=k?muss(k).id:kunde(req);
    const f=url.searchParams.get('fach'),d=url.searchParams.get('datei'),n=Number(url.searchParams.get('n')),anzahl=Number(url.searchParams.get('teile'));
    if(!f||!d||f.length>100||d.length>300||/[\/\\\0]/.test(f)||!Number.isInteger(anzahl)||anzahl<1||anzahl>20||!Number.isInteger(n)||n<0||n>=anzahl)nein(400,'Ungültiger PDF-Teil.');
    if(k ? !/^Hochgeladen\/[^/\\]+\.pdf$/i.test(d) : !felder(id).some(x=>x.fach===f&&x.datei===d))nein(403,'Nur Folien aus einem verbundenen Fach.');
    const bytes=await lies(req,BLOCK);
    if(!k && kunde(req)!==id)nein(403,'PDF-Verbindung getrennt.');
    const ergebnis=atomar(()=>{
      const jetzt=Date.now();
      db.prepare('delete from original_teil where zeit<?').run(jetzt-3600000);
      if(!db.prepare('select 1 from original where konto=? and hash=?').get(id,h)){
        if(!n)db.prepare('delete from original_teil where konto=?').run(id);
        const vorhanden=db.prepare('select coalesce(sum(length(daten)),0) n from original_teil where konto=? and hash=? and n<>?').get(id,h,n).n;
        if(belegt(id)+vorhanden+bytes.length>limit){
          db.prepare("insert or replace into original_status values(?, 'PDF-Speicher voll. Weitere Uploads pausieren. Deine vorhandenen Folien bleiben erhalten.')").run(id);
          db.prepare('delete from original_teil where konto=?').run(id);
          return {voll:true};
        }
        db.prepare('insert or replace into original_teil values(?,?,?,?,?)').run(id,h,n,bytes,jetzt);
        if(n<anzahl-1)return {weiter:true};
        const teile=db.prepare('select daten from original_teil where konto=? and hash=? order by n').all(id,h);
        if(teile.length!==anzahl)nein(409,'PDF-Übertragung wurde unterbrochen.');
        const pdf=Buffer.concat(teile.map(x=>x.daten));
        if(pdf.subarray(0,5).toString()!=='%PDF-'||createHash('sha256').update(pdf).digest('hex')!==h)nein(400,'PDF konnte nicht geprüft werden.');
        db.prepare('insert into original values(?,?,?)').run(id,h,pdf);
        db.prepare('delete from original_teil where konto=? and hash=?').run(id,h);
      }
      db.prepare('insert or replace into original_version values(?,?,?,?,?)').run(id,f,d,h,jetzt);
      db.prepare('delete from original_status where konto=?').run(id);
      return {hash:h};
    });
    if(ergebnis.voll)nein(413,'PDF-Speicher voll. Upload pausiert.');
    json(res,200,ergebnis);
  }
  return {routen,original,geraet,stand};
}
