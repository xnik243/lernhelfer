// Titelbild je Wochenausgabe: ein Ding aus der Vorlesung, gestochen wie im alten Lexikon, und das, worum es geht, ist gelb markiert.
// Ein Textmodell sucht das Ding aus, das Bildmodell zeichnet es. Ausprobiert am 26.12.2026 an Vorlesungen aus zehn Fächern:
// · Stich mit Marker schlägt Flächen, Linol, Papierschnitt und Tusche: ruhig, nie bunt, bei 88 px noch zu erkennen.
// · Der Marker liegt genau auf dem Teil. Als schräger Balken traf er oft daneben.
// · Ohne Nachdenken nimmt das Textmodell die Beispiele aus der Regel, mit mittlerem kam immer etwas Brauchbares.
// Ein Bild kostet 1 Cent, das Motiv rund 0,1. Es bleibt, wie es kommt, samt dem Vermerk (C2PA), dass eine KI es gemacht hat.
import { createHash } from 'node:crypto';
import { vorschau } from './semester.mjs';

export const MOTIV_KI = { model: 'deepseek/deepseek-v4.1-flash-1017', reasoning: { effort: 'medium' }, max_tokens: 12000, response_format: { type: 'json_object' } };
export const BILD_KI = { model: 'meta/muse-image-2', aspect_ratio: '4:3', resolution: '512', output_format: 'webp' };

const REGEL = `You are the art director of a university magazine. Every issue has one cover picture in the same house style: one object on white paper, engraved like a plate in an old encyclopedia, with one part marked by a yellow highlighter. It is printed only 2 cm wide.
Choose the object for the issue below. Think of three different candidates first, then take the one a student who was in the lecture would understand at once.
- One physical thing you could put on a table or meet in the street, or two that touch. Its outline alone must tell what it is, so nothing round and shapeless like a snowball, a stone or a heap.
- First choice: the most specific example, tool or image from the lecture itself (tulip mania: a tulip bulb, listening to the heart: a stethoscope).
- If the lecture is abstract, take an everyday thing that visibly behaves like the idea (a limit you cannot cross: a dog at the end of its taut leash, adding up thin slices: a loaf of bread cut into slices, one weak spot brings everything down: a tower of wooden blocks with one block half pulled out). These show the principle, find your own. Never draw the formula, the curve or the diagram itself.
- No people, faces, hands, rooms or landscapes. No writing, letters, numbers, charts, screens, flags, logos, brands or famous characters.
- War, crime, illness, death, faith or politics: a quiet everyday object, nothing violent, no symbol of a party or religion.
- Too worn out: light bulb, gears, puzzle pieces, handshake, target, brain, balance scale, arrow, graduation cap, magnifying glass, globe, chess piece, coins, book, notebook, pen.
- The highlighted part is the point of the lecture. It is a large, clearly visible part of the object.
- Call the thing by its ordinary name, then add at most one detail. Do not describe its geometry.
Answer with JSON only: {"candidates": ["...", "...", "..."], "object": "what it is and how it is placed, plain English, at most 20 words", "mark": "the one part to highlight, at most 6 words"}`;

export function motivFrage(fach, md, schon = []) {
  const { schlagzeile, themen } = vorschau(md), text = md.split(/^## /m).find(t => /^zusammenfassung/i.test(t)) || md;
  return `${REGEL}\n${schon.length ? `Already used, choose something else: ${schon.join('; ')}\n` : ''}\nSubject: ${fach}\nHeadline: ${schlagzeile}\nTopics: ${themen.join(' · ')}\nContent: ${text.replace(/```[\s\S]*?```/g, '').replace(/\s+/g, ' ').slice(0, 3500)}`;
}
export function motivLesen(antwort) {
  const { object, mark } = JSON.parse(antwort), kurz = x => typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().replace(/\.$/, '').slice(0, 200) : '';
  const ding = kurz(object).replace(/,? ?(lying |resting |placed |centered |standing )?on (a sheet of |a )?(plain )?white (paper|background)/i, ''), marke = kurz(mark);
  if (!ding || !marke) throw new Error('Kein Motiv in der Antwort.');
  return { ding, marke };
}
export const bildAuftrag = ({ ding, marke }) => `Engraved plate from a 19th century encyclopedia on a plain pure white background (#FFFFFF), reduced to the essentials. One single subject: ${ding}. `
  + 'Strong black outline, bold hatching and cross-hatching, deep black shadows and clean white highlights, high contrast and few details, so that it stays readable when printed only 2 cm wide. Black ink only, no grey wash, no gradients. '
  + `Exactly one colour: translucent yellow highlighter pen (#FFE93A) drawn over ${marke}, as if a student had marked exactly this part in the textbook. It covers this part completely in one or two broad strokes, follows its direction and runs slightly over its edges; the black lines stay visible through it. `
  + 'The subject is centred and complete, nothing touches or crosses the edge: it fills about 85 percent of the picture, with an empty white margin on every side. No text, no letters, no numbers, no labels, no logos, no frame, no border, no scenery.';

// malen(konto, frage) → { ding, bild }, wirft bei Fehlern. darf(konto): Konto da und Kontingent übrig
export function titelbilder({ db, darf, malen, jetzt = Date.now, erneut = 3600e3 }) {
  // Hängt an der Ausgabe: Ist sie gelöscht, ist auch ihr Bild weg. quelle: die Fassung der Ausgabe, zu der es zuletzt gepasst hat
  db.exec(`create table if not exists titelbild (konto integer not null, pfad text not null, quelle text not null, schlagzeile text not null, ding text not null, sha text not null, bild blob not null,
    primary key (konto, pfad), foreign key (konto, pfad) references dateien(konto, pfad) on delete cascade)`);
  // ohne passendes Bild: zuerst die neueste je Fach (Startseite), dann nach Datum
  const offen = db.prepare(`select pfad, sha from (select d.pfad, d.sha, t.quelle, row_number() over (partition by substr(d.pfad, 1, length(d.pfad) - 13) order by d.pfad desc) platz
    from dateien d left join titelbild t on t.konto = d.konto and t.pfad = d.pfad where d.konto = ? and d.pfad glob 'lernseiten/*/????-??-??.md')
    where quelle is not sha order by platz > 1, substr(pfad, -13) desc`);
  const datei = db.prepare('select inhalt, sha from dateien where konto = ? and pfad = ?'), alle = db.prepare('select pfad, sha from titelbild where konto = ?');
  const dinge = db.prepare('select ding from titelbild where konto = ? order by rowid desc limit 40'), hat = db.prepare('select schlagzeile from titelbild where konto = ? and pfad = ?');
  const passt = db.prepare('update titelbild set quelle = ? where konto = ? and pfad = ?');
  const neu = db.prepare('insert or replace into titelbild (konto, pfad, quelle, schlagzeile, ding, sha, bild) values (?, ?, ?, ?, ?, ?, ?)');
  const lies = (konto, pfad) => { const d = datei.get(konto, pfad), md = d && Buffer.from(d.inhalt).toString('utf8'); return d && { md, sha: d.sha, schlagzeile: vorschau(md).schlagzeile }; };

  const LAEUFT = new Set(), PAUSE = new Map();  // Konto oder Konto|Pfad → { ab, n }: nach einem Fehler nicht bei jedem Öffnen neu zahlen
  const pausiert = x => PAUSE.get(x)?.ab > jetzt();
  async function eins(konto, pfad) {
    const d = lies(konto, pfad);
    if (hat.get(konto, pfad)?.schlagzeile === d.schlagzeile) return passt.run(d.sha, konto, pfad);  // nur ergänzt, etwa um Schaubilder
    const { ding, bild } = await malen(konto, motivFrage(pfad.split('/')[1], d.md, dinge.all(konto).map(x => x.ding)));
    const da = lies(konto, pfad);  // inzwischen gelöscht oder neu geschrieben? Dann passt dieses Bild nirgends mehr
    if (da?.schlagzeile === d.schlagzeile) neu.run(konto, pfad, da.sha, da.schlagzeile, ding, createHash('sha256').update(bild).digest('hex').slice(0, 20), bild);
  }
  async function ziehen(konto) {  // wirft nie; Ausgaben fasst es nicht an
    if (LAEUFT.has(konto) || pausiert(konto)) return;
    LAEUFT.add(konto);
    try {
      let fehler = 0;
      for (let d; (d = offen.all(konto).find(d => !pausiert(`${konto}|${d.pfad}`))) && darf(konto);) {
        const x = `${konto}|${d.pfad}`;
        try { await eins(konto, d.pfad); PAUSE.delete(x); fehler = 0; }
        catch (e) {
          console.error(`Titelbild (Konto ${konto}): ${e.message}`);
          const n = PAUSE.get(x)?.n || 0;
          PAUSE.set(x, { n: n + 1, ab: jetzt() + erneut * 4 ** n });
          if (++fehler === 2) return PAUSE.set(konto, { ab: jetzt() + erneut });  // zwei hintereinander: Es liegt nicht an der Ausgabe
        }
      }
    } catch (e) { console.error(`Titelbild (Konto ${konto}): ${e.message}`); } finally { LAEUFT.delete(konto); }
  }
  return {
    ziehen,
    stand(konto) {  // „Fach/Datum“ → Bild, leer: wird gerade gezeichnet
      ziehen(konto);
      const name = x => x.pfad.slice(11, -3), bilder = Object.fromEntries(alle.all(konto).map(t => [name(t), t.sha]));
      if (LAEUFT.has(konto)) for (const d of offen.all(konto)) if (!pausiert(`${konto}|${d.pfad}`)) bilder[name(d)] ??= '';
      return bilder;
    },
    neueAusgabe(konto) { if (alle.get(konto)) ziehen(konto); },  // wer die Beta nie öffnet, sieht keine Bilder und zahlt auch keine
    bild: (konto, sha) => db.prepare('select bild from titelbild where konto = ? and sha = ?').get(konto, sha)?.bild,
    export: konto => db.prepare('select pfad, bild from titelbild where konto = ?').all(konto).map(t => ({ pfad: t.pfad.replace('lernseiten/', 'titelbilder/').replace(/md$/, 'webp'), inhalt: t.bild })),
  };
}
