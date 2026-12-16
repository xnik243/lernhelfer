// Zwei eigenständige lokale Dienste und zwei leere temporäre Datenbanken, keine Live-Konten.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { setTimeout as warte } from 'node:timers/promises';

const temp = mkdtempSync(join(tmpdir(), 'lh-beta-')), dienste = [];
async function server(quelle = '') {
  const frei = createServer().listen(0, '127.0.0.1');
  await once(frei, 'listening');
  const port = frei.address().port, basis = 'http://127.0.0.1:' + port;
  frei.close(); await once(frei, 'close');
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('LH_')));
  const p = spawn(process.execPath, [join(import.meta.dirname, 'server.mjs')], {
    stdio: ['ignore', 'ignore', 'inherit'], env: { ...env, LH_PORT: port, LH_URL: basis, LH_DATEN: join(temp, String(port)),
      LH_ADMIN:'importtest@student.uibk.ac.at',LH_ECKE:quelle?'':'nur-ecke-test',LH_BETA_QUELLE: quelle, LH_BETA_TESTDB: quelle ? join(temp,new URL(quelle).port,'lernhelfer.db') : '', LH_OR_URL: 'http://127.0.0.1:9', LH_CAMPUS: 'http://127.0.0.1:9' } });
  dienste.push(p);
  for (let i=0;i<80;i++) {
    if (await fetch(basis + '/api/tarife').then(r => r.ok, () => false)) return basis;
    await warte(100);
  }
  throw new Error('Lokaler Dienst startet nicht.');
}
const person = basis => {
  const jar = new Map();
  return async (weg, b, status = 200, method = b ? 'POST' : 'GET') => {
    const cookie = [...jar.entries()].map(([k,v]) => k+'='+v).join('; ');
    const r = await fetch(basis + '/api/' + weg, { method, headers: { cookie, origin: basis }, body: b && JSON.stringify(b) });
    for (const c of r.headers.getSetCookie()) {
      const [k,v] = c.split(';')[0].split('=');
      jar.set(k,v);
    }
    const j = await r.json();
    assert.equal(r.status, status, weg + ' ' + r.status + ' ' + (j.error?.message || ''));
    return j;
  };
};
const gh = 'gh/repos/lernhelfer/konto/contents/';
const b64 = s => Buffer.from(s).toString('base64');
try {
  const alt = await server(), neu = await server(alt);
  for (const wahl of ['import','leer']) {
    const a = person(alt), b = person(neu), c = person(neu);
    const email = wahl + 'test@student.uibk.ac.at', login = { email, passwort: 'nur-im-pruefstand', agb: true };
    await a('registrieren',login);
    for (const pfad of ['lernstand.json','faecher/Fach 1.json','lernseiten/Fach 1/2026-12-01.md','olat.json','abgleich.json','privat.json'])
      await a(gh + pfad, { content: b64('{}') }, 201, 'PUT');
    await b('registrieren',login,403);
    await b('anmelden',{ ...login, passwort: 'falsch' },401);
    assert.ok((await b('anmelden',login)).wahl);
    await b('ich',null,401);
    await b('beta-start',{ wahl: 'falsch' },400);
    await c('beta-start',{wahl,email},401);
    assert.ok((await c('anmelden',login)).wahl);
    const n = await b('beta-start',{wahl,email});
    assert.equal(n.dateien,wahl === 'import' ? 3 : 0);
    await b('beta-start',{wahl,email},401);
    await c('beta-start',{wahl,email},409);
    for (const p of ['abgleich.json','olat.json','privat.json']) await b(gh+p,null,404);
    const kopie = await b(gh+'lernstand.json',null,wahl === 'import' ? 200 : 404);
    await b(gh+'lernstand.json',{sha:kopie.sha,content:b64('{"neu":true}')},wahl === 'import' ? 200 : 201,'PUT');
    assert.equal((await a(gh+'lernstand.json')).content,b64('{}'));
    assert.equal((await b('ich')).gespiegelt, false);
    if(wahl==='leer')await b('ecke',{konto:login.passwort,passwort:'nur-ecke-test'},404);
    if (wahl === 'import') {
      assert.equal((await b('ich')).admin,true);
      await b('admin',null,403);
      await b('ecke',{konto:login.passwort,passwort:'falsch'},403);
      assert.ok((await b('ecke',{konto:login.passwort,passwort:'nur-ecke-test'})).ecke);
      assert.equal((await b('admin')).kennzahlen.lerntage7,0);
      assert.equal((await a('ich')).ecke,false);
      await b('ecke-zu',{});
      const fach = gh + 'faecher/Fach 1.json';
      const lokal = { datei:'Hochgeladen/eigen.pdf', text:'bleibt' }, olat = { datei:'VO/1.pdf', text:'OLAT' };
      const aendern = async (wer, dateien) => wer(fach,{sha:(await wer(fach)).sha,content:b64(JSON.stringify({ dateien }))},200,'PUT');
      await aendern(b,[lokal]);
      await aendern(a,[olat,{ datei:'Hochgeladen/nur-alt.pdf', text:'privat' }]);
      for(const path of ['kalender/OLAT.ics','onlinetests.json'])await a(gh+path,{content:b64(path)},201,'PUT');
      const r = await b('beta-olat',{ an:true, passwort:login.passwort });
      for(const path of ['kalender/OLAT.ics','onlinetests.json'])assert.equal((await b(gh+path)).content,b64(path));
      assert.equal(r.neu,1);
      assert.equal(r.verbunden,true);
      assert.deepEqual(JSON.parse(Buffer.from((await b(fach)).content,'base64')).dateien,[lokal,olat]);
      await b('pc',{},409);
      assert.equal((await b('beta-olat',{an:false})).verbunden,false);
    }
    await b('abmelden',{});
    assert.equal((await b('anmelden',login)).email,email);
    assert.equal((await b(gh+'lernstand.json')).content,b64('{"neu":true}'));
    await b('konto-loeschen',login);
    await b('ich',null,401);
    assert.equal((await a('ich')).email,email);
    assert.equal((await a(gh+'lernstand.json')).content,b64('{}'));
    console.log(wahl, 'OK');
  }
} finally {
  for (const p of dienste) if (p.exitCode === null) { const ende=once(p,'exit'); p.kill(); await ende; }
  rmSync(temp,{recursive:true,force:true});
}
