/* Beta: der Auftrag für die Wochenausgabe, einmal für beide Wege. Von Hand schickt ihn die Seite (auftrag in app.html), von selbst der Server (autoAusgabe in server.mjs).
   Nur Text und reine Funktionen: Der Server führt diese Datei ohne Seite aus. */
// Ultra-Fassung: hängt am Auftrag und geht weiter (gemessen mit Luna: gut doppelt so lang, 4–5½ Minuten, rund 3 Cent)
// Gegen Formelwüsten: jede Formel kommt mit Text davor und danach (gilt für Ausgabe, Training und Lernskript)
const FORMEL_REGEL = 'Brüche schreibst du als \\frac{Zähler}{Nenner}, nie mit Schrägstrich (nur Einheiten wie km/h behalten ihn). Formeln nie allein: Vor jeder abgesetzten Formel steht in ganzen Sätzen, wozu sie dient und wann man sie braucht; danach erklärst du jedes neue Zeichen in Worten und zeigst, wo es passt, ein kurzes Zahlenbeispiel. Auf jede Formel kommen mindestens zwei bis drei Sätze Erklärung. Mehrere Formeln hintereinander ohne Text dazwischen sind ein Fehler, ebenso Stichpunkte, die nur aus Formeln bestehen. Schreib so, dass jemand, der die Vorlesung verpasst hat, jeden Schritt versteht.';
const ULTRA = `ULTRA-FASSUNG. Diese Ausgabe ist die ausführliche Ultra-Fassung für Studierende, die den Stoff von Grund auf verstehen wollen. Sie geht deutlich weiter als die normale Fassung. Abweichend von oben gilt:

1. Zusammenfassung der letzten Einheit: mindestens doppelt so ausführlich. Jeder Gedanke der Folien wird erklärt, nicht nur genannt: was er bedeutet, warum er gilt, wie er mit dem Vorigen zusammenhängt, dazu ein Zahlen- oder Alltagsbeispiel. Jeder ###-Teil endet mit **Typische Fehler:** und **Merke:** in je 1–3 Stichpunkten. Wo Stoff früherer Einheiten gebraucht wird, wiederhole ihn kurz.

2. Direkt nach der Zusammenfassung kommt dieser zusätzliche Abschnitt:

## Formeln Schritt für Schritt
Für jede Formel der letzten Einheit (und jede frühere, die sie braucht) ein ###-Teil mit dem Namen der Formel, darin:
- die Formel abgesetzt, darunter was jedes Zeichen bedeutet (mit Einheit, wo es eine gibt);
- **Andere Schreibweisen:** dieselbe Aussage in anderer Form, etwa als Bruch und als Produkt, mit Δ, in Prozent, als Ableitung, in Worten, und wie Folien und Lehrbücher sie sonst schreiben;
- **Umstellen:** nach jeder Größe, die in einer Aufgabe gesucht sein kann, Schritt für Schritt: eine Umformung pro Zeile in einem abgesetzten Block \\[\\begin{aligned} … \\end{aligned}\\], rechts neben jeder Zeile der Rechenschritt, etwa \\(\\quad \\mid \\cdot (1+i)\\);
- **Zahlenbeispiel:** einmal vollständig mit Zahlen durchgerechnet;
- **Typische Fehler:** 1–3 Stichpunkte.
Hat die Einheit keine Formeln (etwa in Englisch oder in rein begrifflichen Einheiten), nimm stattdessen die zentralen Modelle, Schemata oder Regeln der Einheit und erkläre sie genauso gründlich Schritt für Schritt an Beispielen.

3. Übungsaufgaben: 8–12 Aufgaben. Jede Lösung zeigt jeden Rechenschritt in einer eigenen Zeile mit kurzer Begründung; gibt es einen zweiten sinnvollen Lösungsweg, steht er danach unter **Anderer Weg:**.

4. In "begriffe" 20–35 Einträge, jede Definition 2–3 Sätze mit einem kurzen Beispiel.

Erklär wie eine geduldige Tutorin oder ein geduldiger Tutor, weiterhin ohne Ich-Form. Die Regeln zu laufenden Onlinetests und zu den Stammdaten gelten unverändert.`;
// Fassung je Fach (PROFIL.fassung): Niveau und Form betreffen nur, wie die Zusammenfassung geschrieben ist; Abschnitte und JSON bleiben gleich
const BILD_REGEL = `Schaubilder: Wo ein Bild mehr erklärt als ein Absatz (Verlauf einer Funktion, Steigung und Ableitung, Angebot und Nachfrage, Verschiebung einer Kurve, Flächen wie Konsumenten- und Produzentenrente, Budgetgerade, Kosten- und Erlösverläufe, Gleichgewicht, Break-even), setzt du eines als Codeblock \`\`\`bild mit genau einem JSON-Objekt, direkt nach dem Absatz, den es zeigt. Beispiel:
{"titel": "Angebot und Nachfrage", "x": "Menge", "y": "Preis", "von": 0, "bis": 10, "kurven": [{"f": "10 - x", "name": "Nachfrage"}, {"f": "2 + 0.6*x", "name": "Angebot"}], "punkte": [{"x": 5, "y": 5, "name": "Gleichgewicht"}], "flaechen": [{"oben": "10 - x", "unten": "5", "von": 0, "bis": 5, "name": "Konsumentenrente"}], "linien": [{"y": 7, "name": "Mindestpreis"}]}
"f", "oben" und "unten" sind Funktionen von x in einfacher Schreibweise: Zahlen mit Punkt, + - * / ^, Klammern, sqrt(), ln(), log(), exp(), sin(), cos(), abs(), e und pi. Kein LaTeX und keine anderen Buchstaben: Die Größe auf der waagrechten Achse heißt im Bild immer x, auch wenn sie im Text Q oder t heißt. "kurven" ist Pflicht; "punkte", "flaechen", "linien" (senkrecht mit "x", waagrecht mit "y"), "ymin", "ymax" und "strich": true für eine gestrichelte Kurve nur bei Bedarf. Eine verschobene Kurve zeichnest du als zweite Kurve, die alte gestrichelt. Die Zahlen stimmen mit dem Text überein: Schnittpunkte ausrechnen, nicht schätzen. Der Name eines Punktes ist ein Wort wie „Minimum“ oder „Gleichgewicht“; die Koordinaten schreibt das Bild selbst dazu. Der Satz davor sagt, worauf man im Bild achten soll. Nur Bilder, die beim Verstehen helfen, nie zur Zierde.`;
const CHECK = 'Jeder ###-Teil endet mit einer Verständnisfrage als Überschrift „#### Check: Frage?“ und darunter der Antwort in ein bis drei Sätzen. Die Frage prüft, ob man den Teil verstanden hat (anwenden, begründen, einen typischen Fehler finden), und fragt nicht bloß eine Definition ab.';
const DOSIS = 'Formeln dosiert: nur die, mit denen man rechnet oder die man kennen muss, höchstens zwei abgesetzte Formeln pro ###-Teil; einfache Zusammenhänge stehen in Worten („Gewinn ist Erlös minus Kosten“), Zwischenschritte und Varianten gar nicht.';
const DOSIS_BALANCED = 'Formeln mittel dosiert: jede Formel, mit der man in Aufgaben rechnet, steht abgesetzt da, bis zu vier pro ###-Teil, dazu die eine Umstellung, die man am häufigsten braucht; ganz einfache Zusammenhänge bleiben in Worten, Herleitungen und Schreibvarianten entfallen.';
const NIVEAUS = {
  einsteiger: { name: 'Einsteiger', kurz: 'Einfach erklärt, ohne Vorwissen, trotzdem vollständig',
    auftrag: 'Für Studierende ohne Vorwissen, die den Stoff zum ersten Mal sehen. Alltagssprache und kurze Sätze, kein Fachbegriff ohne Erklärung, zu jedem Gedanken erst ein Alltagsbeispiel, dann die Fachsprache; jede Formel erst in Worten, dann als Formel. Fachlich bleibt alles vollständig und richtig: Einfacher erklären heißt nicht, Prüfungsrelevantes wegzulassen oder falsch zu vereinfachen.' },
  normal: { name: 'Normal', kurz: 'Verständlich und vollständig', auftrag: 'Wie oben beschrieben.' },
  kompakt: { name: 'Prüfungsfokus', kurz: 'Halb so lang, nur was in der Prüfung zählt',
    auftrag: 'Für Wiederholung und Prüfungsvorbereitung mit wenig Zeit. Die Zusammenfassung ist etwa halb so lang wie sonst und enthält nur, was in Prüfung, PS-Test oder Onlinetest verlangt werden kann: Definitionen, Zusammenhänge, Rechenwege, typische Fallen. Herleitungen, Hintergrund und Geschichte entfallen, Voraussetzungen und Ausnahmen bleiben. Jeder ###-Teil endet mit **So wird gefragt:** und einer typischen Prüfungsfrage in einem Satz.' },
  ultra: { name: 'Ultra', kurz: 'Doppelt so ausführlich, jede Formel Schritt für Schritt', recht: 'ausgabe-ultra', auftrag: 'Siehe ULTRA-FASSUNG oben.' },
};
const FORMEN = {
  text: { name: 'Fließtext', kurz: 'Zusammenhängend erklärt, wenige Formeln', icon: 'M4 7h16M4 11h16M4 15h11M4 19h7',
    auftrag: 'Zusammenhängender Text in kurzen Absätzen unter den ###-Überschriften. Der erste Satz jedes Teils ist der Kernsatz in **fett**: das, was man sich aus dem Teil merken muss.' },
  balanced: { name: 'Balanced', kurz: 'Kurz erklärt, dann die Formeln dazu', icon: 'M4 6h16M4 10h7M4 14h7M4 18h16M19 9h-6l3 3-3 3h6',
    auftrag: 'Jeder ###-Teil hat zwei Hälften: erst 2–4 Sätze, worum es geht und wie die Größen zusammenhängen, dann die Formeln dieses Teils. Jede Formel steht abgesetzt, darunter in einer Zeile, was die Zeichen bedeuten, ein Satz, wann man sie braucht, und ein kurzes Zahlenbeispiel. Mehr Formeln als im Fließtext, aber keine Formelsammlung: Der Text erklärt das Warum, die Formeln zeigen, wie man rechnet.' },
  stichpunkte: { name: 'Stichpunkte', kurz: 'Gegliedert, schnell zu überfliegen', icon: 'M5 7h.01M5 12h.01M5 17h.01M9 7h10M9 12h8M9 17h9',
    auftrag: 'Unter jeder ###-Überschrift Stichpunkte statt Absätzen, höchstens zwei Ebenen tief. Jeder Stichpunkt ist ein verständlicher ganzer Satz, kein Telegrammstil; Fachbegriffe **fett**. Zusammenhänge stehen ausdrücklich da („daraus folgt“, „weil“, „im Gegensatz zu“).' },
  beispiele: { name: 'An Beispielen', kurz: 'Erst die Aufgabe, dann die Regel', icon: 'M4 5h9v6H4zM8.5 11v4.5H17M14.5 13l2.5 2.5-2.5 2.5M4 19.5h7',
    auftrag: 'Jeder ###-Teil beginnt mit einer konkreten Aufgabe oder Situation (aus Folien oder PS, sonst aus dem Alltag) und löst sie Schritt für Schritt in Worten und Zahlen. Erst danach steht unter **Allgemein:** in 2–3 Sätzen die Regel dahinter, mit ihren Voraussetzungen.' },
  fragen: { name: 'Fragen', kurz: 'Zum Selbstabfragen, Antwort aufdecken', titel: 'Die letzte Einheit in Fragen', icon: 'M5 5h14v10h-7l-4 4v-4H5zM10 8.5a2 2 0 1 1 2.5 2c-.5.2-.5.6-.5 1M12 13.5h.01',
    auftrag: 'Unter jeder ###-Überschrift 3–6 Fragen, wie sie Lehrende in Prüfung oder PS stellen würden, von Verständnis- bis Anwendungsfragen. Jede Frage ist eine eigene Überschrift „#### Frage?“, darunter die Antwort in 2–5 Sätzen, bei Rechenfragen mit Rechenweg. Zusammen decken die Fragen den ganzen Stoff der Einheit ab, nichts Prüfungsrelevantes fehlt.' },
  formeln: { name: 'Formelsammlung', kurz: 'Alle Formeln der Woche auf einen Blick', titel: 'Formelsammlung der letzten Einheit', icon: 'M17 5H7l6 7-6 7h10',
    auftrag: 'Eine geordnete Formelsammlung der Einheit, dazu frühere Formeln, die man hier braucht. Je Thema eine ###-Überschrift und darunter zu jeder Formel: der Name **fett** in eigener Zeile, die Formel abgesetzt, dann in einer Zeile, was die Zeichen bedeuten, in einem Satz, wann man sie braucht, und ein Zahlenbeispiel in einer Zeile. Pro Thema höchstens zwei Sätze Fließtext zum Zusammenhang; abweichend von der Formelregel oben reicht diese knappe Form. Hat die Einheit kaum Formeln, sammelst du ebenso die zentralen Definitionen, Regeln, Modelle oder Schemata, je mit kurzem Beispiel.' },
};
const fassungAuftrag = w => `FASSUNG DIESER AUSGABE. Sie betrifft nur, wie der Abschnitt „Zusammenfassung der letzten Einheit“ geschrieben ist; Abschnitte, Reihenfolge und der JSON-Block bleiben wie oben.
Niveau ${NIVEAUS[w.niveau].name}: ${NIVEAUS[w.niveau].auftrag}
Form ${FORMEN[w.form].name}: ${FORMEN[w.form].auftrag}${w.form === 'formeln' ? (w.niveau === 'ultra' ? ' Der Abschnitt „Formeln Schritt für Schritt“ entfällt; andere Schreibweisen und das Umstellen stehen knapp direkt bei jeder Formel.' : '')
  : ' ' + (w.form === 'balanced' ? DOSIS_BALANCED : DOSIS) + (w.niveau === 'ultra' ? ' Alle weiteren Formeln gehören in „Formeln Schritt für Schritt“.' : '')}${w.form === 'fragen' || w.form === 'formeln' ? '' : '\n' + CHECK}`;
const wochenAuftrag = (pstest, wahl) => `Schritt 2: Schreibe die Wochenausgabe in Markdown mit genau diesen Abschnitten. Trenne dabei streng:
- Die ersten fünf Abschnitte enthalten NUR, was sich von Woche zu Woche ändert: Inhalte der Folien, die konkreten nächsten Einheiten, aktuelle Aufgaben, Tests und Fristen.
- Was das ganze Semester gleich bleibt (regelmäßige Zeiten und Räume, Lehrende, Leistungsbeurteilung, Anwesenheit, Abgabeformat, KI-Regeln, Literatur), steht NUR im Abschnitt Stammdaten und wird in den anderen Abschnitten nicht wiederholt.

## Auf einen Blick
3–5 Stichpunkte: was zuletzt dran war, was als Nächstes kommt, was bis wann fällig ist.

## Zusammenfassung der letzten Einheit
Nur der Stoff aus den Folien und PS-Unterlagen der letzten Einheit, gegliedert mit ### Zwischenüberschriften. Ganz oben, vor der ersten ###-Überschrift, steht **Das Wichtigste:** mit 2–4 Stichpunkten: die Kernaussagen, die man nach dieser Einheit können muss. Beispiele aus den Folien übernehmen. Keine Organisation. Hat noch keine Einheit stattgefunden, fasse die inhaltliche Einführung zusammen.
So schreibst du sie:
- Relevanz: Gewichte nach dem, was in Prüfung, PS-Test und Onlinetests verlangt wird (Leistungsbeurteilung, bisherige Tests, PS-Aufgaben, was die Folien betonen). Wichtiges ausführlich, Nebensächliches in einem Satz, Folien-Füllstoff (Gliederung, Lernziele, Wiederholungen, Anekdoten, Literatur) gar nicht.
- Einfach in der Sprache, genau in der Sache: kurze Sätze, ein Gedanke pro Absatz, jeder Fachbegriff beim ersten Auftreten in einem Halbsatz erklärt. Vereinfache nie den Inhalt: Voraussetzungen, Ausnahmen, Vorzeichen, Einheiten und Fallunterscheidungen bleiben drin. Brauchst du ein vereinfachtes Bild, sag dazu, was es weglässt („genau genommen gilt das nur, wenn …“).
- Lerneinheiten statt Textblock: Jeder ###-Teil behandelt genau einen Gedanken und ist in zwei Minuten gelesen; lieber sechs kurze Teile als drei lange. Ein Absatz hat höchstens drei Sätze. Nach der Erklärung kommt etwas zum Anfassen: ein Beispiel mit Zahlen, ein Schaubild oder eine Gegenüberstellung als Tabelle.
- Kein Fülltext: keine Einleitungs-, Überleitungs- und Schlusssätze („In diesem Teil geht es um“, „Zusammenfassend lässt sich sagen“, „Es ist wichtig zu beachten“), nichts zweimal in anderen Worten, keine Aufzählung aus drei Eigenschaften als Stilmittel. Jeder Satz bringt etwas Neues, das man für Prüfung oder Verständnis braucht.
- Schaubilder gehören dazu wie die Beispiele: Jeder ###-Teil, der eine Kurve, einen Verlauf, eine Verschiebung, eine Fläche, ein Gleichgewicht oder den Vergleich zweier Verläufe beschreibt, zeigt das als Schaubild (Regeln dazu unten). In Fächern, die rechnen oder mit Modellen arbeiten, hat fast jede Einheit mehrere, eine Zusammenfassung ohne Schaubild ist dort die Ausnahme.
- Quelle: Direkt unter jeder ###-Überschrift steht in einer eigenen Zeile *Quelle: Dateiname, S. 4–7*, also der Dateiname ohne Ordner und die Seiten, auf denen der Teil beruht, laut den Marken [Seite N] in den Unterlagen (bei Marken [Folie N] schreibst du „Folie 4–7“). Haben die Unterlagen keine solchen Marken, steht nur der Dateiname da.
- Aufgabenbezug: Wird der Stoff eines ###-Teils in einer PS-Aufgabe, einem Onlinetest, einem Übungsblatt oder einer Altklausur aus den Unterlagen verlangt, endet der Teil mit einer eigenen Zeile *Gefragt in: PS-Blatt 4, Aufgabe 2; Onlinetest 3* (genau so benannt wie in den Unterlagen, nur was dort wirklich steht). Gibt es keine solche Aufgabe, fehlt die Zeile.
- Formeln: Kurze Formeln stehen im Satz. Eine Matrix, eine mehrzeilige Rechnung und eine Formel, die länger als etwa ein Drittel der Zeile ist (etwa mit mehreren Indizes, Brüchen oder Summen), steht abgesetzt zwischen \\[ und \\] in einer eigenen Zeile, auch in Stichpunkten, damit sie nicht mitten im Satz umbricht.

## Nächstes Proseminar
Datum, Thema, was man dafür wissen und vorbereiten muss, Aufgaben und Abgaben dieser Einheit mit Frist.
Die Onlinetests gehören hierher, denn das PS bespricht sie: Name, Thema und Bearbeitungszeitraum des laufenden bzw. nächsten Onlinetests, welche Aufgabentypen darin vorkommen und was man dafür können muss. Vorgerechnet wird im nächsten Abschnitt.

## Übungsaufgaben
4–8 Aufgaben zur Vorbereitung auf das nächste PS, jede genau in dieser Form:
### Quelle · kurzer Titel
Vollständige Aufgabenstellung mit allen Zahlen, bei Auswahlfragen mit den Antwortmöglichkeiten.
#### Lösung
Lösungsweg Schritt für Schritt (Ansatz, Formel, Rechnung) und das Ergebnis **fett**.
Nimm die Aufgaben in dieser Reihenfolge:
1. Fragen abgelaufener Onlinetests mit den Originalzahlen (Quelle „Onlinetest N“, Lösung laut OLAT). War die eigene Antwort falsch, zeig in der Lösung, wo der Fehler lag.
2. Fragen laufender Onlinetests ohne Punkte (Max. 0 Punkte, etwa PS-Aufgaben) vollständig.
3. Zu jeder Frage eines laufenden bewerteten Onlinetests mit Punkten eine gleichartige Aufgabe mit anderen Zahlen (Quelle „Übung zu Onlinetest N“). Die Originalaufgabe rechnest du nie vor, solange der Test läuft.
4. Selbsttest-Fragen zum aktuellen Stoff (Quelle „Selbsttest …“).
Gibt es keine Tests, bilde Aufgaben im Stil der PS-Unterlagen (Quelle „Übung“).

## Nächste Vorlesung
Datum, Thema und was man vorher lesen oder tun sollte. Liegen die Folien schon in OLAT, gib einen kurzen inhaltlichen Ausblick.

## Stammdaten
Knappe Stichpunkte aus Syllabus und organisatorischen Unterlagen, genau mit diesen Unterüberschriften:
### Termine und Orte
Regelmäßige Zeiten, Räume, Lehrende der VO und des PS.
### Leistungsbeurteilung
Teilleistungen mit Gewichtung, Punkte bzw. Notenschlüssel, Prüfungstermine.
### Regeln
Anwesenheit, Abgabeform und -weg, Fehlversuche, Nutzung von KI.
### Material und Kontakt
Literatur, OLAT-Bereiche, Kontakt und Sprechstunden.
Steht zu einer Unterüberschrift nichts in den Unterlagen, schreib „Nicht angegeben.“

Schritt 3: Ganz am Ende genau ein Codeblock \`\`\`json mit diesem Aufbau:
{"schlagzeile": "Zeitungsschlagzeile zur letzten Einheit, höchstens 60 Zeichen",
 "quellen": ["Dateinamen der Unterlagen, auf denen die fünf Wochenabschnitte beruhen"],
 "termine": [{"datum": "JJJJ-MM-TT", "zeit": "HH:MM oder null", "art": "VO, PS, Abgabe, Test oder Sonstiges", "code": "kurzer Code wie VO 05 oder PS EH3", "titel": "worum es geht", "ort": "Raum oder null", "info": "2–4 Sätze laut Unterlagen: was genau ansteht oder abzugeben ist (Thema, Umfang, Form, Abgabeweg, erlaubte Hilfsmittel) und wie man sich vorbereitet"}],
 "begriffe": [{"begriff": "...", "definition": "präzise, 1–2 Sätze"}],
 "pruefungen": [{"datum": "JJJJ-MM-TT", "zeit": "HH:MM oder null", "titel": "kurz, etwa VO-Prüfung, PS-Klausur, Zwischentest 2"}],
 "todo": ["was bis zur nächsten Einheit konkret zu tun ist, je ein kurzer Satz mit dem Verb vorn und allen Angaben (welche Folien, welche Aufgabe, welche Abgabe bis wann)"],
 "erwartung": {"was": "die nächste Leistung, die zählt, etwa PS-Test am Ende von PS 4, Onlinetest 3 oder Abgabe Case Study", "datum": "JJJJ-MM-TT oder null", "stoff": ["Themen, die drankommen"], "aufgaben": ["Aufgabentypen, die wahrscheinlich kommen, je ein Satz, etwa: Ableitung mit der Produktregel berechnen"], "beispiel": "eine typische Beispielaufgabe mit Zahlen, in einfacher Schreibweise"} oder null}
In "termine" stehen alle Termine der nächsten 21 Tage ab heute (Vorlesungen, Proseminare, Abgaben, Tests), aber nur solche, deren Datum in den Unterlagen steht oder sich eindeutig aus einem dort genannten festen Wochenrhythmus ergibt. Vermutete Termine gehören nicht in die Liste. Jeder Onlinetest, dessen Bearbeitungszeitraum in diese 21 Tage fällt, steht mit art "Test" und dem Ende des Zeitraums als datum und zeit darin; Beginn des Zeitraums und Anzahl der Fragen gehören ins info-Feld. In "begriffe" 10–25 prüfungsrelevante Begriffe der letzten Einheit. In "pruefungen" stehen alle Prüfungstermine des ganzen Semesters (Klausuren, Zwischentests, Endprüfungen; keine Onlinetests und keine Anmeldefristen), deren Datum in den Unterlagen steht, auch weit in der Zukunft; sonst eine leere Liste.

"todo" und "erwartung" sind die Kurzfassung für alle, die wenig Zeit haben: einfache Sprache, konkret, ohne Fachjargon. In "todo" stehen 3 bis 7 Dinge, die bis zur nächsten Einheit zu tun sind, das Dringendste zuerst. In "erwartung" steht die nächste bewertete Leistung in diesem Fach${pstest ? ' (hier meist der PS-Test am Ende der nächsten PS-Einheit, außer der Syllabus nennt für sie keinen)' : ''} und was darin am wahrscheinlichsten verlangt wird, gestützt auf Syllabus, bisherige Tests und PS-Unterlagen; gibt es in den nächsten 21 Tagen keine, ist "erwartung" null.
${pstest ? `
Wichtig für dieses Fach: Am Ende jeder PS-Einheit wird ein kurzer PS-Test geschrieben, außer in Einheiten, für die der Syllabus keinen Test nennt (etwa Repetitorium oder Präsentationen), über den Stoff der letzten Vorlesung vor dem PS und den Stoff des PS selbst. Schreib im Abschnitt Nächstes Proseminar ausdrücklich, was im PS-Test am Ende der nächsten PS-Einheit wahrscheinlich drankommt, und richte die Übungsaufgaben darauf aus.
` : ''}
Formeln setzt du in LaTeX: im Fließtext zwischen \\( und \\), abgesetzt zwischen \\[ und \\]. In den JSON-Feldern stehen keine LaTeX-Formeln, sondern einfache Schreibweise wie x², a/b oder √x.
${FORMEL_REGEL}
${BILD_REGEL} Auch die Lösung einer Übungsaufgabe darf eines haben.

Schreib sachlich wie eine Zeitung, ohne Ich-Form und ohne Bemerkungen über dich selbst. Stütze dich nur auf die Unterlagen. Steht etwas nicht darin oder ist der Terminplan unklar, schreib das ehrlich, statt zu raten.${wahl.niveau === 'ultra' ? '\n\n' + ULTRA : ''}

${fassungAuftrag(wahl)}`;
