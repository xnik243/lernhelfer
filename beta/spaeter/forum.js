// Forum, Nachrichten und „Kommt bald“: in der Beta ausgeblendet (betaWeg in beta/app.html), darum lädt es niemand
/* ---------- Kommt bald: geplante Funktionen als unscharfe Skizze; „Will ich haben“ zählt echte Nachfrage (nur mit Konto) ---------- */
const BALD = [
  { id: 'notizen', titel: 'Notizen in der Vorlesung', text: 'Schreib am iPad mit, direkt neben den Folien der Einheit. Kreis ein, was du nicht verstehst: Der Lernhelfer ergänzt es aus deinen Unterlagen und zeigt dir die Folie, auf der es steht.',
    notizen: ['Die Folien der Einheit sind schon da.', 'Mit Stift oder Tastatur, wie du magst.', 'Einkreisen: Der Zettel kommt aus deinen Folien, mit Quelle.'] },
  { id: 'obsidian', titel: 'Dein Semester in Obsidian', text: 'Obsidian ist eine kostenlose Notiz-App, die zeigt, wie alles zusammenhängt. Du nimmst deine Wochenausgaben dorthin mit, und die Begriffe sind schon verknüpft, auch zwischen den Fächern.',
    notizen: ['In deiner Ausgabe siehst du davon nichts.', 'Jeder Begriff wird eine eigene Notiz mit Definition.', 'Elastizität aus VWL hängt an der Ableitung aus Mathe.'],
    hinweis: ['Fahr mit der Maus über einen Begriff, um seine Notiz zu öffnen.', 'Tipp auf einen Begriff, um seine Notiz zu öffnen.'] },
  { id: 'radar', titel: 'Kurs-Radar', text: 'Woran dein Kurs gerade hängt: welche Themen und Fragen vielen schwerfallen, nur zusammengezählt, nie wer. So weißt du, wo du genauer hinschauen solltest.',
    notizen: ['Gezählt wird nur, was im Kurs danebengeht. Nie, wer.', 'Die Themen, an denen gerade viele hängen.', 'Ein Tipp führt dich zu den passenden Folien.'] }];

// Notizen: iPad, links die Folie, rechts wird getippt und geschrieben; Lasso um „ε = ?“, ein Zettel erklärt es und zeigt auf die Folie
function notizSzene() {
  const LASSO = 'M712 238C712 214 770 204 814 210C846 215 852 254 834 272C812 292 742 291 724 273C713 262 711 250 716 236C720 228 727 224 733 222';
  const ZY = [438, 466, 488, 524, 556, 594];
  return buehne('notizen', 'Vorschau: links die Folie der Einheit, rechts deine Notizen. Du kreist eine Frage ein, ein Zettel erklärt sie und zeigt auf die Folie, auf der es steht.', `<defs>
<pattern id="bh-raster" width="18" height="18" patternUnits="userSpaceOnUse"><circle class="bh-punkt" cx="9" cy="9" r="1.15"/></pattern>
<clipPath id="bh-c-tipp"><rect x="524" y="126" width="0" height="40"/></clipPath>
<mask id="bh-m-lasso" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="690"><path d="${LASSO}" pathLength="1" fill="none" stroke="#fff" stroke-width="12"/></mask>
${ZY.map((y, i) => `<clipPath id="bh-c${i}" class="bh-zeile"><rect x="588" y="${y - 24}" width="0" height="34"/></clipPath>`).join('')}</defs>
<rect class="bh-geraet" x="12" y="12" width="976" height="666" rx="50"/><rect class="bh-geraet-2" x="15" y="14" width="972" height="663" rx="52" transform="rotate(-.22 500 345)"/>
<circle class="bh-kamera" cx="500" cy="28" r="3.6"/><rect class="bh-schirm" x="44" y="44" width="912" height="602" rx="20"/>
<path class="bh-links" d="M45 94H496V645H64Q45 645 45 626Z"/><path fill="url(#bh-raster)" d="M496 94H955V626Q955 645 936 645H496Z"/>
<circle class="bh-fach" cx="70" cy="69" r="5.5"/><text class="bh-leiste" x="84" y="75">VWL · VO 9 · Elastizität</text>
<path class="bh-wz-mark" d="M-19-15C-8-16.5 8-15.5 19-16L19.6 14.5C8 15.8-8 15-19.4 15.6Z"/>
<g class="bh-wz"><path transform="translate(744 69)" d="M-8 8l2-6 11-11 4 4-11 11zM3-7l4 4"/><path transform="translate(790 69)" d="M-9 10h8M-5 6l2-5 8-8 5 5-8 8z"/>
<path transform="translate(836 69)" d="M2 2c-7 1-12-2-12-6s5-7 11-7 11 3 11 7-4 6-10 6M-3 1c-3 3-2 7 2 8"/><path transform="translate(882 69)" d="M-11-7h22v14h-22zM-7-2.5h.01M-3-2.5h.01M1-2.5h.01M5-2.5h.01M-5 2.5h10"/></g>
<path class="bh-linie" d="M45 94H955M496 94V645"/>
<rect class="bh-folie" x="66" y="114" width="408" height="510" rx="6"/>
<text class="bh-folie-titel" x="88" y="154">Preiselastizität der Nachfrage</text><text class="bh-klein" x="454" y="154" text-anchor="end">14</text>
<path class="bh-balken" d="M90 184H380M90 204H316M90 224H352"/>
<path class="bh-achse" d="M110 262V498H448M104 272L110 260L116 272M438 492L450 498L438 504"/><text class="bh-achsname" x="90" y="276">P</text><text class="bh-achsname" x="440" y="526">Q</text>
<path class="bh-hilfe" d="M182 366V498M182 366H110M266 428V498M266 428H110"/><path class="bh-kurve" d="M130 280C170 392 262 452 436 472"/>
<circle class="bh-pkt" cx="182" cy="366" r="4.5"/><circle class="bh-pkt" cx="266" cy="428" r="4.5"/>
<path class="bh-folie-mark" d="M82 562C150 559 230 561 308 558L310 590C230 593 150 590 81 593Z"/>
<text class="bh-formel" x="90" y="582">ε = (ΔQ / Q) : (ΔP / P)</text>
<g class="bh-notiz">
<text class="bh-tipp" x="528" y="152" clip-path="url(#bh-c-tipp)">Elastizität</text><path class="bh-caret" d="M0 130V160"/>
<path class="bh-hand" pathLength="1" d="M532 196V300H676"/><path class="bh-hand" pathLength="1" d="M546 206C564 262 604 284 668 290"/>
<path class="bh-hand" pathLength="1" d="M532 340c6-7 11 5 17-1s9-7 14-1 8 5 13-1M572 338c5-6 9 4 15-1s10-5 15 0M607 341c7-7 12 5 19-1s9-5 14 1 7 3 12-2"/>
<path class="bh-hand" pathLength="1" d="M532 372c6-6 10 5 16 0s9-6 15 0M570 371c6-7 11 5 17 0s10-5 16 0 9 4 15-1M622 372c5-5 9 4 14 0"/>
<path class="bh-hand" pathLength="1" d="M748 230C740 223 726 225 726 235C726 242 733 245 742 245C731 245 722 249 723 258C724 268 739 271 750 264"/>
<path class="bh-hand" pathLength="1" d="M764 243L786 242M764 255L787 254"/>
<path class="bh-hand" pathLength="1" d="M800 233C802 223 820 221 823 231C825 239 814 243 812 251L812 255M812 267L812.4 268.2"/>
<path class="bh-lasso" pathLength="1" mask="url(#bh-m-lasso)" d="${LASSO}"/>
<path class="bh-pfeil" pathLength="1" d="M570 590C520 612 404 616 344 586"/><path class="bh-pfeil bh-pfeil-spitze" d="M350.6 596L344 586L356 585.3"/>
<g class="bh-zettel"><path class="bh-zettel-flaeche" d="M574 404L924 398L928 612L578 616Z"/>
<text class="bh-z-titel" x="596" y="${ZY[0]}" clip-path="url(#bh-c0)">Preiselastizität der Nachfrage</text>
<text class="bh-z-text" x="596" y="${ZY[1]}" clip-path="url(#bh-c1)">Um wie viel Prozent ändert sich die Nachfrage,</text>
<text class="bh-z-text" x="596" y="${ZY[2]}" clip-path="url(#bh-c2)">wenn der Preis um 1 % steigt?</text>
<text class="bh-z-formel" x="596" y="${ZY[3]}" clip-path="url(#bh-c3)">ε = (ΔQ / Q) : (ΔP / P)</text>
<text class="bh-z-text" x="596" y="${ZY[4]}" clip-path="url(#bh-c4)">|ε| &gt; 1 elastisch, |ε| &lt; 1 unelastisch</text>
<g clip-path="url(#bh-c5)"><path class="bh-z-pfeil" d="M598 589h15M598 589l5-4.5M598 589l5 4.5"/><text class="bh-z-quelle" x="620" y="${ZY[5]}">Aus VO 9, Folie 14</text></g></g></g>
<g class="bh-stift"><rect class="bh-stift-koerper" x="17" y="-6.5" width="176" height="13" rx="6.5"/><path class="bh-stift-koerper" d="M17.5-6.2L1.5 0 17.5 6.2"/><path class="bh-stift-spitze" d="M1.5 0L6.5-2V2Z"/><path class="bh-stift-band" d="M166-6.5V6.5"/></g>`, 13.6, (svg, ab, aus) => {
    const q = s => svg.querySelector(s);
    const zuege = [...svg.querySelectorAll('.bh-hand'), q('#bh-m-lasso path')], laengen = [], zeilen = [...svg.querySelectorAll('.bh-zeile rect')];
    const tipp = q('.bh-tipp'), tippClip = q('#bh-c-tipp rect'), caret = q('.bh-caret'), stift = q('.bh-stift'), wz = q('.bh-wz-mark'), lasso = q('.bh-lasso'),
      zettel = q('.bh-zettel'), pfeil = q('.bh-pfeil'), spitze = q('.bh-pfeil-spitze'), mark = q('.bh-folie-mark'), notiz = q('.bh-notiz');
    // Takt in Sekunden: Achsen, Kurve, zwei Zeilen Schrift, ε, =, ?, Lasso
    const STRICH = [[2.4, 3.1], [3.35, 3.95], [4.25, 4.85], [5.05, 5.55], [5.9, 6.25], [6.35, 6.6], [6.7, 7.05], [7.4, 8.4]], WZ = [744, 790, 836, 882];
    let tippB = 0, pfeilL = 0;
    const punkt = (i, p) => { const P = zuege[i].getPointAtLength(p * laengen[i]); return [P.x, P.y]; };
    // Stift: fährt jeden Strich genau nach, hebt dazwischen kurz ab, kommt von rechts unten und geht dorthin zurück
    function stiftOrt(t) {
      if (t < 1.9 || t > 8.9) return null;
      if (t < STRICH[0][0]) { const e = aus(ab(t, 1.9, STRICH[0][0])), [x, y] = punkt(0, 0); return [x + (1 - e) * 160, y + (1 - e) * 220, e]; }
      for (let i = 0; i < STRICH.length; i++) {
        const [a, b] = STRICH[i];
        if (t > b) continue;
        if (t >= a) return [...punkt(i, ab(t, a, b)), 1];
        const e = aus(ab(t, STRICH[i - 1][1], a)), [x0, y0] = punkt(i - 1, 1), [x1, y1] = punkt(i, 0);
        return [x0 + (x1 - x0) * e, y0 + (y1 - y0) * e - Math.sin(e * Math.PI) * 12, 1];
      }
      const e = aus(ab(t, 8.4, 8.9)), [x, y] = punkt(STRICH.length - 1, 1);
      return [x + e * 180, y + e * 260, 1 - e];
    }
    return t => {
      if (!laengen.length) { zuege.forEach(z => laengen.push(z.getTotalLength())); pfeilL = pfeil.getTotalLength(); }
      tippB = tipp.getComputedTextLength() || tippB;  // jedes Mal: die Schrift kann später geladen sein
      const k = Math.round(ab(t, 0.5, 1.7) * 11) / 11, tx = 528 + tippB * k;  // „Elastizität“: 11 Anschläge
      tippClip.setAttribute('width', tippB * k + 4);
      caret.setAttribute('transform', `translate(${tx + 3} 0)`);
      caret.style.opacity = t > 0.3 && t < 2.2 && (t < 1.75 || t % 0.8 < 0.45) ? 1 : 0;
      wz.setAttribute('transform', `translate(${WZ[t < 1.9 || t > 15.4 ? 3 : t < 7.3 ? 0 : 2]} 69)`);
      zuege.forEach((z, i) => { z.style.strokeDashoffset = 1 - ab(t, ...STRICH[i]); });
      lasso.style.strokeDashoffset = t > 8.4 ? -(t - 8.4) * 0.02 : 0;  // laufende Ameisen
      const s = stiftOrt(t);
      stift.style.opacity = s ? s[2] : 0;
      if (s) stift.setAttribute('transform', `translate(${s[0]} ${s[1]}) rotate(-52)`);
      const z = aus(ab(t, 8.8, 9.3));
      zettel.style.opacity = z;
      zettel.setAttribute('transform', `translate(776 282) scale(${0.86 + 0.14 * z}) rotate(${-2.2 + 1.2 * z}) translate(-776 -282)`);
      zeilen.forEach((r, i) => r.setAttribute('width', 340 * aus(ab(t, 9.3 + i * 0.32, 9.66 + i * 0.32))));
      const pf = aus(ab(t, 11.3, 11.85));  // erst wenn der Zettel steht: Pfeil zur Folie, dann der Marker dort
      pfeil.style.strokeDashoffset = 1 - pf;
      spitze.style.opacity = ab(t, 11.78, 11.9);
      mark.style.transform = `scaleX(${aus(ab(t, 11.75, 12.25))})`;
      notiz.style.opacity = mark.style.opacity = 1 - ab(t, 15.2, 15.8);
      const zeile = ZY[Math.min(5, Math.floor((t - 9.3) / 0.32))] - 8, pp = t > 11.3 && t < 11.95 && pfeil.getPointAtLength(pf * pfeilL);
      return t < 1.9 ? [tx, 146] : s && t < 8.5 ? s : t < 9.3 ? [772, 250] : t < 11.3 ? [720, zeile] : pp ? [pp.x, pp.y] : t < 13.4 ? [210, 574] : t < 15.3 ? [750, 480] : [600, 160];
    };
  });
}

// Kurs-Radar: Hörsaal von oben, im Saal kommen Antworten an; die falschen fliegen ohne Sitzplatz ins Radar am Handy,
// dort werden sie zu Themen und Anteilen. Das größte wird eingekreist, ein Tipp führt zum Nachschauen.
function radarSzene() {
  const f1 = n => n.toFixed(1), ort = (r, a) => [305 + r * Math.sin(a * Math.PI / 180), 700 - r * Math.cos(a * Math.PI / 180)], p = ([x, y]) => `${f1(x)} ${f1(y)}`;
  // 24 Antworten (Reihe, Winkel, falsch), von links nach rechts eingesammelt; welches Thema die k-te falsche trifft: ZU
  const MARKEN = [[0, -14, 0], [0, 9, 1], [1, -18, 1], [1, 2, 0], [1, 16, 0], [2, -10, 0], [2, 0, 1], [2, 12, 0], [3, -20, 0], [3, -4, 1], [3, 18, 1], [4, -13, 0],
    [4, 6, 0], [4, 20, 1], [5, -21, 1], [5, -2, 0], [5, 14, 0], [6, -16, 0], [6, 4, 1], [6, 19, 0], [7, -20, 0], [7, -9, 1], [7, 11, 0], [7, 22, 1]]
    .map(([r, a, f]) => { const [x, y] = ort(180 + r * 60, a); return { x, y: y - 13, f }; }).sort((m, n) => m.x - n.x);
  const FALSCH = MARKEN.filter(m => m.f), ZU = [0, 0, 1, 0, 2, 0, 1, 0, 2, 1], RC = [780, 262];
  const THEMEN = [{ n: 'Elastizität', p: [822, 222], q: 0.64 }, { n: 'Konsumentenrente', p: [716, 300], q: 0.41 }, { n: 'Steuerinzidenz', p: [800, 336], q: 0.23 }];
  return buehne('radar', 'Vorschau: Im Hörsaal kommen Antworten aus den Übungen an. Die falschen fliegen ohne Namen ins Kurs-Radar am Handy, dort steht, bei welchen Themen gerade viele hängen.', `
<path class="bh-achse" d="M${p(ort(120, -25))}L${p(ort(640, -25))}A640 640 0 0 1 ${p(ort(640, 25))}L${p(ort(120, 25))}Z"/>
<path class="bh-r-sitz" stroke-dasharray="13 11" d="${[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const r = 180 + i * 60; return `M${p(ort(r, -23))}A${r} ${r} 0 0 1 ${p(ort(r, 23))}`; }).join('')}"/>
<path class="bh-balken" d="M${p(ort(126, -19))}L${p(ort(126, 19))}"/><rect class="bh-r-pult" x="283" y="548" width="44" height="16" rx="3"/>
<text class="bh-r-kurs" x="305" y="630" text-anchor="middle">VWL · 212 im Kurs</text>
<rect class="bh-geraet" x="636" y="22" width="288" height="646" rx="46"/><rect class="bh-geraet-2" x="638" y="24" width="285" height="643" rx="48" transform="rotate(-.3 780 345)"/>
<rect class="bh-schirm" x="648" y="34" width="264" height="622" rx="36"/><rect class="bh-r-insel" x="752" y="46" width="56" height="17" rx="8.5"/>
<text class="bh-r-kopf" x="668" y="112">Kurs-Radar</text><text class="bh-klein" x="668" y="132">VWL · diese Woche</text>
<circle class="bh-r-ringe" cx="780" cy="262" r="100"/><circle class="bh-r-ringe" cx="780" cy="262" r="66"/><circle class="bh-r-ringe" cx="780" cy="262" r="33"/><path class="bh-r-ringe" d="M680 262H880M780 162V362"/>
<g transform="translate(780 262)"><g class="bh-r-dreh"><path class="bh-r-keil" d="M0 0L100 0A100 100 0 0 0 76.6-64.3Z"/><path class="bh-r-strahl" d="M0 0H100"/></g></g>
<text class="bh-r-titel" x="668" y="406">Wo es gerade hängt</text><text class="bh-klein" x="668" y="424">Anteil falscher Antworten im Kurs</text>
<g class="bh-r-lauf">
${THEMEN.map(th => `<g class="bh-r-blip"><circle cx="${th.p[0]}" cy="${th.p[1]}" r="0"/><text class="bh-r-name" x="${th.p[0] + 12}" y="${th.p[1] + 4}">${th.n}</text></g>`).join('')}
${THEMEN.map((th, i) => `<g class="bh-r-reihe"><text class="bh-r-zeile" x="668" y="${456 + i * 40}">${th.n}</text><text class="bh-r-prozent" x="892" y="${456 + i * 40}" text-anchor="end">0 %</text><rect class="bh-r-balken${i ? '' : ' vorn'}" x="668" y="${464 + i * 40}" width="0" height="7" rx="3.5"/></g>`).join('')}
<path class="bh-r-kreis" pathLength="1" d="M676 438C744 430 852 431 897 443C913 451 909 474 874 479C806 486 704 484 669 475C651 469 653 447 684 437"/>
<g class="bh-r-karte"><path class="bh-r-blatt" d="M656 566L904 562L906 646L654 648Z"/><text class="bh-r-k-titel" x="672" y="590">Elastizität</text><text class="bh-klein" x="890" y="590" text-anchor="end">VO 9</text>
<text class="bh-r-k-text" x="672" y="609">Hier hängen gerade viele im Kurs.</text><rect class="bh-r-knopf" x="668" y="618" width="224" height="24" rx="12"/><text class="bh-r-k-knopf" x="780" y="634.5" text-anchor="middle">Genauer hinschauen</text></g>
${MARKEN.map(m => `<path class="bh-r-marke${m.f ? ' falsch' : ''}" d="${m.f ? 'M-5.5-5.5l11 11M5.5-5.5l-11 11' : 'M-6 0l4.5 5 8-11'}"/>`).join('')}
${FALSCH.map(() => '<circle class="bh-r-flug" r="5"/>').join('')}<circle class="bh-r-tipp" cx="780" cy="630" r="8"/></g>`, 13.6, (svg, ab, aus) => {
    const qa = s => [...svg.querySelectorAll(s)];
    const marken = qa('.bh-r-marke'), fluege = qa('.bh-r-flug'), blips = qa('.bh-r-blip circle'), namen = qa('.bh-r-name'), reihen = qa('.bh-r-reihe'), balken = qa('.bh-r-balken'),
      prozent = qa('.bh-r-prozent'), [dreh] = qa('.bh-r-dreh'), [kreis] = qa('.bh-r-kreis'), [karte] = qa('.bh-r-karte'), [knopf] = qa('.bh-r-knopf'), [tipp] = qa('.bh-r-tipp'), [lauf] = qa('.bh-r-lauf');
    const WINKEL = THEMEN.map(th => Math.atan2(th.p[1] - RC[1], th.p[0] - RC[0]) * 180 / Math.PI);
    // die k-te falsche Antwort im Flug: Bogen vom Sitz ins Radar, sanft an- und abgebremst; e = 0..1
    const flug = (k, t) => {
      const m = FALSCH[k], z = THEMEN[ZU[k]].p, e = ab(t, 3.9 + k * 0.18, 4.95 + k * 0.18), u = e < 0.5 ? 2 * e * e : 1 - (2 - 2 * e) ** 2 / 2;
      const cx = (m.x + z[0]) / 2, cy = Math.max(30, Math.min(m.y, z[1]) - 150);
      return [(1 - u) ** 2 * m.x + 2 * (1 - u) * u * cx + u * u * z[0], (1 - u) ** 2 * m.y + 2 * (1 - u) * u * cy + u * u * z[1], e];
    };
    return t => {
      marken.forEach((mk, i) => {
        const a = ab(t, 0.6 + i * 0.12, 0.75 + i * 0.12), k = FALSCH.indexOf(MARKEN[i]);
        mk.style.opacity = a * (k < 0 ? 1 : 1 - ab(t, 3.9 + k * 0.18, 4.15 + k * 0.18));  // die falsche verlässt den Sitz
        mk.setAttribute('transform', `translate(${f1(MARKEN[i].x)} ${f1(MARKEN[i].y)}) scale(${0.6 + 0.4 * aus(a)})`);
      });
      const n = [0, 0, 0];
      fluege.forEach((c, k) => {
        const [x, y, e] = flug(k, t);
        c.style.opacity = e > 0 && e < 1 ? 1 : 0;
        c.setAttribute('cx', f1(x)); c.setAttribute('cy', f1(y)); c.setAttribute('r', 5 - 1.5 * e);
        if (e >= 1) n[ZU[k]]++;
      });
      const grad = t * 130 % 360;
      dreh.setAttribute('transform', `rotate(${f1(grad)})`);
      blips.forEach((c, i) => {  // leuchten auf, wenn der Strahl drübergeht
        c.setAttribute('r', n[i] ? 3 + n[i] * 1.6 : 0);
        c.style.opacity = 0.4 + 0.6 * Math.exp(-(((grad - WINKEL[i]) % 360 + 360) % 360) / 50);
        namen[i].style.opacity = n[i] ? 1 : 0;
      });
      reihen.forEach((g, i) => {
        const e = aus(ab(t, 6.7 + i * 0.18, 7.3 + i * 0.18)), txt = `${Math.round(THEMEN[i].q * 100 * e)} %`;
        g.style.opacity = ab(t, 6.6 + i * 0.18, 6.8 + i * 0.18);
        balken[i].setAttribute('width', f1(224 * THEMEN[i].q * e));
        if (prozent[i].textContent !== txt) prozent[i].textContent = txt;
      });
      kreis.style.strokeDashoffset = 1 - ab(t, 8, 8.6);
      const kt = aus(ab(t, 9, 9.45)), tp = ab(t, 11.3, 11.8);
      karte.style.opacity = kt;
      karte.setAttribute('transform', `translate(0 ${f1(24 * (1 - kt))})`);
      tipp.style.opacity = tp > 0 && tp < 1 ? 1 - tp : 0;
      tipp.setAttribute('r', 8 + 18 * aus(tp));
      knopf.style.fillOpacity = ab(t, 11.35, 11.5);
      lauf.style.opacity = 1 - ab(t, 15.2, 15.8);
      if (t < 0.6) return [200, 300];
      if (t < 3.5) { const m = MARKEN[Math.min(23, Math.floor((t - 0.6) / 0.12))]; return [m.x, m.y]; }
      if (t < 6.6) { const k = FALSCH.findIndex((_, j) => flug(j, t)[2] < 1); return k < 0 ? RC : flug(k, t); }
      return t < 6.9 ? RC : t < 7.9 ? [780, 480] : t < 8.9 ? [780, 456] : t < 11.2 ? [780, 600] : t < 13.5 ? [780, 628] : t < 15.3 ? [610, 380] : [200, 300];
    };
  });
}

// Obsidian: Die Verknüpfungen stecken in der Wochenausgabe wie Geheimtinte, erst das Guckloch zeigt die [[Klammern]]. Dann ziehen die Begriffe
// Fäden ins Netz am Laptop, mit jeder weiteren Ausgabe wächst es, und die Fäden zwischen den Fächern treten hervor. Wer auf einen Begriff
// zeigt, öffnet seine Notiz. Alles hier Gezählte ist auch gezeichnet.
function obsidianSzene() {
  // Fach, Begriff (* = immer beschriftet), Ort im Netz, aus welcher Ausgabe (0 = das offene Blatt), Definition. Die Zeile ist die Nummer in FADEN.
  const NETZ = `v|Nachfrage*|584|205|0|Wie viel Käufer bei welchem Preis kaufen wollen.
v|Elastizität*|601|294|0|Wie stark die Menge reagiert, wenn sich der Preis ändert.
m|Ableitung*|705|295|0|Die Steigung einer Funktion in einem Punkt.
v|Steuerinzidenz*|526|250|0|Wer eine Steuer am Ende wirklich trägt.
v|Konsumentenrente*|572|145|0|Zahlungsbereitschaft minus Preis, über alle Käufer.
v|Angebot|499|289|1|Wie viel Verkäufer bei welchem Preis anbieten.
v|Marktgleichgewicht*|471|176|1|Der Preis, bei dem Angebot und Nachfrage gleich groß sind.
v|Produzentenrente|448|235|1|Preis minus Grenzkosten, über alle verkauften Stück.
v|Wohlfahrtsverlust|520|212|1|Was dem Markt verloren geht, etwa durch eine Steuer.
v|Höchstpreis|397|169|1|Eine Grenze, über die der Preis nicht steigen darf.
v|Mindestpreis|452|104|1|Eine Grenze, unter die der Preis nicht fallen darf.
v|Grenznutzen|663|175|2|Der zusätzliche Nutzen einer weiteren Einheit.
v|Budgetgerade|773|139|2|Alle Güterbündel, die das Einkommen genau aufbrauchen.
v|Substitute|530|339|2|Güter, die einander ersetzen, etwa Butter und Margarine.
v|Grenzkosten|588|354|2|Was ein weiteres Stück zusätzlich kostet.
v|Monopol|650|355|2|Ein Anbieter allein, er setzt den Preis selbst.
m|Funktion|707|216|5|Ordnet jedem x genau ein y zu.
m|Grenzwert|754|257|5|Der Wert, dem sich eine Funktion beliebig nähert.
m|Extremstelle*|754|375|5|Hier hat die Funktion ein Maximum oder Minimum.
m|Kettenregel|764|316|5|Äußere mal innere Ableitung, für verschachtelte Funktionen.
m|Stetigkeit|766|199|6|Die Funktion hat an der Stelle keinen Sprung.
m|Integral|681|116|6|Die Fläche unter einer Kurve.
m|Wendepunkt|820|342|6|Hier wechselt die Krümmung der Kurve.
m|Nebenbedingung|812|280|6|Schränkt ein, welche Lösungen erlaubt sind.
b|Preispolitik*|517|419|3|Wie ein Unternehmen seine Preise festlegt.
b|Deckungsbeitrag|449|444|3|Erlös minus variable Kosten.
b|Fixkosten|388|315|3|Kosten, die bei jeder Menge gleich bleiben.
b|Gewinnmaximum*|636|438|4|Hier ist der Grenzerlös gleich den Grenzkosten.
b|Break-even|437|372|3|Ab dieser Menge sind alle Kosten gedeckt.
b|Zielgruppe|559|523|4|Die Menschen, die ein Angebot erreichen soll.
b|Marketing-Mix|494|489|4|Produkt, Preis, Vertrieb und Kommunikation zusammen.
b|Variable Kosten|423|513|3|Kosten, die mit der Menge steigen.
b|Umsatz|564|462|4|Preis mal Menge.
b|Marktforschung|490|552|4|Sammelt Daten über Kunden und Konkurrenz.`.split('\n').map(z => { const [f, n, x, y, von, def] = z.split('|'); return { f, n: n.replace('*', ''), immer: n.endsWith('*'), x: +x, y: +y, von: +von, def, nb: [] }; });
  const FADEN = '1-0 1-5 1-3 1-2 1-24 1-13 1-15 0-6 5-6 0-4 5-7 6-9 6-10 8-4 8-7 8-3 11-0 11-12 11-2 12-23 14-5 14-2 14-15 4-21 2-16 2-17 2-18 2-19 17-20 16-20 21-16 18-22 18-23 18-27 24-30 30-29 29-33 24-25 25-31 25-28 28-26 27-32 32-24 27-14 27-15'
    .split(' ').map(z => { const [a, b] = z.split('-').map(Number); NETZ[a].nb.push(b); NETZ[b].nb.push(a); return { a, b, quer: NETZ[a].f !== NETZ[b].f }; });
  const FACH = { v: 'VWL', m: 'Mathe', b: 'BWL' }, STAPEL = [['v', 'VWL · VO 10'], ['v', 'VWL · VO 11'], ['b', 'BWL · VO 8'], ['b', 'BWL · VO 9'], ['m', 'Mathe · VO 9'], ['m', 'Mathe · VO 10']];
  // Takt: Klammern ab 0,5 · fünf Begriffe fliegen ab 2,3 · sechs Ausgaben ab 5 · Querfäden ab 9,4 · Notiz ab 11,4
  const je = {};
  for (const k of NETZ) { const j = je[k.von] = (je[k.von] ?? -1) + 1; k.r = 3.4 + k.nb.length * 0.95; k.los = k.von ? 5.25 + (k.von - 1) * 0.6 + j * 0.07 : 2.3 + j * 0.38; k.an = k.los + (k.von ? 0.7 : 0.9); }
  let quer = 0;
  for (const f of FADEN) { f.t = Math.max(NETZ[f.a].an, NETZ[f.b].an) + 0.05; if (f.quer) f.blau = 9.4 + quer++ * 0.07; }
  const ZEILEN = [[244, 'Wird es teurer, sinkt die ', 0], [268, 'Wie stark, misst die ', 1], [304, 'Dafür brauchst du die ', 2], [328, 'Wer die Steuer trägt, zeigt die'], [352, '', 3], [388, 'Was den Käufern bleibt, heißt'], [412, '', 4]];
  return buehne('obsidian', 'Vorschau: In einer Wochenausgabe werden an fünf Begriffen versteckte Klammern sichtbar. Die Begriffe fliegen ins Obsidian-Fenster am Laptop und verbinden sich zu einem Netz. Mit jeder weiteren Ausgabe wächst es, bis VWL, Mathe und BWL zusammenhängen.', `
<rect class="bh-geraet" x="322" y="14" width="648" height="606" rx="24"/><rect class="bh-geraet-2" x="324" y="16" width="645" height="603" rx="26" transform="rotate(-.2 646 310)"/><circle class="bh-kamera" cx="646" cy="24" r="2.6"/>
<rect class="bh-schirm" x="338" y="34" width="616" height="570" rx="8"/>
<path class="bh-geraet" d="M288 620H998L992 640C990 649 984 653 975 653H312C302 653 296 649 294 640Z"/><path class="bh-geraet-2" d="M592 621C593 629 598 631 606 631H686C694 631 699 629 700 621"/>
<text class="bh-leiste" x="360" y="59">Obsidian</text><path class="bh-linie" d="M339 72H953"/>
<g class="bh-o-lauf"><text class="bh-klein bh-o-zahl" x="936" y="58" text-anchor="end"></text>
${Object.entries(FACH).map(([f, n], i) => `<g class="bh-o-fach"><circle class="bh-o-${f}" cx="884" cy="${96 + i * 20}" r="4.5"/><text class="bh-klein" x="895" y="${100.5 + i * 20}">${n}</text></g>`).join('')}
${FADEN.map(() => '<path class="bh-o-faden" pathLength="1"/>').join('')}
${NETZ.map(k => `<circle class="bh-o-${k.f} bh-o-knoten"/>`).join('')}
<path class="bh-r-kreis" pathLength="1" d="M555 283C566 270 628 266 645 281C659 295 655 322 632 328C606 334 566 333 552 320C541 309 546 288 562 279"/></g>
${STAPEL.map(([f, n], i) => `<g class="bh-o-stapel"><path class="bh-r-blatt" d="M${17 + i % 3} 160L${339 - i % 2 * 2} ${158 + i % 2}L338 240L18 240Z"/><circle class="bh-o-${f}" cx="38" cy="172" r="4"/><text class="bh-klein" x="49" y="176.5">${n}</text></g>`).reverse().join('')}
<path class="bh-r-blatt bh-o-blatt" d="M14 160L342 157L345 667L11 670Z"/><circle class="bh-o-v" cx="38" cy="181" r="4"/><text class="bh-klein" x="49" y="185.5">VWL · VO 9</text><text class="bh-folie-titel" x="33" y="216">Auf einen Blick</text>
${ZEILEN.map(([y, vor, i]) => `<text class="bh-o-text" x="34" y="${y}">${vor}${i === undefined ? '' : `<tspan class="bh-o-kl">[[</tspan><tspan class="bh-o-wort">${NETZ[i].n}</tspan><tspan class="bh-o-kl">]]</tspan><tspan class="bh-o-punkt">.</tspan>`}</text>`).join('')}
<path class="bh-achse" d="M58 452V636H318M52 462L58 450L64 462M308 630L320 636L308 642"/><path class="bh-kurve" d="M58 474C110 506 190 572 292 616"/><path class="bh-hilfe" d="M58 552H176M176 552V636"/>
<path class="bh-o-schraffur" d="${[0, 1, 2, 3, 4, 5].map(i => `M63 ${491 + i * 10}L${72 + i * 16} ${489 + i * 10}`).join('')}"/><text class="bh-achsname" x="36" y="466">P</text><text class="bh-achsname" x="306" y="658">Q</text>
<g class="bh-o-lauf">${[0, 1, 2, 3, 4].map(() => '<path class="bh-o-zug" transform="translate(0 -15)"/>').join('')}
${NETZ.map(k => `<text class="bh-o-name" text-anchor="middle">${k.n}</text>`).join('')}
<g class="bh-o-notiz"><path class="bh-r-blatt" d="M1 1L239 0L240 122L0 124Z"/><circle cx="19" cy="22" r="5"/><text class="bh-z-titel" x="31" y="28"></text><text class="bh-klein" x="225" y="27" text-anchor="end"></text>
<text class="bh-r-k-text" x="15" y="51"></text><text class="bh-r-k-text" x="15" y="68"></text><path class="bh-linie" d="M15 82H225"/><text class="bh-o-links" x="15" y="104"></text></g></g>`, 13.8, (svg, ab, aus) => {
    const qa = s => [...svg.querySelectorAll(s)], f1 = n => n.toFixed(1), kl = qa('.bh-o-kl'), worte = qa('.bh-o-wort'), punkte = qa('.bh-o-punkt'), faeden = qa('.bh-o-faden'), knoten = qa('.bh-o-knoten'),
      namen = qa('.bh-o-name'), zuege = qa('.bh-o-zug'), stapel = qa('.bh-o-stapel').reverse(), lauf = qa('.bh-o-lauf'), [zahl] = qa('.bh-o-zahl'), faecher = qa('.bh-o-fach'), erste = Object.keys(FACH).map(f => Math.min(...NETZ.filter(k => k.f === f).map(k => k.an))), [kreis] = qa('.bh-r-kreis'), [notiz] = qa('.bh-o-notiz'), [nPunkt] = notiz.getElementsByTagName('circle'),
      [nTitel, nFach, nDef1, nDef2, nLinks] = notiz.getElementsByTagName('text');
    // Die Notiz liegt auf dem Pauspapier statt darunter, darum ist sie immer scharf: eigene Lage mit demselben Ausschnitt
    const oben = svg.cloneNode(false);
    oben.append(notiz); svg.parentNode.append(oben);
    // weiche Zustände, die Maus und Finger mitbestimmen: Klammern, Deckkraft je Knoten, Name und Faden, Notiz
    const klar = [0, 0, 0, 0, 0], kD = NETZ.map(() => 1), nD = NETZ.map(k => +k.immer), fD = FADEN.map(() => 1);
    let klB = 0, fest = false, offen = -1, nZ = 0;
    const bogen = (p, c, z, u) => [(1 - u) ** 2 * p[0] + 2 * (1 - u) * u * c[0] + u * u * z[0], (1 - u) ** 2 * p[1] + 2 * (1 - u) * u * c[1] + u * u * z[1]], misch = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    const wortOrt = i => { const a = worte[i].getStartPositionOfChar(0), b = worte[i].getEndPositionOfChar(NETZ[i].n.length - 1); return [(a.x + b.x) / 2, a.y]; };
    function notizFuellen(i) {
      const k = NETZ[i], w = k.def.split(' '), z = ['', ''];
      for (const x of w) { const j = z[1] || (z[0] + ' ' + x).length > 35 ? 1 : 0; z[j] = (z[j] + ' ' + x).trim(); }
      nPunkt.setAttribute('class', 'bh-o-' + k.f); nTitel.textContent = k.n; nFach.textContent = FACH[k.f]; nDef1.textContent = z[0]; nDef2.textContent = z[1];
      // zuerst die Verknüpfungen in andere Fächer; was nicht in die Zeile passt, wird gezählt
      const nb = [...k.nb].sort((a, b) => (NETZ[a].f === k.f) - (NETZ[b].f === k.f) || NETZ[b].r - NETZ[a].r);
      let txt = '', n = 0;
      while (n < nb.length && (n === 0 || txt.length + NETZ[nb[n]].n.length < 31)) txt += `${n ? ' ' : ''}[[${NETZ[nb[n++]].n}]]`;
      nLinks.textContent = txt + (n < nb.length ? ` +${nb.length - n}` : '');
    }
    const szene = (t, hand, dt, vb) => {
      const g = v => dt ? 1 - Math.exp(-dt * v) : 1, ende = ab(t, 15.2, 15.8);
      if (!fest) { klB = kl[0].getComputedTextLength(); fest = document.fonts.status === 'loaded'; }  // die Schrift kann später geladen sein
      // Geheimtinte: Klammern nur unter dem Guckloch; der Text rückt genau so weit auseinander, wie sie Platz brauchen
      klar.forEach((k, i) => {
        const o = hand && wortOrt(i), ziel = o && Math.hypot((hand[0] - o[0]) / 1.6, hand[1] - o[1]) < 34 || t > 0.5 + i * 0.4 && t < 5 + i * 0.05 ? 1 : 0, e = klar[i] = k + (ziel - k) * g(9), dx = f1(-(1 - e) * klB);
        kl[2 * i].style.fillOpacity = kl[2 * i + 1].style.fillOpacity = e;
        worte[i].setAttribute('dx', dx); punkte[i].setAttribute('dx', dx);
        worte[i].classList.toggle('an', ziel === 1);
      });
      stapel.forEach((s, i) => s.setAttribute('transform', `translate(0 ${f1(-21 * (i + 1) * aus(ab(t, 5 + i * 0.6, 5.45 + i * 0.6)) * (1 - ende))})`));
      // Orte: im Flug auf einem Bogen, danach im Netz; jeder neue Faden zupft kurz an beiden Enden
      const orte = NETZ.map((k, i) => {
        const e = ab(t, k.los, k.an);
        if (e <= 0) return null;
        if (e >= 1) return { p: [k.x, k.y], da: 1 };
        const u = e < 0.5 ? 2 * e * e : 1 - (2 - 2 * e) ** 2 / 2, von = k.von ? [326, 172 - 21 * k.von] : wortOrt(i), nach = k.von ? [k.x, k.y] : [k.x, k.y + k.r + 15], c = [(von[0] + nach[0]) / 2, Math.min(von[1], nach[1]) - 60];
        return { p: bogen(von, c, nach, u), da: 0, von, c, nach, u };
      });
      for (const f of FADEN) {
        const s = t - f.t;
        if (s <= 0 || s > 1.1) continue;
        const a = NETZ[f.a], b = NETZ[f.b], l = Math.hypot(b.x - a.x, b.y - a.y), z = 5 * Math.exp(-5 * s) * Math.sin(11 * s) / l, dx = (b.x - a.x) * z, dy = (b.y - a.y) * z, A = orte[f.a].p, B = orte[f.b].p;
        A[0] += dx; A[1] += dy; B[0] -= dx; B[1] -= dy;
      }
      // Worauf gezeigt wird: Maus und Finger zuerst, sonst zum Schluss „Elastizität“
      let fokus = t > 11.4 && t < 15.1 ? 1 : -1, nah = 40;
      const geplant = fokus;
      if (hand && t < 15.1) orte.forEach((o, i) => { const d = o?.da ? Math.hypot(hand[0] - o.p[0], (hand[1] - o.p[1] - 6) * 0.9) : 99; if (d < nah) { nah = d; fokus = i; } });
      szene.halt = fokus !== geplant && t > 9.4;  // wer im fertigen Netz stöbert, dem läuft es nicht davon
      const dabei = i => fokus < 0 || i === fokus || NETZ[fokus].nb.includes(i), querZeit = fokus < 0 && t > 9.4 && t < 15.2;
      let n = 0, m = 0;
      NETZ.forEach((k, i) => {
        const o = orte[i], c = knoten[i], b = namen[i];
        kD[i] += ((dabei(i) ? 1 : 0.25) - kD[i]) * g(12);
        nD[i] += ((fokus < 0 ? +k.immer : dabei(i) ? 1 : k.immer ? 0.25 : 0) - nD[i]) * g(12);
        if (!o) { c.style.opacity = b.style.opacity = 0; return; }
        if (o.da) n++;
        const s = t - k.an, r = o.da ? k.r + (3 - k.r) * Math.exp(-9 * s) * Math.cos(14 * s) : 3, wort = !k.von && !o.da;  // die ersten fünf fliegen als Wort, der Punkt springt bei der Landung auf
        c.style.opacity = wort ? 0 : kD[i];
        c.setAttribute('cx', f1(o.p[0])); c.setAttribute('cy', f1(o.p[1])); c.setAttribute('r', f1(Math.max(1, r)));
        b.classList.toggle('an', wort);
        b.style.opacity = wort ? 1 : o.da ? nD[i] * (k.von ? ab(s, 0, 0.25) : 1) : 0;
        b.setAttribute('x', f1(o.p[0])); b.setAttribute('y', f1(wort ? o.p[1] : o.p[1] + k.r + 15));
      });
      zuege.forEach((z, i) => {  // Faden aus dem Blatt: läuft dem Wort nach und zieht sich nach der Landung ein
        const k = NETZ[i], o = orte[i], ein = aus(ab(t, k.an, k.an + 0.35));
        z.style.opacity = o && ein < 1 ? 1 : 0;
        if (!o || ein === 1) return;
        if (!o.da) { const c = misch(o.von, o.c, o.u); z.bis = o; z.setAttribute('d', `M${o.von.map(f1)}Q${c.map(f1)} ${o.p.map(f1)}`); }
        else if (z.bis) { const { von, c, nach } = z.bis; z.setAttribute('d', `M${bogen(von, c, nach, ein).map(f1)}Q${misch(c, nach, ein).map(f1)} ${nach.map(f1)}`); }
      });
      FADEN.forEach((f, i) => {
        const e = aus(ab(t, f.t, f.t + 0.4)), p = faeden[i], amFokus = fokus === f.a || fokus === f.b;
        fD[i] += ((fokus >= 0 ? amFokus ? 1 : 0.22 : querZeit && !f.quer ? 0.4 : 1) - fD[i]) * g(12);
        p.style.opacity = e > 0 ? fD[i] : 0;
        if (!e) return;
        m++;
        const [x, y] = orte[f.a].p, [X, Y] = orte[f.b].p, b = i % 2 ? 0.05 : -0.05;
        p.setAttribute('d', `M${f1(x)} ${f1(y)}Q${f1((x + X) / 2 - (Y - y) * b)} ${f1((y + Y) / 2 + (X - x) * b)} ${f1(X)} ${f1(Y)}`);
        p.style.strokeDashoffset = 1 - e;
        p.classList.toggle('an', f.quer && (amFokus || t > f.blau && t < 15.8)); p.classList.toggle('nah', amFokus && !f.quer);
      });
      const txt = `${n} ${n === 1 ? 'Begriff' : 'Begriffe'} · ${m} ${m === 1 ? 'Verknüpfung' : 'Verknüpfungen'}`;
      if (zahl.textContent !== txt) zahl.textContent = txt;
      zahl.style.opacity = n ? 1 : 0;
      faecher.forEach((f, i) => { f.style.opacity = ab(t, erste[i], erste[i] + 0.3); });
      kreis.style.strokeDashoffset = 1 - ab(t, 11.5, 12.1);
      kreis.style.opacity = fokus === geplant && fokus > 0 ? 1 : 0;
      if (fokus >= 0 && fokus !== offen) notizFuellen(offen = fokus);
      nZ += ((fokus >= 0 && (fokus !== geplant || t > 11.9) ? 1 : 0) - nZ) * g(11);
      notiz.style.opacity = nZ;
      oben.setAttribute('viewBox', svg.getAttribute('viewBox'));
      // Platz der Notiz: unten rechts im sichtbaren Ausschnitt; deckt sie dort den Begriff zu, nach oben
      const W = vb[2], H = W * 0.69, nx = Math.max(vb[0] + 8, Math.min(700, vb[0] + W - 250)), ny = Math.max(vb[1] + 8, Math.min(466, vb[1] + H - 134)), k = NETZ[Math.max(0, offen)];
      notiz.setAttribute('transform', `translate(${f1(nx)} ${f1((k.x > nx - 30 && k.y > ny - 30 ? vb[1] + (W < 1000 ? 8 : 84) : ny) + 10 * (1 - nZ))})`);
      lauf.forEach(l => { l.style.opacity = 1 - ende; });
      if (t < 2.3) return wortOrt(Math.min(4, Math.max(0, Math.floor((t - 0.4) / 0.4))));
      if (t < 4.9) return orte[Math.min(4, Math.floor((t - 2.3) / 0.38))].p;
      return t < 5.4 ? [230, 120] : t < 6.5 ? [500, 215] : t < 7.7 ? [500, 430] : t < 9.3 ? [740, 260] : t < 11.4 ? [650, 300] : t < 12.4 ? [600, 300] : t < 15.3 ? [630, 345] : [150, 250];
    };
    return szene;
  });
}

const PFEIL_HINEIN = '<svg viewBox="0 0 96 40" aria-hidden="true"><path d="M6 8C30 6 58 14 84 30M78.3 19.5L84 30L72.1 29.7"/></svg>';

async function baldZeigen() {
  const s = $('bald'), mitKonto = SERVER && ICH, SZENE = { notizen: notizSzene, obsidian: obsidianSzene, radar: radarSzene };
  let st = { zahl: {}, meine: [] }, neu = null, weg = null;
  if (mitKonto) try { st = await api('bald'); } catch (e) { weg = e; }
  // Jede Idee als eigene Bühne, in fester Reihenfolge; die meistgewünschte trägt den Marker im Titel
  const vorn = b => { const n = st.zahl[b.id] || 0; return String(n > 0 && BALD.every(x => x === b || (st.zahl[x.id] || 0) < n)); };
  const haken = b => { const meins = st.meine.includes(b.id); return mitKonto && !weg && el('label', { class: 'haken' }, el('input', { type: 'checkbox', checked: meins, onchange: async e => {
    e.currentTarget.disabled = true;
    try { st = await api('bald', { idee: b.id, an: !meins }); neu = !meins ? b.id : null; } catch (err) { status(err.message, true); }
    zeichne();
  } }), 'Will ich haben'); };
  const zahl = b => { const n = st.zahl[b.id] || 0; return n > 0 && el('p', { class: 'bald-zahl meta' }, n <= 20 && striche(n, neu === b.id), n === 1 ? '1 Person will das' : `${n} wollen das`); };
  const zeichne = () => s.replaceChildren(el('header', { class: 'ausgabe-kopf' }, el('h1', {}, 'Kommt bald'),
    el('p', { class: 'meta' }, `Woran als Nächstes gebaut wird, noch ohne Datum.${mitKonto ? ' Hak ab, was dir am meisten helfen würde: Was die meisten wollen, kommt zuerst.' : ''}`)),
    ...weg ? ladeFehler(weg, baldZeigen) : [],
    GETRENNT ? el('p', { class: 'knopfreihe' }, el('a', { class: 'knopf voll', href: '#/notizen' }, 'Jetzt verfügbar · Mitschrift öffnen'), el('a', { class: 'knopf voll', href: '#/netz' }, 'Jetzt verfügbar · Begriffsnetz öffnen')) : null,
    ...BALD.filter(b => !GETRENNT || !['notizen', 'obsidian'].includes(b.id)).map((b, i) => el('section', { class: 'bald-held', 'data-vorn': vorn(b), 'data-szene': b.id },
      el('h2', { class: 'bald-held-titel' }, el('span', {}, b.titel)), el('p', { class: 'bald-held-satz' }, b.text),
      el('div', { class: 'bald-buehne' }, SZENE[b.id](), el('ul', { class: 'bh-notizen' }, b.notizen.map((n, j) => {
        const li = el('li', { class: `bh-n${j + 1}` }, n); li.insertAdjacentHTML('beforeend', PFEIL_HINEIN); return li; }))),
      el('div', { class: 'bald-held-fuss' }, haken(b), zahl(b),
        (i === 0 || b.hinweis) && el('p', { class: 'meta bh-hinweis' }, i === 0 && 'Liegt noch unter Pauspapier. ', ...['maus', 'finger'].map((k, j) =>
          el('span', { class: k }, (b.hinweis || ['Fahr mit der Maus drüber, um genauer hinzuschauen.', 'Tipp drauf, um genauer hinzuschauen.'])[j])))))));
  zeichne();
}

/* ---------- Forum (nur Server): Bereiche → Threads → Beiträge mit Personenkarte, wie ein klassisches Forum ---------- */
const FO_PRAEFIX = { guide: 'Guide', frage: 'Frage', diskussion: 'Diskussion', erfahrung: 'Erfahrung', lernlog: 'Lernlog', karten: 'Karteikarten', motivation: 'Motivation', dampf: 'Dampf ablassen', news: 'News' };

const LEVEL = xp => Math.floor(Math.sqrt(xp / 25)) + 1;

const FO_REAKTION = { hilfreich: ['💡', 'Hilfreich'], stark: ['💪', 'Stark'], danke: ['🙏', 'Danke'], haha: ['😂', 'Haha'],
  wut: ['😠', 'Wut'], ekel: ['🤢', 'Ekel'], runter: ['👎', 'Daumen runter'] };

const FO_RANG = [[400, 'Legende'], [150, 'Lernmaxxer'], [75, 'Tutor:in'], [30, 'Durchblick'], [10, 'Stammgast'], [0, 'Ersti']];  // nach Ruf (Reaktionen anderer)

const FO_STANDARD = { lernen: 'guide', stoff: 'frage', pruefungen: 'lernlog', kopf: 'motivation', 'anon-lehre': 'erfahrung', 'anon-gesundheit': 'erfahrung' };  // Vorauswahl der Art je Bereich

const FO_GUIDE = '## Worum es geht\n\n\n## Warum es funktioniert\n(Studie oder Quelle: wer, was gemacht, was rauskam)\n\n\n## So gehst du vor\n1. \n2. \n3. \n\n## Typische Fehler\n- \n\n## Quellen\n- ';

const FO_REGELN = [
  'Keine Lösungen oder Antworten zu laufenden, bewerteten Onlinetests, PS-Tests oder Prüfungen. Lernen ja, Schummeln nein.',
  'Keine Folien, Skripten oder Prüfungsangaben hochladen oder abtippen, die sind urheberrechtlich geschützt. Eigene Zusammenfassungen sind okay.',
  'Keine Tipps zu Medikamenten wie Ritalin oder Modafinil zum Lernen.',
  'Respekt: keine Beleidigungen, kein Bloßstellen, keine Namen oder Daten anderer Personen, auch nicht von Lehrenden.',
  'Behauptungen mit Quelle, wo es geht. Eigene Erfahrung ist willkommen, wenn sie als Erfahrung dasteht.',
  'Keine Werbung, kein Spam.',
];

function foZeit(t) {
  const d = new Date(t), s = (Date.now() - t) / 1000, uhr = d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' }), g = new Date();
  if (s < 60) return 'gerade eben';
  if (s < 3600) return `vor ${Math.floor(s / 60)} Min.`;
  if (d.toDateString() === g.toDateString()) return `heute, ${uhr}`;
  g.setDate(g.getDate() - 1);
  if (d.toDateString() === g.toDateString()) return `gestern, ${uhr}`;
  return d.toLocaleDateString('de-AT', { day: 'numeric', month: 'short', year: d.getFullYear() === g.getFullYear() ? undefined : 'numeric' });
}

// Beiträge wie die Ausgabe (Markdown, Formeln, ```bild-Schaubilder), aber ohne fremde Bilder und Medien: die würden die IP der Lesenden verraten
const foText = (knoten, s, fach) => {
  const karten = [];  // ```karten roh herausnehmen: markdown() setzt Formeln auch in Codeblöcken schon um
  s = (s || '').replace(/^```karten\n([\s\S]*?)^```/gm, (_, roh) => '```karten\n' + (karten.push(roh) - 1) + '\n```');
  markdown(knoten, s.replace(/!\[([^\]]*)\]\((?!data:)/g, '[Bild: $1](').replace(/<(?=\/?\s*(img|video|audio|source|picture|iframe|object|embed|link|style)\b)/gi, '&lt;'), false, true);
  knoten.querySelectorAll('a[href]').forEach(a => { a.target = '_blank'; a.rel = 'noopener noreferrer nofollow ugc'; });
  for (const c of knoten.querySelectorAll('pre > code.language-karten')) c.parentNode.replaceWith(foKarten(karten[c.textContent.trim()] ?? '', fach));
  return knoten;
};

function foKarten(roh, fach) {  // ```karten-Block: eine Karte je Zeile „Vorderseite :: Rückseite“, zum Aufdecken und Übernehmen
  const karten = roh.split('\n').map(z => z.split(' :: ')).filter(x => x.length > 1).map(([b, ...d]) => ({ b: b.trim(), d: d.join(' :: ').trim() })).filter(x => x.b && x.d).slice(0, 300);
  const f = fach || 'Forum', zeig = 6;
  if (!karten.length) return el('p', { class: 'leer' }, 'Leerer Kartenstapel: eine Karte je Zeile, „Vorderseite :: Rückseite“.');
  const liste = el('ol', { class: 'fo-k-liste' }, karten.map((x, i) => el('li', { hidden: i >= zeig ? true : null },
    el('details', { class: 'fo-k' }, markdown(el('summary'), x.b, true, true), markdown(el('div'), x.d, true, true)))));
  return el('figure', { class: 'fo-karten' },
    el('figcaption', {}, `🗂 ${karten.length} ${karten.length === 1 ? 'Karteikarte' : 'Karteikarten'}`, el('span', { class: 'meta' }, `${f} · antippen zum Aufdecken`)),
    liste,
    el('div', { class: 'knopfreihe' },
      darf('karten') ? el('button', { type: 'button', class: 'knopf voll', onclick: e => foKartenNehmen(e.currentTarget, karten, f) }, 'In meinen Karteikasten')
        : el('p', { class: 'klein' }, 'Übernehmen kannst du sie mit dem Karteikasten (ab Pro).'),
      karten.length > zeig && el('button', { type: 'button', class: 'knopf', onclick: e => { liste.querySelectorAll('li[hidden]').forEach(li => { li.hidden = false; }); e.currentTarget.remove(); } }, `Alle ${karten.length} zeigen`)));
}

async function foKartenNehmen(knopf, karten, f) {  // neue Karten wie Check-Fragen in den Kasten; was schon drin ist, behält seinen Lernstand
  knopf.disabled = true;
  try {
    await kartenLaden(false);
    let neu = 0;
    for (const x of karten) {
      const id = `${f}|?${x.b.toLowerCase().slice(0, 200)}`;
      if (!KARTEN.karten[id]) { KARTEN.karten[id] = { f, art: 'frage', b: x.b, d: x.d, datum: HEUTE, box: 0, faellig: null }; neu++; }
    }
    if (neu) { STAPEL = null; await KARTEN_D.speichern(); }
    knopf.textContent = neu ? `${neu} übernommen` : 'Schon alle drin';
    status(neu ? `${neu} ${neu === 1 ? 'Karte liegt' : 'Karten liegen'} jetzt in deinem Karteikasten (${f}).` : 'Diese Karten hast du schon alle.');
  } catch (e) { status(e.message, true); knopf.disabled = false; }
}

// Lernstufe vom Server (Tage mit Nutzung in den letzten 30): Ring um den Avatar, automatisch
const FO_STUFE = [null, ['bronze', 'Bronze', 'an 4+'], ['silber', 'Silber', 'an 10+'], ['gold', 'Gold', 'an 20+']];

const foStufe = s => FO_STUFE[s] && `${FO_STUFE[s][1]}: hat ${FO_STUFE[s][2]} der letzten 30 Tage mit dem Lernhelfer gelernt`;

const foAvatar = (name, stufe, bild) => {  // bild: Version vom Server (Zeit des Hochladens), fehlt = Anfangsbuchstabe
  let h = 0; for (const c of name || '?') h = (h * 31 + c.codePointAt(0)) % 360;
  return el('span', { class: 'fo-avatar', style: `--h:${h}`, 'data-stufe': FO_STUFE[stufe]?.[0] || null, title: foStufe(stufe) || null, 'aria-hidden': 'true' },
    name && bild ? el('img', { src: `api/forum/bild?name=${encodeURIComponent(name)}&v=${bild}`, alt: '', loading: 'lazy', decoding: 'async' }) : [...(name || '?')][0].toUpperCase());
};

async function foBildWaehlen(datei) {  // mittig quadratisch zuschneiden, 256 px, JPEG: klein genug für den Server, scharf genug für 72 px auf Retina
  let quelle;
  try { quelle = await createImageBitmap(datei); } catch { throw new Error('Dieses Bild kann der Browser nicht öffnen. Versuch ein JPEG oder PNG.'); }
  const s = Math.min(quelle.width, quelle.height), c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  c.getContext('2d').drawImage(quelle, (quelle.width - s) / 2, (quelle.height - s) / 2, s, s, 0, 0, 256, 256);
  await api('forum/bild', { bild: c.toDataURL('image/jpeg', 0.85) });
}

const foPill = p => el('span', { class: 'fo-praefix', 'data-p': p }, FO_PRAEFIX[p] || p);

const foPfad = teile => el('nav', { class: 'fo-pfad', 'aria-label': 'Pfad' }, teile.map(([h, n]) => el('a', { href: h }, n)));

const foSeiten = (basis, seite, seiten) => seiten > 1 && el('nav', { class: 'fo-seiten', 'aria-label': 'Seiten' },
  Array.from({ length: seiten }, (_, i) => el('a', { href: `${basis}/${i + 1}`, 'aria-current': i + 1 === seite ? 'page' : null }, String(i + 1))));

const foNamen = n => n.length <= 3 ? n.join(', ') : `${n.slice(0, 2).join(', ')} und ${n.length - 2} weitere`;

const foRegeln = () => el('details', { class: 'fo-kasten fo-regeln' }, el('summary', {}, 'Forenregeln'),
  el('ol', {}, FO_REGELN.map(r => el('li', {}, r))),
  el('p', { class: 'klein' }, 'Verstöße kannst du bei jedem Beitrag melden. Entfernt die Moderation etwas, steht der Grund sichtbar dabei. Löschst du dein Konto, bleiben deine Beiträge ohne Namen stehen; vorher kannst du sie einzeln löschen.'));

const foDarf = ich => ich.darf && ich.gewaehlt && !ich.gesperrt;

const foRang = p => p.team ? 'Team' : FO_RANG.find(([ab]) => p.ruf >= ab)[1];

const foZu = (thema, nr, id) => `#/forum/${thema}/${Math.max(1, Math.ceil(nr / 20))}/${id}`;  // Seite im Thread und Sprung zum Beitrag

const foName = name => name ? el('a', { class: 'fo-p-name', href: '#/forum/mitglied/' + encodeURIComponent(name) }, name) : el('b', { class: 'fo-p-name' }, 'Gelöschtes Konto');

const foKlartext = s => (s || '').replace(/```\w*/g, ' ').replace(/\\[()[\]]|[*`~]+/g, '').replace(/[#>|]+/g, ' ').replace(/\s+/g, ' ').trim();  // Auszüge ohne Markdown-Zeichen

const foMarkiert = s => foKlartext(s).split(/[\u0002\u0003]/).map((t, i) => i % 2 ? el('mark', {}, t) : t);  // Fundstellen der Suche

function foLeiste(ich, wort = '') {  // über jeder Forum-Seite: Suche, Hinweise, Lesezeichen, eigenes Profil
  foMarke(ich.hinweise);
  return el('div', { class: 'fo-leiste' },
    el('form', { class: 'fo-suche', role: 'search', onsubmit: e => {
        e.preventDefault();
        const w = e.target.elements.q.value.trim();
        if (w.length > 1) location.hash = '#/forum/suche/' + encodeURIComponent(w);
      } },
      el('input', { type: 'search', name: 'q', value: wort, placeholder: 'Forum durchsuchen', 'aria-label': 'Forum durchsuchen', minlength: 2, maxlength: 100 }),
      el('button', { class: 'knopf', type: 'submit' }, 'Suchen')),
    el('nav', { class: 'fo-meins', 'aria-label': 'Mein Forum' },
      el('a', { href: '#/forum/hinweise' }, 'Hinweise', ich.hinweise ? el('span', { class: 'fo-neu' }, String(ich.hinweise)) : null),
      el('a', { href: '#/forum/lesezeichen' }, 'Lesezeichen'),
      ich.gewaehlt && el('a', { href: '#/forum/mitglied/' + encodeURIComponent(ich.name) }, 'Mein Profil')));
}

// Liste aus Suche, Lesezeichen und Profil: Titel mit Sprung zum Beitrag, Auszug, wer und wann
const foTreffer = (liste, extra) => el('ol', { class: 'fo-liste' }, liste.map(x => el('li', {},
  el('a', { href: foZu(x.thema, x.nr, x.id) }, foPill(x.praefix), ' ', x.titel),
  x.auszug ? el('p', { class: 'fo-auszug' }, foMarkiert(x.auszug)) : null,
  el('span', { class: 'meta' }, [x.name !== undefined && foWer(x.name, x.bereich), (foAnon(x.bereich) ? anZeit : foZeit)(x.erstellt), x.nr > 1 && `Beitrag #${x.nr}`].filter(Boolean).join(' · '), extra?.(x)))));

async function forumZeigen() {
  const s = $('forum'), h = location.hash, [, , a = '', b = '', c = ''] = h.split('/').map(decodeURIComponent);
  if (!s.childElementCount) s.replaceChildren(el('p', { class: 'leer' }, 'Lade das Forum …'));
  try {
    const seiten = { neu: foNeu, suche: foSuche, hinweise: foHinweise, lesezeichen: foLesezeichen, mitglied: foMitglied };
    const inhalt = /^\d+$/.test(a) ? await foThread(Number(a), b || 1) : seiten[a] ? await seiten[a](b) : a ? await foBereich(a, b || 1) : await foStart();
    if (location.hash !== h) return;  // inzwischen woanders
    s.replaceChildren(...inhalt.flat(Infinity).filter(Boolean));
    if (b === 'letzte') requestAnimationFrame(() => [...s.querySelectorAll('.fo-beitrag')].at(-1)?.scrollIntoView({ block: 'start' }));
    else if (/^\d+$/.test(c)) requestAnimationFrame(() => { const z = $('b' + c); z?.classList.add('fo-ziel'); z?.scrollIntoView({ block: 'start' }); });
  } catch (e) { if (location.hash === h) s.replaceChildren(...ladeFehler(e, forumZeigen)); }
}

async function foStart() {
  const d = await api('forum'), z = d.statistik;
  const karte = b => el('a', { class: 'fo-bereich' + (b.anonym ? ' fo-anon' : ''), href: `#/forum/${b.id}`, 'data-neu': b.neu ? '' : null },
    el('span', { class: 'fo-b-name' }, b.name, b.neu ? el('span', { class: 'fo-neu' }, `${b.neu} neu`) : ''),
    el('span', { class: 'fo-b-text' }, b.text),
    el('span', { class: 'fo-b-zahl' }, `${b.themen} ${b.themen === 1 ? 'Thread' : 'Threads'} · ${b.beitraege} ${b.beitraege === 1 ? 'Beitrag' : 'Beiträge'}`),
    el('span', { class: 'fo-b-letzt' }, b.letztes ? [el('b', {}, b.letztes.titel), el('br'), `${foWer(b.letztes.name, b.id)}, ${(b.anonym ? anZeit : foZeit)(b.letztes.zeit)}`]
      : b.team ? 'Noch leer.' : 'Noch leer. Schreib den ersten Thread.'));
  return [
    foLeiste(d.ich),
    el('header', { class: 'ausgabe-kopf' }, el('h1', {}, 'Forum'), el('p', { class: 'schlagzeile' }, 'Guides, Fragen und Lernlogs von Studierenden der Uni Innsbruck.')),
    foWillkommen(d.ich),
    el('div', { class: 'fo-raster' },
      el('div', {},
        el('div', { class: 'fo-bereiche' }, d.bereiche.filter(b => !b.anonym).map(karte)),
        el('section', { class: 'fo-anon-gruppe', 'aria-labelledby': 'fo-anon-titel' },
          el('h2', { id: 'fo-anon-titel' }, foSchloss(), 'Anonym'),
          el('p', {}, 'Gepostet wird ohne Session, nur mit einer Einmal-Marke per Chaum-Blindsignatur (RSA-FDH). Beim Signieren sieht der Server nur geblendete Zufallszahlen, beim Einlösen kein Konto. Beides lässt sich nicht verknüpfen, auch nicht vom Betreiber. Zeitstempel sind auf die Stunde gerundet.'),
          el('div', { class: 'fo-bereiche' }, d.bereiche.filter(b => b.anonym).map(karte)))),
      el('aside', { class: 'fo-seite' },
        el('section', { class: 'fo-kasten' }, el('h2', {}, 'Neueste Beiträge'),
          d.neueste.length ? el('ul', { class: 'fo-neueste' }, d.neueste.map(t => el('li', {}, el('a', { href: `#/forum/${t.id}/letzte` }, foPill(t.praefix), ' ', t.titel),
            el('span', { class: 'meta' }, `${foWer(t.name, t.bereich)} · ${(foAnon(t.bereich) ? anZeit : foZeit)(t.letzte)} · ${t.antworten} ${t.antworten === 1 ? 'Antwort' : 'Antworten'}`))))
            : el('p', { class: 'leer' }, 'Noch nichts geschrieben.')),
        el('section', { class: 'fo-kasten' }, el('h2', {}, 'Gerade da'),
          el('p', { class: 'fo-da' }, `${d.online} ${d.online === 1 ? 'Person ist' : 'Personen sind'} im Forum`, d.teamOnline ? ', das Team ist auch da.' : '.')),
        el('section', { class: 'fo-kasten' }, el('h2', {}, 'Statistik'),
          el('dl', { class: 'fo-statistik' }, [['Threads', z.themen], ['Beiträge', z.beitraege], ['Mitglieder', z.mitglieder]].map(([n, w]) => [el('dt', {}, n), el('dd', {}, String(w))]),
            z.neuestes && [el('dt', {}, 'Neu dabei'), el('dd', {}, foName(z.neuestes))])),
        foRegeln())),
  ];
}

function foWillkommen(ich) {
  if (ich.gewaehlt) return ich.gesperrt && el('p', { class: 'fehlertext' }, 'Du kannst im Forum gerade nur lesen, nicht schreiben.');
  if (!ich.darf) return el('p', { class: 'willkommen klein' }, 'Lesen kannst du alles. Zum Mitschreiben bestätige zuerst deine E-Mail-Adresse (Link in der Mail nach der Anmeldung).');
  const feld = el('input', { type: 'text', id: 'fo-name', maxlength: 24, autocomplete: 'nickname', required: true, 'aria-label': 'Name im Forum', value: ich.name || '' });
  return el('form', { class: 'willkommen fo-willkommen', onsubmit: async e => {
      e.preventDefault();
      const k = e.target.querySelector('button'); k.disabled = true;
      try { await api('forum/name', { name: feld.value }); forumZeigen(); } catch (err) { status(err.message, true); k.disabled = false; }
    } },
    el('h2', {}, 'Wie willst du im Forum heißen?'),
    el('p', { class: 'klein' }, 'Andere sehen nur diesen Namen, nie deine E-Mail-Adresse.', ich.name ? ' Vorgeschlagen ist dein Arena-Spitzname.' : ''),
    el('div', { class: 'fo-name-zeile' }, feld, el('button', { class: 'knopf voll' }, 'Mitmachen')),
    el('p', { class: 'klein' }, 'Mit dem Namen akzeptierst du die Forenregeln (rechts bzw. unten).'));
}

async function foBereich(id, seite) {
  const d = await api(`forum/bereich?id=${encodeURIComponent(id)}&seite=${seite}`), b = d.bereich, anon = b.anonym;
  const darf = anon ? anDarf(d.ich) : foDarf(d.ich) && (!b.team || d.ich.team), zeit = anon ? anZeit : foZeit;
  if (anon) anVorbereiten(d.ich);
  return [
    foLeiste(d.ich),
    foPfad([['#/forum', 'Forum']]),
    el('header', { class: 'ausgabe-kopf fo-kopf' }, el('h1', {}, anon && [foSchloss(), ' '], b.name), el('p', { class: 'schlagzeile' }, b.text),
      darf && el('a', { class: 'knopf voll', href: `#/forum/neu/${b.id}` }, anon ? 'Anonym schreiben' : 'Neuer Thread')),
    anon ? anInfo() : d.ich.darf && !d.ich.gewaehlt && el('p', { class: 'klein' }, el('a', { href: '#/forum' }, 'Wähl zuerst deinen Namen'), ', dann kannst du hier schreiben.'),
    d.themen.length ? el('ol', { class: 'fo-threads' }, d.themen.map(t => el('li', { class: 'fo-thread', 'data-neu': t.neu ? '' : null },
      anon ? foMaske() : foAvatar(t.autor, 0, t.autor_bild),
      el('div', { class: 'fo-t-haupt' },
        el('a', { class: 'fo-t-titel', href: `#/forum/${t.id}` }, foPill(t.praefix), ' ', el('span', {}, t.titel)),
        el('span', { class: 'meta' }, [foWer(t.autor, b.id), zeit(t.erstellt), t.fach, t.angeheftet && 'angeheftet', t.zu && 'geschlossen'].filter(Boolean).join(' · '))),
      el('span', { class: 'fo-t-zahl' }, el('b', {}, String(t.antworten)), t.antworten === 1 ? ' Antwort' : ' Antworten', el('br'), `${t.aufrufe} Aufrufe`),
      el('a', { class: 'fo-t-letzt', href: `#/forum/${t.id}/letzte`, 'aria-label': 'Zum letzten Beitrag' }, zeit(t.letzte), el('br'), foWer(t.letzter, b.id)))))
      : el('p', { class: 'leer' }, b.team ? 'Hier ist noch nichts.' : anon ? 'Noch kein Thread. Schreib den ersten, ohne Namen.' : 'Noch kein Thread. Mach den Anfang!'),
    foSeiten(`#/forum/${b.id}`, d.seite, d.seiten),
  ];
}

function foEditor({ key, wert = '', titel, knopf, senden, abbrechen }) {  // titel: Startwert, wenn es ein Titelfeld braucht (neuer Thread, erster Beitrag)
  const feld = el('textarea', { class: 'fo-feld', id: 'fo-' + key, rows: 8, 'aria-label': 'Text', oninput: e => { FO.entwurf[key] = e.target.value; },
    placeholder: 'Schreib hier. Markdown geht: **fett**, ## Überschrift, - Liste, > Zitat, Formeln mit \\( … \\). Mit @Name erwähnst du jemanden.' });
  feld.value = FO.entwurf[key] ?? wert;
  const tf = titel != null && el('input', { type: 'text', class: 'fo-titel-feld', maxlength: 120, 'aria-label': 'Titel', value: FO.entwurf[key + ':t'] ?? titel,
    placeholder: 'Titel, möglichst konkret: z. B. „Active Recall mit Karteikarten: so geht es richtig“', oninput: e => { FO.entwurf[key + ':t'] = e.target.value; } });
  const vorschau = el('div', { class: 'fo-text fo-vorschau', hidden: true });
  return el('form', { class: 'fo-editor', onsubmit: async e => {
      e.preventDefault();
      const k = e.target.querySelector('button[type=submit]'); k.disabled = true;
      try { await senden(feld.value, tf?.value); delete FO.entwurf[key]; delete FO.entwurf[key + ':t']; } catch (err) { status(err.message, true); k.disabled = false; }
    } },
    tf, feld, vorschau,
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', type: 'submit' }, knopf),
      el('button', { class: 'knopf', type: 'button', onclick: e => {
        const an = vorschau.hidden;
        vorschau.hidden = !an; feld.hidden = an; e.currentTarget.textContent = an ? 'Weiterschreiben' : 'Vorschau';
        if (an) foText(vorschau, feld.value);
      } }, 'Vorschau'),
      abbrechen && el('button', { class: 'knopf', type: 'button', onclick: abbrechen }, 'Abbrechen')));
}

async function foThread(id, seite) {
  const d = await api(`forum/thema?id=${id}&seite=${seite}`), t = d.thema, ich = d.ich, anon = t.anonym, darf = anon ? anDarf(ich) : foDarf(ich);
  if (anon) anVorbereiten(ich);
  const tun = (pfad, body, danach = forumZeigen) => async e => {
    if (e?.currentTarget) e.currentTarget.disabled = true;
    try { await api(pfad, body); } catch (err) { status(err.message, true); }
    danach();
  };
  const zitat = p => {
    const f = $('fo-a' + t.id); if (!f) return;
    f.value += (f.value && !f.value.endsWith('\n\n') ? '\n\n' : '') + `> **${foWer(p.name, t.bereich)}** schrieb:\n${p.text.split('\n').slice(0, 12).map(z => '> ' + z).join('\n')}\n\n`;
    FO.entwurf['a' + t.id] = f.value; f.focus(); f.scrollIntoView({ block: 'center' });
  };
  const melden = p => foMelden(p, anon);
  const loeschen = async p => {
    if (!confirm(p.erster ? 'Den Beitrag löschen? Hat der Thread noch keine Antworten, verschwindet er ganz.' : 'Den Beitrag löschen?')) return;
    try { const r = anon ? await anLoeschen(p.id) : await api('forum/loeschen', { beitrag: p.id }); if (r.thema === null) location.hash = `#/forum/${t.bereich}`; else forumZeigen(); } catch (err) { status(err.message, true); }
  };
  const teilen = (e, p, i) => {  // Handy: Teilen-Menü, sonst Link kopieren
    const url = location.href.split('#')[0] + foZu(t.id, (d.seite - 1) * 20 + i + 1, p.id);
    if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ title: t.titel, url }).catch(() => {}); else kopieren(e, url);
  };
  const beitrag = (p, i) => {
    const eigen = anon ? anEigen(p.id) : p.eigen;  // anonym weiß nur das eigene Gerät, was von dir ist
    if (p.weg === 1 || p.weg && !ich.mod) return el('article', { class: 'fo-beitrag fo-weg' + (anon ? ' fo-anon' : ''), id: 'b' + p.id },
      el('p', { class: 'leer' }, p.weg === 2 ? `Von der Moderation entfernt. Grund: ${p.grund}` : 'Gelöscht von der Person, die ihn geschrieben hat.'));
    const zahl = {}, meine = p.reaktionen.find(r => r.meine)?.art;
    for (const r of p.reaktionen) zahl[r.art] = (zahl[r.art] || 0) + 1;
    const text = FO.bearbeiten === p.id ? foEditor({ key: 'e' + p.id, wert: p.text, titel: p.erster ? t.titel : null, knopf: 'Speichern',
        senden: async (text, titel) => { await api('forum/bearbeiten', { beitrag: p.id, text, titel }); FO.bearbeiten = null; forumZeigen(); },
        abbrechen: () => { FO.bearbeiten = null; delete FO.entwurf['e' + p.id]; delete FO.entwurf['e' + p.id + ':t']; forumZeigen(); } })
      : foText(el('div', { class: 'fo-text' }), p.text, t.fach);
    return el('article', { class: 'fo-beitrag' + (anon ? ' fo-anon' : ''), id: 'b' + p.id },
      anon ? el('aside', { class: 'fo-person' }, foMaske(), el('b', { class: 'fo-p-name' }, 'Anonym'), eigen && el('span', { class: 'fo-von-dir', title: 'Das siehst nur du, auf diesem Gerät.' }, 'von dir'))
      : el('aside', { class: 'fo-person' }, foAvatar(p.name, p.stufe, p.bild), foName(p.name),
        p.name && el('span', { class: 'fo-rang', 'data-team': p.team ? '' : null }, foRang(p)),
        p.name && p.abzeichen && el('span', { class: 'fo-abzeichen' }, p.abzeichen),
        p.name && el('dl', { class: 'fo-p-daten' }, [['Beiträge', p.beitraege], ['Ruf', p.ruf], p.xp > 0 && ['Arena', `Level ${LEVEL(p.xp)}`],
          p.stufe > 0 && ['Lernstufe', el('span', { class: 'fo-stufe', 'data-stufe': FO_STUFE[p.stufe][0], title: foStufe(p.stufe) }, FO_STUFE[p.stufe][1])],
          ['Dabei seit', foDatum(p.seit)]].filter(Boolean).map(([n, w]) => [el('dt', {}, n), el('dd', {}, typeof w === 'object' ? w : String(w))]))),
      el('div', { class: 'fo-b-haupt' },
        el('p', { class: 'fo-b-meta' }, el('span', {}, (anon ? anZeit : foZeit)(p.erstellt), p.bearbeitet ? ` · bearbeitet` : ''), el('span', {}, `#${(d.seite - 1) * 20 + i + 1}`)),
        p.weg === 2 && el('p', { class: 'fehlertext' }, `Entfernt, nur die Moderation sieht den Text. Grund: ${p.grund}`),
        text,
        p.reaktionen.length > 0 && el('p', { class: 'fo-reaktionen' }, Object.entries(zahl).map(([a, n]) => `${FO_REAKTION[a][0]} ${n}`).join('  '), ' · ', foNamen(p.reaktionen.map(r => r.name || 'Gelöscht'))),
        el('div', { class: 'fo-aktionen' },
          !anon && !p.eigen && darf && !p.weg && el('span', { class: 'fo-r-wahl' },
            // Knopf zeigt die eigene Reaktion (antippen nimmt sie zurück), sonst öffnet er die Auswahl; am Desktop reicht Hover
            el('button', { type: 'button', class: 'fo-r', 'aria-pressed': String(!!meine), 'aria-haspopup': 'true',
              onclick: meine ? tun('forum/reaktion', { beitrag: p.id, art: '' }) : e => e.currentTarget.parentNode.classList.toggle('offen') },
              meine ? FO_REAKTION[meine][0] : '🙂', el('span', {}, meine ? FO_REAKTION[meine][1] : 'Reagieren')),
            el('span', { class: 'fo-r-menu', role: 'group', 'aria-label': 'Reaktion wählen' },
              Object.entries(FO_REAKTION).map(([a, [zeichen, name]]) => el('button', { type: 'button', title: name, 'aria-label': name, 'aria-pressed': String(meine === a),
                onclick: tun('forum/reaktion', { beitrag: p.id, art: meine === a ? '' : a }) }, zeichen)))),
          el('span', { class: 'fo-links' },
            darf && !t.zu && !p.weg && el('button', { type: 'button', class: 'fo-link', onclick: () => zitat(p) }, 'Zitieren'),
            !p.weg && el('button', { type: 'button', class: 'fo-link', onclick: e => teilen(e, p, i) }, 'Teilen'),
            !anon && !p.weg && el('button', { type: 'button', class: 'fo-link', 'aria-pressed': String(p.gemerkt), onclick: tun('forum/lesezeichen', { beitrag: p.id, an: !p.gemerkt }) }, p.gemerkt ? 'Gemerkt' : 'Merken'),
            !anon && p.eigen && !p.weg && FO.bearbeiten !== p.id && el('button', { type: 'button', class: 'fo-link', onclick: () => { FO.bearbeiten = p.id; forumZeigen(); } }, 'Bearbeiten'),
            eigen && !p.weg && FO.bearbeiten !== p.id && el('button', { type: 'button', class: 'fo-link', onclick: () => loeschen(p) }, 'Löschen'),
            !eigen && !p.weg && el('button', { type: 'button', class: 'fo-link', onclick: () => melden(p) }, 'Melden'),
            ich.mod && !anon && p.weg === 2 && el('button', { type: 'button', class: 'fo-link', onclick: tun('admin/forum', { beitrag: p.id, weg: false }) }, 'Zurückholen'),
            ich.mod && p.bild && p.konto && el('button', { type: 'button', class: 'fo-link', onclick: tun('admin/forum', { bildWeg: p.konto }) }, 'Bild entfernen'),
            ich.mod && !p.weg && el('button', { type: 'button', class: 'fo-link', onclick: e => {
              const g = prompt('Grund, den alle sehen (z. B. „Regel 1: Lösungen zu einem laufenden Test“):'); if (g?.trim()) tun('admin/forum', { beitrag: p.id, weg: true, grund: g })(e);
            } }, 'Entfernen'),
            ich.mod && p.konto && !p.eigen && el('button', { type: 'button', class: 'fo-link', onclick: e => confirm(`${p.name} im Forum sperren? Lesen geht weiter.`) && tun('admin/forum', { konto: p.konto, sperren: true })(e) }, 'Sperren')))));
  };
  return [
    foLeiste(ich),
    foPfad([['#/forum', 'Forum'], [`#/forum/${t.bereich}`, t.bereichName]]),
    el('header', { class: 'ausgabe-kopf fo-kopf' }, el('h1', {}, foPill(t.praefix), ' ', t.titel),
      el('p', { class: 'unterzeile' }, el('span', {}, (anon ? anZeit : foZeit)(t.erstellt)), t.fach && el('span', {}, t.fach), el('span', {}, `${t.aufrufe} Aufrufe`), t.angeheftet ? el('span', {}, 'angeheftet') : null, t.zu ? el('span', {}, 'geschlossen') : null)),
    anon && el('p', { class: 'fo-anon-hinweis' }, foSchloss(), 'Anonymer Bereich: Hier steht kein Name, auch bei dir nicht.'),
    ich.mod && el('div', { class: 'fo-mod knopfreihe' },
      el('button', { class: 'knopf', type: 'button', onclick: tun('admin/forum', { thema: t.id, angeheftet: !t.angeheftet }) }, t.angeheftet ? 'Nicht mehr anheften' : 'Anheften'),
      el('button', { class: 'knopf', type: 'button', onclick: tun('admin/forum', { thema: t.id, zu: !t.zu }) }, t.zu ? 'Wieder öffnen' : 'Schließen'),
      el('select', { 'aria-label': 'Verschieben nach', onchange: e => tun('admin/forum', { thema: t.id, bereich: e.target.value })() },
        d.bereiche.map(b => el('option', { value: b.id, selected: b.id === t.bereich }, b.id === t.bereich ? `In: ${b.name}` : `→ ${b.name}`))),
      el('button', { class: 'knopf', type: 'button', onclick: e => confirm('Den ganzen Thread mit allen Antworten löschen?') && tun('admin/forum', { thema: t.id, loeschen: true }, () => { location.hash = `#/forum/${t.bereich}`; })(e) }, 'Thread löschen')),
    foSeiten(`#/forum/${t.id}`, d.seite, d.seiten),
    d.beitraege.map(beitrag),
    foSeiten(`#/forum/${t.id}`, d.seite, d.seiten),
    d.seite === d.seiten && (t.zu && !ich.team ? el('p', { class: 'leer' }, 'Dieser Thread ist geschlossen.')
      : darf ? el('section', { class: 'fo-antwort' }, el('h2', {}, anon ? 'Anonym antworten' : 'Antworten'),
        anon && el('p', { class: 'fo-anon-hinweis' }, foSchloss(), 'Dein Konto wird nicht mitgeschickt.'),
        foEditor({ key: 'a' + t.id, knopf: 'Antworten', senden: async text => {
          if (anon) await anSchreiben('anon-forum/antwort', { thema: t.id, text }); else await api('forum/antwort', { thema: t.id, text });
          const ziel = `#/forum/${t.id}/letzte`; if (location.hash === ziel) forumZeigen(); else location.hash = ziel;
        } }))
      : el('p', { class: 'leer' }, ich.darf && !anon ? [el('a', { href: '#/forum' }, 'Wähl deinen Namen'), ', dann kannst du antworten.'] : ich.gesperrt ? 'Du kannst im Forum gerade nur lesen.' : 'Zum Antworten bestätige zuerst deine E-Mail-Adresse.')),
    d.seite === d.seiten && d.aehnlich.length > 0 && el('section', { class: 'fo-kasten fo-aehnlich' }, el('h2', {}, 'Ähnliche Threads'),
      el('ul', { class: 'fo-neueste' }, d.aehnlich.map(x => el('li', {}, el('a', { href: `#/forum/${x.id}` }, foPill(x.praefix), ' ', x.titel),
        el('span', { class: 'meta' }, `${foZeit(x.letzte)} · ${x.antworten} ${x.antworten === 1 ? 'Antwort' : 'Antworten'}`))))),
  ];
}

async function foSuche(wort) {
  const d = await api('forum/suche?q=' + encodeURIComponent(wort)), n = d.treffer.length;
  return [
    foLeiste(d.ich, wort),
    foPfad([['#/forum', 'Forum']]),
    el('header', { class: 'ausgabe-kopf' }, el('h1', {}, `Suche: ${wort}`),
      el('p', { class: 'schlagzeile' }, n ? `${n === 40 ? 'Die besten 40' : n} ${n === 1 ? 'Treffer' : 'Treffer'} in Titeln und Beiträgen.` : 'Nichts gefunden. Versuch ein anderes Wort oder nur den Wortanfang, etwa „elastiz“.')),
    n > 0 && foTreffer(d.treffer),
  ];
}

const FO_HINWEIS = {
  antwort: h => h.anzahl > 1 ? [`${h.anzahl} neue Antworten in `, el('b', {}, h.titel), `, zuletzt von ${h.name || 'Gelöschtes Konto'}`] : [el('b', {}, h.name || 'Gelöschtes Konto'), ' hat in ', el('b', {}, h.titel), ' geantwortet'],
  zitat: h => [el('b', {}, h.name || 'Gelöschtes Konto'), ' hat dich in ', el('b', {}, h.titel), ' zitiert'],
  erwaehnung: h => [el('b', {}, h.name || 'Gelöschtes Konto'), ' hat dich in ', el('b', {}, h.titel), ' erwähnt'],
  reaktion: h => [el('b', {}, h.name || 'Gelöschtes Konto'), h.anzahl > 1 ? ` und ${h.anzahl - 1} ${h.anzahl === 2 ? 'weitere Person' : 'weitere'} haben` : ' hat',
    ' auf deinen Beitrag in ', el('b', {}, h.titel), ` reagiert${h.anzahl > 1 ? '' : `: ${FO_REAKTION[h.was]?.join(' ') || ''}`}`],
  pinnwand: h => [el('b', {}, h.name || 'Gelöschtes Konto'), ' hat auf deine Pinnwand geschrieben: ', `„${h.auszug}${h.auszug.length >= 120 ? ' …' : ''}“`],
};

async function foHinweise() {
  const d = await api('forum/hinweise');
  return [
    foLeiste(d.ich),
    foPfad([['#/forum', 'Forum']]),
    el('header', { class: 'ausgabe-kopf' }, el('h1', {}, 'Hinweise'), el('p', { class: 'schlagzeile' }, 'Antworten in Threads, in denen du geschrieben hast, Zitate, @Erwähnungen, Reaktionen und Kommentare auf deiner Pinnwand.')),
    d.hinweise.length ? el('ol', { class: 'fo-liste fo-hinweise' }, d.hinweise.map(h => el('li', { 'data-neu': h.neu ? '' : null },
      el('a', { href: h.art === 'pinnwand' ? `#/forum/mitglied/${encodeURIComponent(h.ziel)}` : foZu(h.thema, h.nr, h.beitrag) }, foAvatar(h.name, 0, h.bild), el('span', {}, FO_HINWEIS[h.art]?.(h) || h.art, el('span', { class: 'meta' }, foZeit(h.zeit)))))))
      : el('p', { class: 'leer' }, 'Noch nichts. Hier landet, wenn jemand in deinen Threads antwortet, dich zitiert, mit @Name erwähnt oder auf deine Beiträge reagiert.'),
  ];
}

async function foLesezeichen() {
  const d = await api('forum/lesezeichen');
  const weg = x => el('button', { type: 'button', class: 'fo-link', onclick: async e => {
    e.currentTarget.disabled = true;
    try { await api('forum/lesezeichen', { beitrag: x.id, an: false }); forumZeigen(); } catch (err) { status(err.message, true); }
  } }, 'Entfernen');
  return [
    foLeiste(d.ich),
    foPfad([['#/forum', 'Forum']]),
    el('header', { class: 'ausgabe-kopf' }, el('h1', {}, 'Lesezeichen'), el('p', { class: 'schlagzeile' }, 'Beiträge, die du dir mit „Merken“ gespeichert hast. Nur du siehst sie.')),
    d.lesezeichen.length ? foTreffer(d.lesezeichen, weg) : el('p', { class: 'leer' }, 'Noch keine. Unter jedem Beitrag steht „Merken“.'),
  ];
}

function foPinnwand(p, ich) {  // Kommentare auf der Profilseite, wie Profilnachrichten in klassischen Foren; reiner Text, keine Formatierung
  const key = 'w:' + p.name.toLowerCase();
  const feld = el('textarea', { class: 'fo-feld', rows: 2, maxlength: 1000, 'aria-label': 'Kommentar', oninput: e => { FO.entwurf[key] = e.target.value; },
    placeholder: p.eigen ? 'Schreib etwas auf deine Pinnwand …' : `Schreib ${p.name} etwas …` });
  feld.value = FO.entwurf[key] || '';
  const senden = async e => {
    e.preventDefault();
    const knopf = e.submitter; knopf.disabled = true;
    try { await api('forum/pinnwand', { name: p.name, text: feld.value }); delete FO.entwurf[key]; forumZeigen(); } catch (err) { status(err.message, true); knopf.disabled = false; }
  };
  return el('section', { class: 'fo-kasten fo-pinnwand', id: 'pinnwand' }, el('h2', {}, `Pinnwand${p.pinnwand.length ? ` (${p.pinnwand.length})` : ''}`),
    ich.darf && ich.gewaehlt && !ich.gesperrt && el('form', { class: 'fo-w-neu', onsubmit: senden }, feld, el('button', { class: 'knopf voll' }, 'Kommentieren')),
    p.pinnwand.length ? el('ol', { class: 'fo-w-liste' }, p.pinnwand.map(w => el('li', {},
      foAvatar(w.name, 0, w.bild),
      el('div', {}, el('p', { class: 'fo-w-kopf' }, foName(w.name), el('span', { class: 'meta' }, foZeit(w.zeit)),
          w.darf_weg && el('button', { type: 'button', class: 'fo-link', onclick: async e => {
            if (!confirm('Diesen Kommentar löschen?')) return;
            e.currentTarget.disabled = true;
            try { await api('forum/pinnwand', { weg: w.id }); } catch (err) { status(err.message, true); }
            forumZeigen();
          } }, 'Löschen')),
        el('p', { class: 'fo-w-text' }, w.text)))))
      : el('p', { class: 'leer' }, p.eigen ? 'Noch keine Kommentare. Andere können dir hier etwas schreiben.' : `Noch keine Kommentare. Schreib ${p.name} als Erste:r etwas.`));
}

async function foMitglied(name) {
  const d = await api('forum/profil?name=' + encodeURIComponent(name)), p = d.profil, r = Object.entries(p.reaktionen);
  const hat = p.trophaeen.filter(t => t.hat).length;
  return [
    foLeiste(d.ich),
    foPfad([['#/forum', 'Forum']]),
    el('header', { class: 'fo-profil' }, foAvatar(p.name, p.stufe, p.bild),
      el('div', {}, el('h1', {}, p.name),
        p.eigen && el('p', { class: 'fo-bild-knoepfe' },
          el('label', { class: 'fo-link' }, p.bild ? 'Profilbild ändern' : 'Profilbild hinzufügen',
            el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async e => {
              const f = e.currentTarget.files[0]; if (!f) return;
              try { status('Bild wird hochgeladen …'); await foBildWaehlen(f); status('Profilbild gespeichert.'); forumZeigen(); } catch (err) { status(err.message, true); }
            } })),
          p.bild && el('button', { type: 'button', class: 'fo-link', onclick: async () => {
            try { await api('forum/bild', { bild: '' }); forumZeigen(); } catch (err) { status(err.message, true); }
          } }, 'Entfernen')),
        el('p', { class: 'unterzeile' }, el('span', { class: 'fo-rang', 'data-team': p.team ? '' : null }, foRang(p)), p.abzeichen && el('span', { class: 'fo-abzeichen' }, p.abzeichen),
          el('span', {}, `dabei seit ${foDatum(p.seit, true)}`)),
        p.stufe > 0 && el('p', { class: 'fo-stufe-text', 'data-stufe': FO_STUFE[p.stufe][0] }, foStufe(p.stufe)),
        !p.eigen && foDarf(d.ich) && el('a', { class: 'knopf fo-dm', href: '#/nachrichten/' + p.id }, 'Nachricht schreiben'))),
    el('dl', { class: 'fo-zahlen' }, [['Beiträge', p.beitraege], ['Threads', p.themen], ['Ruf', p.ruf], ['Trophäen', hat], p.xp > 0 ? ['Level', LEVEL(p.xp)] : null]
      .filter(Boolean).map(([n, w]) => el('div', {}, el('dt', {}, n), el('dd', {}, String(w))))),
    r.length ? el('p', { class: 'fo-reaktionen' }, 'Bekommen: ', r.map(([a, n]) => `${FO_REAKTION[a]?.[0] || ''} ${n}× ${FO_REAKTION[a]?.[1] || a}`).join(' · ')) : null,
    foPinnwand(p, d.ich),
    el('section', { class: 'fo-kasten' }, el('h2', {}, `Trophäen: ${hat} von ${p.trophaeen.length}`),
      p.eigen && hat > 0 && el('p', { class: 'meta' }, 'Eine deiner Trophäen kannst du als Abzeichen neben deinem Namen zeigen.'),
      el('ul', { class: 'arena-abzeichen' }, p.trophaeen.map(t => {
        const an = p.abzeichen === `${t.zeichen} ${t.name}`;
        return el('li', { class: t.hat ? 'hat' : null }, el('b', {}, `${t.zeichen} ${t.name}`), el('span', { class: 'meta' }, t.text),
          p.eigen && t.hat && el('button', { type: 'button', class: 'fo-link fo-zeigen', 'aria-pressed': String(an), onclick: async e => {
            e.currentTarget.disabled = true;
            try { await api('forum/abzeichen', { name: an ? '' : t.name }); forumZeigen(); } catch (err) { status(err.message, true); e.target.disabled = false; }
          } }, an ? '✓ Am Namen' : 'Am Namen zeigen'));
      }))),
    el('section', {}, el('h2', {}, 'Letzte Beiträge'),
      p.letzte.length ? foTreffer(p.letzte) : el('p', { class: 'leer' }, p.eigen ? 'Du hast noch nichts geschrieben.' : 'Noch nichts geschrieben.')),
  ];
}

const dmName = p => p.name || p.email || 'Ohne Namen';  // ohne Namen: nur das Team sieht die Adresse

async function nachrichtenZeigen() {
  const s = $('nachrichten'), h = location.hash, mit = Number(h.split('/')[2]) || 0;
  if (!s.childElementCount) s.replaceChildren(el('p', { class: 'leer' }, 'Lade die Nachrichten …'));
  try {
    const inhalt = mit ? await dmGespraech(mit) : await dmListe();
    if (location.hash !== h) return;
    s.replaceChildren(...inhalt.flat(Infinity).filter(Boolean));
    DM.mit = mit || null;
    if (mit) dmUnten();
  } catch (e) { if (location.hash === h) s.replaceChildren(...ladeFehler(e, nachrichtenZeigen)); }
}

async function dmListe() {
  const d = await api('nachrichten');
  dmMarke(d.neu);
  return [
    el('header', { class: 'ausgabe-kopf' }, el('h1', {}, 'Nachrichten'), el('p', { class: 'schlagzeile' }, 'Private Gespräche. Nur ihr zwei seht sie.')),
    ICH?.ecke && dmSuche(),
    d.gespraeche.length ? el('ol', { class: 'fo-liste fo-hinweise dm-liste' }, d.gespraeche.map(g => dmEintrag(g, [g.eigen ? 'Du: ' : '', g.text], g.neu)))
      : el('p', { class: 'leer' }, 'Noch keine Nachrichten. Im Forum steht auf jedem Profil „Nachricht schreiben“.'),
  ];
}

const dmEintrag = (p, auszug, neu) => el('li', { 'data-neu': neu ? '' : null },
  el('a', { href: '#/nachrichten/' + p.id }, foAvatar(dmName(p), 0, p.forum && p.bild),
    el('span', { class: 'dm-zeile' },
      el('span', { class: 'dm-wer' }, el('b', {}, dmName(p)), p.team && el('span', { class: 'fo-rang', 'data-team': '' }, 'Team'), p.zeit ? el('span', { class: 'meta' }, foZeit(p.zeit)) : null),
      el('span', { class: 'fo-auszug' }, ...auszug)),
    neu ? el('span', { class: 'fo-neu dm-neu', 'aria-label': `${neu} ungelesen` }, String(neu)) : null));

function dmSuche() {  // Admin-Ecke: jedem Konto schreiben, gesucht nach Adresse oder Namen
  const treffer = el('ol', { class: 'fo-liste fo-hinweise dm-liste dm-treffer' });
  let uhr = 0;
  const suchen = q => { clearTimeout(uhr); uhr = setTimeout(async () => {
    if (!q) return treffer.replaceChildren();
    try {
      const d = await api('nachrichten/suche?q=' + encodeURIComponent(q));
      if (feld.value.trim() === q) treffer.replaceChildren(...d.length ? d.map(p => dmEintrag(p, [p.name ? p.email : ''])) : [el('li', { class: 'leer' }, 'Niemand gefunden.')]);
    } catch (e) { treffer.replaceChildren(el('li', { class: 'fehlertext' }, e.message)); }
  }, 200); };
  const feld = el('input', { type: 'search', placeholder: 'Neue Nachricht an: Adresse oder Name', 'aria-label': 'Neue Nachricht an', autocomplete: 'off', maxlength: 100, oninput: e => suchen(e.target.value.trim()) });
  return [el('form', { class: 'fo-suche dm-suche', role: 'search', onsubmit: e => { e.preventDefault(); suchen(feld.value.trim()); } }, feld, el('button', { class: 'knopf', type: 'submit' }, 'Suchen')), treffer];
}

async function dmGespraech(mit) {
  const d = await api('nachrichten/verlauf?mit=' + mit), p = d.mit, key = String(mit);
  dmMarke(d.neu);
  DM.letzte = d.nachrichten.at(-1)?.id || 0;
  const feld = el('textarea', { class: 'fo-feld', id: 'dm-feld', rows: 3, maxlength: 2000, 'aria-label': `Nachricht an ${dmName(p)}`, placeholder: `Schreib ${dmName(p)} …`,
    oninput: e => { DM.entwurf[key] = e.target.value; },
    onkeydown: e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.target.form.requestSubmit(); } } });
  feld.value = DM.entwurf[key] || '';
  const senden = async e => {
    e.preventDefault();
    const knopf = e.target.querySelector('button'); knopf.disabled = true;
    try { await api('nachrichten', { mit, text: feld.value }); delete DM.entwurf[key]; await nachrichtenZeigen(); $('dm-feld')?.focus(); }
    catch (err) { status(err.message, true); knopf.disabled = false; }
  };
  const blockieren = el('button', { type: 'button', class: 'fo-link', onclick: async e => {
    if (!p.blockiert && !confirm(`${dmName(p)} blockieren? Ihr könnt euch dann nicht mehr schreiben, bis du es wieder aufhebst.`)) return;
    e.currentTarget.disabled = true;
    try { await api('nachrichten', { mit, block: !p.blockiert }); } catch (err) { status(err.message, true); }
    nachrichtenZeigen();
  } }, p.blockiert ? 'Blockierung aufheben' : 'Blockieren');
  return [
    foPfad([['#/nachrichten', 'Nachrichten']]),
    el('header', { class: 'dm-kopf' }, foAvatar(dmName(p), 0, p.forum && p.bild),
      el('div', {}, el('h1', {}, p.forum ? el('a', { class: 'fo-p-name', href: '#/forum/mitglied/' + encodeURIComponent(p.name) }, p.name) : dmName(p)),
        el('p', { class: 'meta' }, [p.team && 'Lernhelfer-Team', p.name && p.email].filter(Boolean).join(' · ') || 'Privates Gespräch'))),
    el('ol', { class: 'dm-verlauf', id: 'dm-verlauf' }, d.nachrichten.length ? dmBlasen(d.nachrichten) : el('li', { class: 'dm-tag' }, `Noch nichts geschrieben. Sag ${dmName(p)} hallo.`)),
    p.blockiert ? el('p', { class: 'leer' }, 'Du hast diese Person blockiert. Ihr könnt euch nicht schreiben.')
      : el('form', { class: 'fo-w-neu dm-form', onsubmit: senden }, feld, el('button', { class: 'knopf voll' }, 'Senden')),
    el('p', { class: 'meta dm-fuss' }, el('span', { class: 'dm-taste' }, 'Strg + Enter sendet. '), blockieren),
  ];
}

async function foNeu(id) {
  const d = await api('forum'), b = d.bereiche.find(x => x.id === id), key = 'n' + id;
  if (!b) throw new Error('Diesen Bereich gibt es nicht.');
  const anon = b.anonym;
  if (anon ? !anDarf(d.ich) : !foDarf(d.ich) || b.team && !d.ich.team) { location.hash = '#/forum'; return []; }
  if (anon) anVorbereiten(d.ich);
  const arten = Object.keys(FO_PRAEFIX).filter(p => p !== 'news' || !anon && d.ich.team);
  let art = FO.entwurf[key + ':p'] || (b.team ? 'news' : FO_STANDARD[id] || 'diskussion');
  if (art === 'guide' && FO.entwurf[key] == null) FO.entwurf[key] = FO_GUIDE;
  const chips = el('div', { class: 'arena-chips fo-arten', role: 'group', 'aria-label': 'Art des Threads' }, arten.map(p => el('button', { type: 'button', class: 'vt-filter', 'aria-pressed': String(p === art),
    onclick: e => {
      art = FO.entwurf[key + ':p'] = p;
      chips.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === e.currentTarget)));
      const f = $('fo-' + key); if (p === 'guide' && !f.value.trim()) f.value = FO.entwurf[key] = FO_GUIDE;
    } }, FO_PRAEFIX[p])));
  const fach = el('select', { id: 'fo-fach', onchange: e => { FO.entwurf[key + ':f'] = e.target.value; } }, el('option', { value: '' }, 'Kein bestimmtes Fach'),
    Object.keys(R).map(f => el('option', { value: f, selected: FO.entwurf[key + ':f'] === f }, f)));
  return [
    foPfad([['#/forum', 'Forum'], [`#/forum/${b.id}`, b.name]]),
    el('header', { class: 'ausgabe-kopf' }, el('h1', {}, anon ? 'Anonym schreiben' : 'Neuer Thread'), el('p', { class: 'schlagzeile' }, `in ${b.name}`)),
    el('div', { class: 'fo-neu-form' },
      anon && el('p', { class: 'fo-anon-hinweis' }, foSchloss(), 'Ohne Namen: Dein Konto wird nicht mitgeschickt. Löschen kannst du den Thread später auf diesem Gerät.'),
      el('p', { class: 'fo-label' }, 'Was ist das?'), chips,
      el('label', { class: 'fo-label', for: 'fo-fach' }, 'Fach'), fach,
      el('p', { class: 'fo-label' }, 'Titel und Text'),
      foEditor({ key, titel: '', knopf: anon ? 'Anonym veröffentlichen' : 'Veröffentlichen', abbrechen: () => { location.hash = `#/forum/${b.id}`; },
        senden: async (text, titel) => {
          const daten = { bereich: b.id, praefix: art, titel, text, fach: fach.value };
          const r = anon ? await anSchreiben('anon-forum/thema', daten) : await api('forum/thema', daten);
          delete FO.entwurf[key + ':p']; delete FO.entwurf[key + ':f']; location.hash = `#/forum/${r.id}`;
        } }),
      anon ? anInfo() : [el('p', { class: 'klein' }, 'Ein guter Guide nimmt sich eine Methode vor, ganz genau: Was bringt sie, welche Studie zeigt das, Schritt für Schritt, typische Fehler. Schaubilder gehen wie in der Wochenausgabe mit einem ```bild-Block. Karteikarten teilst du auf der Seite Karteikarten mit „Im Forum teilen“.'),
        foRegeln()]),
  ];
}

/* ---------- Forum: anonyme Bereiche ----------
   Geschrieben wird ohne Anmeldung (credentials: 'omit') und mit einer Marke. Die Marken lässt sich das Konto vorab signieren, geblendet
   (Chaum, RSA-FDH): Der Server signiert Zufall und sieht beim Einlösen eine Marke ohne Konto, darum kann er beides nicht verbinden. */
const AN_REGELN = [
  'Eigene Erfahrungen und Meinungen, keine medizinische oder rechtliche Beratung und keine Anleitungen zur Einnahme.',
  'Sachliche Kritik an Lehrveranstaltungen ist erwünscht. Verboten sind Beleidigungen, üble Nachrede, persönliche Angriffe und Doxxing (private Daten anderer).',
  'Verboten: Urheberrechtsverstöße wie geleakte Prüfungen oder abgetippte Folien.',
  'Verboten: Handel, Kauf- und Verkaufsgesuche, Bezugsquellen und Tipps zur illegalen Beschaffung von kontrollierten Substanzen oder Medikamenten.',
  'Rechtswidriges kannst du über „Melden“ am Beitrag oder über das Impressum melden. Es wird unverzüglich gelöscht.',
];

const AN_SICHER = [
  'Dein Beitrag geht ohne Anmeldung raus. Statt deines Kontos zeigt er eine Marke vor, die nur eines beweist: Hier schreibt ein Mitglied.',
  'Die Marken holt dein Browser vorher und macht sie dabei unkenntlich (Blindsignatur). Der Server kann eine Marke darum keinem Konto zuordnen, auch nicht, wenn er wollte.',
  'Gespeichert werden Titel, Text und die Uhrzeit, auf die Stunde gerundet. Kein Konto, keine IP-Adresse, kein Gerät. „Gelesen“, Reaktionen und Lesezeichen gibt es hier nicht.',
  'Löschen kannst nur du, auf diesem Gerät: Es merkt sich, welche Beiträge von dir sind.',
  'Lesen können alle Mitglieder, wie im übrigen Forum. Verraten kann dich nur der Text selbst: Details, Schreibstil, Screenshots von anderen.',
];

const AN_MARKEN = 'anon-marken', AN_EIGEN = 'anon-eigen';

const anJson = (k, sonst) => { try { return JSON.parse(merk(k) || 'null') ?? sonst; } catch { return sonst; } };

const anDarf = ich => ich.darf && !ich.gesperrt;  // anonym braucht keinen Forum-Namen

const anZeit = t => Date.now() - t < 7200e3 ? 'vor kurzem' : foZeit(t);  // der Server rundet auf die Stunde ab

const anEigen = id => !!anJson(AN_EIGEN, {})[id];

const foSvg = (klasse, pfade) => { const s = el('span', { class: klasse, 'aria-hidden': 'true' }); s.innerHTML = `<svg viewBox="0 0 24 24">${pfade}</svg>`; return s; };

const foSchloss = () => foSvg('fo-schloss', '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>');

const foMaske = () => foSvg('fo-avatar fo-maske', '<path d="M3 11.5h18M6.5 11.5 8 6h8l1.5 5.5"/><circle cx="8" cy="16" r="2.5"/><circle cx="16" cy="16" r="2.5"/><path d="M10.5 16h3"/>');

const foAnon = bereich => /^anon-/.test(bereich || '');

const foWer = (name, bereich) => name || (foAnon(bereich) ? 'Anonym' : 'Gelöschtes Konto');

// Große Zahlen für die Blindsignatur: Base64url ↔ BigInt, Potenz und Inverses mod n, FDH wie auf dem Server (acht SHA-256 über Marke und i)
const anZahl = b => BigInt('0x' + (Array.from(b, x => x.toString(16).padStart(2, '0')).join('') || '0'));

const anBytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

const anB64 = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const anZahl64 = x => anB64(Uint8Array.from(x.toString(16).padStart(512, '0').match(/../g), h => parseInt(h, 16)));

const anPot = (b, e, n) => { let r = 1n; for (b %= n; e > 0n; e >>= 1n) { if (e & 1n) r = r * b % n; b = b * b % n; } return r; };

const anInv = (a, n) => { let [t, nt, r, nr] = [0n, 1n, n, a % n]; while (nr) { const q = r / nr; [t, nt] = [nt, t - q * nt]; [r, nr] = [nr, r - q * nr]; } return r === 1n ? (t + n) % n : null; };

async function anFdh(m, n) {
  const teile = await Promise.all(Array.from({ length: 8 }, (_, i) => crypto.subtle.digest('SHA-256', new Uint8Array([...new TextEncoder().encode(m), i]))));
  return anZahl(new Uint8Array(teile.flatMap(t => [...new Uint8Array(t)]))) % n;
}

async function anOhne(pfad, body) {  // wie api(), aber ohne Cookie: der Server sieht kein Konto
  const r = await hole('api/' + pfad, body === undefined ? { credentials: 'omit', cache: 'no-store' }
    : { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error?.message || antwortSatz(r.status)), { status: r.status });
  return j;
}

let AN_KEY = null;  // öffentlicher Schlüssel, ohne Anmeldung geholt; jede Signatur wird damit geprüft, ein Schlüssel nur für eine Person fiele auf

async function anSchluessel() {
  if (!AN_KEY) { const j = await anOhne('anon-forum/marke'); AN_KEY = { id: j.n.slice(0, 16), n: anZahl(anBytes(j.n)), e: anZahl(anBytes(j.e)) }; }
  return AN_KEY;
}

const anVorrat = () => anJson(AN_MARKEN, []).filter(x => x.k === AN_KEY?.id);

async function anAuffuellen() {  // beim Öffnen eines Bereichs, nicht beim Absenden: sonst deckt sich die Zeit des Holens mit der des Beitrags
  const k = await anSchluessel(), vorrat = anVorrat();
  if (vorrat.length >= 3) return vorrat;
  const neu = [];
  while (neu.length < 6 - vorrat.length) {
    const r = anZahl(crypto.getRandomValues(new Uint8Array(256))) % k.n, ri = anInv(r, k.n), m = anB64(crypto.getRandomValues(new Uint8Array(32)));
    if (ri) neu.push({ m, ri, h: await anFdh(m, k.n), r });
  }
  const { signaturen } = await api('anon-forum/marken', { blind: neu.map(x => anZahl64(x.h * anPot(x.r, k.e, k.n) % k.n)) });
  const gut = neu.map((x, i) => ({ m: x.m, h: x.h, s: anZahl(anBytes(signaturen[i])) * x.ri % k.n })).filter(x => anPot(x.s, k.e, k.n) === x.h);
  if (!gut.length) throw new Error('Die anonymen Marken passen nicht zum Schlüssel des Servers. Bitte melde das als Fehler.');
  const alle = [...vorrat, ...gut.map(x => ({ k: k.id, m: x.m, s: anZahl64(x.s) }))];
  merk(AN_MARKEN, JSON.stringify(alle));
  return alle;
}

async function anSchreiben(pfad, body) {  // eine Marke nehmen, ohne Anmeldung senden, das Löschgeheimnis merken
  await anSchluessel();
  for (let versuch = 0; ; versuch++) {
    const vorrat = anVorrat().length ? anVorrat() : await anAuffuellen(), marke = vorrat[0], geheim = anB64(crypto.getRandomValues(new Uint8Array(32)));
    merk(AN_MARKEN, JSON.stringify(vorrat.slice(1)));  // vorher weg: eine Marke gilt nur einmal
    try {
      const r = await anOhne(pfad, { ...body, marke: { m: marke.m, s: marke.s }, loesch: geheim });
      merk(AN_EIGEN, JSON.stringify({ ...anJson(AN_EIGEN, {}), [r.beitrag ?? r.id]: geheim }));
      return r;
    } catch (e) { if (e.status !== 410 || versuch) throw e; }  // Marke verbraucht oder alter Schlüssel: einmal mit der nächsten
  }
}

async function anLoeschen(id) {
  const eigen = anJson(AN_EIGEN, {}), r = await anOhne('anon-forum/loeschen', { beitrag: id, geheim: eigen[id] });
  delete eigen[id]; merk(AN_EIGEN, JSON.stringify(eigen));
  return r;
}

function anRegeln() {  // einmal pro Gerät bestätigen; Esc oder „Zurück“ führt aus dem Bereich
  const d = $('meldung'), raus = () => { location.hash = '#/forum'; };
  d.addEventListener('cancel', raus, { once: true });
  d.replaceChildren(el('div', { class: 'innen fo-regeln' },
    el('h2', { id: 'm-titel' }, foSchloss(), ' Regeln für die anonymen Bereiche'),
    el('p', { class: 'klein' }, 'Hier steht nie ein Name. Damit das so bleiben kann, gilt:'),
    el('ol', {}, AN_REGELN.map(r => el('li', {}, r))),
    el('div', { class: 'knopfreihe' },
      el('button', { class: 'knopf', type: 'button', onclick: () => { d.removeEventListener('cancel', raus); d.close(); raus(); } }, 'Zurück'),
      el('button', { class: 'knopf voll', type: 'button', autofocus: true, onclick: () => { d.removeEventListener('cancel', raus); merk('anon-ok', '2'); d.close(); } }, 'Verstanden'))));
  if (!d.open) d.showModal();
}

function anVorbereiten(ich) {
  if (merk('anon-ok') !== '2') anRegeln();
  if (anDarf(ich)) anAuffuellen().catch(() => {});  // still im Hintergrund; ein Fehler zeigt sich erst beim Absenden
}

const anInfo = () => [
  el('details', { class: 'fo-kasten fo-regeln fo-anon fo-anon-info', open: merk('anon-info') !== 'zu', ontoggle: e => merk('anon-info', e.currentTarget.open ? null : 'zu') },
    el('summary', {}, 'So bleibt das anonym'), el('ul', {}, AN_SICHER.map(x => el('li', {}, x)))),
  el('details', { class: 'fo-kasten fo-regeln fo-anon' }, el('summary', {}, 'Regeln hier'), el('ol', {}, AN_REGELN.map(r => el('li', {}, r))),
    el('p', { class: 'klein' }, 'Verstöße kannst du bei jedem Beitrag melden. Wer meldet, wird hier ebenfalls nicht gespeichert.')),
];

const FO_GRUENDE = ['Beleidigung oder üble Nachrede', 'Doxxing: Namen oder Daten anderer', 'Handel, Bezugsquellen oder Beschaffung', 'Urheberrecht, etwa abgetippte Folien oder geleakte Prüfungen', 'Lösungen zu einem laufenden Test', 'Sonstiges'];

function foMelden(p, anon) {
  const d = $('meldung'), fehler = el('p', { class: 'fehlertext', hidden: true, role: 'alert' });
  d.replaceChildren(el('form', { class: 'innen', onsubmit: async e => {
      e.preventDefault();
      const f = e.target.elements, notiz = f.notiz.value.trim();
      f.knopf.disabled = true;
      try {
        await api('forum/melden', { beitrag: p.id, grund: notiz ? `${f.grund.value}: ${notiz}` : f.grund.value });
        d.replaceChildren(el('div', { class: 'innen' }, el('h2', { id: 'm-titel' }, 'Danke!'),
          el('p', { class: 'klein' }, 'Die Meldung ist angekommen. Rechtswidriges wird unverzüglich entfernt.'),
          el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf voll', type: 'button', autofocus: true, onclick: () => d.close() }, 'Schließen'))));
      } catch (err) { fehler.textContent = err.message; fehler.hidden = false; f.knopf.disabled = false; }
    } },
    el('h2', { id: 'm-titel' }, 'Beitrag melden'),
    el('fieldset', { class: 'fo-gruende' }, el('legend', {}, 'Was stimmt nicht?'),
      FO_GRUENDE.map(g => el('label', { class: 'haken' }, el('input', { type: 'radio', name: 'grund', value: g, required: true }), g))),
    el('label', { class: 'feld' }, el('span', {}, 'Noch etwas dazu? ', el('span', { class: 'opt' }, 'optional')), el('textarea', { name: 'notiz', rows: 3, maxlength: 900 })),
    el('p', { class: 'klein' }, anon ? 'Wer meldet, wird im anonymen Bereich nicht gespeichert.' : 'Das Team sieht, wer gemeldet hat. Die gemeldete Person sieht es nicht.'),
    fehler,
    el('div', { class: 'knopfreihe' }, el('button', { class: 'knopf', type: 'button', onclick: () => d.close() }, 'Abbrechen'),
      el('button', { class: 'knopf voll', name: 'knopf' }, 'Melden'))));
  d.showModal();
}
