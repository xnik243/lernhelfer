// Changelog und Arbeitszeit. Lädt die Seite erst beim Öffnen (nachladen in beta/app.html)
// Changelog: wie die App entstanden ist. Von Hand gepflegt (nicht aus git erzeugt), damit Internes nicht hineinrutscht.
// Je Tag: k = Zusammenfassung [Uhrzeit, Titel, Text, 1 = Überlegung sonst 0, Aufwand 1–4, optional [„Was dahinter steckt“ …]],
// t = jede Änderung im Code [Uhrzeit, Text]. Neue Tage unten anhängen.
const CHANGELOG = [
  { d: '2026-10-14', phase: 'Die Idee und das Grundgerüst', k: [
    ['10:41', 'Der erste Stand', 'Die Idee: Aus den Unterlagen in OLAT soll jede Woche automatisch das Wichtigste pro Fach entstehen. Der erste Stand konnte Dateien aus OLAT abrufen und lief auf iPad und PC.', 0, 4, [
      'Anmeldung bei OLAT: Die Uni-Anmeldung mit Authenticator lässt sich nicht einfach von einem Programm erledigen. Darum öffnet das PC-Programm einen echten Browser, merkt sich die Sitzung und fragt nur nach, wenn sie abläuft.',
      'Ordner lesen: OLAT zeigt Dateien seitenweise, Einzeldateien und leere Ordner sehen jeweils anders aus. Das Programm muss alle Fälle erkennen, sonst fehlen Folien.',
      'Folien zu Text: PDF, PowerPoint und Word werden in reinen Text umgewandelt, damit das Modell sie lesen kann.',
      'Privat speichern: Die Unterlagen liegen in einem eigenen, privaten Speicher, den die App direkt liest.',
      'Die eigentliche Aufgabe: Aus Syllabus, Folien und heutigem Datum muss die KI ableiten, welche Einheit zuletzt war und was als Nächstes kommt.',
      'Von Anfang an mit Tests für das PC-Programm.']],
    ['11:48', 'Für wen baue ich das eigentlich?', 'Bevor es weiterging, habe ich ein Produktprofil und ein Designsystem aufgeschrieben: wer die App nutzt (1. Semester WiWi in Innsbruck), wann und wo gelernt wird und warum ein normaler KI-Chat das nicht kann. Er kennt weder OLAT noch den Terminplan im Syllabus.', 1, 2],
    ['13:52', '„Diese Woche“ und Stammdaten getrennt', 'Die Ausgabe trennt, was aus den Folien der letzten Einheit kommt, von dem, was das ganze Semester gilt. Dazu Formeln als MathML und Termine mit Details.', 0, 2],
    ['19:06', 'Übungen, Fragen und Kalender', 'Übungsaufgaben, ein Chat nur zu den Unterlagen des Fachs, ein Kalender und die ersten Englisch-Werkzeuge. Am Abend kamen ein Einrichten-Assistent, die QR-Verbindung zwischen Geräten und eine Anleitung dazu.', 0, 3],
    ['21:28', 'Ruhiges Werkzeug statt Zeitung', 'Das erste Design war eine lachsrosa Wirtschaftszeitung. Für den täglichen Gebrauch habe ich es neu gedacht: ruhige App mit Seitenleiste am Computer, Leiste unten am Handy und Königsblau als einziger Akzentfarbe.', 1, 3, [
      'Die ganze App neu aufgebaut, nicht nur umgefärbt: Seitenleiste ab 900 px Breite, darunter eine Leiste unten wie bei iPhone-Apps.',
      'Wenige Farbtöne; Königsblau nur für Handlung, Auswahl und Zustand, jedes Fach mit eigener Farbe nur zum Wiedererkennen.',
      'Gelesen wird in einer Serifenschrift, bedient in einer serifenlosen.',
      'Nach den Web-Richtlinien von Vercel: sichtbarer Fokus, Fehler direkt am Feld, Rückfragen, saubere Überschriften, sichere Bereiche am iPhone.']],
    ['23:36', 'Vorlesungen nacharbeiten', 'Auch für vergangene Vorlesungen lässt sich eine Ausgabe zum damaligen Stand erstellen.', 0, 1]], t: [
    ['10:41', 'Erste Fassung: App für iPad und PC, Abruf der Unterlagen aus OLAT'],
    ['10:48', 'OLAT-Abruf: 250 Einträge je Seite, Einzeldateien und leere Ordner richtig erkennen'],
    ['10:55', 'Privaten Datenspeicher bei GitHub vorbereitet'],
    ['11:48', 'Design im Stil eines Wirtschaftsteils: Fach wählen, Wochenausgabe pro Fach'],
    ['13:19', 'Formeln als MathML, Termin-Details, Kosten je Ausgabe, Laufband'],
    ['13:24', 'Meldungen mit gleichmäßigem Rahmen statt farbiger Kopflinie'],
    ['13:52', 'Ausgabe trennt „Diese Woche“ (aus den Folien) von den Stammdaten des Semesters'],
    ['14:02', 'Abgeschnittene Antwort des Modells: einmal automatisch mit mehr Denkzeit neu erstellen'],
    ['14:06', 'Quellenzeile ohne Doppelte, Neuerstellung in der Meta-Zeile vermerkt'],
    ['18:07', 'Onlinetests: Thema und Bearbeitungszeitraum aus OLAT'],
    ['19:06', 'Übungsaufgaben, Fragen zur Ausgabe, Kalender, Word Power'],
    ['19:11', 'Lange Formeln scrollen im Text, statt die Seite zu verbreitern'],
    ['19:13', 'Word Power: Vorschaubild erst mit echter Bildquelle'],
    ['19:40', 'Abgleich ohne git über die GitHub-API, Kurse selbst finden, Installer für Windows'],
    ['19:59', 'Einrichten-Assistent mit OpenRouter-Login, QR-Verbindung, PC-Installer, Anleitung'],
    ['20:00', 'Lokale Zustandsdateien des Abgleichs vom Repo ausgeschlossen'],
    ['20:04', 'Anleitung: Hinweis-Kasten wie die übrigen Felder'],
    ['21:28', 'Neues UI: Seitenleiste bzw. Leiste unten, Königsblau als einziger Akzent, Heute-Seite, Sprungleiste; Fokus, Fehler am Feld und sichere Bereiche nach den Vercel-Richtlinien'],
    ['23:26', 'Kalender nur aus dem Stundenplan, Heute mit Woche und KI-Chat'],
    ['23:29', 'Fachmarke als kleines Quadrat, Kalenderdateien mit Namen der Lehrveranstaltung'],
    ['23:36', 'Frühere Vorlesungen nacharbeiten: Ausgabe zum Stichtag einer vergangenen VO'],
    ['23:41', 'Kalender: vergangene Einheit öffnet ihre Zusammenfassung; kein „false“ über leeren Chats']] },
  { d: '2026-10-15', phase: 'Eigener Server, mehr Werkzeuge', k: [
    ['07:40', 'Von 15 auf 3 Minuten', 'Eine Wochenausgabe brauchte 9 bis 18 Minuten. Mit einem anderen Modell und gestreamter Antwort samt Fortschrittsanzeige sind es jetzt gut 3.', 0, 2],
    ['10:32', 'Vortrag analysieren', 'Aufnahme rein, Transkript mit jedem „äh“ raus, dazu Befunde mit Zeitstempel und konkrete Tipps.', 0, 4, [
      'Nur ein Modell (Gemini) hört genau genug hin, um jedes „äh“ stehen zu lassen. Es nimmt aber höchstens 20 MB pro Anfrage.',
      'Darum schneidet die App die Tonspur selbst aus dem Video, ohne das Video zu laden, und schickt sie in Teilen von höchstens 5 Minuten.',
      'Ein 4-GB-Video vom iPad kostet so nur ein paar Megabyte Upload.',
      'Bei iPhone-Videos steht das Inhaltsverzeichnis der Datei oft ganz am Ende. Auch das muss die App finden.',
      'Aus dem Transkript entstehen Note, Kennzahlen, Befunde mit Zeitstempel und Tipps.']],
    ['12:17', 'Eigener Server', 'Bisher brauchte jede Person eigene Schlüssel und einen eigenen Speicher bei GitHub. Für Kommiliton:innen ist das zu viel Aufwand, darum gibt es jetzt einen eigenen Server mit Konten.', 1, 4, [
      'Konten mit Anmeldung und Sitzungen statt eigener Schlüssel für jede Person.',
      'Speicher je Konto auf dem Server, mit demselben Aufbau wie vorher bei GitHub, damit die App beides kann.',
      'KI-Anfragen laufen über den Server, mit einem Kontingent je Konto.',
      'Die Fassung mit eigenen Schlüsseln läuft weiter; was nur in einer Fassung gilt, ist im Code markiert.']],
    ['19:25', 'Lernen für die Prüfung', 'Karteikarten, Prüfungs-Countdown mit Lernplan, Probeklausur, Schwächen-Training, Lernskript und eine Podcast-Fassung.', 0, 3],
    ['22:18', 'Vortrag mit Maßstab', 'Die Bewertung richtet sich nach anerkannten Rastern: Sprachniveau nach GER, Präsentation nach der VALUE-Rubrik, dazu eine Selbstreflexion zum Abgleich.', 0, 2]], t: [
    ['07:40', 'Ausgaben in gut 3 statt 9–18 Minuten, gestreamt mit Fortschritt'],
    ['10:32', 'Vortrag analysieren: Transkript mit jedem „äh“, Befunde mit Zeitstempel, Note und Tipps'],
    ['12:17', 'Eigener Server mit Konten'],
    ['17:58', 'Word-Power-Vorlage für alle'],
    ['18:46', 'Ausführlichere Fassung der Wochenausgabe, Notentracker'],
    ['18:56', 'Knopf fürs PC-Programm: Startdatei mit allem Nötigen statt „undefined“'],
    ['19:25', 'Karteikarten, Prüfungs-Countdown mit Lernplan, PDF, Podcast, Probeklausur, Schwächen-Training, Lernskript'],
    ['22:18', 'Vortrag: Selbstreflexion mit Abgleich, Sprachniveau nach GER, Präsentation nach VALUE-Rubrik, eigener Stil für die KI']] },
  { d: '2026-10-16', k: [
    ['03:48', 'Mac, iPad und klare Grenzen', 'Abgleich auch am Mac, Unterlagen selbst hochladen für alle ohne Computer, Daten-Export und Fehler melden. Dazu ein Abschnitt, was der Lernhelfer ist und was ausdrücklich nicht.', 0, 3],
    ['14:13', 'Skizze auf Punktraster', 'Eine neue Startseite mit gezeichnetem Schriftzug. Eine halbe Stunde später wurde der Skizzen-Stil das Design der ganzen App; das alte bleibt in den Einstellungen wählbar.', 0, 3, [
      'Rahmen, Unterstreichungen, Kreise und Häkchen sind gezeichnete Formen, die sich jeder Größe anpassen.',
      'Leicht ungleiche Ecken: Es soll nach Hand aussehen, aber nicht nach Comic.',
      'Der Schriftzug „Lernhelfer“ ist Buchstabe für Buchstabe als Linien gezeichnet.',
      'Alles gibt es zweimal: hell auf Papier und dunkel in Graphit.']],
    ['14:38', 'Updates ohne Ausfall', 'Der Server holt neue Versionen selbst alle 5 Minuten und fällt bei einem Fehler auf den alten Stand zurück.', 0, 2],
    ['15:06', 'Dunkler Modus', 'Hell bleibt Standard. Dunkel ist bewusst kein Schwarz mit Neon, sondern ruhiges Graphit mit Elfenbein und Champagner.', 0, 2]], t: [
    ['01:35', 'Stil-Feld erst nach dem Einrichten zeigen'],
    ['03:48', 'Mac und iPad: Abgleich am Mac, Unterlagen hochladen; „Was der Lernhelfer ist und was nicht“; Daten-Export, Fehler melden'],
    ['14:13', 'Startseite: Skizze auf Punktraster mit gezeichnetem Schriftzug; die App liegt unter /app'],
    ['14:34', 'Skizzen-Fassung der App als Versuch: Punktraster, gezeichnete Rahmen, dunkel als Tafel'],
    ['14:38', 'Server holt Updates alle 5 Minuten, mit Rückfall auf den alten Stand'],
    ['14:46', 'Skizze wird Standard, das alte Design bleibt wählbar'],
    ['14:47', 'Angemeldet führt „Anmelden“ gleich zur eigenen Woche'],
    ['15:06', 'Hell als Standard, Schalter „Dunkler Modus“; Dunkel als Graphit mit Elfenbein und Champagner'],
    ['15:06', 'Hauptknöpfe mit gezeichnetem blauen Rahmen'],
    ['15:27', 'Nach dem Wechsel zum Server alle Fächer neu hochladen'],
    ['15:29', 'Vortrag: Inhalt, Logik und Belege nur auf Wunsch prüfen']] },
  { d: '2026-10-17', k: [
    ['18:09', 'Fairere Vortragsbewertung', 'Die Bewertung der Vorträge habe ich nachjustiert, damit sie fairer ausfällt.', 0, 1]], t: [
    ['18:09', 'Fairere Vortragsbewertung']] },
  { d: '2026-10-20', phase: 'Rücksicht, Datenschutz, Arena', k: [
    ['17:04', 'OLAT schonen', 'Der Abgleich soll sich wie ein Mensch verhalten, nicht wie ein Crawler: seltener, nur tagsüber und mit Pausen zwischen den Seiten.', 1, 2],
    ['17:04', 'Arena und Videos', 'Die Arena zum gemeinsamen Lernen, dazu Lernvideos, Formel-Erklärungen und GER-Karten.', 0, 3],
    ['17:29', 'Datenschutz', 'Kein Training mit KI-Anfragen, Bibliotheken liefert der Lernhelfer selbst aus statt über fremde Server, und die Arena steckt im Daten-Export.', 0, 2]], t: [
    ['17:04', 'Arena, Videos, Formel-Erklärung, GER-Karten; OLAT-Abgleich schonender'],
    ['17:21', 'Rechtstexte überarbeitet'],
    ['17:29', 'Datenschutz: Arena im Export, kein Training bei KI-Anfragen, Bibliotheken selbst ausgeliefert']] },
  { d: '2026-10-22', k: [
    ['10:26', 'Startseite für Neue', 'Wer neu ist, sieht zuerst den einen nächsten Schritt und in drei Sätzen, wie alles läuft.', 0, 1],
    ['12:35', '„Ist das Programm sicher?“', 'Ein eigener Kasten erklärt, was das PC-Programm tut und was nicht. Python wird beim Einrichten per Prüfsumme kontrolliert.', 0, 1],
    ['18:42', 'Fassung je Fach', 'Niveau und Form der Wochenausgabe lassen sich pro Fach wählen. Die Prompts habe ich gegen Formelflut und falsche Vereinfachungen geschärft, „Das Wichtigste“ steht oben.', 0, 2],
    ['19:28', 'Arena mit Wertung', 'Wertung über den Server, Serien und Wochenpreise. Word Power bekommt Glossar, Trainer, Time Log und Feedback zur Reflection.', 0, 3],
    ['23:39', 'E-Mail-Bestätigung', 'KI und Arena gibt es erst mit bestätigter E-Mail-Adresse.', 0, 2]], t: [
    ['10:26', 'Startseite für Neue'],
    ['10:50', 'Anleitung aufgeräumt, Programm-Knopf ganz oben'],
    ['11:03', 'Vorschau mit Beispieldaten, Mac-Befehl mit Kopieren-Knopf auch am iPad'],
    ['12:35', 'Fächer anderer Studien ohne Füllwörter, Kasten „Ist das Programm sicher?“, Prüfsumme für Python am PC'],
    ['18:09', 'Windows: Anleitung zum Start der PC-Datei angepasst'],
    ['18:42', 'Fassung je Fach wählbar (Niveau und Form), Prompts gegen Formelflut und falsche Vereinfachung, „Das Wichtigste“ oben'],
    ['19:28', 'Arena mit Server-Wertung, Serie und Wochenpreisen; Word Power mit Glossar, Trainer, Time Log und Reflection-Feedback; Word Partnerships im Vortrag; Mehr-Menü am Handy'],
    ['19:45', 'Form „Balanced“ in der Fassung'],
    ['19:51', 'Arena: Spitzname verschwindet beim Löschen des Kontos auch aus der Gewinnerliste'],
    ['23:39', 'KI und Arena erst nach bestätigter E-Mail']] },
  { d: '2026-10-23', k: [
    ['00:16', 'Wochenpreise für die Uni', 'Wochenpreise der Arena gibt es nur für Konten mit einer Adresse der Uni Innsbruck.', 0, 1]], t: [
    ['00:16', 'Arena: Wochenpreise nur für Konten mit Adresse der Uni Innsbruck']] },
  { d: '2026-10-24', k: [
    ['16:01', 'Fächer aufteilen', 'Vorlesung und Proseminar lassen sich in zwei Fächer trennen und wieder zusammenführen. Stundenplan und Tests ziehen mit, und die KI weiß, welcher Teil wo liegt.', 0, 3, [
      'Welcher Teil ein Ordner ist, steht vorn im Ordnernamen (VO, PS …). Daran hängt alles Weitere.',
      'Stundenplan, Tests und Termine müssen dem richtigen Teil folgen.',
      'Die KI erfährt, welcher Teil in welchem Fach liegt, und verweist sonst aufs andere Fach.',
      'Jeder Schritt lässt sich zurücknehmen.']],
    ['16:48', 'Fehler statt Null', 'Laden Unterlagen nicht, steht jetzt ein Fehler da statt „0 Dateien“.', 0, 1]], t: [
    ['16:01', 'Fächer aufteilen und zusammenlegen (VO und PS getrennt), Stundenplan und Tests folgen'],
    ['16:17', 'Klare Knöpfe „Eigenes Fach“ und „Zurück zu …“'],
    ['16:48', 'Unterlagen: nach dem Neuladen 0 Dateien je Fach behoben, Ladefehler sichtbar'],
    ['16:59', 'Aufgeteiltes Fach zeigt abgegebene Teile; die KI erfährt, welcher Teil wo liegt']] },
  { d: '2026-10-26', k: [
    ['18:37', 'Word Power in Word-Optik', 'Eine zweite Fassung sieht aus wie die Word-Vorlage, dazu eine Kurzfassung mit Vorschaubild des Talks.', 0, 2]], t: [
    ['18:37', 'Word Power: zweite Fassung wie die Word-Vorlage, Kurzfassung mit Vorschaubild; Vorschaubilder für Videos']] },
  { d: '2026-11-12', phase: 'Schaubilder und eine Lernwelt', k: [
    ['00:44', 'Schaubilder und Lerneinheiten', 'Die KI kann Funktionsgraphen zeichnen. Weil die Sicherheitsregeln der App kein eval erlauben, rechnet ein eigener kleiner Formel-Parser die Kurven. Jeder Abschnitt der Zusammenfassung lässt sich aufklappen und mit einer Check-Frage abhaken.', 0, 3, [
      'Die KI beschreibt eine Kurve als Formel, die App zeichnet sie.',
      'Die Sicherheitsregeln der App verbieten eval. Darum gibt es einen eigenen kleinen Formel-Rechner, der auch 2x und 3(x+1) ohne Malzeichen versteht.',
      'Polstellen dürfen den Ausschnitt nicht sprengen, Achsen bekommen runde Schritte (1, 2 oder 5 mal eine Zehnerpotenz).',
      'Jeder Abschnitt der Zusammenfassung wird eine Lerneinheit zum Abhaken; der Stand bleibt auf dem Gerät.']],
    ['16:29', 'Saubere Brüche', 'Schreibt die KI a/b in eine Formel, wird daraus ein echter Bruch, außer bei Einheiten wie km/h.', 0, 2],
    ['21:50', 'Lernhof', 'Ein kleines Spiel: Lernen bringt Fortschritt auf dem eigenen Hof. Am selben Abend kamen Hof-Stufen, Wochenaufträge, ein Sammelalbum und Tiere dazu.', 0, 3]], t: [
    ['00:44', 'Schaubilder aus Formeln (eigener Parser, kein eval), Lerneinheiten zum Abhaken mit Check-Frage'],
    ['00:52', 'Schaubilder: Rand so breit wie die längste Zahl'],
    ['07:01', 'Kleine Textlinks bekommen eine greifbare Tipphöhe'],
    ['07:26', 'Lernspalte erst daneben, wenn genug Platz ist'],
    ['16:29', 'Brüche in Formeln, Quellenmarken in der Ausgabe'],
    ['21:50', 'Lernhof unter /game'],
    ['22:05', 'Lernhof: Farben, Sprüche, Hofbesuch'],
    ['22:16', 'Lernhof: Hof-Stufen, Wochenaufträge, Sammelalbum'],
    ['22:23', 'Lernhof: Tiere, Dekoration, Dorfspende']] },
  { d: '2026-11-13', k: [
    ['03:20', 'Check-Fragen mit KI-Prüfung', 'Antworten auf Check-Fragen prüft eine KI und sagt, was noch fehlt.', 0, 2],
    ['16:00', 'Plan für Campus', 'Bevor ich die 3D-Lernwelt gebaut habe, habe ich sie in 13 Kapiteln durchgeplant: Kreislauf, Währung, Handel, Zusammenspielen, Schutz vor Schummeln, Bauabschnitte, Risiken und offene Entscheidungen.', 1, 2],
    ['21:45', 'Campus angebunden', 'Die Lernwelt Campus ist mit dem Lernhelfer verbunden: Wer lernt, verdient dort Taler.', 0, 2]], t: [
    ['02:27', 'Lernhof: Effekte, Töne, Tagesrückblick'],
    ['03:20', 'Check-Fragen mit KI-Prüfung, Arena mit Reitern, Lernhof mit Fächerwahl'],
    ['21:45', 'Campus mit dem Lernhelfer verbunden']] },
  { d: '2026-11-14', k: [
    ['23:43', 'Campus, Phasen 16 bis 20', 'Inventar, Truhen, Kampf, Ackerbau, Koop und ein Questbuch.', 0, 4, [
      'Eine 3D-Welt aus Blöcken, geschrieben in Rust und als WebAssembly im Browser, Grafik über WebGPU bzw. WebGL 2.',
      'Ein eigener Spielserver in Rust. Er entscheidet alles (Taler, Rechte, Reichweite), der Browser zeigt nur an.',
      'Die Welt kommt in Stücken von 16 × 16 × 64 Blöcken; geladen wird nur, was in Sichtweite ist.',
      'Ziel: 60 Bilder pro Sekunde auf dem iPad und 50 Spieler gleichzeitig, auf einem kleinen Server mit 2 Kernen und 2 GB Speicher.',
      'Allein Campus hat heute rund 31.000 Zeilen Code.']]], t: [
    ['23:43', 'Campus: Phasen 16–20 (Inventar, Truhen, Kampf, Ackerbau, Koop, Questbuch)']] },
  { d: '2026-11-16', k: [
    ['00:27', 'Campus, Phasen 21 bis 25', 'Musik, Wetter, Kino und Foto, Architekt, Katakomben und ein Lern-Duell gegeneinander.', 0, 4],
    ['15:29', 'Neue Grafik', 'Ein eigener Shader gegen Flimmern, Möbel aus Teilblöcken und eingerichtete Gebäude.', 0, 3],
    ['17:59', 'Lern-Duell mit Köpfchen', 'Das Duell fragt Verständnis und Logik statt Rechenaufgaben und kennt die Themen aus dem Lernhelfer.', 0, 2]], t: [
    ['00:27', 'Campus: Phasen 21–25 (Musik, Wetter, Kino und Foto, Architekt, Lern-Duell, Katakomben)'],
    ['15:29', 'Campus: Shader gegen Flimmern, Möbel aus Teilblöcken, eingerichtete Gebäude, Weltversion 3'],
    ['15:30', 'Katakomben-Balken per transform statt width'],
    ['16:16', 'Campus: Menü-Gruppen, Wetter-Regler, Lern-Duell mit Lernhelfer-Themen'],
    ['16:40', 'Lern-Duell: Fächer ausklappbar, Allgemeinwissen, KI-Fragen vorab'],
    ['16:40', 'Weiterlernen-Karten und Arena-Knöpfe im Lernhelfer-Design'],
    ['17:00', 'Duell-Wahl scrollbar, KI-Vorabfragen bis 35 s'],
    ['17:48', 'Lern-Duell wartet mit Live-Stand auf die KI-Fragen'],
    ['17:59', 'Lern-Duell fragt Verständnis und Logik statt Rechenaufgaben'],
    ['20:51', 'Campus: Foto-Modus mit freiem Mauszeiger']] },
  { d: '2026-11-17', phase: 'Sicherheit und Feinschliff', k: [
    ['19:51', 'Talks vergleichen', 'In Word Power lassen sich mehrere Talks nebeneinander vergleichen.', 0, 1],
    ['20:21', 'Lernmethoden in der Arena', 'Energie und Stimmung wählen, die Arena schlägt eine passende Lernmethode vor; danach gibt es XP und Rückmeldung.', 0, 3]], t: [
    ['19:27', 'Word Power: Dateiname nach dem Titel des Talks'],
    ['19:51', 'Word Power: mehrere Talks nebeneinander vergleichen'],
    ['20:21', 'Arena: Lernmethoden mit Energie-Regler, Stimmungen und XP'],
    ['20:27', 'Arena-Kachel nennt die Lernmethoden'],
    ['20:49', 'Word Power: mehr Denkzeit beim Text']] },
  { d: '2026-11-18', k: [
    ['11:10', 'Noten aus OLAT', 'Bewertungen aus OLAT landen im Notentracker. Er rechnet nur zählende Punkte, also etwa die besten n von m.', 0, 2],
    ['15:30', 'Sicherheitsprüfung', 'Vor der Veröffentlichung habe ich die App mit einem ausführlichen Prüfauftrag samt Bedrohungsmodell gegenprüfen lassen, jede Fundstelle bewertet und alles in eine Fix-Liste nach Priorität sortiert.', 1, 3, [
      'Ein Prüfauftrag mit Bedrohungsmodell: Wer greift realistisch an, und was steht auf dem Spiel?',
      'Jede Fundstelle einzeln bewertet: echt, übertrieben oder schon gelöst.',
      'Daraus eine Arbeitsliste in Paketen: erst kleine echte Lücken, dann KI-Kosten, dann die Lieferkette.']],
    ['18:40', 'Fix-Liste abgearbeitet', 'Am selben Abend: signierte Updates fürs PC-Programm, feste Paketversionen, Schutz gegen Zip-Bomben und Clickjacking, stärkere Passwort-Hashes. Der Zugangsschlüssel steht nicht mehr im Terminal-Verlauf.', 0, 3, [
      'Das PC-Programm nimmt nur noch signierte Updates an.',
      'Feste Paketversionen statt „immer die neueste“.',
      'Riesige ZIP-Dateien aus OLAT (Zip-Bomben) werden nicht entpackt.',
      'Passwörter mit scrypt nach OWASP-Empfehlung; alte Hashes werden bei der nächsten Anmeldung erneuert.',
      'Die Anmeldung dauert gleich lang, ob es das Konto gibt oder nicht. So verrät sie nichts.']],
    ['20:13', 'Keine Trainingsdaten', 'KI-Modelle laufen nur bei Anbietern, die laut OpenRouter nicht mit den Eingaben trainieren.', 0, 1]], t: [
    ['11:10', 'Bewertungen aus OLAT, Notentracker rechnet nur zählende Punkte; Lernhof aus der Leiste genommen'],
    ['18:40', 'Signiertes Selbst-Update des PC-Programms, feste Paketversionen'],
    ['18:52', 'Schutz vor Zip-Bomben und Clickjacking, stärkere Passwort-Hashes (scrypt)'],
    ['20:11', 'Zugangsschlüssel nicht mehr im Befehl und damit nicht im Terminal-Verlauf'],
    ['20:13', 'KI nur bei Anbietern ohne Training mit den Eingaben']] },
  { d: '2026-11-19', k: [
    ['10:20', 'Stimme messen', 'Pausen, Tempo und Sprachmelodie misst die App selbst im Gerät. Für die Stimme gehen an die KI nur die Zahlen, nicht die Aufnahme.', 0, 3, [
      'Alle 20 Millisekunden Lautstärke und Tonhöhe, mit einem Verfahren aus der Sprachforschung (YIN, 2002).',
      'Daraus Pausen, Sprechstrecken, Melodie, Satzenden und Wechsel der Lautstärke.',
      'Zögerlaute und angenehmes Tempo je Sprache.',
      'Gerechnet wird im Gerät; an die KI gehen nur die Zahlen.']],
    ['11:11', 'Ehrliche Notenprognose', 'Eine Note wird erst hochgerechnet, wenn genug bewertet ist. 21 von 21 Onlinetest-Punkten sind keine 1, solange noch 169 Punkte fehlen.', 0, 2]], t: [
    ['10:20', 'Vortrag: Stimme im Gerät messen (Pausen, Tempo, Melodie), mehrere Sprachen'],
    ['10:40', 'Campus: neue Bilder für Figuren, Begleiter und Abzeichen'],
    ['10:46', 'PC-Programm: Unterordner und Kursnamen zuverlässiger'],
    ['10:50', 'Weiterlernen im gezeichneten Rahmen'],
    ['11:11', 'Notenprognose erst, wenn genug bewertet ist; Noten nach Lehrveranstaltung gruppiert']] },
  { d: '2026-11-23', phase: 'Thema lernen und Forum', k: [
    ['00:21', 'PC-Programm mit Gesicht', 'Logo, Fachfarben und Fortschrittsbalken in der Konsole, auch in der alten Windows-Konsole und am Mac.', 0, 2],
    ['15:57', 'Prototyp: Abgleich am Handy', 'Ein erster Versuch, OLAT auch ohne Computer abzugleichen, mit Tests, die dieselben Dateinamen wie am PC verlangen.', 0, 2],
    ['22:29', 'Sicherheitsüberblick', 'Ich habe die ganze Architektur für ein Gespräch mit IT-Fachleuten aufgeschrieben: Datenflüsse, wo welche Geheimnisse liegen und wo ich selbst Schwachstellen vermute.', 1, 2],
    ['22:35', 'Thema lernen', 'Eine Frage stellen, die Antwort kommt in Bausteinen zum Lesen, Ausprobieren und Üben, mit Schiebereglern in den Schaubildern.', 0, 3]], t: [
    ['00:21', 'PC-Programm: Logo, Fortschritt und Farben in der Konsole'],
    ['15:49', 'Konsole: Ersatzzeichen für die alte Windows-Konsole, Fachfarben, helle Mac-Terminals'],
    ['15:57', 'Prototyp: OLAT-Abgleich am Handy, mit Tests gegen das PC-Programm'],
    ['22:35', 'Thema lernen: Frage stellen, Antwort aus Bausteinen mit Reglern']] },
  { d: '2026-11-24', k: [
    ['17:43', 'Thema lernen mit Semesterbezug', 'Jedes Thema bekommt eine eigene Form und den Bezug zum Stoff des Semesters.', 0, 1],
    ['20:07', 'Forum', 'Ein klassisches Forum zum Fragen, Teilen und Mitlesen, im Stil der App.', 0, 4, [
      'Bereiche, Threads und Beiträge mit Personenkarte wie in klassischen Foren.',
      'Beiträge können Formeln und Schaubilder enthalten, genau wie die Wochenausgabe.',
      'Keine Bilder von fremden Seiten: Die würden die IP der Lesenden verraten.',
      'Volltextsuche, Lesezeichen, Erwähnungen mit @Name und Hinweise auf neue Antworten.',
      'Ruf aus Reaktionen anderer, mit Grenze pro Tag gegen Absprachen.']],
    ['20:37', 'Karteikarten teilen', 'Begriffe eines Fachs lassen sich als Kartenstapel ins Forum stellen und von anderen übernehmen.', 0, 2],
    ['22:30', 'Lernstufen', 'Ein Ring um das Profilbild zeigt, wie regelmäßig jemand lernt. Nach außen geht nur die Stufe, nicht die Zahl der Tage.', 0, 1],
    ['22:48', 'Thema lernen für alles', 'Nicht nur Uni-Stoff: Schlaf, Ernährung, Geld oder reine Neugier. Allgemeine Fragen werden nicht mehr in ein Fach umgedeutet, nur weil eine Folie dasselbe Wort enthält.', 0, 2]], t: [
    ['17:43', 'Thema lernen: eigene Form je Thema und Bezug zum Semester'],
    ['20:07', 'Forum: Bereiche, Threads, Beiträge mit Personenkarte; keine fremden Bilder'],
    ['20:22', 'Forum: Suche, Lesezeichen, Erwähnungen, Profil'],
    ['20:37', 'Karteikarten und Check-Fragen im Forum teilen'],
    ['20:40', 'Handy: größere Tippflächen, kein Zoom-Sprung bei Eingaben'],
    ['21:05', 'Reaktionen im Forum'],
    ['22:30', 'Lernstufe als Ring um den Avatar'],
    ['22:41', 'Projekt-Hinweis unten lässt sich schließen oder 7 Tage ausblenden'],
    ['22:48', 'Thema lernen: allgemeine Fragen ohne erzwungenen Fachbezug']] },
  { d: '2026-11-25', k: [
    ['07:10', 'Schlichterer Changelog', 'Weniger auf einmal: kein Zahlenbalken und keine Aufwand-Balken mehr. Farbe bleibt dort, wo sie etwas sagt: Blau markiert Überlegungen und Links.', 0, 1],
    ['08:25', 'Zwei Geräte, ein Karteikasten', 'Wer abwechselnd am Handy und am iPad lernt, verliert nichts mehr. Hat das andere Gerät inzwischen gespeichert, führt die App beide Stände zusammen: Je Karte gilt die zuletzt beantwortete. Vorher klappte ab diesem Moment kein Speichern mehr, bis man neu lud. Auch eine fertige Wochenausgabe geht dabei nicht mehr verloren.', 0, 2],
    ['08:27', 'Formeln brechen nichts mehr', 'Schreibt die KI eine Formel wie \\frac mit einfachem Backslash, war die Antwort technisch kaputt. In der Wochenausgabe fehlten dann still Termine und Begriffe, die Probeklausur brach ab. Jetzt repariert die App solche Antworten überall, wie schon bei Thema lernen.', 0, 1],
    ['08:30', 'Ein neuer Tag ist ein neuer Tag', 'Wer die App am Handy offen lässt, sah am nächsten Morgen noch gestern: falsche Fristen, falsche fällige Karten. Jetzt lädt sie beim Zurückkommen nach Mitternacht neu, außer es läuft gerade etwas oder ein angefangener Text würde verloren gehen. Und reißt bei Thema lernen die Verbindung ab, bleibt das schon Angekommene gespeichert.', 0, 1],
    ['12:55', 'PS-Tests zählen mit', 'Selbst eingetragene PS-Tests wie „PS-4b-Test“ zählen jetzt bei den PS-Test-Punkten der Lehrveranstaltung mit, vorher blieb es dort bei 0. Und das PC-Programm holt die Ergebnisse selbst: in Mathe aus den Rückgabe-Dateien unter Testergebnisse, in VWL aus den Bewertungen im Ordner PS-Tests. Was du schon eingetragen hast, wird dabei nicht doppelt gezählt.', 0, 2],
    ['13:45', 'Anonym im Forum', 'Im Forum gibt es jetzt drei anonyme Bereiche: Lehre und Prüfungen, Gesundheit und Leistung, Offen gesagt. Sie funktionieren wie das übrige Forum mit Threads, Antworten und Suche, nur steht nie ein Name dabei. Dein Beitrag geht ohne dein Konto raus und zeigt stattdessen eine anonyme Marke vor, die dein Browser vorher unkenntlich gemacht hat. So kann niemand herausfinden, von wem er ist, auch der Betreiber nicht.', 1, 3],
    ['15:05', 'Erst prüfen, dann laden', 'Viele, denen ich den Lernhelfer gezeigt habe, haben das PC-Programm nicht geladen. Verständlich: Ein Programm von einem Fremden, das an den Uni-Zugang geht, lädt man nicht einfach. Jetzt steht auf der Startseite, wer ich bin, und neben dem Knopf eine Notiz: Ein Klick öffnet ChatGPT oder Claude mit einer kritischen Frage zum Code, der ohnehin öffentlich ist.', 1, 1],
    ['18:10', 'Sicher wieder weg', 'Ein Prüfbericht zum PC-Programm fragte zu Recht: Wie bekomme ich es wieder vollständig herunter? Jetzt gibt es in der Anleitung eine Entfernen-Datei für Windows und eine Zeile fürs Terminal am Mac. Sie nehmen alles weg, auch den Hintergrundjob und den gespeicherten Uni-Login. Außerdem liegt die OLAT-Anmeldung jetzt verschlüsselt auf dem Computer, wie schon das Passwort.', 0, 2],
    ['20:00', 'Ein Fehler stoppt nicht mehr alles', 'Bei einem Kommilitonen brach der erste Abgleich am PC nach sieben Minuten ab. Der Grund lag in meinem Code: Kann das Programm eine einzelne Seite in OLAT nicht lesen, soll es das melden und weitermachen. Genau diese Meldung ist abgestürzt und hat den ganzen Abgleich mitgerissen, seit zwei Tagen bei allen, bei denen irgendwo so eine Seite war. Jetzt bleibt es bei einer Warnung, und die Unterlagen kommen trotzdem in die App.', 0, 2, [
      'Ein Name im Code hieß genauso wie die Funktion, die Fehler in verständliche Sätze übersetzt, und hat sie überschrieben. Ein neuer Test schlägt an, sobald so etwas wieder passiert.',
      'Rückgaben, deren Datei sich nicht direkt laden lässt, liest das Programm jetzt als Text der Seite, statt aufzugeben.',
      'Wer nach einem Fehler per Doppelklick neu startet, bekommt vorher die neueste Fassung, nicht erst beim nächsten automatischen Lauf.']],
    ['22:15', 'Ich merke es jetzt selbst', 'Den Fehler von vorhin hätte ich ohne das Foto eines Kommilitonen nie gesehen. Jetzt schickt das PC-Programm bei einem Absturz eine kurze Meldung an mich: welcher Fehler, an welcher Stelle im Code, welche Fassung. Keine Namen, keine Inhalte aus OLAT, keine Pfade vom Computer. In der App steht dann „Abgleich abgebrochen“, statt still der letzte gute Stand.', 1, 2, [
      'Vor jedem Commit laufen jetzt Prüfungen: beim PC-Programm ein Probelauf des ganzen Programms gegen ein nachgebautes OLAT, beim Server seine Tests, bei der App, ob sie überhaupt startet. Ist etwas rot, geht nichts live.',
      'Der Probelauf hat beim ersten Mal gleich einen Fehler in der neuen Absturzmeldung gefunden, bevor sie bei jemandem ankam. Baut man den Fehler von vorhin wieder ein, bricht er mit genau der Meldung ab, die mein Kommilitone gesehen hat.']],
    ['22:35', 'Die Mathe-PS-Punkte kommen an', 'Die Ergebnisse der Mathe-PS-Tests liegen in OLAT als Rückgabe-Dateien, die sich nur per Klick laden lassen. Das PC-Programm hatte vorher geraten, wie diese Seite aussieht, und lag falsch. Diesmal habe ich mir die echte Seite angesehen und am echten OLAT getestet: Alle sechs Rückgaben kamen mit Punkten und Datum an. Name und Matrikelnummer aus diesen Dateien bleiben am PC.', 0, 2]], t: [
    ['07:10', 'Changelog: Zahlenbalken, Aufwand-Balken und Phasen-Etiketten entfernt'],
    ['08:25', 'Karteikasten führt Stände von zwei Geräten zusammen, Wochenausgabe und Schaubilder speichern auch nach einem Konflikt'],
    ['08:27', 'KI-Antworten mit Formeln werden repariert statt verworfen (Ausgabe, Probeklausur, Prüfungen, Podcast, Noten); ein Begriff ohne Text bringt den Karteikasten nicht mehr zum Absturz'],
    ['08:30', 'Nach Mitternacht lädt die App beim Zurückkommen neu; Thema lernen speichert abgebrochene Antworten'],
    ['08:40', 'Willkommenstext nach dem Registrieren nennt, was das neue Konto wirklich bekommt'],
    ['08:40', 'Forum: Beiträge können keine eigenen Stile und Formularfelder mehr einbauen'],
    ['09:00', 'Arena: Im Sicherheits-Quiz bringen schnelle Zufallsklicks keine XP mehr; wer überlegt oder die Hälfte weiß, bekommt sie wie bisher'],
    ['09:20', 'PC-Programm: zeigt OLAT einmal keine Kurse, bleiben die bisherigen samt Testfristen (neuer Versuch am nächsten Tag); Hochladen fasst bei Netzfehlern zweimal nach, sonst neuer Versuch nach 2 statt 12 Stunden; Zustand übersteht einen Stromausfall beim Speichern'],
    ['09:35', 'PC-Programm: erkennt die OLAT-Anmeldung auch mit OLAT auf Englisch; merkt eine mitten im Lauf abgelaufene Sitzung, statt „Nichts Neues“ zu melden; speichert keine Fehlerseiten und keine halben Downloads mehr'],
    ['09:45', 'Kalender zeigt Samstag und Sonntag, wenn dort ein Termin liegt (Blocktermin, Klausur); sonst bleibt es bei Mo–Fr'],
    ['09:45', '„WS 25/26“, „Teil A/B“, „Seite 3/10“ und „24/7“ werden nicht mehr als Bruch gesetzt'],
    ['12:55', 'Noten: Einträge zählen zu einem Teil, auch wenn die Wörter getrennt stehen (PS-4b-Test → PS-Test); Bewertungen ohne Höchstpunkte nehmen sie aus dem Schema; gleichnamige eigene Einträge werden verknüpft statt doppelt gezählt'],
    ['12:55', 'PC-Programm: liest Rückgabe-Dateien aus Aufgaben-Bausteinen als Bewertung mit Datum, klappt auch Ordner mit Unterbausteinen auf und ordnet PS-Tests aus dem VO-Kurs dem PS zu'],
    ['13:45', 'Forum: drei anonyme Bereiche mit Threads, Antworten und Suche; Beiträge gehen ohne Anmeldung raus, mit blind signierter Marke (RSA), höchstens 20 am Tag'],
    ['13:45', 'Anonym: kein Konto, keine IP, Uhrzeit auf die Stunde; kein Gelesen, keine Reaktionen, keine Lesezeichen; löschen nur auf dem eigenen Gerät; Regeln vor dem ersten Besuch'],
    ['13:45', 'Forum: Melden mit Gründen zur Auswahl statt Freitext'],
    ['15:05', 'Startseite: „Wer dahintersteckt“ mit Foto, ein paar Sätzen von mir und Kontakt'],
    ['15:05', 'Beim PC-Programm: Notiz „Erst prüfen, dann laden“; ChatGPT oder Claude öffnen mit einer kritischen Frage zum öffentlichen Code, auch in der Anleitung'],
    ['15:50', 'Prüfen lassen: Die KI prüft jetzt jedes Versprechen der Seite einzeln gegen den Code und nennt, welche Risiken bleiben'],
    ['15:50', 'PC-Programm: Beschreibung im Code auf dem aktuellen Stand (Daten gehen an den Server, automatischer Login ist aus, bis man ihn einschaltet)'],
    ['18:10', 'PC-Programm: OLAT-Sitzung verschlüsselt gespeichert (Windows DPAPI, Mac mit Schlüssel im Schlüsselbund); alte Klartext-Datei wird beim nächsten Abgleich ersetzt'],
    ['18:10', 'Anleitung: Entfernen-Datei für Windows und Terminal-Zeile für den Mac (Hintergrundjob, Ordner, Schlüsselbund, Verknüpfung)'],
    ['20:00', 'PC-Programm: eine nicht lesbare Seite bricht den Abgleich nicht mehr ab (die Warnung selbst stürzte ab); Rückgabe ohne ladbare Datei wird als Seitentext gelesen; geht bei einem Fach gar nichts, kommen die Unterlagen trotzdem an'],
    ['20:00', 'PC-Programm: Start per Doppelklick holt vorher die neueste Fassung'],
    ['22:15', 'PC-Programm: meldet Abstürze an den Server (ohne Inhalte und Pfade); die App zeigt dann „Abgleich abgebrochen“'],
    ['22:15', 'Vor jedem Commit: Tests und Probelauf des PC-Programms gegen nachgebautes OLAT, Server-Tests, Startprüfung der App'],
    ['22:25', 'PC-Programm: Name, Matrikelnummer und Klausur-ID aus Mathe-Rückgaben bleiben am PC, in die App gehen nur Punkte und Auswertung'],
    ['22:35', 'PC-Programm: lädt Rückgabe-Dateien per „Herunterladen“-Klick (OLAT nennt dort keine Adressen), Datum aus „erstellt am“; am echten OLAT geprüft']] },
  { d: '2026-11-26', k: [
    ['00:30', 'Die Wochenausgaben zuerst', 'Auf Heute stand vor den Fächern viel anderes. Jetzt kommen ganz oben die Wochenausgaben, darunter „Was willst du verstehen?“, Weiterlernen und „Frag den Lernhelfer“.', 0, 1],
    ['00:45', 'Der OLAT-Kalender kommt von selbst', 'Bisher musste man für den Stundenplan jede .ics-Datei einzeln aus LFU:online laden. Jetzt holt das PC-Programm bei jedem Abgleich auch den OLAT-Kalender mit allen Kurs-, Gruppen- und eigenen Terminen.', 0, 2, [
      'OLAT bietet einen „aggregierten iCal-Feed“ mit allen Kalendern, auf die man Zugriff hat. Das Programm liest den Link dazu aus der Kalender-Seite und lädt nur die Termine in die App, der Link selbst bleibt am PC.',
      'Viele Vorlesungen stehen in beiden Kalendern, mit leicht anderem Titel. Die App erkennt doppelte Termine an Tag, Uhrzeit und Lehrveranstaltung und zeigt sie nur einmal.']],
    ['00:55', 'Karteikarten nach Woche', 'Neue Karten kamen immer von der ältesten Woche zuerst. Wer nur den Stoff dieser Woche lernen wollte, musste sich erst durch alte Begriffe klicken. Jetzt gibt es neben „Fach“ eine Auswahl „Woche“: diese Woche, letzte Woche oder eine ältere.', 0, 1],
    ['00:55', '„Wie gut kennst du das?“ als Regler', 'Unter „Thema lernen“ standen drei gleich aussehende Knöpfe. Jetzt ist es ein gezeichneter Regler: je weiter nach rechts, desto mehr Textmarker. Wer nichts einstellt, sieht einen gestrichelten Knopf, dann schätzt der Lernhelfer das Vorwissen aus der Frage.', 0, 1],
    ['01:05', 'Noten auf einen Blick', 'Die Notenseite war ein Raster aus gleich großen Karten mit je vier Zahlenzeilen. Jetzt wählst du oben deine Wunschnote, und jede Lehrveranstaltung ist eine Zeile: wie viele Punkte dir dafür fehlen, wie viel vom Rest das ist und ein kleines Lineal mit der Grenze. Aufgeklappt zeigt ein großes Lineal alle Notengrenzen, darunter stehen die Teilleistungen zum Eintragen.', 1, 2, [
      'Gelb heißt überall dasselbe: Punkte, die du sicher hast. Schraffiert ist, was noch zu holen ist, durchgestrichen, was verpasst ist.',
      'Zur Wahl standen zwei Entwürfe: ein Lineal je Lehrveranstaltung und eine kurze Liste nach Wunschnote. Geworden ist beides zusammen, die Liste als Überblick und das Lineal beim Aufklappen.']]], t: [
    ['00:30', 'Heute: Fächer an erster Stelle, dann Thema lernen, Weiterlernen, Frag den Lernhelfer'],
    ['00:30', 'Forum: Anonym-Hinweis erklärt jetzt technisch, warum sich Beiträge keinem Konto zuordnen lassen'],
    ['00:45', 'Kalender: PC-Programm holt den OLAT-Kalender automatisch, doppelte Termine erscheinen nur einmal'],
    ['00:50', 'Noten: PS-Test-Punkte aus OLAT bekommen das Datum der Bewertung statt des Abgleich-Tags'],
    ['00:55', 'Karteikarten: Auswahl nach Woche, gilt auch für Statistik, Export und Teilen im Forum'],
    ['00:55', 'Thema lernen: Vorwissen per Regler statt drei Knöpfen, Fächer über der Zeile mit „Erklär’s mir“, Modellwahl vorerst ausgeblendet'],
    ['01:05', 'Noten: Wunschnote wählen, eine Zeile je Lehrveranstaltung mit Punkte-Lineal, aufgeklappt alle Notengrenzen und Teilleistungen'],
    ['07:54', 'Noten: Proseminare und Vorlesungen wieder getrennt; ausgeblendete Fächer erscheinen nicht mehr doppelt'],
    ['07:54', 'PC-Programm: ein später dazugekommener zweiter Kurs eines Fachs (etwa eine zweite VWL-Vorlesung) wird kein eigenes Fach mehr'],
    ['08:08', 'Noten: statt „machbar“ oder „eng“ steht, wie viel Prozent vom Rest du brauchst und wie viel du bisher hattest; vor der VO-Prüfung nur, was du in der Prüfung brauchst'],
    ['08:08', 'Noten: Ergebnisse aus OLAT von einem gelöschten oder zusammengelegten Fach zählen nicht mehr doppelt'],
    ['09:00', 'PC-Programm: bei „Erst prüfen, dann laden“ steht vorerst nur noch „ChatGPT fragen“'],
    ['09:40', 'Forum: anonymer Bereich „Gesundheit und Leistung“ vorerst ausgeblendet'],
    ['18:30', 'Noten: „Alle Einträge“ ist zugeklappt und öffnet sich mit dem Pfeil neben der Überschrift']] },
  { d: '2026-11-27', k: [
    ['14:50', 'Den 2FA-Schlüssel finden', 'Im Account Portal fehlt auf Englisch der Link, der den Schlüssel unter dem QR-Code kopiert. Die Anleitung sagt jetzt, dass man die Seite zuerst auf Deutsch stellt und im Portal den Code aus dem Fenster eingibt, nicht den aus der Handy-App.', 0, 1],
    ['15:10', 'Abgleich abbrechen', 'Im Fenster des PC-Programms bricht Esc den Abgleich ab (am Mac ctrl-C). Wartet das Fenster gerade auf einen Abgleich im Hintergrund, stoppt Esc diesen, und der eigene beginnt sofort. Kaputt geht dabei nichts: Was schon geladen ist, bleibt am PC und kommt beim nächsten Abgleich in die App.', 0, 2, [
      'Zustand, OLAT-Anmeldung und Downloads schreibt das Programm immer erst in eine Nebendatei und benennt sie dann um. Ein Abbruch mitten im Schreiben lässt die alte Fassung ganz, als ginge der PC aus.',
      'Den Abgleich im Hintergrund beendet es samt seinem unsichtbaren Browser, und nur, wenn die gemerkte Prozessnummer wirklich zu einem Lernhelfer-Programm gehört.',
      'Esc statt Strg+C: Bei Strg+C fragt Windows hinterher noch „Batchvorgang abbrechen (J/N)?“, und Playwright hinterließ Fehlermeldungen im Fenster.']],
    ['15:15', 'Login einrichten ohne Blindflug', 'Passwort und 2FA-Schlüssel blieben beim Eintippen komplett unsichtbar, und Strg+V fügte den langen Schlüssel im alten Windows-Fenster gar nicht ein. Jetzt erscheint jedes Zeichen als Stern, Tab zeigt den Text zum Nachprüfen, und Strg+V klappt überall. Der Text davor ist in Sicherheit und drei Schritte gegliedert statt ein Block.', 0, 1],
    ['18:25', 'Automatischer Login findet die Uni-Seite wieder', 'Beim ersten Test brach der automatische Login mit „Login-Seite sah anders aus als erwartet“ ab. Die Uni schaltet vor das Anmeldeformular eine leere Zwischenseite, die sich nach einem Augenblick selbst weiterschickt. Das Programm schaute zu früh nach dem Passwortfeld. Jetzt wartet es bis zu 15 Sekunden auf das Formular.', 0, 1],
    ['19:00', 'Jeder 2FA-Code nur einmal', 'Die Uni nimmt jeden 6-stelligen Code nur einmal an. Hatte man den Code gerade im Account Portal eingegeben, schickte der Test-Login direkt danach denselben Code nochmal und wurde abgelehnt. Jetzt wartet das Programm bis zum nächsten Code. Klappt der Test nicht, kann man ihn mit denselben Daten wiederholen, statt alles neu einzutippen, und die Meldung sagt, ob die Uni den Code abgelehnt hat.', 0, 1],
    ['19:30', 'Abgleich in den Infobereich', 'Das Fenster des PC-Programms stand während des ganzen Abgleichs in der Taskleiste. Jetzt verschwindet es mit der Taste M als kleines Lernhelfer-Symbol in den Infobereich unten rechts (eventuell hinter dem „^“). Fährt man mit der Maus darüber, sieht man den Fortschritt, ein Klick holt das Fenster zurück, und am Ende kommt es von selbst wieder. Der Bereich unten im Fenster hat außerdem mehr Luft: ein Abstand zum Logbuch und die Tasten in einer eigenen Zeile.', 0, 2],
    ['19:45', 'Abbrechen, suchen, offline lesen', 'Eine Wochenausgabe lässt sich jetzt abbrechen, solange die KI schreibt. Der Browser-Tab zeigt, wie lange sie schon läuft, und ist sie fertig, während man in einer anderen App ist, kommt eine Mitteilung. Dazu gibt es eine Suche über alles, Tastenkürzel, einen Hinweis, wenn der PC seit Tagen nicht abgeglichen hat, und eine Obergrenze für Wiederholungen im Karteikasten.', 0, 2, [
      'Abbrechen geht nur, solange die KI noch schreibt. Ist der Text da, ist er bezahlt, und die App speichert ihn lieber, als ihn wegzuwerfen.',
      'Die Suche lädt beim ersten Öffnen einmal alle älteren Ausgaben und findet Teile der Zusammenfassungen, Begriffe, Check-Fragen, Themen und Seiten. Ein Treffer in einer Zusammenfassung öffnet genau diesen Teil.',
      'Am Computer öffnen Strg+K (am Mac ⌘K) und / die Suche, in einer Ausgabe springen ← und → von Teil zu Teil.',
      'Nach ein paar Tagen Pause kamen bisher alle fälligen Karten auf einmal. Jetzt sind es höchstens 80 Wiederholungen am Tag, die ältesten zuerst. Was heute falsch war, kommt trotzdem noch einmal.',
      'Was man zuletzt gelesen hat, zeigt die App auch ohne Netz, etwa im Hörsaal. Außerdem lässt sie sich als App auf den Home-Bildschirm legen.',
      'Leere Seiten (Karteikarten, Prüfungstraining, Onlinetests) haben jetzt einen Knopf zum nächsten Schritt.']],
    ['19:55', 'Weniger Knöpfe vor dem Lesen', 'Ich habe die App einmal mit frischem Blick durchgeklickt, am Computer und am Handy, hell und dunkel. Im Fach standen fünf Knöpfe und ein Erklärtext vor dem ersten Satz der Zusammenfassung. Jetzt sind es drei: „Mehr“, „Fassung“ und „Neu erstellen“. Anhören, PDF und Prüfungstraining stecken unter „Mehr“.', 1, 2, [
      'Kästen ohne Inhalt („Nicht in dieser Ausgabe.“) fallen weg; stattdessen steht in einer Zeile, was fehlt.',
      'Eine Regel für Rahmen: Gezeichnet ist nur, was man antippen kann. Reine Inhalts-Kästen bekommen eine ruhige Linie wie die Lerneinheiten.',
      '„Lernen“ hieß an drei Stellen etwas anderes. Der Tab unten heißt jetzt „Thema“, der Block auf Heute „Dein Stand“.',
      'Am Handy stehen die drei Arena-Knöpfe nicht mehr unterschiedlich breit untereinander: Fokus über die ganze Breite, die zwei anderen gleich breit darunter.',
      'Der Haken bei einer Frist hat am Handy eine Tippfläche von 44 Pixeln, ohne größer auszusehen.',
      'Das alte, schlichte Design ist weg. Mit nur noch einem Design muss jede Änderung in vier statt acht Kombinationen geprüft werden.']]], t: [
    ['14:50', 'Automatischer Login: Anleitung in App und PC-Programm sagt, das Account Portal auf Deutsch zu stellen, sonst fehlt der „hier“-Link'],
    ['15:10', 'PC-Programm: Esc bricht den Abgleich ab, im Wartebildschirm den im Hintergrund; Tastenhinweis rechts im Fortschrittsbereich'],
    ['15:15', 'PC-Programm: Passwort und 2FA-Schlüssel als Sterne, Tab zeigt sie, Strg+V fügt auch in der alten Konsole ein; Einrichte-Text gegliedert'],
    ['18:25', 'PC-Programm: automatischer Login wartet auf die Zwischenseite der Uni, bevor er Kennung und Passwort einträgt'],
    ['19:00', 'PC-Programm: Test-Login wartet auf einen frischen 2FA-Code, lässt sich mit denselben Daten wiederholen und meldet einen abgelehnten Code klar'],
    ['19:05', 'PC-Programm: Login-Fenster zumachen bricht den Abgleich sauber ab, statt eine Fehlermeldung samt Absturzbericht zu erzeugen'],
    ['19:30', 'PC-Programm: Taste M versteckt das Fenster als Symbol im Infobereich, Klick holt es zurück; Fortschrittsbereich luftiger, Tasten in eigener Zeile'],
    ['19:45', 'Wochenausgabe abbrechen, solange die KI schreibt; Laufzeit im Browser-Tab, Mitteilung wenn sie fertig ist'],
    ['19:45', 'Suche über Zusammenfassungen, Begriffe, Check-Fragen, Themen und Seiten; Strg/⌘+K und /, ← und → zwischen den Lernteilen'],
    ['19:45', 'Hinweis, wenn der OLAT-Abgleich älter als anderthalb Tage ist (Heute, Onlinetests, Konto)'],
    ['19:45', 'Karteikasten: höchstens 80 Wiederholungen am Tag, die ältesten zuerst'],
    ['19:45', 'Zuletzt Gelesenes auch ohne Netz, als App auf den Home-Bildschirm; leere Seiten mit Knopf zum nächsten Schritt'],
    ['19:55', 'Fach: Anhören, PDF und Prüfungstraining unter „Mehr“; leere Kästen als eine Zeile; Inhalts-Kästen mit ruhiger Linie'],
    ['19:55', 'Tab „Lernen“ heißt „Thema“, Block auf Heute „Dein Stand“; Arena-Knöpfe am Handy gleich breit; Frist-Haken mit 44 px Tippfläche'],
    ['19:55', 'Altes Design entfernt; Designbeschreibung auf den heutigen Skizzen-Stil gebracht']] },
  { d: '2026-11-29', k: [
    ['21:55', 'Wenn das WLAN kurz weg ist', 'Wechselt am PC gerade das Netz, etwa wenn sich das WLAN nach dem Standby neu verbindet, brach der Abgleich beim Öffnen von OLAT sofort ab. Jetzt wartet das Programm kurz und versucht es bis zu dreimal nochmal. Bleibt das Internet weg, steht in der App „keine Internetverbindung“.', 0, 1],
    ['21:56', 'Abbrechen stoppt auch die Uhr', 'Startet man in der Arena eine Lernmethode, läuft eine Fokus-Runde mit. Brach man die Methode ab, tickte die Uhr links neben „Arena“ trotzdem weiter. Jetzt endet die Runde mit, und die Minuten bis dahin zählen wie immer.', 0, 1],
    ['22:31', 'Die richtige Woche in der Ausgabe', 'Die neue Mathe-Ausgabe vom Sonntag fasste noch Finanzmathematik zusammen, obwohl in der Vorlesung am Mittwoch schon Matrixalgebra dran war. Die KI kannte den Stundenplan nicht und hat das letzte Proseminar für die letzte Einheit gehalten. Jetzt bekommt sie die Termine des Fachs aus LFU:online mit, die letzte Vorlesung ist markiert, und die Zusammenfassung richtet sich nach ihr.', 0, 1],
    ['22:56', 'Erstellen, während das Handy schläft', 'Bisher musste die App offen bleiben, bis die Wochenausgabe fertig war. Am iPhone friert iOS eine Seite im Hintergrund nach kurzer Zeit ein, dann riss die Verbindung ab und die Ausgabe war weg. Jetzt schickt die App den Auftrag nur noch ab, und der Server schreibt die Ausgabe selbst zu Ende. Sobald „Läuft auf dem Server“ dasteht, darf man die App schließen; beim nächsten Öffnen ist die Ausgabe da, oder der Fortschritt läuft weiter, wenn sie noch entsteht.', 1, 3, [
      'Die App baut den Auftrag weiter selbst (Unterlagen, Fassung, Stundenplan), schickt ihn aber einmal an den Server und fragt danach nur noch alle drei Sekunden den Stand ab.',
      'Der Server hängt den KI-Aufruf nicht mehr an die Verbindung des Geräts, legt die Ausgabe selbst im Speicher ab und bucht die Kosten wie bisher.',
      'Weil die Aufträge nur im Speicher des Servers leben, wartet das automatische Update mit dem Neustart, bis keiner mehr läuft.',
      'Die Schaubilder zeichnet die App jetzt beim ersten Öffnen der neuen Ausgabe nach, statt direkt beim Erstellen.']]], t: [
    ['21:55', 'PC-Programm: bei wackligem Netz bis zu drei neue Versuche je OLAT-Seite; ohne Internet kein Absturzbericht, in der App „keine Internetverbindung“'],
    ['21:56', 'Arena: Methode abbrechen beendet auch die Fokus-Runde, die mit ihr gestartet wurde'],
    ['22:31', 'Wochenausgabe: Stundenplan des Fachs (drei Wochen zurück, zwei voraus) im Auftrag, letzte VO markiert; „letzte Einheit“ heißt jetzt ausdrücklich die letzte Vorlesung'],
    ['22:56', 'Wochenausgabe (Server): Auftrag /api/ausgabe läuft ohne Verbindung der App zu Ende, Stand und Abbrechen per /api/ausgabe, laufende Aufträge holt die App beim Öffnen wieder herein; Update wartet auf laufende Aufträge']] },
  { d: '2026-12-02', k: [
    ['23:50', 'Wann am Projekt gearbeitet wurde', 'Oben im Changelog steht jetzt eine Karte der Arbeitszeit: jeder Tag eine Zeile von 6 bis 6 Uhr früh, jedes Kästchen zehn Minuten, je dunkler, desto mehr. Commits sind kleine Punkte. Zeigt oder tippt man auf ein Kästchen, steht darunter, was in den zehn Minuten war.', 0, 2]], t: [
    ['23:50', 'Changelog: Karte der Arbeitszeit (Tage × 10 Minuten, Commits als Punkte)']] },
  { d: '2026-12-03', k: [
    ['09:10', 'Präsentationen, die nicht nach PowerPoint aussehen', 'Neu unter Präsentationen: Thema, Publikum und Redezeit eingeben, und der Lernhelfer baut eine animierte Präsentation in einem Look, der zum Thema passt, mit fertigem Skript. Beim Vortrag steht das Skript auf dem Handy, und man klickt von dort weiter. Das dauert etwa eine halbe Stunde, weil jede Folie einzeln entworfen, gebaut, angeschaut und nachgebessert wird. Solange es läuft, zeigt die Seite genau, woran gerade gearbeitet wird.', 0, 4, [
      'Wie ein kleines Studio: Eine Rolle schreibt Story und Skript, drei Art Directors entwerfen je einen Look, man wählt einen davon, dann baut je Folie ein Designer zwei Entwürfe und eine Jury nimmt den besseren.',
      'Die KI sieht ihre eigenen Folien: Jede Folie wird in einem echten Browser auf dem Server geöffnet, Schritt für Schritt fotografiert und gemessen (zu kleine Schrift, zu wenig Kontrast, verdeckter oder abgeschnittener Text). Eine Kritik bewertet die Bilder, und was durchfällt, wird nachgebessert. Eine Nachbesserung zählt nur, wenn die Messung danach nicht schlechter ist.',
      'Läuft ohne die App: Jede Stufe wird gespeichert. Startet der Server neu, macht er an derselben Stelle weiter. Wenn alles fertig ist, kommt eine Mail.',
      'Sicher abspielen: Was die KI schreibt, wird vor dem Anzeigen gesäubert, die Abspielseite darf keine fremden Skripte laden, und Schriften kommen über den eigenen Server statt direkt von Google.',
      'Viel Rückmeldung beim Warten: Balken mit Restzeit, die Stufen zum Abhaken, die drei Looks als Bilder, jede Folie, sobald sie steht, und ein Protokoll, was gerade passiert.']],
    ['10:32', 'Die Folien gehören nicht in den Mittelpunkt', 'Die ersten echten Durchläufe sahen beeindruckend aus, waren aber viel zu bunt: große Farbflächen, Warnstreifen, mehrere Blickfänge pro Folie. Das lenkt vom Vortrag und von der Person ab, die spricht. Gute Folien sind auf den ersten Blick schlicht und nur dort detailliert, wo der Inhalt es braucht, und trotzdem an jeder Stelle besser als eine normale PowerPoint. Darum gilt jetzt: ruhiger Hintergrund, Schwarz und Grau für fast alles, eine Akzentfarbe nur auf dem einen Wort oder der einen Zahl, die zählt. Die Kritik bewertet Zurückhaltung als eigenen Punkt.', 1, 2],
    ['11:36', 'Folien selbst ändern und rot draufmalen', 'Fertige Präsentationen haben jetzt einen einfachen Editor: Text antippen und umschreiben, Teile frei verschieben, Farbe oder Größe ändern, Teile löschen, das Skript je Folie anpassen. Was man nicht selbst machen will, malt man rot auf die Folie (einkreisen, durchstreichen, Pfeil) oder schreibt es dazu. Ein Druck auf „Neu umsetzen“, und die KI baut genau diese Folien in ein paar Minuten nach den Markierungen neu, der Rest bleibt, wie er ist.', 0, 3, [
      'Alles speichert sich sofort, und „Rückgängig“ nimmt den letzten Schritt zurück.',
      'Die KI bekommt die Folie als Bild mit den roten Strichen darauf und liest sie wie ein Korrektor: Kreis heißt dieses Element, Pfeil heißt verschieben, Kreuz heißt weg.',
      'Gefällt das Ergebnis nicht, holt „Vorige Fassung“ den Stand von vorher zurück.',
      'Zeichnen geht mit Maus, Finger oder Stift, auch auf dem iPad.']]], t: [
    ['09:10', 'Präsentationen: Assistent, Fortschritt mit Restzeit, Wahl des Looks, Abspielseite mit Skript und Steuerung per Handy'],
    ['09:41', 'Präsentationen: neues Modell (DeepSeek V4.1 Flash) mit maximalem Nachdenken, mehr Platz für lange Antworten'],
    ['10:32', 'Präsentationen: ruhiger Stil statt bunter Farbflächen, eine Akzentfarbe, Komplexität nur wo nötig; Kritik bewertet Zurückhaltung'],
    ['11:36', 'Präsentationen: Editor (Text, Farbe, Größe, Löschen, Skript, rote Striche und Pfeile), Runde „Neu umsetzen“ nur für markierte Folien, vorige Fassung zurückholen'],
    ['12:02', 'Präsentations-Editor: Ausgewähltes frei verschieben (Ziehen mit Maus, Finger oder Stift, Pfeiltasten, mit Umschalt in großen Schritten)'],
    ['12:31', 'Datenschutz und AGB auf dem Stand der App: Forum mit Moderation und Meldewegen, Präsentationen, automatischer Login, Sicherungskopien; „Alle meine Daten herunterladen“ enthält jetzt auch Präsentationen'],
    ['12:36', 'Forum: Text von der Moderation entfernter Beiträge wird nach 3 Monaten gelöscht'],
    ['16:40', 'Präsentationen: klarer Hinweis, dass sie ein Entwurf zum Weiterarbeiten sind, im Formular, auf der fertigen Seite und in der Mail'],
    ['17:47', 'PC-Programm: Wird der PC-Schlüssel mitten im Abgleich ungültig (neues PC-Programm geladen), kommt der Hinweis zum Neuladen statt eines Absturzes']] },
  { d: '2026-12-04', k: [
    ['16:20', 'Prüfungsstoff zum Abhaken', 'Neu unter Planen: eine Liste mit allem, was für die VO-Prüfung eines Fachs drankommt, von A bis Z nach Überthema, Unterthema und Einzelpunkten. Sie ist zum Abhaken da, nicht zum Lernen. Jedes Thema führt in die Wochenausgabe, die es erklärt.', 0, 3, [
      'Nichts erfinden: Die KI geht jede Foliendatei einzeln durch und muss zu jedem Eintrag eine Stelle wörtlich abschreiben. Die App vergleicht das mit der Datei und streicht alles, was dort nicht steht. Was gestrichen wurde, kann man unten nachlesen.',
      'Nichts vergessen: Jede Folienseite muss bei einem Thema stehen oder als „ohne Prüfungsstoff“ begründet sein. Fehlt eine, fragt die KI nach. Was danach noch offen ist, steht als „Selbst ansehen“ da.',
      'Aus dem Syllabus kommt dazu, was zur Prüfung feststeht (Termin, Dauer, Hilfsmittel, Stoff), jeweils mit der Stelle zum Nachlesen, und welche Einheiten laut Terminplan noch ohne Folien sind.',
      'Gibt es zu einem Thema noch keine Wochenausgabe, wird sie auf Knopfdruck nachgeholt, mit dem Datum aus dem Terminplan. Eine vorhandene Ausgabe wird dabei nie überschrieben.',
      'Für diesen Teil denkt die KI immer mit der gründlichsten Stufe nach.']],
    ['16:41', 'Prüfungsstoff entsteht auf dem Server', 'Die Liste macht jetzt der Server, du kannst die App dabei schließen. Liegt dieselbe Foliendatei in zwei OLAT-Ordnern, wird sie nur einmal gelesen und steht nur einmal in der Liste.'],
    ['17:08', 'Prüfungsstoff zum Aufklappen', 'Die Themen sind zugeklappt, Antippen zeigt die Einzelpunkte darunter. Formeln stehen als richtige Formeln da, mit Hoch- und Tiefstellung (für schon erstellte Listen nach „Ganz neu erstellen“).'],
    ['17:41', 'Neue Folien kommen von selbst dazu', 'Neue Vorlesungsfolien kommen von selbst in den Prüfungsstoff. Sobald der Abgleich sie geholt hat, liest der Server nur die neuen Dateien, deine Haken bleiben.'],
    ['17:52', 'Keine Foliendatei fällt mehr weg', 'Kommt von der KI für eine Datei eine Antwort in kaputter Form, repariert die App kleine Fehler selbst und fragt sonst einmal nach, statt die Datei im Prüfungsstoff auszulassen.'],
    ['17:59', 'Prüfungsstoff ohne Zahlenballast', 'Die Liste nennt jetzt die Begriffe, Modelle und Formeln, nicht mehr jede Zahl aus jedem Beispiel. Englische Folien bekommen deutsche Namen, das Original steht klein daneben, gut zum Suchen auf YouTube. Für die neue Form einmal „Ganz neu erstellen“ drücken.'],
    ['18:12', 'Prüfungsstoff nach Wochen', 'Die Überthemen sind jetzt zugeklappt und zeigen, wie viel du schon abgehakt hast. Oben kannst du die Liste auch nach Wochen ordnen: Woche aufklappen, Themen sehen, die Wochenausgabe ist gleich verlinkt. Dafür muss nichts neu erstellt werden.'],
    ['20:52', 'Neue Fassung lädt von selbst', 'Kommst du in die App zurück und gibt es inzwischen eine neue Fassung, lädt sie sich von selbst neu. Nie mitten in einer KI-Arbeit oder wenn du gerade etwas tippst.'],
    ['22:38', 'Pitch ohne Passwort', 'Mein Pitch unter lernhelfer.xyz/presentation/ ist jetzt ohne Passwort offen. So sehen Folien aus, wie sie der Präsentations-Ersteller baut.'],
    ['23:05', 'Ruhige Wartungsseite', 'Muss am Lernhelfer kurz etwas repariert werden, steht statt Fehlermeldungen eine ruhige Wartungsseite da, mit der Zeit, wann es weitergeht. Mein Pitch bleibt dabei immer offen.']], t: [
    ['16:20', 'Prüfungsstoff (#/stoff): Checkliste je Fach aus den VO-Folien mit wörtlichen Belegen, Rahmen aus dem Syllabus, Links auf den passenden Teil der Wochenausgabe, fehlende Ausgaben nachholen; immer DeepSeek V4.1 mit Denkstufe max'],
    ['16:41', 'Prüfungsstoff als Server-Auftrag (/api/stoff, Stand abfragen, abbrechen, nach Neuladen wieder aufnehmen); Regeln in stoff.mjs für App und Server gemeinsam; gleiche Dateien aus zwei OLAT-Ordnern nur einmal, die aus dem VO-Ordner'],
    ['17:08', 'Prüfungsstoff: Unterthemen als <details> (Haken im summary hakt alle Punkte ab, Titel klappt auf); Titel mit LaTeX in \\(…\\) als MathML, KI setzt im PDF-Text verlorene Hoch-/Tiefstellungen; Titel-Prüfung ignoriert LaTeX-Befehle'],
    ['17:41', 'Prüfungsstoff nachziehen: nach einem PUT auf faecher/* (3 min Ruhe) liest der Server für Fächer mit Liste neue und geänderte Dateien selbst, Fach für Fach; Dateiauswahl (stoffQuellen) in stoff.mjs, aufgeteilte Fächer wie quelle()/wohin()'],
    ['17:52', 'Prüfungsstoff: kiJson repariert Zeilenumbrüche in Strings und Kommas vor ]/}; sonst eine Nachfrage mit der kaputten Antwort; Fehler je Datei im Server-Log (ohne Inhalt)'],
    ['17:59', 'Prüfungsstoff-Prompt: Punkte auf Fachbegriff-Ebene, meist 2–8 je Unterthema, Beispiel-Zahlen und Anekdoten kein eigener Punkt; Feld "de" für fremdsprachige Folien (geprüft wird weiter der Originaltitel), Anzeige stoffNamen mit .stoff-orig, Ausgaben-Zuordnung auch über "de"'],
    ['18:12', 'Prüfungsstoff: Überthemen als <details class="stoff-auf"> mit Stand je Gruppe; Umschalter Themen/Wochen (merk stoff-sicht), Woche je Unterthema aus der Ausgabe, die es erklärt, sonst erste Ausgabe der Datei, sonst Syllabus-Termin; Aufgeklapptes bleibt beim Neuzeichnen offen (STOFF.auf)'],
    ['20:52', 'Neue Fassung erkennen: Server schickt ETag (Größe und mtime) für App-Dateien; beim visibilitychange HEAD auf die Seite, anderer ETag → Neuladen wie über Mitternacht; schreibgeschützte Felder (Mac-Befehl) halten das Neuladen nicht mehr auf'],
    ['22:38', 'presentation/: bauen.mjs ohne Passwort schreibt die Folien offen in #tresor (</ als <\\/), Seite zeigt sie ohne Sperre; Passwort nur noch für den Fernbedienungs-Kanal (/controller, Beamer-PC mit ?fern)'],
    ['23:05', 'Wartung: Schalter auf dem Server (wartung.json), wartung.html ohne Skript für jede Seite, 503 für die API (eine offene App lädt dann neu); offen bleiben Präsentation, Fernbedienung, geteilte Folien und der PC-Abgleich']] },
  { d: '2026-12-08', k: [
    ['15:30', 'Eine Präsentation pro Woche', 'Damit die Rechenzeit für alle reicht, solange der Lernhelfer gratis ist. Abgebrochene zählen nicht, Folien überarbeiten geht weiter jederzeit.'],
    ['16:05', 'Frühere Vorlesungen nacharbeiten', 'Es stehen nur noch Termine zur Auswahl, die keine Ausgabe schon zusammenfasst, und nach der letzten Vorlesung entsteht keine Ausgabe mehr, die sie nur wiederholt. Neue Fächer können frühere Vorlesungen gleich nacharbeiten, ohne PC mit dem Stundenplan aus LFU:online. Die Ausgabe nimmt die Folien, die laut Syllabus zum Termin gehören, auch wenn Nummer oder Datum im Dateinamen abweichen.'],
    ['16:10', 'Klarer, wie er gedacht ist', 'Einmal als neue Person durchgespielt, nur mit hochgeladenen Folien. Danach klarer gesagt: gebaut für den automatischen Abgleich, eingerichtet einmal am PC, Mac oder Laptop, genutzt danach auf jedem Gerät. Am Handy und iPad steht das unter Start gleich oben, Hochladen bleibt der Ausweg ohne Computer. Onlinetests sagt ohne Programm offen, dass Tests nur so aus OLAT kommen.'],
    ['16:25', 'Fehler-Protokoll', 'Was beim Lernen nicht sitzt (Check-Fragen, Probeklausuren, Thema-Fragen), merkt sich der Lernhelfer jetzt mit deiner Antwort und der Lösung. Daraus werden später das Briefing vor Prüfungen und die Probeklausuren gezielter.'],
    ['16:34', 'Prüfungsstoff mit Altklausuren', 'Lade alte Prüfungen hoch (Art „Altklausur“), dann zeigt die Liste bei jedem Thema, wie oft es drankam, und blendet auf Wunsch alles andere aus. Ohne Altklausuren ist sie oft zu breit, darum steht das jetzt dabei. Fächer ohne VO-Prüfung zeigen den nächsten Test.'],
    ['16:44', 'Kurz definiert', 'Markierst du Text in der Wochenausgabe, erklärt ein neuer Knopf den Begriff in zwei, drei Sätzen.'],
    ['16:50', 'Wo der Stoff gefragt war', 'Teile der Wochenausgabe zeigen jetzt, in welcher PS-Aufgabe oder welchem Onlinetest der Stoff drankam. Lange Formeln und Matrizen stehen in einer eigenen Zeile.'],
    ['16:52', 'Last-Minute-Briefing', 'Vor VO-Prüfung, PS-Test oder Onlinetest: die wichtigsten Punkte, deine schwächsten Karten und die Formeln auf einem Bildschirm. Erscheint zwei Tage vorher auf Heute.'],
    ['16:55', 'Vorbei und ohne Fragen', 'Onlinetests zeigen jetzt offen, dass OLAT die Fragen nicht mehr hergibt, und bieten die passende Wochenausgabe, Übungsfragen und die Probeklausur an statt der rohen OLAT-Seite.'],
    ['16:57', 'Kommt bald', 'Neu in der Seitenleiste: Notizen in der Vorlesung, Sprach-Abfrage und Kurs-Radar als Vorschau. Mit Will ich haben sagst du, was du willst, und was die meisten wollen, kommt zuerst.'],
    ['16:58', 'Arena neu sortiert', 'Auf Heute startet 10 Minuten lernen sofort eine passende Methode mit Fokus-Runde, jeder Teil der Wochenausgabe hat 10 Minuten üben, und die Arena zeigt zuerst deinen Fortschritt mit einem Ziel bis zum nächsten Test.'],
    ['17:06', 'Präsentationen mit deinen Bildern', 'Häng beim Erstellen bis zu 6 Fotos oder Grafiken an. Die KI baut jedes passend zum Look auf eine Folie ein oder sagt dir, warum es nicht passt und welches Bild besser wäre.'],
    ['20:16', 'Keine Ausgaben nach der letzten Vorlesung', 'Nach der letzten Vorlesung eines Fachs entsteht keine Ausgabe mit späterem Datum mehr. Neu erstellen schreibt die Ausgabe zur letzten Vorlesung neu, und die Datumsauswahl beim Nacharbeiten endet an diesem Tag.'],
    ['20:26', 'Erst gratis, dann DeepSeek', 'Wo bisher DeepSeek antwortet, versucht der Lernhelfer zuerst ein kostenloses Modell. Ist dessen Tageskontingent aufgebraucht oder hakt es, geht alles von selbst über DeepSeek weiter, auch eine Antwort, die mittendrin abreißt: Sie startet dann einfach neu.'],
    ['20:32', 'Kommt bald als Wunschliste', 'Die Seite Kommt bald sieht jetzt aus wie eine Wunschliste im Heft: scharfe Skizzen am Rand, ein Häkchen statt Knopf, und wie viele etwas wollen, steht als Strichliste daneben. Was die meisten wollen, steht oben und ist markiert.'],
    ['20:40', 'Sprach-Abfrage in der Arena', 'Neue Lernmethode: Du erklärst ein Thema laut, die KI hakt wie in der mündlichen Prüfung nach, und eine Gedankenkarte zeigt, welche Kernpunkte du schon getroffen hast.'],
    ['20:50', 'Fehlerhafte KI-Antworten werden wiederholt', 'Kommt eine Antwort der KI in falscher Form an, etwa bei Probeklausur, Arena oder Vortrag, entsteht sie automatisch noch einmal, statt dass ein Fehler erscheint. Bei der Sprach-Abfrage taucht die vorige Antwort nicht mehr im Feld der nächsten Frage auf.'],
    ['20:58', 'Briefing nur, wenn wirklich Test ist', 'Das Häkchen „PS-Test am Ende jeder PS-Einheit“ galt bisher für jede Einheit. Jetzt zählt der Syllabus: Steht dort für den Tag kein Test, etwa beim Repetitorium, kündigt Heute auch keinen PS-Test an. Die Briefing-Seite ist neu: das Wichtigste auf einem gelben Spickzettel, daneben deine wackligen Karten zum Umdrehen.', 0, 2],
    ['21:15', 'Updates ohne Abbruch', 'Kommt eine neue Version des Lernhelfers, wartet der Server, bis laufende Antworten der KI fertig sind. Vorher konnte ein Update eine Zusammenfassung oder einen Chat mittendrin abbrechen.']], t: [
    ['15:30', 'Präsentationen: neue erst 7 Tage nach der letzten fertigen (429 mit Datum der nächsten); „Neu umsetzen“ bleibt frei'],
    ['15:50', 'KI: DeepSeek kann direkt über Azure laufen; bei Fehler oder leerer Antwort geht dieselbe Anfrage automatisch über OpenRouter, Kosten werden aus den Token gerechnet'],
    ['16:05', 'Wochenausgabe: einheit(f, d) = letzte Einheit laut Stundenplan + Ausgabe, die sie schon abdeckt (vom Tag der Einheit bis vor die nächste); drucke() schreibt dann diese neu statt eine Doppelung, nach der letzten Einheit nie für spätere Tage; Nacharbeiten-Knöpfe nur für nicht abgedeckte Einheiten, auch auf der leeren Fachseite; planFuer hängt die Terminplan-Zeile aus dem Syllabus an „← letzte VO“'],
    ['16:10', 'Start ohne Windows/Mac: Kasten „Einmal am Computer einrichten“ mit Satz zum Abgleich vor pcEinrichten(), Hochladen als Ausweg darunter; Anleitung, Konto und Unterlagen sagen „so ist er gedacht“; Onlinetests leer ohne Abgleich: eigener Text; Prüfungsstoff: „neue Folien kommen von selbst dazu“ (gilt auch für Hochgeladenes)'],
    ['16:25', 'Tabelle lernfehler (roh: art, fach, quelle, frage, gegeben, richtig; fehlerart später per KI im Stapel), POST /api/lernfehler aus kartenDazu(liste, art, quelle), max. 5000 je Konto, im Export, geht mit dem Konto, Absatz in recht.md'],
    ['16:34', 'UL_ARTEN altklausur; stoff.mjs: stoffQuellen().alt, stoffThemen, stoffAltklausur (DeepSeek max, je Aufgabe Themen-Nummern + wörtlicher Beleg aus der Altklausur, sonst weg), stoffAltHash; /api/stoff nimmt alt, eigener Teil „Altklausuren“ gegen die gespeicherte Liste; x.alt, Filter stoff-alt, Kasten Fächer ohne VO-Prüfung (nächster Test aus der Ausgabe)'],
    ['16:44', 'Markierter Text: Kurz definiert (DeepSeek 1017 high, Feature kurz, für alle Tarife) neben Ausführlich erklären; Ergebnis lokal gespeichert'],
    ['16:50', 'Prompt Zusammenfassung: Zeile Gefragt in (nur belegte Aufgaben), Formeln abgesetzt bei Matrix/mehrzeilig/lang; Zeile grau wie Quelle'],
    ['16:52', 'Route #/briefing/Fach ohne KI: Das Wichtigste reihum aus den Ausgaben (VO alle, Tests die letzten zwei), Karten nach Box, abgesetzte Formeln; Anlass aus Notentracker, Syllabus, Onlinetests, PS-Test-Flag und Terminplan'],
    ['16:55', 'testOhneFragen: ergebnis ohne Frage-N-Teile, Thema aus der Startseite, letzte zwei Ausgaben bis Testende, OLAT-Text eingeklappt'],
    ['16:57', 'Seite #/bald mit unscharfen SVG-Skizzen; Tabelle wuensche (Konto+Idee), GET/POST /api/bald, im Export und in recht.md'],
    ['16:58', 'zehnMinuten(fach, teil): Vorab-Fragen/Gedankenkarte, neu zuerst; Fach vom nächsten Anlass; Arena-Reiter Fortschritt zuerst mit Ziel aus briefAnlaesse(21)'],
    ['17:06', 'Präsentationen: POST /api/folien nimmt bis 6 JPEG (im Browser auf 1600 px und rund 500 KB verkleinert, Body bis 5 MB), Ablage u-N.jpg; die Story-Redaktion sieht die Bilder und teilt je eins einer Folie zu (client_image, CSS var(--bild-N)) oder lehnt mit Grund und Wunschbild ab; Bilder kommen erst beim Ausliefern und Aufnehmen als data-URL dazu; Block Deine Bilder; recht.md ergänzt'],
    ['20:16', 'einheit(): da = früheste Ausgabe im Fenster der Einheit, nach der letzten nur bis 7 Tage danach (vorher find in beliebiger Reihenfolge, traf oft eine Ausgabe nach dem Ende); nachtrag(): max des Datumsfelds = letzte Einheit'],
    ['20:26', 'kiFetch: Gratis-Modell (LH_MODELL_GRATIS) vor DeepSeek, Pause je Modell bis UTC-Mitternacht bei Tageslimit, 10 min bei Fehlern; Abriss im Strom schickt {neu:true} und dieselbe Anfrage über DeepSeek, alle Leser fangen von vorn an; Nachbuchen nur ohne Preiszeile.'],
    ['20:32', 'baldZeigen: Häkchen (.haken) statt Knopf, Sortierung nach Stimmen beim Öffnen, Strichliste als SVG (striche), neuer Strich wird gezogen; Skizzen ohne Unschärfe am Rand, Trennstrich und Marker in skizze.css.'],
    ['20:40', 'Neue Arena-Methode sprechen: Web Speech API (de-DE) schreibt mit, Server fragt bis zu vier Runden nach und bewertet die Kernpunkte als ok, zum Teil oder fehlt. Ohne Mikrofon geht es per Tippen.'],
    ['20:50', 'gratisVersuch prüft bei response_format json_object das JSON (ohne Strom sofort, mit Strom am Ende) und weicht sonst wie bei einem Abriss aus; Test mit und ohne Strom. sprechSchritt: OHR.rec = null, onresult verwirft späte Ergebnisse der alten Erkennung.'],
    ['20:58', 'psTest(t): PS-Einheit mit Häkchen zählt nur als PS-Test, wenn die Syllabus-Zeile mit dem Datum „Test“ nennt (ohne Zeile gilt das Häkchen); psQuellen lädt die Unterlagen einmal je Sitzung; Prompt nimmt Einheiten ohne Test aus. Briefing neu: Zettel + Karteikarten (karteKnopf gemeinsam mit der Karteikarten-Seite)'],
    ['21:15', '/api/laeuft zählt neben Wochen- und Stoff-Aufträgen alle laufenden KI-Anfragen (Summe aus LAEUFT); lernhelfer-update wartet damit vor dem Neustart auch auf Chats und Zusammenfassungen, höchstens 30 min.']] },
  { d: '2026-12-09', k: [
    ['01:22', 'Fotos und Scans hochladen', 'Altklausuren gibt es oft nur als Foto oder Scan. Bisher stand dann „Hinzugefügt“, obwohl kein Wort gelesen war. Jetzt schreibt die KI solche Seiten ab, auch einzelne Fotos, und der Abgleich mit dem Prüfungsstoff findet die Aufgaben.'],
    ['01:32', 'Kommt bald: Notizen als Vorführung', 'Notizen in der Vorlesung steht jetzt groß oben, als kleine Vorführung auf einem iPad unter Pauspapier: Jemand tippt und schreibt mit, kreist eine Frage ein und bekommt einen Zettel aus der passenden Folie. Mit Maus oder Finger schaust du durchs Papier genauer hin.', 1, 3],
    ['01:33', 'Abschreiben mit DeepSeek', 'Fotos und Scans schreibt jetzt DeepSeek ab, für einen Bruchteil des Preises. Auch das Erklären von Formeln, das Bewertungsschema im Notentracker und das Skript zum Anhören laufen darüber. Gemini bleibt nur, wo die KI hören oder Videos sehen muss.'],
    ['01:36', 'Prüfungsstoff Woche für Woche', 'Der Prüfungsstoff ist jetzt eine Zeitleiste: Jede Vorlesung steht in ihrer Semesterwoche, zugeklappt nur Titel, Termin und wie viel du schon abgehakt hast. Fast alles landete vorher unter „Ohne Woche“, weil die App die Woche nur aus den Wochenausgaben las und dabei oft die falsche oder gar keine fand. Jetzt zählt zuerst der Termin aus dem Syllabus. Oben stehen Prüfungstermin, Fortschritt und wie viele Themen am Tag es bis dahin noch sind; was laut Syllabus feststeht, ist nach Art sortiert und aufklappbar.'],
    ['01:50', 'Kommt bald: auch Kurs-Radar als Vorführung', 'Kurs-Radar hat jetzt auch eine eigene Vorführung: ein Hörsaal von oben, in dem Antworten ankommen. Die falschen fliegen ohne Namen ins Radar auf einem Handy, dort werden sie zu Themen mit Anteilen, und ein Tipp führt zum Nachschauen. Das Pauspapier über beiden Vorführungen macht nur noch leicht unscharf.', 1, 3],
    ['02:12', 'Diagramme in Folien', 'Bisher kam von einer Folie nur der Text in die App, ein Diagramm oder Foto darauf fehlte. Jetzt findet die App beim Hochladen die Seiten mit Abbildungen und lässt sie von der KI beschreiben, mit Achsen, Kurven, Beschriftungen und Zahlen. Lernhilfen, Quiz und Prüfungsstoff wissen damit auch, was auf den Schaubildern steht. Der Abgleich am PC macht das ebenfalls, einmal je Datei.'],
    ['02:12', 'Ohne Nachdenkpause', 'Formeln erklären, Fotos abschreiben und die Quizfragen im Campus-Spiel kommen jetzt ohne Nachdenkpause: eine Formel ist in gut 3 statt bis zu 15 Sekunden erklärt, ein Quiz in 5 bis 10 statt fast 30 Sekunden, bei gleicher Qualität. Thema lernen und das Campus-Quiz laufen jetzt auch mit DeepSeek.'],
    ['08:59', 'Kein Umweg mehr übers Gratis-Modell', 'Das kostenlose Modell muss immer nachdenken und lehnt Anfragen ohne Nachdenkpause ab. Formeln erklären und Fotos abschreiben gingen deshalb erst dort ins Leere und dann über DeepSeek. Jetzt gehen sie gleich zu DeepSeek und sind dadurch etwas schneller.'],
    ['09:09', 'Strengerer Blick auf eigene Bilder', 'Der Präsentations-Ersteller hat ein gestelltes Stockfoto mit Wasserzeichen und nur 364 Pixeln Breite eingebaut, nur weil es zum Thema passte. Jetzt schreibt die KI zu jedem hochgeladenen Bild zuerst die Mängel auf und lehnt Wasserzeichen und Symbolfotos ab. Außerdem misst die App auf jeder fertigen Folie, wie stark ein Foto am Beamer vergrößert wird, und lässt zu große Rahmen verkleinern.'],
    ['09:59', 'Präsentationen im Stil des Pitches', 'Der Präsentations-Ersteller ist neu gebaut. Die KI schreibt nur noch den Inhalt: die Kernaussage, je Folie eine Behauptung als Überschrift mit einem Beleg dafür, und das Skript. Gesetzt wird jede Folie von festen Bausteinen im Stil des Pitches: ruhig, eine Akzentfarbe, Marker auf dem wichtigsten Wort. Angebot und Nachfrage, Balken und Verläufe werden als echtes Diagramm gezeichnet. Danach streicht ein Lektorat, was nicht trägt, und eine Kritik prüft jede Folie mit Screenshot und bessert bis zu zweimal nach. Zur Wahl stehen drei feste Looks. Wünsche an die KI gehen bei Präsentationen ab heute, ältere lassen sich weiter von Hand bearbeiten.'],
    ['11:36', 'Präsentationen, die nicht alle gleich aussehen', 'Bisher sah jede Präsentation aus dem Präsentations-Ersteller aus wie der Pitch. Jetzt bekommt jede drei eigene Looks zur Wahl, gemischt aus zehn Farben, vier Hintergründen, sechs Schriftpaaren (darunter Bodoni, eine Buchschrift und die Schrift aus LaTeX), drei Arten zu markieren und drei Rahmen. Jeder Kontrast wird nachgerechnet, damit alles am Beamer lesbar bleibt. Gefällt keiner, mischt „Neu mischen“ drei andere. Wer eine Folie seines Instituts als Bild oder PDF anhängt, bekommt deren Farben. Dazu hat jede Folienart jetzt zwei bis drei Aufbauten, die sich abwechseln, und es gibt neue Arten: 2×2-Matrix, Kreislauf, Verzweigung, Formel, Anteil als 100 Punkte und Skala.'],
    ['17:29', 'Hochladen trotz altem Zertifikat', 'Auf einem Windows-PC lief der Abgleich bei OLAT durch, das Hochladen brach aber mit „certificate has expired“ ab, obwohl der Browser die Seite gültig fand. Schuld war ein seit September 2025 abgelaufenes Zertifikat, das noch im Zertifikatsspeicher von Windows lag. Das PC-Programm lässt abgelaufene Zertifikate jetzt weg und lädt wieder hoch.', 0, 1],
    ['17:45', 'Private Nachrichten', 'Du kannst anderen jetzt direkt schreiben: Auf jedem Profil im Forum steht „Nachricht schreiben“, deine Gespräche liegen links unter Nachrichten. Nur ihr zwei seht sie, ein offenes Gespräch lädt neue Nachrichten von selbst nach, und wer nervt, lässt sich blockieren. Neue Nachrichten und Hinweise aus dem Forum zeigt eine rote Zahl in der Seitenleiste, am Handy ein roter Punkt am Mehr-Knopf.', 1, 2],
    ['18:24', 'Abgleich direkt nach dem Aufwachen', 'Wer den Laptop zuklappt und wieder aufmacht, startet den Abgleich oft genau dann, wenn der PC noch nicht ganz wach ist. Chrome ging dabei manchmal gleich beim Start wieder zu, und der Abgleich brach mit einem Fehler ab. Jetzt wartet das PC-Programm zehn Sekunden und startet Chrome ein zweites Mal.', 0, 1],
    ['18:40', 'Prüfungsstoff als Sammelauftrag', 'Den Prüfungsstoff rechnet die KI jetzt als Sammelauftrag: Die Anfrage reiht sich beim Anbieter ein und kommt dran, wenn dort Platz ist. Das kostet etwa ein Drittel, dauert aber je Datei ein paar Minuten länger. Weil die Liste ohnehin im Hintergrund entsteht, fällt das kaum auf. Vorher habe ich beide Wege an echten Vorlesungsfolien verglichen: dieselben Themen, alle Folien abgedeckt. Klappt der Sammelauftrag einmal nicht, geht die Anfrage wie bisher direkt.', 1, 2],
    ['18:48', 'Ehrliche Zeitangabe beim Prüfungsstoff', 'Beim Prüfungsstoff steht jetzt ein Zettel, warum das Erstellen dauert: Jede Folie wird ganz gelesen und jeder Eintrag gegen die Folien geprüft. Die Zeitangabe richtet sich nach der Zahl der Dateien, und der Zettel sagt dazu, dass die App dafür nicht offen sein muss.', 0, 1],
    ['20:24', 'Bestätigungsmail im Spam-Ordner', 'Die Mail mit dem Bestätigungslink landet bei den meisten im Spam- oder Junk-Ordner, und viele haben sie deshalb nie gefunden. Jetzt steht das gleich nach dem Registrieren, im Hinweis oben und unter Konto fett da, zusammen mit dem Betreff, nach dem man suchen kann.', 0, 1],
    ['20:39', 'Tippfehler in der E-Mail-Adresse', 'Manche Mails kamen gar nicht an, weil sich beim Registrieren ein Tippfehler eingeschlichen hatte, etwa student-uibk.ac.at statt student.uibk.ac.at. Jetzt fragt die App bei solchen Adressen „Meintest du …?“ und korrigiert sie auf Fingertipp. Eine Adresse, die es gar nicht gibt, nimmt sie nicht mehr an. Nach dem Registrieren steht groß und markiert, wohin die Mail ging, und mit „Adresse falsch? Ändern“ lässt sich die Adresse gleich dort richtigstellen.', 0, 2],
    ['21:05', 'Gedrehte Scans richtig gelesen', 'Ein quer oder kopfüber fotografiertes Blatt hat die KI bisher teils falsch abgeschrieben, manchmal standen sogar erfundene Sätze darin. Fotos und Scans liest jetzt ein anderes Modell: In einem Test mit 33 schwierigen Seiten las es auch gedrehte Blätter fast fehlerfrei und beschrieb Abbildungen genauer. Was du heute schon hochgeladen hast, ist unter Unterlagen markiert. Lade es einfach noch einmal hoch, die neue Abschrift ersetzt dann die alte.'],
    ['21:06', 'Schlüssel am PC verschlüsselt', 'Der Schlüssel, mit dem das PC-Programm in deinen Speicher hochlädt, lag bisher lesbar in einer Datei auf dem PC. Jetzt ist er wie dein Uni-Login mit deinem Windows-Konto verschlüsselt, am Mac liegt er im Schlüsselbund. Schon eingerichtete PC-Programme stellen beim nächsten Abgleich von selbst um. Außerdem prüft jetzt schon das Einrichten, ob das PC-Programm wirklich von mir signiert ist, nicht erst das automatische Update.', 0, 2]], t: [
    ['01:22', 'pdfText: Seiten unter 20 Zeichen werden mit pdf.js gezeichnet (2000 px) und von bildText abgeschrieben (Funktion abschrift, Server erzwingt das Modell, Rang 0), höchstens 6 zugleich; Leer-Prüfung ohne [Seite N]-Marken (vorher galt ein Scan als gelesen); JPG/PNG/HEIC direkt, in ZIP-Dateien nicht; KI-Fehler bei reinen Bild-PDFs wird angezeigt. Test-Tageslimit 100 $.'],
    ['01:32', 'baldZeigen: Notizen als Bühne (notizSzene, einmal gebaut): SVG-Szene im 16-s-Takt per requestAnimationFrame (Tippen per clipPath, Stift folgt getPointAtLength, Lasso per Maske mit laufenden Ameisen, Zettel-Zeilen gestreamt, Pfeil und Marker auf der Folie); Pauspapier per backdrop-filter, Guckloch als radial-gradient-Maske folgt Handlung oder Zeiger; am Handy zoomt und schwenkt die viewBox; läuft nur sichtbar (IntersectionObserver), bei reduzierter Bewegung Endbild; Randnotizen per Container Query.'],
    ['01:33', 'ABSCHRIFT_KI, FORMEL_KI/FX_KI, BEW_KI, HOER_SKRIPT: deepseek/deepseek-v4.1-flash-1017 mit reasoning low (nimmt laut OpenRouter Bilder; gemessen Abschrift 40 s und 0,1–0,2 ct je Seite, Formel 7 s); MODELLE nimmt KURZ_KI.model; bis 6 Seiten zugleich'],
    ['01:36', 'stoffZuordnung in stoff.mjs (Test in stoff.test.mjs): Datum je Foliendatei = Termin laut rahmen.plan, sonst früheste Ausgabe mit ≥ 2 erklärten Themen, zwischen den Nachbardateien geklemmt; Ziel je Unterthema per Jaccard der Seiten (Wiederholungs-Ausgaben schlucken keine Links mehr), Überschrift zählt 0,2, Ausgaben ohne Quelle-Zeile nur bis 14 Tage nach dem Termin. stoffQuelle: „und“ trennt Quellen nur nach Seitenzahl/Endung (vorher zerfiel „Von Tulpen und Bitcoins.pdf“). tWorte: Ligaturen (NFKC) und abgetrennte Umlaute („M¨arkten“), stoffRahmenHash mit Präfix 2 → Syllabus wird einmal neu gelesen. stoffZeigen: Zeitleiste nach Montag (.stoff-woche, Semesterwoche ab erster Ausgabe aller Fächer), Zeile je Datei (.stoff-auf, Zähler je Unterthema), Überblick mit nächster VO-Prüfung (Noten/Ausgabe, ohne PS), .stoff-balken ohne Stift, Syllabus-Angaben je Art (.stoff-art); Umschalter Themen/Wochen entfernt.'],
    ['01:50', 'Kommt bald: gemeinsamer Bühnen-Motor buehne(id, label, inhalt, still, bauen) für Takt, Guckloch, Handy-Kamera, Zeiger und Sichtbarkeit; notizSzene und radarSzene liefern nur noch SVG und t => Guckloch-Ziel. Pauspapier zweilagig (blur 0.9px und 1.3px, je eigene radiale Maske) statt 3.6px mit Ring. Radar: Hörsaal-Fächer aus Bögen, 24 Marken, 10 Flugbahnen (quadratische Bézier) zu drei Blips, Strahl mit Keil, Balken und Prozente zählen hoch. Alte Listen-Darstellung (bald-liste, bald-idee, bild-Skizzen) entfernt.'],
    ['02:12', 'grafikSeiten: jede Seite 400×300 ohne Schrift zeichnen (getPathGenerator auf markierten Leinwänden stumm, fillText leer), Median-Vorlage über alle Seiten abziehen, ab 0,8 % abweichender Punkte → Seite (2000 px) mit Auftrag GRAFIK über abschrift, nurAbbildungen filtert „[Abbildung: …]“/„Keine“; geeicht an VWL vo5, BWL VO_05/EH 2, Mathe Thema 1. holen.py: dieselbe Suche (GRAFIK_JS, test_holen prüft Gleichheit mit index.html) im Headless-Browser vor browser.close(), pdf.js vom Server mit sha384-Pin, /api/ki mit dem PC-Schlüssel nur für abschrift, Ergebnis je SHA-256 in .abbildungen.json, höchstens 150 Seiten je Lauf, Fehler = Warnung. reasoning none für FORMEL_KI/FX_KI/ABSCHRIFT_KI und Campus-Quiz (gemessen Formel 3,5 s statt 6–15 s, Quiz 5–10 s statt 27 s, minimal denkt mehr als low), Vorgabe Thema DeepSeek 1017, Campus DEFAULT_MODEL DeepSeek 1017 statt des bei OpenRouter entfernten gemini-2.5-flash.'],
    ['08:59', 'gratisFuer: Anfragen mit reasoning effort none oder enabled false überspringen das Gratis-Modell (Muse antwortet sonst 400 „Reasoning is mandatory“, 8× im Log vom 09.12.); Test in test.mjs.'],
    ['09:09', 'folien.mjs: Story-Prompt verlangt je hochgeladenem Bild zuerst „flaws“ (Auflösung gegen Grenze, Schärfe, Wasserzeichen/Bild-ID, gestelltes Symbolfoto), Wasserzeichen und Symbolfotos immer ablehnen; Grenze maxZeigen = Pixel × SCHARF (1,6) × 1600/1920 steht im Story- und Bau-Prompt. MESSEN (jetzt async) misst je JPEG-Hintergrund die Vergrößerung am 1920-px-Beamer (vergroesserung() für cover, contain, Prozent und px, auch unter Verläufen) und meldet über SCHARF einen Messfehler mit Zielgröße; Test in test.mjs, geprüft in Headless-Chrome.'],
    ['09:59', 'Präsentations-Ersteller neu: KI liefert je Folie JSON (13 Arten in server/folien/bausteine.mjs: title, number, statement, evidence, steps, compare, chart mit market/bars/line als SVG, objection, timeline, list, photo, closing, sources); pruefen() kürzt auf feste Grenzen und fällt auf statement zurück, rendern() escaped jeden Text. Ablauf recherche → story → lektorat → looks (3 THEMEN, nur CSS-Variablen, Empfehlung Look 0) → wahl → setzen → kritik (7 Kriterien, bis 3 Runden, beste Fassung nach Messfehlern, dann Note). Umsetzen liefert {slide}, Decks ohne JSON je Folie → 409. MESSEN: Quellenzeile ab 18 px, Wörter 40 Hinweis / 60 Fehler, ruhige Arten ohne Leerraum-Hinweis. Entfernt: KI-HTML/CSS-Bau, Art Directors, Jury, Google-Fonts-Einbau für neue Decks, stile.csv/schriften.csv, 9 ungenutzte Leitfäden. Kritik darf ein nur schmückendes Foto herausnehmen (nutzerbilder.folie → 0 mit Grund); Schritt-Text 28 px, Quellen 26 px nach dem ersten echten Lauf (10 Folien, 5 Min.). Tests: alle Arten, Escaping, Marktdiagramm, Ablauf mit Lektorat, Nachbessern und herausgenommenem Foto.'],
    ['11:36', 'Look-Baukasten in server/folien/bausteine.mjs: AKZENTE (10), GRUENDE (4 oder Hex), SCHRIFTEN (6; neue woff2: Bodoni Moda, Alegreya Sans, Source Serif Italic, CMU Serif), HERVOR (3), RAHMEN_ARTEN (3). lookFarben rechnet jede Farbe gegen WCAG-Kontrast (bis(); Hauch, Akzent und Marker regeln sich nach), Test über alle Akzente × Gründe plus Hex-Grenzfälle. looksVorschlagen(wunsch, samen, ausser, fest): 3 Looks, verschiedene Schrift und Farbe, der erste hell, höchstens einer dunkel. POST /api/folien/mischen (höchstens 12, lookAlt schließt alte aus). Vorlage: Client liest Grund und Akzent per Canvas-Histogramm (PDF über pdfjsLaden), Server prüft Hex und JPEG, v-1 geht an die Story. LAYOUTS je Art, layoutsVerteilen in deckOrdnen (Nachbarn nie gleich), Klasse v-…; neue Arten matrix, cycle, flow, formula, Diagramme share und scale.'],
    ['13:43', 'holen.py: jeder OLAT-Browserkontext (unsichtbar, Login-Profil, sichtbares Login-Fenster) mit user_agent = echte Browser-Kennung + „Lernhelfer/1.0 (+https://lernhelfer.xyz)“, damit die Zugriffe des PC-Programms erkennbar sind. Als user_agent statt Kopfzeile, weil Chrome eine Kopfzeile bei Weiterleitungen zum Uni-Login verliert. test_probelauf prüft die Kennung jeder OLAT-Anfrage, auch Downloads und Klicks.'],
    ['17:29', 'holen.py: Windows-Vertrauensspeicher (CA + ROOT wie ssl.load_default_certs) ohne abgelaufene Zertifikate (nur_gueltige, notAfter aus get_ca_certs) als HTTPS-Opener. Python/OpenSSL nimmt mit trusted-first ein abgelaufenes Zertifikat aus dem Speicher statt des gültigen vom Server; hier das alte ISRG-Root-X2-Kreuzzertifikat (bis 15.09.2025) gegenüber der Kette YE2 → Root YE → X2 (Kreuz bis 2032) → X1. Nachgestellt und behoben; Test test_zertifikate.'],
    ['17:45', 'Nachrichten: Tabellen dm (von, an, text, zeit, gelesen) und dm_block, beide on delete cascade; GET /api/nachrichten (Gespräche mit Zahl ungelesen), GET /api/nachrichten/verlauf (die letzten 300, ansehen = gelesen), POST /api/nachrichten (senden oder blockieren, blockiert gilt in beide Richtungen). Ein neues Gespräch nur mit Forum-Namen auf beiden Seiten, antworten immer, 40 je 15 min. navZahl setzt die Zahl als data-hinweise (jetzt rot) für Forum und Nachrichten; GET /api/zaehler jede Minute und beim Zurückkommen, ein offenes Gespräch alle 10 s. Im Export enthalten; Test in test.mjs.'],
    ['18:24', 'holen.py: starte(los) um p.chromium.launch (olat_login) und launch_persistent_context (profil): TargetClosedError beim Start → 10 s warten, zweiter Versuch, erst dann Absturz (Anlass: Abbruch am 08.12. in p.chromium.launch, Lauf direkt nach Standby; StartWhenAvailable holt verpasste Läufe beim Aufwachen nach); Test test_starte.'],
    ['18:40', 'kiFetch: Prüfungsstoff-Auftrag (b.batch) nach dem Gratis-Modell als OpenRouter-Batch (POST /batches, deepseek-v4.1-flash-1017, provider only morph, reasoning max; Together nahm keinen Batch an), Abfrage alle 30 s mit Kommentarzeile gegen AUFTRAG_STILLE, Antwort als ein Strom-Stück; Fehler oder 20 min → dieselbe Anfrage normal, 30 min ohne Batch. Vergleichslauf vorher (VWL VO 4 und 12): ein Drittel der Kosten, 5–6 statt 2–4 min je Datei, dieselben Themen. gratisVersuch: finish_reason im ersten Stück zählt (kurze Gratis-Antworten galten als abgerissen und gingen noch einmal an DeepSeek). Test-Attrappe für /batches.'],
    ['18:48', 'stoffZettel(n): .pr-zettel mit Dauer aus der Zahl der Teile (je 5 gleichzeitig: 5 bis 10+5 Minuten je Runde), vor der ersten Liste (statt „5 bis 10 Minuten“) und im laufenden Server-Auftrag; ohne Konto bleibt der alte Hinweis.'],
    ['20:24', 'Spam-Hinweis in der Willkommens-Meldung, im Banner h-mail, im Konto-Schritt k-mail (fett, mit Betreff), auf mailNochmal, in der Anleitung sowie in den 403-Meldungen von server.mjs ohne Bestätigung.'],
    ['20:39', 'adresseVorschlag (MAIL_DOMAINS, tippAbstand = Abstand mit Vertauschen; uibk-Varianten, gmail/googlemail/icloud nur .com, sonst nächste bekannte Domain bis 1 bzw. 2 Zeichen, .con/.cmo → .com; nur andere Endung bei bekanntem Anbieter zählt nicht) und vorschlagHinweis unter dem Feld, fragt vor dem Absenden einmal nach. Server: mailbar() per MX-Abfrage (ENOTFOUND/ENODATA → 400, DNS-Störung lässt durch) beim Registrieren und Adresswechsel; POST /api/email-aendern nur unbestätigt, löscht alte Bestätigungs-Marken. mailZiel() zeigt die Adresse im Banner und unter Konto mit Ändern-Formular. Tests in test.mjs.'],
    ['21:05', 'kiVorbereiten: abschrift ohne nurPc bekommt b.gratisDenken = low (gratisDenken vom Gerät wird vorher gelöscht). gratisFuer lässt solche Anfragen trotz effort none zum Gratis-Modell, gratisVersuch schickt dort reasoning low, der Ersatz bleibt DeepSeek 1017 ohne Nachdenken. Der PC-Abgleich (nurPc, nur gerade Folien) bleibt DeepSeek, damit das Gratis-Tageslimit frei bleibt. Messung in brainstorming/abschrift-vergleich: gedrehte Seiten DeepSeek 45–96 %, Muse 97–100 %; Abbildungen 87 gegen 97 % (blinder Richter). unterlagenAlt: Uploads vom 09.12. ohne lesart 2 zeigen „Bitte noch einmal hochladen“. Tests in test.mjs.'],
    ['21:06', 'holen.py: zugang() entschlüsselt token aus zugang.json (token_dpapi per DPAPI, am Mac Schlüsselbund „Lernhelfer Zugang“); zugang_sichern() stellt Klartext alter Installationen nach der Sperre um und ersetzt die Datei erst nach erfolgreicher Rückprobe; zugang_kaputt meldet einen unlesbaren Zugang vor OLAT. einrichten.ps1 verschlüsselt per ProtectedData (CurrentUser), einrichten-mac.sh ruft zugang_sichern. Beide Einrichten-Skripte prüfen holen.py.sig vor dem ersten Start mit eingebettetem Ed25519-Prüfcode (gleicher Schlüssel wie SIGNATUR); Tests in test_holen.py.']] },
  { d: '2026-12-11', k: [
    ['01:50', 'Eine Ausgabe je Vorlesung', 'Jede Ausgabe trägt jetzt das Datum der Vorlesung, die sie zusammenfasst, nicht das Datum, an dem sie entstand. Gibt es keine neue Vorlesung, entsteht keine neue Ausgabe: Der Lernhelfer sagt dann klar, dass die letzte schon zusammengefasst ist, statt die Wiederholung jede Woche noch einmal zu schreiben.']], t: [
    ['01:50', 'einheit(): Tage aus dem Semesterplan (pruefungsstoff.json rahmen.plan, nur wenn ein Datum zum Stundenplan passt), sonst Stundenplan; heute zählt eine VO erst nach ihrem Ende; titel/datei/naechste/plan. drucke(): Dateiname = Tag der Einheit, Stand bleibt d; vorhandene Ausgabe zur Einheit → keineNeue() fragt, schreibt nur diese neu. schlussHinweis() auf der neuesten Ausgabe nach der letzten Einheit; Alle Fächer neu erstellen überspringt Fächer ohne neue Einheit. planFuer markiert die Einheit aus einheit(), Ersatztermine als eigene Zeile, VO-Termine ohne Plan-Eintrag „ohne neuen Stoff“. Test in test.mjs.']] },
  { d: '2026-12-16', k: [
    ['18:53', 'Die Mitschrift ist in der Beta', 'Ich habe den automatischen OLAT-Abgleich auf die Startseite geholt. Schreib direkt neben dem Folientext mit. Wenn ein Zeichen unklar ist, kreise es ein. Du kannst dir die Stelle erklären lassen und dich gleich selbst testen.'],
    ['18:53', 'Mit deinem Konto in die Beta', 'Übernimm einmalig deinen bisherigen Stand oder fang bei null an. Wenn du möchtest, liefert dein bisheriger Abgleich weiterhin neue Unterlagen in die Beta. Deine Mitschriften und Fortschritte bleiben hier.']], t: [
    ['18:53', 'Eigener Beta-Dienst mit separater Datenbank. Die Anmeldung läuft über das bisherige Konto. Beim Import lässt sich der OLAT-Abgleich freigeben. Die Beta ruft dafür selbst keine OLAT-Seiten auf.'],
    ['18:53', 'Mitschrift pro Fach und Datum, Stift und Lasso, lokales PDF, Folientext, KI-Erklärung mit Zitatabgleich, Abruffrage und Karteikarte.'],
    ['18:53', 'PC-Kopplung mit Einmalcode, Versionsprüfung beim Speichern, Prüfung auf vollständige Ausgaben und feste Zuordnung der Übung zur ausgewählten Einheit.']] },
  { d: '2026-12-17', k: [
    ['07:30', 'Jede Vorlesung nur einmal', 'Manche Vorlesungen laufen in zwei Gruppen an verschiedenen Tagen mit denselben Folien. Der Lernhelfer hat beide Tage gezählt, darum standen in VWL 20 statt 13 Vorlesungen in der Liste, manche doppelt. Jetzt zählt jede Vorlesung einmal, und zwar an dem Tag, der in deinem Stundenplan steht.']], t: [
    ['07:30', 'einheit() und semester.mjs einmal(): Plan-Einträge mit gleicher datei (sonst titel) sind eine Einheit; behalten wird der Tag mit eigenem VO/VU-Termin (PS zählt nicht), ohne Termin der erste. Test in test.mjs.']] },
  { d: '2026-12-22', k: [
    ['22:40', 'Für jedes Studium', 'Der Lernhelfer kannte bisher nur die vier Fächer aus meinem ersten Semester wirklich gut. Jetzt sind alle Fächer gleich: Jedes hat eine Farbe, steht alphabetisch in der Liste und bekommt die richtigen Termine aus deinem Kalender, auch wenn Fächer ähnlich heißen, zum Beispiel Organische und Anorganische Chemie.', 1, 3],
    ['22:40', 'Dein Studium nur, wenn du es angibst', 'Wer nichts eingetragen hatte, wurde wie jemand im 1. Semester Wirtschaftswissenschaften behandelt. Jetzt bleibt das Feld leer, bis du es ausfüllst. Schau kurz unter Konto nach, ob dein Studium stimmt.', 0, 1]], t: [
    ['22:40', 'fachZu() in beta/fach.mjs ist die eine Regel für Beta und Server: frühester Fachname im Titel, an derselben Stelle der längste, sonst Wortende, dann Wortanfang. LV_FACH und ORDNUNG entfallen, Fachfarben entstehen aus der Fachliste. Geprüft mit 75 echten Kurstiteln.'],
    ['22:40', 'Automatik holt vergangene Termine ohne eigene Datei nicht mehr nach. sw.js merkt sich 404 und lädt fach.mjs beim Einrichten vor, offlineLeeren() löscht den richtigen Speicher. Zusammenlegen folgt Ketten, Speichern im Profil lässt Unbekanntes stehen.']] },
  { d: '2026-12-23', k: [
    ['00:25', 'Kommt bald: dein Semester in Obsidian', 'Neue Vorführung über dem Kurs-Radar: In der Wochenausgabe stecken unsichtbare Verknüpfungen. Die Begriffe fliegen in die Notiz-App Obsidian und wachsen dort zu einem Netz über alle Fächer. Fahr über einen Begriff oder tipp ihn an, dann geht seine Notiz auf.', 1, 3],
    ['12:15', 'Begriffe antippen', 'In der Wochenausgabe sind die Fachbegriffe jetzt fein unterstrichen. Tipp einen an, dann zeigt ein Zettel, was er bedeutet, worauf er aufbaut, wofür du ihn brauchst und womit man ihn leicht verwechselt. Von dort springst du weiter zum nächsten Begriff. Die Verbindungen entstehen beim ersten Öffnen im Hintergrund, das Neueste zuerst. Passt eine nicht, nimmst du sie mit „Passt nicht“ heraus, und sie kommt nicht wieder.', 1, 4],
    ['13:06', 'Begriffsnetz', 'Neue Seite unter „Alle Werkzeuge“: Sie zeigt, welche Begriffe aufeinander aufbauen, für eine Wochenausgabe oder das ganze Semester. Oben wechselst du zwischen zwei Ansichten: Auf der Karte siehst du alles auf einmal, der Lernweg ordnet die Begriffe von der Grundlage bis zum Ziel. Tipp einen an, dann leuchtet auf, was du dafür brauchst. Volle Punkte hast du schon gewusst, leere noch nicht. Das Netz ersetzt die Vorschau auf Obsidian unter „Kommt bald“.', 1, 4],
    ['21:37', 'Verlorenes „false“ entfernt', 'In der Suche am Handy und auf manchen Fachseiten stand unter dem Inhalt das Wort „false“. Es ist weg.', 0, 1]], t: [
    ['00:25', 'obsidianSzene(): 34 Begriffe und 45 Fäden mit fester Lage, Zähler zählt nur Gezeichnetes. buehne() gibt der Szene jetzt Zeiger, Zeitschritt und Ausschnitt mit, szene.halt hält den Takt an, solange jemand im fertigen Netz stöbert. Die Notiz liegt als eigene Lage über dem Pauspapier. Fingertipp gilt 4 statt 2,5 s. Tests in test.mjs und test_beta.py.'],
    ['12:15', 'Begriffsnetz: server/netz.mjs fragt die KI je 40 neue Begriffe nach „baut auf“ und „nicht verwechseln“ und lässt nur durch, was die Regeln erlauben (höchstens drei Grundlagen und ein Gegenstück je Begriff, keine Kreise, keine Abkürzungen, in andere Fächer höchstens eine). beta/netz.js unterstreicht je Teil das erste Vorkommen, auch gebeugt oder als Kürzel; die Textsuche stiftet nie eine Verbindung. An 180 zufälligen Verbindungen aus echten Ausgaben geprüft: 92 % stimmen genau.'],
    ['13:06', 'Seite #/netz, #/netz/Fach und #/netz/Fach/Datum/Begriff: beta/netzbild.js rechnet die Karte mit Kräften und den Lernweg in Spalten, ohne Zufall und ohne Bibliothek, gezeichnet als SVG mit Pfeiltasten. 1500 Begriffe stehen am PC in unter einer halben Sekunde. Namen überlappen sich in einer Ausgabe nie, am Handy zeigt die Karte die Umgebung des gewählten Begriffs und der Lernweg eine Liste. Tests in netzbild.test.mjs und test_beta.py.'],
    ['21:37', 'append und replaceChildren schreiben false, null und undefined von sich aus als Wort auf die Seite. Eine gemeinsame Stelle neben el() lässt solche Werte jetzt weg, server/test.mjs prüft das.']] },
  { d: '2026-12-25', k: [
    ['01:31', 'Deine Vorlesungen zuerst', 'Die Startseite zeigt jetzt nur noch, worum es geht: je Vorlesung eine Zeile mit der neuesten Wochenausgabe, einem Bild und dem wichtigsten Satz. In der Ausgabe selbst sind die Knöpfe vor dem Text weg, am Ende geht es direkt mit der nächsten Vorlesung weiter. Mitschrift und Begriffsnetz stehen im Menü und in jeder Ausgabe, alles Übrige findest du unter „Alles andere“.', 1, 4],
    ['18:43', 'Fehler sagen, was los ist', 'Lässt sich etwas nicht laden, steht jetzt auf jeder Seite ein verständlicher Satz und ein Knopf für den nächsten Versuch. Ohne Netz sagt oben eine Zeile, dass du offline bist und weiterlesen kannst. Lädt dein Konto gerade nicht, siehst du genau das statt der Ansicht für neue Besucher, und die Seite öffnet sich von selbst, sobald es wieder geht.', 1, 3]], t: [
    ['01:31', 'tag.js zeichnet die Startseite neu, die Vorschau nimmt das erste Schaubild der Ausgabe. Welche Ausgaben schon offen waren, merkt sich der Server (uni_aktiv), damit der Haken auf allen Geräten stimmt. Kurzfassung, geführter Weg und Üben bleiben unter eigenen Links.'],
    ['18:43', 'sw.js nimmt bei 502 und 504 die letzte gemerkte Antwort, nur nie für JSON aus dem Konto (außer Profil, Kurse und Abgleich): Das schreibt die App zurück, und ein alter Stand überschriebe den neuen. Ist die Sitzung abgelaufen, leert er den Speicher. Der Start wartet auf DOMContentLoaded, denn beta/*.js hängt der Server erst hinten an. api, gh und anfrage holen über hole(): Ohne Antwort bleibt es ein TypeError, aber mit deutschem Satz. ladeFehler() ist der gemeinsame Baustein aus Satz und Knopf. Was gleich zurückgeschrieben wird, liest die App mit X-Frisch, damit nie ein gemerkter Stand den neuen überschreibt.']] },
  { d: '2026-12-26', k: [
    ['19:09', 'Lesen, tippen, weiter', 'Eine Wochenausgabe beginnt jetzt mit dem Wichtigsten und gleich dazu einer Frage zum Antippen. Danach geht es Teil für Teil weiter, daneben liegt die echte Folie, groß mit einem Tipp. In langen Teilen kommt zwischendurch eine kurze Frage, und wenn du alles verstanden hast, wartet ein Stempel und die nächste Vorlesung. Übungsaufgaben, Formeln, Lexikon und deine Fragen liegen zugeklappt darunter, die Lösungen kommen Schritt für Schritt. Anhören hat einen eigenen Knopf. Auf der Seite eines Fachs siehst du jetzt auch im Proseminar, worum es in jeder Einheit ging.', 1, 3],
    ['07:46', 'Eine Vorlesung, eine Frage', 'Ganz oben liegt jetzt die eine Vorlesung, die als Nächstes dran ist, und daneben eine einzige Frage. Ist morgen Prüfung, liegt dort das Briefing. Für deine Serie zählt ein Tag, sobald du eine Frage beantwortet hast, und erst dann fragt dich die Seite, ob sie dich morgen erinnern soll. Während eine Ausgabe entsteht, kannst du dir Bescheid sagen lassen und die App schließen. Dazu öffnet sich die Startseite deutlich schneller.', 1, 3],
    ['02:20', 'Ohne Konto gleich zu sehen, worum es geht', 'Wer zum ersten Mal kommt, sieht eine Vorlesungsfolie. Ein Tipp auf eine Zeile, und daneben steht, was sie heißt. Ein ganzes Beispiel lässt sich ohne Konto lesen. Eigene Folien wählst du zuerst aus, das Konto entsteht dabei in einem Schritt, und die erste Ausgabe beginnt von selbst. Seiten, auf denen noch nichts liegen kann, sagen jetzt, was dort einmal steht und wie du hinkommst.', 1, 3],
    ['01:10', 'Zehn Einträge statt vierundzwanzig', 'Das Menü hat nur noch zehn Einträge. Was zusammengehört, hängt oben auf der Seite an Reitern: Karteikarten und Arena unter „Üben“, Stoff, Training und Briefing unter „Prüfung“, Kalender, Noten und Onlinetests unter „Termine und Noten“. Das Briefing vor der Prüfung findest du damit auch ohne Umweg, und das gewählte Fach bleibt von Reiter zu Reiter stehen. Alle alten Links gehen weiter, Forum und Nachrichten sind vorerst ausgeblendet.', 1, 3]], t: [
    ['19:09', 'GET /api/original liefert Teilstücke (Range), so holt pdf.js nur die Seiten, die ein Teil nennt. Die Fragen in der Ausgabe entstehen ohne KI aus dem Lexikon: Der eigene Begriff wird zur Lücke, und was die Antwort verrät oder zwei richtige Antworten hätte, fällt weg. Hinter „Weiterlesen“ findet auch die Suche im Browser. Kurzfassung und geführter Weg gehen in der Ausgabe auf, ihre Adressen gelten weiter. Gezeichnet wird, sobald der Text da ist; Folien, Stundenplan und Semesterplan kommen danach an ihre Stelle. Schaubilder für eine Ausgabe werden höchstens einmal je Konto nachgezeichnet, nicht je Gerät.'],
    ['07:46', 'tag.js zeichnet eine große Karte und daneben eine Runde mit einer Frage. mein-tag wird einmal geholt statt bis zu sechsmal. Ein kleines Skript im Kopf (VORRAT) bestellt beim nächsten Besuch dieselben Daten wie zuletzt, bevor das große Skript läuft, und der Server antwortet mit 304, wenn sich eine Datei nicht geändert hat. POST /api/ausgabe/bescheid merkt sich, welches Gerät auf eine Ausgabe wartet. Die alte, nur versteckte Startseite ist gelöscht, Linien in Schaubildern sind im Dunkeln heller. Tests in startseite_pruefen und test.mjs.'],
    ['02:20', 'Gastseite ohne Seitenleiste, Beispielvorlesung unter #/beispiel, Hochladen und Registrieren in einem Formular ohne Neuladen, eigene Adressen #/anmelden und #/registrieren mit Rückkehr zur gewünschten Seite. Nach dem Bestätigen der Mail beginnt die erste Ausgabe ohne weiteren Tipp. BetaLernen.leer() zeichnet alle leeren Seiten. Zweimal schnell registrieren gibt eine klare Meldung statt eines Fehlers.'],
    ['01:10', 'GRUPPEN ordnet jede Ansicht einem Menüpunkt zu, reiterZeigen() zeichnet daraus den Kopf mit den Reitern, leisteOrdnen() führt jeden Menüpunkt zum ersten Teil, den der Tarif öffnet. Leere Teile (Onlinetests, Kurse) zeigen keinen Reiter. Das Fach unter „Prüfung“ merkt sich pruefFach(). Dazu behoben: Auf langsamen Geräten standen die Kurzfassung und „Diese Vorlesung üben“ doppelt in der Ausgabe, weil zwei Durchläufe von ausgabeZeigen gleichzeitig fertig wurden.']] },
  { d: '2026-12-27', k: [
    ['01:00', 'Jede Vorlesung mit Titelseite', 'Zu jeder Wochenausgabe entsteht jetzt von selbst eine Titelseite: das Thema als großes Wort und eine Szene dazu, gedruckt in Tinte und einer Farbe. Jedes Fach hat seine eigene, und du findest sie auch am Punkt im Menü, im Kalender und im Begriffsnetz wieder. Für ältere Vorlesungen kommen die Titelseiten nach und nach dazu.', 1, 3],
    ['05:10', 'Eine Aufgabe zum Antippen, ein Lernzettel zum Wiederholen', 'Unter jeder Wochenausgabe wartet jetzt eine Aufgabe, die du Schritt für Schritt antippst. Tippst du daneben, steht gleich da, womit du es verwechselt hast. Für später gibt es zu jeder Vorlesung einen Lernzettel: alles Wichtige auf einem Blatt, mit einem durchgerechneten Beispiel. Du findest alle eines Fachs hintereinander im neuen Reiter „Lernzettel“ und kannst sie abdecken und dich selbst abfragen. Beides entsteht von selbst, auch zu alten Ausgaben.', 1, 3],
    ['05:20', 'Jede Vorlesung steht für sich', 'Der Semesterplan nennt oft nur jedes zweite Datum. Bisher fehlten die anderen Vorlesungen in der Liste, und ihre Ausgaben standen als ältere Fassung bei der davor. Jetzt hat jede Vorlesung ihren eigenen Platz, und du siehst sofort, zu welcher noch keine Ausgabe da ist.', 1, 2],
    ['10:03', 'Eine Seite für jede Prüfung', 'Stoff, Training und Termin lagen auf drei Seiten. Jetzt hat jedes Fach neben Ausgaben und Lernzettel einen Reiter „Prüfung“: wie viele Tage noch, welche Vorlesungen dir fehlen und wie lange das dauert, was drankommt, Probeklausur und die Anmeldefrist aus dem Syllabus. Danach tippst du auf „Geschafft“, und das Fach rückt nach unten.', 1, 3],
    ['10:51', 'Termine und Noten auf einer Seite', 'Oben steht die Woche, darunter alles, was als Nächstes zählt, Onlinetests und Prüfungen in einer Liste mit Punkten, und dann deine Noten. Was du selten brauchst, etwa Kalenderdateien, alte Tests und den Verlauf, klappst du auf.', 1, 2],
    ['10:51', 'Jede Prüfung steht im Kalender, auch am Wochenende', 'Was du selbst einträgst oder verschiebst, steht jetzt auch in der Woche und in der Datei für den iPad-Kalender. Eine Prüfung am Samstag stand beim Freitag, jetzt hat sie ihren eigenen Tag. Steht am Wochenende noch etwas an, bleibt die Woche stehen, bis es vorbei ist. Ganztägige Termine heißen jetzt so, statt „00:00–00:00“.', 0, 1],
    ['19:31', 'Ein Stapel zum Üben', 'Unter „Üben“ liegt jetzt gleich die erste Karte da, höchstens zehn auf einmal, das Fach mit der nächsten Prüfung zuerst. Umdrehen, dann nach rechts wischen, wenn du es gewusst hast, sonst nach links. Im selben Stapel kommt wieder, was du falsch angetippt oder in der Mitschrift markiert hast. Darunter findest du „Nur ein Fach“, „Auf Zeit“, „Laut erklären“ und deine Karten für Anki und Quizlet. Die Arena mit Level, Challenges und Bestenliste gibt es nicht mehr, deine Serie bleibt.', 1, 3],
    ['21:20', '„Stimmt nicht“ an jeder Lösung', 'Auch eine KI irrt sich. Findest du einen Fehler, tippst du an der Lösung, der Karte oder der Frage auf „Stimmt nicht“, oder du markierst die Stelle im Text. Sie geht dann mit, du musst nichts abschreiben. Außerdem liest die App PowerPoint und Word jetzt gründlicher: Formeln, Tabellen, Schaubilder, Diagramme und Bilder kommen mit. Und bei Recht, Steuern und Behörden erklärt „Thema lernen“, was in Österreich gilt.', 1, 3]], t: [
    ['01:00', 'server/titelbild.mjs sucht zu jeder Ausgabe ein Titelwort und eine Szene, lässt daraus ein Bild zeichnen und das Wort zurücklesen, bevor es gespeichert wird. Gezeichnet wird nebenbei, die Ausgabe wartet nicht darauf. mein-tag nennt die fertigen Bilder, GET /api/titelbild liefert sie. Die Farbe eines Fachs liegt mit der ersten Titelseite fest (Tabelle fachfarbe), fachFarben() nimmt dieselbe für alle Punkte, acht statt vier. Bis ein Bild da ist, hält ein leeres Blatt den Platz, der Text springt nicht.'],
    ['05:10', 'server/lernzettel.mjs schreibt zu jeder Ausgabe eine Aufgabe und einen Lernzettel, sobald jemand sie öffnet. Ein zweites Modell löst die Aufgabe, ohne die Lösung zu kennen, der Server rechnet jede Gleichung nach, und was nach drei Runden strittig ist, fällt weg. GET /api/lernzettel liefert beides. nachreichen.mjs ist die gemeinsame Warteschlange für Titelseiten und Lernzettel. Die Ausgaben selbst bleiben unverändert.'],
    ['05:20', 'fach.mjs: planTage gibt Vorlesungen ohne Datum den freien Termin im Stundenplan zwischen ihren Nachbarn, einheitVon und ausgabeDa ordnen eine Ausgabe nach ihren Folien zu, nicht nur nach dem Tag. Seite und Server rechnen mit derselben Regel. Eine Ausgabe zu einer anderen Vorlesung wird nie überschrieben, und eine neue Schreibweise im Plan bestellt keine zweite.'],
    ['10:03', 'beta/pruefung.js zeichnet #/pruefung/<Fach> und ersetzt die Seiten für Prüfungstraining und Prüfungsstoff, #/stoff leitet dorthin um. Was in einer Ausgabe verstanden ist, zählt in der Themenliste als abgehakt, Haken von Hand gehen vor. profil.json merkt sich fertige Fächer (fertig), die Automatik lässt sie aus.'],
    ['10:51', 'termineTeile() entscheidet, ob Kalender, Onlinetests und Noten eine Seite sind; ist einer davon gesperrt, bleiben es Reiter. Die drei Adressen gelten weiter und springen zu ihrem Teil, beim Neuzeichnen bleibt die Seite stehen. testUebersicht() sortiert Tests und Prüfungen gemeinsam nach Datum. alleTermine() nimmt Prüfungen aus noten.json dazu, notenLaden() wartet auf die neueste Ausgabe je Fach.'],
    ['19:31', 'stapelBuehne() ist der gemeinsame Stapel für Üben und Lexikon, bedienbar mit Finger, Maus und Tasten; die nächste Karte ist sofort dran, während die alte noch fliegt. Karten (karten.json) und markierte Stellen (lernstellen.json) folgen derselben Regel in einordnen(), und zuletztGewusst() beantwortet für Stapel, Lexikon und Begriffsnetz dieselbe Frage. Gespeichert wird erst mit der ersten Antwort. Die Karten der neuesten Ausgaben laden zuerst, ältere danach. #/arena führt auf #/karten. Rund 550 Zeilen weniger, Tests in ueben_pruefen.'],
    ['21:20', 'lesen.js macht aus Office-Formeln LaTeX, aus Tabellen Zeilen mit Spalten und liest SmartArt, Diagramme und eingebettete Bilder. Was fehlt, steht mit der Foliennummer da. Alle Aufträge sind mit festen Beispielen gemessen und nur geändert, wo der Vergleich besser war: Was in Unterlagen wie eine Anweisung an eine KI aussieht, gilt für Fragen, Training und Lernskript nur noch als Stoff. Beträge, die sich jedes Jahr ändern, nennt Thema lernen gerundet und mit Jahr.']] },
  { d: '2026-12-28', k: [
    ['01:11', 'Wochenausgaben, auf die du dich verlassen kannst', 'Jede Ausgabe geht jetzt die Folien Seite für Seite durch, mit der Liste deines Prüfungsstoffs daneben. Danach liest eine zweite KI alles gegen die Unterlagen, rechnet nach und bessert Fehler aus, auch im Schwächen-Training. Die Absätze sind kurz, „Das Wichtigste“ steht immer oben, und die Check-Fragen fragen nicht mehr dauernd „Warum“. Bricht das Schreiben mittendrin ab, versucht es die App noch einmal, statt dir eine halbe Ausgabe zu geben.', 1, 4],
    ['01:11', 'Formeln fehlen nicht mehr in der Stoffliste', 'Die Liste zum Abhaken ließ in Mathematik Regeln weg, deren Name nicht auf der Folie steht, etwa die Potenzregel. Jetzt sind sie dabei, sobald du die Liste neu erstellst.', 0, 1],
    ['04:57', 'In der Mitschrift geht kein Strich mehr verloren', 'Was du schreibst, ist spätestens nach 15 Sekunden gesichert, auch wenn du keine Pause machst oder das iPad mitten im Strich zuklappst. Hängt das WLAN im Hörsaal oder fehlen die Folien noch, schreibst du einfach los: Beides kommt nach, sobald es da ist.', 1, 1],
    ['04:57', 'Ein Heft auf zwei Geräten', 'Am iPad mitschreiben und am Laptop ergänzen, auch gleichzeitig: Alles landet im selben Heft. Eine „Kopie“, die du von Hand zusammenführen musst, gibt es nicht mehr.', 1, 1],
    ['09:00', 'Ein Feld zum Suchen und Erklären', 'Suchen, „Thema lernen“ und Videos sind jetzt eine Seite mit einem einzigen Feld. Tippst du einen Begriff, siehst du sofort, was er heißt, wann er drankam und wo er im Begriffsnetz steht. Reicht das nicht, erklärt ihn dir ein Klick mit Bild, Beispiel und Frage. Tippfehler stören nicht, und du kannst auch eine ganze Frage oder einen YouTube-Link eingeben. Der Regler „Wie gut kennst du das?“ und die Wahl des Fachs sind weg.', 1, 3],
    ['09:00', 'Erklärungen und Videos gehen nicht mehr verloren', 'Bricht eine Erklärung ab, schreibst du sie mit einem Klick fertig. Ein Video, das du schon einmal eingegeben hast, geht sofort wieder auf, und du kannst weitersurfen, während ein neues entsteht.', 0, 2],
    ['09:00', 'Im Begriffsnetz einen Begriff finden', 'Über dem Netz ist jetzt ein Feld: Tipp einen Begriff ein und lande direkt bei ihm. Darunter steht, womit du am besten anfängst, weil die meisten anderen darauf aufbauen.', 0, 1],
    ['10:07', 'Anhören: kürzer, und du denkst mit', 'Der Podcast zur Ausgabe erzählt nicht mehr alles nach. Er erklärt in rund sechs Minuten die drei Gedanken, die für die Prüfung am meisten zählen. Nach jedem kommt eine Frage und kurz Stille, dann die Auflösung. Zum Mitlesen gibt es den Text dazu. Bricht das Erstellen ab, geht es dort weiter, wo es aufgehört hat.', 0, 1],
    ['10:07', 'Vortrag ist jetzt eine Seite', 'Oben entstehen deine Folien: Thema und Redezeit reichen, alles andere ist zugeklappt. Darunter probst du deinen Vortrag, von fertigen Folien aus mit einem Klick. Ein Transkript oder eine Analyse geht nicht mehr verloren, wenn das Speichern einmal scheitert.', 0, 1],
    ['12:44', 'Dein Konto auf einen Blick', 'Was du selten brauchst, ist zugeklappt, und Hilfe steht nicht mehr ganz unten. Du siehst, wann dein KI-Kontingent neu anfängt, und änderst dein Passwort direkt im Konto, ohne Mail.', 0, 1],
    ['12:44', 'Alles mitnehmen, auch die Folien', 'Der Download deiner Daten enthält jetzt auch die Originalfolien, nach Fächern sortiert. Bei großen Sammlungen lädt der Browser sie im Hintergrund, und du liest inzwischen weiter.', 0, 1],
    ['12:44', 'Die Anleitung zum Aufklappen', 'Statt 27 Bildschirmen am Handy siehst du eine kurze Liste und öffnest, was du wissen willst. Neu darin: wie der Lernhelfer als App auf dein Handy kommt.', 0, 1],
    ['17:39', 'Startet schneller, auch im vollen Hörsaal', 'Beim ersten Besuch lädt weniger als die Hälfte von vorher, der Rest kommt nach. Hängt das Netz, wartet der Lernhelfer nicht mehr darauf: Nach drei Sekunden siehst du, was schon auf deinem Gerät liegt.', 0, 1],
    ['17:39', '„Zurück“ bleibt, wo du warst', '„Zurück“ führt an die Stelle, an der du gelesen hast, statt an den Anfang der Seite. Und was du gerade in ein Formular tippst, bleibt stehen, auch wenn nebenbei eine Ausgabe fertig wird.', 0, 1],
    ['17:57', 'Ohne Netz geübt? Zählt trotzdem', 'Deine Antworten bleiben auf dem Gerät, bis sie in deinem Konto angekommen sind, auch wenn du den Lernhelfer vorher schließt. Beim nächsten Öffnen gehen sie von selbst hinaus.', 0, 1]], t: [
    ['18:43', 'Bei doppelt so großer Schrift auf einem kleinen Handy läuft nichts mehr über den Rand: Lange Wörter brechen um, und unter „Prüfung“ rutscht die Zahl der Tage unter den Namen des Fachs.'],
    ['17:57', 'Karteikarten und markierte Stellen liegen bis zur Bestätigung im localStorage (offen:<Konto>:<Datei>) und werden beim nächsten Laden eingemischt, auch aus einem anderen Tab. Zeichnet sich eine Seite nebenbei neu, bekommt nur dasselbe, unberührte Feld seinen Wert zurück. Rund 5 kB CSS ohne Verwendung sind weg.'],
    ['17:39', 'Die Seite kommt mit Brotli gepackt, 295 statt 652 kB. Mitschrift, Prüfung, Konto, Vortrag, Forum, Admin-Ecke und Changelog liegen in beta/spaeter/ und werden beim Öffnen oder im Hintergrund geholt. Jeder Teil passt nur zur Seite derselben Fassung (data-stand, ?v=), und der Service Worker tauscht beides nur zusammen aus. Bei hängendem Netz antwortet er nach 3 bzw. 8 Sekunden aus dem Gerät, außer bei Dateien, die die App zurückschreibt.'],
    ['12:44', 'GET /api/export packt eine Datei nach der anderen und schickt sie gleich weiter, statt alles im Speicher zu sammeln. Ein Test füllt jede Tabelle mit Kontobezug und prüft, dass alles im Export steht oder begründet fehlt und dass nach dem Löschen nichts übrig ist, auch wenn gerade noch eine KI-Anfrage läuft. Beim Abmelden verschwinden auch gespeicherte Podcasts vom Gerät. Das Manifest hat ein Symbol mit Rand für runde Android-Symbole.'],
    ['10:07', 'hoeren/<Fach>/<Datum>.json hat jetzt je Teil einen Titel am ersten Beitrag (teil); jeder Teil wird für sich eingesprochen, dazwischen liegen fünf Sekunden Stille. Fertige Tonteile bleiben bei einem Fehler im Speicher der Seite. Reißt der Ton beim Anbieter ab, bricht auch der Server die Antwort ab, statt den halben Ton als fertig zu schicken. seitenTeile() entscheidet jetzt für „Termine und Noten“ und „Vortrag“, ob ihre Teile eine Seite sind.'],
    ['09:00', 'beta/suche.js rechnet die Suche ganz im Gerät: Wortstämme statt genauer Schreibweise, Füllwörter in Fragen zählen nicht, Rang nach Titel, ganzem Wort und Seltenheit, Formeln bleiben im Auszug ganz. An die KI geht erst etwas, wenn du auf den Knopf drückst oder bei einer Frage Enter. #/thema und #/video ohne Kennung führen auf #/suche. Ein Transkript wird gespeichert, bevor die Erklärung beginnt, und eine leere Antwort des Modells wird einmal von selbst wiederholt.'],
    ['04:57', 'Mitschrift: Drei-Wege-Zusammenführen je Eintrag (heftMischen) statt Kopie beim Konflikt, eigene Sendungen an ihrer Git-SHA erkannt, IndexedDB je Heft der Reihe nach, Netzfristen beim Öffnen und bei Folien. Server: Konto-Nummern werden nie wiederverwendet, die Kopfzeile X-Konto verhindert, dass ein alter Tab in ein anderes Konto schreibt.'],
    ['01:11', 'beta/auftrag.js ist die eine Quelle für Ausgaben von Hand und von selbst. ausgabeErstellen() im Server schreibt, prüft die Vollständigkeit, heilt kaputtes JSON, versucht es einmal neu und lässt dann gegenlesen.mjs einzelne Stellen ersetzen; Überschriften, Quellen, Formeln und Termine sind dabei geschützt. Klappt das Gegenlesen nicht, gilt der Text ohne. Von den Folien geht nur noch mit, was zur letzten Einheit gehört.']] },
  { d: '2026-12-29', k: [
    ['02:52', 'Der Podcast klingt nach zwei Menschen', '„Anhören“ hat neue Stimmen und ein neues Drehbuch. Lena und Max fallen sich ins Wort, zögern, lachen und reden, wie man eben redet. Es bleiben drei Gedanken für die Prüfung, nach jedem kommt ein kleiner Fall für dich. Folgen, die du schon hattest, entstehen beim nächsten „Anhören“ neu.', 0, 2],
    ['03:56', 'Wochenausgaben: gründlicher durchdacht', 'Die KI hatte zu viele Vorschriften und zu wenig Zeit zum Nachdenken. Jetzt bekommt sie ein klares Ziel statt langer Regeln und denkt beim Schreiben und beim Gegenlesen gründlich nach. Die Check-Fragen sind öfter kleine Fälle zum Mitdenken. Ausgaben, die du schon hast, bleiben, wie sie sind.', 1, 2],
    ['04:28', 'Die App sagt ehrlicher, wo du stehst', 'Auf der Startseite steht jetzt „1 von 5 Teilen“ statt „gelesen“, und angefangene Vorlesungen gehen dort weiter, wo du warst. „Diese Vorlesung üben“ fragt zehn Dinge statt alle auf einmal, das Begriffsnetz beginnt am Handy mit deiner neuesten Vorlesung, und bei einem ausgewerteten Vortrag siehst du zuerst die Note, das Lob und drei Tipps. Bei „Was fehlt?“ stand in der Lösung manchmal ein falsches Wort, das ist behoben.', 1, 3],
    ['04:45', 'Ein Blatt, eine Feder', 'Die App bewegt sich jetzt wie Papier und Tinte. Eine Vorlesung wächst aus ihrer Zeile zum ganzen Blatt und legt sich beim Zurückgehen wieder dorthin. Hast du einen Teil verstanden, läuft vom Haken ein blauer Faden zum nächsten. Eine falsche Antwort streicht die Feder durch und kringelt die richtige ein, und wenn alles geschafft ist, fällt der Stempel. Nichts davon hält dich auf: Ein Tipp, und du bist sofort dort. Wer am Gerät weniger Bewegung eingestellt hat, sieht alles ohne.', 0, 3],
    ['05:05', '„Das Nötigste“ ohne leere Zeilen', 'Auf dem Zettel für den Abend davor stehen nur noch ganze Sätze statt bloßer Überschriften, und jede Formel nur einmal. Unter „Unterlagen“ siehst du zuerst deine Dateien, das Formular zum Hochladen ist einen Tipp entfernt. Wer das Heft zum ersten Mal aufschlägt, liest kurz, wie man darin schreibt. Für eine Präsentation rät der Lernplan jetzt zu Folien und Probe statt zu Karteikarten.', 0, 1],
    ['05:40', 'Alte Probeklausuren zum Nachlesen', 'Eine abgegebene Probeklausur bleibt jetzt mit deinen Antworten und den Lösungswegen da, die letzten fünf je Fach. Von älteren siehst du, welche Fragen falsch waren. Tippst du am Handy Text in dein Heft, kommt das Blatt so nah heran, dass du lesen kannst, was du schreibst. Und unter jeder Erklärung und unter dem Lernskript kannst du melden, wenn etwas nicht stimmt.', 0, 1],
    ['07:05', 'Noten auf zwei Geräten', 'Hast du am Handy und am PC gleichzeitig Noten, Termine, Einstellungen oder eine Probeklausur gespeichert, kam bisher eine Fehlermeldung, und das Letzte war weg. Jetzt bleibt beides. Eine Probeklausur, die du ohne Netz abgibst, kommt beim nächsten Öffnen nach.', 0, 2]], t: [
    ['07:05', 'mischenDrei führt Noten, Profil, WordPower und eigene Tests zusammen: datei merkt sich den letzten Stand aus dem Konto, je Eintrag gilt, wer ihn seither geändert hat. pkAblegen ist von pkAbgeben getrennt und läuft beim Öffnen der Prüfungsseite nach. openText zoomt nur noch an schmalen Geräten, nicht in der geteilten Ansicht am iPad.'],
    ['05:40', 'pkAbgeben legt Aufgaben, Antworten und Punkte zum Ergebnis in noten.json, pkFruehere zeichnet sie erst beim Aufklappen. openText holt das Blatt unter 700 px Breite heran, bis die Schrift 16 px hat. Der Anriss einer Übung (anriss in faecher.js) nimmt nur noch ganze Sätze der Folien.'],
    ['05:05', 'briefingZeigen lässt Stichpunkte ohne Satzzeichen weg und nimmt sonst die Begriffe der Ausgabe, Formeln werden ohne Abstände und Klammern verglichen. Hochladen klappt zu, sobald es Ausgaben gibt. Lückenfragen entfallen, wenn das Wort im Satz eine andere Wortart hat (andereArt).'],
    ['04:45', 'blattWechsel in app.html: View Transition mit clip-path vom Rechteck der angetippten Zeile, nur wenn die Ausgabe schon geladen ist, 380 ms hin und 320 ms zurück. Tippen, Scrollen oder eine Taste überspringt sie, bei Tastatur und Wischgeste des Browsers entfällt sie. Faden und Kreis sind Masken und ein SVG-Strich in lernen.css, kringel misst sich mit einem ResizeObserver am Wort. Auf vierfach gebremster CPU steht der Text nach rund 95 statt 50 ms. Neue Browserprobe bewegung_pruefen.'],
    ['04:28', 'Lückenfragen setzen je Lücke den Wortlaut aus der Definition ein (woertlich in lernen.js), vorher stand in jeder der ganze Begriff. tag.js zählt verstandene Teile statt der Meldung „gelesen“, die der Server nach zehn Sekunden bekommt. trainieren teilt in Zehnerrunden, netz.js öffnet unter 620 px die neueste Ausgabe mit mehr als sieben Begriffen, vtSeite klappt Befunde, Niveau, Stimme und Transkript zu. Getipptes in Anmeldung und Registrierung übersteht jetzt den Abstecher zu den AGB. Neue Browserprobe ehrlich_pruefen.'],
    ['03:56', 'Der Auftrag in beta/auftrag.js ist um ein Viertel kürzer: Ziel, Leser und die Form, die die App lesen kann, sonst keine Vorgaben zu Satzlänge, Formelzahl oder Fragewörtern. Ausgaben von selbst schreibt Muse mit xhigh (vorher DeepSeek mit low), fällt es aus, DeepSeek mit max. gegenlesen.mjs läuft ebenfalls mit xhigh und einem kürzeren Auftrag. Gemessen am Entwurf mit fünf Einheiten aus vier Fächern, noch ohne Gegenlesen: 98 statt 93 % des Prüfungsstoffs, etwas weniger gefundene Fehler (2 statt 3), 23 von 23 nachgerechneten Übungslösungen richtig.'],
    ['02:52', 'server/sprechen.mjs spricht einen Teil als Gespräch: das erste Sprachmodell in einem Stück mit Regie im Text, das zweite Beitrag für Beitrag mit je einer Anweisung und ungleichen Pausen dazwischen. Fällt das erste aus (424), holt das Gerät die ganze Folge mit dem zweiten, damit keine Stimme mitten in der Folge wechselt. Der Ton kommt mit 22 kHz, 20 statt 39 MB. hoeren/<Fach>/<Datum>.json trägt je Beitrag die Regie in einem eigenen Feld.']] },
  { d: '2026-12-30', k: [
    ['17:20', 'Noten, Abgaben und Termine kommen von selbst', 'Steht in OLAT ein Ergebnis, steht es jetzt auch unter „Noten“, mit Punkten und bei einer Vorlesungsprüfung mit der Note. Was dein Proseminar verlangt, liest der Lernhelfer aus dem Syllabus: Abgaben, Klausuren und Präsentationen stehen mit ihrem Tag bei den Prüfungen und im Kalender, auch wenn das Fach keine Vorlesung hat. Hast du die Vorlesung geschafft, läuft das Proseminar daneben weiter, und du siehst, was dort als Nächstes kommt. Auf der Startseite stehen nur noch Vorlesungen mit einer Ausgabe, Fächer ohne stehen klein darunter.', 0, 3],
    ['17:30', 'Dieselbe Auskunft auf jeder Seite', 'Was an einer Stelle bekannt ist, wissen jetzt auch die anderen: Die Seite eines Proseminars nennt die nächsten Fristen, bei „Prüfung“ steht deine Note statt des Knopfs „Note eintragen“, und nach der Klausur heißt es bei den Noten, dass nur noch das Ergebnis fehlt. Lange Fachnamen brechen im Menü nicht mehr mitten im Wort um, und lange Formeln sind in „Das Nötigste“ nicht mehr abgeschnitten. Auch bei Podcast, Video, Folien und Vortrag kannst du jetzt mit einem Tipp melden, wenn etwas nicht stimmt. Verschiebt deine Uni eine Prüfung, wandert ihr Termin mit, und nach einem neuen Antritt zählt die alte Note nicht mehr.', 0, 2]], t: [
    ['17:20', 'stoffUebung in stoff.mjs liest Termine und Bewertung aus den Unterlagen der Übung, ein Tag zählt nur, wenn er wörtlich dasteht (stoffTage kommt auch mit auseinandergezogenen Ziffern aus PDFs zurecht). Der Server legt sie je Fassung einmal in pruefungsstoff.json unter uebung ab, für Fächer mit und ohne Vorlesung. bewertungLesen in fach.mjs leitet die möglichen Punkte aus der Auswertung ab, sitzplatzLesen Tag, Uhrzeit und Platz. lvStand nimmt beim zweiten Antritt nur den letzten. pruefung.js trennt Vorlesung und Proseminar, tag.js zeigt Fächer ohne Ausgabe nur mit einer Frist in den nächsten sieben Tagen als Zeile. Neue Browserprobe uebung_pruefen.'],
    ['17:30', 'Fachseite ohne Vorlesung: Fristen aus alleTermine() statt nur der nächsten 14 Tage, auch ohne Stundenplan, die Noten werden dafür mitgeladen. endnote() in pruefung.js und lvWartet() in spaeter/pruefung.js: Note da oder Prüfung geschrieben. Gleiche Termintitel stehen in einer Aufzählung nur einmal. Hochladen schlägt bei Fächern ohne Vorlesung die Unterlagen des Proseminars vor. Menü: Kürzel in der Ecke der letzten Zeile. „Das Nötigste“ passt Formeln mit formelTafel ein.']] },
  { d: '2026-12-31', k: [
    ['14:29', 'Ein Knopf für die automatische Anmeldung', 'Wer das Programm am Computer benutzt, schaltet die automatische Anmeldung bei OLAT jetzt mit einem einzigen Knopf ein. Ist die Anmeldung abgelaufen, steht er gleich auf der Startseite.', 0, 1],
    ['15:43', '„Neu erstellen“ gilt der offenen Ausgabe', 'Der Knopf unter einer Wochenausgabe schreibt jetzt genau die Ausgabe neu, die du offen hast, auch eine ältere. Vorher traf er immer die neueste.', 0, 1],
    ['16:21', '„Gefragt in“ soll jede Klausur nennen', 'Kam ein Thema in mehreren alten Klausuren dran, sollen neue Ausgaben jetzt alle nennen statt nur einer. Und kein Begriff liegt mehr doppelt im Karteikasten.', 0, 1],
    ['15:54', 'Mit Google anmelden', 'Beim Anmelden und Registrieren gibt es jetzt „Weiter mit Google“, dann brauchst du kein eigenes Passwort. Hast du schon ein Konto, gibst du dein Passwort einmal ein, danach reicht Google.', 0, 3],
    ['16:20', 'Jeder Podcast ist anders', 'Lena und Max sitzen nicht mehr immer in derselben Küche. Jede neue Folge hat ihren eigenen Ort und eine Wette, ein Rätsel oder ein Problem, das sich erst am Schluss auflöst. Beide reden natürlicher, und in der Denkpause tickt es leise, damit du weißt, dass es gleich weitergeht.', 0, 2],
  ], t: [
    ['14:29', 'autoLoginTeil() in app.html ohne Schalter und Dialog, solange sie aus ist: Erklärung und Knopf stehen offen da. tag.js bietet sie an, wenn abgleich.json „abgelaufen“ meldet.'],
    ['15:43', 'drucke() mit statt: neuSchreiben(f, tag) ersetzt die offene Ausgabe. Stichtag ist der Tag ihrer Einheit (einheitVon nach ihren Folien), bei der letzten Einheit heute.'],
    ['16:01', 'Ausgaben von selbst und das Gegenlesen denken jetzt mit max statt xhigh (AUTO_KI, GEGEN_KI).'],
    ['16:21', 'Auftrag: „Gefragt in“ mit allen Stellen, jede Altklausur einzeln durchgehen. zerlege() lässt doppelte Begriffe weg.'],
    ['15:54', 'OpenID Connect ohne Paket und ohne Skript von Google: /api/google leitet weiter, /api/google/zurueck tauscht den Code am Server. Bestehende Konten werden erst nach dem Passwort verbunden, ein neues Passwort löst die Verbindung.'],
    ['16:20', 'HOER_AUFTRAG: Ort und Faden würfelt die App (HOER_ORTE, HOER_FAEDEN), Regie nur, wo die Stimmung kippt, Pausen als [break]. denkpause() statt Stille. Bricht das Modell mitten im Gespräch ab, läuft es einmal von selbst neu.'],
  ] },
  { d: '2027-01-01', k: [
    ['20:31', 'Fragen auch im Proseminar', 'In Fächern ohne Wochenausgabe steht jetzt neben den Fristen eine Zeile, in der du etwas zu deinen Unterlagen fragen kannst, zum Beispiel was bei der nächsten Abgabe genau zu tun ist.', 0, 1],
    ['20:45', 'Formeln stehen in ihrer eigenen Zeile', 'In neuen Wochenausgaben stehen Regeln und Rechnungen mittig in einer eigenen Zeile statt mitten im Satz. Und der Text erklärt gleich den Stoff, statt nachzuerzählen, was auf den Folien steht.', 0, 1],
    ['21:03', 'Lieber Stichpunkte?', 'In der ersten Ausgabe, die du öffnest, steht einmal eine kleine Zeile: Wer lieber Stichpunkte liest, stellt dort mit einem Tippen um. Danach kommt sie nie wieder.', 0, 1],
    ['21:53', 'Ausgaben lesen sich leichter', 'Neue Ausgaben haben kurze Absätze mit je einem Gedanken. Schritte stehen als Liste da, Vergleiche als Tabelle, und warum etwas gilt, bleibt in ganzen Sätzen.', 0, 2],
  ], t: [
    ['20:31', 'chat() kennt kurz: eine Zeile, Enter schickt ab, der Verlauf ist beim nächsten Besuch zugeklappt. fragen() geht ohne Ausgabe und bekommt dann die Fristen mit, Modell FRAGE_KI.'],
    ['20:45', 'Auftrag: Formeln, die rechnen oder eine Regel angeben, immer abgesetzt und untereinander; Gliederung und Überblicksfolien werden nicht nacherzählt.'],
    ['21:03', 'formTipp() in app.html: steht nur in der ersten geöffneten Ausgabe (profil.json: formTipp), Umstellen setzt die Form für alle Fächer. Auftrag: Die Form Stichpunkte lässt keine Absätze mehr zu, bei erzählendem Stoff kamen sonst welche.'],
    ['21:53', 'Auftrag: Die Form Fließtext mit höchstens drei kurzen Sätzen je Absatz. markdown(): Nummern ohne Leerzeichen („2.Messen“) werden trotzdem zur Liste, auch in alten Ausgaben.'],
  ] },
];

// Umfang heute: Codezeilen je Teil ohne Bibliotheken, Schriften und Bilder (von Hand gezählt, mit Stand)
const CL_UMFANG = { stand: '2026-11-24', teile: [['Campus', 31046], ['App', 12438], ['Server', 3143], ['PC-Programm', 2903], ['Lernhof', 2315]] };

let CL_ANSICHT = (() => { try { return localStorage.getItem('lh-changelog'); } catch { return null; } })() === 'technik' ? 'technik' : 'kurz';

// Arbeitszeit: arbeit.json (lokal erzeugt) hat je Tag (6 bis 6 Uhr) 144 Zeichen 0–a = gearbeitete Minuten je 10-Minuten-Feld, dazu Commits als [Tag, Feld, Anzahl]
let CL_ARBEIT;

function arbeitKarte() {
  const box = el('section', { class: 'cl-arbeit', 'aria-labelledby': 'cl-arbeit-kopf', hidden: true });
  (CL_ARBEIT ||= fetch('arbeit.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => (CL_ARBEIT = null)))
    .then(a => { if (a?.tage?.length) { arbeitZeichnen(box, a); box.hidden = false; } });
  return box;
}

function arbeitZeichnen(box, a) {
  const n = a.tage.length, Z = a.tage.map(s => Array.from({ length: 144 }, (_, c) => parseInt(s[c] || '0', 36) || 0));
  const t0 = new Date(a.start + 'T12:00'), tag = (i, plus = 0) => new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + i + plus, 12);
  const uhr = c => { const m = (360 + c * 10) % 1440; return `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  const commits = new Map(a.punkte.map(([i, c, k]) => [i * 144 + c, +k]));
  let felder = '', punkte = '';
  Z.forEach((z, i) => {
    for (let c = 0; c < 144; c++) {
      const v = z[c]; if (!v) continue;
      let e = c; while (e < 143 && z[e + 1] === v) e++;  // gleiche Felder am Stück als ein Strich
      felder += `<rect class="z" x="${c}" y="${i + 0.06}" width="${e - c + 1.02}" height="0.88" fill-opacity="${(0.3 + 0.7 * v / 10).toFixed(2)}"/>`;
      c = e;
    }
  });
  for (const [i, c] of a.punkte) punkte += `M${+c + 0.5} ${+i + 0.5}h0`;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 144 ${n}`); svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `Arbeitszeit am Projekt, je Tag von 6 bis 6 Uhr in 10-Minuten-Feldern, mit ${a.commits} Commits`);
  svg.innerHTML = felder
    + `<path class="c1" d="${punkte}" stroke-width="5" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`
    + `<path class="c2" d="${punkte}" stroke-width="2.4" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`
    + `<rect class="zeiger" width="1" height="1" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;
  const zeiger = svg.lastChild, info = el('p', { class: 'cl-arbeit-info', 'aria-live': 'polite' });
  const leer = () => { zeiger.style.visibility = ''; info.textContent = ''; };
  const zeig = e => {
    const r = svg.getBoundingClientRect(), c = Math.floor((e.clientX - r.left) / r.width * 144), i = Math.floor((e.clientY - r.top) / r.height * n);
    if (c < 0 || c > 143 || i < 0 || i >= n) return;
    zeiger.setAttribute('x', c); zeiger.setAttribute('y', i); zeiger.style.visibility = 'visible';
    const v = Z[i][c], k = commits.get(i * 144 + c) || 0;
    info.replaceChildren(el('b', {}, `${tag(i, c >= 108 ? 1 : 0).toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' })}, ${uhr(c)}–${uhr(c + 1)} Uhr`),
      `: ${v ? `${v} ${v === 1 ? 'Minute' : 'Minuten'} gearbeitet` : 'Pause'}${k ? `, ${k} ${k === 1 ? 'Commit' : 'Commits'}` : ''}`);
  };
  svg.addEventListener('pointermove', zeig); svg.addEventListener('pointerdown', zeig);
  svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') leer(); });
  leer();
  const stand = new Date(a.stand).toLocaleString('de-AT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  box.style.setProperty('--n', n);
  box.replaceChildren(
    el('div', { class: 'cl-arbeit-kopf' }, el('h2', { id: 'cl-arbeit-kopf' }, 'Arbeit am Projekt'), el('p', {}, el('b', {}, String(a.commits)), ' Commits')),
    el('div', { class: 'cl-arbeit-karte' },
      el('span', { class: 'uhr' }, 'Uhr'),
      el('div', { class: 'cl-arbeit-achse', 'aria-hidden': 'true' }, [6, 9, 12, 15, 18, 21, 0, 3, 6].map((h, k) => el('span', { style: `left:${k * 12.5}%` }, String(h)))),
      el('div', { class: 'cl-arbeit-tage', 'aria-hidden': 'true' }, Z.map((_, i) => (i === 0 || tag(i).getDay() === 1) && el('span', { style: `--i:${i}` }, `${tag(i).getDate()}.${tag(i).getMonth() + 1}.`))),
      el('div', { class: 'cl-arbeit-feld' }, svg)),
    el('ul', { class: 'cl-arbeit-legende' },
      el('li', {}, 'weniger', el('i', { style: 'opacity:.3' }), el('i', { style: 'opacity:.65' }), el('i', {}), 'mehr'),
      el('li', {}, el('i', { class: 'punkt' }), 'Commit'),
      el('li', {}, `Stand ${stand} Uhr`)),
    info);
}

function changelogZeigen() {
  const technik = CL_ANSICHT === 'technik', tag = s => new Date(s + 'T12:00');
  const aenderungen = CHANGELOG.reduce((n, x) => n + x.t.length, 0), zeilen = CL_UMFANG.teile.reduce((n, t) => n + t[1], 0);
  const lang = d => tag(d).toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' });
  const liste = el('div', { class: 'cl-zeit' }, CHANGELOG.map((x, i) => {
    const pause = i && Math.round((tag(x.d) - tag(CHANGELOG[i - 1].d)) / 864e5) - 1;
    // technisch: jede Änderung, dazwischen die Überlegungen des Tages
    const eintraege = technik ? [...x.t.map(([u, s]) => [u, '', s]), ...x.k.filter(e => e[3])].sort((a, b) => a[0].localeCompare(b[0])) : x.k;
    return [pause > 2 && el('p', { class: 'cl-pause' }, `${pause} Tage ohne Änderungen am Code`),
      x.phase && el('h2', { class: 'cl-phase' }, x.phase),
      el('section', { class: 'cl-tag', 'aria-label': lang(x.d) },
        el('h3', { class: 'cl-datum' }, lang(x.d), el('span', {}, `${x.t.length} ${x.t.length === 1 ? 'Änderung' : 'Änderungen'}`)),
        el('ol', { class: `cl-liste${technik ? ' technik' : ''}` }, eintraege.map(([u, titel, text, idee, , mehr]) => el('li', { class: idee ? 'idee' : null },
          el('time', { class: 'cl-uhr', datetime: `${x.d}T${u}` }, u),
          titel && el('strong', {}, titel, !!idee && el('span', { class: 'cl-marke' }, 'Überlegung')),
          text && el(technik && !idee ? 'span' : 'p', {}, text),
          mehr && el('details', { class: 'cl-mehr' }, el('summary', {}, 'Was dahinter steckt'), el('ul', {}, mehr.map(s => el('li', {}, s))))))))];
  }));
  const wahl = (k, name) => el('button', { type: 'button', class: 'vt-filter', 'aria-pressed': String(CL_ANSICHT === k),
    onclick: () => { CL_ANSICHT = k; try { localStorage.setItem('lh-changelog', k); } catch {} changelogZeigen(); } }, name);
  $('changelog').replaceChildren(
    el('header', { class: 'ausgabe-kopf' }, el('h1', {}, 'Changelog'),
      el('p', { class: 'schlagzeile' }, 'Wie der Lernhelfer entstanden ist, vom ersten Stand bis heute.'),
      el('p', { class: 'meta cl-zahlen' }, `Seit ${tag(CHANGELOG[0].d).toLocaleDateString('de-AT', { day: 'numeric', month: 'long', year: 'numeric' })} · ${CHANGELOG.length} Arbeitstage · ${aenderungen} Änderungen · rund ${(Math.round(zeilen / 100) * 100).toLocaleString('de-DE')} Zeilen Code`)),
    arbeitKarte(),
    el('div', { class: 'cl-kopf' },
      el('div', { class: 'vt-filterreihe', role: 'group', 'aria-label': 'Ansicht' }, wahl('kurz', 'Zusammengefasst'), wahl('technik', 'Technisch')),
      el('button', { type: 'button', class: 'knopf leise', onclick: () => liste.lastElementChild.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, 'Zum neuesten Stand')),
    ...technik ? [el('p', { class: 'klein' }, 'Jede Änderung am Code mit Uhrzeit. Ausgelassen sind nur interne Dinge wie Serverbetrieb und Verwaltung.')] : [],
    liste);
}
