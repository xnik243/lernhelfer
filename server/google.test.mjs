// „Mit Google anmelden“: neues Konto, wiederkommen, mit einem vorhandenen verbinden, löschen ohne Passwort, und was dabei nie gehen darf.
// Google ist hier eine Attrappe: Sie stellt zu jedem Code das Token aus, das in WER steht.
//   node server/google.test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const schlaf = ms => new Promise(ok => setTimeout(ok, ms)), ordner = mkdtempSync(join(tmpdir(), 'lernhelfer-google-')), PORT = 19000 + Math.floor(Math.random() * 900), BASIS = `http://127.0.0.1:${PORT}`;
const WER = {}, ANFRAGEN = [];
const google = createServer((req, res) => { let body = ''; req.on('data', x => body += x).on('end', () => {
  const f = Object.fromEntries(new URLSearchParams(body)), c = WER[f.code]; ANFRAGEN.push(f);
  res.writeHead(c ? 200 : 400, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(c ? { id_token: `x.${Buffer.from(JSON.stringify(c)).toString('base64url')}.x` } : { error: 'invalid_grant' }));
}); }).listen(0, '127.0.0.1');
await new Promise(ok => google.on('listening', ok));
let log = '';
const server = spawn(process.execPath, ['--no-warnings', join(import.meta.dirname, 'server.mjs')], { env: { ...process.env, LH_DATEN: ordner, LH_PORT: String(PORT), LH_URL: BASIS, LH_ADMIN: 'chef@example.com', LH_BREVO: '', LH_OR_KEY: '',
  LH_GOOGLE_ID: 'unsere-id', LH_GOOGLE_GEHEIM: 'unser-geheimnis', LH_GOOGLE_TOKEN: `http://127.0.0.1:${google.address().port}/token`, LH_GEHEIM: 'x'.repeat(40) } });
server.stdout.on('data', t => log += t); server.stderr.on('data', t => log += t);
const datenbank = f => { const d = new DatabaseSync(join(ordner, 'lernhelfer.db')); try { return f(d); } finally { d.close(); } };
let netz = 0;
function browser() {
  const ip = `10.2.0.${++netz}`, kekse = new Map();
  const f = async (method, pfad, body) => {
    const r = await fetch(BASIS + pfad, { method, redirect: 'manual', body: body && JSON.stringify(body), headers: { 'Content-Type': 'application/json', Origin: BASIS, 'X-Forwarded-For': ip, Cookie: [...kekse].map(x => x.join('=')).join('; ') } });
    for (const sc of r.headers.getSetCookie()) { const [, n, w] = /^(\w+)=([^;]*)/.exec(sc); if (w) kekse.set(n, w); else kekse.delete(n); }
    const hin = r.headers.get('location');
    return { status: r.status, hin: hin?.replace(BASIS, ''), j: hin ? null : JSON.parse(await r.text() || 'null') };
  };
  f.kekse = kekse;
  // Einmal zu Google und zurück; anders: was am Token nicht stimmt
  f.google = async (sub, email, { ziel = '#/', anders = {}, state } = {}) => {
    const a = await f('GET', '/api/google?ziel=' + encodeURIComponent(ziel)), q = new URL(a.hin).searchParams, code = 'code-' + Math.random();
    WER[code] = { iss: 'https://accounts.google.com', aud: 'unsere-id', exp: Date.now() / 1000 + 3600, nonce: q.get('nonce'), sub, email, email_verified: true, ...anders };
    return (await f('GET', `/api/google/zurueck?state=${state ?? q.get('state')}&code=${encodeURIComponent(code)}`)).hin;
  };
  return f;
}
const konten = () => datenbank(d => d.prepare('select id, email, google, bestaetigt from konten order by id').all().map(x => ({ ...x })));
try {
  for (let i = 0; !log.includes('läuft auf'); i++) { assert.ok(i < 200, log); await schlaf(50); }
  const a = browser();

  // Hin: richtige Adresse, nur die E-Mail, das Geheimnis bleibt am Server
  assert.equal((await a('GET', '/api/tarife')).j.google, true);
  const hin = new URL((await a('GET', '/api/google')).hin);
  assert.equal(hin.origin + hin.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
  assert.deepEqual([hin.searchParams.get('client_id'), hin.searchParams.get('scope'), hin.searchParams.get('redirect_uri'), hin.searchParams.get('response_type')], ['unsere-id', 'openid email', BASIS + '/api/google/zurueck', 'code']);
  assert.ok(!hin.href.includes('geheimnis'));

  // Neu: Ohne Zustimmung entsteht nichts, danach ein bestätigtes Konto, und beim nächsten Mal geht es direkt hinein
  assert.equal(await a.google('1', 'Anna@gmail.com', { ziel: '#/suche' }), '/app#/google');
  assert.deepEqual((await a('GET', '/api/google-wer')).j, { email: 'anna@gmail.com', ziel: '#/suche' });
  assert.equal((await a('POST', '/api/google-neu', {})).status, 400, 'ohne AGB');
  assert.equal(konten().length, 0);
  const neu = await a('POST', '/api/google-neu', { agb: true });
  assert.deepEqual([neu.status, neu.j.email, neu.j.bestaetigt, neu.j.google], [200, 'anna@gmail.com', true, true]);
  assert.equal((await a('GET', '/api/ich')).j.email, 'anna@gmail.com');
  assert.equal((await a('GET', '/api/google-wer')).status, 400, 'einmal gebraucht, dann weg');
  const a2 = browser();
  assert.equal(await a2.google('1', 'anna@gmail.com', { ziel: '#/kurse' }), '/app#google=ok#/kurse');
  assert.equal((await a2('GET', '/api/ich')).j.email, 'anna@gmail.com');
  assert.equal(ANFRAGEN.at(-1).client_secret, 'unser-geheimnis');

  // Das Passwort dahinter kennt niemand
  for (const passwort of ['', 'null', 'undefined']) assert.equal((await browser()('POST', '/api/anmelden', { email: 'anna@gmail.com', passwort })).status, 401);

  // Schon ein Konto mit dieser Adresse: nie ohne Passwort hinein, auch nicht mit einer anderen Schreibweise desselben Postfachs
  const b = browser();
  assert.equal((await b('POST', '/api/registrieren', { email: 'berta@student.uibk.ac.at', passwort: 'bertas-passwort', agb: true })).status, 200);
  const dieb = browser();
  assert.equal(await dieb.google('2', 'berta@student.uibk.ac.at'), '/app#/google');
  assert.equal((await dieb('GET', '/api/google-wer')).j.konto, 'berta@student.uibk.ac.at');
  assert.equal((await dieb('GET', '/api/ich')).status, 401);
  assert.equal((await dieb('POST', '/api/google-neu', { agb: true })).status, 409);
  assert.equal((await dieb('POST', '/api/google-verbinden', { email: 'berta@student.uibk.ac.at', passwort: 'falsch-falsch' })).status, 401);
  await dieb.google('3', 'a.n.n.a+x@googlemail.com');
  assert.equal((await dieb('GET', '/api/google-wer')).j.konto, 'anna@gmail.com', 'dasselbe Postfach, mit der Schreibweise, die zum Anmelden gilt');

  // Verbinden mit Passwort, auch bei einer anderen Adresse; danach reicht Google
  const b2 = browser();
  await b2.google('4', 'berta.privat@gmail.com');
  assert.equal((await b2('POST', '/api/google-verbinden', { email: 'berta@student.uibk.ac.at', passwort: 'bertas-passwort' })).status, 200);
  assert.equal(await browser().google('4', 'berta.privat@gmail.com'), '/app#google=ok#/');
  const b3 = browser();
  await b3.google('5', 'dritte@gmail.com');
  assert.equal((await b3('POST', '/api/google-verbinden', { email: 'berta@student.uibk.ac.at', passwort: 'bertas-passwort' })).status, 409, 'schon mit einem anderen verbunden');
  // Neues Passwort: Ein angehängtes Google-Konto kommt nicht mehr hinein
  assert.equal((await b('POST', '/api/passwort-aendern', { alt: 'bertas-passwort', passwort: 'bertas-neues-pw' })).status, 200);
  assert.equal(await browser().google('4', 'berta.privat@gmail.com'), '/app#/google');

  // Eine unbestätigte Adresse gilt danach als bestätigt, aber nur, wenn es dieselbe ist
  const c = browser();
  await c('POST', '/api/registrieren', { email: 'carl@example.com', passwort: 'carls-passwort', agb: true });
  datenbank(d => d.prepare("insert into konten (email, pw, erstellt, code) select 'dora@example.com', pw, 1, 'DORA22' from konten where email = 'carl@example.com' union all select 'e.va@gmail.com', pw, 1, 'EVAA22' from konten where email = 'carl@example.com'").run());
  const c2 = browser();
  await c2.google('6', 'carl@example.com');
  assert.equal((await c2('POST', '/api/google-verbinden', { email: 'carl@example.com', passwort: 'carls-passwort' })).j.bestaetigt, true);
  const e2 = browser();
  await e2.google('66', 'eva@googlemail.com');
  assert.equal((await e2('POST', '/api/google-verbinden', { email: 'e.va@gmail.com', passwort: 'carls-passwort' })).j.bestaetigt, true, 'dasselbe Postfach, anders geschrieben');
  const d2 = browser();
  await d2.google('7', 'fremd@example.com');
  assert.equal((await d2('POST', '/api/google-verbinden', { email: 'dora@example.com', passwort: 'carls-passwort' })).j.bestaetigt, false);

  // Untergeschobene oder falsche Antworten melden niemanden an
  const vorher = konten().length;
  for (const [was, anders, state] of [['fremder state', {}, 'x'], ['leerer state', {}, ''], ['für eine andere App', { aud: 'andere' }], ['nicht von Google', { iss: 'https://boese.example' }], ['abgelaufen', { exp: 1 }], ['fremde nonce', { nonce: 'x' }], ['ohne Nummer', { sub: '' }]]) {
    const x = browser();
    assert.equal(await x.google('1', 'anna@gmail.com', { anders, state }), '/app#google=fehler#/', was);
    assert.equal((await x('GET', '/api/ich')).status, 401, was);
  }
  assert.equal((await browser()('GET', '/api/google/zurueck?state=&code=x')).hin, '/app#google=fehler#/', 'ohne Cookie');
  assert.equal(await browser().google('8', 'neu@example.com', { anders: { email_verified: false } }), '/app#google=unbestaetigt#/');
  const nein = browser(), st = new URL((await nein('GET', '/api/google')).hin).searchParams.get('state');
  assert.equal((await nein('GET', `/api/google/zurueck?state=${st}&error=access_denied`)).hin, '/app#google=abgebrochen#/');
  const kaputt = browser(); await kaputt('GET', '/api/google'); kaputt.kekse.set('lh_go', 'abc');
  assert.equal((await kaputt('GET', '/api/google-wer')).status, 400);
  assert.equal(konten().length, vorher);

  // Das Ziel bleibt auf unserer Seite
  for (const ziel of ['https://boese.example', '//boese.example', '#/a b', '#/\r\nX: y']) assert.equal(await browser().google('1', 'anna@gmail.com', { ziel }), '/app#google=ok#/', ziel);

  // Zwei Anläufe zugleich: Der erste scheitert, der zweite gilt weiter
  const zwei = browser(), erst = new URL((await zwei('GET', '/api/google')).hin).searchParams.get('state'), dann = new URL((await zwei('GET', '/api/google')).hin).searchParams.get('state');
  WER.zwei = { iss: 'https://accounts.google.com', aud: 'unsere-id', exp: Date.now() / 1000 + 3600, nonce: dann, sub: '1', email: 'anna@gmail.com', email_verified: true };
  assert.equal((await zwei('GET', `/api/google/zurueck?state=${erst}&code=zwei`)).hin, '/app#google=fehler#/');
  assert.equal((await zwei('GET', `/api/google/zurueck?state=${dann}&code=zwei`)).hin, '/app#google=ok#/');

  // In einem anderen Tab hat sich inzwischen jemand angemeldet: weder neu anlegen noch verbinden
  const tab = browser();
  await tab.google('9', 'tab@example.com');
  await tab('POST', '/api/anmelden', { email: 'dora@example.com', passwort: 'carls-passwort' });
  assert.equal((await tab('POST', '/api/google-neu', { agb: true })).status, 409);
  assert.equal((await tab('POST', '/api/google-verbinden', { email: 'carl@example.com', passwort: 'carls-passwort' })).status, 409);
  assert.equal((await tab('GET', '/api/ich')).j.email, 'dora@example.com');

  // Angemeldet: nie still zu einem anderen Konto; gesperrt bleibt gesperrt; aus der Windows-App ohne Umweg über Google
  assert.equal(await a.google('6', 'carl@example.com'), '/app#google=anderes#/');
  assert.equal((await a('GET', '/api/ich')).j.email, 'anna@gmail.com');
  assert.equal((await a('GET', '/api/google?ziel=' + encodeURIComponent('#/in-app'))).hin, '/app#/in-app');
  datenbank(d => d.prepare("update konten set gesperrt = 1 where email = 'carl@example.com'").run());
  assert.equal(await browser().google('6', 'carl@example.com'), '/app#google=gesperrt#/');

  // Löschen: ohne Passwort nur frisch von Google, und nur das eigene
  assert.equal((await a('POST', '/api/konto-loeschen', { passwort: '' })).status, 403);
  a.kekse.set('lh_go', d2.kekse.get('lh_go') || 'x');
  assert.equal((await a('POST', '/api/konto-loeschen', {})).status, 403);
  assert.equal(await a.google('1', 'anna@gmail.com', { ziel: '#/einstellungen' }), '/app#google=ok#/einstellungen');
  assert.equal((await a('GET', '/api/ich')).j.frisch, true);
  const fremd = a.kekse.get('lh_go'); b.kekse.set('lh_go', fremd);
  assert.equal((await b('POST', '/api/konto-loeschen', {})).status, 403, 'mit dem Nachweis eines anderen');
  assert.equal((await a('POST', '/api/konto-loeschen', {})).status, 200);
  assert.ok(!konten().some(x => x.email === 'anna@gmail.com'));
  console.log('Mit Google anmelden: ok');
} catch (e) { console.error(log); throw e; } finally {
  server.kill(); google.close(); google.closeAllConnections(); await schlaf(300); rmSync(ordner, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
