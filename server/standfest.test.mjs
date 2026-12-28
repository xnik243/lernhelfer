// Standfestigkeit: Ein einzelnes Konto oder ein Gerät ohne Konto darf den Server nicht beenden, blockieren, den Speicher oder die Platte füllen oder KI am Kontingent vorbei nutzen.
//   node server/standfest.test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createServer, request } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const schlaf = ms => new Promise(ok => setTimeout(ok, ms)), ordner = mkdtempSync(join(tmpdir(), 'lernhelfer-standfest-')), PORT = 17000 + Math.floor(Math.random() * 900), BASIS = `http://127.0.0.1:${PORT}`;
const or = { batches: 0, nachgefragt: 0 };
const ki = createServer((req, res) => { let t = ''; req.on('data', x => t += x).on('end', async () => {
  const js = (s, o) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (req.url === '/batches') { or.batches++; return js(500, {}); }
  if (req.url.startsWith('/generation')) { or.nachgefragt++; return js(200, { data: { total_cost: 0.2 } }); }
  if (req.url !== '/chat/completions') return js(404, {});
  if (JSON.parse(t).stream) { res.writeHead(200, { 'Content-Type': 'text/event-stream' }); res.write('data: {"id":"gen-x1","choices":[{"delta":{"content":"Hal"}}]}\n\n'); await schlaf(3000); return res.end(); }
  await schlaf(400); js(200, { id: 'x', choices: [{ message: { content: 'Hallo' }, finish_reason: 'stop' }], usage: { cost: 0.3 } });
}); }).listen(0, '127.0.0.1');
await new Promise(ok => ki.on('listening', ok));
let log = '', aus = null;
const server = spawn(process.execPath, ['--no-warnings', join(import.meta.dirname, 'server.mjs')], { env: { ...process.env, LH_DATEN: ordner, LH_PORT: String(PORT), LH_URL: BASIS, LH_ADMIN: 'chef@example.com', LH_BREVO: '', LH_OR_KEY: 'x', LH_OR_URL: `http://127.0.0.1:${ki.address().port}`,
  LH_LFU_URL: `http://127.0.0.1:${ki.address().port}/lfu/`, LH_MODELL_GRATIS: '', LH_AZ_KEY: '', LH_AZ_URL: '', LH_GEHEIM: 'x'.repeat(40), LH_NACHBUCHEN_MS: '300' } });
server.stdout.on('data', t => log += t); server.stderr.on('data', t => log += t); server.on('exit', c => { aus = c ?? 'Signal'; });
const datenbank = f => { const d = new DatabaseSync(join(ordner, 'lernhelfer.db')); try { return f(d); } finally { d.close(); } };
let netz = 0;
async function person(bestaetigt = 1) {
  const ip = `10.0.0.${++netz}`, email = `p${netz}@example.com`; let keks = '';
  const f = async (method, pfad, body, mehr = {}) => {
    const r = await fetch(BASIS + pfad, { method, signal: mehr.signal, body: body && (Buffer.isBuffer(body) ? body : JSON.stringify(body)), headers: { 'Content-Type': 'application/json', Origin: BASIS, 'X-Forwarded-For': ip, Cookie: keks } });
    for (const sc of r.headers.getSetCookie()) keks = sc.split(';')[0];
    const text = await r.text(); return { status: r.status, j: JSON.parse(text || 'null') };
  };
  assert.equal((await f('POST', '/api/registrieren', { email, passwort: 'langes-passwort', agb: true })).status, 200);
  f.id = datenbank(d => { d.prepare("update konten set bestaetigt = ?, tarif = 'ultra', bis = ? where email = ?").run(bestaetigt, Date.now() + 864e5, email); return d.prepare('select id from konten where email = ?').get(email).id; });
  f.keks = () => keks; f.usd = () => datenbank(d => d.prepare('select coalesce(sum(usd), 0) n from verbrauch where konto = ?').get(f.id).n);
  f.datei = (pfad, inhalt) => f('PUT', '/api/gh/repos/lernhelfer/konto/contents/' + pfad, { message: 'x', content: Buffer.from(inhalt).toString('base64') });
  return f;
}
const chat = mehr => ({ feature: 'chat', model: 'openai/gpt-6-luna', messages: [{ role: 'user', content: 'Hallo' }], ...mehr });
const warte = async (bis, was) => { for (let i = 0; i < 100; i++) { if (await bis()) return; await schlaf(50); } throw new Error('Zeit um: ' + was + '\n' + log); };

try {
  await warte(() => fetch(BASIS + '/api/tarife').then(r => r.ok, () => false), 'Start');
  const a = await person(), b = await person(), neu = await person(0);

  // Dateien, die das Gerät schreibt, sind nur Daten
  assert.ok((await a.datei('kurse.json', JSON.stringify({ kurse: [{ fach: 'X', lv: '2026W432002', titel: { toString: 1, valueOf: 1 } }] }))).status < 300);
  assert.equal((await a('GET', '/api/stundenplan')).status, 200);
  assert.ok((await a.datei('kalender/viel.ics', 'BEGIN:VCALENDAR\n' + 'BEGIN:VEVENT\nDTSTART:20261001\nSUMMARY:VO X\nRRULE:FREQ=DAILY\nEND:VEVENT\n'.repeat(20000) + 'END:VCALENDAR')).status < 300);
  await a.datei('faecher/X.json', JSON.stringify({ dateien: [] }));
  let t = performance.now(); assert.equal((await a('GET', '/api/mein-tag')).status, 200); assert.ok(performance.now() - t < 3000, `Kalender: ${performance.now() - t} ms`);

  // KI: kein Batch von außen, ohne Strom wird auch nach dem Auflegen gebucht
  await a('POST', '/api/ki', chat({ batch: true, model: 'deepseek/deepseek-v4.1-flash-1214' })).catch(() => {}); assert.equal(or.batches, 0);
  let vorher = a.usd(); await a('POST', '/api/ki', chat({ stream: false }), { signal: AbortSignal.timeout(150) }).catch(() => {});
  await warte(() => a.usd() > vorher, 'gebucht, obwohl das Gerät auflegte');
  // Abgebrochen und gleich danach das Konto gelöscht: Das Nachbuchen findet niemanden mehr
  const weg = await person(); await weg('POST', '/api/ki', chat({ stream: true }), { signal: AbortSignal.timeout(300) }).catch(() => {});
  assert.equal((await weg('POST', '/api/konto-loeschen', { passwort: 'langes-passwort' })).status, 200);
  or.nachgefragt = 0; await warte(() => or.nachgefragt, 'nachgefragt'); await schlaf(200); assert.equal(aus, null, log);

  // Prüfungsstoff: Texte bleiben nur, solange gelesen wird, und nur in Grenzen
  assert.equal((await b('POST', '/api/stoff', { fach: '__proto__', dateien: [{ datei: 'a.pdf', text: 'x' }] })).status, 400);
  const gross = fach => b('POST', '/api/stoff', { fach, dateien: [{ datei: 'a.pdf', text: 'x'.repeat(35e6) }] });
  assert.equal((await gross('Eins')).status, 202); assert.equal((await gross('Zwei')).status, 429); await b('POST', '/api/stoff/abbrechen', { fach: 'Eins' });
  await warte(async () => (await b('GET', '/api/stoff')).j.auftraege.every(x => x.ende), 'abgebrochen'); assert.equal((await gross('Zwei')).status, 202); await b('POST', '/api/stoff/abbrechen', { fach: 'Zwei' });

  // Folien im Original: unbestätigt nur wenig
  const pdf = Buffer.concat([Buffer.from('%PDF-1.6'), Buffer.alloc(7e6)]), h = createHash('sha256').update(pdf).digest('hex');
  const hoch = async p => { let r; for (const n of [0, 1]) if ((r = await p('PUT', `/api/original?hash=${h}&fach=X&datei=Hochgeladen%2FA.pdf&n=${n}&teile=2`, pdf.subarray(n * 4e6, (n + 1) * 4e6))).status !== 200) break; return r.status; };
  assert.equal(await hoch(neu), 413); assert.equal(await hoch(a), 200);

  // Angekündigte große Anfragen, die nie kommen, halten andere nicht auf
  const stumm = Array.from({ length: 12 }, () => { const r = request(BASIS + '/api/gh/repos/lernhelfer/konto/contents/x', { method: 'PUT', headers: { Origin: BASIS, Cookie: b.keks(), 'Content-Length': 39.9e6 } }); r.on('error', () => {}); r.write('{'); return r; });
  await schlaf(300); t = performance.now(); assert.ok((await a.datei('gross.bin', 'x'.repeat(7e6))).status < 300); assert.ok(performance.now() - t < 2500, 'andere warten nicht'); for (const r of stumm) r.destroy();

  // Fernbedienung: Wer nicht mitliest, wird getrennt
  const kanal = '/api/fern/' + 'a'.repeat(64), taub = Array.from({ length: 8 }, () => { const r = request(BASIS + kanal); r.on('response', x => { x.pause(); x.on('error', () => {}); }).on('error', () => {}); r.end(); return r; }); await schlaf(300);
  const platz = async () => { const halt = new AbortController(), r = await fetch(BASIS + kanal, { signal: halt.signal }); halt.abort(); return r.status === 200; };
  assert.equal(await platz(), false, 'acht hören zu, mehr geht nicht'); let frei = false;
  for (let i = 0; i < 300 && !frei; i++) { await Promise.all(Array.from({ length: 50 }, () => fetch(BASIS + kanal, { method: 'POST', headers: { Origin: BASIS }, body: JSON.stringify({ x: 'y'.repeat(1900) }) }).then(r => r.arrayBuffer(), () => {}))); if (i % 10 === 9) frei = await platz(); }
  assert.ok(frei, 'getrennt'); for (const r of taub) r.destroy();

  // Ein Bild im Forum, dessen Achse im Browser aller Lesenden nie fertig würde
  assert.equal((await a('POST', '/api/forum/name', { name: 'Testperson' })).status, 200);
  const thema = (von, bis) => a('POST', '/api/forum/thema', { bereich: 'offtopic', praefix: 'diskussion', titel: 'Bild im Forum', text: 'Schau dir das an:\n```bild\n{"von":' + von + ',"bis":' + bis + '}\n```' });
  const r = await thema('1e16', '10000000000000002'); assert.equal(r.status, 400); assert.match(r.j.error.message, /Zahlen/); assert.equal((await thema('-2.5', '1000000')).status, 200);
  assert.equal((await a('POST', '/api/forum/thema', { bereich: 'offtopic', praefix: 'diskussion', titel: 'Leerzeichen davor', text: '``` bild\n{"von":1e99}\n```' })).status, 400);
  const danach = await b('POST', '/api/forum/name', { name: 'Zweite Person' }).then(() => b('POST', '/api/forum/thema', { bereich: 'offtopic', praefix: 'diskussion', titel: 'Bild und Nummer', text: '```bild\n{"von":1}\n```\nRuf an: 00436641234567' }));
  assert.equal(danach.status, 200, 'eine lange Nummer nach dem Bild stört nicht');
  // Ohne Konto: Die Prüfung des Bildes darf bei keinem Text lange rechnen
  t = performance.now(); await fetch(BASIS + '/api/anon-forum/antwort', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: BASIS }, body: JSON.stringify({ marke: 'x', thema: danach.j.id || 1, text: '```bild'.repeat(2100) + '1234567890123 '.repeat(1090) }) });
  assert.ok(performance.now() - t < 400, `Forum: ${performance.now() - t} ms`);

  // Datenbank gesperrt (Sicherung, volle Platte): „Passwort vergessen“ antwortet, der Server bleibt
  const sperre = new DatabaseSync(join(ordner, 'lernhelfer.db')); sperre.exec('begin immediate');
  await a('POST', '/api/passwort-vergessen', { email: `p${netz - 1}@example.com` }); await schlaf(1500); sperre.exec('rollback'); sperre.close();
  await warte(() => fetch(BASIS + '/api/tarife').then(r => r.ok, () => aus !== null), 'nach der Sperre');
  assert.equal(aus, null, 'der Server lebt'); assert.ok(!/Nicht gefangen/.test(log), log);
  console.log('Standfest: ok');
} finally { server.kill('SIGKILL'); ki.closeAllConnections(); ki.close(); await schlaf(300); try { rmSync(ordner, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) { console.error('Prüfordner bleibt liegen:', e.message); } }
