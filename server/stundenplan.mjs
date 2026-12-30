// Stundenplan von selbst: Termine der Kurse eines Kontos (kurse.json) aus dem öffentlichen Vorlesungsverzeichnis LFU:online, abgelegt als kalender/LFU.ics.
// Jede Lehrveranstaltung wird höchstens einmal am Tag geholt, für alle Konten zusammen, eine nach der anderen. Hinaus geht nur ihre Nummer, und wenn der Kurs in OLAT keine nennt, einmal sein Titel (suchen).
// Antwortet das Verzeichnis nicht, bleibt der letzte Stand. Doppeltes neben eigenen Dateien und OLAT.ics lassen die Leser weg (ohneDoppelte in beta/fach.mjs).
import { kursTitel, kurseAus, lvNummer, semesterAm } from '../beta/fach.mjs';
const TAG = 864e5, GRENZE = 2e6, MARKE = 'PRODID:-//Lernhelfer//LFU//DE';
const warte = ms => new Promise(r => setTimeout(r, ms));

// Seite einer Lehrveranstaltung → [{ nr, wann: 'Do 15:30', wer }], je Gruppe der häufigste Wochentag samt Beginn und wer sie hält. Vor den Terminen jeder Gruppe steht ihr iCalendar-Link
export function gruppenLesen(html, lv) {
  if (html.includes('Lehrveranstaltung wurde nicht gefunden')) return [];
  if (!html.includes(`<title>${lv.slice(5)} `)) throw new Error('unerwartete Seite');  // Wartung, Umbau: lieber beim letzten Stand bleiben
  const [, ...teile] = html.split(new RegExp(`details_ical\\?lvnr_id_in=${lv.slice(5)}&amp;sem_id_in=${lv.slice(2, 5)}&amp;gruppen_id_in=(\\d{1,3})"`));
  const gruppen = [];
  for (let i = 0; i < teile.length; i += 2) {
    const zahl = new Map();
    for (const [, tag, h, m] of teile[i + 1].matchAll(/>\s*(Mo|Di|Mi|Do|Fr|Sa|So) \d\d\.\d\d\.\d{4}\s*<[^>]*>\s*<\/td>\s*<td[^>]*>\s*(\d\d)\.(\d\d) - /g)) zahl.set(`${tag} ${h}:${m}`, (zahl.get(`${tag} ${h}:${m}`) || 0) + 1);
    const wer = teile[i + 1].match(/<td colspan="5">([^<]{1,200})<\/td>/)?.[1].replace(/&#(\d{1,5});/g, (_, n) => String.fromCharCode(n)).replaceAll('&amp;', '&').trim().slice(0, 80);
    gruppen.push({ nr: +teile[i], wann: [...zahl].sort((a, b) => b[1] - a[1])[0]?.[0], wer });
  }
  return gruppen;
}

// Suchergebnis im Verzeichnis → die Lehrveranstaltungen, die auf diesen OLAT-Kurs verweisen, [{ lv: '2026W403100', art: 'VO' }]
export function sucheLesen(html, semester, kurs) {
  if (!html.includes('name="suche_in"')) throw new Error('unerwartete Seite');
  const funde = new Map();
  for (const zeile of html.split('class="lv-row"').slice(1)) {
    const nr = zeile.match(/class="lv-no">\s*(\d{6})\s*</)?.[1], art = zeile.match(/class="lv-title-text">\s*([A-Z]{2}) /)?.[1];
    if (nr && art && zeile.match(/RepositoryEntry\/(\d{1,20})/)?.[1] === kurs) funde.set(nr, { lv: semester + nr, art });
  }
  return [...funde.values()];
}

// Der Kalender einer Gruppe → geprüfte Termine als VEVENT-Zeilen, in Innsbrucker Zeit. Fremder Text: Es bleibt nur, was wie ein Termin genau dieser Gruppe aussieht
const wien = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Vienna', dateStyle: 'short', timeStyle: 'medium' });
export function termineLesen(ics, lv, gruppe) {
  if (!/^BEGIN:VCALENDAR\r?\n/.test(ics) || !/END:VCALENDAR\s*$/.test(ics)) throw new Error('kein Kalender');
  const zeit = z => { const m = z?.match(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/), d = m && new Date(Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5], m[6])); return d && wien.format(d).replace(/[-:]/g, '').replace(' ', 'T'); };
  const aus = [];
  for (const teil of ics.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1, 401)) {
    const e = Object.fromEntries([...teil.matchAll(/^(UID|SUMMARY|DTSTART|DTEND|LOCATION):([^\r\n]*)/gm)].map(m => [m[1], m[2].replace(/\p{Cc}/gu, '').slice(0, 300)]));
    const start = zeit(e.DTSTART), ende = zeit(e.DTEND);
    if (!start || !ende || /^ABGESAGT\b/.test(e.SUMMARY) || !e.SUMMARY?.endsWith(` (LV ${lv.slice(5)}-${gruppe} ${lv.slice(2, 5)})`)) continue;
    aus.push('BEGIN:VEVENT', `UID:${/^[\w@.-]+$/.test(e.UID) ? e.UID : `${lv}-${gruppe}-${start}`}`, `DTSTART:${start}`, `DTEND:${ende}`, `SUMMARY:${e.SUMMARY}`, `LOCATION:${e.LOCATION || ''}`, 'END:VEVENT');
  }
  return aus.join('\r\n');
}

export function stundenplan({ db, nein, muss, heute, ablegen, erlaubt, url = 'https://lfuonline.uibk.ac.at/public/', pause = 3000, jetzt = Date.now }) {
  db.exec(`create table if not exists lfu(lv text, gruppe integer, zeit integer, inhalt text, primary key(lv, gruppe));
    create table if not exists lfu_wahl(konto integer references konten(id) on delete cascade, lv text, gruppe integer, primary key(konto, lv));`);  // gruppe -1: die Liste der Gruppen
  const datei = (id, pfad) => { const x = db.prepare('select inhalt from dateien where konto = ? and pfad = ?').get(id, pfad); return x && Buffer.from(x.inhalt).toString(); };
  const da = (lv, gruppe) => db.prepare('select zeit, inhalt from lfu where lv = ? and gruppe = ?').get(lv, gruppe);
  const gruppen = lv => JSON.parse(da(lv, -1)?.inhalt || '[]');
  function kurse(id) {  // → Map: Nummer → Titel der Kurse. Die Datei schreibt das Gerät, darum höchstens 40
    const m = new Map();
    try {
      for (const k of kurseAus(JSON.parse(datei(id, 'kurse.json') || '{}'))) { const lv = lvNummer(k.lv); if (lv && (m.has(lv) || m.size < 40)) m.set(lv, [...m.get(lv) || [], typeof k.titel === 'string' ? k.titel : '']); }
    } catch {}
    return m;
  }
  // Welche Gruppen besucht das Konto? Seine Wahl, sonst die einzige, sonst die aus den Kurstiteln. Leer: fragen. „-0“ im Titel meint auch die ganze Lehrveranstaltung
  function meine(id, lv, titel) {
    const alle = gruppen(lv).map(g => g.nr), wahl = db.prepare('select gruppe from lfu_wahl where konto = ? and lv = ?').get(id, lv)?.gruppe;
    if (alle.includes(wahl)) return [wahl];
    if (alle.length < 2) return alle;
    return [...new Set(titel.map(t => +(t.match(/\b\d{4}[WS]\d{6}-(\d{1,3})\b/) || t.match(/\bGruppe (\d{1,3})\b/i))?.[1]))].filter(n => n && alle.includes(n));
  }
  let letzte = Promise.resolve();
  function holen(lv, gruppe, alter = TAG) {  // eine Anfrage nach der anderen, je Seite höchstens eine am Tag
    const p = letzte.then(async () => {
      if (jetzt() - (da(lv, gruppe)?.zeit || 0) < alter) return;
      try {
        const r = await fetch(`${url}lfuonline_lv.details${gruppe < 0 ? '' : '_ical'}?sem_id_in=${lv.slice(2, 5)}&lvnr_id_in=${lv.slice(5)}${gruppe < 0 ? '' : '&gruppen_id_in=' + gruppe}`,
          { headers: { 'User-Agent': 'Lernhelfer/1.0' }, redirect: 'error', signal: AbortSignal.timeout(20e3) });
        const teile = []; let n = 0, inhalt = da(lv, gruppe)?.inhalt ?? null;
        try {
          if (!r.ok) throw new Error('antwortet ' + r.status);
          for await (const t of r.body) { if ((n += t.length) > GRENZE) throw new Error('zu groß'); teile.push(t); }
          const text = new TextDecoder(gruppe < 0 ? 'iso-8859-1' : 'utf-8').decode(Buffer.concat(teile));
          inhalt = gruppe < 0 ? JSON.stringify(gruppenLesen(text, lv)) : termineLesen(text, lv, gruppe);
        } catch (e) { console.error(`Stundenplan ${lv}:`, e.message); }  // unbrauchbare Antwort: letzter Stand, morgen wieder
        db.prepare('insert or replace into lfu values (?, ?, ?, ?)').run(lv, gruppe, jetzt(), inhalt);
      } finally { await warte(pause); }
    });
    letzte = p.catch(() => {});
    return p;
  }
  const SUCHE = new Map();  // Semester, Kurs → { zeit, funde }: ein OLAT-Kurs, eine Suche in der Woche, für alle Konten zusammen
  function suchen(kurs, titel) {
    const semester = semesterAm(heute()), id = `${semester}|${kurs}`, wort = kursTitel(titel).name.slice(0, 80);
    if (!/^\d{1,20}$/.test(kurs) || wort.length < 3) return Promise.resolve([]);
    const p = letzte.then(async () => {
      if (jetzt() - (SUCHE.get(id)?.zeit || 0) < 7 * TAG) return SUCHE.get(id).funde;
      try {
        const r = await fetch(`${url}lfuonline_lv.home?sem_id_in=${semester.slice(2)}&suche_in=${encodeURIComponent(wort)}`, { headers: { 'User-Agent': 'Lernhelfer/1.0' }, redirect: 'error', signal: AbortSignal.timeout(20e3) });
        if (!r.ok) throw new Error('antwortet ' + r.status);
        const teile = []; let n = 0;
        for await (const t of r.body) { if ((n += t.length) > GRENZE) throw new Error('zu groß'); teile.push(t); }
        const funde = sucheLesen(new TextDecoder('iso-8859-1').decode(Buffer.concat(teile)), semester, kurs);
        if (SUCHE.size > 5000) SUCHE.clear();
        SUCHE.set(id, { zeit: jetzt(), funde });
        return funde;
      } catch (e) { console.error(`Stundenplan, Suche:`, e.message); return null; } finally { await warte(pause); }
    });
    letzte = p.catch(() => {});
    return p;
  }
  function bauen(id) {
    const alt = datei(id, 'kalender/LFU.ics');
    if (alt !== undefined && !alt.includes(MARKE) || !erlaubt(id)) return;  // selbst hochgeladen und zufällig so genannt: nicht anrühren
    const termine = [...kurse(id)].flatMap(([lv, titel]) => meine(id, lv, titel).map(g => da(lv, g)?.inhalt)).filter(Boolean);
    const neu = ['BEGIN:VCALENDAR', 'VERSION:2.0', MARKE, ...termine, 'END:VCALENDAR'].join('\r\n');
    if (neu !== alt && (termine.length || alt !== undefined)) ablegen(id, 'kalender/LFU.ics', Buffer.from(neu));
  }
  let laeuft = false, nochmal = false;
  async function lauf() {  // alle Konten; wirft nie
    if (laeuft) { nochmal = true; return; }
    laeuft = true;
    try {
      const konten = db.prepare("select konto from dateien where pfad = 'kurse.json'").all().map(({ konto }) => ({ id: konto, kurse: kurse(konto) }));
      const aktuell = new Set(konten.flatMap(k => [...k.kurse.keys()]).filter(lv => lv.slice(0, 5) >= semesterAm(heute())));  // frühere Semester ändern sich nicht mehr, ihre Termine bleiben
      let stumm = 0;
      for (const lv of aktuell) {
        try {
          await holen(lv, -1, gruppen(lv).length ? 7 * TAG : TAG);
          for (const g of new Set(konten.flatMap(k => k.kurse.has(lv) ? meine(k.id, lv, k.kurse.get(lv)) : []))) await holen(lv, g);
          stumm = 0;
        } catch (e) { console.error('Stundenplan:', e.message); if (++stumm > 1) break; }  // zweimal nacheinander: Das Verzeichnis ist gerade nicht da, in einer Stunde wieder
      }
      for (const k of konten) try { bauen(k.id); } catch (e) { console.error('Stundenplan:', e.message); }  // etwa: Speicher voll
    } finally { laeuft = false; }
    if (nochmal) { nochmal = false; return lauf(); }
  }
  let uhr;
  const bald = (ms = 5000) => { clearTimeout(uhr); uhr = setTimeout(() => lauf().catch(e => console.error('Stundenplan:', e.message)), ms); uhr.unref?.(); };  // die App schreibt kurse.json mehrmals kurz nacheinander
  const stand = id => ({ gruppen: [...kurse(id)].filter(([lv]) => gruppen(lv).length > 1).map(([lv, titel]) => {
    const { art, name } = kursTitel(titel[0]);
    return { lv, titel: art ? `${art} ${name}` : name, gruppen: gruppen(lv), meine: meine(id, lv, titel) };
  }) });
  return { lauf, bald, suchen, routen: {
    'GET /api/stundenplan': ({ k }) => stand(muss(k).id),
    'POST /api/stundenplan': async ({ k, b }) => {  // die eigene Gruppe: { lv, gruppe }
      const id = muss(k).id;
      if (!kurse(id).has(b.lv) || !gruppen(b.lv).some(g => g.nr === b.gruppe)) nein(400, 'Diese Gruppe gibt es nicht.');
      db.prepare('insert or replace into lfu_wahl values (?, ?, ?)').run(id, b.lv, b.gruppe);
      const p = holen(b.lv, b.gruppe).then(() => bauen(id));
      await Promise.race([p, warte(15e3)]).catch(() => {});  // sonst kommen die Termine beim nächsten Lauf
      p.catch(() => {});
      return { ...stand(id), da: !!da(b.lv, b.gruppe) };
    },
  } };
}
