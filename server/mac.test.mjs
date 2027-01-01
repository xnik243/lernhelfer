// mac.sh gegen ein nachgestelltes macOS: Apples Programme und curl sind kleine Skripte, die nur aufschreiben, womit sie gerufen wurden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const quelle = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'mac.sh'), 'utf8');
const bash = [process.env.ProgramFiles && join(process.env.ProgramFiles, 'Git/bin/bash.exe'), '/bin/bash'].find(p => p && existsSync(p));
const PROGRAMM = '#!/bin/bash\necho "Programm $*" >> "$LOG"\n[ "$1" = weg ] && exit "${WEG:-0}"\nexit 0\n';
const summe = createHash('sha256').update(PROGRAMM).digest('hex');

function mac(lage = {}) {
  const wurzel = mkdtempSync(join(tmpdir(), 'mac-sh-')), bin = join(wurzel, 'bin'), haus = join(wurzel, 'haus'), log = join(wurzel, 'log').replaceAll('\\', '/');
  for (const d of [bin, haus]) mkdirSync(d);
  const stub = (name, text) => { writeFileSync(join(bin, name), `#!/bin/bash\n${text}\n`); chmodSync(join(bin, name), 0o755); };
  stub('uname', 'echo "${SYSTEM:-Darwin}"');
  stub('id', 'echo "${WER:-501}"');
  stub('sw_vers', 'echo "${MACOS:-26.7.3}"');
  stub('sysctl', 'echo "${ARM-1}"');
  stub('df', 'printf "Filesystem 1024-blocks Used Available Capacity Mounted\\n/dev/disk 1 1 ${KB:-90000000} 1%% /\\n"');
  stub('launchctl', 'echo "launchctl $*" >> "$LOG"');
  stub('security', 'echo "security $*" >> "$LOG"; exit "${BUND:-44}"');
  stub('shasum', 'sha256sum');
  writeFileSync(join(wurzel, 'gz'), gzipSync(lage.inhalt ?? PROGRAMM));
  stub('curl', `
ziel=; letztes=
while [ $# -gt 0 ]; do case "$1" in -o) ziel="$2"; shift;; -d) echo "gesendet $2" >> "$LOG"; shift;; esac; letztes="$1"; shift; done
echo "curl $letztes" >> "$LOG"
case "$letztes" in */api/mac-schritt) printf "\${STATUS:-200}";; *) [ -n "$ABBRUCH" ] && { head -c 40 "${wurzel.replaceAll('\\', '/')}/gz" > "$ziel"; exit 18; }; cp "${wurzel.replaceAll('\\', '/')}/gz" "$ziel";; esac`);
  const skript = quelle.replace(/^fassung='.*'/m, "fassung='1.2.3'").replace(/summe_arm64='.*'/, `summe_arm64='${lage.summe ?? summe}'`).replace(/summe_x64='.*'/, `summe_x64='${summe}'`);
  const ordner = join(haus, 'Library/Application Support/Lernfaul');
  return {
    haus, ordner,
    los(args, umgebung = {}, text = skript) {
      writeFileSync(log, '');
      const pfad = bin.replaceAll('\\', '/').replace(/^([A-Z]):/i, (_, l) => '/' + l.toLowerCase());  // Git Bash stellt seine eigenen Programme voran, darum erst im Skript
      const r = spawnSync(bash, ['-s', '--', ...args], { input: `PATH="${pfad}:$PATH"\n${text}`, encoding: 'utf8', env: { ...process.env, ...umgebung, LOG: log, HOME: haus.replaceAll('\\', '/') } });
      return { ende: r.status, text: r.stdout + r.stderr, aus: r.stdout, log: readFileSync(log, 'utf8').trim().split('\n').filter(Boolean) };
    },
    da: () => existsSync(ordner) ? readdirSync(ordner) : [],
    weg: () => rmSync(wurzel, { recursive: true, force: true }),
  };
}
const mit = (lage, tun) => { const m = mac(lage); try { tun(m); } finally { m.weg(); } };

test('lädt, prüft und startet das Programm mit dem Code', () => mit({}, m => {
  let r = m.los(['k7m2p-x9qrt']);
  assert.equal(r.ende, 0, r.text);
  assert.deepEqual(r.log, ['gesendet {"code":"k7m2p-x9qrt","schritt":1,"mac":"26.7.3-arm64"}', 'curl https://lernfaul.com/api/mac-schritt',
    'curl https://github.com/xnik243/lernhelfer/releases/download/mac-1.2.3/Lernfaul-arm64.gz',
    'gesendet {"code":"k7m2p-x9qrt","schritt":2,"mac":"26.7.3-arm64"}', 'curl https://lernfaul.com/api/mac-schritt', 'Programm einrichten k7m2p-x9qrt']);
  assert.match(r.text, /^\nLernfaul für den Mac, Fassung 1\.2\.3\n  M1 .*\n(?:.*\n)*?  M2 /);
  assert.deepEqual(m.da(), ['Lernfaul']);
  r = m.los(['k7m2p-x9qrt'], { ARM: '' });  // derselbe noch einmal: Geladen ist schon alles
  assert.ok(!r.log.some(z => z.includes('github')), 'lädt nicht noch einmal');
  assert.ok(r.log[0].includes('-x64"'), 'der Chip entscheidet');
}));

test('Wer nicht kann oder darf, bekommt einen Satz, und installiert wird nichts', () => mit({}, m => {
  for (const [args, umgebung, satz] of [[['abc'], { SYSTEM: 'Linux' }, /für den Mac/], [['abc'], { WER: '0' }, /ohne „sudo“/], [[], {}, /fehlt dein Code/], [['a"b'], {}, /fehlt dein Code/], [['$(id)'], {}, /fehlt dein Code/],
    [['abc'], { MACOS: '14.8' }, /macOS 15 oder neuer, hier läuft 14\.8/], [['abc'], { STATUS: '400' }, /gilt nicht mehr/], [['abc'], { KB: '512000' }, /frei sind 500 MB/]]) {
    const r = m.los(args, umgebung);
    assert.equal(r.ende, 1);
    assert.match(r.text, satz);
    assert.equal(r.aus, '', 'ein Befehl dahinter bekäme es als Skript');
    assert.ok(!r.log.some(z => z.includes('github') || z.startsWith('Programm')));
    assert.deepEqual(m.da(), []);
  }
  assert.equal(m.los(['abc'], { STATUS: '502' }).ende, 0, 'ist nur die Hilfe nicht erreichbar, geht es trotzdem weiter');
}));

test('Halb geladen oder verändert wird nie gestartet, das vorhandene bleibt', () => {
  for (const [lage, umgebung] of [[{}, { ABBRUCH: '1' }], [{ inhalt: PROGRAMM + '# verändert' }, {}], [{ summe: '' }, {}]]) mit(lage, m => {
    mkdirSync(m.ordner, { recursive: true });
    writeFileSync(join(m.ordner, 'Lernfaul'), 'das alte');
    const r = m.los(['abc'], umgebung);
    assert.equal(r.ende, 1);
    assert.match(r.text, /Laden hat nicht geklappt/);
    assert.ok(!r.log.some(z => z.startsWith('Programm')));
    assert.deepEqual(m.da(), ['Lernfaul']);
    assert.equal(readFileSync(join(m.ordner, 'Lernfaul'), 'utf8'), 'das alte');
  });
});

test('Ohne Prüfsumme (so liegt es hier, bis eine Fassung herausgegeben ist) startet nichts', () => mit({ summe: '' }, m => {
  const r = m.los(['abc']);
  assert.equal(r.ende, 1);
  assert.match(r.text, /Laden hat nicht geklappt/);
  assert.ok(!r.text.includes('M2') && !r.log.some(z => z.startsWith('Programm')));
}));

test('Bricht das Skript selbst beim Laden ab, passiert nichts', () => mit({}, m => {
  for (const teil of [0.3, 0.6, 0.9, 0.99]) {
    const r = m.los(['abc'], {}, quelle.slice(0, Math.floor(quelle.length * teil)));
    assert.deepEqual([r.log, m.da()], [[], []]);
  }
}));

test('weg: über das Programm, und wenn das kaputt ist, von Hand', () => mit({}, m => {
  m.los(['abc']);
  assert.deepEqual(m.los(['weg']).log, ['Programm weg']);
  const start = join(m.haus, 'Library/LaunchAgents/com.lernfaul.dienst.plist');
  mkdirSync(dirname(start), { recursive: true });
  writeFileSync(start, '');
  let r = m.los(['weg'], { WEG: '1', BUND: '51' });  // gesperrter Schlüsselbund: Der Uni-Zugang ist noch da, also bleibt das Programm für den nächsten Versuch, und niemand sagt „gelöscht“
  assert.equal(r.ende, 1);
  assert.match(r.text, /Noch nicht ganz weg/);
  assert.ok(!r.text.includes('gelöscht') && existsSync(m.ordner));
  r = m.los(['weg'], { WEG: '134' });
  assert.equal(r.ende, 0);
  assert.deepEqual(r.log, ['Programm weg', 'launchctl bootout gui/501/com.lernfaul.dienst', ...['Lernfaul', 'Lernhelfer OLAT', 'Lernhelfer OLAT Sitzung', 'Lernhelfer Zugang'].map(e => 'security delete-generic-password -s ' + e)]);  // auch der Zugang des alten Programms, sonst wäre „dein Uni-Zugang auch“ gelogen
  assert.ok(!existsSync(start) && !existsSync(m.ordner));
}));

test('Unix-Zeilenenden, lesbar, nichts Verstecktes', () => {
  assert.ok(quelle.startsWith('#!/bin/bash\n') && !quelle.includes('\r'));
  assert.ok(!/base64|eval|osascript|xattr|codesign|\/tmp|\bsudo /.test(quelle.replace(/#.*|„sudo“/g, '')));
  assert.ok(!/\$[a-z]\w*/i.test(quelle.replace(/#.*/g, '')), 'jede Variable in {}: Die alte bash am Mac hält ein „“ dahinter sonst für einen Teil des Namens');
});
