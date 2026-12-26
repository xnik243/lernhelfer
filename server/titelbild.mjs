// Titelseite je Wochenausgabe: das Thema als ein großes Wort, darunter eine Szene aus dem Alltag, gedruckt in Tinte und einer Farbe je Fach.
// Ein Textmodell wählt Wort und Szene, das Bildmodell zeichnet beides, ein drittes liest das Wort nach. Der User hat den Stil am 26.12.2026 aus sechs gewählt.
// · Das Wort steht auch Buchstabe für Buchstabe im Auftrag. „umlaut“ darf dort nie vorkommen, sonst setzt das Bildmodell Punkte auf fremde Buchstaben (GRENZËN).
// · Das Nachlesen fand alle zehn falsch geschriebenen Wörter unter 40, mit einem Fehlalarm auf 102 Bilder.
// Eine Titelseite kostet rund 1,1 Cent. Sie bleibt, wie sie kommt, samt dem Vermerk (C2PA), dass eine KI sie gemacht hat.
import { createHash } from 'node:crypto';
import { vorschau } from './semester.mjs';

export const TITEL_KI = { model: 'deepseek/deepseek-v4.1-flash-1017', reasoning: { effort: 'medium' }, max_tokens: 12000, response_format: { type: 'json_object' } };
export const BILD_KI = { model: 'meta/muse-image-2', aspect_ratio: '3:4', resolution: '512', output_format: 'webp' };
export const LESE_KI = { model: 'openai/gpt-6-luna', reasoning: { effort: 'low' }, max_tokens: 1500 };
// zweite Druckfarbe, gleiche Reihenfolge wie --f-0 bis --f-7 in beta/app.html
export const FARBEN = ['sky blue (#7FB2E5)', 'brick red (#D9593D)', 'sage green (#8FB996)', 'warm orange (#F2A03D)', 'light violet (#A99BE0)', 'warm yellow (#FFDD33)', 'dusty pink (#E79AB3)', 'teal (#5FB3AC)'];

const REGEL = `You are the art director of a university magazine. Every lecture gets its own front cover: one big title word and one picture that belongs to it. Choose both for the lecture below. Think of three different ideas first, then take the one a tired student gets in half a second.
WORD
- The one word this lecture is about: the word a student would say when asked "what was it about?". Take it from the headline if it has one that fits, else from the topics. It names the topic itself, not the example used to explain it and not a detail. In the language of the headline, correctly spelled, a real dictionary word or established term. 4 to 12 letters, one single word, no hyphen, no abbreviation, no name of a company or a living person.
- Not the name of the subject itself and not a general word like "Grundlagen", "Einführung" or "Wiederholung", unless the lecture has no other content.
SCENE
- What the cover shows, together with the word it must be obvious without thinking. A real situation from life in which this topic happens: people doing something, a place, a machine, an animal. One focal point, big and simple, seen from an interesting angle.
- First choice is the example the lecture itself uses. If the lecture is abstract, show people in an everyday situation where exactly this happens.
- Simple enough to be recognised when printed 2 cm wide: one to three big figures or things, or one crowd, a calm background. Name no colours.
- Never a symbol that has to be decoded, no single object lying around, no diagram, chart, curve, formula, screen, sign or anything with writing or numbers on it, no flags, logos, brands, famous people.
- War, persecution, violence or crime: an empty, quiet place that belongs to it, without people, nothing cruel. Illness, death, faith or politics: a dignified moment, no symbols of a party or religion.
Answer with JSON only: {"ideas": ["...", "...", "..."], "word": "...", "scene": "plain English, at most 30 words"}`;

export function titelFrage(fach, md, schon = []) {
  const { schlagzeile, themen } = vorschau(md), text = md.split(/^## /m).find(t => /^zusammenfassung/i.test(t)) || md;
  return `${REGEL}\n${schon.length ? `Already on other covers, so choose a different word and a different situation: ${schon.join(' | ')}\n` : ''}\nSubject: ${fach}\nHeadline: ${schlagzeile}\nTopics: ${themen.join(' · ')}\nContent: ${text.replace(/```[\s\S]*?```/g, '').replace(/\s+/g, ' ').slice(0, 3500)}`;
}
const gross = x => String(x).normalize('NFC').toLocaleUpperCase('de-AT'), buchstaben = x => gross(x).replace(/[^\p{L}]/gu, '');
export function titelLesen(antwort) {
  const { word, scene } = JSON.parse(antwort), wort = typeof word === 'string' ? gross(word.trim()) : '', szene = typeof scene === 'string' ? scene.replace(/\s+/g, ' ').trim().replace(/\.$/, '').slice(0, 300) : '';
  if (!/^\p{L}[\p{L}-]{2,15}$/u.test(wort) || !szene) throw new Error(`Kein Titelwort in der Antwort: ${wort.slice(0, 40)}`);
  return { wort, szene };
}
export const bildAuftrag = ({ wort, szene, farbe }) => 'Front cover of an independent, award-winning magazine, a two-colour risograph illustration. The finished cover itself, flat, portrait format, the artwork runs off all four edges without any margin or border around it. Not a mockup, no magazine lying on a table, no shadow around it. '
  + `${szene}. Drawn with very few big simple shapes, strong perspective and large calm areas of flat colour; only ink blue-black (#1B2033) and ${FARBEN[farbe]} on off-white paper, visible grain, slight misregistration of the two inks. `
  + `In the upper quarter, clearly below the top edge, the word "${wort}" (the letters ${[...wort].join(' ')}) in huge, very bold, condensed grotesque capitals in ink blue-black, one line across almost the full width, empty paper above it and a small margin on both sides. `
  + `It will be printed only 2 cm wide: one focal point, few and big shapes, a calm background. The only text anywhere is this single word "${wort}", spelled exactly like this. No other letters, no numbers, no subtitle, no date, no barcode, no logo, no labels, no signature.`;
export const LESE_FRAGE = 'This is a magazine cover with one big title word. Copy that word exactly as it is drawn, letter by letter, separated by hyphens. Look closely at the space above every letter: if there are two dots above a letter, write it with the dots (Ä, Ö, Ü, Ë, Ï), even if the word is then misspelled. If a letter is missing, doubled, cut off or malformed, write what you see. Answer only with the letters.';
export const wortStimmt = (gelesen, wort) => buchstaben(gelesen) === buchstaben(wort);

// malen(konto, frage, farbe) → { wort, szene, bild }, wirft bei Fehlern. darf(konto): Konto da und Kontingent übrig
export function titelbilder({ db, darf, malen, jetzt = Date.now, erneut = 3600e3 }) {
  // Hängt an der Ausgabe: Ist sie gelöscht, ist auch ihr Bild weg. quelle: die Fassung der Ausgabe, zu der es zuletzt gepasst hat
  db.exec(`create table if not exists titelbild (konto integer not null, pfad text not null, quelle text not null, schlagzeile text not null, wort text not null, szene text not null, sha text not null, bild blob not null,
    primary key (konto, pfad), foreign key (konto, pfad) references dateien(konto, pfad) on delete cascade);
    create table if not exists fachfarbe (konto integer not null references konten(id) on delete cascade, fach text not null, farbe integer not null, primary key (konto, fach));
    create table if not exists titelpause (konto integer not null references konten(id) on delete cascade, pfad text not null, ab integer not null, n integer not null, primary key (konto, pfad))`);  // pfad leer: das ganze Konto wartet
  // ohne passendes Bild: zuerst die neueste je Fach (Startseite), dann nach Datum. Was schon gescheitert ist, hält die anderen nicht auf
  const ohneBild = db.prepare(`select pfad, sha from (select d.pfad, d.sha, t.quelle, coalesce(p.n, 0) n, row_number() over (partition by substr(d.pfad, 1, length(d.pfad) - 13) order by d.pfad desc) platz
    from dateien d left join titelbild t on t.konto = d.konto and t.pfad = d.pfad left join titelpause p on p.konto = d.konto and p.pfad = d.pfad where d.konto = ? and d.pfad glob 'lernseiten/*/????-??-??.md')
    where quelle is not sha order by n, platz > 1, substr(pfad, -13) desc`);
  const datei = db.prepare('select inhalt, sha from dateien where konto = ? and pfad = ?'), alle = db.prepare('select pfad, sha from titelbild where konto = ?');
  const schon = db.prepare('select wort, szene from titelbild where konto = ? order by rowid desc limit 40'), hat = db.prepare('select schlagzeile from titelbild where konto = ? and pfad = ?');
  const passt = db.prepare('update titelbild set quelle = ? where konto = ? and pfad = ?');
  const neu = db.prepare('insert or replace into titelbild (konto, pfad, quelle, schlagzeile, wort, szene, sha, bild) values (?, ?, ?, ?, ?, ?, ?, ?)');
  const feste = db.prepare('select fach, farbe from fachfarbe where konto = ?'), festhalten = db.prepare('insert or ignore into fachfarbe (konto, fach, farbe) values (?, ?, ?)');
  const faecher = db.prepare(`select distinct case when pfad glob 'faecher/*' then substr(pfad, 9, length(pfad) - 13) else substr(pfad, 12, length(pfad) - 25) end fach
    from dateien where konto = ? and (pfad glob 'faecher/*.json' or pfad glob 'lernseiten/*/????-??-??.md')`);
  function farben(konto) {  // Fach → Nummer in FARBEN. Jedes neue bekommt die seltenste Farbe, nach dem Alphabet. Fest wird sie mit der ersten Titelseite, denn die ist schon gedruckt
    const da = new Map(feste.all(konto).map(x => [x.fach, x.farbe])), oft = FARBEN.map((_, i) => [...da.values()].filter(x => x === i).length);
    for (const { fach } of faecher.all(konto).filter(x => !da.has(x.fach)).sort((a, b) => a.fach.localeCompare(b.fach, 'de'))) { const i = oft.indexOf(Math.min(...oft)); oft[i]++; da.set(fach, i); }
    return da;
  }
  const lies = (konto, pfad) => { const d = datei.get(konto, pfad), md = d && Buffer.from(d.inhalt).toString('utf8'); return d && { md, sha: d.sha, schlagzeile: vorschau(md).schlagzeile }; };

  const profil = konto => { try { return JSON.parse(Buffer.from(datei.get(konto, 'profil.json').inhalt)) || {}; } catch { return {}; } };
  function offen(konto) {  // ausgeblendete und mit einem anderen zusammengelegte Fächer zeigt die Seite nicht (faecherSetzen in beta/app.html)
    const { aus, teile } = profil(konto), ziele = Object.values(teile || {}).flatMap(t => Object.values(t || {}));
    return ohneBild.all(konto).filter(d => { const f = d.pfad.slice(11, -14); return !aus?.includes(f) && (!teile?.[f]?.['*'] || ziele.includes(f)); });
  }

  // Nach einem Fehler nicht bei jedem Öffnen und nicht nach jedem Neustart neu zahlen, sondern immer seltener: das Konto höchstens einen Tag, die Ausgabe höchstens eine Woche später
  const pause = db.prepare('select ab, n from titelpause where konto = ? and pfad = ?'), pausieren = db.prepare('insert or replace into titelpause (konto, pfad, ab, n) values (?, ?, ?, ?)');
  const pausiert = (konto, pfad = '') => pause.get(konto, pfad)?.ab > jetzt(), klappt = db.prepare("delete from titelpause where konto = ? and pfad in ('', ?)");
  const warten = (konto, pfad = '') => { const n = pause.get(konto, pfad)?.n || 0; pausieren.run(konto, pfad, jetzt() + erneut * Math.min(4 ** n, pfad ? 168 : 24), n + 1); };
  const LAEUFT = new Set();
  async function eins(konto, pfad) {
    const d = lies(konto, pfad);
    if (hat.get(konto, pfad)?.schlagzeile === d.schlagzeile) return passt.run(d.sha, konto, pfad);  // nur ergänzt, etwa um Schaubilder
    const fach = pfad.slice(11, -14), plan = farben(konto);
    for (const [f, i] of plan) festhalten.run(konto, f, i);
    const { wort, szene, bild } = await malen(konto, titelFrage(fach, d.md, schon.all(konto).map(x => `${x.wort}: ${x.szene}`)), plan.get(fach));
    const da = lies(konto, pfad);  // inzwischen gelöscht oder neu geschrieben? Dann passt dieses Bild nirgends mehr
    if (da?.schlagzeile === d.schlagzeile) neu.run(konto, pfad, da.sha, da.schlagzeile, wort, szene, createHash('sha256').update(bild).digest('hex').slice(0, 20), bild);
  }
  async function ziehen(konto) {  // wirft nie; Ausgaben fasst es nicht an
    if (LAEUFT.has(konto) || pausiert(konto)) return;
    LAEUFT.add(konto);
    try {
      let fehler = 0;
      for (let d; (d = offen(konto).find(d => !pausiert(konto, d.pfad))) && darf(konto);) {
        try { await eins(konto, d.pfad); klappt.run(konto, d.pfad); fehler = 0; }
        catch (e) {
          console.error(`Titelbild (Konto ${konto}): ${e.message}`);
          warten(konto, d.pfad);
          if (++fehler === 2) return warten(konto);  // zwei hintereinander: Es liegt nicht an der Ausgabe
        }
      }
    } catch (e) { console.error(`Titelbild (Konto ${konto}): ${e.message}`); } finally { LAEUFT.delete(konto); }
  }
  return {
    ziehen,
    farben: konto => Object.fromEntries(farben(konto)),
    stand(konto) {  // bilder: „Fach/Datum“ → Bild, leer: wird gerade gezeichnet. farben: Mit dem ersten Bild können sie sich noch ändern
      ziehen(konto);
      const name = x => x.pfad.slice(11, -3), bilder = Object.fromEntries(alle.all(konto).map(t => [name(t), t.sha]));
      if (LAEUFT.has(konto)) for (const d of offen(konto)) if (!pausiert(konto, d.pfad)) bilder[name(d)] ??= '';
      return { bilder, farben: Object.fromEntries(farben(konto)) };
    },
    neueAusgabe(konto) { if (alle.get(konto)) ziehen(konto); },  // wer die Beta nie öffnet, sieht keine Bilder und zahlt auch keine
    bild: (konto, sha) => db.prepare('select bild from titelbild where konto = ? and sha = ?').get(konto, sha)?.bild,
    export: konto => db.prepare('select pfad, bild from titelbild where konto = ?').all(konto).map(t => ({ pfad: t.pfad.replace('lernseiten/', 'titelbilder/').replace(/md$/, 'webp'), inhalt: t.bild })),
  };
}
