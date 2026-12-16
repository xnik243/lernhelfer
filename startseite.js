// Alles Gezeichnete entsteht aus dem echten Layout: Schriftzug, Kästen, Pfeil, Häkchen, Textmarker.
// Kein Font für die Handschrift; die Striche sind Pfade mit kleinen, festen Zufallsabweichungen.
if (location.hash && !["#wer", "#beispiel"].includes(location.hash)) location.replace("app" + location.search + location.hash); // alte Links auf /#… (Mails, Lesezeichen) gehören in die App
const schrift = document.querySelector(".schrift");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const n1 = (v) => v.toFixed(1);

// Großbuchstaben als Einzelstriche, Höhe 100, Grundlinie bei 100
const ZEICHEN = {
  L: [50, ["M6 2Q4 52 7 99", "M6 98Q26 95 50 99"]],
  E: [50, ["M7 3Q5 52 7 98", "M8 4Q28 1 48 5", "M8 50Q24 47 41 50", "M7 97Q28 99 50 95"]],
  R: [54, ["M7 99Q5 52 8 3", "M8 4C38-1 56 12 51 29C47 45 28 50 9 49", "M25 50Q38 72 54 99"]],
  N: [58, ["M6 99Q5 52 7 4", "M7 4Q30 52 52 98", "M52 98Q54 52 51 2"]],
  H: [56, ["M6 2Q4 52 7 99", "M51 3Q53 52 50 99", "M7 51Q29 47 51 52"]],
  F: [46, ["M7 99Q5 52 8 3", "M8 4Q28 1 46 6", "M8 51Q23 48 38 51"]],
};

let zeit = 200; // Zeitpunkt des nächsten Strichs im Auftakt, in ms
const zug = (d, cls, dauer, extra = "") => {
  const s = `<path class="zug ${cls}" pathLength="1" d="${d}" data-v="${zeit}" data-t="${dauer}"${extra}/>`;
  zeit += dauer * 0.8;
  return s;
};

function schriftzug() {
  const r = rng(7);
  let x = 6;
  let out = "";
  for (const c of "LERNHELFER") {
    const [w, ps] = ZEICHEN[c];
    const rot = (r() - 0.5) * 5;
    const dy = (r() - 0.5) * 6;
    out += `<g transform="translate(${n1(x)} ${n1(10 + dy)}) rotate(${n1(rot)} ${w / 2} 50)">${ps.map((p) => zug(p, "", 70)).join("")}</g>`;
    x += w + 17;
  }
  schrift.setAttribute("viewBox", `0 0 ${Math.ceil(x)} 124`);
  schrift.innerHTML = `<defs><filter id="rau" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="1" seed="3"/><feDisplacementMap in="SourceGraphic" scale="2.4"/></filter></defs><g filter="url(#rau)">${out}</g>`;
  document.body.classList.add("gezeichnet");
}

schriftzug();

// Eigene Beispiele. Auswahl und Korrekturen bleiben nur im geöffneten Tab.
const aufgaben = [
  {
    wahl: ['Die Kurve verschiebt sich nach rechts.', 'Wir bewegen uns auf derselben Kurve.', 'Die Kurve verschiebt sich nach links.'],
    richtig: 1, warum: 'Nur der eigene Preis sinkt. Bei 2 Euro wollen mehr Leute Kaffee kaufen. Das ist ein neuer Punkt auf derselben Kurve.',
    merk: 'Eigener Preis → Bewegung auf der Kurve'
  },
  {
    titel: 'Jetzt wird Tee teurer', fall: 'Tee und Kaffee sind hier Ersatzprodukte. Der Kaffeepreis bleibt gleich.',
    frage: 'Was passiert mit der Nachfrage nach Kaffee?',
    wahl: ['Die Kurve verschiebt sich nach rechts.', 'Wir bewegen uns auf derselben Kurve.', 'Die Kurve verschiebt sich nach links.'],
    richtig: 0, warum: 'Wer bislang Tee getrunken hat, steigt eher auf Kaffee um. Bei gleichem Kaffeepreis wird mehr nachgefragt. Die ganze Kurve rückt nach rechts.',
    merk: 'Anderer Einfluss → neue Nachfragekurve'
  },
  {
    titel: 'Die Mensa reagiert', fall: 'Bei jedem Preis wollen jetzt mehr Menschen Kaffee. Das Angebot steigt mit dem Preis, die Nachfrage fällt. Beide Kurven schneiden sich weiterhin.',
    frage: 'Was passiert im neuen Gleichgewicht?',
    wahl: ['Der Preis sinkt, die Menge steigt.', 'Der Preis steigt, die Menge sinkt.', 'Preis und Menge steigen.'],
    richtig: 2, warum: 'Zum alten Preis reicht der Kaffee nicht aus. Der neue Schnittpunkt liegt auf der unveränderten Angebotskurve weiter rechts und höher.',
    merk: 'Mehr Nachfrage bei unveränderter Angebotskurve'
  }
];
const transfer = [
  ['Das Busticket wird billiger. Alles andere bleibt gleich.', 'Was passiert bei fallender Nachfragekurve?', ['Mehr Fahrten auf derselben Kurve.', 'Die Kurve verschiebt sich nach rechts.'], 0, 'Der eigene Preis des Tickets ist gefallen.'],
  ['Parken wird teurer. Bus und Auto sind Ersatzmöglichkeiten. Der Buspreis bleibt gleich.', 'Was passiert mit der Busnachfrage?', ['Ein anderer Punkt auf der Kurve.', 'Die Kurve verschiebt sich nach rechts.'], 1, 'Bei gleichem Buspreis wollen mehr Menschen mitfahren.'],
  ['Mehr Menschen wollen bei jedem Preis ins Kino. Das Angebot steigt mit dem Preis, die Nachfrage fällt. Beide Kurven schneiden sich weiterhin.', 'Was steigt im neuen Gleichgewicht?', ['Nur die Menge.', 'Preis und Menge.'], 1, 'Der neue Schnittpunkt liegt höher und weiter rechts.']
];
const fall = document.getElementById('fall'), original = fall.innerHTML, nummer = document.getElementById('nummer');
const antwort = document.getElementById('antwort'), weiter = document.getElementById('weiter');
const falsche = [];
let korrigiert = 0;
function text(tag, inhalt, klasse) {
  const x = document.createElement(tag); x.textContent = inhalt;
  if (klasse) x.className = klasse;
  return x;
}
function aktion(label, fn) {
  const b = text('button', label, 'go');
  b.type = 'button'; b.onclick = fn;
  weiter.replaceChildren(b);
}
function fokus(x) {
  x.tabIndex = -1;
  x.focus({ preventScroll: true });
  if (x.getBoundingClientRect().top < 10 || x.getBoundingClientRect().top > innerHeight - 80)
    x.scrollIntoView({ block: 'center' });
}
function runde(i, probe = false) {
  const nr = probe ? falsche[i] : i;
  const [situation, frage, wahl, richtig, warum] = transfer[nr];
  const a = probe ? { titel: 'Auf einen neuen Fall anwenden', fall: situation, frage, wahl, richtig, warum } : aufgaben[i];
  nummer.textContent = probe ? `Nochmal · ${i+1} von ${falsche.length}` : `${i+1} von 3`;
  antwort.replaceChildren(); weiter.replaceChildren();
  if (nr === 0 && !probe) fall.innerHTML = original;
  else {
    const optionen = document.createElement('div'); optionen.id = 'optionen';
    fall.replaceChildren(text('h2', a.titel), text('p', a.fall), text('p', a.frage, 'frage'), optionen);
  }
  const optionen = document.getElementById('optionen');
  a.wahl.forEach((v, j) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.append(text('span', 'ABC'[j]), text('span', v));
    b.onclick = e => {
      const passt = j === a.richtig;
      if (!probe && !passt) falsche.push(nr);
      if (probe && passt) korrigiert++;
      for (const [n, k] of [...optionen.children].entries()) {
        k.disabled = true;
        k.className = n === a.richtig ? 'richtig' : n === j ? 'daneben' : '';
      }
      antwort.replaceChildren(text('strong', passt ? 'Richtig.' : `Hier passt ${'ABC'[a.richtig]}.`), ' ' + a.warum);
      antwort.classList.toggle('bewegt', !!e.detail);
      const mehr = i + 1 < (probe ? falsche.length : 3);
      aktion(mehr ? 'Nächste Frage →' : !probe && falsche.length ? 'Ähnlichen Fall probieren →' : 'Meine Auswertung →',
        () => mehr ? runde(i + 1, probe) : !probe && falsche.length ? runde(0, true) : ergebnis());
      weiter.firstChild.focus({ preventScroll: true });
      if (weiter.getBoundingClientRect().bottom > innerHeight - 8) weiter.scrollIntoView({ block: 'end' });
    };
    optionen.append(b);
  });
  if (probe || i || location.hash === '#beispiel') fokus(fall.firstElementChild);
}
function ergebnis() {
  nummer.textContent = 'Auswertung';
  fall.replaceChildren(text('h2', `${3 - falsche.length} von 3 auf Anhieb richtig`));
  if (falsche.length) fall.append(text('p', `Neue Beispiele · ${korrigiert} von ${falsche.length} richtig gelöst.`));
  const liste = document.createElement('ul');
  aufgaben.forEach((a,i) => liste.append(text('li', (falsche.includes(i) ? 'Nochmal ansehen · ' : 'Richtig · ') + a.merk)));
  fall.append(liste);
  antwort.textContent = 'Wie würdest du den Unterschied einem Freund erklären, ohne das Wort „Kurve“ zu benutzen?';
  aktion('Nochmal üben', () => { falsche.length = 0; korrigiert = 0; runde(0); fokus(fall.firstElementChild); });
  const a = text('a', 'Mit meinen Fächern lernen →', 'go'); a.href = 'app';
  weiter.prepend(a); fokus(fall.firstElementChild);
}
runde(0);

// Prüfen lassen: ChatGPT bzw. Claude öffnen gleich mit einer kritischen Frage zum öffentlichen Code (gleicher Text wie pruefFrage() in index.html)
const datei = (n) => new URL(n, location.href).href;
// Links als Variablen, damit im Prompt-Text keine Anführungszeichen stehen (Editoren machen daraus gern “ ” und dann bricht das ganze Skript)
const ps1 = datei("einrichten.ps1"), sh = datei("einrichten-mac.sh"), py = datei("holen.py");
const h = location.host;
const frage = `Ein Mitstudent hat ein kleines Open-Source-Programm gebaut, das Kursunterlagen aus OLAT (Uni-Lernportal) holt. Ich soll es auf meinem PC oder Mac einrichten. Bevor ich das mache, will ich wissen, ob der Code sauber ist. Hier sind die Dateien:
- ${ps1} (Einrichten am PC)
- ${sh} (Einrichten am Mac)
- ${py} (das Programm selbst)

Schau dir den Code an und sag mir: Ist das sicher? Konkret: Enthält der Code einen Virus, Trojaner, Keylogger, Ransomware, Adware oder eine andere Form von Schadsoftware? Gibt es versteckten Schadcode, Backdoors oder Datenabfluss an Dritte? Braucht es Administratorrechte?

Fass dich kurz und sag mir am Ende klar, ob es laut deiner Analyse Schadsoftware ist oder nicht. Falls du die Links nicht öffnen kannst, sag es, dann lade ich die Dateien hoch.`;
for (const a of document.querySelectorAll(".pk")) {
  a.href = a.dataset.ki === "claude" ? `https://claude.ai/new?q=${encodeURIComponent(frage)}` : `https://chatgpt.com/?hints=search&q=${encodeURIComponent(frage)}`;
}
document.querySelector("#frage-kopieren").addEventListener("click", async (e) => {
  const knopf = e.currentTarget;
  try {
    await navigator.clipboard.writeText(frage);
    knopf.textContent = "kopiert";
  } catch {
    knopf.textContent = "ging nicht, bitte über ChatGPT fragen";
  }
});

// Ohne Foto (ich.jpg fehlt) fällt der Rahmen weg und der Text steht allein
const ich = document.querySelector(".ich");
const bild = ich.querySelector(".foto img");
if (bild.complete && !bild.naturalWidth) ich.classList.add("ohne-foto");
else bild.addEventListener("error", () => ich.classList.add("ohne-foto"));

const zettel = document.getElementById('p-zettel'), warum = document.getElementById('warum');
warum.onclick = () => {
  zettel.hidden = !zettel.hidden;
  warum.setAttribute('aria-expanded', String(!zettel.hidden));
  warum.textContent = zettel.hidden ? 'Erklär mir die markierte Stelle' : 'Erklärung ausblenden';
  if (!zettel.hidden) document.getElementById('testen').scrollIntoView({block:'nearest'});
};
document.getElementById('testen').onclick = () => {
  document.getElementById('probe').hidden = true;
  document.getElementById('quiz').hidden = false;
  fall.querySelector('h2').focus();
  document.getElementById('beispiel').scrollIntoView({block:'nearest'});
};
