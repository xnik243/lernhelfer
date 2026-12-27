// Was zu jeder Wochenausgabe nebenbei entsteht (Titelseite, Lernzettel): im Hintergrund, nach Fehlern immer seltener, auch über einen Neustart. Die Ausgabe selbst fasst es nie an.
// tabelle: konto, pfad, quelle (die Fassung der Ausgabe, zu der es zuletzt gepasst hat) und der Inhalt; eins(konto, pfad) schreibt dort hinein; pausen: Name der zweiten Tabelle.
// nur: Liste von Pfaden, sonst alle Ausgaben des Kontos. zugleich: so viele Ausgaben eines Kontos höchstens auf einmal, egal wie viele Läufe. Sonst überziehen viele Tabs das Kontingent, denn gebucht wird erst nach jedem Aufruf
export function nachreichen({ db, tabelle, pausen, was, eins, darf, jetzt = Date.now, erneut = 3600e3, zugleich = 1 }) {
  db.exec(`create table if not exists ${pausen} (konto integer not null references konten(id) on delete cascade, pfad text not null, ab integer not null, n integer not null, primary key (konto, pfad))`);  // pfad leer: das ganze Konto wartet
  // zuerst die neueste je Fach (Startseite), dann nach Datum. Was schon gescheitert ist, hält die anderen nicht auf
  const fehlt = db.prepare(`select pfad from (select d.pfad, d.sha, t.quelle, coalesce(p.n, 0) n, row_number() over (partition by substr(d.pfad, 1, length(d.pfad) - 13) order by d.pfad desc) platz
    from dateien d left join ${tabelle} t on t.konto = d.konto and t.pfad = d.pfad left join ${pausen} p on p.konto = d.konto and p.pfad = d.pfad where d.konto = ? and d.pfad glob 'lernseiten/*/????-??-??.md')
    where quelle is not sha order by n, platz > 1, substr(pfad, -13) desc`);
  const datei = db.prepare('select inhalt from dateien where konto = ? and pfad = ?'), profil = konto => { try { return JSON.parse(Buffer.from(datei.get(konto, 'profil.json').inhalt)) || {}; } catch { return {}; } };
  const pause = db.prepare(`select ab, n from ${pausen} where konto = ? and pfad = ?`), pausieren = db.prepare(`insert or replace into ${pausen} (konto, pfad, ab, n) values (?, ?, ?, ?)`);
  const pausiert = (konto, pfad = '') => pause.get(konto, pfad)?.ab > jetzt(), klappt = db.prepare(`delete from ${pausen} where konto = ? and pfad in ('', ?)`);
  // Nach einem Fehler nicht bei jedem Öffnen und nicht nach jedem Neustart neu zahlen, sondern immer seltener: das Konto höchstens einen Tag, die Ausgabe höchstens eine Woche später
  const warten = (konto, pfad = '') => { const n = pause.get(konto, pfad)?.n || 0; pausieren.run(konto, pfad, jetzt() + erneut * Math.min(4 ** n, pfad ? 168 : 24), n + 1); };
  function offen(konto, nur) {  // ausgeblendete und mit einem anderen zusammengelegte Fächer zeigt die Seite nicht (faecherSetzen in beta/app.html)
    const { aus, teile } = profil(konto), ziele = Object.values(teile || {}).flatMap(t => Object.values(t || {}));
    return fehlt.all(konto).map(d => d.pfad).filter(p => { const f = p.slice(11, -14); return (!nur || nur.includes(p)) && !(Array.isArray(aus) && aus.includes(f)) && (!teile?.[f]?.['*'] || ziele.includes(f)); });
  }
  const LAEUFT = new Map(), DRAN = new Set(), wartend = new Set(), wer = (konto, nur) => `${konto}/${nur ?? ''}`, bald = (konto, nur) => offen(konto, nur).filter(p => !pausiert(konto, p));
  return {
    async ziehen(konto, nur) {  // wirft nie
      try { if (LAEUFT.has(wer(konto, nur)) || pausiert(konto) || !bald(konto, nur).length || !darf(konto)) return; } catch (e) { return console.error(`${was} (Konto ${konto}): ${e.message}`); }
      LAEUFT.set(wer(konto, nur), { konto, nur });
      let fehler = 0;
      const los = async () => {
        for (let p;;) {
          while ([...DRAN].filter(x => x.startsWith(konto + '/')).length >= zugleich + (nur?.length === 1 ? 2 : 0)) await new Promise(weiter => wartend.add(weiter));  // wer eine einzelne Ausgabe liest, wartet nicht auf das ganze Fach
          if (fehler >= 2 || pausiert(konto) || !darf(konto) || !(p = bald(konto, nur).find(p => !DRAN.has(wer(konto, p))))) return;  // auch ein zweiter Lauf fasst nichts doppelt an
          DRAN.add(wer(konto, p));
          try { await eins(konto, p); klappt.run(konto, p); fehler = 0; }
          catch (e) {
            console.error(`${was} (Konto ${konto}): ${e.message}`);
            warten(konto, p);
            if (++fehler === 2 && !pausiert(konto)) warten(konto);  // zwei hintereinander: Es liegt nicht an der Ausgabe
          } finally { DRAN.delete(wer(konto, p)); for (const weiter of wartend) weiter(); wartend.clear(); }
        }
      };
      try { await Promise.all(Array.from({ length: Math.min(zugleich, nur?.length || zugleich) }, los)); }
      catch (e) { console.error(`${was} (Konto ${konto}): ${e.message}`); } finally { LAEUFT.delete(wer(konto, nur)); }
    },
    kommt: (konto, nur) => bald(konto, nur).filter(p => [...LAEUFT.values()].some(l => l.konto === konto && (!l.nur || l.nur.includes(p)))),  // Pfade, zu denen gerade etwas entsteht
  };
}
