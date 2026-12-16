import { request } from 'node:http';
export function leseDienst(d) {
  return new Promise((ok,fehlt)=>{
    const req=request({socketPath:'/run/lh-beta-leser/quelle.sock',method:'POST',path:'/',signal:AbortSignal.timeout(45000)},res=>{
      const teile=[];res.on('data',t=>teile.push(t));res.on('error',fehlt);
      res.on('end',()=>{try{ok(JSON.parse(Buffer.concat(teile)))}catch{fehlt(Error())}});
    });
    req.on('error',fehlt);req.end(JSON.stringify(d));
  });
}
// Nur im getrennten Beta-Dienst. Kein Zugriff auf die Datenbank oder Schlüssel der Hauptseite.
// Anmeldung einmal prüfen, anschließend nur vom angemeldeten Konto freigegebene Lern-Dateien lesen.
export function betaZugang({ lese, db, quelle, ip, bremse, nein, atomar, zufall, sha256, keksSetzen, keks, code,
  anmelden, ich, kontoMit, limit, blobSha, tarife }) {
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(quelle)) throw new Error('Ungültige lokale Anmeldeadresse.');
  db.exec(`create table if not exists beta_konto (
    quelle text primary key, konto integer unique not null references konten(id) on delete cascade,
    start text not null, dateien integer not null)`);
  const gefunden = id => db.prepare('select konto from beta_konto where quelle = ?').get(id)?.konto;
  const offen = new Map(), dauer = 5 * 60_000;
  const abmelden = async s => {
    try {
      const r = await fetch(quelle + '/api/abmelden', { method: 'POST', headers: s.headers, signal: AbortSignal.timeout(4000), redirect: 'error' });
      await r.body?.cancel();
    } catch { /* Hauptseite gerade nicht erreichbar. Die Marke verbleibt nie im Browser. */ }
  };
  async function pruefen(req, b) {
    const email = String(b.email || '').trim().toLowerCase();
    bremse(req, 10, email);
    const headers = { 'x-forwarded-for': ip(req), 'Content-Type': 'application/json' };
    const r = await fetch(quelle + '/api/anmelden', { headers, method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
      body: JSON.stringify({ email, passwort: String(b.passwort || '') }) });
    if (!r.ok) {
      await r.body?.cancel();
      if (r.status === 429) nein(429, 'Zu viele Anmeldungen. Versuch es später erneut.');
      if (r.status >= 500) nein(503, 'Die Anmeldung ist gerade nicht verfügbar.');
      nein(401, 'Anmeldung fehlgeschlagen. Prüfe E-Mail und Passwort deines Lernhelfer-Kontos.');
    }
    const token = r.headers.getSetCookie().map(x => /^lh=([\w-]+);/.exec(x)?.[1]).find(Boolean);
    const u = await r.json();
    if (!token || !Number.isSafeInteger(u.id) || !u.code || !u.email) nein(502, 'Die Anmeldung war unvollständig.');
    headers.Cookie = 'lh=' + token;
    const s = { headers, id: sha256(u.id + ':' + u.code), email: u.email, admin:u.admin===true, englisch:u.englisch===true, test:u.test===true,
      tarif: Object.hasOwn(tarife, u.tarif) ? u.tarif : 'base', bis: Number(u.bis) || 0, beta: u.beta, bisWahl: Date.now() + dauer };
    if (!u.bestaetigt) { await abmelden(s); nein(403, 'Bitte bestätige zuerst dein Konto auf lernhelfer.xyz.'); }
    return s;
  }

  // Keine beliebigen Pfade, keine Nachrichten, Abgleichsdaten, Anmeldungen oder Fremdkonten.
  const einzel = /^(profil|lernstand|karten|noten|pruefungsstoff|themen|eigene-tests|onlinetests)\.json$/;
  const ordner = /^(faecher|lernseiten|kalender|themen|training|lernskripte)$/;
  async function kopie(s) {
    const dateien = [], signal = AbortSignal.timeout(90000);
    let summe = 0, aufrufe = 0;
    async function hol(pfad, liste) {
      if (++aufrufe > 2500) nein(413, 'Zu viele Dateien für einen einzelnen Import.');
      const r = await fetch(quelle + '/api/gh/repos/lernhelfer/konto/contents/' + pfad.split('/').map(encodeURIComponent).join('/'),
        { headers: { ...s.headers, Accept: liste ? 'application/json' : 'application/vnd.github.raw+json' }, redirect: 'error', signal });
      if (r.status === 404 && !pfad) return [];
      if (!r.ok) nein(409, 'Die Daten haben sich geändert. Bitte neu anmelden.');
      if (liste) return r.json();
      const inhalt = Buffer.from(await r.arrayBuffer());
      summe += inhalt.length;
      if (summe > limit) nein(413, 'Zu viele Daten für den Beta-Speicher.');
      return inhalt;
    }
    async function lies(ord = '', tiefe = 0) {
      const liste = await hol(ord, true);
      if (!Array.isArray(liste)) nein(409, 'Der Ordner konnte nicht gelesen werden.');
      for (const { name, type, sha } of liste) {
        if (!name || name === '.' || name === '..' || /[\/\\\0]/.test(name)) continue;
        const pfad = ord ? ord + '/' + name : name;
        if (type === 'dir') {
          if (!tiefe ? ordner.test(name) : tiefe < 2 && ord === 'lernseiten') await lies(pfad, tiefe + 1);
        } else if (type === 'file' && (ord ? /\.(md|json|ics)$/i.test(name) : einzel.test(name))) {
          const inhalt = await hol(pfad, false);
          if (blobSha(inhalt) !== sha) nein(409, 'Eine Datei hat sich beim Kopieren geändert. Bitte erneut anmelden.');
          dateien.push({ pfad, inhalt, sha });
        }
      }
    }
    await lies();
    return dateien;
  }

  function uebernehmen(s, wahl, dateien) {
    return atomar(() => {
      let id = gefunden(s.id);
      if (id && wahl) nein(409, 'Die Beta wurde schon in einem anderen Tab eingerichtet. Bitte melde dich erneut an.');
      if (!id) {
        if (!wahl) nein(409, 'Bitte erneut anmelden.');
        if (db.prepare('select 1 from konten where email=?').get(s.email)) nein(409, 'Diese E-Mail gehört zu einem anderen Beta-Konto. Bitte kontaktiere den Support.');
        let neu; do neu = code(6); while (db.prepare('select 1 from konten where code=?').get(neu));
        id = db.prepare('insert into konten (email,pw,erstellt,bestaetigt,code) values (?,?,?,1,?)').run(s.email, 'extern', Date.now(), neu).lastInsertRowid;
        db.prepare('insert into beta_konto values (?,?,?,?)').run(s.id, id, wahl, dateien.length);
        const insert = db.prepare('insert into dateien (konto,pfad,inhalt,sha) values (?,?,?,?)');
        for (const d of dateien) insert.run(id, d.pfad, d.inhalt, d.sha);
      }
      if (kontoMit(id).gesperrt) nein(403, 'Dieses Beta-Konto ist gesperrt.');
      db.prepare('update konten set email=?,tarif=?,bis=?,beta=?,test_bis=?,englisch_bis=? where id=?')
        .run(s.email,s.test?null:s.tarif,s.test?0:s.bis,JSON.stringify(s.beta||[]),s.test?s.bis:0,s.englisch?s.bis:0,id);
      return id;
    });
  }

  // Ausschließlich freigegebene OLAT-Daten. Der Hauptseiten-Login endet sofort.
  db.exec(`create table if not exists beta_olat(konto integer primary key references konten(id) on delete cascade);
    create table if not exists beta_frei(konto integer primary key references beta_olat(konto) on delete cascade,
      token text not null, ab integer default 0, gesehen text default '{}', fehler text default '')`);
  const aktiv=id=>!!db.prepare('select 1 from beta_olat where konto=?').get(id);
  const grant=id=>db.prepare('select f.*, b.quelle as wer from beta_frei f join beta_konto b on b.konto=f.konto where f.konto=?').get(id);
  const stand=id=>{const f=grant(id);return {gespiegelt:aktiv(id),verbunden:!!f && f.fehler!=='widerrufen', abgleichFehler:f?.fehler||''};};
  const laufend=new Map();
  async function ruf(d) {
    const j=await lese(d).catch(()=>nein(503,'Der Abgleich ist vorübergehend nicht erreichbar.'));
    if(j.fehler) nein(j.fehler,'Die OLAT-Freigabe konnte nicht bestätigt werden.');
    return j;
  }
  async function freigeben(s) {
    return (await ruf({wer:s.id,cookie:s.headers.Cookie.slice(3)})).token;
  }
  function verbinden(id,token) {
    db.prepare('insert or ignore into beta_olat values (?)').run(id);
    db.prepare('insert or replace into beta_frei(konto,token) values(?,?)').run(id,token);
  }
  async function trennen(id) {
    const f=grant(id);
    db.prepare('delete from beta_olat where konto=?').run(id);
    if(f)await lese({wer:f.wer,schluessel:f.token,weg:true}).catch(()=>{});
  }
  async function spiegeln(req,k,b) {
    const id=k.id;
    if(b.an===false){await trennen(id);return stand(id);}
    if(b.an===true){
      if(ich(k).pc||ich(k).kopplung)nein(409,'Ein eigener Abgleich ist schon eingerichtet oder vorbereitet.');
      const s=await pruefen(req,{email:k.email,passwort:b.passwort});
      try{
        if(gefunden(s.id)!==id)nein(403,'Falsches Konto.');
        const token=await freigeben(s);
        if(gefunden(s.id)!==id || ich(k).pc||ich(k).kopplung)nein(409,'Bitte prüfe die Verbindung.');
        verbinden(id,token);
      }finally{await abmelden(s);}
    }
    const f=grant(id);
    if(!f || f.ab>Date.now() || f.fehler==='widerrufen')return stand(id);
    if(laufend.has(id))return laufend.get(id);
    const arbeit=(async()=>{
      try{
        const gesehen=JSON.parse(f.gesehen);
        const j=await ruf({wer:f.wer,schluessel:f.token,gesehen});
        if(grant(id)?.token!==f.token)return stand(id);
        const dateien=j.dateien.map(d=>({...d,inhalt:Buffer.from(d.text)}));
        const neu = atomar(() => {
          const lies = db.prepare('select sha,inhalt from dateien where konto=? and pfad=?');
          const put = db.prepare('insert into dateien (konto,pfad,inhalt,sha) values (?,?,?,?) on conflict(konto,pfad) do update set inhalt=excluded.inhalt,sha=excluded.sha');
          let anzahl = 0, gesamt = db.prepare('select coalesce(sum(length(inhalt)),0) n from dateien where konto=?').get(id).n;
          for (const d of dateien) {
            const alt = lies.get(id, d.pfad);
            let inhalt = d.inhalt;
            if (d.pfad.startsWith('faecher/')) {
              const fach = alt ? JSON.parse(Buffer.from(alt.inhalt)) : {};
              const teile = new Map((fach.dateien || []).map(x => [x.datei, x]));
              let anders = false;
              for (const x of JSON.parse(inhalt).dateien || []) {
                if (!x || typeof x.datei !== 'string' || x.datei.startsWith('Hochgeladen/')) continue;
                if (JSON.stringify(teile.get(x.datei)) === JSON.stringify(x)) continue;
                teile.set(x.datei, x);
                anzahl++;
                anders = true;
              }
              if (!anders) continue;
              inhalt = Buffer.from(JSON.stringify({ ...fach, dateien: [...teile.values()] }));
            }
            const sha = blobSha(inhalt);
            if (alt?.sha === sha) continue;
            gesamt += inhalt.length - (alt?.inhalt.length || 0);
            if (gesamt > limit) nein(413, 'Dein Speicher in der Beta ist voll.');
            put.run(id, d.pfad, inhalt, sha);
          }
          return anzahl;
        });
        for(const d of dateien)gesehen[d.pfad]=d.sha;
        db.prepare("update beta_frei set ab=?,gesehen=?,fehler='' where konto=?").run(Date.now()+600000,JSON.stringify(gesehen),id);
        return {...stand(id),neu};
      }catch(e){
        db.prepare('update beta_frei set ab=?,fehler=? where konto=? and token=?').run(Date.now()+600000,e.code===403?'widerrufen':e.code===413?'Speicher voll':'Verbindung unterbrochen',id,f.token);
        throw e;
      }finally{laufend.delete(id);}
    })();
    laufend.set(id,arbeit);
    return arbeit;
  }
  async function abgleichen(){
    for(const {konto} of db.prepare("select f.konto from beta_frei f join konten k on k.id=f.konto where k.gesperrt=0 and f.ab<=? and f.fehler!='widerrufen'").all(Date.now()))
      await spiegeln(null,{id:konto},{}).catch(()=>{});
  }
  const entnehmen = req => {
    const key = sha256(keks(req, 'lh_wahl') || ''), s = offen.get(key);
    if (s) { offen.delete(key); clearTimeout(s.timer); }
    return s;
  };
  async function login({ req, res, b }) {
    const alt = entnehmen(req);
    if (alt) await abmelden(alt);
    const s = await pruefen(req, b);
    if (gefunden(s.id)) {
      try { const id = uebernehmen(s); anmelden(res, id); return ich({ id }); }
      finally { await abmelden(s); }
    }
    // Nur ein zufälliger, einmal verwendbarer Verweis im Cookie. Keine Hauptsitzung im Frontend.
    const wert = zufall(), key = sha256(wert);
    s.timer = setTimeout(() => { offen.delete(key); abmelden(s); }, dauer).unref();
    offen.set(key, s);
    keksSetzen(res, 'lh_wahl', wert, dauer / 1000, 'Strict');
    return { wahl: true, email: s.email };
  }
  async function waehlen({ req, res, b }) {
    if (!['import', 'leer', 'abbrechen'].includes(b.wahl)) nein(400, 'Bitte wähle, wie du beginnen möchtest.');
    const s = entnehmen(req);
    keksSetzen(res, 'lh_wahl', '', 0, 'Strict');
    if (!s) nein(401, 'Die Auswahl ist abgelaufen. Melde dich bitte erneut an.');
    try {
      if (b.wahl === 'abbrechen') return { ok: true };
      if (s.bisWahl < Date.now() || b.email !== s.email) nein(409, 'Bitte melde dich für diese Auswahl erneut an.');
      const dateien = b.wahl === 'import' ? await kopie(s) : [];
      if(gefunden(s.id)) nein(409,'Bereits eingerichtet.');
      const token=b.wahl==='import'&&b.olat===true ? await freigeben(s) : null;
      const id = uebernehmen(s, b.wahl, dateien);
      anmelden(res, id);
      if (token) verbinden(id,token);
      return { ok: true, dateien: dateien.length };
    } finally { await abmelden(s); }
  }
  async function bestaetigen(req, k, b) {
    const s = await pruefen(req, { email: k.email, passwort: b.passwort });
    try { if (gefunden(s.id) !== k.id) nein(403, 'Das Konto stimmt nicht überein.'); }
    finally { await abmelden(s); }
  }
  // Der Admin-Zugang wird durch die Hauptanmeldung geprüft. Kein Admin-Passwort und keine Hauptsitzung im Beta-Speicher.
  async function adminPruefen(req,k,b){
    const s=await pruefen(req,{email:k.email,passwort:b.konto});
    try{
      if(!s.admin || gefunden(s.id)!==k.id)nein(403,'Admin-Konto nicht bestätigt.');
      const r=await fetch(quelle+'/api/ecke',{headers:s.headers,method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),body:JSON.stringify({passwort:String(b.passwort||'')})});
      if(r.status===429)nein(429,'Zu viele Versuche. Bitte später anmelden.');
      const token=r.headers.getSetCookie().map(x=>/^lhe=([\w-]+);/.exec(x)?.[1]).find(Boolean);
      if(token)s.headers.Cookie+='; lhe='+token;
      if(!r.ok||!token||!(await r.json()).ecke)nein(403,'Die Admin-Anmeldung ist fehlgeschlagen.');
    }finally{await abmelden(s)}
  }
  return { login, waehlen, bestaetigen, spiegeln, stand, trennen, abgleichen, adminPruefen };
}
