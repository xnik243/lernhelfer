// Folien und Proben („Vortrag“). Lädt die Seite erst beim Öffnen (nachladen in beta/app.html)
const sprachKnopf = () => el('button', { class: 'knopf', type: 'button', lang: EN ? 'de' : 'en', onclick: spracheWechseln }, EN ? 'Deutsch' : 'English');

/* ---------- Vortrag: Video oder Aufnahme → wortgetreues Transkript → Analyse mit Note, Befunden und Tipps ---------- */
// Transkript: Gemini hört am genauesten hin und lässt jedes äh stehen. Nur Google nimmt Ton und YouTube-Links, aber höchstens
// 20 MB pro Anfrage und nur öffentliche Videos. Darum schneidet die App die Tonspur selbst aus der Datei und schickt sie in Teilen.
const VT_HOEREN = 'google/gemini-4-argon';

const VT_DENKEN = { model: 'openai/gpt-6-luna', reasoning: { effort: 'high' } };

const VT_TRANSKRIPT = `Transkribiere diese Aufnahme eines Vortrags wortwörtlich in der gesprochenen Sprache. Nichts glätten oder verbessern:
- jeden Zögerlaut (äh, ähm, hm, uh, um, er, euh, eh, ehm …) genau dort, wo er gesprochen wird, so geschrieben, wie er in dieser Sprache üblich ist
- Füllwörter (also, halt, sozusagen, like, you know, basically, du coup, genre, o sea, pues, cioè, tipo …), Wiederholungen, Selbstkorrekturen und abgebrochene Wörter (mit -) stehen lassen
- Grammatikfehler und falsche Wörter NICHT korrigieren, auch kleine nicht (etwa „the company have“, „for themself“, „die Zahlen zeigt“)
- Pausen ab 2 Sekunden als [Pause 3 s], Unverständliches als [unverständlich], Lachen, Husten, Applaus usw. in eckigen Klammern
Eine Zeile pro Satz oder Sinnabschnitt, jede Zeile beginnt mit dem Zeitstempel ihres Anfangs: [m:ss] Text
Sprechen mehrere Personen, schreib nach dem Zeitstempel S1:, S2: usw.
Gib nur das Transkript aus, ohne Einleitung und ohne Codeblock.`;

// Bewertungsgrundlage Sprache: Gemeinsamer Europäischer Referenzrahmen für Sprachen (GER, Europarat). Die Deskriptoren stehen hier
// kurz in eigenen Worten; den Wortlaut haben die Quellen. Interaktion entfällt beim Vortrag (Monolog), Aussprache hört die Analyse nicht.
const GER_STUFEN = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

const GER = [
  { name: 'Spektrum', en: 'Range', stufen: [
    'Sehr kleiner Vorrat an einzelnen Wörtern und auswendig gelernten Wendungen zu persönlichen und konkreten Dingen.',
    'Elementare Satzmuster und gelernte Wendungen, um einfache Informationen in Alltagssituationen weiterzugeben.',
    'Genug Wortschatz, um sich mit etwas Umschreibung zu vertrauten Themen zu äußern; Zögern und Umwege bei der Wortsuche sind deutlich.',
    'Ausreichend breites Spektrum für klare Beschreibungen und Standpunkte zu den meisten allgemeinen Themen, ohne auffällig nach Wörtern zu suchen; einige komplexe Satzstrukturen.',
    'Breites Spektrum, mit dem sich alles klar und passend sagen lässt, ohne einschränken zu müssen, was man sagen will.',
    'Große Flexibilität: Gedanken neu formulieren, feine Bedeutungsunterschiede treffen, Betonungen setzen und Mehrdeutigkeit vermeiden; idiomatische Wendungen sitzen.'] },
  { name: 'Korrektheit', en: 'Accuracy', stufen: [
    'Nur begrenzte Kontrolle über wenige einfache, auswendig gelernte Strukturen.',
    'Einfache Strukturen meist richtig, aber noch systematische Grundfehler.',
    'In vertrauten Situationen recht korrekt; Einfluss der Erstsprache ist erkennbar, Fehler kommen vor, das Gemeinte bleibt aber klar.',
    'Relativ hohe grammatische Kontrolle; keine Fehler, die zu Missverständnissen führen, die meisten eigenen Fehler werden selbst korrigiert.',
    'Durchgehend hohe grammatische Korrektheit; Fehler sind selten, kaum zu bemerken und werden meist sofort korrigiert.',
    'Durchgehende Kontrolle auch über komplexe Strukturen, selbst wenn die Aufmerksamkeit beim Inhalt oder beim Publikum ist.'] },
  { name: 'Flüssigkeit', en: 'Fluency', stufen: [
    'Sehr kurze, einzelne, meist vorgefertigte Äußerungen mit vielen Pausen für Wortsuche und Aussprache.',
    'Kurze Beiträge sind verständlich, trotz deutlicher Pausen, Fehlstarts und Umformulierungen.',
    'Kann verständlich weitersprechen, auch wenn Pausen für Planung und Korrektur deutlich sind, vor allem in längeren freien Passagen.',
    'Recht gleichmäßiges Tempo auch in längeren Passagen; zögert bei der Suche nach Strukturen und Ausdrücken, aber kaum auffällig lange Pausen.',
    'Fließend und spontan, fast mühelos; nur ein begrifflich schwieriges Thema bremst den natürlichen Redefluss.',
    'Längere Rede fließt natürlich und mühelos; Schwierigkeiten werden so geschickt umgangen, dass das Publikum sie kaum bemerkt.'] },
  { name: 'Kohärenz', en: 'Coherence', stufen: [
    'Verbindet Wörter und Wortgruppen mit sehr einfachen Konnektoren wie „und“ oder „dann“.',
    'Verbindet Wortgruppen mit einfachen Konnektoren wie „und“, „aber“ und „weil“.',
    'Reiht kurze, einfache Punkte zu einer zusammenhängenden, linearen Abfolge.',
    'Verbindet Äußerungen mit einer begrenzten Zahl von Verknüpfungsmitteln zu einem klaren, zusammenhängenden Beitrag; in längeren Passagen etwas sprunghaft.',
    'Klare, flüssige, gut gegliederte Rede; Gliederungsmittel, Konnektoren und Verweise werden kontrolliert eingesetzt.',
    'Zusammenhängende, gut gegliederte Rede, die ein breites Repertoire an Gliederungs- und Verknüpfungsmitteln voll und passend nutzt.'] },
  { name: 'Vor Publikum sprechen', en: 'Addressing audiences', stufen: [
    'Kann einen sehr kurzen, eingeübten Text vortragen, etwa sich oder jemanden vorstellen.',
    'Kann eine kurze, eingeübte Präsentation zu einem vertrauten Thema halten; Rückfragen beantwortet sie oder er nur mit Hilfe.',
    'Kann eine vorbereitete, einfache Präsentation zu einem vertrauten Thema so halten, dass man meist mühelos folgt; die Hauptpunkte sind ausreichend genau erklärt.',
    'Kann eine klare, systematisch aufgebaute Präsentation halten, wichtige Punkte hervorheben und mit passenden Details stützen; kann spontan vom vorbereiteten Text abweichen.',
    'Kann ein komplexes Thema klar und gut gegliedert präsentieren und Standpunkte ausführlich mit Nebenpunkten, Gründen und Beispielen stützen.',
    'Kann ein komplexes Thema souverän und überzeugend präsentieren, auch vor einem Publikum ohne Vorwissen, und den Aufbau flexibel an das Publikum anpassen.'] },
];

const GER_EN = {
  Range: ['A very small stock of single words and memorised phrases about personal and concrete matters.',
    'Basic sentence patterns and learned phrases to pass on simple information in everyday situations.',
    'Enough vocabulary to talk about familiar topics with some paraphrasing; hesitation and detours while searching for words are noticeable.',
    'A range broad enough for clear descriptions and viewpoints on most general topics without obviously searching for words; some complex sentence forms.',
    'A broad range that lets you say everything clearly and appropriately, without having to restrict what you want to say.',
    'Great flexibility: reformulating ideas, conveying fine shades of meaning, giving emphasis and avoiding ambiguity; idiomatic expressions come naturally.'],
  Accuracy: ['Only limited control of a few simple, memorised structures.',
    'Simple structures mostly correct, but still systematic basic mistakes.',
    'Reasonably accurate in familiar situations; first-language influence is noticeable and mistakes occur, but the meaning stays clear.',
    'Relatively high grammatical control; no mistakes that lead to misunderstanding, and most of your own mistakes are self-corrected.',
    'Consistently high grammatical accuracy; mistakes are rare, hard to spot and usually corrected straight away.',
    'Consistent control even of complex structures, even while attention is on content or audience.'],
  Fluency: ['Very short, isolated, mostly prepared utterances with many pauses to search for words and pronunciation.',
    'Short contributions are understandable despite clear pauses, false starts and reformulation.',
    'Can keep going understandably, although pauses for planning and correcting are clear, especially in longer free stretches.',
    'A fairly even tempo even in longer stretches; hesitates while searching for structures and expressions, but hardly any noticeably long pauses.',
    'Fluent and spontaneous, almost effortless; only a conceptually difficult topic slows down the natural flow.',
    'Longer speech flows naturally and effortlessly; difficulties are worked around so smoothly that the audience hardly notices.'],
  Coherence: ['Links words and groups of words with very basic connectors such as "and" or "then".',
    'Links groups of words with simple connectors such as "and", "but" and "because".',
    'Links short, simple points into a connected, linear sequence.',
    'Uses a limited number of linking devices to form a clear, connected contribution; some jumps in longer stretches.',
    'Clear, smoothly flowing, well-structured speech; organisational patterns, connectors and cohesive devices are used with control.',
    'Coherent, well-organised speech that makes full and appropriate use of a wide range of organisational and linking devices.'],
  'Addressing audiences': ['Can deliver a very short, rehearsed text, for example introducing yourself or someone else.',
    'Can give a short, rehearsed presentation on a familiar topic; answers follow-up questions only with help.',
    'Can give a prepared, simple presentation on a familiar topic that is mostly easy to follow; the main points are explained with reasonable precision.',
    'Can give a clear, systematically developed presentation, highlight key points and support them with relevant detail; can depart spontaneously from the prepared text.',
    'Can present a complex topic clearly and in a well-structured way, supporting points at length with subsidiary points, reasons and examples.',
    'Can present a complex topic confidently and persuasively, even to an audience without prior knowledge, adapting the structure flexibly to the audience.'],
};

const KRIT_EN = {  // Beschreibung der Kriterien auf Englisch, nach dem englischen Namen
  'Task Achievement': 'Topic and task are fulfilled, the time limit fits, the audience understands what it is about and why.',
  'Discourse Management': 'Recognisable introduction, main part and conclusion; signposting guides through the talk (first of all, moving on to, to sum up), sentences and parts are linked sensibly.',
  'Lexical Resource': 'Suitable topic vocabulary, collocations and paraphrasing where a word is missing; little repetition, a register that suits a presentation.',
  'Grammatical Resource': 'Range of structures (subordinate clauses, tenses, passive, conditionals) and how securely they are used. What counts is what recurs or gets in the way of understanding, not every single slip.',
  Fluency: 'Free, connected speech at a pleasant pace; hesitation and self-correction hardly interrupt the flow.',
  Delivery: 'Opening, addressing the audience, stress and pauses keep the listeners engaged; with stills also eye contact, posture, gestures and slides.',
  Content: 'Statements are correct, justified and supported with examples; the key message sticks.',
  Organization: 'Introduction, body and conclusion are recognisable, the parts follow logically, transitions guide through the talk.',
  Language: 'Word choice fits audience and occasion, is precise and vivid; technical terms are correct and explained.',
  'Supporting Material': 'Examples, figures, comparisons and sources support the statements and make them credible.',
  'Central Message': 'The main message is clear, stated early, justified and still remembered at the end.',
};

// Zwei Maßstäbe. Sprachunterricht (Standard): wie gut jemand die Fremdsprache beim Präsentieren einsetzt, gemessen am Zielniveau,
// mit den Kriterien mündlicher Sprachprüfungen. Vortrag vor Publikum: der Vortrag als Vortrag, nach der VALUE-Rubrik Oral Communication (AAC&U).
// Je Kriterium [Name, englischer Name, Beschreibung, true = Inhalt, nur wenn angekreuzt]
const VT_KRITERIEN = [
  ['Aufbau', 'Organization', 'Einleitung, Hauptteil und Schluss sind erkennbar, die Teile folgen schlüssig aufeinander, Überleitungen führen durch den Vortrag.'],
  ['Sprache', 'Language', 'Die Wortwahl passt zu Publikum und Anlass, ist präzise und anschaulich; Fachbegriffe stimmen und werden erklärt.'],
  ['Vortragsweise', 'Delivery', 'Tempo, Pausen, Betonung und Sprechfluss machen den Vortrag leicht verständlich und lebendig, Füller stören nicht; mit Standbildern auch Haltung, Blickkontakt und Gestik.'],
  ['Belege und Beispiele', 'Supporting Material', 'Beispiele, Zahlen, Vergleiche und Quellen stützen die Aussagen und machen sie glaubwürdig.', true],
  ['Kernbotschaft', 'Central Message', 'Die Hauptaussage ist klar, wird früh genannt, ist begründet und bleibt am Ende hängen.', true],
];

const VT_MASSSTAB = {
  kurs: { name: 'Sprachunterricht', lang: 'Präsentation im Sprachunterricht: eine Fremdsprache wie Englisch, Französisch oder Spanisch in der Schule, im Sprachkurs oder im PS',
    grundlage: 'Kriterien mündlicher Sprachprüfungen, gemessen am Zielniveau',
    en: ['Language class', 'Presentation in a language class: a foreign language such as English, French or Spanish at school, in a language course or a university seminar', 'Criteria of oral language exams, measured against the target level'],
    rolle: ziel => `Du bist eine erfahrene, faire Lehrkraft für Fremdsprachen und bewertest eine Präsentation im Sprachunterricht (Schule, Sprachkurs oder Sprach-PS an der Uni). Gemessen wird, wie gut die Person die Fremdsprache beim Präsentieren einsetzt und die Aufgabe erfüllt, gemessen am Zielniveau ${ziel} des GER. Es geht nicht darum, ob das ein Profi-Vortrag auf einer Bühne wäre: Rhetorische Kunstgriffe, Showeffekte und ein perfekter Auftritt sind kein Maßstab.`,
    anker: ziel => `gemessen am Zielniveau ${ziel}: 10 = deutlich über dem Zielniveau, kaum etwas zu verbessern (perfekt muss es dafür nicht sein); 8 bis 9 = Zielniveau sicher erreicht, nur Kleinigkeiten; 7 = Zielniveau erreicht, mit erkennbaren Schwächen; 5 bis 6 = Zielniveau knapp erreicht, mit deutlichen Schwächen; 3 bis 4 = Zielniveau nicht erreicht, aber gut verständlich; 0 bis 2 = Aufgabe verfehlt oder kaum verständlich`,
    kriterien: [
      ['Aufgabe erfüllt', 'Task Achievement', 'Thema und Auftrag sind erfüllt, die Zeitvorgabe passt, das Publikum versteht, worum es geht und warum.'],
      ['Aufbau und Verknüpfung', 'Discourse Management', 'Erkennbare Einleitung, Hauptteil und Schluss; Signalwörter führen durch den Vortrag (first of all, moving on to, to sum up), Sätze und Teile sind sinnvoll verknüpft.'],
      ['Wortschatz', 'Lexical Resource', 'Passender Themenwortschatz, Kollokationen und Umschreibungen, wo ein Wort fehlt; wenig Wiederholung, Register passend für eine Präsentation.'],
      ['Grammatik', 'Grammatical Resource', 'Bandbreite der Strukturen (Nebensätze, Zeiten, Passiv, Bedingungssätze) und wie sicher sie sitzen. Es zählt, was sich wiederholt oder das Verstehen stört, nicht jeder einzelne Versprecher.'],
      ['Flüssigkeit', 'Fluency', 'Freies, zusammenhängendes Sprechen in angenehmem Tempo; Zögern und Selbstkorrekturen stören den Fluss kaum.'],
      ['Wirkung aufs Publikum', 'Delivery', 'Einstieg, Ansprache des Publikums, Betonung und Pausen halten die Zuhörenden dabei; mit Standbildern auch Blickkontakt, Haltung und Folien.'],
      ['Inhalt und Argumentation', 'Content', 'Aussagen stimmen, sind begründet und mit Beispielen gestützt; die Kernaussage bleibt hängen.', true]] },
  buehne: { name: 'Vortrag vor Publikum', lang: 'Vortrag vor Publikum: Referat, Konferenz oder Talk, auch in der Erstsprache',
    grundlage: 'VALUE-Rubrik Oral Communication (AAC&U), gemessen an einem guten Vortrag im ersten Studienjahr',
    en: ['Talk to an audience', 'Talk to an audience: seminar talk, conference or talk, also in your first language', 'VALUE Rubric Oral Communication (AAC&U), measured against a good first-year talk'],
    rolle: () => 'Du bist Sprech- und Präsentationscoach und bewertest einen Vortrag vor Publikum (Referat, Konferenz oder Talk), gemessen an einem guten Vortrag im ersten Studienjahr.',
    anker: () => 'gemessen an einem guten Vortrag im ersten Studienjahr: 10 = herausragend, kaum etwas zu verbessern (perfekt muss es dafür nicht sein); 8 bis 9 = sehr gut, nur Kleinigkeiten; 7 = gut, mit erkennbaren Schwächen; 5 bis 6 = in Ordnung, mit deutlichen Schwächen; 3 bis 4 = schwach, aber verständlich; 0 bis 2 = kaum zu folgen',
    kriterien: VT_KRITERIEN },
};

// Note aus dem Durchschnitt der Kriterien (österreichischer Schlüssel): rechnet die App, damit sie zu den Punkten passt
const VT_SCHLUESSEL = [[88, 1], [75, 2], [63, 3], [50, 4], [0, 5]];

const vtNote = punkte => VT_SCHLUESSEL.find(([ab]) => punkte >= ab)[1];

const VT_QUELLEN = [
  ['Europarat (2001): Gemeinsamer europäischer Referenzrahmen für Sprachen, Tabelle 3 „Qualitative Aspekte des mündlichen Sprachgebrauchs“', 'https://www.coe.int/en/web/common-european-framework-reference-languages/table-3-cefr-3.3-common-reference-levels-qualitative-aspects-of-spoken-language-use'],
  ['Europarat (2020): Common European Framework of Reference for Languages, Companion Volume, Skala „Addressing audiences“', 'https://rm.coe.int/common-european-framework-of-reference-for-languages-learning-teaching/16809ea0d4'],
  ['Kriterien mündlicher Sprachprüfungen, an denen sich der Maßstab Sprachunterricht orientiert: Cambridge English C1 Advanced (Grammatical Resource, Lexical Resource, Discourse Management) und IELTS Speaking (Fluency and Coherence)', null],
  ['AAC&U (2009): VALUE Rubric Oral Communication', 'https://www.aacu.org/value/rubrics/value-rubrics-oral-communication'],
  ['Nicol, D. & Macfarlane-Dick, D. (2006): Formative assessment and self-regulated learning: a model and seven principles of good feedback practice. Studies in Higher Education 31(2)', 'https://doi.org/10.1080/03075070600572090'],
];

const VT_OHNE_INHALT = 'Bewerte nur Sprache und Vortragsweise, nicht den Inhalt: Ob die Argumente logisch sind, ob Aussagen stimmen oder belegt sind und wie gut die Beispiele sind, gehört nicht in die Analyse, weder in Urteil und Kriterien noch in Stärken, Tipps oder Befunde.';

const vtKriterien = (massstab, inhalt) => (VT_MASSSTAB[massstab] || VT_MASSSTAB.kurs).kriterien.filter(k => inhalt || !k[3]);

// Spannung und Wirkung: wie der Vortrag Interesse weckt und hält. Zählt nicht zur Note. [Name, englischer Name, Beschreibung, true = nur mit gemessener Stimme, Beschreibung englisch]
const VT_WIRKUNG = [
  ['Einstieg', 'Opening', 'Weckt der Anfang Neugier (Frage, kleine Geschichte, überraschende Zahl, Bezug zum Publikum), oder beginnt er nur mit „Heute spreche ich über …“?', false,
    'Does the opening spark curiosity (a question, a short story, a surprising figure, a link to the audience), or does it just start with "Today I am going to talk about …"?'],
  ['Publikumsbezug', 'Audience', 'Spricht die Person das Publikum an (du, ihr, Sie, you, vous …), stellt Fragen, knüpft an dessen Erfahrungen an?', false,
    'Does the speaker address the audience (you, vous …), ask questions and connect to their experience?'],
  ['Anschaulichkeit', 'Vividness', 'Gibt es Beispiele, kleine Geschichten, Vergleiche und Bilder im Kopf statt nur abstrakter Aussagen? Ob sie inhaltlich stimmen, gehört nicht hierher.', false,
    'Are there examples, short stories, comparisons and mental images instead of only abstract statements? Whether they are factually right does not belong here.'],
  ['Spannungsbogen', 'Momentum', 'Abwechslung, Höhepunkte und ein roter Faden: bleibt es bis zum Ende interessant, oder flacht es ab?', false,
    'Variety, high points and a common thread: does it stay interesting to the end, or does it flatten out?'],
  ['Stimme', 'Voice', 'Wie lebendig die Stimme klingt, nach den Messwerten der App: Tonhöhen-Schwankung, Satzmelodie, Lautstärke-Wechsel, Pausen an den richtigen Stellen.', true,
    "How lively the voice sounds, based on the app's measurements: pitch variation, sentence melody, volume variation, pauses in the right places."],
  ['Schluss', 'Closing', 'Klares Ende mit Kernaussage, Ausblick oder Appell, statt abrupt aufzuhören („Das war’s“, „that’s it“)?', false,
    'A clear ending with the key message, an outlook or a call to action, instead of stopping abruptly ("that\'s it")?'],
];

const VT_STUFE = { stark: ['stark', 'strong', 'ok'], ausbaufaehig: ['ausbaufähig', 'could be stronger', 'warn'], schwach: ['schwach', 'weak', 'fehler'] };

const vtAnalyse = (inhalt, massstab = 'kurs', ziel = '', mitWp = false, mitStimme = false) => {
  const M = VT_MASSSTAB[massstab] || VT_MASSSTAB.kurs, kriterien = vtKriterien(massstab, inhalt), kurs = M === VT_MASSSTAB.kurs;
  const zielText = ziel || 'B2', wirkung = VT_WIRKUNG.filter(w => mitStimme || !w[3]);
  return `${M.rolle(zielText)} Du bekommst das wortgetreue Transkript des Vortrags mit Zeitstempeln [m:ss], inklusive aller Zögerlaute, Wiederholungen, Abbrüche und Fehler, dazu Kennzahlen, die die App gezählt${mitStimme ? ' und aus der Tonspur gemessen' : ''} hat, Anlass und Vorgaben, soweit angegeben, und manchmal Standbilder aus dem Video. Der Vortrag kann in jeder Sprache sein.

Analysiere gründlich, konkret und fair, wie eine erfahrene Lehrkraft, die gut erklärt: Stärken genauso klar benennen wie Schwächen, nichts schönreden und nichts strenger machen, als es ist.${inhalt ? '' : ' ' + VT_OHNE_INHALT} Antworte ausschließlich mit einem JSON-Objekt in genau diesem Aufbau:
{"sprache": "Sprache des Vortrags, z. B. Englisch",
 "thema": "worum es geht, ein Satz",${kurs ? `
 "ziel": "das Zielniveau, an dem du misst: ${ziel ? ziel : 'steht eines in Anlass und Vorgaben, dieses, sonst B2'}",` : ''}
 "urteil": "Gesamteindruck in drei bis vier Sätzen, ohne Note und ohne Punktzahl",
 "kriterien": [{"name": "…", "punkte": 0 bis 10, "kommentar": "ein bis zwei Sätze mit Beleg"}],
 "ger": {"gesamt": {"niveau": "B2", "stand": 0 bis 100, "warum": "…", "naechste": ["…", "…", "…"]},
         "skalen": [{"name": "Spektrum", "niveau": "B2", "stand": 0 bis 100, "begruendung": "…", "naechste": "…"}]},
 "reflexion": {"punkte": [{"feld": "gut", "aussage": "…", "urteil": "stimmt", "begruendung": "…"}], "uebersehen": ["…"], "fazit": "…"} oder null,
 "staerken": ["konkrete Stärke, mit Zeitstempel, wo möglich"],
 "tipps": [{"titel": "kurze Handlungsanweisung", "warum": "ein bis zwei Sätze mit Beleg aus dem Vortrag", "uebung": "konkrete Übung für die nächste Probe"}],
 "wirkung": {"aspekte": [{"name": "Einstieg", "stufe": "stark", "zeit": "m:ss oder null", "beleg": "…", "tipp": "…"}], "teile": [{"teil": "Einleitung", "von": "0:00"}]},
 "fuellwoerter": [{"wort": "like", "anzahl": 4}],
 "befunde": [{"zeit": "m:ss", "art": "grammatik", "zitat": "…", "problem": "…", "besser": "…"}]${mitWp ? `,
 "partnerships": [{"ausdruck": "…", "status": "passt", "zeit": "m:ss oder null", "zitat": "… oder null", "kommentar": "…", "einbau": {"zeit": "m:ss", "original": "…", "neu": "…", "warum": "…"} oder null}]` : ''}}

kriterien: genau diese ${kriterien.length}, in dieser Reihenfolge und mit genau diesen Namen (${M.grundlage}):
${kriterien.map(([n, en, t]) => `- ${n} (${en}): ${t}`).join('\n')}
Nur wenn Standbilder dabei sind, zusätzlich als letztes: Folien (Lesbarkeit, Textmenge und Bezug zum Gesagten).
punkte: je Kriterium 0 bis 10, halbe Punkte erlaubt, ${M.anker(zielText)}. Aus dem Durchschnitt der Kriterien rechnet die App Punkte und Note (ab 88 von 100 Sehr gut, ab 75 Gut, ab 63 Befriedigend, ab 50 Genügend). Vergib die Punkte deshalb je Kriterium für sich, ehrlich in beide Richtungen.

ger: das Sprachniveau nach dem Gemeinsamen Europäischen Referenzrahmen für Sprachen (GER) des Europarats, gemessen an den Deskriptoren der BEWERTUNGSGRUNDLAGE unten, nicht nach eigenem Ermessen. So stufst du fair ein:
- Best fit: Je Skala die Stufe, deren Deskriptor den Vortrag insgesamt am besten beschreibt. Eine Stufe ist erreicht, wenn ihr Deskriptor überwiegend zutrifft, nicht erst, wenn er in jedem Satz erfüllt ist. Einzelne Ausrutscher senken keine Stufe, nur Muster, die sich wiederholen oder das Verstehen stören.
- Gesprochen ist nicht geschrieben: Das Transkript hält jedes äh, jeden Fehlstart und jeden Versprecher fest. Auch geübte Sprecherinnen und Sprecher, Muttersprachler eingeschlossen, klingen wortwörtlich aufgeschrieben so. Das spricht nicht gegen ein höheres Niveau, solange der Satz verständlich bleibt; selbst korrigierte Fehler sprechen sogar dafür. Einige äh pro Minute (grob bis vier) sind in freier Rede normal.
- C1 heißt nicht fehlerfrei: Fehler sind selten und fallen kaum auf. C2 heißt nicht perfekt wie ein Muttersprachler, sondern souverän, flexibel und präzise; auch auf C2 verspricht man sich gelegentlich.
- Stufe so ein, wie es eine erfahrene, faire Prüferin für mündliche Sprachprüfungen täte (etwa Cambridge English C1 Advanced): weder streng noch großzügig.
skalen: genau diese fünf, in dieser Reihenfolge und mit genau diesen Namen: ${GER.map(g => g.name).join(', ')}. niveau: genau eine Stufe A1, A2, B1, B2, C1 oder C2. stand: wie weit der Vortrag innerhalb dieser Stufe ist, 0 bis 100: 0 bis 33 knapp erreicht, 34 bis 66 sicher in der Stufe, 67 bis 100 nahe an der nächsten (einiges aus deren Deskriptor trifft schon zu); bei C2, wie souverän. begruendung: zwei bis drei Sätze, warum diese Stufe und dieser Stand, mit Belegen aus dem Vortrag (Zeitstempel, kurzes Zitat oder Kennzahl). naechste: was für die nächsthöhere Stufe konkret fehlt, gemessen an ihrem Deskriptor, mit einer Stelle aus dem Vortrag und wie sie auf der nächsten Stufe klingen würde (vorher → nachher, in der Sprache des Vortrags); bei C2, was noch souveräner wäre. Für Flüssigkeit zählen auch die Kennzahlen der App (Tempo, Zögerlaute, Pausen${mitStimme ? ', Sprechstrecken' : ''}). Aussprache bewertest du nicht: Du hörst die Aufnahme nicht, und die Messwerte sagen nichts über Laute; schließ auch nicht aus dem Transkript darauf.
gesamt: niveau und stand, die die fünf Skalen zusammen am besten treffen, nicht der Höchst- und nicht der Tiefstwert. warum: zwei bis drei Sätze, warum genau diese Stufe und dieser Stand, mit der stärksten und der schwächsten Skala. naechste: genau drei Schritte, die den größten Unterschied zur nächsten Stufe machen, das Wichtigste zuerst, jeder ein bis zwei Sätze mit einem Beispiel aus dem Vortrag (vorher → nachher).

reflexion: nur, wenn unten eine SELBSTREFLEXION steht, sonst null. Die Person hat ihr Video noch einmal angesehen und sich selbst eingeschätzt; prüfe jede ihrer Aussagen an Transkript, Kennzahlen und Standbildern. punkte: jede Aussage einzeln, in ihrer Reihenfolge; feld ist gut, schlecht oder besser, je nachdem, wo sie steht; aussage gibt sie in wenigen Worten wieder. urteil ist genau einer dieser Werte: stimmt, teilweise, stimmt nicht. Bei gut und schlecht: ob die Belege die Einschätzung stützen. Bei besser: stimmt, wenn der Vorsatz eine der größten Schwächen trifft; teilweise, wenn er hilft, aber nicht das Wichtigste ist; stimmt nicht, wenn er an den Befunden vorbeigeht, und dann was wichtiger wäre. begruendung: immer, zwei bis drei Sätze, mit Beleg (Zeitstempel, Zitat oder Kennzahl), direkt an die Person (du). Sei ehrlich in beide Richtungen: Wer zu streng mit sich ist, hört genauso deutlich, dass etwas gar nicht schlimm war, wie jemand, der etwas übersieht. uebersehen: höchstens drei wichtige Punkte aus deiner Analyse, die in der Reflexion fehlen, je ein Satz mit Begründung. fazit: zwei Sätze, wie treffend die Selbsteinschätzung insgesamt ist.

tipps: drei bis fünf, das Wichtigste zuerst. Nur Tipps, die sich aus diesem Vortrag ergeben, keine allgemeinen Ratschläge.

wirkung: wie der Vortrag Interesse weckt und hält, unabhängig vom Maßstab und ohne Einfluss auf Punkte und Note. aspekte: genau diese ${wirkung.length}, in dieser Reihenfolge und mit genau diesen Namen:
${wirkung.map(([n, en, t]) => `- ${n} (${en}): ${t}`).join('\n')}
stufe ist genau einer dieser Werte: stark, ausbaufaehig, schwach. zeit: die Stelle, die es am besten zeigt (m:ss), oder null. beleg: ein bis zwei Sätze mit Zitat${mitStimme ? ' oder Messwert' : ''}. tipp: ein Satz, was es noch fesselnder macht, mit einer Formulierung in der Sprache des Vortrags, wo es passt; bei stark darf es eine Kleinigkeit sein.
teile: wo Einleitung, Hauptteil und Schluss beginnen (teil genau Einleitung, Hauptteil oder Schluss; von als m:ss), aus dem Transkript. Fehlt ein Teil erkennbar, lass ihn weg.
${mitWp ? `
partnerships: Die Person sollte die Word Partnerships unten (WORD PARTNERSHIPS) in diesen Vortrag einbauen; das ist ihre Probe für den Word-Power-Talk im Kurs. Je Ausdruck genau ein Eintrag, in derselben Reihenfolge, ausdruck wie angegeben.
status ist genau einer dieser Werte: passt (benutzt, richtig und natürlich, auch gebeugt oder leicht abgewandelt), holprig (benutzt, aber unnatürlich, falsche Kollokation, falsches Register oder Bedeutung leicht daneben), falsch (benutzt, aber grammatisch oder inhaltlich falsch), fehlt (nicht benutzt). zeit und zitat: die Stelle wörtlich aus dem Transkript, bei fehlt null. kommentar: ein Satz, was gut ist oder was nicht stimmt.
einbau: bei fehlt, holprig und falsch Pflicht, bei passt null. Such im Vortrag die EINE Stelle, an der der Ausdruck am natürlichsten passt: dort, wo die Person schon etwas Ähnliches sagt oder der Gedanke dazu passt. original: dieser Satz wörtlich aus dem Transkript. neu: derselbe Satz mit dem Ausdruck, so wenig wie möglich geändert, gleiche Aussage, im Stil und auf dem Niveau der Person, ohne neue Inhalte. warum: ein Satz, warum der Ausdruck genau dort passt (Bedeutung, Kollokation, Register). Passt der Ausdruck nirgends ohne neuen Inhalt, nimm die Stelle, an der ein halber Satz genügt, und sag das im warum.
` : ''}
fuellwoerter: Wörter und Floskeln, die hier als Füller dienen (etwa also, halt, eben, sozusagen, quasi, eigentlich, genau, okay, like, you know, basically, actually, I mean, kind of, du coup, genre, en fait, bueno, o sea, pues, cioè, tipo, allora), mit Anzahl. Nur zählen, wo sie wirklich Füller sind. Zögerlaute wie äh, ähm, uh, um, euh oder eh zählt die App selbst; die gehören nicht hierher.

befunde: Jede einzelne Stelle als eigener Eintrag, nichts zusammenfassen. Nur echte Fehler und deutliche Schwächen: Ist das Original auch richtig oder nur Geschmackssache, ist es kein Befund. art ist genau einer dieser Werte:
- grammatik: Grammatik-, Kongruenz-, Zeitform-, Präpositions-, Wortstellungs- und Satzbaufehler
- wortwahl: falsches, unpassendes oder zu umgangssprachliches Wort, falscher Fachbegriff, Übertragung aus einer anderen Sprache (etwa Germanismus im Englischen oder Französischen, Anglizismus im Deutschen)
- leer: Wörter oder Sätze ohne Inhalt, Floskeln, Wiederholungen, die nichts hinzufügen, unnötige Abschwächungen (ich denke mal, eigentlich, sort of)
${inhalt ? `- logik: Fehlschluss oder fachlicher Fehler (Korrelation als Ursache, Zirkelschluss, unzulässige Verallgemeinerung, falsches Dilemma, Widerspruch, falsche Definition)
- irrefuehrend: Formulierung, die mehr behauptet als belegt, übertreibt, mehrdeutig oder missverständlich ist; Zahlen ohne Bezugsgröße
` : ''}- struktur: fehlende Überleitung, Gedankensprung, abrupter Schluss, fehlende Gliederung
- fuellwort: Stelle, an der sich äh und Füllwörter so häufen, dass der Satz darunter leidet
zeit: Zeitstempel der Zeile, in der die Stelle steht. zitat: wörtlich aus dem Transkript, nur der betroffene Teil. problem: ${EN ? 'auf Englisch' : 'auf Deutsch'}, was genau falsch oder schwach ist. besser: verbesserte Formulierung in der Sprache des Vortrags.

Alle Erklärungen ${EN ? 'auf Englisch (britisches Englisch, einfach und klar)' : 'auf Deutsch'}, Zitate und Verbesserungen in der Sprache des Vortrags. Die Felder name bei kriterien, skalen und wirkung bleiben genau wie oben angegeben auf Deutsch. Berücksichtige Anlass und Vorgaben, etwa eine Zeitvorgabe. Erfinde nichts: Was nicht im Transkript oder auf den Standbildern ist, bewertest du nicht. Offensichtlich falsch gehörte Wörter der Spracherkennung sind keine Fehler des Vortrags.

=== BEWERTUNGSGRUNDLAGE GER ===
Kurzfassungen der Deskriptoren aus Tabelle 3 des GER (Europarat 2001, „Qualitative Aspekte des mündlichen Sprachgebrauchs“) und der Skala „Addressing audiences“ aus dem Begleitband (Europarat 2020). Sie geben den offiziellen Wortlaut sinngemäß wieder; stufe danach ein.

${GER.map(g => `${g.name} (${g.en}):\n${g.stufen.map((t, i) => `${GER_STUFEN[i]}: ${t}`).join('\n')}`).join('\n\n')}`; };

const VT_ARTEN = { grammatik: 'Grammatik', wortwahl: 'Wortwahl', logik: 'Logik', irrefuehrend: 'Irreführend', leer: 'Leere Wörter', struktur: 'Aufbau', fuellwort: 'Füllwörter' };

const VT_NOTEN = ['', 'Sehr gut', 'Gut', 'Befriedigend', 'Genügend', 'Nicht genügend'];

const VT_ARTEN_EN = { grammatik: 'Grammar', wortwahl: 'Word choice', logik: 'Logic', irrefuehrend: 'Misleading', leer: 'Empty words', struktur: 'Structure', fuellwort: 'Fillers' };

const artName = k => (EN ? VT_ARTEN_EN : VT_ARTEN)[k] || k;

const notenName = n => EN ? ['', 'Excellent', 'Good', 'Satisfactory', 'Sufficient', 'Insufficient'][n] : VT_NOTEN[n];

const krName = name => { if (!EN) return name; for (const m of Object.values(VT_MASSSTAB)) { const k = m.kriterien.find(k => k[0] === name); if (k) return k[1]; } return name === 'Folien' ? 'Slides' : name; };

const gerName = name => EN && GER.find(g => g.name === name)?.en || name;

// Sprachen, die die App an häufigen kurzen Wörtern erkennt, mit ihren Zögerlauten und einem angenehmen Tempo (Wörter pro Minute).
// ponytail: Tempo-Spannen sind grobe Richtwerte; jede andere Sprache (xx) zählt nur Laute, die dort kein Wort sind
const VT_SPRACHEN = {
  de: { woerter: /\b(der|die|das|und|ist|nicht|ich|wir)\b/gi, aeh: /(?<!\p{L})(?:äh+m*|öh+m*|ehm+|hm+)(?!\p{L})/giu, laute: ['äh', 'ähm'], tempo: [100, 140] },
  en: { woerter: /\b(the|and|is|to|of|that)\b/gi, aeh: /(?<!\p{L})(?:uh+m*|um+|erm*|ah+|hmm+)(?!\p{L})/giu, laute: ['uh', 'um'], tempo: [120, 160] },
  fr: { woerter: /\b(les|et|est|une|des|pas|je|nous)\b/gi, aeh: /(?<!\p{L})(?:euh+|heu+|hum+|bah)(?!\p{L})/giu, laute: ['euh'], tempo: [120, 160] },
  es: { woerter: /\b(el|los|las|del|por|pero|muy|como)\b/gi, aeh: /(?<!\p{L})(?:eh+|ehm+|em+|mm+)(?!\p{L})/giu, laute: ['eh', 'em'], tempo: [130, 170] },
  it: { woerter: /\b(il|che|della|sono|gli|non|questo|per)\b/gi, aeh: /(?<!\p{L})(?:eh+|ehm+|uhm+|mm+)(?!\p{L})/giu, laute: ['eh', 'ehm'], tempo: [120, 160] },
  xx: { aeh: /(?<!\p{L})(?:äh+m*|ehm+|uhm+|hm+|mmm+)(?!\p{L})/giu, laute: ['äh', 'ehm'], tempo: [110, 150] },
};

const vtSprache = text => {
  const [sp, n] = Object.entries(VT_SPRACHEN).filter(([, s]) => s.woerter).map(([k, s]) => [k, text.match(s.woerter)?.length || 0]).sort((a, b) => b[1] - a[1])[0];
  return n >= 3 ? sp : 'xx';
};

const lautName = sp => VT_SPRACHEN[sp].laute.join(ue(' und ', ' and '));

const blobBase64 = b => new Promise((ok, nein) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => nein(r.error); r.readAsDataURL(b); });

// MP4, MOV, M4A: die AAC-Tonspur direkt aus der Datei schneiden (nur Kopf und Tonstücke lesen, das Video nie laden)
// und als ADTS in Teile von höchstens 5 Minuten und 9 MB legen. Ein 4-GB-Video vom iPad kostet so nur ein paar MB.
async function aacTeile(datei) {
  const lies = async (von, n) => new Uint8Array(await datei.slice(von, von + n).arrayBuffer());
  const typ = (u, p) => String.fromCharCode(u[p], u[p + 1], u[p + 2], u[p + 3]);
  let moov = null;
  for (let pos = 0; pos + 8 <= datei.size;) {  // oberste Ebene; bei iPhone-Videos steht moov oft am Ende
    const k = await lies(pos, 16), dv = new DataView(k.buffer);
    let groesse = dv.getUint32(0), kopf = 8;
    if (groesse === 1) { groesse = Number(dv.getBigUint64(8)); kopf = 16; } else if (groesse === 0) groesse = datei.size - pos;
    if (groesse < kopf) return null;
    if (typ(k, 4) === 'moov') { moov = await lies(pos + kopf, groesse - kopf); break; }
    pos += groesse;
  }
  if (!moov) return null;
  const dv = new DataView(moov.buffer);
  const kaesten = (von, bis) => {
    const r = [];
    for (let p = von; p + 8 <= bis;) { const g = dv.getUint32(p); if (g < 8 || p + g > bis) break; r.push({ typ: typ(moov, p + 4), von: p + 8, bis: p + g }); p += g; }
    return r;
  };
  const kind = (k, t) => k && kaesten(k.von, k.bis).find(x => x.typ === t);
  const zahl = (k, o) => dv.getUint32(k.von + o);
  for (const trak of kaesten(0, moov.length).filter(k => k.typ === 'trak')) {
    const mdia = kind(trak, 'mdia'), hdlr = kind(mdia, 'hdlr');
    if (!hdlr || typ(moov, hdlr.von + 8) !== 'soun') continue;
    const mdhd = kind(mdia, 'mdhd'), takt = zahl(mdhd, moov[mdhd.von] === 1 ? 20 : 12);
    const stbl = kind(kind(mdia, 'minf'), 'stbl'), eintrag = kind(stbl, 'stsd').von + 8;
    if (typ(moov, eintrag + 4) !== 'mp4a') return null;  // anderer Ton-Codec: das macht der Ausweichweg
    // AudioSpecificConfig aus esds; je nach QuickTime-Version liegt esds tiefer, darum einfach suchen
    let p = -1;
    for (let i = eintrag + 8, ende = eintrag + dv.getUint32(eintrag); i < ende - 4; i++) if (typ(moov, i) === 'esds') { p = i + 8; break; }
    if (p < 0) return null;
    const deskriptor = () => { const tag = moov[p++]; let b; do b = moov[p++]; while (b & 0x80); return tag; };
    let tag = deskriptor();
    if (tag === 3) { p += 2; const f = moov[p++]; if (f & 0x80) p += 2; if (f & 0x40) p += 1 + moov[p]; if (f & 0x20) p += 2; tag = deskriptor(); }
    if (tag === 4) { p += 13; tag = deskriptor(); }
    if (tag !== 5) return null;
    const aot = moov[p] >> 3, fi = (moov[p] & 7) << 1 | moov[p + 1] >> 7, kanaele = (moov[p + 1] >> 3 & 15) || 2;
    if (!(aot >= 1 && aot <= 5 || aot === 29) || fi > 12) return null;
    const profil = (aot === 5 || aot === 29 ? 2 : aot) - 1;  // HE-AAC: der LC-Kern reicht zum Verstehen
    const stsz = kind(stbl, 'stsz'), fest = zahl(stsz, 4), anzahl = zahl(stsz, 8), groesse = i => fest || zahl(stsz, 12 + 4 * i);
    const stsc = kind(stbl, 'stsc'), stco = kind(stbl, 'stco'), co64 = kind(stbl, 'co64'), stts = kind(stbl, 'stts');
    const chunkPos = i => stco ? zahl(stco, 8 + 4 * i) : Number(dv.getBigUint64(co64.von + 8 + 8 * i));
    const zeiten = new Float64Array(anzahl + 1);
    for (let e = 0, i = 0, t = 0; e < zahl(stts, 4); e++) {
      const n = zahl(stts, 8 + 8 * e), d = zahl(stts, 12 + 8 * e);
      for (let j = 0; j < n && i < anzahl; j++, t += d) zeiten[i++] = t / takt;
      zeiten[anzahl] = (t + 0) / takt;
    }
    const stuecke = [];  // je Chunk: Position und welche Tonstücke hintereinander drinliegen
    for (let c = 0, e = 0, s = 0, n = zahl(stco || co64, 4); c < n && s < anzahl; c++) {
      while (e + 1 < zahl(stsc, 4) && zahl(stsc, 8 + 12 * (e + 1)) - 1 <= c) e++;
      const k = Math.min(zahl(stsc, 12 + 12 * e), anzahl - s);
      stuecke.push({ pos: chunkPos(c), erstes: s, n: k }); s += k;
    }
    const teile = [];
    let teil = null;
    for (let k = 0; k < stuecke.length; k += 64) {  // 64 Lesezugriffe gleichzeitig
      const daten = await Promise.all(stuecke.slice(k, k + 64).map(c => { let n = 0; for (let i = c.erstes; i < c.erstes + c.n; i++) n += groesse(i); return lies(c.pos, n); }));
      daten.forEach((u, j) => {
        const c = stuecke[k + j];
        for (let i = c.erstes, o = 0; i < c.erstes + c.n; i++) {
          const g = groesse(i), n = g + 7;
          if (!teil || zeiten[i] - teil.start >= 300 || teil.bytes + n > 9e6) teile.push(teil = { start: zeiten[i], stuecke: [], bytes: 0 });
          teil.stuecke.push(new Uint8Array([0xff, 0xf1, profil << 6 | fi << 2 | kanaele >> 2, (kanaele & 3) << 6 | n >> 11, n >> 3 & 255, (n & 7) << 5 | 31, 0xfc]), u.subarray(o, o + g));
          teil.bytes += n; o += g;
        }
      });
    }
    if (!teile.length) return null;
    return { dauer: zeiten[anzahl], teile: teile.map(t => ({ start: t.start, blob: new Blob(t.stuecke), format: 'aac' })) };
  }
  return null;
}

// Ausweichweg für alles andere (MP3, WAV, WebM …): ganz dekodieren, auf 16 kHz mono rechnen, als WAV in 5-Minuten-Teilen
async function wavTeile(datei) {
  if (datei.size > 500e6) throw new Error('Aus dieser Datei kann die App den Ton nicht direkt lesen, und für den Umweg ist sie zu groß. Bitte als MP4 oder MOV speichern oder nur den Ton als M4A oder MP3 wählen.');
  let ton;
  try { ton = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await datei.arrayBuffer()); }
  catch { throw new Error('Diese Datei kann der Browser nicht abspielen. Bitte ein Video als MP4 oder MOV oder eine Aufnahme als M4A, MP3 oder WAV wählen.'); }
  const rate = 16000, ctx = new OfflineAudioContext(1, Math.ceil(ton.duration * rate), rate), q = ctx.createBufferSource();
  q.buffer = ton; q.connect(ctx.destination); q.start();
  const pcm = (await ctx.startRendering()).getChannelData(0), teile = [];
  for (let von = 0; von < pcm.length; von += 300 * rate) {
    const n = Math.min(300 * rate, pcm.length - von), b = new DataView(new ArrayBuffer(44 + 2 * n));
    const s = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
    s(0, 'RIFF'); b.setUint32(4, 36 + 2 * n, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, rate, true); b.setUint32(28, 2 * rate, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, 2 * n, true);
    for (let i = 0; i < n; i++) b.setInt16(44 + 2 * i, Math.max(-1, Math.min(1, pcm[von + i])) * 32767, true);
    teile.push({ start: von / rate, blob: new Blob([b]), format: 'wav' });
  }
  return { dauer: ton.duration, teile };
}

const vtTon = datei => aacTeile(datei).catch(() => null).then(t => t || wavTeile(datei));

// Stimme messen, ohne KI und in jeder Sprache gleich: je 20 ms Lautstärke und Tonhöhe (YIN, de Cheveigné & Kawahara 2002),
// daraus Pausen, Sprechstrecken, Melodie, Satzenden und Lautstärke-Wechsel. Gerechnet wird im Gerät, an die KI gehen nur die Zahlen.
const VT_RAHMEN = 0.02;

// grobe Richtwerte zum Einordnen (Halbtöne Standardabweichung, dB zwischen Sprechstrecken); Stellschraube für die Anzeige und die KI
const VT_RICHT = { monoton: 2, lebhaft: 3.5, gleichfoermig: 2 };

function vtRahmen(pcm, rate) {
  const r = rate / 2, x = new Float32Array(pcm.length >> 1);  // halbe Rate: reicht für Stimmen bis 400 Hz und spart drei Viertel der Rechnung
  for (let i = 0; i < x.length; i++) x[i] = (pcm[2 * i] + pcm[2 * i + 1]) / 2;
  const hop = Math.round(r * VT_RAHMEN), W = Math.round(r * 0.032), tMin = Math.floor(r / 400), tMax = Math.ceil(r / 60);
  const n = Math.floor(x.length / hop), db = new Float32Array(n), f0 = new Float32Array(n), d = new Float32Array(tMax + 2);
  for (let k = 0; k < n; k++) { let e = 0; for (let i = k * hop; i < (k + 1) * hop; i++) e += x[i] * x[i]; db[k] = 10 * Math.log10(e / hop + 1e-10); }
  const s = db.filter(v => v > -90).sort();  // digitale Stille zählt nicht zum Grundrauschen
  if (!s.length) return { db, f0 };
  const boden = s[Math.floor(0.1 * s.length)], tor = boden + 0.25 * (s[Math.floor(0.95 * s.length)] - boden);
  for (let k = 0; k < n; k++) {
    const o = k * hop;
    if (db[k] < tor || o + W + tMax + 1 > x.length) continue;
    let summe = 0, t = 0;
    for (let tau = 1; tau <= tMax + 1; tau++) {
      let q = 0; for (let i = o; i < o + W; i++) { const u = x[i] - x[i + tau]; q += u * u; }
      summe += q; d[tau] = q * tau / (summe || 1);
    }
    for (let tau = tMin; tau <= tMax; tau++) if (d[tau] < 0.15) { while (tau < tMax && d[tau + 1] < d[tau]) tau++; t = tau; break; }
    if (!t) continue;
    const a = d[t - 1], b = d[t], c = d[t + 1], nenner = a - 2 * b + c;
    f0[k] = r / (nenner > 0 ? t + (a - c) / (2 * nenner) : t);
  }
  return { db, f0 };
}

// ponytail: Schwellen (30 % über dem Rauschen, Pause ab 0,25 s, Satzende ±1,5 Halbtöne) sind Startwerte; an echten Aufnahmen nachjustieren
function vtStimmeAus(db, f0) {
  const R = VT_RAHMEN, n = db.length, r1 = x => Math.round(x * 10) / 10;
  const pz = (a, p) => a[Math.min(a.length - 1, Math.floor(p * a.length))], median = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
  const mittel = a => a.reduce((s, x) => s + x, 0) / (a.length || 1), sd = a => { const m = mittel(a); return Math.sqrt(mittel(a.map(x => (x - m) ** 2))); };
  const s = db.filter(v => v > -90).sort();
  if (!s.length) return null;
  const boden = pz(s, 0.1), schwelle = boden + 0.3 * (pz(s, 0.95) - boden), an = k => db[k] > schwelle;
  let erst = 0, letzt = n - 1;
  while (erst < n && !an(erst)) erst++;
  while (letzt > erst && !an(letzt)) letzt--;
  if (erst >= n) return null;
  // Pause: ab 0,25 s still (kürzere Lücken sind Verschlusslaute); dazwischen liegen die Sprechstrecken
  const pausen = [], strecken = [];
  let von = erst;
  for (let k = erst; k <= letzt; k++) {
    if (an(k)) continue;
    let j = k; while (!an(j)) j++;  // an(letzt) stimmt, spätestens dort ist Schluss
    if ((j - k) * R >= 0.25) { strecken.push([von, k]); pausen.push([r1(k * R), r1((j - k) * R)]); von = j; }
    k = j;
  }
  strecken.push([von, letzt + 1]);
  // Tonhöhe in Halbtönen um die eigene Stimmlage; Sprünge um eine Oktave sind Messfehler und fallen weg
  const med = median(Array.from(f0).filter((f, k) => f > 0 && an(k)));
  const st = k => f0[k] > 0 && an(k) && f0[k] > med / 1.7 && f0[k] < med * 1.7 ? 12 * Math.log2(f0[k] / med) : null;
  const ton = [];
  for (let k = erst; k <= letzt; k++) { const x = st(k); if (x != null) ton.push(x); }
  const enden = { faellt: 0, gleich: 0, steigt: 0 };  // Satzmelodie: die letzte halbe Sekunde jeder Strecke gegen ihre Mitte
  for (const [a, b] of strecken) {
    const alle = [], ende = [];
    for (let k = a; k < b; k++) { const x = st(k); if (x != null) { alle.push(x); if (k >= b - 0.5 / R) ende.push(x); } }
    if ((b - a) * R < 1 || alle.length < 15 || ende.length < 4) continue;
    const diff = median(ende) - median(alle);
    enden[diff < -1.5 ? 'faellt' : diff > 1.5 ? 'steigt' : 'gleich']++;
  }
  const sprech = [];
  for (let k = erst; k <= letzt; k++) if (an(k)) sprech.push(db[k]);
  const laut = mittel(sprech), lautS = strecken.filter(([a, b]) => (b - a) * R >= 0.5).map(([a, b]) => { const w = []; for (let k = a; k < b; k++) if (an(k)) w.push(db[k]); return mittel(w); });
  const proMinute = [];
  for (let m = 0; m * 60 < n * R; m++) {
    const t = [], l = [];
    for (let k = Math.round(m * 60 / R); k < Math.min(n, Math.round((m + 1) * 60 / R)); k++) { if (an(k)) l.push(db[k]); const x = st(k); if (x != null) t.push(x); }
    proMinute.push({ ton: t.length > 50 ? r1(sd(t)) : null, laut: l.length > 50 ? r1(mittel(l) - laut) : null });
  }
  const kurve = [], B = Math.round(0.5 / R);  // Melodie in halben Sekunden fürs Bild; Lücken sind Pausen oder stimmlose Laute
  for (let k = 0; k < n; k += B) {
    const w = [];
    for (let j = k; j < Math.min(n, k + B); j++) { const x = st(j); if (x != null) w.push(x); }
    kurve.push(w.length >= 5 ? r1(Math.max(-12, Math.min(12, median(w)))) : null);
  }
  const lang = strecken.map(([a, b]) => (b - a) * R), sprechzeit = lang.reduce((x, y) => x + y, 0), mitTon = ton.length >= 100, sortiert = ton.slice().sort((x, y) => x - y);
  return { sprechzeit: r1(sprechzeit), sprechanteil: Math.round(100 * sprechzeit / ((letzt + 1 - erst) * R)), pausen, strecke: r1(mittel(lang)), laengste: r1(Math.max(...lang)),
    hz: mitTon ? Math.round(med) : null, schwankung: mitTon ? r1(sd(ton)) : null, umfang: mitTon ? r1(pz(sortiert, 0.95) - pz(sortiert, 0.05)) : null,
    enden, laut: lautS.length > 2 ? r1(sd(lautS)) : null, proMinute, kurve };
}

async function vtStimme(ton, datei) {
  const n = Math.ceil(ton.dauer / VT_RAHMEN) + 1, db = new Float32Array(n).fill(-100), f0 = new Float32Array(n);
  for (const t of ton.teile) {
    let b;
    try { b = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await t.blob.arrayBuffer()); }
    catch (e) { if (t.format === 'aac' && datei) return vtStimme(await wavTeile(datei)); throw e; }  // rohes AAC liest nicht jeder Browser: dann der Umweg über die ganze Datei
    const pcm = b.getChannelData(0);
    if (b.numberOfChannels > 1) { const r = b.getChannelData(1); for (let i = 0; i < pcm.length; i++) pcm[i] = (pcm[i] + r[i]) / 2; }
    const r = vtRahmen(pcm, b.sampleRate), o = Math.round(t.start / VT_RAHMEN);
    if (o < n) { db.set(r.db.subarray(0, n - o), o); f0.set(r.f0.subarray(0, n - o), o); }
    await new Promise(ok => setTimeout(ok));  // zwischen den Teilen Luft für die Anzeige
  }
  return vtStimmeAus(db, f0);
}

// Standbilder für Auftreten und Folien: alle 30 Sekunden eins, höchstens 24, längste Seite 640 px
async function vtStandbilder(datei, dauer) {
  if (!dauer || !(datei.type.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(datei.name))) return [];
  const url = URL.createObjectURL(datei), v = el('video', { muted: true, playsinline: true, preload: 'auto' });
  v.muted = true; v.src = url;
  try {
    await new Promise((ok, nein) => { v.onloadeddata = ok; v.onerror = nein; setTimeout(nein, 20000); });
    await v.play().catch(() => {}); v.pause();  // das iPad malt sonst schwarze Bilder
    if (!v.videoWidth) return [];
    const n = Math.max(4, Math.min(24, Math.round(dauer / 30))), mass = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
    const c = el('canvas', { width: Math.round(v.videoWidth * mass), height: Math.round(v.videoHeight * mass) }), bilder = [];
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) * dauer / n;
      await new Promise(ok => { v.onseeked = ok; setTimeout(ok, 8000); v.currentTime = t; });
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      bilder.push({ t, url: c.toDataURL('image/jpeg', 0.6) });
    }
    return bilder;
  } catch { return []; } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); }
}

function vtZahlen(v) {
  const text = v.zeilen.map(z => z.s).join('\n');
  const sp = vtSprache(text), AEH = VT_SPRACHEN[sp].aeh, zaehl = s => s.replace(/\[[^\]]*\]/g, ' ').split(/\s+/).filter(w => /[\p{L}\d]/u.test(w)).length;
  const rein = text.replace(/\[[^\]]*\]/g, ' '), aeh = rein.match(AEH) || [], min = Math.max(v.dauer, 1) / 60;
  const woerter = zaehl(text) - aeh.length;
  const laute = {};
  for (const a of aeh) { const w = a.toLowerCase().replace(/(.)\1+/g, '$1'); laute[w] = (laute[w] || 0) + 1; }
  const proMinute = Array.from({ length: Math.max(1, Math.ceil(v.dauer / 60)) }, () => 0), woerterMin = proMinute.slice();
  for (const z of v.zeilen) {
    const m = Math.min(proMinute.length - 1, Math.floor(z.t / 60)), n = (z.s.match(AEH) || []).length;
    proMinute[m] += n; woerterMin[m] += zaehl(z.s) - n;
  }
  // lange Pausen: gemessen, wenn die App die Tonspur hatte, sonst wie die Spracherkennung sie markiert hat
  const pausen = v.stimme ? v.stimme.pausen.filter(p => p[1] >= 2).map(p => p[1]) : [...text.matchAll(/\[Pause (\d+(?:[.,]\d+)?)\s*s\]/gi)].map(m => parseFloat(m[1].replace(',', '.')));
  return { sp, woerter, tempo: Math.round(woerter / min), aeh: aeh.length, aehMin: aeh.length / min, laute, proMinute, woerterMin, pausen };
}

async function vtHoeren(teile, job, dauer) {
  const stand = teile.map(() => 0);
  const fertig = await Promise.all(teile.map(async (t, i) => {
    const ton = t.youtube ? { type: 'video_url', video_url: { url: t.youtube } } : { type: 'input_audio', input_audio: { data: await blobBase64(t.blob), format: t.format } };
    const teil = teile.length > 1 ? `\n\nDas ist Teil ${i + 1} von ${teile.length} einer längeren Aufnahme. Die Zeitstempel zählen ab dem Anfang dieses Teils. Ist am Anfang oder Ende ein Wort abgeschnitten, schreib es mit -.` : '';
    const { text, preis } = await strom({ model: transkriptModell(VT_HOEREN), feature: 'vortrag', stil: false, ...nurGoogle(transkriptModell(VT_HOEREN)), reasoning: { effort: 'low' },
      messages: [{ role: 'user', content: [{ type: 'text', text: VT_TRANSKRIPT + teil }, ton] }] },
      x => {
        const z = vtZeilen(x);
        if (!z.length) return;
        stand[i] = z.at(-1).t;
        job.hinweis = ue('Transkribiert … ', 'Transcribing … ') + `${mmss(stand.reduce((a, b) => a + b, 0))}${dauer ? ue(' von ', ' of ') + mmss(dauer) : ''}${teile.length > 1 ? ue(`, ${teile.length} Teile gleichzeitig`, `, ${teile.length} parts at once`) : ''}`;
      });
    return { zeilen: vtZeilen(text, t.start), preis };
  }));
  return { zeilen: fertig.flatMap(f => f.zeilen), preis: fertig.reduce((a, f) => a + f.preis, 0) };
}

const vtProzent = e => { const n = e.faellt + e.gleich + e.steigt; return n ? Object.fromEntries(Object.entries(e).map(([k, x]) => [k, Math.round(100 * x / n)])) : null; };

const vtArtikulation = (s, z) => s?.sprechzeit > 10 ? Math.round(z.woerter / (s.sprechzeit / 60)) : null;

const vtPausenMin = s => s.pausen.length / Math.max(1 / 60, s.sprechzeit / Math.max(1, s.sprechanteil) * 100 / 60);  // je Minute vom ersten bis zum letzten Wort

// Messwerte für die Analyse, mit groben Richtwerten, damit die KI sie einordnen kann (ponytail: Richtwerte wie in vtStimmeAus nachjustieren)
function vtStimmeText(s, z) {
  if (!s) return 'Stimme: nicht gemessen (YouTube-Link oder Ton nicht lesbar). Tonhöhe, Lautstärke und genaue Pausen sind unbekannt; urteile nicht darüber, und die Wirkung-Stimme entfällt.';
  const lang = s.pausen.filter(p => p[1] >= 2), e = vtProzent(s.enden);
  const reihe = k => s.proMinute.map(m => m[k] == null ? '–' : komma(m[k])).join(' · ');
  return `Stimme, von der App aus der Tonspur gemessen (Signalanalyse ohne KI, in jeder Sprache gleich):
- Sprechanteil ${s.sprechanteil} % der Zeit; Artikulationstempo ${vtArtikulation(s, z) ?? '–'} Wörter pro Minute reiner Sprechzeit
- Pausen ab 0,25 s: ${s.pausen.length} (${komma(vtPausenMin(s))} pro Minute), im Schnitt ${komma(s.pausen.reduce((x, p) => x + p[1], 0) / (s.pausen.length || 1))} s; ab 2 s: ${lang.map(([t, d]) => `${mmss(t)} (${komma(d)} s)`).join(', ') || 'keine'}
- Sprechstrecken zwischen den Pausen: im Schnitt ${komma(s.strecke)} s, die längste ${komma(s.laengste)} s
${s.hz ? `- Stimmlage ${s.hz} Hz; Tonhöhen-Schwankung ${komma(s.schwankung)} Halbtöne (Standardabweichung), Tonumfang ${komma(s.umfang)} Halbtöne (5. bis 95. Perzentil). Grobe Richtwerte für die Schwankung: unter ${komma(VT_RICHT.monoton)} eher monoton, ${komma(VT_RICHT.monoton)} bis ${komma(VT_RICHT.lebhaft)} natürlich, darüber sehr lebhaft` : '- Tonhöhe: zu wenig stimmhafte Stellen zum Messen'}
${e ? `- Satzmelodie am Ende der Sprechstrecken: ${e.faellt} % fallend, ${e.gleich} % gleichbleibend, ${e.steigt} % steigend` : ''}
${s.laut != null ? `- Lautstärke-Wechsel zwischen den Sprechstrecken: ${komma(s.laut)} dB (Standardabweichung; grob: unter ${komma(VT_RICHT.gleichfoermig)} dB gleichförmig, darüber übliche Betonungswechsel)` : ''}
- Je Minute: Tonhöhen-Schwankung ${reihe('ton')} Halbtöne; Lautstärke gegenüber dem Schnitt ${reihe('laut')} dB
Nutze die Messwerte als Beleg für Flüssigkeit, Vortragsweise und Wirkung, mit Zahl. Hall, Störgeräusche, Musik oder ein weit entferntes Mikrofon verfälschen sie; passen sie offensichtlich nicht zum Transkript, verlass dich aufs Transkript und sag das. Aussprache und Akzent leitest du daraus nicht ab.`.replace(/\n\n+/g, '\n');
}

async function vtAnalysieren(v, job) {
  const datei = VT.dateien[v.id];
  if (!v.stimme && datei) { job.hinweis = ue('Misst Stimme und Pausen …', 'Measuring voice and pauses …'); v.stimme = await vtTon(datei).then(t => vtStimme(t, datei)).catch(() => null); }  // ältere Vorträge: mit verbundenem Video nachholen
  const z = vtZahlen(v);
  if (!VT.bilder[v.id]?.length && datei) { job.hinweis = ue('Holt Standbilder aus dem Video …', 'Taking stills from the video …'); VT.bilder[v.id] = await vtStandbilder(datei, v.dauer); }
  const bilder = VT.bilder[v.id] || [];
  job.hinweis = ue('Analysiert … liest das Transkript', 'Analysing … reading the transcript');
  const text = `Anlass und Vorgaben: ${v.kontext || 'nicht angegeben'}
Kennzahlen der App: Dauer ${mmss(v.dauer)} · ${z.woerter} Wörter · ${z.tempo} Wörter pro Minute · ${z.aeh} Zögerlaute (${komma(z.aehMin)} pro Minute) · ${z.pausen.length} Pausen ab 2 Sekunden
Wörter je Minute: ${z.woerterMin.join(' · ')}
${vtStimmeText(v.stimme, z)}
${bilder.length ? `Dazu ${bilder.length} Standbilder aus dem Video, gleichmäßig verteilt.` : 'Keine Standbilder: das Kriterium Folien entfällt, Haltung und Blickkontakt sind nicht zu sehen.'}

${v.partnerships?.length ? `=== WORD PARTNERSHIPS ===
${v.partnerships.map((w, i) => `${i + 1}. ${w}`).join('\n')}

` : ''}${v.reflexion ? `=== SELBSTREFLEXION ===
Was war gut: ${v.reflexion.gut || '(nichts eingetragen)'}
Was war nicht so gut: ${v.reflexion.schlecht || '(nichts eingetragen)'}
Was will ich beim nächsten Mal anders machen: ${v.reflexion.besser || '(nichts eingetragen)'}` : 'Keine Selbstreflexion: reflexion ist null.'}

=== TRANSKRIPT ===
${vtText(v)}`;
  const { text: antwort, preis } = await strom({ ...VT_DENKEN, feature: 'vortrag', response_format: { type: 'json_object' }, messages: [{ role: 'system', content: vtAnalyse(v.inhalt, v.massstab, v.ziel, !!v.partnerships?.length, !!v.stimme) },
    { role: 'user', content: [{ type: 'text', text }, ...bilder.flatMap(b => [{ type: 'text', text: `Standbild bei ${mmss(b.t)}:` }, { type: 'image_url', image_url: { url: b.url } }])] }] },
    x => { job.hinweis = ue('Schreibt die Bewertung … ', 'Writing the rating … ') + (x.match(/"zeit"/g) || []).length + ue(' Befunde', ' findings'); }, () => { job.hinweis = ue('Analysiert … denkt nach', 'Analysing … thinking'); });
  const a = kiJson(antwort);
  if (!a) throw new Error(ue('Die Analyse kam unvollständig an. Bitte noch einmal bewerten lassen.', 'The analysis arrived incomplete. Please run the rating again.'));
  const liste = x => Array.isArray(x) ? x.filter(Boolean) : [];
  const stand = x => x != null && Number.isFinite(+x) ? Math.max(0, Math.min(100, Math.round(+x))) : null;
  const gg = a.ger && (typeof a.ger.gesamt === 'string' ? { niveau: a.ger.gesamt } : a.ger.gesamt || {});
  const ger = a.ger && { gesamt: GER_STUFEN.includes(gg.niveau) ? { niveau: gg.niveau, stand: stand(gg.stand), warum: String(gg.warum || ''), naechste: liste(gg.naechste).map(String) } : null,
    skalen: liste(a.ger.skalen).filter(g => g.name && GER_STUFEN.includes(g.niveau)).map(g => ({ ...g, stand: stand(g.stand) })) };
  const refl = v.reflexion && a.reflexion && { punkte: liste(a.reflexion.punkte).filter(r => r.aussage && r.begruendung), uebersehen: liste(a.reflexion.uebersehen), fazit: a.reflexion.fazit || '' };
  // Punkte und Note rechnet die App aus den Kriterien, damit sie immer zusammenpassen
  const kriterien = liste(a.kriterien).filter(k => k.name).map(k => ({ ...k, punkte: Math.max(0, Math.min(10, Math.round(2 * +k.punkte) / 2 || 0)) }));
  const punkte = kriterien.length ? Math.round(10 * kriterien.reduce((s, k) => s + k.punkte, 0) / kriterien.length) : Math.max(0, Math.min(100, Math.round(+a.punkte) || 0));
  v.analyse = { ...a, ger: ger?.skalen.length ? ger : null, reflexion: refl?.punkte.length ? refl : null, massstab: v.massstab || 'kurs',
    ziel: v.massstab === 'buehne' ? null : GER_STUFEN.includes(a.ziel) ? a.ziel : v.ziel || 'B2',
    punkte, note: vtNote(punkte), kriterien, staerken: liste(a.staerken), tipps: liste(a.tipps).map(t => typeof t === 'string' ? { titel: t } : t),
    wirkung: a.wirkung ? { aspekte: liste(a.wirkung.aspekte).filter(w => w.name && VT_STUFE[w.stufe]), teile: liste(a.wirkung.teile).filter(t => t.teil && t.von != null) } : null,
    fuellwoerter: liste(a.fuellwoerter).filter(f => f.wort && f.anzahl > 0), befunde: liste(a.befunde).filter(b => b.zitat).sort((x, y) => vtSek(x.zeit) - vtSek(y.zeit)),
    partnerships: v.partnerships?.length ? liste(a.partnerships).filter(p => p.ausdruck && ['passt', 'holprig', 'falsch', 'fehlt'].includes(p.status))
      .map(p => ({ ...p, einbau: p.status !== 'passt' && p.einbau?.original && p.einbau?.neu ? p.einbau : null })) : [] };
  v.bilder = bilder.length; v.kosten = (v.kosten || 0) + preis; v.bewertet = new Date().toISOString();
}

async function vtSpeichern(v) {  // Transkript und Analyse sind bezahlt: Scheitert das Speichern, bleiben sie hier und lassen sich nochmal speichern
  VT.alle[v.id] = v;
  try {
    await sichernUnter(`vortraege/${v.id}.json`, `Vortrag: ${v.titel}`, v, VT.sha, (hier, dort) => { if (dort.analyse && !hier.analyse) Object.assign(hier, dort); });
    VT.ungesichert.delete(v.id);
  } catch (e) { VT.ungesichert.add(v.id); throw e; }
}

async function vtLaden() {
  const liste = ((await gh('vortraege', { roh: false })) || []).filter(d => d.name.endsWith('.json'));
  await Promise.all(liste.map(async d => {
    const id = d.name.slice(0, -5), j = !VT.alle[id] && await gh(`vortraege/${d.name}`, { roh: false });
    const x = j && JSON.parse(ausBase64(j.content));
    if (x && !VT.alle[id]) { VT.alle[id] = x; VT.sha[id] = j.sha; }  // beides aus derselben Antwort: Mit der sha aus der Liste überschriebe ein gemerkter alter Inhalt den neuen
  }));
  VT.geladen = true;
}

const vtNeuZeichnen = () => { if (!$('vortrag').hidden) vortragZeigen(location.hash.split('/')[2]); };  // nur dieser Teil: Darüber tippt vielleicht gerade jemand das Thema seiner Folien

async function vtLauf(id, arbeit) {  // immer nur eine Analyse auf einmal, mit Fortschritt, Uhr und wachem Bildschirm
  if (VT.job) return;
  const von = location.hash, job = VT.job = { id, hinweis: ue('Startet …', 'Starting …'), start: Date.now(), fehler: '' };
  VT.fehler = null;
  const uhr = setInterval(() => presseZeigen('vortrag', job), 1000);
  vtNeuZeichnen(); await wach(true);
  try { await arbeit(job); } catch (e) { job.fehler = wpWarum(e); }
  clearInterval(uhr); wach(false); kosten();
  VT.fehler = job.fehler ? { id, text: job.fehler } : null;
  VT.job = null;
  const v = VT.alle[id], ziel = `#/vortrag/${id}`, da = location.hash === von && !$('praesentation').contains(document.activeElement);  // schreibt inzwischen vielleicht oben am Thema der Folien
  if (v && da && von !== ziel) return location.hash = ziel;
  vtNeuZeichnen();
  if (!da && location.hash !== ziel) melden(job.fehler ? ue('Beim Vortrag hat etwas nicht geklappt:', 'Something went wrong with your talk:') : v?.analyse ? ue('Bewertet:', 'Rated:') : ue('Transkript fertig:', 'Transcript ready:'), job.fehler || v.titel, 'vortrag');  // inzwischen woanders: niemand wird zurückgezogen
}

function vtStart(form) {
  const f = form.elements, datei = f.datei.files[0], yt = !datei && ytLink(f.youtube.value);
  if (!datei && !yt) { VT.fehler = { id: null, text: f.youtube.value.trim() ? ue('Das sieht nicht nach einem YouTube-Link aus.', "That doesn't look like a YouTube link.") : ue('Wähl zuerst ein Video oder eine Aufnahme.', 'Choose a video or recording first.') }; return vtNeuZeichnen(); }
  const id = `${HEUTE}-${Date.now().toString(36)}`;
  const v = { id, titel: f.titel.value.trim() || (datei ? datei.name.replace(/\.[^.]+$/, '') : 'YouTube-Video'), datum: HEUTE,
    quelle: datei ? { art: 'datei', name: datei.name } : { art: 'youtube', url: yt }, kontext: f.kontext.value.trim(), dauer: 0, zeilen: [], analyse: null, kosten: 0 };
  if (datei) VT.dateien[id] = datei;
  vtLauf(id, async job => {
    let teile = [{ start: 0, youtube: yt }], stimme = null;
    if (datei) {
      job.hinweis = ue('Liest die Tonspur …', 'Reading the audio track …');
      const ton = await vtTon(datei);
      teile = ton.teile; v.dauer = ton.dauer;
      stimme = vtStimme(ton, datei).catch(() => null);  // misst im Gerät, während Gemini mitschreibt
    } else if (!f.titel.value.trim()) v.titel = await ytTitel(yt) || v.titel;
    job.hinweis = ue('Transkribiert …', 'Transcribing …');
    let r;
    try { r = await vtHoeren(teile, job, v.dauer); }
    catch (e) { throw yt ? new Error(ue(`Google konnte das Video nicht öffnen (${e.message}). Nicht gelistete und private Videos gehen nicht: stell es kurz auf Öffentlich oder wähl die Datei direkt.`, `Google could not open the video (${e.message}). Unlisted and private videos do not work: set it to public for a moment or choose the file directly.`)) : e; }
    v.zeilen = r.zeilen; v.kosten = r.preis; v.stimme = await stimme;
    if (!v.zeilen.length) throw new Error(ue('In der Aufnahme war keine Sprache zu erkennen.', 'No speech could be recognised in the recording.'));
    v.dauer ||= v.zeilen.at(-1).t + 3;  // YouTube: die Länge kennt erst das Transkript
    form.reset();  // vor dem Speichern: Scheitert das, soll niemand dieselbe Aufnahme noch einmal schicken
    job.hinweis = ue('Speichert das Transkript …', 'Saving the transcript …');
    await vtSpeichern(v);  // danach kommt die Selbstreflexion, die Analyse startet erst mit ihr
  });
}

const vtBewerten = (v, kontext, reflexion, inhalt, massstab, ziel, partnerships = []) => vtLauf(v.id, async job => {
  Object.assign(v, { kontext, reflexion, inhalt, massstab, ziel, partnerships });
  await vtAnalysieren(v, job);
  job.hinweis = ue('Speichert die Analyse …', 'Saving the analysis …');
  await vtSpeichern(v);
  delete VT.refl[v.id];  // neues Formular mit den gespeicherten Antworten
});

async function vtLoeschen(v) {
  if (!confirm(ue(`„${v.titel}“ mit Transkript und Analyse löschen?`, `Delete "${v.titel}" with transcript and analysis?`))) return;
  try {
    const pfad = `vortraege/${v.id}.json`;
    await nacheinander(async () => {
      const sha = VT.sha[v.id] || (await gh(pfad, { roh: false }))?.sha;  // ohne sha: vielleicht doch gespeichert, nur die Antwort kam nicht an
      if (sha) await gh(pfad, { method: 'DELETE', roh: false, body: { message: `Vortrag gelöscht: ${v.titel}`, sha } });
    });
    if (VT.fehler?.id === v.id) VT.fehler = null;
    delete VT.alle[v.id]; delete VT.sha[v.id]; VT.ungesichert.delete(v.id); delete CHATS[`vortrag-chat:${v.id}`]; merk(`vortrag-chat:${v.id}`, null);
    location.hash = '#/vortrag';
  } catch (e) { status(e.message, true); }
}

// Schwebender Spieler: springt zur Stelle, ohne dass man den Platz in der Liste verliert
function vtSpielen(id, t) {
  let box = $('vt-spieler');
  if (!box) {
    box = el('div', { id: 'vt-spieler', class: 'vt-spieler' }, el('video', { controls: true, playsinline: true }),
      el('button', { type: 'button', class: 'knopf', onclick: () => { box.querySelector('video').pause(); box.hidden = true; } }, ue('Schließen', 'Close')));
    document.body.append(box);
  }
  const video = box.querySelector('video'), url = VT.urls[id] ??= URL.createObjectURL(VT.dateien[id]);
  if (video.src !== url) video.src = url;
  box.hidden = false;
  const los = () => { video.currentTime = t; video.play().catch(() => {}); };
  if (video.readyState < 1) video.addEventListener('loadedmetadata', los, { once: true }); else los();
}

const vtKontext = v => `Du bist Präsentations- und Sprachcoach. Beantworte Rückfragen zu diesem Vortrag und seiner Analyse knapp, konkret und ${EN ? 'auf Englisch' : 'auf Deutsch'}; Formulierungsvorschläge in der Sprache des Vortrags. Stütze dich auf Transkript und Analyse.${v.inhalt ? '' : ' Inhalt, Logik der Argumente und Belege beurteilst du nur, wenn die Person ausdrücklich danach fragt.'}
Maßstab: ${v.analyse?.massstab === 'buehne' ? 'Vortrag vor Publikum' : `Präsentation im Sprachunterricht, gemessen am Zielniveau ${v.analyse?.ziel || 'B2'}`}. Fragt die Person, wie sie die nächste GER-Stufe erreicht, antworte mit konkreten Formulierungen aus ihrem Vortrag (vorher → nachher).

Anlass und Vorgaben: ${v.kontext || 'nicht angegeben'}
${vtStimmeText(v.stimme, vtZahlen(v))}

=== ANALYSE ===
${JSON.stringify(v.analyse)}

=== TRANSKRIPT ===
${vtText(v)}`;

async function vortragZeigen(id) {
  const s = $('vortrag');
  if (!VT.geladen) {
    s.replaceChildren(el('p', { class: 'leer' }, ue('Lade deine Vorträge …', 'Loading your talks …')));
    try { await vtLaden(); } catch (e) { return s.replaceChildren(...ladeFehler(e, () => vortragZeigen(id))); }
    if (s.hidden || location.hash.split('/')[2] !== id) return;
  }
  const v = id && VT.alle[id], feld = document.activeElement;
  if (id && !v) return location.replace('#/vortrag');  // gelöscht, etwa über „Zurück“
  s.replaceChildren(...(v ? vtSeite(v) : vtUebersicht()).flat().filter(Boolean));
  if (feld !== document.activeElement && s.contains(feld)) feld.focus({ preventScroll: true });  // dieselben Formulare: Der Cursor bleibt, wo er war
  if (v) document.title = `${v.titel} – Lernhelfer`;
}

function vtFormular() {
  if (VT.form) return VT.form;
  const name = el('span', { class: 'meta', role: 'status' }), opt = text => el('span', { class: 'opt' }, text);
  const datei = el('input', { type: 'file', name: 'datei', id: 'vt-datei', class: 'sr', accept: 'video/*,audio/*,.mov,.mp4,.m4a,.mp3,.wav', onchange: () => da() });
  const wahl = el('label', { for: 'vt-datei', class: 'knopf voll' }, ue('Video oder Aufnahme wählen', 'Choose video or recording'));
  const youtube = el('input', { name: 'youtube', type: 'url', inputmode: 'url', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'https://www.youtube.com/watch?v=…', oninput: () => da() });
  const los = el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll' }, ue('Transkript erstellen', 'Create transcript')),
    el('span', { class: 'meta' }, ue('Erst das Transkript (1 bis 3 Minuten), dann deine Selbstreflexion, dann die Analyse.', 'First the transcript (1 to 3 minutes), then your self-reflection, then the analysis.') + (SERVER ? '' : ue(' Kosten: etwa 1 Cent pro Minute Vortrag plus ein paar Cent für die Analyse.', ' Cost: about 1 cent per minute of talk plus a few cents for the analysis.'))));
  const da = () => {  // der zweite Knopf kommt erst, wenn es etwas zu schicken gibt
    const d = datei.files[0];
    name.textContent = d ? `${d.name} · ${Math.max(1, Math.round(d.size / 1e6)).toLocaleString('de-AT')} MB` : '';
    los.hidden = !d && !youtube.value.trim();
    wahl.classList.toggle('voll', los.hidden);
  };
  VT.form = el('form', { class: 'vt-form', novalidate: true, onreset: () => setTimeout(da), onsubmit: e => { e.preventDefault(); vtStart(e.target); } },
    el('div', { class: 'vt-wahl' }, datei, wahl, name), los,
    el('p', { class: 'klein' }, ue('Das Video bleibt auf deinem Gerät. An die KI gehen nur die Tonspur und ein paar Standbilder für Auftreten und Folien.', 'The video stays on your device. Only the audio track and a few stills for delivery and slides go to the AI.')),
    el('details', { class: 'quellen vt-mehrdazu' }, el('summary', {}, ue('YouTube-Link, Titel oder Anlass angeben', 'Add YouTube link, title or occasion')),
      el('label', { class: 'feld' }, el('span', {}, ue('YouTube-Link statt Datei ', 'YouTube link instead of a file '), opt(ue('nur öffentliche Videos', 'public videos only'))), youtube),
      el('label', { class: 'feld' }, ue('Titel', 'Title'), el('input', { name: 'titel', type: 'text', autocomplete: 'off', placeholder: ue('z. B. Marketing-Präsentation im PS', 'e.g. Marketing presentation in class') })),
      el('label', { class: 'feld' }, ue('Anlass und Vorgaben', 'Occasion and requirements'),
        el('textarea', { name: 'kontext', rows: 3, placeholder: ue('z. B. Englisch-Präsentation im PS, 5 Minuten, Thema Marketing-Mix. Bewertet werden Aufbau, Sprache und Auftreten.', 'e.g. English presentation in class, 5 minutes, topic marketing mix. Assessed: structure, language and delivery.') }))));
  da();
  return VT.form;
}

function vtUebersicht() {  // der untere Teil der Seite „Vortrag“, darüber entstehen die Folien (praesZeigen)
  const liste = Object.values(VT.alle).sort((a, b) => b.id.localeCompare(a.id)), fehler = VT.fehler && !VT.alle[VT.fehler.id] && VT.fehler.text;
  return [
    el('section', { class: 'schritt vt-neu', 'aria-labelledby': 'vt-neu-k' }, el('h2', { id: 'vt-neu-k' }, ue('Vortrag proben', 'Rehearse your talk')),
      el('p', { class: 'klein' }, ue('Nimm dich beim Üben mit dem Handy auf, als Video oder nur mit Ton, und wähl die Datei hier aus. Du bekommst jedes „äh“, deine Fehler mit Zeitstempel, eine Note und die wichtigsten Tipps.', 'Record yourself on your phone while practising, as video or just audio, and choose the file here. You get every uh, your mistakes with timestamps, a grade and the most important tips.')),
      VT.job ? [presse('vortrag', VT.job), !VT.alle[VT.job.id] && vtVorab(VT.job.id)] : vtFormular(), fehler && el('p', { class: 'fehlertext', role: 'alert' }, fehler)),
    liste.length > 0 && el('section', { class: 'block' }, el('h2', {}, ue('Deine Proben', 'Your rehearsals')),
      el('ul', { class: 'testzeilen' }, liste.map(v => el('li', { class: 'testzeile' }, el('b', {}, kurz(v.datum)),
        el('div', {}, el('a', { href: `#/vortrag/${v.id}` }, v.titel), el('span', { class: 'ort' }, [mmss(v.dauer) + ' min', v.analyse?.sprache].filter(Boolean).join(' · '))),
        el('span', { class: 'wann' }, VT.ungesichert.has(v.id) ? el('span', { class: 'pille warn' }, ue('nicht gespeichert', 'not saved')) : v.analyse ? el('span', { class: 'pille' }, ue('Note ', 'Grade ') + v.analyse.note) : el('span', { class: 'pille warn' }, ue('ohne Analyse', 'not analysed'))))))),
    el('div', { class: 'vt-fuss' }, vtGrundlage(null), Object.assign(sprachKnopf(), { className: 'bl-textknopf', textContent: EN ? 'Diese Seite auf Deutsch' : 'Show this page in English' }))];
}

// Während das Transkript entsteht: das Video schon einmal ansehen, gleich danach kommt die Selbstreflexion
const vtVorab = id => VT.dateien[id] && el('div', { class: 'knopfreihe' },
  el('button', { class: 'knopf', type: 'button', onclick: () => vtSpielen(id, 0) }, ue('Video schon mal ansehen', 'Watch the video now')), el('span', { class: 'meta' }, ue('Danach kommt deine Selbstreflexion.', 'Your self-reflection comes next.')));

const vtAnsehen = v => {
  const yt = v.quelle?.art === 'youtube' && v.quelle.url;
  return VT.dateien[v.id] ? el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', onclick: () => vtSpielen(v.id, 0) }, ue('Video ansehen', 'Watch video')))
    : yt ? el('div', { class: 'knopfreihe' }, el('a', { class: 'knopf', href: yt, target: '_blank', rel: 'noopener' }, ue('Video auf YouTube ansehen', 'Watch video on YouTube')))
    : el('p', { class: 'meta' }, ue('Das Video ist auf diesem Gerät nicht verbunden: oben „Video verbinden“ wählen oder es in der Fotos-App ansehen.', 'The video is not connected on this device: choose "Connect video" above or watch it in your photos app.'));
};

// Selbstreflexion: erst selbst einschätzen, dann prüft die KI jeden Punkt mit Begründung
const VT_REFL = [['gut', 'Was war gut?', 'z. B. Der Einstieg mit der Frage ans Publikum hat funktioniert.'],
  ['schlecht', 'Was war nicht so gut?', 'z. B. In der Mitte habe ich oft „ähm“ gesagt und zu schnell gesprochen.'],
  ['besser', 'Was willst du beim nächsten Mal anders machen?', 'z. B. Langsamer sprechen und vor jedem neuen Teil kurz Pause machen.']];

const VT_REFL_EN = [['gut', 'What went well?', 'e.g. Opening with a question to the audience worked.'],
  ['schlecht', 'What did not go so well?', 'e.g. In the middle I often said "um" and spoke too fast.'],
  ['besser', 'What do you want to do differently next time?', 'e.g. Speak more slowly and pause briefly before each new part.']];

const vtRefl = () => EN ? VT_REFL_EN : VT_REFL;

const VT_URTEIL = { stimmt: ['Stimmt', 'ok', 'Correct'], teilweise: ['Teilweise', 'warn', 'Partly'], 'stimmt nicht': ['Stimmt nicht', 'fehler', 'Not correct'] };

const VT_FELD = { gut: ['Du: Das war gut', 'You: this went well'], schlecht: ['Du: Nicht so gut', 'You: not so good'], besser: ['Dein Vorsatz', 'Your resolution'] };

function vtReflexionTeil(v) {
  return el('section', { class: 'schritt vt-reflexion', 'aria-labelledby': `vt-refl-k-${v.id}` },
    el('h2', { id: `vt-refl-k-${v.id}` }, v.analyse ? ue('Reflexion und neu bewerten', 'Reflection and re-rating') : ue('Erst du: Wie lief dein Vortrag?', 'You first: how did your talk go?')),
    el('p', { class: 'klein' }, ue('Freiwillig, überspringen kannst du es unten. Schau dir dein Video noch einmal ganz an, mit Ton und am Stück. Schreib dann auf, was dir selbst auffällt, in Stichpunkten oder ganzen Sätzen. Die KI geht danach jeden deiner Punkte durch: stimmt, teilweise oder stimmt nicht, immer mit Begründung.', 'Watch your video once more in full, with sound and in one go. Then write down what you notice yourself, in bullet points or full sentences. The AI then goes through each of your points: correct, partly or not correct, always with reasons.')),
    vtAnsehen(v), VT.refl[v.id] ??= vtReflexionForm(v));
}

function vtReflexionForm(v) {
  const meldungP = el('p', { class: 'fehlertext', role: 'alert', hidden: true });
  const ziel = el('label', { class: 'feld', hidden: v.massstab === 'buehne' }, el('span', {}, ue('Zielniveau der Lehrveranstaltung ', 'Target level of the course '), el('span', { class: 'opt' }, ue('Note und Punkte messen daran', 'grade and points are measured against it'))),
    el('select', { name: 'ziel' }, [['', ue('Weiß ich nicht: B2 (Matura-Niveau), außer es steht in den Vorgaben', "Don't know: B2 (school-leaving level), unless stated in the requirements")], ['B1', 'B1'], ['B2', 'B2'], ['C1', 'C1'], ['C2', 'C2']]
      .map(([w, t]) => el('option', { value: w, selected: (v.ziel || '') === w }, t))));
  const form = el('form', { class: 'vt-reflexion-form', novalidate: true, oninput: () => { meldungP.hidden = true; }, onsubmit: e => { e.preventDefault(); los(true); } },
    vtRefl().map(([k, frage, bsp]) => el('label', { class: 'feld' }, el('span', {}, frage), el('textarea', { name: k, rows: 3, placeholder: bsp }, v.reflexion?.[k] || ''))),
    el('details', { class: 'quellen vt-mehrdazu' }, el('summary', {}, ue('Einstellen, wonach bewertet wird', 'Set what it is rated on')),
    el('label', { class: 'feld' }, el('span', {}, ue('Anlass und Vorgaben ', 'Occasion and requirements '), el('span', { class: 'opt' }, 'optional')),
      el('textarea', { name: 'kontext', rows: 2, placeholder: ue('z. B. Englisch-Präsentation, 5 Minuten, Thema Marketing-Mix.', 'e.g. English presentation, 5 minutes, topic marketing mix.') }, v.kontext || '')),
    el('fieldset', { class: 'vt-massstab' }, el('legend', {}, ue('Bewerten als', 'Rate as')),
      Object.entries(VT_MASSSTAB).map(([k, m]) => el('label', { class: 'haken' },
        el('input', { type: 'radio', name: 'massstab', value: k, checked: (v.massstab || 'kurs') === k, onchange: () => { ziel.hidden = k !== 'kurs'; } }), EN ? m.en[1] : m.lang))),
    ziel,
    wpSichtbar() && [el('label', { class: 'feld' }, el('span', {}, 'Word Partnerships ', el('span', { class: 'opt' }, ue('optional, eine pro Zeile', 'optional, one per line'))),
      el('textarea', { name: 'partnerships', rows: 3, lang: 'en', spellcheck: 'false', autocapitalize: 'off', placeholder: 'devolve into an argument\nraise awareness\n…' }, (v.partnerships || []).join('\n') || merk('wp.woerter') || '')),
    el('p', { class: 'meta' }, ue('Für Word Power: Die Analyse zeigt, welche du eingebaut hast, und für die fehlenden die Stelle in deinem Vortrag, an der sie am besten gepasst hätten.',
      'For Word Power: the analysis shows which ones you used and, for the missing ones, the place in your talk where they would have fitted best.'))],
    el('label', { class: 'haken' }, el('input', { type: 'checkbox', name: 'inhalt', checked: !!v.inhalt }), ue('Auch den Inhalt prüfen: Logik der Argumente, Belege und Beispiele', 'Also check the content: logic of the arguments, evidence and examples')),
    el('p', { class: 'meta' }, ue('Ohne Haken geht es nur um Sprache und Vortragsweise: Grammatik, Wortwahl, Füllwörter, Tempo und Aufbau.', 'Unticked, it is only about language and delivery: grammar, word choice, fillers, pace and structure.'))),
    meldungP,
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll' }, v.analyse ? ue('Mit Reflexion neu bewerten', 'Re-rate with reflection') : ue('Reflexion abschicken und analysieren', 'Submit reflection and analyse')),
      el('button', { class: 'knopf', type: 'button', onclick: () => vtUeberspringen(() => los(false), () => form.elements.gut.focus()) }, ue('Reflexion überspringen', 'Skip reflection'))),
    el('p', { class: 'meta' }, v.analyse ? ue('Das Transkript bleibt, nur die Bewertung wird neu geschrieben.', 'The transcript stays, only the rating is rewritten.') : ue('Die Analyse dauert danach 1 bis 2 Minuten.', 'The analysis then takes 1 to 2 minutes.')));
  function los(mit) {
    if (VT.job) return Object.assign(meldungP, { textContent: ue('Gerade läuft noch eine andere Analyse. Was du geschrieben hast, bleibt stehen: Schick es ab, sobald sie fertig ist.', 'Another analysis is still running. What you wrote stays here: submit it once that one is done.'), hidden: false });
    const f = form.elements, r = Object.fromEntries(VT_REFL.map(([k]) => [k, f[k].value.trim()]));
    if (mit && !Object.values(r).some(Boolean)) { Object.assign(meldungP, { textContent: ue('Schreib mindestens einen Punkt, oder überspring die Reflexion.', 'Write at least one point, or skip the reflection.'), hidden: false }); return f.gut.focus(); }
    meldungP.hidden = true;
    vtBewerten(v, f.kontext.value.trim(), mit ? r : null, f.inhalt.checked, f.massstab.value || 'kurs', f.massstab.value === 'buehne' ? '' : f.ziel.value,
      !f.partnerships ? v.partnerships : f.partnerships.value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 20));
  }
  return form;
}

function vtUeberspringen(ohne, doch) {  // erst nachfragen und kurz sagen, was Selbstreflexion bringt
  const d = $('meldung');
  d.replaceChildren(el('div', { class: 'innen' },
    el('h2', { id: 'm-titel' }, ue('Reflexion wirklich überspringen?', 'Really skip the reflection?')),
    el('p', { class: 'klein' }, ue('Die Analyse geht auch ohne. Aber die paar Minuten lohnen sich:', 'The analysis works without it. But those few minutes are worth it:')),
    el('ul', { class: 'vt-warum' },
      el('li', {}, el('b', {}, ue('Du lernst, dich selbst einzuschätzen. ', 'You learn to assess yourself. ')), ue('In der Prüfung und später im Job sagt dir niemand sofort, wie es war. Wer sich realistisch einschätzt, weiß selbst, woran es zu arbeiten gilt.', 'In the exam and later at work nobody tells you right away how it went. If you can judge yourself realistically, you know what to work on.')),
      el('li', {}, el('b', {}, ue('Das Feedback wirkt stärker. ', 'The feedback has more impact. ')), ue('Du siehst genau, wo du richtig liegst und wo du dich unter- oder überschätzt, statt nur eine Liste zu lesen.', 'You see exactly where you are right and where you under- or overestimate yourself, instead of just reading a list.')),
      el('li', {}, el('b', {}, ue('Es bleibt besser hängen. ', 'It sticks better. ')), ue('Was du selbst bemerkst, merkst du dir länger als das, was man dir sagt.', 'What you notice yourself, you remember longer than what you are told.')),
      el('li', {}, el('b', {}, ue('Nur mit Reflexion: ', 'Only with reflection: ')), ue('Die KI geht jeden deiner Punkte durch, sagt „stimmt“ oder „stimmt nicht“ und begründet es.', 'The AI goes through each of your points, says "correct" or "not correct" and explains why.'))),
    el('p', { class: 'meta' }, ue('Selbsteinschätzung ist eines der sieben Prinzipien guten Feedbacks (Nicol & Macfarlane-Dick, 2006).', 'Self-assessment is one of the seven principles of good feedback (Nicol & Macfarlane-Dick, 2006).')),
    el('div', { class: 'knopfreihe' },
      el('button', { class: 'knopf', type: 'button', onclick: () => { d.close(); ohne(); } }, ue('Ohne Reflexion analysieren', 'Analyse without reflection')),
      el('button', { class: 'knopf voll', type: 'button', autofocus: true, onclick: () => { d.close(); doch(); } }, ue('Doch reflektieren', 'Reflect after all')))));
  d.showModal();
}

// Wie weit innerhalb der Stufe: in Worten und als Leiter, die nächste Stufe gestrichelt und so weit gefüllt, wie der Vortrag schon ist
const vtStand = (n, i) => n == null ? '' : n < 34 ? ue('knapp erreicht', 'just reached') : n < 67 ? ue('sicher erreicht', 'solidly reached') : i < 5 ? ue('nahe an ', 'close to ') + GER_STUFEN[i + 1] : ue('souverän', 'confident');

const vtLeiter = (i, stand, gross) => el('ol', { class: `vt-leiter${gross ? ' gross' : ''}`, 'aria-hidden': 'true' }, GER_STUFEN.map((x, j) => el('li', { 'data-an': String(j <= i), 'data-hier': String(j === i),
  'data-weg': j === i + 1 && stand != null ? 'true' : null, style: j === i + 1 && stand != null ? `--weg: ${stand}%` : null }, x)));

// Fortschritt zur nächsten Stufe als deutlicher Balken mit Zahl (stand: 0 = gerade erreicht, 100 = an der nächsten)
const vtWeg = (i, stand) => stand != null && i >= 0 && el('div', { class: 'vt-weg' },
  el('div', { class: 'vt-weg-text' }, el('span', {}, GER_STUFEN[i]),
    el('b', {}, i < 5 ? ue(`${stand} % des Wegs zu ${GER_STUFEN[i + 1]}`, `${stand}% of the way to ${GER_STUFEN[i + 1]}`) : ue(`${stand} % souverän`, `${stand}% confident`)),
    el('span', {}, i < 5 ? GER_STUFEN[i + 1] : '')),
  el('div', { class: 'vt-weg-balken', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': stand,
    'aria-label': i < 5 ? ue(`Fortschritt von ${GER_STUFEN[i]} zu ${GER_STUFEN[i + 1]}`, `Progress from ${GER_STUFEN[i]} to ${GER_STUFEN[i + 1]}`) : 'C2' }, el('span', { style: `width:${stand}%` })));

// Was die KI bekommt und wonach sie misst, zum Nachlesen und Herzeigen; die erreichte Stufe ist markiert
function vtGrundlage(a) {
  const massstaebe = a?.massstab ? [a.massstab] : Object.keys(VT_MASSSTAB);
  return el('details', { class: 'quellen vt-grundlage' }, el('summary', {}, ue('Bewertungsgrundlage: Kriterien und Quellen', 'Assessment basis: criteria and sources')),
    el('p', {}, ue('Die KI bewertet nicht nach eigenem Ermessen: Sie bekommt mit jedem Vortrag diese Kriterien und muss jede Einstufung mit Stellen aus dem Vortrag belegen. Die Deskriptoren stehen hier kurz in eigenen Worten; den Wortlaut haben die Quellen.', 'The AI does not judge at its own discretion: with every talk it receives these criteria and has to back up every rating with passages from the talk. The descriptors are summarised here in our own words; the sources have the original wording.')),
    el('h3', {}, ue('Sprache: Gemeinsamer Europäischer Referenzrahmen (GER)', 'Language: Common European Framework of Reference (CEFR)')),
    EN ? el('p', {}, 'How the AI rates: for each scale, the level whose description fits best overall applies; a level is reached when it mostly applies, not only when every sentence is perfect. Single slips do not lower a level, only mistakes that recur or get in the way of understanding. '
      + 'A word-for-word transcript makes any freely spoken talk look bumpier, even for native speakers; uh and self-corrections therefore do not count against a higher level. C1 does not mean error-free, C2 does not mean perfect. '
      + 'On top of that you see where you are within the level: just reached, solidly reached or already close to the next one, and what exactly is missing for the next one.') : el('p', {}, 'So stuft die KI ein: Je Skala gilt die Stufe, deren Beschreibung insgesamt am besten passt; erreicht ist sie, wenn sie überwiegend zutrifft, nicht erst, wenn jeder Satz sitzt. Einzelne Versprecher senken keine Stufe, nur Fehler, die sich wiederholen oder das Verstehen stören. '
      + 'Ein wortwörtliches Transkript lässt jeden frei gesprochenen Vortrag holpriger aussehen, auch bei Muttersprachlern; äh und Selbstkorrekturen zählen darum nicht gegen ein höheres Niveau. C1 heißt nicht fehlerfrei, C2 nicht perfekt. '
      + 'Dazu kommt, wo du innerhalb der Stufe stehst: knapp erreicht, sicher erreicht oder schon nahe an der nächsten, und was für die nächste konkret fehlt.'),
    GER.map(g => {
      const hier = a?.ger?.skalen.find(x => x.name === g.name)?.niveau;
      return [el('h4', {}, EN ? g.en : `${g.name} (${g.en})`), el('dl', {}, g.stufen.map((t, i) => {
        const k = GER_STUFEN[i] === hier ? 'hier' : null;
        return [el('dt', { class: k }, GER_STUFEN[i]), el('dd', { class: k }, EN ? GER_EN[g.en][i] : t, k && ue(' ← dein Vortrag', ' ← your talk'))];
      }))];
    }),
    el('p', {}, ue('Interaktion entfällt, weil ein Vortrag ein Monolog ist. Aussprache bewertet die App nicht: Die Analyse liest das Transkript, und die Messung aus der Tonspur erfasst Tonhöhe, Lautstärke und Pausen, aber keine Laute.', 'Interaction is left out because a talk is a monologue. The app does not rate pronunciation: the analysis reads the transcript, and the measurement from the audio track captures pitch, volume and pauses, but not sounds.')),
    el('h3', {}, ue('Stimme: Messung aus der Tonspur', 'Voice: measured from the audio track')),
    el('p', {}, ue('Die App rechnet im Gerät, ohne KI: alle 20 Millisekunden Lautstärke und Tonhöhe (YIN-Verfahren nach de Cheveigné und Kawahara, 2002). Pause heißt mindestens 0,25 Sekunden still, wie in der Forschung zur Sprechflüssigkeit üblich. Die Tonhöhen-Schwankung ist die Standardabweichung in Halbtönen um deine eigene Stimmlage, darum ist sie für hohe und tiefe Stimmen vergleichbar.',
      'The app calculates on your device, without AI: volume and pitch every 20 milliseconds (YIN method after de Cheveigné and Kawahara, 2002). A pause means at least 0.25 seconds of silence, as is usual in fluency research. Pitch variation is the standard deviation in semitones around your own pitch, so it is comparable for high and low voices.')),
    el('h3', {}, ue('Spannung und Wirkung', 'Engagement')),
    el('dl', {}, VT_WIRKUNG.map(([n, en, t, , tEn]) => [el('dt', {}, EN ? en : n), el('dd', {}, EN ? tEn : t)])),
    el('p', {}, ue('Diese Einschätzung zählt nicht zur Note.', 'This assessment is not part of the grade.')),
    massstaebe.map(m => [el('h3', {}, EN ? `${VT_MASSSTAB[m].en[0]}: ${VT_MASSSTAB[m].en[2]}` : `${VT_MASSSTAB[m].name}: ${VT_MASSSTAB[m].grundlage}`),
      el('dl', {}, VT_MASSSTAB[m].kriterien.map(([n, en, t, inhalt]) => [el('dt', {}, EN ? en : n), el('dd', {}, EN ? KRIT_EN[en] : `${t} (${en})`, inhalt && ue(' Nur mit Inhaltsprüfung.', ' Only with content check.'))]))]),
    el('h3', {}, ue('Von den Punkten zur Note', 'From points to grade')),
    EN ? el('p', {}, `Each criterion gets 0 to 10 points${massstaebe.includes('kurs') ? ', in a language class measured against the target level (B2 if none is given): 8 to 9 means the target level is solidly reached, 10 clearly above it' : ''}. `
      + 'The points out of 100 are the average times ten, and the grade follows from them (Austrian scale): from 88 Excellent (1), from 75 Good (2), from 63 Satisfactory (3), from 50 Sufficient (4), below that Insufficient (5).') : el('p', {}, `Jedes Kriterium bekommt 0 bis 10 Punkte${massstaebe.includes('kurs') ? ', im Sprachunterricht gemessen am Zielniveau (ohne Angabe B2): 8 bis 9 heißt Zielniveau sicher erreicht, 10 deutlich darüber' : ''}. `
      + 'Die Punkte von 100 sind der Durchschnitt mal zehn, die Note folgt daraus: ab 88 Sehr gut, ab 75 Gut, ab 63 Befriedigend, ab 50 Genügend, darunter Nicht genügend.'),
    el('h3', {}, ue('Quellen', 'Sources')),
    el('ul', {}, VT_QUELLEN.map(([text, url]) => el('li', {}, text, url && [' ', el('a', { href: url, target: '_blank', rel: 'noopener' }, url.replace(/^https:\/\/(www\.)?/, '').split('/')[0])]))));
}

function vtSeite(v) {
  const a = v.analyse, z = vtZahlen(v), job = VT.job?.id === v.id && VT.job, fehler = VT.fehler?.id === v.id && VT.fehler.text, offen = !VT.job && VT.ungesichert.has(v.id);
  const stand = [job && presse('vortrag', job),
    (fehler || offen) && el('p', { class: 'fehlertext', role: 'alert' }, [offen && ue('Fertig, aber noch nicht gespeichert.', 'Done, but not saved yet.'), fehler].filter(Boolean).join(' ')),
    offen && el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', type: 'button', onclick: () => vtLauf(v.id, async job => { job.hinweis = ue('Speichert …', 'Saving …'); await vtSpeichern(v); }) }, ue('Nochmal speichern', 'Save again')))];
  const yt = v.quelle?.art === 'youtube' && v.quelle.url, datei = VT.dateien[v.id];
  const springe = t => {
    if (datei) return vtSpielen(v.id, t);
    const zeile = [...document.querySelectorAll('.vt-transkript li')].findLast(li => +li.dataset.t <= t + 0.5);
    if (!zeile) return;
    zeile.closest('details')?.setAttribute('open', '');
    zeile.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    zeile.classList.remove('blitz'); void zeile.offsetWidth; zeile.classList.add('blitz');
  };
  const zeit = t => yt ? el('a', { class: 'vt-zeit', href: `${yt}&t=${Math.floor(t)}s`, target: '_blank', rel: 'noopener', title: ue('Auf YouTube an dieser Stelle', 'On YouTube at this point') }, mmss(t))
    : el('button', { type: 'button', class: 'vt-zeit', title: datei ? ue('An dieser Stelle abspielen', 'Play from here') : ue('Im Transkript zeigen', 'Show in transcript'), onclick: () => springe(t) }, mmss(t));
  const verbinden = el('input', { type: 'file', id: 'vt-wieder', class: 'sr', accept: 'video/*,audio/*', onchange: e => { if (e.target.files[0]) { VT.dateien[v.id] = e.target.files[0]; delete VT.urls[v.id]; delete VT.bilder[v.id]; zeichne(); } } });
  const kopf = el('header', { class: 'ausgabe-kopf vt-kopf' },
    el('div', {}, el('div', { class: 'titel-zeile' }, glyph('Vortrag'), el('h1', {}, v.titel)),
      a?.thema && el('p', { class: 'schlagzeile' }, a.thema),
      el('p', { class: 'unterzeile' }, el('span', {}, new Date(v.datum + 'T12:00').toLocaleDateString(EN ? 'en-GB' : 'de-AT', { weekday: 'long', day: 'numeric', month: 'long' })), el('span', {}, `${mmss(v.dauer)} min`),
        a?.sprache && el('span', {}, a.sprache), !SERVER && v.kosten > 0 && el('span', {}, ue('Kosten ', 'Cost ') + geld(v.kosten)))),
    el('div', { class: 'kopf-aktionen' },
      sprachKnopf(),
      datei ? el('button', { class: 'knopf', type: 'button', onclick: () => vtSpielen(v.id, 0) }, ue('Abspielen', 'Play'))
        : yt ? el('a', { class: 'knopf', href: yt, target: '_blank', rel: 'noopener' }, ue('Auf YouTube', 'On YouTube'))
        : [verbinden, el('label', { for: 'vt-wieder', class: 'knopf', title: ue('Dieselbe Datei noch einmal wählen, dann springen die Zeitstempel ins Video', 'Choose the same file again so the timestamps jump into the video') }, ue('Video verbinden', 'Connect video'))]));
  const loeschen = el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', disabled: !!VT.job, onclick: () => vtLoeschen(v) }, ue('Vortrag löschen', 'Delete talk')));  // unten: Oben steht, was man oft braucht
  if (!a) return [el('a', { class: 'zurueck', href: '#/vortrag' }, ue('Alle Vorträge', 'All talks')), kopf, stand,
    !job && vtReflexionTeil(v), vtTranskript(v, z, null, zeit), loeschen];

  const zahl = (wert, name, hinweis) => el('div', { class: 'vt-zahl' }, el('b', {}, wert), el('span', {}, name), hinweis && el('span', { class: 'meta' }, hinweis));
  const [tMin, tMax] = VT_SPRACHEN[z.sp].tempo, laute = lautName(z.sp);
  const fw = [...Object.entries(z.laute).map(([wort, anzahl]) => ({ wort, anzahl })), ...a.fuellwoerter].sort((x, y) => y.anzahl - x.anzahl);
  const fwSumme = a.fuellwoerter.reduce((s, f) => s + (+f.anzahl || 0), 0);
  const zaehle = art => a.befunde.filter(b => b.art === art).length;
  const max = Math.max(1, ...z.proMinute), spitze = z.proMinute.indexOf(Math.max(...z.proMinute)), kurve = vtKurve(v.stimme);
  if (VT.filter !== 'alle' && !zaehle(VT.filter)) VT.filter = 'alle';
  const befundListe = el('ol', { class: 'vt-befunde' });
  const filter = ['alle', ...Object.keys(VT_ARTEN).filter(zaehle)].map(k => el('button', { type: 'button', class: 'vt-filter', 'data-art': k, 'aria-pressed': String(VT.filter === k),
    onclick: () => { VT.filter = k; zeigeBefunde(); } }, k === 'alle' ? ue('Alle', 'All') : artName(k), el('span', {}, String(k === 'alle' ? a.befunde.length : zaehle(k)))));
  const zeigeBefunde = () => {
    befundListe.replaceChildren(...a.befunde.filter(b => VT.filter === 'alle' || b.art === VT.filter).map(b => el('li', { class: 'vt-befund', 'data-art': b.art },
      el('div', { class: 'vt-b-kopf' }, zeit(vtSek(b.zeit)), el('span', { class: 'vt-art' }, artName(b.art))),
      el('p', { class: 'vt-zitat' }, `„${b.zitat}“`), b.problem && el('p', {}, b.problem),
      b.besser && el('p', { class: 'vt-besser' }, el('b', {}, ue('Besser: ', 'Better: ')), b.besser))));
    filter.forEach(k => k.setAttribute('aria-pressed', String(k.dataset.art === VT.filter)));
  };
  zeigeBefunde();
  const r = a.reflexion, ger = a.ger;
  const kriterien = mitText => el('ul', { class: 'vt-kriterien' }, a.kriterien.map(k => el('li', {},
    el('div', { class: 'vt-k-kopf' }, el('span', {}, krName(k.name)), el('b', {}, `${komma(+k.punkte || 0)}/10`)),
    el('div', { class: 'vt-balken', 'aria-hidden': 'true' }, el('span', { style: `width:${Math.max(0, Math.min(10, +k.punkte || 0)) * 10}%` })),
    mitText && el('p', { class: 'meta' }, k.kommentar))));
  const tipps = (l, ab = 1) => el('ol', { class: 'vt-tipps', start: ab, style: `counter-reset: tipp ${ab - 1}` }, l.map(t => el('li', {}, el('h3', {}, t.titel), t.warum && el('p', {}, t.warum), t.uebung && el('p', { class: 'vt-uebung' }, el('b', {}, ue('Übung: ', 'Exercise: ')), t.uebung))));
  const gg = !ger ? {} : typeof ger.gesamt === 'string' ? { niveau: ger.gesamt } : ger.gesamt || {}, gi = GER_STUFEN.indexOf(gg.niveau);  // ältere Analysen: nur die Stufe
  return [
    el('a', { class: 'zurueck', href: '#/vortrag' }, ue('Alle Vorträge', 'All talks')), kopf,
    stand,
    el('section', { class: 'vt-gesamt', 'aria-label': ue('Gesamtbewertung', 'Overall rating') },
      el('div', { class: 'vt-links' }, el('div', { class: 'vt-note' }, el('span', { class: 'vt-note-zahl', 'data-note': a.note }, a.note),
        el('div', {}, el('b', {}, notenName(a.note)), el('span', { class: 'meta' }, a.punkte + ue(' von 100 Punkten', ' of 100 points') + (SERVER ? ue(' · Einschätzung der KI, keine Note deiner Lehrveranstaltung', ' · AI estimate, not a grade of your course') : '')),
          a.massstab && el('span', { class: 'meta' }, a.massstab === 'kurs' ? ue('Sprachunterricht, gemessen am Zielniveau ', 'Language class, measured against target level ') + a.ziel : ue('Vortrag vor Publikum, gemessen an einem guten Vortrag im ersten Studienjahr', 'Talk to an audience, measured against a good first-year talk')))),
        el('p', { class: 'vt-urteil' }, a.urteil)),
      kriterien(false)),
    a.staerken.length > 0 && el('section', { class: 'block' }, el('h2', {}, ue('Das war gut', 'What went well')), el('ul', { class: 'vt-staerken' }, a.staerken.map(s => el('li', {}, s)))),
    a.tipps.length > 0 && el('section', { class: 'block' }, el('h2', {}, ue('Die wichtigsten Tipps', 'Top tips')), tipps(a.tipps.slice(0, 3)),
      a.tipps.length > 3 && klappe('vt-k-tipps', ue('Weitere Tipps', 'More tips'), String(a.tipps.length - 3), false, tipps(a.tipps.slice(3), 4))),
    r ? el('section', { class: 'block' }, el('h2', {}, ue('Deine Reflexion im Abgleich', 'Your reflection, checked')),
      r.fazit && el('p', { class: 'vt-urteil' }, r.fazit),
      el('ul', { class: 'vt-abgleich' }, r.punkte.map(p => {
        const [wort, art, word] = VT_URTEIL[p.urteil] || VT_URTEIL.teilweise;
        return el('li', {}, el('div', { class: 'vt-b-kopf' }, el('span', { class: 'meta' }, VT_FELD[p.feld]?.[+EN] || ue('Du', 'You')), el('span', { class: `pille ${art}` }, EN ? word : wort)),
          el('p', { class: 'vt-du' }, `„${p.aussage}“`), el('p', {}, p.begruendung));
      })),
      r.uebersehen.length > 0 && [el('h3', {}, ue('Nicht erwähnt, aber wichtig', 'Not mentioned, but important')), el('ul', { class: 'vt-staerken' }, r.uebersehen.map(x => el('li', {}, x)))])
      : el('p', { class: 'meta' }, ue('Ohne Selbstreflexion bewertet. Ganz unten bei „Reflexion nachholen“ kannst du sie ergänzen; die KI prüft dann jeden deiner Punkte.', 'Rated without self-reflection. At the very bottom, under "Add reflection", you can add it; the AI then checks each of your points.')),
    // Zuerst Note, Lob und drei Tipps. Alles Weitere sind zwanzig Bildschirme, die liest man nur, wenn man danach sucht
    el('div', { class: 'zeilen' },
      klappe('vt-k-punkte', ue('Wofür es die Punkte gab', 'How the points add up'), `${a.punkte} / 100`, false, kriterien(true)),
      klappe('vt-k-befunde', ue('Befunde', 'Findings'), String(a.befunde.length), false,
        a.befunde.length ? [el('div', { class: 'vt-filterreihe', role: 'group', 'aria-label': ue('Befunde filtern', 'Filter findings') }, filter), befundListe] : el('p', { class: 'leer' }, ue('Keine Befunde.', 'No findings.'))),
      (ger || a.partnerships?.length > 0) && klappe('vt-k-niveau', ue('Sprachniveau', 'Language level'), gg.niveau || '', false,
        ger && el('section', { class: 'block' },
          el('div', { class: 'vt-ger-kopf' }, el('span', { class: 'vt-ger-stufe' }, gg.niveau || '–'),
            el('div', {}, el('h2', {}, ue('Sprachniveau nach GER', 'Language level (CEFR)')), gg.stand != null && el('p', { class: 'vt-ger-stand' }, vtStand(gg.stand, gi)),
              el('p', { class: 'meta' }, ue('Gemessen an den Deskriptoren des Gemeinsamen Europäischen Referenzrahmens (Europarat), jede Stufe mit Belegen aus deinem Vortrag. Tipp auf eine Skala: alle Stellen aus deinem Vortrag, besser formuliert und warum.', 'Measured against the descriptors of the Common European Framework of Reference (Council of Europe), every level backed up with passages from your talk. Tap a scale: every passage from your talk, said better, and why.')))),
          gg.stand != null && vtLeiter(gi, gg.stand, true), vtWeg(gi, gg.stand),
          gg.warum && el('p', {}, gg.warum),
          gg.naechste?.length > 0 && el('div', { class: 'vt-weiter' }, el('h3', {}, gi < 5 ? ue('So kommst du auf ', 'How to reach ') + GER_STUFEN[gi + 1] : ue('So wird es noch souveräner', 'How to become even more confident')),
            el('ol', {}, gg.naechste.map(x => el('li', {}, x)))),
          el('ul', { class: 'vt-ger-skalen' }, ger.skalen.map(g => el('li', {}, vtSkala(v, g, zeit)))),
          vtGrundlage(a)),
        a.partnerships?.length > 0 && vtPartnerships(v, a, zeit)
      ),
      klappe('vt-k-stimme', ue('Tempo, Stimme und Wirkung', 'Pace, voice and impact'), `${z.tempo} ${ue('Wörter pro Minute', 'words per minute')}`, false,
        el('section', { class: 'vt-zahlen', 'aria-label': 'Kennzahlen' },
          zahl(mmss(v.dauer), ue('Dauer', 'Duration'), null),
          zahl(z.tempo, ue('Wörter pro Minute', 'Words per minute'), z.tempo < tMin ? ue('eher langsam', 'rather slow') : z.tempo > tMax ? ue('eher schnell', 'rather fast') : ue('angenehmes Tempo', 'comfortable pace')),
          zahl(z.aeh, laute, komma(z.aehMin) + ue(' pro Minute', ' per minute')),
          zahl(fwSumme, ue('Füllwörter', 'Filler words'), a.fuellwoerter[0] && ue('am häufigsten „', 'most often "') + a.fuellwoerter.slice().sort((x, y) => y.anzahl - x.anzahl)[0].wort + ue('“', '"')),
          zahl(z.pausen.length, ue('Pausen ab 2 s', 'Pauses of 2 s or more'), z.pausen.length ? ue('längste ', 'longest ') + komma(Math.max(...z.pausen)) + ' s' : null),
          zahl(a.befunde.length, ue('Befunde', 'Findings'), zaehle('grammatik') + ue(' Grammatik', ' grammar') + (v.inhalt ? `, ${zaehle('logik') + zaehle('irrefuehrend')}` + ue(' Logik', ' logic') : `, ${zaehle('wortwahl')}` + ue(' Wortwahl', ' word choice')))),
        vtStimmeTeil(v, z, !!yt),
        a.wirkung?.aspekte.length > 0 && vtWirkung(v, a.wirkung, zeit),
        el('section', { class: 'block' }, el('div', { class: 'block-kopf' }, el('h2', {}, ue('Verlauf', 'Timeline')), el('p', { class: 'meta' }, ue(`Balken: ${laute} pro Minute${kurve ? ' · Linie: Stimmlage, Lücken sind Pausen' : ''} · Striche: Befunde`, `Bars: ${laute} per minute${kurve ? ' · line: pitch, gaps are pauses' : ''} · ticks: findings`))),
          el('p', { class: 'sr' }, z.aeh ? ue(`Die meisten ${laute} in Minute ${spitze + 1}: ${z.proMinute[spitze]}.`, `Most ${laute} in minute ${spitze + 1}: ${z.proMinute[spitze]}.`) : ue('Keine Zögerlaute.', 'No hesitation sounds.')),
          el('div', { class: 'vt-verlauf', 'aria-hidden': 'true' },
            el('div', { class: 'vt-saeulen' }, z.proMinute.map(x => el('span', { style: `height:${Math.round(x / max * 100)}%` }))), kurve,
            el('div', { class: 'vt-spur' }, a.befunde.map(b => el('span', { 'data-art': b.art, style: `left:${Math.min(100, vtSek(b.zeit) / Math.max(v.dauer, 1) * 100).toFixed(2)}%` })))),
          el('div', { class: 'vt-achse meta', 'aria-hidden': 'true' }, el('span', {}, '0:00'), el('span', {}, mmss(v.dauer)))),
        fw.length > 0 && el('section', { class: 'block' }, el('h2', {}, ue('Füllwörter und Laute', 'Filler words and sounds')), el('ul', { class: 'vt-woerter' }, fw.map(f => el('li', {}, el('span', {}, f.wort), el('b', {}, `${f.anzahl}×`)))))
      ),
      klappe('vt-k-text', ue('Alles, was du gesagt hast', 'Everything you said'), mmss(v.dauer), false, vtTranskript(v, z, a, zeit))),
    el('section', { class: 'block' }, el('h2', {}, ue('Rückfragen an den Coach', 'Ask the coach')),
      chat(`vortrag-chat:${v.id}`, () => vtKontext(v), { platzhalter: ue('z. B. Wie formuliere ich den Einstieg stärker?', 'e.g. How can I make my opening stronger?'), einstellung: { ...VT_DENKEN, reasoning: { effort: 'medium' } },
        vorschlaege: EN ? ['Write me a stronger opening.', 'How can I structure the talk better?', 'Which sentences should I rephrase before the next rehearsal?']
          : ['Schreib mir einen stärkeren Einstieg.', 'Wie baue ich den Vortrag besser auf?', 'Welche Sätze sollte ich vor der nächsten Probe umformulieren?'] }), stimmtNicht('Auswertung eines Vortrags', () => v.titel)),
    el('details', { class: 'quellen' }, el('summary', {}, r ? ue('Reflexion ändern und neu bewerten', 'Change reflection and re-rate') : ue('Reflexion nachholen und neu bewerten', 'Add reflection and re-rate')), vtReflexionTeil(v)), loeschen];
}

// Stimmlage als Linie über die ganze Zeit: Mitte ist die eigene übliche Tonhöhe, ±8 Halbtöne nach oben und unten, Lücken sind Pausen
function vtKurve(s) {
  if (!s?.hz || s.kurve.length < 2) return null;
  const mk = (t, a, ...k) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const [x, y] of Object.entries(a)) e.setAttribute(x, y); e.append(...k); return e; };
  let d = '', davor = false;
  s.kurve.forEach((y, i) => { if (y == null) { davor = false; return; } const p = `${i},${-Math.max(-8, Math.min(8, y))}`; d += davor ? `L${p}` : `M${p}h.4`; davor = true; });
  return mk('svg', { class: 'vt-kurve', viewBox: `0 -8 ${s.kurve.length} 16`, preserveAspectRatio: 'none' }, mk('line', { x1: 0, x2: s.kurve.length, y1: 0, y2: 0 }), mk('path', { d }));
}

function vtStimmeTeil(v, z, yt) {
  const s = v.stimme;
  if (!s) return el('p', { class: 'meta' }, yt ? ue('Stimme nicht gemessen: Bei YouTube-Links bekommt die App die Tonspur nicht. Wähl die Datei direkt, dann misst sie Tonhöhe, Lautstärke und Pausen.', 'Voice not measured: with YouTube links the app does not get the audio track. Choose the file directly and it measures pitch, volume and pauses.')
    : ue('Stimme nicht gemessen. Verbinde oben das Video und bewerte neu, dann misst die App auch Tonhöhe, Lautstärke und Pausen.', 'Voice not measured. Connect the video above and re-rate, then the app also measures pitch, volume and pauses.'));
  const zahl = (wert, name, hinweis) => el('div', { class: 'vt-zahl' }, el('b', {}, wert), el('span', {}, name), hinweis && el('span', { class: 'meta' }, hinweis));
  const e = vtProzent(s.enden), art = vtArtikulation(s, z);
  return el('section', { class: 'block' },
    el('div', { class: 'block-kopf' }, el('h2', {}, ue('Stimme und Pausen', 'Voice and pauses')), el('p', { class: 'meta' }, ue('Gemessen aus der Tonspur, ohne KI', 'Measured from the audio track, without AI'))),
    el('div', { class: 'vt-zahlen' },
      s.schwankung != null && zahl(komma(s.schwankung), ue('Melodie in Halbtönen', 'Melody in semitones'), s.schwankung < VT_RICHT.monoton ? ue('eher monoton', 'rather monotone') : s.schwankung > VT_RICHT.lebhaft ? ue('sehr lebhaft', 'very lively') : ue('natürlich', 'natural')),
      e && zahl(`${e.faellt} %`, ue('der Sätze enden fallend', 'of sentences end falling'), e.steigt >= 25 ? ue(`${e.steigt} % steigend: klingt oft unsicher`, `${e.steigt}% rising: often sounds unsure`) : ue(`${e.steigt} % steigend`, `${e.steigt}% rising`)),
      s.laut != null && zahl(`${komma(s.laut)} dB`, ue('Lautstärke-Wechsel', 'volume variation'), s.laut < VT_RICHT.gleichfoermig ? ue('eher gleichförmig', 'rather even') : ue('abwechslungsreich', 'varied')),
      zahl(`${s.sprechanteil} %`, ue('der Zeit gesprochen', 'of the time speaking'), ue(`${komma(vtPausenMin(s))} Pausen pro Minute`, `${komma(vtPausenMin(s))} pauses per minute`)),
      art && zahl(art, ue('Wörter pro Sprechminute', 'words per speaking minute'), ue('Pausen nicht mitgezählt', 'pauses left out')),
      zahl(`${komma(s.laengste)} s`, ue('längste Strecke ohne Pause', 'longest stretch without a pause'), ue(`im Schnitt ${komma(s.strecke)} s`, `${komma(s.strecke)} s on average`))),
    el('p', { class: 'meta' }, ue('Hall, Hintergrundgeräusche oder Musik können die Messung verfälschen. Aussprache misst die App nicht.', 'Echo, background noise or music can distort the measurement. The app does not measure pronunciation.')));
}

const VT_TEILE = { Einleitung: 'Introduction', Hauptteil: 'Main part', Schluss: 'Conclusion' };

function vtWirkung(v, w, zeit) {
  const teile = w.teile.map(t => ({ ...t, s: vtSek(t.von) })).filter(t => VT_TEILE[t.teil] && t.s < v.dauer).sort((x, y) => x.s - y.s);
  const dauer = (t, i) => Math.max(0, (teile[i + 1]?.s ?? v.dauer) - t.s), ort = x => /^\d+:\d\d$/.test(x || '') && zeit(vtSek(x));
  return el('section', { class: 'block' },
    el('div', { class: 'block-kopf' }, el('h2', {}, ue('Spannung und Wirkung', 'Engagement')), el('p', { class: 'meta' }, ue('Wie dein Vortrag Interesse weckt und hält · zählt nicht zur Note', 'How your talk catches and holds interest · not part of the grade'))),
    teile.length > 1 && [el('div', { class: 'vt-teile' }, teile.map((t, i) => el('span', { style: `flex:${Math.max(1, dauer(t, i))}`, title: `${EN ? VT_TEILE[t.teil] : t.teil} ${mmss(dauer(t, i))}` },
      el('b', {}, EN ? VT_TEILE[t.teil] : t.teil), el('span', {}, `${mmss(dauer(t, i))} · ${Math.round(100 * dauer(t, i) / Math.max(1, v.dauer))} %`)))),
      el('p', { class: 'meta' }, ue('Faustregel: Einleitung etwa 10 bis 15 % der Zeit, Schluss 5 bis 10 %.', 'Rule of thumb: introduction about 10 to 15% of the time, conclusion 5 to 10%.'))],
    el('ul', { class: 'vt-abgleich' }, w.aspekte.map(x => {
      const [wort, word, art] = VT_STUFE[x.stufe];
      return el('li', {}, el('div', { class: 'vt-b-kopf' }, el('span', { class: 'vt-name-zeit' }, el('b', {}, EN ? VT_WIRKUNG.find(k => k[0] === x.name)?.[1] || x.name : x.name), ort(x.zeit)), el('span', { class: `pille ${art}` }, EN ? word : wort)),
        x.beleg && el('p', {}, x.beleg), x.tipp && el('p', { class: 'vt-besser' }, el('b', {}, ue('Tipp: ', 'Tip: ')), x.tipp));
    })));
}

// Word Partnerships im Probevideo: welche drin sind (mit Stelle), welche holpern, und wo die fehlenden am natürlichsten gepasst hätten
const VT_WP = { passt: ['eingebaut', 'used well', 'ok'], holprig: ['holprig', 'awkward', 'warn'], falsch: ['falsch benutzt', 'used wrongly', 'fehler'], fehlt: ['fehlt', 'missing', ''] };

function vtPartnerships(v, a, zeit) {
  const P = a.partnerships, drin = P.filter(p => p.status !== 'fehlt').length, soll = 240;
  const hervor = (satz, ausdruck) => { const i = satz.toLowerCase().indexOf(ausdruck.replace(/^to\s+/i, '').toLowerCase()); return i < 0 ? satz : [satz.slice(0, i), el('mark', {}, satz.slice(i, i + ausdruck.replace(/^to\s+/i, '').length)), satz.slice(i + ausdruck.replace(/^to\s+/i, '').length)]; };
  return el('section', { class: 'block vt-wp' },
    el('div', { class: 'block-kopf' }, el('h2', {}, 'Word Partnerships'), el('p', { class: 'meta' }, ue(`${drin} von ${P.length} eingebaut`, `${drin} of ${P.length} used`) + ` · ${mmss(v.dauer)}` + ue(` von 4:00`, ` of 4:00`))),
    Math.abs(v.dauer - soll) > 30 && el('p', { class: 'meta' }, v.dauer < soll ? ue(`Für den Word-Power-Talk (4 Minuten) fehlen noch ${mmss(soll - v.dauer)}.`, `For the Word Power talk (4 minutes) ${mmss(soll - v.dauer)} are still missing.`)
      : ue(`${mmss(v.dauer - soll)} länger als die 4 Minuten für Word Power.`, `${mmss(v.dauer - soll)} longer than the 4 minutes for Word Power.`)),
    el('ul', { class: 'vt-abgleich' }, P.map(p => el('li', {},
      el('div', { class: 'vt-b-kopf' }, el('b', { lang: 'en' }, p.ausdruck), p.zeit && zeit(vtSek(p.zeit)), el('span', { class: `pille ${VT_WP[p.status][2]}` }, VT_WP[p.status][+EN])),
      p.zitat && el('p', { class: 'vt-zitat', lang: 'en' }, '„', hervor(p.zitat, p.ausdruck), '“'),
      p.kommentar && el('p', {}, p.kommentar),
      p.einbau && el('div', { class: 'vt-einbau' }, el('p', { class: 'meta' }, ue('Hätte am besten hier gepasst', 'Would have fitted best here'), p.einbau.zeit && [' · ', zeit(vtSek(p.einbau.zeit))]),
        el('p', { class: 'vt-zitat', lang: 'en' }, `„${p.einbau.original}“`), el('p', { class: 'vt-besser', lang: 'en' }, '→ „', hervor(p.einbau.neu, p.ausdruck), '“'),
        p.einbau.warum && el('p', { class: 'meta' }, p.einbau.warum))))),
    wpExtrasDa() && el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', onclick: async e => {
      e.currentTarget.disabled = true;
      try {
        WPJ ??= await WPJ_D.laden();
        WPJ.eintraege ??= [];
        let n = 0;
        for (const p of P.filter(p => p.status !== 'fehlt')) for (const x of WPJ.eintraege.filter(x => x.ausdruck.toLowerCase() === p.ausdruck.toLowerCase())) { x.probe = true; n++; }
        await WPJ_D.speichern();
        status(n ? ue(`${n} im Glossar als „im Probevideo benutzt“ markiert.`, `${n} marked as "used in rehearsal video" in the glossary.`) : ue('Keiner dieser Ausdrücke steht im Glossar.', 'None of these phrases is in the glossary.'));
      } catch (err) { status(err.message, true); }
    } }, ue('Im Glossar abhaken', 'Tick off in glossary'))));
}

// Eine GER-Skala als Karte: zu sieht man Stufe, Leiter und Fortschritt; aufgeklappt Begründung, die Deskriptoren der eigenen und der
// nächsten Stufe und jede Stelle aus dem Vortrag (gesagt → besser → warum). Die Stellen holt beim ersten Aufklappen EINE Anfrage für alle fünf.
const vtBeispielAuftrag = () => `Du bist eine erfahrene, faire Lehrkraft für Fremdsprachen und gibst konstruktive Rückmeldung zu einem Vortrag. Unten stehen die GER-Einstufung je Skala und das wortgetreue Transkript mit Zeitstempeln [m:ss].
Suche für jede der fünf Skalen ALLE Stellen im Vortrag, an denen die Person auf dieser Skala etwas besser machen kann: jeden Satz, der auf der nächsthöheren Stufe anders klänge. Keine Obergrenze und nichts zusammenfassen: jede Stelle ist ein eigener Eintrag, nach Zeit sortiert. Dieselbe Stelle darf unter mehreren Skalen stehen, wenn sie dort aus einem anderen Grund zählt.
Worauf du je Skala achtest:
- Spektrum: einfache, vage oder wiederholte Wörter und Umschreibungen, wo ein präziseres Wort, eine Kollokation, ein Fachbegriff oder eine idiomatische Wendung passt; einfache Satzmuster, die mit einer komplexeren Struktur besser wären.
- Korrektheit: jeder Grammatik-, Zeitform-, Kongruenz-, Präpositions-, Artikel- und Wortstellungsfehler.
- Flüssigkeit: Abbrüche, Fehlstarts, Selbstkorrekturen und Häufungen von äh und Füllwörtern; wie der Satz flüssig klänge.
- Kohärenz: fehlende oder immer gleiche Konnektoren, Gedankensprünge, bloß aneinandergereihte Sätze, unklare Bezüge.
- Vor Publikum sprechen: Einstieg, Überleitungen und Signalwörter, Ansprache des Publikums, Hervorheben der Kernpunkte, Zusammenfassung und Schluss.
Antworte ausschließlich mit einem JSON-Objekt:
{"skalen": [{"name": "Spektrum", "beispiele": [{"zeit": "m:ss", "gesagt": "wörtlich aus dem Transkript, nur der betroffene Teil", "besser": "verbesserte Fassung", "warum": "…"}]}]}
name: genau ${GER.map(g => g.name).join(', ')}, in dieser Reihenfolge und auf Deutsch wie angegeben.
warum: konstruktiv und konkret, ein bis drei Sätze direkt an die Person (du): welche Regel oder welcher Unterschied in Präzision und Wirkung, und was das mit der nächsten GER-Stufe dieser Skala zu tun hat. Nie abwertend; sag, was die bessere Fassung erreicht.
Regeln: Nur echte Stellen aus dem Transkript, nichts erfinden. Ist das Original schon gut oder nur Geschmackssache, ist es kein Beispiel. Gesprochene Sprache ist kein Schreibtext: einzelne äh sind normal. Offensichtlich falsch erkannte Wörter der Spracherkennung sind keine Fehler. Aussprache bewertest du nicht. warum ${EN ? 'auf Englisch (britisches Englisch, einfach und klar)' : 'auf Deutsch'}; gesagt und besser in der Sprache des Vortrags.`;

async function vtBeispiele(v) {
  const b = VT.bsp[v.id] = { laeuft: true, start: Date.now(), hinweis: ue('Sucht alle Stellen für die fünf Skalen …', 'Finding every passage for the five scales …'), fehler: '' };
  const uhr = setInterval(() => presseZeigen(`vtbsp:${v.id}`, b), 1000);
  vtNeuZeichnen(); await wach(true);
  try {
    const ger = v.analyse.ger;
    const { text, preis } = await strom({ ...VT_DENKEN, feature: 'vortrag', response_format: { type: 'json_object' }, messages: [
      { role: 'system', content: vtBeispielAuftrag() },
      { role: 'user', content: `Einstufung:\n${ger.skalen.map(g => `${g.name}: ${g.niveau} (Stand ${g.stand ?? '–'} von 100)`).join('\n')}\n\nAnlass und Vorgaben: ${v.kontext || 'nicht angegeben'}\n\n=== TRANSKRIPT ===\n${vtText(v)}` }] },
      x => { b.hinweis = ue('Schreibt … ', 'Writing … ') + (x.match(/"besser"/g) || []).length + ue(' Stellen', ' passages'); }, () => { b.hinweis = ue('Liest den Vortrag … denkt nach', 'Reading the talk … thinking'); });
    const j = kiJson(text);
    if (!j) throw new Error(ue('Die Antwort kam unvollständig an. Bitte nochmal versuchen.', 'The answer arrived incomplete. Please try again.'));
    for (const g of ger.skalen) g.beispiele = (j.skalen?.find(x => x.name === g.name)?.beispiele || []).filter(x => x?.gesagt && x.besser).sort((x, y) => vtSek(x.zeit) - vtSek(y.zeit));
    v.kosten = (v.kosten || 0) + preis;
    b.hinweis = ue('Speichert …', 'Saving …');
    await vtSpeichern(v);
    delete VT.bsp[v.id];
  } catch (e) { Object.assign(b, { laeuft: false, fehler: wpWarum(e) }); }
  clearInterval(uhr); wach(false); kosten(); vtNeuZeichnen();
}

function vtSkala(v, g, zeit) {
  const i = GER_STUFEN.indexOf(g.niveau), G = GER.find(x => x.name === g.name), b = VT.bsp[v.id], schluessel = `${v.id}|${g.name}`;
  const holen = () => { if (!g.beispiele && !VT.bsp[v.id]?.laeuft) vtBeispiele(v); };
  return el('details', { class: 'vt-skala', open: !!VT.auf[schluessel], ontoggle: e => { const war = VT.auf[schluessel]; VT.auf[schluessel] = e.target.open; if (e.target.open && !war) holen(); } },  // beim Neuzeichnen feuert toggle auch: nur echtes Aufklappen lädt
    el('summary', {},
      el('div', { class: 'vt-k-kopf' }, el('span', {}, gerName(g.name)), el('b', {}, g.niveau, g.stand != null && el('span', { class: 'vt-stand' }, ' · ' + vtStand(g.stand, i)))),
      vtLeiter(i, g.stand), vtWeg(i, g.stand),
      el('span', { class: 'vt-mehr' }, g.beispiele ? ue(`${g.beispiele.length} ${g.beispiele.length === 1 ? 'Stelle' : 'Stellen'} aus deinem Vortrag`, `${g.beispiele.length} ${g.beispiele.length === 1 ? 'passage' : 'passages'} from your talk`)
        : ue('Aufklappen: jede Stelle, besser formuliert und warum', 'Expand: every passage, said better, and why'))),
    el('div', { class: 'vt-skala-innen' },
      g.begruendung && el('p', {}, g.begruendung),
      g.naechste && (i < 5 || g.stand != null) && el('p', { class: 'meta' }, el('b', {}, i < 5 ? ue('Für ', 'For ') + GER_STUFEN[i + 1] + ': ' : ue('Noch souveräner: ', 'Even more confident: ')), g.naechste),
      G && i >= 0 && el('dl', { class: 'vt-deskriptor' }, [i, i + 1].filter(j => j < 6).flatMap(j => [
        el('dt', {}, GER_STUFEN[j], el('span', { class: 'meta' }, j === i ? ue(' · deine Stufe', ' · your level') : ue(' · nächste Stufe', ' · next level'))),
        el('dd', {}, EN ? GER_EN[G.en][j] : G.stufen[j])])),
      g.beispiele ? (g.beispiele.length ? el('ol', { class: 'vt-beispiele' }, g.beispiele.map(x => el('li', {},
          el('div', { class: 'vt-b-kopf' }, zeit(vtSek(x.zeit))),
          el('p', { class: 'vt-zitat' }, `„${x.gesagt}“`),
          el('p', { class: 'vt-besser' }, el('b', {}, ue('Besser: ', 'Better: ')), x.besser),
          x.warum && el('p', { class: 'vt-warum-text' }, el('b', {}, ue('Warum: ', 'Why: ')), x.warum))))
        : el('p', { class: 'leer' }, ue('Auf dieser Skala gibt es keine Stelle zu verbessern.', 'Nothing to improve on this scale.')))
      : b?.laeuft ? presse(`vtbsp:${v.id}`, b)
      : b?.fehler ? [el('p', { class: 'fehlertext' }, b.fehler), el('button', { class: 'knopf', type: 'button', onclick: holen }, ue('Nochmal versuchen', 'Try again'))]
      : el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', type: 'button', onclick: holen }, ue('Stellen laden', 'Load passages')))));
}

function vtTranskript(v, z, a, zeit) {
  const marken = new Map();
  for (const b of a?.befunde || []) { const i = v.zeilen.findLastIndex(l => l.t <= vtSek(b.zeit) + 0.5); if (i >= 0) marken.set(i, [...new Set([...(marken.get(i) || []), b.art])]); }
  const laut = new RegExp(`${VT_SPRACHEN[z.sp].aeh.source}|\\[[^\\]]*\\]`, 'giu');
  const markiert = s => { const t = []; let rest = 0; for (const m of s.matchAll(laut)) { t.push(s.slice(rest, m.index), el(m[0][0] === '[' ? 'span' : 'mark', { class: m[0][0] === '[' ? 'vt-klammer' : 'vt-aeh' }, m[0])); rest = m.index + m[0].length; } t.push(s.slice(rest)); return t; };
  return el('section', { class: 'block' },
    el('div', { class: 'block-kopf' }, el('h2', {}, ue('Transkript', 'Transcript')), el('button', { class: 'knopf', type: 'button', onclick: () => speichern(vtText(v), `${v.titel}.txt`, 'text/plain;charset=utf-8') }, ue('Als .txt laden', 'Download as .txt'))),
    el('ol', { class: 'vt-transkript' }, v.zeilen.flatMap((l, i) => {
      const weiter = v.zeilen[i + 1]?.t ?? v.dauer;  // über 45 s ohne neue Zeile: still, oder die Spracherkennung hat etwas ausgelassen
      return [el('li', { 'data-t': l.t }, zeit(l.t), el('p', {}, markiert(l.s)),
        marken.has(i) && el('span', { class: 'vt-zeichen' }, el('span', { class: 'sr' }, ue('Befunde: ', 'Findings: ') + marken.get(i).map(artName).join(', ')), marken.get(i).map(x => el('i', { 'data-art': x })))),
        weiter - l.t > 45 && el('li', { class: 'vt-luecke' }, ue(`Bis ${mmss(weiter)} steht hier kein Text. Entweder war es still, oder die Spracherkennung hat etwas ausgelassen; im Video nachhören.`, `No text here until ${mmss(weiter)}. Either it was silent or the speech recognition skipped something; listen in the video.`))];
    }).filter(Boolean)));
}

/* ---------- Präsentationen (Ultra): Thema rein, animierte Folien im eigenen Look raus, das Skript aufs Handy ---------- */
// Entsteht ganz auf dem Server (server/folien.mjs), gut eine halbe Stunde. Die App fragt nur den Stand ab, solange die Seite offen ist;
// solange jemand zuschaut, wartet der Server bei der Wahl des Looks auf die Person, sonst nimmt er die Empfehlung.
const PR_DAUERN = { 3: 4, 5: 6, 8: 8, 10: 10, 15: 12, 20: 14 };  // Redezeit in Minuten → Folien, wie auf dem Server

const prDauer = n => Math.round(8 + 2.2 * n);  // Minuten bis fertig, dieselbe Schätzung wie der Server

const PR_NOTIZ_MAX = 80000;

const PR = { liste: null, uhr: 0, abruf: 0, fehler: '', liest: '', form: { thema: '', publikum: '', dauer: 10, sprache: 'de', web: false, inhalt: '', notizen: '', dateien: [], bilder: [], vorlage: null } };

const prBild = (s, n) => s.bilder?.[n] ? `api/folien/bild?id=${s.id}&n=${n}&v=${s.bilder[n]}` : null;

const prMin = ms => { const m = Math.max(1, Math.round(ms / 60000)); return m === 1 ? 'eine Minute' : `${m} Minuten`; };

const prAktiv = st => st === 'laeuft' || st === 'schlange';

const PR_STATUS = { laeuft: ['läuft', 'akzent'], schlange: ['wartet', ''], fertig: ['fertig', 'ok'], fehler: ['Fehler', 'fehler'], abgebrochen: ['abgebrochen', ''] };

const prPille = s => el('span', { class: `pille ${PR_STATUS[s.status]?.[1] || ''}` }, s.status === 'laeuft' ? `${s.prozent} %` : PR_STATUS[s.status]?.[0] || s.status);

// Präsentationen sind Vorlagen: so steht es im Formular, auf der fertigen Seite, in der Mail und in AGB 2c
const PR_VORLAGE = 'Prüf Inhalte und Zahlen, änder, was nicht passt, und mach sie zu deiner Präsentation. Wo sie bewertet wird, gilt, was die Lehrveranstaltung zu KI erlaubt: Unverändert als eigene Arbeit abgegeben, kann sie als Täuschung zählen, mit „nicht genügend“ als Folge.';

const PR_ZETTEL = 'Das wird keine Standard-PowerPoint. Jede Folie wird einzeln entworfen, als echte animierte Seite gebaut, fotografiert, von einer KI-Jury bewertet und nachgebessert. Darum dauert es etwa eine halbe Stunde. Du kannst die App zumachen: Alles läuft auf dem Server weiter, und wenn die Präsentation fertig ist, bekommst du eine Mail.';

function prTakt(id) {  // jede Sekunde die Uhren, alle drei Sekunden den Stand; hört auf, sobald die Seite weg ist
  clearInterval(PR.uhr);
  let n = 0;
  PR.uhr = setInterval(async () => {
    const hier = !$('praesentation').hidden && (location.hash.split('/')[2] || '') === String(id || '');
    if (!hier) return clearInterval(PR.uhr);
    for (const u of document.querySelectorAll('[data-pr-seit]')) u.textContent = minuten(Date.now() - Number(u.dataset.prSeit));
    for (const u of document.querySelectorAll('[data-pr-bis]')) u.textContent = minuten(Math.max(0, Number(u.dataset.prBis) - Date.now()));
    if (document.hidden || ++n % 3 || PR.abruf) return;
    PR.abruf = 1;
    try {
      if (!id) { PR.liste = (await api('folien')).liste; if (!PR.liste.some(x => prAktiv(x.status))) clearInterval(PR.uhr); prListeNeu(); return; }
      const s = await api('folien/stand?id=' + id);
      if (!prAktiv(s.status)) { clearInterval(PR.uhr); praesZeigen(String(id)); return; }
      prLaufNeu(s);
    } catch { /* nächster Versuch in drei Sekunden */ } finally { PR.abruf = 0; }
  }, 1000);
}

// Teile der Seite nur neu zeichnen, wenn sich ihre Daten geändert haben: sonst flackern Bilder, Fokus und Scrollstand gehen verloren
function prTeil(id, daten, bauen) {
  const k = $(id), sig = JSON.stringify(daten);
  if (!k || k.dataset.sig === sig) return;
  k.dataset.sig = sig;
  k.replaceChildren(...[bauen(daten)].flat(Infinity).filter(x => x != null && x !== false));
}

async function praesZeigen(id) {
  const s = $('praesentation');
  s.classList.remove('pe-breit');
  if (id) {
    let x;
    try { x = await api('folien/stand?id=' + encodeURIComponent(id)); }
    catch (e) { return s.replaceChildren(el('a', { class: 'zurueck', href: '#/praesentation' }, 'Alle Präsentationen'), ...ladeFehler(e, () => praesZeigen(id))); }
    if (document.body.dataset.ansicht !== 'praesentation' || location.hash.split('/')[2] !== id) return;
    document.title = `${x.titel} – Lernhelfer`;
    if (prAktiv(x.status)) { prLaufBauen(x); prTakt(x.id); } else if (location.hash.split('/')[3] === 'bearbeiten' && x.schluessel) prEditor(x); else prFertig(x);
    return;
  }
  const da = !!$('pr-neu');  // steht schon: Dann bleibt das Formular samt Cursor, nur was sich geändert hat, wird neu
  if (!da) s.replaceChildren(el('p', { class: 'leer' }, 'Lädt …'));
  try { PR.liste = (await api('folien')).liste; } catch (e) { return da ? status(e.message, true) : s.replaceChildren(...ladeFehler(e, () => praesZeigen())); }
  if (s.hidden || location.hash.split('/')[2]) return;
  if (!$('pr-neu')) s.replaceChildren(el('div', { id: 'pr-neu' }), el('div', { id: 'pr-liste' }));
  prListeNeu();
  if (PR.liste.some(x => prAktiv(x.status))) prTakt('');
}

function prListeNeu() {
  const laeuft = PR.liste.find(x => prAktiv(x.status));
  prTeil('pr-neu', laeuft ? [laeuft.id, laeuft.prozent, laeuft.status] : 'form', () => laeuft
    ? el('section', { class: 'schritt pr-laeuft-kasten' }, el('h2', {}, 'Entsteht gerade'),
      el('p', {}, el('a', { href: `#/praesentation/${laeuft.id}` }, laeuft.titel), ' ', prPille(laeuft)),
      el('div', { class: 'pr-balken klein', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': laeuft.prozent, 'aria-label': 'Fortschritt' }, el('i', { style: `width: ${laeuft.prozent}%` })),
      el('p', { class: 'meta' }, laeuft.status === 'schlange' ? 'Wartet auf einen freien Platz.' : `Noch etwa ${prMin(laeuft.rest)}. Wenn sie fertig ist, kann die nächste starten.`),
      el('div', { class: 'knopfreihe' }, el('a', { class: 'knopf voll', href: `#/praesentation/${laeuft.id}` }, 'Zuschauen und Look wählen')))
    : prFormular());
  prTeil('pr-liste', PR.liste.map(x => [x.id, x.titel, x.status, x.prozent]), () => PR.liste.length > 0 && [el('h2', { class: 'pr-liste-kopf' }, 'Deine Folien'),
    el('ul', { class: 'testzeilen' }, PR.liste.map(x => el('li', { class: 'testzeile' },
      el('b', {}, kurz(new Date(x.erstellt).toLocaleDateString('sv'))),
      el('div', {}, el('a', { href: `#/praesentation/${x.id}` }, x.titel), el('span', { class: 'ort' }, `${x.n} Folien · ${x.dauer} Minuten Redezeit`)),
      el('span', { class: 'wann' }, prPille(x)))))]);
}

async function prBildLaden(d) {  // Paket 8: im Browser auf JPEG mit höchstens 1600 px und rund 500 KB verkleinern
  const b = await createImageBitmap(d), m = Math.min(1, 1600 / Math.max(b.width, b.height));
  const c = document.createElement('canvas'); c.width = Math.round(b.width * m); c.height = Math.round(b.height * m);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
  let q = 0.86, blob;
  do blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q)); while (blob.size > 500e3 && (q -= 0.15) > 0.3);
  return { name: d.name.slice(0, 80), w: c.width, h: c.height, daten: await blobBase64(blob) };
}

// Eigene Vorlage: Bild oder erste PDF-Seite klein zeichnen, häufigste Farbe = Grund, häufigste kräftige Farbe = Akzent.
// Die Kontraste rechnet der Server nach; das kleine JPEG sieht die Story-Redaktion, um die passende Schrift zu wählen
async function prVorlageLesen(d) {
  let quelle;
  if (/\.pdf$/i.test(d.name) || d.type === 'application/pdf') {
    await pdfjsLaden();
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await d.arrayBuffer()), isEvalSupported: false }).promise;
    quelle = await seitenBild(await pdf.getPage(1), 960);
  } else quelle = await createImageBitmap(d);
  const m = Math.min(1, 960 / Math.max(quelle.width, quelle.height)), c = document.createElement('canvas');
  c.width = Math.round(quelle.width * m); c.height = Math.round(quelle.height * m);
  const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(quelle, 0, 0, c.width, c.height);
  const px = x.getImageData(0, 0, c.width, c.height).data, topf = new Map();
  for (let i = 0; i < px.length; i += 16) {  // jedes vierte Pixel reicht
    const k = (px[i] >> 4) << 8 | (px[i + 1] >> 4) << 4 | px[i + 2] >> 4, t = topf.get(k) || [0, 0, 0, 0];
    t[0]++; t[1] += px[i]; t[2] += px[i + 1]; t[3] += px[i + 2]; topf.set(k, t);
  }
  const farbe = t => '#' + [t[1], t[2], t[3]].map(v => Math.round(v / t[0]).toString(16).padStart(2, '0')).join('');
  const alle = [...topf.values()].sort((a, b) => b[0] - a[0]), grund = alle[0];
  if (!grund) throw new Error('Das Bild ist leer.');
  const kraeftig = alle.filter(t => { const v = [t[1], t[2], t[3]].map(z => z / t[0]), mx = Math.max(...v), mn = Math.min(...v);
    return mx - mn > 70 && mx > 60 && Math.abs(v[0] - grund[1] / grund[0]) + Math.abs(v[1] - grund[2] / grund[0]) + Math.abs(v[2] - grund[3] / grund[0]) > 90; });
  let q = 0.82, blob;
  do blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q)); while (blob.size > 380e3 && (q -= 0.15) > 0.3);
  return { name: d.name.slice(0, 80), grund: farbe(grund), akzent: kraeftig[0] ? farbe(kraeftig[0]) : '#121212', bild: await blobBase64(blob) };
}

function prFormular() {
  const f = PR.form, setze = k => e => { f[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; };
  const fehler = el('p', { class: 'fehlertext', role: 'alert', hidden: !PR.fehler }, PR.fehler);
  const zeitInfo = el('span', { class: 'meta' }), zeit = () => { zeitInfo.textContent = `Fertig in etwa ${prDauer(PR_DAUERN[f.dauer])} Minuten. Du kannst die App zumachen und bekommst eine Mail.`; };
  zeit();
  const knopf = el('button', { class: 'knopf voll' }, 'Präsentation erstellen');
  const chips = (name, werte, label) => el('div', { class: 'vt-filterreihe pr-chips', role: 'group', 'aria-label': label }, werte.map(([w, text]) => el('button', {
    type: 'button', class: 'vt-filter', 'aria-pressed': String(f[name] === w), onclick: e => {
      f[name] = w;
      for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
    } }, text)));
  const dateiListe = el('ul', { class: 'pr-dateien' });
  const dateienZeigen = () => dateiListe.replaceChildren(...f.dateien.map((d, i) => el('li', {}, el('span', {}, d.name), el('span', { class: 'meta' }, `${Math.round(d.text.length / 1000)}k Zeichen`),
    el('button', { type: 'button', class: 'pr-weg', 'aria-label': `${d.name} entfernen`, onclick: () => { f.dateien.splice(i, 1); dateienZeigen(); } }, 'Entfernen'))));
  dateienZeigen();
  const liest = el('span', { class: 'meta', role: 'status' });
  const datei = el('input', { type: 'file', multiple: true, accept: '.pdf,.pptx,.docx,.txt,.md', class: 'sr', id: 'pr-datei', onchange: async e => {
    for (const d of [...e.target.files]) {
      for (const x of await textAus(d.name, new Uint8Array(await d.arrayBuffer()), h => { liest.textContent = h; }))
      {
        if (x.text) f.dateien.push({ name: x.name, text: x.text });
        if (x.fehler || x.luecke) status(`${x.name}: ${x.fehler || x.luecke}`, true);
      }
    }
    liest.textContent = ''; e.target.value = ''; dateienZeigen();
  } });
  const bildListe = el('ul', { class: 'pr-dateien' });
  const bilderZeigen = () => bildListe.replaceChildren(...f.bilder.map((d, i) => el('li', {}, el('span', {}, d.name), el('span', { class: 'meta' }, `${d.w}×${d.h}`),
    el('button', { type: 'button', class: 'pr-weg', 'aria-label': `${d.name} entfernen`, onclick: () => { f.bilder.splice(i, 1); bilderZeigen(); } }, 'Entfernen'))));
  bilderZeigen();
  const bild = el('input', { type: 'file', multiple: true, accept: 'image/*', class: 'sr', id: 'pr-bild', onchange: async e => {
    for (const d of [...e.target.files]) {
      if (f.bilder.length >= 6) { status('Höchstens 6 Bilder.', true); break; }
      try { f.bilder.push(await prBildLaden(d)); } catch { status(`${d.name}: Dieses Bildformat geht nicht. JPG oder PNG probieren.`, true); }
    }
    e.target.value = ''; bilderZeigen();
  } });
  const vorlageListe = el('ul', { class: 'pr-dateien' });
  const vorlageZeigen = () => vorlageListe.replaceChildren(...(f.vorlage ? [el('li', {}, el('span', {}, f.vorlage.name),
    el('span', { class: 'pr-farben', 'aria-hidden': 'true' }, [f.vorlage.grund, f.vorlage.akzent].map(c => el('i', { style: `background: ${c}` }))),
    el('button', { type: 'button', class: 'pr-weg', 'aria-label': `Vorlage ${f.vorlage.name} entfernen`, onclick: () => { f.vorlage = null; vorlageZeigen(); } }, 'Entfernen'))] : []));
  vorlageZeigen();
  const vorlage = el('input', { type: 'file', accept: 'image/*,.pdf', class: 'sr', id: 'pr-vorlage', onchange: async e => {
    const d = e.target.files[0]; e.target.value = '';
    if (!d) return;
    try { f.vorlage = await prVorlageLesen(d); vorlageZeigen(); } catch { status(`${d.name}: Daraus lassen sich keine Farben lesen. Ein Bild der Folie (PNG, JPG) oder ein PDF probieren.`, true); }
  } });
  return el('form', { class: 'schritt pr-form', novalidate: true, onsubmit: async e => {
    e.preventDefault();
    if (f.thema.trim().length < 3) { fehler.textContent = 'Worüber sprichst du? Gib ein Thema ein.'; fehler.hidden = false; return e.target.elements.thema.focus(); }
    const notizen = [f.notizen.trim(), ...f.dateien.map(d => `[Datei: ${d.name}]\n${d.text}`)].filter(Boolean).join('\n\n').slice(0, PR_NOTIZ_MAX);
    knopf.disabled = true; knopf.textContent = 'Startet …'; fehler.hidden = true;
    try {
      const { id } = await api('folien', { thema: f.thema, publikum: f.publikum, dauer: f.dauer, sprache: f.sprache, web: f.web, inhalt: f.inhalt, notizen, bilder: f.bilder,
        vorlage: f.vorlage && { akzent: f.vorlage.akzent, grund: f.vorlage.grund, bild: f.vorlage.bild } });
      PR.form = { ...PR.form, thema: '', publikum: '', inhalt: '', notizen: '', dateien: [], bilder: [], vorlage: null }; PR.fehler = '';
      location.hash = `#/praesentation/${id}`;
    } catch (err) { knopf.disabled = false; knopf.textContent = 'Präsentation erstellen'; fehler.textContent = err.message; fehler.hidden = false; }
  } },
    el('h2', {}, 'Folien erstellen'),
    el('p', { class: 'klein' }, 'Sag, worüber du sprichst und wie lange. Du bekommst einen Entwurf mit eigenem Look und einem Skript, das beim Vortrag auf deinem Handy steht.'),
    el('label', { class: 'feld' }, 'Worüber sprichst du?', el('input', { name: 'thema', maxlength: 200, value: f.thema, autocomplete: 'off', oninput: setze('thema'),
      placeholder: 'z. B. Der Bullwhip-Effekt in Lieferketten' })),
    el('label', { class: 'feld' }, 'Wie lange redest du?', el('select', { name: 'dauer', onchange: e => { f.dauer = +e.target.value; zeit(); } },
      Object.entries(PR_DAUERN).map(([m, n]) => el('option', { value: m, selected: +m === f.dauer }, `${m} Minuten, ${n} Folien`)))),
    el('details', { class: 'quellen vt-mehrdazu', open: !!(f.publikum || f.inhalt || f.notizen || f.dateien.length || f.bilder.length || f.vorlage || f.web || f.sprache !== 'de') },
    el('summary', {}, 'Unterlagen, Bilder, Sprache und mehr angeben'),
    el('label', { class: 'feld' }, el('span', {}, 'Vor wem? ', el('span', { class: 'opt' }, 'hilft beim Ton')), el('input', { name: 'publikum', maxlength: 300, value: f.publikum, autocomplete: 'off', oninput: setze('publikum'),
      placeholder: 'z. B. Proseminar BWL, 25 Leute, 3. Semester' })),
    el('div', { class: 'feld' }, el('span', {}, 'Sprache'), chips('sprache', [['de', 'Deutsch'], ['en', 'English']], 'Sprache')),
    el('label', { class: 'feld' }, el('span', {}, 'Was soll unbedingt rein? ', el('span', { class: 'opt' }, 'optional')),
      el('textarea', { name: 'inhalt', rows: 3, maxlength: 4000, oninput: setze('inhalt'), placeholder: 'Punkte, Zahlen, Beispiele, die Reihenfolge …' }, f.inhalt)),
    el('label', { class: 'feld' }, el('span', {}, 'Deine Notizen oder Unterlagen ', el('span', { class: 'opt' }, 'optional, werden zur Hauptquelle')),
      el('textarea', { name: 'notizen', rows: 4, oninput: setze('notizen'), placeholder: 'Hier einfügen, oder unten eine Datei anhängen' }, f.notizen)),
    el('div', { class: 'pr-anhang' }, datei, el('label', { for: 'pr-datei', class: 'knopf' }, 'Datei anhängen'), el('span', { class: 'meta' }, 'PDF, PowerPoint, Word, Text'), liest),
    dateiListe,
    el('div', { class: 'pr-anhang' }, bild, el('label', { for: 'pr-bild', class: 'knopf' }, 'Bilder anhängen'), el('span', { class: 'meta' }, 'Fotos, Grafiken, Screenshots. Die KI baut sie ein oder sagt dir, welches Bild besser passt.')),
    bildListe,
    el('div', { class: 'pr-anhang' }, vorlage, el('label', { for: 'pr-vorlage', class: 'knopf' }, 'Vorlage anhängen'), el('span', { class: 'meta' }, 'Eine Folie deines Instituts oder Kurses, als Bild oder PDF. Die Präsentation übernimmt ihre Farben, die Schrift kommt ihr nahe.')),
    vorlageListe,
    el('label', { class: 'haken pr-web' }, el('input', { type: 'checkbox', name: 'web', checked: f.web, onchange: setze('web') }),
      el('span', {}, 'Im Web recherchieren', el('span', { class: 'meta' }, 'Aktuelle Zahlen und Quellen, die in die Folien und ins Skript kommen.')))),
    fehler,
    el('div', { class: 'knopfreihe' }, knopf, zeitInfo),
    el('p', { class: 'klein pr-vorlage' }, el('b', {}, 'Ein Entwurf, keine fertige Abgabe. '), PR_VORLAGE));
}

/* Läuft: großer Balken, die Stufen, die drei Looks zur Wahl, Folien sobald sie stehen, wer gerade arbeitet und das Protokoll */
function prLaufBauen(s) {
  $('praesentation').replaceChildren(
    el('a', { class: 'zurueck', href: '#/praesentation' }, 'Alle Präsentationen'),
    el('header', { class: 'ausgabe-kopf' }, el('div', {}, el('h1', {}, s.titel),
      el('p', { class: 'unterzeile' }, el('span', {}, `${s.n} Folien`), el('span', {}, `${s.dauer} Minuten Redezeit`), el('span', { id: 'pr-look-zeile' }))),
      el('div', { class: 'kopf-aktionen' }, el('button', { class: 'knopf', type: 'button', onclick: () => prAbbrechen(s) }, 'Abbrechen'))),
    el('section', { class: 'pr-stand', id: 'pr-stand' }),
    el('section', { class: 'block', id: 'pr-looks' }),  // vor dem Zettel: Am Handy soll die Wahl ohne langes Scrollen zu sehen sein
    el('p', { class: 'pr-zettel' }, s.stufe === 'umsetzen'
      ? 'Die KI baut die markierten Folien nach deinen Strichen und Notizen neu und misst sie danach im Browser nach. Das dauert ein paar Minuten. Der Link zur Präsentation funktioniert die ganze Zeit, und die bisherige Fassung bleibt gespeichert.'
      : PR_ZETTEL),
    el('section', { class: 'block', id: 'pr-folien' }),
    el('div', { class: 'pr-unten' }, el('section', { class: 'block', id: 'pr-aktiv' }), el('section', { class: 'block', id: 'pr-log' })));
  prLaufNeu(s);
}

const PR_PHASE = { wartet: 'wartet auf die KI', denkt: 'denkt nach', schreibt: 'schreibt' };

function prLaufNeu(s) {
  const i = s.stufen.findIndex(([k]) => k === s.stufe), fertigF = s.folien.filter(f => f.fertig).length, geprueft = s.folien.filter(f => f.note != null).length;
  const zusatz = { folien: `${fertigF} von ${s.n}`, kritik: `${geprueft} von ${s.n} geprüft`, umsetzen: s.umsetzen && `${s.umsetzen.fertig} von ${s.umsetzen.n}` };
  const jetztName = s.status === 'schlange' || s.schlange ? 'Wartet auf einen freien Platz' : s.stufen[i]?.[1] || 'Startet';
  prTeil('pr-stand', [s.prozent, s.rest > 0 ? Math.round(s.rest / 60000) : 0, jetztName, zusatz[s.stufe], s.stufe, s.log.at(-1)?.text, s.start], () => [
    el('div', { class: 'pr-stand-kopf' }, el('h2', {}, jetztName, zusatz[s.stufe] && el('span', { class: 'pr-zusatz' }, ` · ${zusatz[s.stufe]}`)), el('b', { class: 'pr-prozent' }, `${s.prozent} %`)),
    el('div', { class: 'pr-balken', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': s.prozent, 'aria-label': 'Fortschritt' }, el('i', { style: `width: ${Math.max(2, s.prozent)}%` })),
    el('p', { class: 'meta pr-zeiten' }, el('span', {}, `Noch etwa ${prMin(s.rest)}`), s.start && el('span', {}, 'Läuft seit ', el('span', { 'data-pr-seit': s.start }, minuten(Date.now() - s.start)), ' Min.')),
    s.log.length > 0 && el('p', { class: 'pr-gerade', role: 'status' }, s.log.at(-1).text),
    el('ol', { class: 'pr-stufen' }, s.stufen.map(([k, name], j) => el('li', { 'data-stand': j < i ? 'fertig' : j === i ? 'jetzt' : 'offen' }, name)))]);
  const look = s.wahl && s.looks?.[s.wahl.look];
  prTeil('pr-look-zeile', look ? [look.name, s.wahl.von] : null, () => look && `Look „${look.name}“${s.wahl.von === 'du' ? ', von dir gewählt' : ', automatisch gewählt'}`);
  const waehlen = s.stufe === 'wahl' && !s.wahl && s.wahlBis;
  prTeil('pr-looks', s.looks && !s.wahl ? [s.looks, s.jury, waehlen, s.wahlBis, s.mischt, s.mischen, ['look-0', 'look-1', 'look-2'].map(n => s.bilder[n])] : null, () => s.looks && !s.wahl && [
    el('div', { class: 'block-kopf' }, el('h2', {}, waehlen ? 'Wähl deinen Look' : 'Drei Looks entstehen'),
      waehlen && el('p', { class: 'meta' }, 'Ohne deine Wahl geht es in ', el('span', { 'data-pr-bis': s.wahlBis }, minuten(s.wahlBis - Date.now())), ' Min. mit der Empfehlung weiter.')),
    !waehlen && el('p', { class: 'meta pr-erklaer' }, 'Deine Titelfolie in drei Looks, passend zu Thema und Publikum zusammengestellt: Farbe, Schrift, Hervorhebung und Rahmen. Du wählst, alle Folien kommen dann in diesem Look.'),
    el('div', { class: 'pr-looks' }, s.looks.map((l, k) => {
      const bild = prBild(s, 'look-' + k), tipp = s.jury?.w === k;
      return el(waehlen && l.fertig ? 'button' : 'div', { class: 'pr-look', type: waehlen && l.fertig ? 'button' : null, 'data-tipp': tipp ? '' : null,
        onclick: waehlen && l.fertig ? e => prWaehlen(s, k, e.currentTarget) : null },
        el('span', { class: 'pr-bild' }, bild ? el('img', { src: bild, alt: '', loading: 'lazy' }) : el('span', { class: 'pr-entsteht' }, l.fertig ? 'kein Bild' : 'entsteht …')),
        el('span', { class: 'pr-look-text' }, el('b', {}, l.name), tipp && el('span', { class: 'pille akzent' }, 'Empfehlung'),
          el('span', { class: 'pr-farben', 'aria-hidden': 'true' }, l.farben.map(c => el('i', { style: `background: ${c}` }))),
          el('span', { class: 'meta' }, l.text), l.schriften && el('span', { class: 'meta' }, `Schrift: ${l.schriften}`),
          tipp && s.jury.why && el('span', { class: 'meta pr-warum' }, s.jury.why)));
    })),
    waehlen && el('div', { class: 'knopfreihe' }, el('button', { type: 'button', class: 'knopf', disabled: s.mischt || s.mischen >= 12, onclick: e => prMischen(s, e.currentTarget) }, s.mischt ? 'Mischt neu …' : 'Neu mischen'),
      el('span', { class: 'meta' }, s.mischen >= 12 ? 'Genug gemischt: Nimm einen der drei.' : 'Drei andere Mischungen, keine wie vorher.'))]);
  const folienDa = s.folien.length > 0 && !['looks', 'wahl'].includes(s.stufe);
  prTeil('pr-folien', folienDa ? [s.folien, s.folien.map((_, k) => s.bilder['f-' + k])] : null, () => folienDa && [el('h2', {}, 'Deine Folien'), prFolienRaster(s, true)]);
  prTeil('pr-aktiv', s.aktiv.map(a => [a.name, a.phase, a.versuch, Math.round(a.zeichen / 500)]), () => [el('h2', {}, 'Gerade am Werk'),
    s.aktiv.length ? el('ul', { class: 'pr-aktiv' }, s.aktiv.map(a => el('li', {}, el('b', {}, a.name),
      el('span', { class: 'meta' }, [PR_PHASE[a.phase] || a.phase, a.phase === 'schreibt' && `${a.zeichen.toLocaleString('de-AT')} Zeichen`, a.versuch > 1 && `${a.versuch}. Versuch`].filter(Boolean).join(' · ')))))
      : el('p', { class: 'meta' }, s.stufe === 'wahl' ? 'Wartet auf deine Wahl.' : 'Rendert und misst gerade die Folien im Browser.')]);
  prTeil('pr-log', s.log.map(l => l.t), () => [el('h2', {}, 'Protokoll'),
    el('ol', { class: 'pr-log', reversed: true }, [...s.log].reverse().map(l => el('li', {}, el('time', {}, new Date(l.t).toLocaleTimeString('de-AT')), el('span', {}, l.text))))]);
}

const prFolienRaster = (s, lauf) => el('ol', { class: 'pr-folien' }, s.folien.map((f, k) => {
  const bild = prBild(s, 'f-' + k), was = !f.fertig ? { entwirft: 'wird überarbeitet …', kritik: 'Kritik prüft …', nachbessern: 'wird nachgebessert …' }[f.schritt] || 'kommt noch' : '';
  return el('li', {}, el('span', { class: 'pr-bild' }, bild ? el('img', { src: bild, alt: '', loading: 'lazy' }) : el('span', { class: 'pr-entsteht' }, was)),
    el('span', { class: 'pr-folie-text' }, el('span', { class: 'pr-nr' }, k + 1), el('span', {}, f.titel)),
    lauf && f.note != null && el('span', { class: 'meta' }, `Kritik ${f.note.toLocaleString('de-AT')}/10`));
}));

async function prWaehlen(s, k, knopf) {
  for (const b of document.querySelectorAll('.pr-look')) b.disabled = true;
  knopf.setAttribute('aria-pressed', 'true');
  try { await api('folien/wahl', { id: s.id, look: k }); } catch (e) { status(e.message, true); for (const b of document.querySelectorAll('.pr-look')) b.disabled = false; }
}

async function prMischen(s, knopf) {
  knopf.disabled = true; knopf.textContent = 'Mischt neu …';
  try { await api('folien/mischen', { id: s.id }); } catch (e) { status(e.message, true); knopf.disabled = false; knopf.textContent = 'Neu mischen'; }
}

async function prAbbrechen(s) {
  if (!confirm(`„${s.titel}“ abbrechen? Was bis jetzt an KI verbraucht ist, bleibt verbraucht.`)) return;
  try { await api('folien/abbrechen', { id: s.id }); praesZeigen(String(s.id)); } catch (e) { status(e.message, true); }
}

async function prLoeschen(s) {
  if (!confirm(`„${s.titel}“ löschen? Der Link zur Präsentation funktioniert danach nicht mehr.`)) return;
  try { await api('folien/loeschen', { id: s.id }); location.hash = '#/praesentation'; } catch (e) { status(e.message, true); }
}

/* Fertig (oder abgebrochen): Präsentieren, Handy als Fernbedienung, alle Folien */
function prFertig(s) {
  const link = s.schluessel && `/folien/${s.schluessel}`;
  $('praesentation').replaceChildren(...[
    el('a', { class: 'zurueck', href: '#/praesentation' }, 'Alle Präsentationen'),
    el('header', { class: 'ausgabe-kopf' }, el('div', {}, el('h1', {}, s.titel),
      el('p', { class: 'unterzeile' }, el('span', {}, `${s.n} Folien`), el('span', {}, `${s.dauer} Minuten Redezeit`), s.fertig && el('span', {}, `fertig am ${new Date(s.fertig).toLocaleDateString('de-AT', { day: 'numeric', month: 'long' })}`)))),
    link ? el('section', { class: 'schritt pr-vortragen' }, el('h2', {}, 'Vortragen'),
      el('ol', { class: 'pr-anleitung' },
        el('li', {}, 'Am Beamer-PC öffnen, am einfachsten über den Link: kopieren und dir selbst schicken. F macht sie bildschirmfüllend.'),
        el('li', {}, 'H drücken: Ein QR-Code erscheint. Mit dem Handy scannen.'),
        el('li', {}, 'Jetzt steht dein Skript auf dem Handy, und du klickst von dort weiter. Pfeiltasten und Leertaste gehen auch.')),
      el('div', { class: 'knopfreihe' }, el('a', { class: 'knopf voll', href: link, target: '_blank', rel: 'noopener' }, 'Präsentation öffnen'),
        el('button', { class: 'knopf', type: 'button', onclick: e => navigator.clipboard.writeText(location.origin + link).then(() => { e.target.textContent = 'Link kopiert'; }, () => status('Kopieren ging nicht. Link: ' + location.origin + link, true)) }, 'Link kopieren'),
        el('a', { class: 'knopf', href: link + '?handy', target: '_blank', rel: 'noopener' }, 'Handy-Steuerung'),
        !gesperrt('vortrag') && !betaWeg('vortrag') && el('button', { class: 'knopf', type: 'button', onclick: () => {
          const f = vtFormular();
          f.elements.titel.value = s.titel; f.elements.kontext.value = `Präsentation, ${s.dauer} Minuten.`;
          f.querySelector('details').open = true; location.hash = '#/vortrag';
        } }, 'Vortrag proben')),
      el('p', { class: 'meta' }, 'Wer den Link hat, kann die Präsentation ansehen. Löschen macht ihn ungültig.'),
      el('h2', { class: 'pr-aendern' }, 'Ändern'),
      el('p', { class: 'meta' }, 'Sie ist ein Entwurf: Mach sie zu deiner, bevor du sie zeigst oder abgibst. Texte, Farben und Größen direkt auf der Folie ändern oder etwas löschen. Was die KI neu bauen soll, zeichnest du rot auf die Folie oder schreibst es dazu.'),
      el('div', { class: 'knopfreihe' }, el('a', { class: 'knopf', href: `#/praesentation/${s.id}/bearbeiten` }, 'Bearbeiten'),
        s.vorher && el('button', { class: 'knopf', type: 'button', onclick: () => prZurueck(s) }, 'Vorige Fassung zurückholen')))
      : el('section', { class: 'schritt' }, el('h2', {}, s.status === 'abgebrochen' ? 'Abgebrochen' : 'Hat nicht geklappt'),
        s.fehler && el('p', { class: 'fehlertext' }, s.fehler),
        el('p', { class: 'meta' }, s.status === 'abgebrochen' ? 'Diese Präsentation wurde nicht fertig.' : 'Probier es nochmal, eventuell mit kürzerer Redezeit.'),
        el('div', { class: 'knopfreihe' }, el('a', { class: 'knopf voll', href: '#/praesentation', onclick: () => { Object.assign(PR.form, { thema: s.thema, dauer: s.dauer }); } }, 'Nochmal mit diesem Thema'))),
    s.folien.length > 0 && el('section', { class: 'block' }, el('h2', {}, 'Alle Folien'), prFolienRaster(s, false), link && stimmtNicht('Folien', () => s.titel)),
    s.nutzerbilder?.length > 0 && el('section', { class: 'block' }, el('h2', {}, 'Deine Bilder'),
      el('ul', { class: 'liste-rahmen pr-bilder' }, s.nutzerbilder.map(b => el('li', {},
        el('img', { src: `api/folien/bild?id=${s.id}&n=u-${b.n}`, alt: '', loading: 'lazy' }),
        el('div', {}, el('b', {}, b.name), b.folie ? el('p', { class: 'meta' }, `Auf Folie ${b.folie}.`)
          : [el('p', { class: 'meta' }, 'Nicht verwendet: ', b.grund), b.wunsch && el('p', {}, el('b', {}, 'Besser wäre: '), b.wunsch)]))))),
    s.log.length > 0 && el('details', { class: 'quellen' }, el('summary', {}, 'So ist sie entstanden'),
      el('ol', { class: 'pr-log' }, s.log.map(l => el('li', {}, el('time', {}, new Date(l.t).toLocaleTimeString('de-AT')), el('span', {}, l.text))))),
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', onclick: () => prLoeschen(s) }, 'Präsentation löschen'))].filter(Boolean));
}

async function prZurueck(s, imEditor) {
  if (!confirm('Die vorige Fassung zurückholen? Die jetzige bleibt gespeichert: Nochmal drücken tauscht wieder zurück.')) return;
  try { if (imEditor) await peSpeichern(); await api('folien/zurueck', { id: s.id }); praesZeigen(String(s.id)); } catch (e) { status(e.message, true); }
}

const SVG_NS = 'http://www.w3.org/2000/svg';

const peFrame = () => $('pe-frame'), peDoc = () => peFrame().contentDocument, peWin = () => peFrame().contentWindow;

const peHatWunsch = w => !!(w?.notiz?.trim() || w?.striche?.length);

const peSchritte = f => Math.max(0, ...[...f.querySelectorAll('[data-s]')].map(x => +x.dataset.s || 0));

const peNotiz = f => f.querySelector(':scope > aside.notiz');

const peTextbar = x => !!x.textContent.trim() && [...x.querySelectorAll('*')].every(k => /^(b|i|em|strong|span|mark|br|sup|sub|small|u|s|tspan)$/i.test(k.tagName));

function prEditor(s) {
  Object.assign(PE, { s, nr: 0, werkzeug: 'waehlen', wahl: null, text: null, zurueck: [], wuensche: structuredClone(s.wuensche || {}) });
  document.title = `${s.titel} bearbeiten – Lernhelfer`;
  const werkzeug = (w, text) => el('button', { type: 'button', class: 'vt-filter', 'data-w': w, 'aria-pressed': String(w === 'waehlen'), onclick: () => peWerkzeug(w) }, text);
  const sec = $('praesentation');
  sec.classList.add('pe-breit');
  sec.replaceChildren(
    el('a', { class: 'zurueck', href: `#/praesentation/${s.id}` }, 'Zur Präsentation'),
    el('header', { class: 'ausgabe-kopf' }, el('div', {}, el('h1', {}, s.titel),
      el('p', { class: 'unterzeile' }, el('span', {}, 'Bearbeiten'), el('span', { id: 'pe-gespeichert', role: 'status' }, 'Alles gespeichert'))),
      el('div', { class: 'kopf-aktionen' }, s.vorher && el('button', { class: 'knopf', type: 'button', onclick: () => prZurueck(s, true) }, 'Vorige Fassung'),
        el('button', { class: 'knopf voll', type: 'button', id: 'pe-umsetzen', onclick: peUmsetzen }, 'Neu umsetzen'))),
    el('div', { class: 'pe-leiste', role: 'toolbar', 'aria-label': 'Werkzeuge' },
      el('div', { class: 'vt-filterreihe pe-werkzeuge', role: 'group', 'aria-label': 'Werkzeug' }, werkzeug('waehlen', 'Auswählen'), werkzeug('stift', 'Rot zeichnen'), werkzeug('pfeil', 'Pfeil')),
      el('button', { type: 'button', class: 'knopf', id: 'pe-zurueck', disabled: true, onclick: peRueckgaengig }, 'Rückgängig'),
      el('button', { type: 'button', class: 'knopf pe-nur-stift', onclick: peStricheWeg }, 'Striche dieser Folie löschen')),
    el('div', { class: 'pe-buehne', id: 'pe-buehne', 'data-werkzeug': 'waehlen' },
      el('iframe', { id: 'pe-frame', title: 'Folie zum Bearbeiten', src: `/folien/${s.schluessel}?bearbeiten` }),
      el('div', { class: 'pe-box pe-hover', id: 'pe-hover', hidden: true }), el('div', { class: 'pe-box', id: 'pe-auswahl', hidden: true })),
    el('p', { class: 'meta pe-hilfe' }, 'Antippen wählt aus, was du selbst ändern willst, Ziehen verschiebt es. Was du rot zeichnest oder unten notierst, setzt die KI um, wenn du „Neu umsetzen“ drückst.'),
    el('ol', { class: 'pe-streifen', id: 'pe-streifen', 'aria-label': 'Folien' }),
    el('div', { class: 'pe-unten' },
      el('section', { class: 'block pe-element', id: 'pe-element' }),
      el('section', { class: 'block' },
        el('label', { class: 'feld' }, el('span', {}, 'Was soll die KI auf dieser Folie anders machen?'),
          el('textarea', { id: 'pe-notiz', rows: 3, maxlength: 2000, placeholder: 'z. B. Das Diagramm größer, die Liste weg, dafür ein Zitat aus der Quelle',
            oninput: e => { peW(PE.nr).notiz = e.target.value; peSpaeter(true); peZaehlen(); } })),
        el('label', { class: 'feld' }, el('span', {}, 'Skript zu dieser Folie ', el('span', { class: 'opt' }, 'ein Absatz je Klick')),
          el('textarea', { id: 'pe-skript', rows: 6, onfocus: peMerken, oninput: e => peSkript(e.target.value) })))));
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 1600 900'); svg.setAttribute('class', 'pe-striche'); svg.id = 'pe-striche'; svg.setAttribute('aria-hidden', 'true');
  $('pe-buehne').append(svg);
  peStiftEinrichten(svg);
  peFrame().addEventListener('load', peGeladen);
  peStreifen(); peZaehlen();
}

function peGeladen() {
  const doc = peDoc(), t = document.createElement('template');
  if (!doc?.getElementById('deck')) return status('Die Folien ließen sich nicht zum Bearbeiten öffnen. Lade die Seite neu.', true);
  t.innerHTML = doc.getElementById('deck').innerHTML;
  PE.quelle = [...t.content.children].filter(x => x.matches('section.folie'));
  PE.live = [...doc.querySelectorAll('#buehne > .folie')];
  if (!PE.live.length || PE.quelle.length !== PE.live.length) return status('Die Folien ließen sich nicht zum Bearbeiten öffnen. Lade die Seite neu.', true);
  doc.head.insertAdjacentHTML('beforeend', '<style>.folie.jetzt, .folie.jetzt * { cursor: pointer; -webkit-user-select: none; user-select: none; } .folie.jetzt [data-pe-wahl]:not([contenteditable]) { cursor: move; touch-action: none; } [contenteditable] { cursor: text !important; -webkit-user-select: text; user-select: text; outline: 3px solid #2446c8; outline-offset: 6px; }</style>');
  doc.addEventListener('click', peKlick, true);
  doc.addEventListener('pointerdown', peDruck);
  doc.addEventListener('pointermove', peZiehen);
  for (const t of ['pointerup', 'pointercancel']) doc.addEventListener(t, peLoslassen);
  doc.addEventListener('dragstart', e => e.preventDefault());
  doc.addEventListener('mousemove', peSchweben);
  doc.addEventListener('keydown', peTaste);
  peZeigen(Math.min(PE.nr, PE.live.length - 1));
}

function peZeigen(i) {
  peTextFertig();
  PE.wahl?.removeAttribute('data-pe-wahl');
  PE.nr = i; PE.wahl = PE.zug = null;
  peWin().zeigen(i, peSchritte(PE.live[i]), true);  // Endzustand: alle Klickschritte sichtbar
  for (const b of document.querySelectorAll('#pe-streifen button')) b.setAttribute('aria-current', String(+b.dataset.i === i));
  $('pe-notiz').value = PE.wuensche[i]?.notiz || '';
  $('pe-skript').value = peSkriptText(i);
  peStricheMalen(); peElement(); peBoxen();
}

function peStreifen() {
  $('pe-streifen').replaceChildren(...PE.s.folien.map((f, k) => el('li', {}, el('button', { type: 'button', 'data-i': k, 'aria-current': String(k === PE.nr), title: f.titel, onclick: () => peZeigen(k) },
    el('span', { class: 'pr-bild' }, prBild(PE.s, 'f-' + k) && el('img', { src: prBild(PE.s, 'f-' + k), alt: '' })),
    el('span', { class: 'pr-nr' }, `Folie ${k + 1}`)))));
}

function peZaehlen() {
  const n = Object.values(PE.wuensche).filter(peHatWunsch).length, b = $('pe-umsetzen');
  if (!b) return;
  b.textContent = n ? `${n === 1 ? 'Eine Folie' : n + ' Folien'} neu umsetzen` : 'Neu umsetzen';
  b.disabled = !n;
  for (const x of document.querySelectorAll('#pe-streifen button')) x.toggleAttribute('data-markiert', peHatWunsch(PE.wuensche[x.dataset.i]));
}

const peKnoepfe = () => { if ($('pe-zurueck')) $('pe-zurueck').disabled = !PE.zurueck.length; };

/* Auswählen */
function peWerkzeug(w) {
  peTextFertig();
  PE.werkzeug = w;
  if (w !== 'waehlen') peWaehlen(null);
  $('pe-buehne').dataset.werkzeug = w;
  for (const b of document.querySelectorAll('.pe-werkzeuge button')) b.setAttribute('aria-pressed', String(b.dataset.w === w));
  peElement();
}

const peZiel = t => { const f = PE.live[PE.nr]; return t instanceof peWin().Element && t !== f && f?.contains(t) && !t.closest('aside.notiz') ? t : null; };

function peKlick(e) {
  if (PE.werkzeug !== 'waehlen' || PE.text?.contains(e.target)) return;
  e.preventDefault();
  if (PE.gezogen) { PE.gezogen = false; return; }  // Ende eines Ziehens, kein neues Auswählen
  peWaehlen(peZiel(e.target));
}

function peSchweben(e) {
  const t = peZiel(e.target);
  peBox($('pe-hover'), PE.werkzeug === 'waehlen' && !PE.text && !PE.zug?.los && t !== PE.wahl ? t : null);
}

function peTaste(e) {
  if (PE.text) return;
  if ((e.key === 'Delete' || e.key === 'Backspace') && PE.wahl) { e.preventDefault(); peLoeschen(); }
  else if (e.key === 'Escape') peWaehlen(null);
  else if (PE.wahl && /^Arrow(Left|Right|Up|Down)$/.test(e.key)) {  // 8 Folienpunkte, mit Umschalt 40
    e.preventDefault();
    const l = peLage(PE.wahl), d = (e.shiftKey ? 40 : 8) * peSkala(PE.live[PE.nr]) / l.m;
    if (Date.now() - (PE.pfeilT || 0) > 1500) peMerken();  // eine Pfeil-Serie ist ein Schritt fürs Rückgängig
    PE.pfeilT = Date.now();
    peSetzen(PE.wahl, l.a + d * ((e.key === 'ArrowRight') - (e.key === 'ArrowLeft')), l.b + d * ((e.key === 'ArrowDown') - (e.key === 'ArrowUp')), true);
    peSpaeter();
  }
}

/* Verschieben: Ziehen mit Maus, Finger oder Stift. translate lässt Layout und Klickschritte der Folie in Ruhe */
const peSkala = x => x.getBoundingClientRect().width / x.offsetWidth || 1;  // Bildschirmpixel je CSS-Pixel

function peLage(x) {  // aktuelles translate und Bildschirmpixel je Einheit, in der es wirkt
  const win = peWin(), p = x.parentElement;
  const m = x instanceof win.SVGElement && x.ownerSVGElement ? x.parentNode.getScreenCTM?.()?.a : peSkala(p?.offsetWidth ? p : PE.live[PE.nr]);
  const [a = 0, b = 0] = (win.getComputedStyle(x).translate.match(/-?[\d.]+(?=px)/g) || []).map(Number);
  return { a, b, m: m || 1 };
}

function peSetzen(x, a, b, quelle) {
  const v = `${Math.round(a)}px ${Math.round(b)}px`;
  x.style.translate = v;
  if (quelle) peQuelle(x).style.translate = v;
  peBoxen();
}

function peDruck(e) {
  PE.gezogen = false;
  if (PE.werkzeug !== 'waehlen' || PE.text || e.button) return;
  const x = PE.wahl?.contains(e.target) ? PE.wahl : peZiel(e.target);
  // Finger und Stift ziehen nur, was schon ausgewählt ist; sonst scrollt die Seite wie gewohnt
  if (!x || e.pointerType !== 'mouse' && x !== PE.wahl) return;
  PE.zug = { x, id: e.pointerId, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, los: false, ...peLage(x) };
}

function peZiehen(e) {
  const z = PE.zug;
  if (!z || e.pointerId !== z.id) return;
  z.lx = e.clientX; z.ly = e.clientY;
  const dx = z.lx - z.sx, dy = z.ly - z.sy;
  if (!z.los) {
    if (Math.hypot(dx, dy) < 5) return;
    z.los = true; peMerken();
    if (PE.wahl !== z.x) peWaehlen(z.x);
    try { z.x.setPointerCapture(z.id); } catch { /* ohne Fang geht es auch, nur nicht über den Rand hinaus */ }
  }
  peSetzen(z.x, z.a + dx / z.m, z.b + dy / z.m);
}

function peLoslassen(e) {
  const z = PE.zug;
  if (!z || e.pointerId !== z.id) return;
  PE.zug = null;
  if (!z.los) return;
  PE.gezogen = true;
  peSetzen(z.x, z.a + (z.lx - z.sx) / z.m, z.b + (z.ly - z.sy) / z.m, true);
  peSpaeter();
}

function peWaehlen(x) {
  peTextFertig();
  PE.wahl?.removeAttribute('data-pe-wahl');  // nur auf der lebenden Folie, nie in der Quelle
  PE.wahl = x;
  x?.setAttribute('data-pe-wahl', '');
  peBoxen(); peElement();
}

function peElement() {
  const x = PE.wahl, p = $('pe-element');
  if (!x) return p.replaceChildren(el('h2', {}, 'Nichts ausgewählt'),
    el('p', { class: 'meta' }, PE.werkzeug === 'waehlen' ? 'Tipp auf einen Text, eine Form oder ein Diagramm auf der Folie. Dann kannst du es auf der Folie verschieben (ziehen oder Pfeiltasten) und hier Text, Farbe und Größe ändern oder es löschen.'
      : 'Zeichne rot auf die Folie, was die KI ändern soll: einkreisen, durchstreichen, mit dem Pfeil verschieben. Zum Ändern von Hand zurück auf „Auswählen“.'));
  const svg = x instanceof peWin().SVGElement, text = (svg ? x.textContent : x.innerText).replace(/\s+/g, ' ').trim();
  const art = peTextbar(x) ? 'Text' : svg ? 'Grafik' : text ? 'Gruppe' : 'Fläche';
  const farben = [...new Set([...(PE.s.looks?.[PE.s.wahl?.look]?.farben || []), '#121212', '#ffffff'].map(c => c.toLowerCase()))].slice(0, 8);
  p.replaceChildren(
    el('h2', {}, art), text && el('p', { class: 'pe-zitat' }, text.length > 90 ? text.slice(0, 90) + ' …' : text),
    peTextbar(x) && (svg
      ? el('label', { class: 'feld' }, 'Text', el('input', { value: x.textContent, onfocus: peMerken, oninput: e => { const q = peQuelle(x); x.textContent = q.textContent = e.target.value; peSpaeter(); peBoxen(); } }))
      : el('div', { class: 'knopfreihe' }, el('button', { type: 'button', class: 'knopf', onclick: peTextAendern }, 'Text ändern'))),
    el('div', { class: 'feld' }, el('span', {}, 'Farbe'), el('div', { class: 'pe-farben' },
      farben.map(c => el('button', { type: 'button', class: 'pe-farbe', style: `--c: ${c}`, 'aria-label': `Farbe ${c}`, title: c, onclick: () => peFarbe(c) })),
      el('input', { type: 'color', class: 'pe-farbe', 'aria-label': 'Andere Farbe', title: 'Andere Farbe', onchange: e => peFarbe(e.target.value) }))),
    el('div', { class: 'knopfreihe' }, el('button', { type: 'button', class: 'knopf', onclick: () => peGroesse(1 / 1.12) }, 'Kleiner'),
      el('button', { type: 'button', class: 'knopf', onclick: () => peGroesse(1.12) }, 'Größer'),
      x.parentElement !== PE.live[PE.nr] && el('button', { type: 'button', class: 'knopf', onclick: () => peWaehlen(x.parentElement) }, 'Umgebung wählen'),
      el('button', { type: 'button', class: 'knopf pe-loeschen', onclick: peLoeschen }, 'Löschen')));
}

/* Ändern von Hand: immer lebendig und in der Quelle zugleich */
function peQuelle(x) {
  const q = PE.quelle[PE.nr]?.querySelectorAll('*')[[...PE.live[PE.nr].querySelectorAll('*')].indexOf(x)];
  if (!q || q.tagName.toLowerCase() !== x.tagName.toLowerCase()) { status('Die Folie passt nicht mehr zur gespeicherten. Sie lädt neu.', true); peFrame().contentWindow.location.reload(); throw new Error('Gegenstück fehlt'); }
  return q;
}

function peMerken() { PE.zurueck.push({ nr: PE.nr, html: PE.quelle[PE.nr].outerHTML }); if (PE.zurueck.length > 40) PE.zurueck.shift(); peKnoepfe(); }

function peTextAendern() {
  const x = PE.wahl;
  if (!x) return;
  peMerken();
  PE.text = x; PE.textVorher = x.innerHTML;
  x.contentEditable = 'plaintext-only';
  if (x.contentEditable !== 'plaintext-only') x.contentEditable = 'true';
  peBoxen();
  x.focus();
  const r = peDoc().createRange(); r.selectNodeContents(x);
  const sel = peWin().getSelection(); sel.removeAllRanges(); sel.addRange(r);
  x.addEventListener('keydown', peTextTaste);
  x.addEventListener('blur', peTextFertig);
}

function peTextTaste(e) {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.blur(); }
  else if (e.key === 'Escape') { e.currentTarget.innerHTML = PE.textVorher; e.currentTarget.blur(); }
}

function peTextFertig() {
  const x = PE.text;
  if (!x) return;
  PE.text = null;
  x.removeAttribute('contenteditable'); x.removeEventListener('keydown', peTextTaste); x.removeEventListener('blur', peTextFertig);
  if (x.innerHTML === PE.textVorher) { PE.zurueck.pop(); peKnoepfe(); return peBoxen(); }
  const q = peQuelle(x);
  if (x.dataset.zahl != null) {  // Zahl, die hochzählt: die neue Zahl wird ihr Ziel
    let t = x.textContent;
    if (x.dataset.vor && t.startsWith(x.dataset.vor)) t = t.slice(x.dataset.vor.length);
    if (x.dataset.nach && t.endsWith(x.dataset.nach)) t = t.slice(0, -x.dataset.nach.length);
    t = t.trim(); t = peDoc().documentElement.lang === 'en' ? t.replace(/,/g, '') : t.replace(/\./g, '').replace(',', '.');
    if (!t || !Number.isFinite(Number(t))) { x.innerHTML = PE.textVorher; PE.zurueck.pop(); peKnoepfe(); status('Hier steht eine Zahl, die beim Zeigen hochzählt. Bitte nur eine Zahl eingeben.', true); return peBoxen(); }
    x.dataset.zahl = q.dataset.zahl = String(Number(t));
  } else {
    const k = x.cloneNode(true);
    for (const a of k.querySelectorAll('.an')) a.classList.remove('an');
    q.innerHTML = k.innerHTML;
  }
  peSpaeter(); peElement(); peBoxen();
}

function peFarbe(c) {
  const x = PE.wahl;
  if (!x) return;
  peMerken();
  const win = peWin(), cs = win.getComputedStyle(x), tag = x.tagName.toLowerCase();
  const art = /^(svg|g)$/.test(tag) ? 'color' : x instanceof win.SVGElement ? (/^(text|tspan)$/.test(tag) || cs.fill !== 'none' && !/^(line|polyline)$/.test(tag) ? 'fill' : 'stroke')
    : x.textContent.trim() ? 'color' : 'background-color';
  for (const e of [x, peQuelle(x)]) e.style.setProperty(art, c);
  peSpaeter();
}

function peGroesse(f) {
  const x = PE.wahl;
  if (!x) return;
  peMerken();
  const win = peWin(), q = peQuelle(x), svg = x instanceof win.SVGElement;
  if (!svg && x.textContent.trim()) x.style.fontSize = q.style.fontSize = `${Math.round(parseFloat(win.getComputedStyle(x).fontSize) * f * 10) / 10}px`;
  else for (const e of [x, q]) {  // Formen und Grafiken: um die eigene Mitte skalieren
    e.style.scale = String(Math.round((parseFloat(x.style.scale) || 1) * f * 100) / 100);
    if (svg) { e.style.transformBox = 'fill-box'; e.style.transformOrigin = 'center'; }
  }
  peSpaeter(); requestAnimationFrame(peBoxen);
}

function peLoeschen() {
  const x = PE.wahl;
  if (!x) return;
  peMerken();
  peQuelle(x).remove(); x.remove();
  peWaehlen(null); peSpaeter();
}

function peSkriptText(i) { return [...(peNotiz(PE.quelle[i])?.querySelectorAll('p') || [])].map(p => p.textContent.replace(/\s+/g, ' ').trim()).join('\n\n'); }

function peSkript(text) {  // ein Absatz je Klickschritt; unveränderte Absätze behalten ihre Auszeichnung
  const q = PE.quelle[PE.nr], live = PE.live[PE.nr];
  if (!peNotiz(q)) { const a = document.createElement('aside'); a.className = 'notiz'; q.append(a); live.append(peDoc().importNode(a, true)); }
  const alte = [...peNotiz(q).querySelectorAll('p')], max = peSchritte(live);
  const neu = text.split(/\n\s*\n/).map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean).map((t, k) => {
    const a = alte[k];
    if (a && a.textContent.replace(/\s+/g, ' ').trim() === t) return a;
    const p = document.createElement('p'); p.dataset.s = a?.dataset.s ?? Math.min(k, max); p.textContent = t;
    return p;
  });
  peNotiz(q).replaceChildren(...neu);
  peNotiz(live).replaceChildren(...neu.map(p => peDoc().importNode(p, true)));
  peSpaeter();
}

/* Rückgängig: Folie (Quelle) oder Striche wie vorher; eine Folie lädt dafür neu */
async function peRueckgaengig() {
  const x = PE.zurueck.pop();
  peKnoepfe();
  if (!x) return;
  if (x.striche) { peW(x.nr).striche = x.striche; PE.wOffen.add(x.nr); peSpaeter(true); peZaehlen(); return x.nr === PE.nr ? peStricheMalen() : peZeigen(x.nr); }
  const t = document.createElement('template'); t.innerHTML = x.html;
  PE.quelle[x.nr] = t.content.firstElementChild; PE.offen.add(x.nr); PE.nr = x.nr;
  await peSpeichern();
  peFrame().contentWindow.location.reload();
}

/* Speichern: gesammelt, nacheinander, bei Fehlern bleibt es offen */
function peSpaeter(wunsch) {
  (wunsch ? PE.wOffen : PE.offen).add(PE.nr);
  clearTimeout(PE.sT); PE.sT = setTimeout(peSpeichern, 700);
  peStand('Speichert …');
}

/* Rot zeichnen: Stift und Pfeil in Bühnenpunkten (1600 × 900), auch mit Finger oder Pencil */
function peStiftEinrichten(svg) {
  const punkt = e => { const r = svg.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 1600), Math.round((e.clientY - r.top) / r.height * 900)]; };
  let strich = null, pfad = null;
  svg.addEventListener('pointerdown', e => {
    if (PE.werkzeug === 'waehlen' || e.button > 0) return;
    e.preventDefault(); svg.setPointerCapture(e.pointerId);
    strich = { a: PE.werkzeug, p: [punkt(e)] };
    pfad = document.createElementNS(SVG_NS, 'path');
    if (strich.a === 'pfeil') pfad.setAttribute('marker-end', 'url(#pe-spitze)');
    svg.append(pfad);
  });
  svg.addEventListener('pointermove', e => {
    if (!strich) return;
    const q = punkt(e), l = strich.p.at(-1);
    if (strich.a === 'pfeil') strich.p = [strich.p[0], q];
    else if (Math.hypot(q[0] - l[0], q[1] - l[1]) >= 4 && strich.p.length < 600) strich.p.push(q);
    pfad.setAttribute('d', 'M' + strich.p.map(x => x.join(' ')).join('L'));
  });
  const ende = () => {
    if (!strich) return;
    const s = strich, w = peW(PE.nr);
    strich = null;
    if (s.p.length > 1 && (s.p.length > 3 || Math.hypot(s.p[1][0] - s.p[0][0], s.p[1][1] - s.p[0][1]) > 20) && w.striche.length < 80) {
      PE.zurueck.push({ nr: PE.nr, striche: structuredClone(w.striche) });
      w.striche.push(s); peSpaeter(true); peZaehlen(); peKnoepfe();
    }
    peStricheMalen();
  };
  svg.addEventListener('pointerup', ende); svg.addEventListener('pointercancel', ende);
}

function peStricheMalen() {
  $('pe-striche').innerHTML = '<defs><marker id="pe-spitze" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z"/></marker></defs>'
    + (PE.wuensche[PE.nr]?.striche || []).map(s => `<path d="M${s.p.map(q => q.join(' ')).join('L')}"${s.a === 'pfeil' ? ' marker-end="url(#pe-spitze)"' : ''}/>`).join('');
}

function peStricheWeg() {
  const w = peW(PE.nr);
  if (!w.striche.length) return;
  PE.zurueck.push({ nr: PE.nr, striche: w.striche });
  w.striche = []; peSpaeter(true); peStricheMalen(); peZaehlen(); peKnoepfe();
}

async function peUmsetzen(e) {
  const b = e.currentTarget;
  b.disabled = true; b.textContent = 'Startet …';
  try { await peSpeichern(); await api('folien/umsetzen', { id: PE.s.id }); location.hash = `#/praesentation/${PE.s.id}`; }
  catch (err) { status(err.message, true); peZaehlen(); }
}
