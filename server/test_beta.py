"""Lokale Browserprobe mit einer leeren Datenbank. Benötigt Python-Playwright und Chromium."""
import base64
import datetime
import hashlib
import io
import json
import math
import os
import re
from pathlib import Path
import socket
import sqlite3
import subprocess
import threading
import urllib.parse
import http.client
import http.server
import sys
import tempfile
import time
import warnings
import wave
import zipfile

from playwright.sync_api import sync_playwright, expect


def pruefen(browser, url):
    kontext = browser.new_context(viewport={"width": 1260, "height": 910}, service_workers="block")
    seite = kontext.new_page()
    seite.set_default_timeout(5000)
    fehler = []
    seite.on('pageerror', lambda e: (print('Browser:', str(e)), fehler.append(str(e))))
    def bild(name):
        assert not seite.locator('body').evaluate("""e => {
            const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
            while(w.nextNode()) if(['undefined','null','false'].includes(w.currentNode.data)
                && w.currentNode.parentElement.checkVisibility())return true
            return false
        }"""), name
        if os.getenv("BETA_BILDER"):
            seite.screenshot(path=str(Path(os.environ["BETA_BILDER"]) / (name+".png")))
        assert seite.evaluate("document.documentElement.scrollWidth <= innerWidth+1"), name
    def knopf(name):
        return seite.get_by_role('button', name=name, exact=True).first
    def api(pfad, daten, methode="POST"):
        seite.evaluate("""async ([pfad,daten,method])=>{
            const r=await fetch('/api/'+pfad,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(daten)});
            if(!r.ok)throw Error(r.status+' '+await r.text());
        }""",[pfad,daten,methode])
    def put(pfad, wert):
        roh = wert if isinstance(wert, str) else json.dumps(wert)
        api('gh/repos/lernhelfer/konto/contents/'+pfad,{'content':base64.b64encode(roh.encode()).decode()},'PUT')

    seite.goto(url+'/app')
    expect(seite.locator('.bl-blatt')).to_be_visible()
    bild('gast')
    knopf('Ja').click()
    expect(seite.locator('.bl-rechnung')).to_contain_text('1.045')
    seite.wait_for_timeout(460)
    bild('antwort')
    seite.set_viewport_size({'width':375, 'height':780})
    bild('handy')
    seite.goto(url+'/app#/runde/umsatz')
    seite.locator('.bl-eigen summary').click()
    for label, wert in zip(['Deine Frage', 'Antwort A', 'Antwort B', 'Kurze Erklärung'],
                           ['Was ist 2 × 3?', '6', '5', 'Zweimal drei ergibt sechs.']):
        seite.get_by_label(label, exact=True).fill(wert)
    knopf('Link erstellen').click()
    pfad = seite.get_by_text('Selbst ausprobieren').get_attribute('href')
    assert pfad.startswith('#/runde/e-')
    assert 'wa.me/' in seite.get_by_text('Per WhatsApp teilen').last.get_attribute('href')
    seite.goto(url+'/app'+pfad)
    knopf('6').click()
    expect(seite.locator('.bl-gast')).to_contain_text('Zweimal drei')
    seite.goto(url+'/app#/runde/e-fehler')
    expect(seite.locator('.bl-gast')).to_contain_text('unvollständig')
    seite.goto(url+'/app#/runde/e-%')
    expect(seite.locator('.bl-gast')).to_contain_text('unvollständig')
    print('Gast und Teilen ok')

    api('registrieren',{'email':'beta-probe@student.uibk.ac.at','passwort':'nur-lokales-testkonto','agb':True})
    api('pc',{})
    seite.goto(url+'/app')
    seite.reload()
    expect(seite.locator('#tagneu .t-work')).to_contain_text('Warte auf ersten Abgleich')
    bild('einrichten')
    heute = datetime.date.today()
    morgen = (heute+datetime.timedelta(days=1)).isoformat()
    put('abgleich.json',{'ok':True, 'zeit':datetime.datetime.now().isoformat(), 'text':'Zwei Fächer'})
    for f, tage in [('Mathematik',1),('VWL',2)]:
        put('faecher/'+f+'.json',{'dateien':[{'datei':'Probe.pdf','art':'folien','text':'Beispiel für die Vorlesung zur Nachfrage.'}]})
        termin = (heute-datetime.timedelta(days=tage)).isoformat()
        meta = {'schlagzeile':'Preise und Mengen' if f=='VWL' else 'Mathematik',
                'termine':[{'art':'Test','datum':morgen,'zeit':'10:00','titel':'VO-Prüfung'}] if f=='VWL' else [],
                'begriffe':[{'begriff':'Umsatz','definition':'Preis mal Menge'},{'begriff':'Gewinn','definition':'Erlöse minus Kosten'}]}
        md = """## Zusammenfassung
**Das Wichtigste**
- Der Umsatz ist Preis mal Menge.
- Sinkt der Preis, kann die Nachfrage steigen.
- Bei gleicher Menge steigt der Umsatz mit dem Preis.

### Preiselastizität der Nachfrage
*Quelle: Probe, Folie 2*

Wie stark reagieren Käufer auf eine Preisänderung? Bei einem Preisanstieg um 10 % verkaufen wir 5 % weniger.

#### Check: Was passiert mit dem Umsatz?
Er steigt um 4,5 %.

### Gewinn
Vom Umsatz ziehst du alle Kosten ab.

#### Check: Was bleibt nach Abzug der Kosten?
Der Gewinn.

## Übungsaufgaben
### Laden · Preisanstieg
Berechne den Umsatz für 3 Stück zu 2 €.
#### Lösung
6 €

"""
        put('lernseiten/'+f+'/'+termin+'.md',md+'```json\n'+json.dumps(meta)+'\n```')
    seite.set_viewport_size({'width':1260,'height':910})
    seite.reload()
    # Startseite: Morgen ist die Prüfung in VWL, also steht oben das Briefing und daneben eine Frage dazu; darunter je Vorlesung eine Zeile
    expect(seite.locator('#tagneu .vo-gross')).to_contain_text('VO-Prüfung')
    expect(seite.locator('#tagneu .vo-gross li')).to_have_count(3)
    expect(seite.locator('#tagneu .vo-gross .vo-link')).to_have_attribute('href','#/briefing/VWL')
    expect(seite.locator('#tagneu .t-quiz')).to_contain_text('VWL')
    zeilen = seite.locator('#tagneu .vo-zeile:not(.vo-gross)')
    assert zeilen.locator('h2').count() == seite.locator('#nav-faecher a').count()
    expect(seite.locator('#tagneu .t-work')).to_contain_text('Stand aus OLAT: ')
    # Menü: zehn Einträge. Was zusammengehört, hängt über Reiter zusammen, jede Seite hat genau einen Titel, und nichts geht verloren
    leiste = seite.locator('#seitenleiste nav.navi')
    assert [a.strip() for a in leiste.locator('> a:visible').all_inner_texts()] == ['Vorlesungen','Mitschrift','Begriffsnetz','Üben','Prüfung','Termine und Noten','Suchen und erklären','Vortrag','Unterlagen','Konto und Hilfe']
    leiste.get_by_role('link',name='Suchen und erklären',exact=True).click()  # ein Feld statt drei Reiter
    expect(seite.locator('#su-feld')).to_be_visible()
    expect(seite.locator('#reiter nav')).to_be_hidden()
    expect(seite.locator('main h1:visible')).to_have_text(['Suchen und erklären'])
    leiste.get_by_role('link',name='Vortrag',exact=True).click()  # eine Seite: Folien erstellen, Vortrag proben
    expect(seite.locator('#praesentation')).to_be_visible()
    expect(seite.locator('#vortrag')).to_be_visible()
    expect(seite.locator('main h1:visible')).to_have_text(['Vortrag'])
    for eintrag, teile in {'Unterlagen':['Dateien','OLAT'], 'Konto und Hilfe':['Konto','Anleitung','Changelog']}.items():
        leiste.get_by_role('link',name=eintrag,exact=True).click()
        expect(seite.locator('#reiter nav a')).to_have_text(teile)
        for teil in teile:
            seite.locator('#reiter nav').get_by_role('link',name=teil,exact=True).click()
            expect(seite.locator('#reiter a[aria-current]')).to_have_text(teil)
            expect(seite.locator('main h1:visible')).to_have_text([eintrag])
            expect(leiste.locator('> a[aria-current]:visible')).to_have_text(eintrag)
    leiste.get_by_role('link',name='Termine und Noten',exact=True).click()  # eine Seite ohne Reiter
    expect(seite.locator('#kalender, #onlinetests, #noten')).to_have_count(3)
    for teil in ('kalender','onlinetests','noten'):
        expect(seite.locator('#'+teil)).to_be_visible()
    expect(seite.locator('#reiter nav')).to_be_hidden()
    expect(seite.locator('main h1:visible')).to_have_text(['Termine und Noten'])
    leiste.get_by_role('link',name='Üben',exact=True).click()  # Karteikarten und Arena sind eine Seite, der alte Link führt hierher
    expect(seite.locator('#reiter nav')).to_be_hidden()
    expect(seite.locator('main h1:visible')).to_have_text(['Üben'])
    seite.goto(url+'/app#/arena')
    expect(seite).to_have_url(url+'/app#/karten')
    for weg in ('forum','nachrichten','bald'):  # ausgeblendet: Alte Links landen auf der Startseite
        seite.goto(url+'/app#/'+weg)
        expect(seite.locator('#tagneu')).to_be_visible()
    # Prüfung: eine Seite, je Fach eine Karte. Der alte Link zum Prüfungsstoff führt zum Fach, das Briefing ohne Fach zu dem, das als Nächstes dran ist
    leiste.get_by_role('link',name='Prüfung',exact=True).click()
    expect(seite.locator('main h1:visible')).to_have_text(['Prüfung'])
    expect(seite.locator('#pruefung .pf-karte').first).to_contain_text('VWL')
    for weg, ziel in (('stoff','pruefung'), ('stoff/Mathematik','pruefung/Mathematik'), ('briefing','briefing/VWL')):
        seite.goto(url+'/app#/'+weg)
        expect(seite).to_have_url(url+'/app#/'+ziel)
    seite.goto(url+'/app#/suche/noten')  # die Suche findet auch, was hinter einem Reiter liegt
    expect(seite.locator('#suche .such-liste').first).to_contain_text('Seite · Termine und Noten')
    seite.goto(url+'/app#/suche/olat')  # auch unter dem Namen, der auf dem Reiter steht
    expect(seite.locator('#suche .such-liste').first).to_contain_text('Seite · Unterlagen')
    # Antworten per Mail: nur mit echter Adresse, und ein Emoji an der Schnittstelle legt die Admin-Ecke nicht lahm
    assert seite.evaluate("nachladen('admin').then(()=>[adminMail({kontakt:'a@b.at',text:'x'.repeat(799)+'😀'.repeat(400)}).startsWith('mailto:a@b.at?'),adminMail({kontakt:'@max auf Insta',text:'x'})])") == [True, False]
    seite.evaluate("ICH.tarif='base';zeichne()")  # gesperrt: Der Eintrag führt zum ersten offenen Teil, sonst trägt er die Marke
    assert leiste.locator('> a[data-gruppe]').evaluate_all("l=>l.map(a=>[a.getAttribute('href'),a.dataset.marke||''])")[:5] == [['#/karten',''],['#/pruefung',''],['#/kalender','Pro'],['#/suche',''],['#/vortrag','Pro']]
    # Onlinetests sind frei: Sobald feststeht, dass es welche gibt, führt der Eintrag dorthin statt zur Sperre
    seite.evaluate("testsHolen=async()=>{merk('tests-da','1');return [{}]};TESTS=null;testsSonst()")
    expect(leiste.locator('> a[data-gruppe=termine]')).to_have_attribute('href','#/onlinetests')
    # Beta-Konto mit wenigen Bereichen: „Termine und Noten“ kommt dazu, sobald die Tests da sind, und das Briefing öffnet sich auch ohne die Prüfungsseite
    seite.evaluate("ICH.beta=['onlinetests'];ICH.ecke=false;merk('tests-da',null);TESTS=null;leisteOrdnen()")
    expect(leiste.locator('> a[data-gruppe=termine]')).to_be_hidden()
    seite.evaluate("testsSonst()")
    expect(leiste.locator('> a[data-gruppe=termine]')).to_be_visible()
    seite.evaluate("location.hash='#/briefing/VWL'")
    expect(seite.locator('#briefing .ausgabe-kopf')).to_be_visible()
    seite.evaluate("ICH.beta=null;merk('tests-da',null);TESTS=STAPEL=null;leisteOrdnen()")
    leiste.get_by_role('link',name='Üben').click()
    expect(seite.locator('main h1:visible')).to_have_text(['Üben'])  # in Base offen: auf Zeit und laut erklären, nur die Karteikarten kosten
    expect(seite.locator('#karten .sperrkarte')).to_contain_text('Pro')
    seite.goto(url+'/app#/vortrag')
    expect(seite.locator('#gesperrt')).to_be_visible()
    expect(seite.locator('main h1:visible')).to_have_text(['Vortrag'])
    seite.goto(url+'/app#/')
    seite.reload()
    expect(seite.locator('#tagneu .vo-gross')).to_be_visible()
    bild('tag')
    weg = zeilen.filter(has_text='VWL').locator('.vo-link').get_attribute('href')
    seite.goto(url+'/app'+weg+'/los/0')
    expect(seite.locator('.artikel .lernteil[open]')).to_contain_text('Preiselastizität')  # „los“ führt gleich in den Teil
    bild('los')
    for ziel in ('Mitschrift','Begriffsnetz'):
        expect(seite.locator('#ausgabe .abschnitte').get_by_role('link',name=ziel)).to_be_visible()
    knopf('Diese Vorlesung üben').click()
    ueben = seite.locator('.bl-training')
    ueben.get_by_text('Ja',exact=True).click()
    expect(ueben).to_contain_text('1.045')
    expect(ueben).to_contain_text('in 3 Tagen')
    knopf('Nächste Frage').click()
    ueben.locator('summary').first.click()
    ueben.locator('textarea').fill('Meine Antwort')
    knopf('Zurück zur Ausgabe').click()
    knopf('Diese Vorlesung üben').click()
    expect(ueben.locator('textarea')).to_have_value('Meine Antwort')
    bild('test')
    knopf('Lösung zeigen').click()
    expect(ueben).to_contain_text('4,5')
    knopf('Konnte ich').click()
    expect(ueben).to_contain_text('in 3 Tagen')
    seite.set_viewport_size({'width':375, 'height':780})
    bild('mobiltest')
    seite.goto(url+'/app#/')
    expect(seite.locator('#tagneu .vo-gross')).to_be_visible()
    assert [t.strip() for t in seite.locator('.tabs > :visible').all_inner_texts()] == ['Vorlesungen','Mitschrift','Netz','Mehr']
    bild('mobiltag')
    seite.emulate_media(reduced_motion="reduce")
    seite.set_viewport_size({'width':1180,'height':845})
    seite.locator('#seitenleiste .thema-schalter').first.click()
    bild('dunkel')
    print('Tagesplan, OLAT, Lernwege ok')
    antwort = {'frage':'Was ist der Umsatz?', 'antwort':'Preis mal Menge', 'erklaerung':'Multipliziere Stückpreis und Anzahl.'}
    seite.route('**/api/ki',lambda route:route.fulfill(json={'choices':[{'message':{'content':json.dumps(antwort)}}]}))
    seite.goto(url+'/app#/notizen/VWL/'+termin)
    seite.locator('#heft .h-tools button[title="Lasso"]').first.click()
    papier = seite.locator('#heft .h-paper').first
    expect(papier).to_be_visible()
    bbox = papier.bounding_box()
    x,y = bbox['x']+85,bbox['y']+95
    seite.mouse.move(x,y)
    seite.mouse.down()
    for dx,dy in [(125,0),(125,90),(0,90),(0,0)]:
        seite.mouse.move(x+dx,y+dy,steps=6)
    seite.mouse.up()
    knopf('Erklär mir das').click()
    expect(seite.locator('#heft .bl-merke')).to_contain_text('Morgen')
    bild('heft')
    # Der Server antwortet gerade nicht: Die Karte ist nicht verloren, und genau das steht da
    seite.evaluate('kartenLaden(false)')
    streikt = lambda route: route.fulfill(status=503, json={'message':'Gleich wieder da.'}) if route.request.method == 'PUT' else route.continue_()
    seite.route('**/contents/karten.json', streikt)
    seite.locator('#heft').get_by_role('button', name='Karteikarte').last.click()
    expect(seite.locator('#heft')).to_contain_text('Die Karte kommt nach, sobald es wieder geht.')
    seite.unroute('**/contents/karten.json', streikt)
    assert seite.evaluate('kartenSichern()') and 'VWL|?was ist der umsatz?' in seite.evaluate("gh('karten.json').then(JSON.parse)")['karten']
    seite.evaluate("() => { delete KARTEN.karten['VWL|?was ist der umsatz?']; kartenBald(); return kartenSichern(); }")
    seite.goto(url+'/app#/karten')
    seite.reload()
    stellen = seite.locator('#karten details').filter(has_text='Deine markierten Stellen')
    expect(stellen.locator('summary')).to_contain_text('1')
    expect(seite.locator('#karten .stapel > .karte')).not_to_contain_text('Was ist der Umsatz?')  # erst morgen dran
    seite.goto(url+'/app#/')
    seite.clock.set_fixed_time(datetime.datetime.combine(heute+datetime.timedelta(days=1), datetime.time(8,0)))
    seite.reload()
    expect(seite.locator('.t-quiz')).to_contain_text('Aus deiner Mitschrift')  # heute dran: steht vor allen anderen Fragen
    seite.goto(url+'/app#/karten')  # im Stapel liegt sie vor allen neuen Karten
    karte = seite.locator('#karten .stapel > .karte:not(.geht)')
    expect(karte).to_contain_text('Was ist der Umsatz?')
    bild('wiederholen')
    bildstelle = karte.locator('img')
    expect(bildstelle).to_be_visible()
    expect(bildstelle).to_have_attribute('src',re.compile('^data:image/jpeg;base64,'))
    assert bildstelle.evaluate('async img=>{await img.decode();return img.naturalWidth>0}')
    seite.wait_for_timeout(320)  # was gerade erst daliegt, nimmt noch keinen Tipp an
    knopf('Umdrehen').click()
    expect(karte.locator('.seite-h')).to_contain_text('Preis mal Menge')
    seite.wait_for_timeout(260)  # ein Doppeltipp ist noch kein Urteil
    with seite.expect_response(lambda r: 'lernstellen.json' in r.url and r.request.method == 'PUT'):
        knopf('Gewusst').click()
    expect(karte).not_to_contain_text('Was ist der Umsatz?')
    assert seite.evaluate("Object.values(BetaLernen.stand.daten).filter(x=>x.art==='heft').map(x=>[x.box,x.faellig===plusTage(3)])") == [[2,True]]
    stellen.locator('summary').click()
    stellen.get_by_role('link',name='Ins Heft').click()
    expect(seite.locator('#heft .h-paper').first).to_be_visible()
    seite.goto(url+'/app#/karten')
    expect(stellen).to_have_attribute('open','')  # zurück aus dem Heft liegt alles noch da
    stellen.get_by_text('Entfernen').click()
    expect(stellen).to_have_count(0)
    seite.goto(url+'/app#/')
    seite.reload()
    expect(seite.locator('#tagneu .t-work')).to_be_visible()
    expect(seite.locator('.t-quiz')).not_to_contain_text('Aus deiner Mitschrift')
    print('Lasso, Sichern und Wiederholen ok')
    # Hochladen von Hand: beta/lesen.js liest PDF und Text auf dem Gerät aus, gespeichert wird in der Fachdatei
    blatt = kontext.new_page()
    blatt.set_content('<p style="break-after:page">Der Gewinn ist Erlös minus Kosten.</p><svg width="300" height="200"><path d="M0 0L300 200" stroke="#000"/></svg>')
    pdf = blatt.pdf()
    blatt.close()
    seite.set_viewport_size({'width':1260, 'height':910})
    seite.goto(url+'/app#/unterlagen')
    seite.locator('#ul-neu > summary').click()
    expect(seite.locator('section.ul-fach').first).to_be_visible()  # die Seite zeichnet das Formular neu, sobald die Fächer da sind
    ki_aus = lambda route: route.fulfill(status=402, json={'error':{'message':'Budget aufgebraucht'}})
    seite.route('**/api/ki', ki_aus)
    seite.locator('#ul-dateien').set_input_files([{'name':'Blatt.pdf','mimeType':'application/pdf','buffer':pdf},
                                                  {'name':'Notiz.txt','mimeType':'text/plain','buffer':'Größe'.encode()},
                                                  {'name':'Seite.html','mimeType':'text/html','buffer':'<h1>Ablauf</h1><ul><li>Eins</li><li>Zwei</li></ul><table><tr><td>Mo</td><td>8 Uhr</td></tr></table>'.encode()}])
    seite.locator('input[name=fach]').fill('Hochladeprobe')
    knopf('Hinzufügen').click()
    expect(seite.locator('.ul-ergebnis li')).to_have_count(3)
    expect(seite.locator('.ul-ergebnis li').first).to_contain_text('Seite 2 unvollständig: Budget aufgebraucht')
    texte = seite.evaluate("""async()=>{const r=await fetch('/api/gh/repos/lernhelfer/konto/contents/faecher/Hochladeprobe.json',{headers:{Accept:'application/vnd.github.raw+json'}});
        return (await r.json()).dateien.map(x=>[x.datei,x.text])}""")
    assert texte == [['Hochgeladen/Blatt.pdf','[Seite 1]\nDer Gewinn ist Erlös minus Kosten.\n\n[Seite 2]'],['Hochgeladen/Notiz.txt','Größe'],['Hochgeladen/Seite.html','Ablauf\n\nEins\nZwei\n\nMo 8 Uhr']], texte
    seite.unroute('**/api/ki', ki_aus)
    bild('hochgeladen')
    print('Hochladen ok')
    if os.getenv('BETA_ARCHIV'):
        # Optional lokale Ausgaben in der Wegwerf-Datenbank prüfen, ohne Upload an externe Dienste.
        seite.route('**/*',lambda route:route.continue_() if route.request.url.startswith(url+'/') else route.abort())
        seite.set_viewport_size({'width':390,'height':815})
        for datei in Path(os.environ['BETA_ARCHIV']).glob('*/*.md'):
            fach = datei.parent.name
            if fach not in ('Mathematik','VWL'):
                continue
            put('lernseiten/'+fach+'/'+datei.name, datei.read_text(encoding='utf8'))
            seite.goto(url+'/app#/'+fach+'/'+datei.stem)
            seite.reload()
            expect(seite.locator('.bl-oben')).to_be_visible()
            assert seite.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
            knopf('Diese Vorlesung üben').click()
            expect(seite.locator('.bl-training')).to_be_visible()
            assert seite.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
            print('Lokaler Archivtest ok',fach)
    assert not fehler, fehler
    kontext.close()


def startseite_pruefen(browser, url):
    """Was zurückholt: eine Frage reicht für den Tag, danach der Zettel und die Frage nach der Erinnerung; alles gelesen, Pause, unbekannte Adresse, „Sag mir Bescheid“."""
    kontext = browser.new_context(viewport={'width':1260,'height':910}, reduced_motion='reduce', permissions=['notifications'], service_workers='block')
    kontext.add_init_script("""Object.defineProperty(navigator,'serviceWorker',{value:{register:async()=>{},addEventListener(){},ready:Promise.resolve({pushManager:{getSubscription:async()=>null,
        subscribe:async o=>(window.schluessel=o.applicationServerKey.length,{endpoint:'https://fcm.googleapis.com/fcm/send/probe'})}})}})""")
    seite = kontext.new_page()
    seite.set_default_timeout(5000)
    fehler = []
    seite.on('pageerror', lambda e: fehler.append(str(e)))
    seite.goto(url+'/app')
    def api(pfad, daten=None, methode='POST'):
        return seite.evaluate("""async([pfad,daten,method])=>{const r=await fetch('/api/'+pfad,{method,headers:{'Content-Type':'application/json'},body:daten&&JSON.stringify(daten)});
            if(!r.ok)throw Error(r.status+' '+await r.text());return r.json()}""", [pfad, daten, methode])
    api('registrieren', {'email':'startseite-probe@student.uibk.ac.at','passwort':'nur-lokales-testkonto','agb':True})
    heute = datetime.date.today()
    faecher = {'VWL':1, 'Mathematik':3}
    heisst = {'Umsatz':'Preis mal verkaufte Menge', 'Gewinn':'Was nach allen Abzügen bleibt', 'Kosten':'Was der Betrieb ausgibt'}
    def ausgabe(fach, alt, titel):
        meta = {'schlagzeile':titel, 'termine':[], 'begriffe':[{'begriff':b,'definition':d} for b, d in heisst.items()]}
        md = '## Zusammenfassung\n**Das Wichtigste**\n- Eins ist so.\n- Zwei ist so.\n- Drei ist so.\n\n### Umsatz\nText.\n\n#### Check: Was ist der Umsatz?\nPreis mal Menge.\n\n```json\n'+json.dumps(meta)+'\n```'
        api(f'gh/repos/lernhelfer/konto/contents/lernseiten/{fach}/{heute-datetime.timedelta(days=alt)}.md', {'content':base64.b64encode(md.encode()).decode()}, 'PUT')
    for fach, alt in faecher.items():
        api(f'gh/repos/lernhelfer/konto/contents/faecher/{fach}.json', {'content':base64.b64encode(json.dumps({'dateien':[{'datei':'Probe.pdf','art':'folien','text':'Text der Vorlesung. '*30,'hochgeladen':str(heute),'lesart':2}]}).encode()).decode()}, 'PUT')
        ausgabe(fach, alt, 'Preise' if fach == 'VWL' else 'Ableitung')
    start = lambda: (seite.goto(url+'/app#/'), seite.reload(), expect(seite.locator('#tagneu .t-quiz')).to_be_visible())
    gross, frage, serie, zettel, erinnern = (seite.locator(x) for x in ('#tagneu .vo-gross', '#tagneu .t-quiz', '#t-serie', '.b-zettel', '.b-erinnern'))
    start()
    expect(gross).to_contain_text('Preise')
    expect(frage).to_contain_text('VWL')
    expect(serie).to_be_empty()
    assert not erinnern.count()  # gefragt wird erst nach dem Lernen
    antwort = next(b for b, d in heisst.items() if d == frage.locator('h2').inner_text())  # die Frage selbst ist die Überschrift
    falsch = next(b for b in ('Umsatz','Gewinn','Kosten') if b != antwort)
    seite.set_viewport_size({'width':390,'height':600})
    folge = []
    seite.on('request', lambda r: r.method == 'POST' and folge.append(r.url.split('/api/')[-1]))
    frage.get_by_role('button', name=falsch, exact=True).click()
    weiter = frage.get_by_role('button', name=re.compile('Nächste Frage|Runde abschließen'))
    expect(weiter).to_be_visible()
    assert weiter.evaluate("k=>k.getBoundingClientRect().bottom<=document.querySelector('.tabs').getBoundingClientRect().top")  # nicht unter der Leiste
    seite.set_viewport_size({'width':1260,'height':910})
    expect(frage).to_contain_text(f'Richtig ist: {antwort}')
    expect(frage).to_contain_text(f'„{falsch}“ heißt: {heisst[falsch]}')
    expect(seite.locator('#tagneu .knopf.voll:visible')).to_have_count(1)  # auch nach der Antwort nur ein Hauptknopf
    expect(zettel).to_contain_text('Tag geschafft')
    assert folge.index('lerntag') < folge.index('uni-antwort'), folge  # der Tag zählt, auch wenn man gleich zumacht
    expect(serie).to_have_text('1 Tag')
    expect(seite.locator('.b-feier')).to_have_count(0)  # kein Fenster über der Erklärung
    zettel.get_by_role('button').click()
    expect(seite.locator('.b-feier')).to_contain_text('Tag 1 geschafft')
    seite.keyboard.press('Escape')
    expect(seite.locator('.b-feier')).to_have_count(0)
    # Am Abend vor einer Prüfung liegt das Briefing oben, und niemand fragt nach morgen
    seite.reload()
    expect(erinnern).to_be_visible()
    seite.evaluate("d => { window.echt = briefAnlaesse; briefAnlaesse = () => [{ fach:'Mathematik', datum:d, zeit:'10:00', was:'Klausur' }]; return betaStand(false) }", str(heute+datetime.timedelta(days=1)))
    expect(gross).to_contain_text('Morgen, 10:00 Uhr: Mathematik')
    expect(erinnern).to_have_count(0)
    seite.evaluate("() => { briefAnlaesse = echt; return betaStand(false) }")
    erinnern.get_by_role('button', name='Erinnern', exact=True).click()
    expect(seite.locator('#status')).to_contain_text('Mach ich. Ab morgen um 19:00')
    seite.evaluate('scrollTo(0, 400)')
    expect(seite.locator('#status')).to_be_in_viewport()  # die Antwort auf einen Tipp steht nicht unsichtbar oben
    expect(erinnern).to_have_count(0)
    assert api('lerntag', None, 'GET')['push'] is True and seite.evaluate('schluessel') == 65
    # Beim nächsten Mal ist das, was die Startseite braucht, schon bestellt, bevor das große Skript läuft, und jede Antwort wird einmal benutzt
    wege, vorrat = [], [z.split(' ')[0].removeprefix('api/') for z in seite.evaluate("localStorage['beta2:vorrat']").split('\n')]
    seite.on('request', lambda r: '/api/' in r.url and wege.append(r.url.split('/api/')[1]))
    seite.reload()
    expect(gross).to_be_visible()
    assert set(wege[:len(vorrat)]) == set(vorrat) and {'ich', 'mein-tag'} < set(vorrat), (vorrat, wege)
    assert wege.count('mein-tag') == 1 and seite.evaluate('VORRAT.size') == 0, wege
    # Nach der Runde geht es in den Stapel, am Handy führt sonst nur „Mehr“ dorthin
    while not frage.get_by_role('link', name='Weiter üben').count():
        if frage.locator('.bl-optionen button').count(): frage.locator('.bl-optionen button').first.click()
        else:
            frage.get_by_role('button', name='Lösung zeigen').click()
            frage.get_by_role('button', name='Konnte ich').click()
        weiter.click()
    expect(frage.get_by_role('link', name='Weiter üben')).to_have_attribute('href', '#/karten')
    expect(seite.locator('#tagneu .knopf.voll:visible')).to_have_count(1)
    for fach, alt in faecher.items():
        api('uni-antwort', {'art':'gelesen','fach':fach,'tag':str(heute-datetime.timedelta(days=alt))})
        start()
        if fach == 'VWL': expect(gross).to_contain_text('Ableitung')
    expect(gross).to_have_count(0)
    expect(seite.locator('.vo-gruss')).to_contain_text('Für heute bist du fertig')
    expect(seite.locator('.vo-gelesen')).to_have_count(2)
    # Eine Ausgabe wird fertig, während die Seite offen liegt: Wer zurückkommt, sieht sie ohne Neuladen
    ausgabe('VWL', 0, 'Elastizität')
    seite.evaluate("dispatchEvent(new Event('visibilitychange'))")
    expect(gross).to_contain_text('Elastizität')
    seite.goto(url+'/app#/einstellungen')  # dasselbe, wenn sie gerade woanders steht und nur die Adresse wechselt
    ausgabe('Mathematik', 0, 'Integral')
    seite.goto(url+'/app#/')
    expect(seite.locator('#tagneu')).to_contain_text('Integral')
    api('uni-antwort', {'art':'gelesen','fach':'Mathematik','tag':str(heute)})
    # Ist auch sie gelesen, kommt die Frage aus der älteren Ausgabe, in der zuletzt etwas falsch war, und kein Beispiel aus einem fremden Fach
    api('uni-antwort', {'art':'gelesen','fach':'VWL','tag':str(heute)})
    start()
    expect(gross).to_have_count(0)
    expect(frage).to_contain_text('VWL')
    expect(frage.get_by_role('button', name='Keine Ahnung')).to_be_visible()
    assert seite.evaluate("t => !!R.VWL.cache[t]", str(heute-datetime.timedelta(days=1)))
    # Eine Absage aus dem Vorrat gilt nicht: War der Server nur kurz weg, fragt die Seite noch einmal
    seite.route('**/contents/faecher', lambda route: route.fulfill(status=502, body=''), times=1)
    seite.reload()
    expect(frage).to_contain_text('VWL')
    expect(seite.locator('#tagneu .fehlertext')).to_have_count(0)
    def anders(pfad, **mehr):
        seite.route('**/api/'+pfad, lambda route: route.fulfill(json={**route.fetch(url=route.request.url.replace('localhost','127.0.0.1'), headers={**route.request.headers,'host':urllib.parse.urlsplit(url).netloc}).json(), **mehr}))
    anders('mein-tag', tage=0, gelesen=['Mathematik/x'])
    seite.reload()
    expect(gross).to_be_visible()
    expect(frage).to_be_visible()
    expect(seite.locator('.vo-gruss')).to_have_count(0)  # hat eine Serie, war also nicht weg
    anders('lerntag', serie=0)
    seite.reload()
    expect(seite.locator('.vo-gruss')).to_contain_text('Schön, dass du wieder da bist')
    expect(gross).to_be_visible()
    expect(frage).to_have_count(0)  # „der Rest kann warten“
    # Gerade läuft ein Fach ohne Ausgabe: Die Frage kommt trotzdem aus den eigenen Vorlesungen
    laeuft = {'tag':str(heute),'zeit':'09:15','lv':'','laufend':True,'folien':[],'titel':'Vorlesung'}
    anders('mein-tag', liste=[{'fach':'Chemie',**laeuft}])
    seite.reload()
    expect(seite.locator('.vo-gruss')).to_contain_text('Chemie läuft gerade')
    expect(frage.get_by_role('button', name='Keine Ahnung')).to_be_visible()
    # Neues Konto ohne jede Ausgabe, und gerade läuft eine Vorlesung: mitschreiben geht trotzdem
    anders('mein-tag', liste=[{'fach':'Mathematik',**laeuft}])
    seite.route('**/contents/lernseiten/**', lambda route: route.fulfill(status=404, json={}))
    seite.reload()
    expect(seite.locator('.vo-gruss')).to_contain_text('Mathematik läuft gerade')
    expect(seite.locator('.vo-gruss').get_by_role('link', name='Mitschreiben')).to_be_visible()
    seite.unroute_all()
    # Titelbild: Solange es gezeichnet wird, ist sein Platz schon da. Kommt es, während man zusieht, springt nichts. Danach steht es auch in der Ausgabe und in der Liste des Fachs
    bilder, gestern = {f'VWL/{heute}':'', f'Mathematik/{heute}':'m1'}, heute-datetime.timedelta(days=1)
    def mit_bildern():
        seite.route('**/api/titelbild?id=*', lambda route: route.fulfill(status=404) if route.request.url.endswith('=weg') else route.fulfill(content_type='image/webp', body=base64.b64decode('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA')))
        anders('mein-tag', gelesen=[f'Mathematik/{heute}'], bilder=bilder)
    def kasten():  # jede Vorlesung der Startseite. Beim Laden zeichnet sie mehrmals neu: Erst zweimal dasselbe gilt
        alt = None
        while (neu := seite.evaluate("JSON.stringify([...document.querySelectorAll('#tagneu :is(.vo-zeile, .vo-zeile h2)')].map(e => e.getBoundingClientRect()))")) != alt or '"width":0' in neu:
            alt = neu
            seite.wait_for_timeout(150)
        return neu
    mit_bildern()
    seite.reload()
    expect(gross.locator('.vo-bild')).to_have_attribute('data-vo', f'VWL/{heute}')
    expect(seite.locator('.vo-gelesen img.titelbild')).to_have_attribute('src', 'api/titelbild?id=m1')
    for breite in (1260, 390):
        seite.set_viewport_size({'width':breite,'height':910})
        bilder.update({f'VWL/{heute}':'', f'Mathematik/{heute}':''})
        seite.reload()
        expect(gross.locator('[data-vo]')).to_be_visible()
        platz = kasten()
        bilder.update({f'VWL/{heute}':'v1', f'Mathematik/{heute}':'m1'})
        seite.evaluate("dispatchEvent(new Event('visibilitychange'))")
        expect(gross.locator('img.titelbild')).to_have_attribute('src', 'api/titelbild?id=v1')
        expect(seite.locator('.vo-gelesen img.titelbild')).to_have_attribute('src', 'api/titelbild?id=m1')
        assert (danach := kasten()) == platz, (breite, platz, danach)
    seite.set_viewport_size({'width':1260,'height':910})
    seite.goto(url+f'/app#/VWL/{heute}')
    expect(seite.locator('#ausgabe .ausgabe-kopf > .titelbild')).to_have_attribute('src', 'api/titelbild?id=v1')
    seite.goto(url+'/app#/VWL')
    expect(seite.locator('.fu-eintrag')).to_have_count(2)
    expect(seite.locator('.fu-eintrag > .titelbild')).to_have_count(1)  # die ältere hat keins, ihr Eintrag bleibt, wie er war
    # Wird irgendwo noch gezeichnet, fragt die Liste nach. Kommt die Antwort erst, wenn man schon wieder in der Ausgabe ist, bleibt die stehen. Übungen fragen genauso
    bilder[f'Mathematik/{heute}'] = ''
    seite.goto(url+f'/app#/VWL/{gestern}')
    seite.reload()
    expect(seite.locator('#ausgabe .ausgabe-kopf')).to_contain_text('Preise')
    haengt = []
    seite.route('**/api/mein-tag', lambda route: haengt.append(route))
    antwort = lambda bilder, liste: {'gelesen':[], 'bilder':bilder, 'liste':liste}
    for art in ('Liste', 'Übung'):
        if art == 'Übung': seite.evaluate("() => { TITELBILD = {}; einheit = () => ({ art: 'UE' }) }")
        seite.evaluate("location.hash = '#/VWL'")
        for _ in range(50):
            if haengt: break
            seite.wait_for_timeout(50)
        assert haengt, art
        seite.evaluate(f"location.hash = '#/VWL/{gestern}'")
        expect(seite.locator('#ausgabe .ausgabe-kopf')).to_contain_text('Preise')
        for route in haengt: route.fulfill(json=antwort(bilder, []) if art == 'Liste' else antwort({}, [{'fach':'VWL','tag':str(heute),'titel':'x','lv':'UE','folien':[]}]))
        haengt.clear()
        seite.wait_for_timeout(300)
        expect(seite.locator('#ausgabe .ausgabe-kopf')).to_contain_text('Preise')
        expect(seite.locator('#ausgabe .fu-liste')).to_have_count(0)
    seite.unroute_all()
    mit_bildern()
    bilder[f'Mathematik/{heute}'] = 'weg'  # lässt sich nicht laden: das Zeichen des Fachs, kein kaputtes Bild
    seite.goto(url+'/app#/')
    seite.reload()
    expect(seite.locator('.vo-gelesen .vo-bild .glyph')).to_be_visible()
    expect(seite.locator('.vo-gelesen .vo-bild img')).to_have_count(0)
    seite.unroute_all()
    for weg, satz in (('gibtesnicht', 'Diese Seite gibt es nicht'), ('forum/3', 'gibt es nur im früheren Design')):
        seite.goto(url+'/app#/kalender')
        expect(seite.locator('#kalender')).to_be_visible()
        seite.goto(url+'/app#/'+weg)
        expect(seite.locator('#tagneu')).to_be_visible()
        expect(seite.locator('#status')).to_contain_text(satz)
    # Während eine Ausgabe geschrieben wird: ein Knopf statt Warten, und die Zusage steht auch nach dem Neuladen da
    auftrag, bescheide = {'fach':'VWL','datum':str(heute),'hinweis':'Schreibt …','start':int(time.time()*1000),'ende':0}, []
    seite.route('**/api/ausgabe', lambda route: route.fulfill(json={'auftraege':[auftrag]}))
    seite.route('**/api/ausgabe/bescheid', lambda route: (bescheide.append(route.request.post_data_json), auftrag.update(bescheid=True), route.fulfill(json={'ok':True})))
    seite.goto(url+f"/app#/VWL/{heute-datetime.timedelta(days=1)}")
    seite.reload()
    seite.locator('#ausgabe').get_by_role('button', name='Sag mir Bescheid, wenn sie fertig ist').click()
    expect(seite.locator('#ausgabe')).to_contain_text('Mach ich. Du kannst die Seite schließen.')
    assert bescheide == [{'fach':'VWL','endpoint':'https://fcm.googleapis.com/fcm/send/probe'}], bescheide
    seite.reload()
    expect(seite.locator('#ausgabe')).to_contain_text('Mach ich. Du kannst die Seite schließen.')
    # Eben erst geschrieben und gleich geöffnet: Das Titelbild kommt nach, ohne Neuladen
    seite.unroute_all()
    mit_bildern()
    bilder[f'VWL/{gestern}'] = ''
    seite.clock.install()
    seite.reload()
    expect(seite.locator('#ausgabe .ausgabe-kopf')).to_contain_text('Preise')
    expect(seite.locator('#ausgabe .ausgabe-kopf > span.titelbild')).to_be_visible()  # ein leeres Blatt hält den Platz frei
    seite.wait_for_function("GELESEN && document.querySelector('#ausgabe .ausgabe-kopf > span.titelbild')")
    kopf = "document.querySelector('#ausgabe .ausgabe-kopf h1').getBoundingClientRect().toJSON()"
    platz = seite.evaluate(kopf)
    bilder[f'VWL/{gestern}'] = 'v2'
    for _ in range(20):
        seite.clock.fast_forward(12000)
        if seite.locator('#ausgabe .ausgabe-kopf > .titelbild').count(): break
        seite.wait_for_timeout(100)
    expect(seite.locator('#ausgabe .ausgabe-kopf > .titelbild')).to_have_attribute('src', 'api/titelbild?id=v2')
    assert seite.evaluate(kopf) == platz, 'der Titel bricht beim Lesen nicht neu um'
    # Wird es doch nichts, geht das leere Blatt, und wieder springt nichts. Ohne Titelseite steht von Anfang an keines da
    bilder[f'VWL/{gestern}'] = ''
    seite.reload()
    expect(seite.locator('#ausgabe .ausgabe-kopf > span.titelbild')).to_be_visible()
    seite.wait_for_function('GELESEN')
    del bilder[f'VWL/{gestern}']
    for _ in range(20):
        seite.clock.fast_forward(12000)
        if not seite.locator('#ausgabe .ausgabe-kopf > span.titelbild').is_visible(): break
        seite.wait_for_timeout(100)
    expect(seite.locator('#ausgabe .ausgabe-kopf > span.titelbild')).to_be_hidden()
    assert seite.evaluate(kopf) == platz
    seite.reload()
    expect(seite.locator('#ausgabe .ausgabe-kopf')).to_contain_text('Preise')
    expect(seite.locator('#ausgabe .ausgabe-kopf > .titelbild')).to_have_count(0)
    # Jedes Fach hat die Farbe, die der Server für seine Titelseiten nennt. Kennt er eines noch nicht, ist es die seltenste
    farbe = lambda farben: seite.evaluate("""farben=>{ICH={...ICH,farben};fachFarben();return ALLE_FAECHER.map(f=>{const e=document.body.appendChild(el('i',{'data-fach':f}));const c=getComputedStyle(e).getPropertyValue('--fach').trim();e.remove();return [f,[0,1,2,3,4,5,6,7].find(i=>getComputedStyle(document.body).getPropertyValue('--f-'+i).trim()===c)]})}""", farben)
    faecher = [f for f, _ in farbe({})]
    seite.evaluate("f => standDa({ gelesen: [], farben: { [f]: 6 } })", faecher[0])  # mit den Bildern kommen die gedruckten Farben, die offene Seite zieht nach
    assert seite.evaluate("f => getComputedStyle(document.querySelector('[data-fach=\"' + f + '\"]') || document.body.appendChild(el('i', { 'data-fach': f }))).getPropertyValue('--fach').trim() === getComputedStyle(document.body).getPropertyValue('--f-6').trim()", faecher[0])
    assert [i for _, i in farbe({})] == list(range(len(faecher))), farbe({})
    assert dict(farbe({faecher[1]: 0})) == {f: {0: 1, 1: 0}.get(i, i) for i, f in enumerate(faecher)}, farbe({faecher[1]: 0})
    assert not fehler, fehler
    print('Startseite ok')
    kontext.close()


def bote_pruefen(browser, url):
    """Unsichtbare Seite der Windows-App (beta/bote.html); chrome.webview und der Dateiordner sind hier nachgestellt."""
    kontext = browser.new_context(service_workers='block')
    bote = kontext.new_page()
    bote.set_default_timeout(5000)
    fehler = []
    bote.on('pageerror', lambda e: fehler.append(str(e)))
    bote.set_content('<p style="break-after:page">Der Gewinn ist Erlös minus Kosten.</p><svg width="300" height="200"><path d="M0 0L300 200" stroke="#000"/></svg>')
    pdf = bote.pdf()
    pdf2 = pdf + b'% neue Fassung'
    bote.set_content('<svg width="300" height="200"><path d="M0 0L300 200" stroke="#000"/></svg>')
    nurbild = bote.pdf()
    bote.goto(url+'/bote')
    expect(bote).to_have_url(url+'/app')  # im gewöhnlichen Browser gibt es nichts zu sehen
    def api(pfad, daten=None, methode='POST'):
        return bote.evaluate("""async([pfad,daten,method])=>{const r=await fetch('/api/'+pfad,{method,headers:{'Content-Type':'application/json',Accept:'application/vnd.github.raw+json'},body:daten&&JSON.stringify(daten)});
            if(!r.ok)throw Error(r.status+' '+await r.text());return r.json()}""", [pfad, daten, methode])
    konto = 'gh/repos/lernhelfer/konto/contents/'
    def fachdatei():
        return api(konto+'faecher/VWL.json', methode='GET')['dateien']
    def schreiben(dateien, sha=None):
        return api(konto+'faecher/VWL.json', {'content':base64.b64encode(json.dumps({'dateien':dateien}).encode()).decode(), 'sha':sha}, 'PUT')['content']['sha']
    api('registrieren', {'email':'bote-probe@student.uibk.ac.at','passwort':'nur-lokales-testkonto','agb':True})
    alt = [{'datei':'Hochgeladen/Notiz.txt','text':'von Hand'}, {'datei':'VO Folien/Einheit 2.pdf','art':'folien','text':'bleibt'}]
    sha = schreiben(alt)

    bote.add_init_script("window.antworten=[];chrome.webview={addEventListener:(_,f)=>window.anBote=data=>f({data}),postMessage:x=>antworten.push(JSON.parse(JSON.stringify(x)))};")
    bote.route('https://datei.lernhelfer.example/**', lambda route: route.fulfill(body=pdf2 if 'neu' in route.request.url else pdf, headers={'Access-Control-Allow-Origin':'*'})
               if route.request.url.endswith('1.tmp') else route.fulfill(status=404, headers={'Access-Control-Allow-Origin':'*'}))
    ki = []
    ki_antwortet = lambda route: (ki.append(route.request.post_data_json),
        route.fulfill(json={'choices':[{'message':{'content':'[Abbildung: Gerade von links oben nach rechts unten]'}}]}))
    bote.route('**/api/ki', ki_antwortet)
    bote.goto(url+'/bote')
    def sende(**nachricht):
        return bote.evaluate("async n=>{const v=antworten.length;anBote(n);while(antworten.length===v)await new Promise(r=>setTimeout(r,20));return antworten.at(-1)}", nachricht)
    stunde = bote.evaluate("Number(new Date().toLocaleString('en-GB',{timeZone:'Europe/Vienna',hour:'2-digit',hourCycle:'h23'}))")
    a = sende(was='beginn', version='1.0.0.0')
    assert a['ok'] and a['darf'] == (7 <= stunde < 23), a
    assert sende(was='beginn', version='1.0.0.0')['darf'] is False

    # Beim ersten Schreiben kommt das iPad dazwischen, beim zweiten startet der Server neu: Beides darf nichts kosten
    puts = []  # 1 der Bote (Konflikt), 2 das iPad, 3 der Bote (502), 4 der Bote
    def dazwischen(route):
        if route.request.method == 'PUT':
            puts.append(1)
            if len(puts) == 1:
                alt.append({'datei':'Hochgeladen/iPad.txt','text':'vom iPad'})
                schreiben(alt, sha)
            if len(puts) == 3:
                return route.fulfill(status=502, body='')
        route.continue_()
    bote.route('**/contents/faecher/**', dazwischen)
    folie = dict(was='datei', nr=1, adresse='https://datei.lernhelfer.example/1.tmp', fach='VWL', ordner='VO Folien', name='Einheit 1.pdf', art='folien', geaendert='2026-10-05T14:30')
    a = sende(**folie)
    bote.unroute('**/contents/faecher/**')
    assert len(puts) == 4, puts
    assert a['ok'] and a['nr'] == 1 and a['original'] == 'gespeichert' and 'luecke' not in a, a
    assert ki and all(x['abruf'] is True and x['feature'] == 'abschrift' for x in ki), ki
    d = fachdatei()
    assert d[:-1] == alt, d
    assert d[-1] == {'datei':'VO Folien/Einheit 1.pdf','art':'folien','geaendert':'2026-10-05T14:30',
                     'text':'[Seite 1]\nDer Gewinn ist Erlös minus Kosten.\n\n[Seite 2]\n[Abbildung: Gerade von links oben nach rechts unten]', 'hash':hashlib.sha256(pdf).hexdigest()}, d[-1]
    hash = next(x['hash'] for x in api('original/liste', methode='GET')['dateien'] if x['datei'] == 'VO Folien/Einheit 1.pdf')
    assert base64.b64decode(bote.evaluate("async h=>new Uint8Array(await (await fetch('/api/original?hash='+h)).arrayBuffer()).toBase64()", hash)) == pdf

    # Dieselbe Datei noch einmal: Die KI liest sie nicht neu. Liegt sie in OLAT auch woanders, bekommt sie dort einen eigenen Eintrag mit demselben Text
    ki.clear()
    hier, dort = {**d[-1], 'geaendert':'2026-10-05T15:00'}, {**d[-1], 'datei':'VO Skript/Einheit 1.pdf', 'geaendert':'2026-10-05T16:00', 'kopie':True}
    for eintrag, soll in ((hier, [hier]), (dort, [hier, dort])):
        a = sende(**{**folie, 'ordner':eintrag['datei'].split('/')[0], 'geaendert':eintrag['geaendert']})
        assert a['ok'] and a['schon'] is True and a['original'] == 'gespeichert' and a['zeichen'] == len(d[-1]['text']), a
        assert fachdatei() == [*alt, *soll], fachdatei()
        assert eintrag['datei'] in [x['datei'] for x in api('original/wo?hash='+hash, methode='GET')['dateien']], eintrag['datei']
    schreiben_ = []
    bote.route('**/contents/faecher/**', lambda route: (schreiben_.append(route.request.method), route.continue_()))
    assert sende(**{**folie, 'ordner':'VO Skript', 'geaendert':'2026-10-05T16:00'})['schon'] and schreiben_ == ['GET'], schreiben_  # nichts Neues: nichts geschrieben
    bote.unroute('**/contents/faecher/**')
    assert not ki, ki
    # Vom bisherigen Programm: Eine eingescannte Seite hat dort nur ihre Marke, die liest die KI nach, die anderen Seiten bleiben, wie sie sind.
    # Unter Hochgeladen gehören Text und PDF nicht sicher zusammen. Ein Syllabus bleibt einer
    def bestand(*dateien):
        schreiben(list(dateien), api(konto+'faecher', methode='GET')[0]['sha'])
    ganz = '[Seite 1]\nDer Gewinn ist Erlös minus Kosten.\n\n[Seite 2]\nEine Gerade von links oben nach rechts unten.\n'
    abb = '[Seite 1]\nDer Gewinn, kurz\n[Abbildung: schon bezahlt]\n[Seite 2]\n'
    neu2 = '[Abbildung: Gerade von links oben nach rechts unten]'
    bestand({'datei':'VO Folien/Einheit 1.pdf', 'art':'folien', 'text':abb, 'geaendert':'2026-10-01T08:00'})
    ki.clear()
    assert sende(**folie)['schon'] and not ki, ki  # leere Seite, von der App schon gelesen: nicht bei jedem Lauf noch einmal
    for datei, text, soll in (('VO Folien/Einheit 1.pdf', ganz, None), ('VO Skript/Einheit 1.pdf', ganz, None), ('VO Folien/Einheit 1.pdf', '[Seite 1]\nFragen?\n[Seite 2]\nEnde\n', None),
                              ('VO Folien/Einheit 1.pdf', '[Seite 1]\n\n[Seite 2]\n', d[-1]['text']), ('VO Folien/Einheit 1.pdf', abb, '[Seite 1]\nDer Gewinn, kurz\n[Abbildung: schon bezahlt]\n\n[Seite 2]\n'+neu2),
                              ('VO Folien/Einheit 1.pdf', '(Text nicht lesbar: kaputt)', d[-1]['text']), ('Hochgeladen/Einheit 1.pdf', 'alte Fassung', d[-1]['text'])):
        ki.clear()
        bestand({'datei':datei, 'art':'syllabus', 'text':text})
        if datei.startswith('Hochgeladen'):
            bote.evaluate("async([h,b])=>{const r=await fetch('/api/original?'+new URLSearchParams({fach:'VWL',datei:'Hochgeladen/Einheit 1.pdf',hash:h,n:0,teile:1}),{method:'PUT',body:Uint8Array.fromBase64(b)});if(!r.ok)throw Error(r.status)}", [hash, base64.b64encode(pdf).decode()])
        a = sende(**folie)
        neu = next(x for x in fachdatei() if x['datei'] == 'VO Folien/Einheit 1.pdf')
        assert a['ok'] and a.get('schon', False) is (soll is None) and len(ki) == (0 if soll is None else 1), (datei, text, a, ki)
        assert neu['text'] == (soll or text) and neu['geaendert'] == folie['geaendert'] and neu['art'] == ('syllabus' if datei == neu['datei'] else 'folien'), neu
    # Fällt die KI dabei aus, geht vom alten Text nichts verloren, und die Lücke steht da
    bote.route('**/api/ki', lambda route: route.fulfill(status=402, json={'error':{'message':'Budget aufgebraucht'}}))
    bestand({'datei':'VO Folien/Einheit 1.pdf', 'art':'folien', 'text':abb})
    a = sende(**folie)
    assert a['luecke'].startswith('Seite 2 unvollständig') and '[Abbildung: schon bezahlt]' in fachdatei()[0]['text'], (a, fachdatei())
    bote.unroute('**/api/ki')
    bote.route('**/api/ki', ki_antwortet)
    # Word und PowerPoint lesen sich neu; ist nur ein Leerzeichen anders, bleibt der alte Text
    bote.route('https://datei.lernhelfer.example/3.tmp', lambda route: route.fulfill(body='Folie 1 zum Markt', headers={'Access-Control-Allow-Origin':'*'}))
    bestand(*alt, {'datei':'VO Folien/t.txt', 'art':'folien', 'text':'Folie 1  zum Markt\n'})
    assert sende(**{**folie, 'name':'t.txt', 'adresse':'https://datei.lernhelfer.example/3.tmp'})['ok'] and fachdatei()[-1] == {'datei':'VO Folien/t.txt', 'art':'folien', 'text':'Folie 1  zum Markt\n', 'geaendert':folie['geaendert'], 'hash':hashlib.sha256(b'Folie 1 zum Markt').hexdigest()}, fachdatei()
    bestand(*alt, hier)

    # Geänderte Fassung ersetzt den Eintrag; was die KI nicht lesen konnte, steht dabei
    bote.route('**/api/ki', lambda route: route.fulfill(status=402, json={'error':{'message':'Budget aufgebraucht'}}))
    folie['adresse'] = 'https://datei.lernhelfer.example/neu1.tmp'
    a = sende(**{**folie, 'geaendert':'2026-10-06T08:00'})
    assert a['ok'] and a['luecke'] == 'Seite 2 unvollständig: Budget aufgebraucht', a
    d = fachdatei()
    assert d[:-1] == alt and d[-1]['geaendert'] == '2026-10-06T08:00' and d[-1]['luecke'] == a['luecke'], d
    # Antwort der KI reißt mitten im JSON ab: eine Lücke, kein leerer Erfolg
    bote.route('**/api/ki', lambda route: route.fulfill(status=200, body='{"choices":[{"mess'))
    a = sende(**folie)
    assert a['ok'] and a['luecke'] == 'Seite 2 unvollständig: Die Antwort ist abgerissen.', a
    # ZIP noch einmal, diesmal ist eine Datei darin nicht lesbar: Ihr alter Text bleibt, die Lücke steht im Konto
    def zipdatei(**inhalt):
        puffer = io.BytesIO()
        with zipfile.ZipFile(puffer, 'w') as z:
            for name, daten in inhalt.items():
                z.writestr(name.replace('_', '.'), daten)
        return puffer.getvalue()
    lieferung = [zipdatei(a_txt='eins', b_txt='zwei', c_txt='drei')]
    bote.route('https://datei.lernhelfer.example/2.tmp', lambda route: route.fulfill(body=lieferung[-1], headers={'Access-Control-Allow-Origin':'*'}))
    zipnachricht = {**folie, 'adresse':'https://datei.lernhelfer.example/2.tmp', 'name':'Einheit 1.pdf.zip'}
    a = sende(**zipnachricht)
    assert a['ok'] and 'luecke' not in a and a['original'] == 'nur bei PDF', a
    lieferung.append(zipdatei(a_txt='eins neu', b_txt=''))
    a = sende(**{**zipnachricht, 'geaendert':'2026-10-07T08:00'})
    assert a['ok'] and a['luecke'] == 'Einheit 1.pdf/b.txt: kein Text gefunden', a
    inzip = {x['datei'][-5:]:(x['text'], x['geaendert'], x.get('luecke')) for x in fachdatei() if '/Einheit 1.pdf/' in x['datei']}
    assert inzip == {'b.txt':(('zwei'), folie['geaendert'], None), 'a.txt':('eins neu', '2026-10-07T08:00', a['luecke'])}, inzip
    # Derselbe Name zweimal, einmal lesbar: ein Eintrag, nicht jedes Mal einer mehr. Und eine kaputte ZIP in der ZIP lässt den alten Text ihrer Dateien stehen
    def roh(*paare):
        puffer = io.BytesIO()
        with warnings.catch_warnings(), zipfile.ZipFile(puffer, 'w') as z:
            warnings.simplefilter('ignore')
            for name, daten in paare:
                z.writestr(name, daten)
        return puffer.getvalue()
    namen = lambda: sorted(x['datei'].split('/Einheit 1.pdf/')[1] for x in fachdatei() if '/Einheit 1.pdf/' in x['datei'])
    for innen in (roh(('x.txt', 'innen')), b'kaputt', b'kaputt'):
        lieferung.append(roh(('a.txt', 'eins'), ('a.txt', ''), ('b.txt', 'zwei'), ('in.zip', innen)))
        a = sende(**zipnachricht)
        assert a['ok'] and namen() == ['a.txt', 'b.txt', 'in/x.txt'], (a, namen())
    lieferung.append(roh(('a.txt', 'eins'), ('b.txt', 'zwei')))
    a = sende(**zipnachricht)
    assert a['ok'] and 'luecke' not in a and namen() == ['a.txt', 'b.txt'], (a, namen())
    sende(**folie)  # die gleichnamige PDF daneben lässt die ZIP in Ruhe
    d = fachdatei()
    assert len(d) == len(alt) + 3 and len([x for x in d if '/Einheit 1.pdf/' in x['datei']]) == 2, d
    assert bote.evaluate("async()=>{const v=antworten.length;anBote(null);while(antworten.length===v)await new Promise(r=>setTimeout(r,20));return antworten.at(-1).ok}") is False
    for falsch in ({'ordner':'Hochgeladen'}, {'name':'../x.pdf'}, {'fach':''}, {'art':'test'}, {'adresse':'https://datei.lernhelfer.example/fehlt'}, {'name':'Film.mp4'}, {'was':'loeschen'}):
        a = sende(**{**folie, **falsch})
        assert a['ok'] is False and a['fehler'], (falsch, a)
    assert fachdatei() == d
    gibt_es = lambda pfad: bote.evaluate("p=>fetch('/api/'+p).then(r=>r.ok)", konto+pfad)
    assert not gibt_es('abruf.json')  # ohne Kursliste kein Stand
    # Kurse: Der Bote sucht das Fach, die Datei nennt danach nur noch den Kurs (Regeln: semester.test.mjs)
    bote.route('**/api/ki', lambda route: route.fulfill(json={'choices':[{'message':{'content':'[Abbildung: Gerade]'}}]}))
    a = sende(**folie)
    assert a['ok'] and 'luecke' not in a, a
    probe = hashlib.sha256(pdf2).hexdigest()
    olat = lambda name, ordner='Folien', stelle='7', **mehr: {'stelle':stelle, 'ordner':ordner, 'name':name, **mehr}
    kurs = dict(was='kurs', kurs='101', titel='2098W432001 VO Grundlagen der Volkswirtschaft', dateien=[olat('Einheit 1.pdf')], luecken=[])
    kurs2, kurs3 = {**kurs, 'kurs':'102', 'titel':'2098W432002 PS Grundlagen der Volkswirtschaft'}, {**kurs, 'kurs':'103', 'titel':'2099S432001 VO VWL'}
    assert sende(**kurs)['ok'] is False and sende(**{**folie, 'kurs':'101'})['ok'] is False  # Kursliste und Kurs fehlen noch
    assert sende(was='stand', kurse=[{'kurs':k['kurs'], 'titel':k['titel'], 'lernpfad':False} for k in (kurs, kurs2, kurs3)])['holen'] == ['101','102','103']
    assert sende(**{**folie, 'kurs':'101'})['ok'] is False
    # Das Fach gibt es schon: Erst die PDF beweist, dass es dazugehört, bis dahin ist nichts eingetragen
    a = sende(**kurs)
    assert a == {'was':'kurs', 'ok':True, 'proben':[0], 'holen':['101','102','103']} and not gibt_es('kurse.json'), a
    a = sende(**kurs, proben=[{'nr':0, 'hash':probe}])
    assert (a['fach'], a['ordner'], a['fehlen'], a['holen']) == ('VWL', ['Folien'], [0], ['101','102','103']), a
    assert sende(**kurs2, proben=[])['fach'] == 'VWL'
    assert sende(**kurs3)['fach'] == 'VWL Sommer 2099'  # ein Fach mit Kursen eines anderen Semesters: Eine Probe änderte nichts
    kurse = api(konto+'kurse.json', methode='GET')
    assert kurse == {'kurse':[{'kurs':'101','fach':'VWL','titel':kurs['titel'],'art':'VO','lv':'2098W432001','ordner':{'7':'Folien'}}, {'kurs':'102','fach':'VWL','titel':kurs2['titel'],'art':'PS','lv':'2098W432002','ordner':{'7':'Folien'}},
                              {'kurs':'103','fach':'VWL Sommer 2099','titel':'2099S432001 VO VWL','art':'VO','lv':'2099S432001','ordner':{'7':'Folien'}}]}, kurse
    puts.clear()
    bote.route('**/contents/kurse.json', lambda route: (puts.append(route.request.method), route.continue_()))
    assert sende(**kurs)['fach'] == 'VWL' and set(puts) == {'GET'}, puts  # schon bekannt: keine Probe, nichts geschrieben
    d = fachdatei()
    ohne = {k:v for k, v in folie.items() if k not in ('fach','art')}
    a = sende(**{**ohne, 'kurs':'101', 'ordner':'Folien'})
    assert a['ok'] and a['schon'] and [x['datei'] for x in fachdatei()] == [x['datei'] for x in d], a
    # Zwei Bausteine mit gleichem Namen: Die zweite Datei ersetzt die erste nicht still. Im nächsten Lauf darf sie sich geändert haben
    a = sende(**{**ohne, 'kurs':'101', 'ordner':'Folien', 'adresse':'https://datei.lernhelfer.example/1.tmp'})
    assert a['ok'] is False and 'schon eine andere Datei' in a['fehler'] and [x['datei'] for x in fachdatei()] == [x['datei'] for x in d], a
    # Dieselbe PDF auch in der Übung: eigener Eintrag, sonst fehlte sie beim Prüfungsstoff oder nach dem Aufteilen
    a = sende(**{**ohne, 'kurs':'102', 'ordner':'Folien'})
    assert a['ok'] and a['schon'] and fachdatei()[-1] == {**next(x for x in d if x['datei'] == 'VO Folien/Einheit 1.pdf'), 'datei':'PS Folien/Einheit 1.pdf', 'art':'ps', 'kopie':True}, fachdatei()[-2:]
    d = fachdatei()
    a = sende(**{**ohne, 'kurs':'102', 'ordner':'Folien', 'name':'Blatt.pdf', 'adresse':'https://datei.lernhelfer.example/2.tmp'})
    assert a['ok'] and a['luecke'] == 'die PDF ist beschädigt' and a['original'] == 'keine gültige PDF' and fachdatei()[-1]['text'] == '(Text nicht lesbar: die PDF ist beschädigt)', a  # eine ZIP, die sich PDF nennt
    d = fachdatei()
    a = sende(**{**ohne, 'kurs':'102', 'ordner':'Folien', 'name':'Blatt.zip', 'adresse':'https://datei.lernhelfer.example/2.tmp'})
    assert a['ok'] and [(x['datei'], x['art']) for x in fachdatei()[len(d):]] == [('PS Folien/Blatt/a.txt','ps'), ('PS Folien/Blatt/b.txt','ps')], fachdatei()[len(d):]
    a = sende(**{**ohne, 'kurs':'103', 'ordner':'Folien'})
    neu = api(konto+'faecher/VWL%20Sommer%202099.json', methode='GET')['dateien']
    assert a['ok'] and a['schon'] and neu == [next({**x, 'art':'folien'} for x in fachdatei() if x['datei'] == 'VO Folien/Einheit 1.pdf')], (a, neu)  # anderes Semester: eigenes Fach, eigene Datei, aber keine zweite KI-Rechnung
    eine = kurs['dateien'][0]
    for falsch in ({'kurs':101}, {'kurs':'../x'}, {'titel':' '}, {'proben':['x']}, {'proben':[{'nr':1,'hash':probe}]}, {'proben':[{'nr':0,'hash':'x'}]}, {'proben':None}, {'dateien':None}, {'dateien':[None]}, {'dateien':[{**eine,'stelle':'x'}]}, {'dateien':[{**eine,'stelle':'7/Folien'}]},
                   {'dateien':[{**eine,'ordner':'Tests'}]}, {'dateien':[{**eine,'name':'a/b.pdf'}]}, {'dateien':[{**eine,'name':None}]}, {'dateien':[{**eine,'geaendert':'2026-10-05'}]}, {'dateien':[eine]*5001}, {'luecken':None}, {'luecken':[{'was':'a b','zahl':1}]}, {'luecken':[{'was':'forum'}]}):
        a = sende(**{**kurs, **falsch})
        assert a['ok'] is False and 'server' not in a, falsch
    for falsch in ({'ordner':None}, {'ordner':'Tests'}, {'ordner':' '}, {'kurs':'999'}):
        assert sende(**{**ohne, 'kurs':'101', 'ordner':'Folien', **falsch})['ok'] is False, falsch
    assert sende(was='ende', ok=False, text='1 von 2 Dateien geholt')['ok']
    a = api(konto+'abgleich.json', methode='GET')
    assert a['ok'] is False and a['text'] == '1 von 2 Dateien geholt' and a['zeit'].endswith('Z'), a

    # Ergebnisse und Kalender: Die App meldet, wo Punkte stehen können, und liest, was hier noch fehlt. Rückgaben gehen nie an die KI, Namen bleiben draußen
    sende(was='beginn', version='1.0.0.0')
    pruefung = {'was':'kurs', 'kurs':'109', 'titel':'GP VO Grundlagen der Volkswirtschaft 15.12.2098', 'dateien':[], 'luecken':[]}
    assert sende(was='stand', kurse=[{'kurs':k['kurs'], 'titel':k['titel'], 'lernpfad':False} for k in (kurs, kurs2, pruefung)])['ok']
    kal = 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTAMP:{}\r\nSUMMARY:PS Übung\r\nDTSTART:20981201T090000\r\nEND:VEVENT\r\nEND:VCALENDAR'
    kalp = []
    bote.route('**/contents/kalender/**', lambda route: (kalp.append(route.request.method), route.continue_()))
    for stempel in ('20981201T000000Z', '20981202T000000Z'):  # beim zweiten Mal ist nur die Uhrzeit des Abrufs anders
        assert sende(was='kalender', ics=kal.format(stempel))['holen'] == ['101','102','109']
    assert kalp == ['GET','PUT','GET'], kalp
    assert bote.evaluate("async p=>(await (await fetch('/api/'+p,{headers:{Accept:'application/vnd.github.raw+json'}})).text())", konto+'kalender/OLAT.ics') == kal.format('20981201T000000Z')
    assert 'fehler' not in api(konto+'abruf.json', methode='GET')['kalender']
    # Ohne Pro nimmt der Server den Kalender nicht. Die Kurse kommen trotzdem
    bote.route('**/contents/kalender/**', lambda route: route.fulfill(status=402, json={'error':{'message':'Der Kalender gehört zu Pro.'}}) if route.request.method == 'PUT' else route.continue_())
    a = sende(was='kalender', ics=kal.format('20981201T000000Z').replace('20981201T09', '20981203T09'))
    assert a['ok'] and a['holen'] == ['101','102','109'], a
    bote.unroute('**/contents/kalender/**')
    assert sende(was='kalender', fehler='kein Kalender-Link')['ok'] and api(konto+'abruf.json', methode='GET')['kalender']['fehler'] == 'kein Kalender-Link'
    for falsch in ({'ics':'<html>'}, {}, {'fehler':' '}):
        assert sende(was='kalender', **falsch)['ok'] is False, falsch
    test, rueck = {'baustein':'11', 'titel':'Onlinetest 1', 'eltern':'Tests', 'art':'test'}, {'baustein':'12', 'titel':'PS-Ergebnisse', 'art':'rueckgabe'}
    for falsch in ('x', [{**test, 'baustein':'x'}], [{**test, 'art':'toString'}], [{**test, 'titel':''}], [{**test, 'eltern':5}], [None]):
        assert sende(**kurs, ergebnisse=falsch)['ok'] is False, falsch
    assert sende(was='ergebnis', kurs='101', baustein='11', text='x', dateien=[])['ok'] is False  # noch nicht gemeldet
    a = sende(**kurs, ergebnisse=[test, rueck])
    assert a['ergebnisse'] == [0,1] and a['fach'] == 'VWL', a
    assert 'ergebnisse' not in sende(**kurs2)  # eine App ohne Ergebnisse bekommt keine
    fertig = 'Verfügbarkeit: 08.10.2020, 16:30 bis 12.10.2020, 18:00\nMax. Punktzahl: 3\nDies sind Ihre Testresultate\nErreichte Punktzahl\n2 von 3 Punkten'
    a = sende(was='ergebnis', kurs='101', baustein='11', text=fertig, dateien=[])
    assert (a['ok'], a['neu'], a['fehlen'], a['holen']) == (True, True, [], ['101','102','109']), a
    assert 'neu' not in sende(was='ergebnis', kurs='101', baustein='11', text=fertig, dateien=[])
    blaetter = [{'name':'PS-1.html','datum':'2098-10-20T14:05'}, {'name':'Scan.pdf'}]
    a = sende(was='ergebnis', kurs='101', baustein='12', text='Rückgaben', dateien=blaetter)
    assert a['fehlen'] == [0,1] and 'neu' not in a, a
    bote.route('https://datei.lernhelfer.example/ps1.tmp', lambda route: route.fulfill(body='<p>Name: Muster Maxi</p><p>Punkte: 7</p>', headers={'Access-Control-Allow-Origin':'*'}))
    bote.route('https://datei.lernhelfer.example/scan.tmp', lambda route: route.fulfill(body=nurbild, headers={'Access-Control-Allow-Origin':'*'}))
    ki.clear()
    bote.route('**/api/ki', ki_antwortet)
    assert sende(was='rueckgabe', adresse='https://datei.lernhelfer.example/ps1.tmp', kurs='101', baustein='12', liste='PS-1.html', **{**blaetter[0], 'name':'PS 1.html'})['neu'] is True  # beim Laden heißt sie anders als auf der Seite
    assert 'neu' not in sende(was='rueckgabe', adresse='https://datei.lernhelfer.example/scan.tmp', kurs='101', baustein='12', liste='Scan.pdf', **blaetter[1])
    assert not ki, ki
    tests = api(konto+'onlinetests.json', methode='GET')
    assert [(t['fach'], t['titel'], t['art'], t['lv']) for t in tests] == [('VWL','Onlinetest 1','test','PS'), ('VWL','PS-1','bewertung','PS'), ('VWL','Scan','bewertung','PS')], tests
    assert 'Punkte: 7' in tests[1]['startseite'] and 'Muster' not in json.dumps(tests), tests
    assert api(konto+'abruf.json', methode='GET')['kurse'][0]['fehlt'] == [{'name':'Scan.pdf','ordner':'PS-Ergebnisse','grund':'Eingescannt: Trag die Punkte unter „Noten“ selbst ein.','dauerhaft':True}]
    assert sende(was='ergebnis', kurs='101', baustein='12', text='Rückgaben', dateien=[blaetter[0], {'name':'PS-1.html','datum':'2098-10-20T16:00'}, blaetter[1]])['fehlen'] == [1]  # neue Fassung
    assert sende(**kurs, ergebnisse=[test, rueck])['ergebnisse'] == [1]  # der Test ist lange vorbei und sein Ergebnis da
    # Ein Kurs nur für die Prüfung: Er hat keine Dateien, seine Ergebnisse gehören zum Fach der Vorlesung. Ohne ein solches Fach bleiben sie in OLAT, und das steht da
    a = sende(**pruefung, ergebnisse=[{'baustein':'21','titel':'Ergebnis','art':'bewertung'}])
    assert a['ergebnisse'] == [0] and 'fach' not in a, a
    assert sende(was='ergebnis', kurs='109', baustein='21', text='Note: 2\nPunkte: 80 von 100', dateien=[])['neu'] and api(konto+'onlinetests.json', methode='GET')[-1]['lv'] == 'VO'
    assert sende(**{**pruefung, 'titel':'Infotag'}, ergebnisse=[test])['ergebnisse'] == [] and api(konto+'abruf.json', methode='GET')['kurse'][2]['luecken'] == [{'was':'o_iqtest_icon','zahl':1}]
    assert len(api(konto+'kurse.json', methode='GET')['kurse']) == 3
    sende(was='ende', ok=True, text='x')

    # Stand des Abrufs und Kurswahl. Eigenes Konto, und die Uhr dieses PCs steht: Es zählt die des Servers
    def legen(pfad, text):
        api(konto+pfad, {'content':base64.b64encode(text.encode()).decode(), 'sha':bote.evaluate("p=>fetch('/api/'+p).then(r=>r.json()).then(x=>x.sha)", konto+pfad)}, 'PUT')
    abruf = lambda: api(konto+'abruf.json', methode='GET')
    eintrag = lambda nr='202': next(x for x in abruf()['kurse'] if x['kurs'] == nr)
    uhrzeit = lambda s: datetime.datetime.fromisoformat(s.replace('Z', '+00:00'))
    api('registrieren', {'email':'bote-stand@student.uibk.ac.at','passwort':'nur-lokales-testkonto','agb':True})
    bote.clock.set_fixed_time('2031-07-01T12:00:00')
    bote.goto(url+'/bote')
    liste = [{'kurs':'201','titel':'2099W432002 PS Statistik','lernpfad':False}, {'kurs':'202','titel':'2099W432001 VO Statistik','lernpfad':False}, {'kurs':'203','titel':'2099W700001 VO Chemie','lernpfad':True},
             {'kurs':'204','titel':'2020W400001 VO Alt','lernpfad':False}, {'kurs':'205','titel':'Lernwerkstatt','lernpfad':None}, {'kurs':'206','titel':'2099W500001 VO Recht','lernpfad':False}]
    sende(was='beginn', version='1.0.0.0')
    assert sende(was='stand', kurs='202')['ok'] is False  # die Kursliste fehlt noch
    eins = liste[0]
    for falsch in ([], None, 'x', [None], [eins, eins], [{**eins, 'kurs':201}], [{**eins, 'kurs':'2x'}], [{**eins, 'titel':' '}], [{**eins, 'titel':'x'*501}], [{**eins, 'lernpfad':'ja'}],
                   [{'kurs':'201','titel':'x'}], [{**eins, 'kurs':str(i)} for i in range(501)]):
        assert sende(was='stand', kurse=falsch)['ok'] is False, falsch
    assert not gibt_es('abruf.json')
    a = sende(was='stand', kurse=[{**x, 'titel':f" {x['titel']} "} for x in liste])
    s = abruf()
    assert a['ok'] and a['holen'] == ['202','201','206'], a  # Lernpfad, unbekannte Art und altes Semester sind aus, die Vorlesung kommt vor ihrer Übung
    assert s == {'lauf':'laeuft', 'zeit':s['seit'], 'seit':s['seit'], 'kurse':liste}, s
    assert abs((datetime.datetime.now(datetime.timezone.utc) - uhrzeit(s['zeit'])).total_seconds()) < 30, s['zeit']
    # Der Student wählt mitten im Lauf: Die nächste Antwort richtet sich danach. Kaputt heißt keine Wahl, nicht lesbar heißt nicht weiter
    legen('kurswahl.json', json.dumps({'zuerst':'206', 'kurse':{'201':{'an':False}, '202':{'fach':'Stochastik'}, '203':{'an':True,'lernpfad':True}}}))
    a = sende(was='stand', kurs='202')  # sieht den Kurs gerade durch
    s = abruf()
    assert a['ok'] and a['holen'] == ['206','202','203'], a
    assert s['jetzt'] == '202' and eintrag() == {**liste[1], 'begonnen':s['zeit'], 'da':0, 'neu':0}, s
    for falsch in ({'fehlt':{'name':'x'}}, {'fehlt':{'name':' ','grund':'y'}}, {'fertig':False}, {'kurs':'999'}, {'kurs':202}):
        assert sende(**{'was':'stand', 'kurs':'202', **falsch})['ok'] is False, falsch
    assert abruf() == s
    bote.route('**/contents/kurswahl.json', lambda route: route.fulfill(status=403, json={}))
    a = sende(was='stand', kurs='202')
    assert a['ok'] is False and a['status'] == 403 and 'holen' not in a, a
    bote.unroute('**/contents/kurswahl.json')
    wahl = json.dumps(api(konto+'kurswahl.json', methode='GET'))
    for kaputt in ('{', 'null', '{"kurse":{"201":null}}'):
        legen('kurswahl.json', kaputt)
        assert sende(was='stand', kurs='202')['holen'] == ['202','201','206'], kaputt
    legen('kurswahl.json', wahl)
    assert not gibt_es('kurse.json')  # erst „kurs“ sperrt das alte Programm
    vl = {'was':'kurs', 'kurs':'202', 'titel':liste[1]['titel'], 'luecken':[{'was':'forum','zahl':1,'mehr':'x'}, {'was':'forum','zahl':1}],
          'dateien':[olat(n, geaendert=f'2026-10-0{z}T14:30') for z, n in enumerate(('Netz.pdf','Voll.pdf','Halb.pdf','Zweimal.pdf','Einheit 1.pdf'), 1)]+[olat('Skript.pdf','Skript','8'), olat('Zweimal.pdf','Skript','8')]}
    assert sende(**{**vl, 'kurs':'999'})['ok'] is False and not gibt_es('kurse.json')
    s = abruf()
    # inzwischen ausgeschaltet, oder nichts darin, was sich lesen lässt: kein Eintrag, sonst wäre das alte Programm für nichts gesperrt
    a = sende(**{**vl, 'kurs':'201', 'titel':liste[0]['titel']})
    assert a == {'was':'kurs', 'ok':True, 'warten':True, 'holen':['206','202','203']} and abruf() == s, a
    for dateien, luecken in ([], []), ([olat('Film.mp4'), olat('Tabelle.xlsx'), olat('Mehr.MP4'), olat('README'), olat('Blatt 3.Loesung_Mueller')], [{'was':'datei_mp4','zahl':2}, {'was':'datei_xlsx','zahl':1}, {'was':'datei_','zahl':2}]):
        a = sende(was='kurs', kurs='206', titel=liste[5]['titel'], dateien=dateien, luecken=[{'was':'o_fo_icon','zahl':2}])
        k = eintrag('206')
        assert a == {'was':'kurs', 'ok':True, 'ordner':['Folien']*len(dateien), 'fehlen':[], 'holen':['206','202','203']}, a
        assert (k['gesamt'], k['da'], k['luecken'], 'fach' in k) == (0, 0, [{'was':'o_fo_icon','zahl':2}, *luecken], False) and not gibt_es('kurse.json'), k
    a = sende(**vl)
    s, k = abruf(), eintrag()
    assert (a['fach'], a['ordner'], a['fehlen']) == ('Stochastik', ['Folien']*5+['Skript']*2, [4,3,2,1,0,5,6]), a  # der Name aus der Kurswahl, das Neueste zuerst
    assert k == {**liste[1], 'begonnen':k['begonnen'], 'fach':'Stochastik', 'da':0, 'neu':0, 'gesamt':7, 'neueste':'2026-10-05T14:30', 'luecken':[{'was':'forum','zahl':2}]} and s['jetzt'] == '202', s
    # Dateien: Während eine gelesen wird, steht sie da, danach zählt sie. Ein Konflikt beim Speichern zählt sie nicht doppelt
    dabei, konflikt = [], []
    def lesen(route):
        dabei.append(abruf())
        route.fulfill(body=pdf, headers={'Access-Control-Allow-Origin':'*'})
    def einmal_409(route):  # beim zweiten Schreiben, da zählt sie
        if route.request.method == 'PUT':
            konflikt.append(1)
            if len(konflikt) == 2:
                return route.fulfill(status=409, json={})
        route.continue_()
    bote.route('https://datei.lernhelfer.example/4.tmp', lesen)
    bote.route('**/contents/abruf.json', einmal_409)
    blatt = dict(was='datei', adresse='https://datei.lernhelfer.example/4.tmp', kurs='202', ordner='Folien', name='Einheit 1.pdf', geaendert='2026-10-05T14:30')
    a = sende(**blatt)
    bote.unroute('**/contents/abruf.json')
    k = eintrag()
    assert a['ok'] and a['holen'] == ['206','202','203'] and a['original'] == 'gespeichert', a
    assert len(konflikt) == 3 and dabei[0]['jetzt'] == '202' and dabei[0]['datei'] == 'Einheit 1.pdf', dabei
    assert 'datei' not in abruf() and (k['da'], k['neu'], k['letzte'], 'fehlt' in k) == (1, 1, ['Einheit 1.pdf'], False), k
    a = sende(**{**blatt, 'ordner':'Skript', 'name':'Skript.pdf'})
    k = eintrag()
    assert a['schon'] and (k['da'], k['neu'], k['letzte']) == (2, 1, ['Skript.pdf','Einheit 1.pdf']), k
    # Fehlt etwas, steht es mit Grund da: gar nicht lesbar, nur zum Teil, Original zu viel, in OLAT nicht zu bekommen
    a = sende(**{**blatt, 'name':'Film.mp4', 'adresse':'https://datei.lernhelfer.example/fehlt'})
    k = eintrag()
    assert a['ok'] is False and 'server' not in a and (k['da'], k['fehlt']) == (2, [{'name':'Film.mp4','ordner':'Folien','grund':'Die Datei ließ sich nicht öffnen.'}]) and 'datei' not in abruf(), k
    bote.route('**/api/ki', lambda route: route.fulfill(status=402, json={'error':{'message':'Budget aufgebraucht'}}))
    assert sende(**{**blatt, 'name':'Halb.pdf', 'adresse':'https://datei.lernhelfer.example/neu1.tmp'})['luecke']
    bote.route('**/api/original?*', lambda route: route.fulfill(status=413, json={}) if route.request.method == 'PUT' else route.continue_())
    assert sende(**{**blatt, 'name':'Voll.pdf'})['original'] == 'Speicher voll'
    bote.unroute('**/api/original?*')
    assert sende(was='stand', kurs='202', fehlt={'name':'n'*200, 'grund':'g'*300})['ok']
    assert sende(was='stand', kurs='202', fehlt={'name':'Film.mp4', 'grund':'OLAT gab sie nicht her'})['ok']
    k = eintrag()
    assert (k['da'], k['neu'], k['letzte']) == (4, 2, ['Voll.pdf','Halb.pdf','Skript.pdf']), k
    assert k['fehlt'] == [{'name':'Halb.pdf','ordner':'Folien','grund':'Seite 2 unvollständig: Budget aufgebraucht','teil':True}, {'name':'Voll.pdf','ordner':'Folien','grund':'PDF nicht gespeichert: Speicher voll','teil':True,'dauerhaft':True},
                          {'name':'n'*150,'grund':'g'*100+' … '+'g'*97}, {'name':'Film.mp4','grund':'OLAT gab sie nicht her'}], k['fehlt']
    # Netz oder Server weg: Das liegt nicht an der Datei. Kommt sie noch einmal, zählt sie einmal. Ungültige Angaben ändern nichts
    bote.evaluate("()=>{const echt=setTimeout;window.setTimeout=(f,ms)=>echt(f,Math.min(ms,20))}")
    for kaputt in (lambda route: route.abort(), lambda route: route.fulfill(status=403, json={})):
        bote.route('**/contents/faecher/**', kaputt)
        a = sende(**{**blatt, 'name':'Netz.pdf'})
        assert a['ok'] is False and a['server'] is True, a
        bote.unroute('**/contents/faecher/**')
    meldungen = []  # 1 „wird gelesen“, 2 „ist da“
    bote.route('**/contents/abruf.json', lambda route: route.fulfill(status=403, json={}) if route.request.method == 'PUT' and (meldungen.append(1) or len(meldungen) == 2) else route.continue_())
    assert sende(**{**blatt, 'name':'Netz.pdf'})['ok'] is False and eintrag() == k, eintrag()
    bote.unroute('**/contents/abruf.json')
    assert sende(**{**blatt, 'name':'Netz.pdf'})['ok'] and eintrag()['da'] == 5 and eintrag()['fehlt'] == k['fehlt'], eintrag()
    s = abruf()
    for falsch in ({'ordner':'Tests'}, {'name':'../x.pdf'}, {'name':None}, {'kurs':'206'}):
        assert sende(**{**blatt, **falsch})['ok'] is False, falsch
    assert abruf() == s
    # Im zweiten Anlauf doch da: Sie fehlt nicht mehr und zählt einmal, auch wenn erst nach dem Speichern etwas schiefging. Die gleichnamige im anderen Ordner fehlt weiter
    doppelt = {**blatt, 'name':'Zweimal.pdf', 'adresse':'https://datei.lernhelfer.example/5.tmp'}
    bote.route('**/api/ki', ki_antwortet)
    bote.route(doppelt['adresse'], lambda route: route.fulfill(body=pdf+b'\n% noch eine\n', headers={'Access-Control-Allow-Origin':'*'}))
    for ordner in ('Folien', 'Skript'):
        assert sende(**{**doppelt, 'ordner':ordner, 'adresse':'https://datei.lernhelfer.example/fehlt'})['ok'] is False
    meldungen.clear()
    bote.route('**/contents/abruf.json', lambda route: route.fulfill(status=403, json={}) if route.request.method == 'PUT' and (meldungen.append(1) or len(meldungen) == 2) else route.continue_())
    assert sende(**doppelt)['ok'] is False  # gespeichert, aber nicht gezählt
    bote.unroute('**/contents/abruf.json')
    bote.route('**/contents/kurswahl.json', lambda route: route.fulfill(status=403, json={}))
    assert sende(**doppelt)['ok'] is False
    bote.unroute('**/contents/kurswahl.json')
    vorher = k
    assert sende(**doppelt)['ok']
    k = eintrag()
    assert (k['da'], k['neu']) == (6, vorher['neu']+1) and k['fehlt'] == [*vorher['fehlt'], {'name':'Zweimal.pdf','ordner':'Skript','grund':'Die Datei ließ sich nicht öffnen.'}], k
    # Ohne Netz antwortet sw.js mit einer alten Wahl. Danach darf sich kein Kurs richten, den der Student inzwischen ausgeschaltet hat
    bote.route('**/contents/kurswahl.json', lambda route: route.abort() if 'x-frisch' in route.request.headers else route.fulfill(json={'content':base64.b64encode(b'{"kurse":{"205":{"an":true,"lernpfad":true}}}').decode()}))
    a = sende(was='stand', kurs='202')
    assert a['ok'] is False and 'holen' not in a, a
    bote.unroute('**/contents/kurswahl.json')
    for i in range(51):
        sende(was='stand', kurs='206', fehlt={'name':f'{i}.pdf', 'grund':'x'})
    assert abruf()['jetzt'] == '206' and [x['name'] for x in eintrag('206')['fehlt']] == [f'{i}.pdf' for i in range(1, 51)], eintrag('206')
    assert sende(was='stand', kurs='202', fertig=True)['ok']
    s = abruf()
    assert eintrag()['fertig'] == s['zeit'] > s['seit'], s
    a = sende(was='ende', ok=False, text='Zeit abgelaufen')
    s = abruf()
    assert a['ok'] and (s['lauf'], s['grund'], 'jetzt' in s, 'datei' in s) == ('abgebrochen', 'Zeit abgelaufen', False, False) and api(konto+'abgleich.json', methode='GET')['text'] == 'Zeit abgelaufen', s
    assert sende(was='stand', kurs='202')['ok'] is False  # der Lauf ist zu Ende
    # Nächster Lauf: Ein Kurs ist weg, einer heißt anders. Was dasteht, bleibt bis zu seiner ersten Meldung, die neueste Datei auch danach. fertig vom letzten Lauf zählt nicht mehr
    vorher = eintrag()
    sende(was='beginn', version='1.0.0.0')
    a = sende(was='stand', kurse=[{**liste[1], 'titel':'2099W432001 VO Statistik neu'}, *liste[2:4]])
    s = abruf()
    assert a['holen'] == ['202','203'] and [x['kurs'] for x in s['kurse']] == ['202','203','204'] and s['lauf'] == 'laeuft' and 'grund' not in s, s
    assert eintrag() == {**vorher, 'titel':'2099W432001 VO Statistik neu'} and s['seit'] > vorher['fertig'], (s, vorher)
    # Was schon da ist, zählt gleich und wird nicht noch einmal geholt. Was der KI entging oder nie ankam, kommt wieder. Für „Speicher voll“ lädt nicht jeder Abruf die Datei neu
    a = sende(**{**vl, 'titel':'2099W432001 VO Statistik neu', 'dateien':[{**d, 'geaendert':'2026-10-05T14:30'} for d in vl['dateien'][:5]]+vl['dateien'][5:]})
    k = eintrag()
    assert a['fach'] == 'Stochastik' and a['fehlen'] == [2, 5, 6], (a, k)  # Halb.pdf ist offen, die im Skript haben kein Datum
    assert k == {**liste[1], 'titel':'2099W432001 VO Statistik neu', 'fach':'Stochastik', 'neueste':'2026-10-05T14:30', 'begonnen':k['begonnen'], 'gesamt':7, 'da':4, 'neu':0, 'luecken':[{'was':'forum','zahl':2}],
                 'fehlt':[{'name':'Voll.pdf','ordner':'Folien','grund':'PDF nicht gespeichert: Speicher voll','teil':True,'dauerhaft':True}]} and k['begonnen'] > s['seit'], k
    assert sende(**blatt)['schon'] and eintrag()['da'] == 4  # ungefragt geschickt: zählt nicht noch einmal
    assert sende(was='ende', ok=True, text='1 Datei')['ok'] and (abruf()['lauf'], abruf()['grund']) == ('fertig', '1 Datei'), abruf()
    # Danach ein Lauf für eine einzige Datei: Er meldet keinen Stand
    s = abruf()
    sende(was='beginn', version='1.0.0.0')
    assert sende(**blatt)['ok'] is False  # der Kurs gehörte zum letzten Lauf
    a = sende(**{**folie, 'fach':'Stochastik'})
    assert a['ok'] and 'holen' not in a and sende(was='ende', ok=True, text='x')['ok'] and abruf() == s, a
    # Eine kaputte abruf.json hält keinen Lauf auf
    for kaputt in ('{', 'null', '[]', '5', '{"kurse":"x"}', '{"kurse":[null]}', '{"zeit":"9999-01-01T00:00:00.000Z","kurse":[]}'):
        legen('abruf.json', kaputt)
        assert sende(was='stand', kurse=liste)['holen'] and abruf()['kurse'][0] == liste[0] and abruf()['zeit'] < '2100', kaputt
        sende(was='beginn', version='1.0.0.0')
    # Ein neuer Beginn beendet auch einen Lauf ohne Ende
    assert sende(was='stand', kurse=liste)['ok']
    sende(was='beginn', version='1.0.0.0')
    assert sende(was='stand', kurs='202')['ok'] is False
    assert not fehler, fehler
    kontext.close()
    print('Boten-Seite ok')


def abgleich_pruefen(browser, url):
    """Unsichtbare Seite der Windows-App, Lauf nach Lauf: was noch fehlt, was nie wieder geholt wird, Ordner vom bisherigen Programm, Übung wartet auf ihre Vorlesung."""
    kontext = browser.new_context(service_workers='block')
    bote = kontext.new_page()
    bote.set_default_timeout(20000)
    fehler, dateien, ki, ki_geht = [], {}, [], [True]
    bote.on('pageerror', lambda e: fehler.append(str(e)))
    def seiten(*l):  # PDF: Text oder None für eine Seite, die nur ein Bild ist
        bote.set_content('<style>@page{size:200px 200px;margin:10px}div{break-after:page}</style>'+''.join(f'<div>{x}</div>' if x else '<div><svg width="90" height="90"><path d="M0 0L90 90" stroke="#000"/></svg></div>' for x in l))
        return bote.pdf(prefer_css_page_size=True)
    lang = 'Der Gewinn ist Erlös minus Kosten, Fassung '
    eins, zwei, drei, vier, scan, viele = seiten(lang+'eins'), seiten(lang+'zwei'), seiten(lang+'drei'), seiten(lang+'vier'), seiten(lang+'fünf', None, None), seiten(*[None]*151)
    sha = lambda daten: hashlib.sha256(daten).hexdigest()
    def mappe(**inhalt):
        puffer = io.BytesIO()
        with zipfile.ZipFile(puffer, 'w', zipfile.ZIP_DEFLATED) as z:
            for name, daten in inhalt.items():
                z.writestr(name.replace('_', '.'), daten)
        return puffer.getvalue()
    word = lambda text: mappe(**{'word/document_xml':f'<w:document><w:p><w:t>{text}</w:t></w:p></w:document>'})
    bote.goto(url+'/app')
    konto = 'gh/repos/lernhelfer/konto/contents/'
    def api(pfad, daten=None, methode='GET'):
        return bote.evaluate("""async([pfad,daten,method])=>{const r=await fetch('/api/'+pfad,{method,headers:{'Content-Type':'application/json',Accept:'application/vnd.github.raw+json'},body:daten&&JSON.stringify(daten)});
            if(!r.ok)throw Error(r.status+' '+await r.text());return r.json()}""", [pfad, daten, methode])
    def legen(pfad, wert):
        sha_ = bote.evaluate("p=>fetch('/api/'+p).then(r=>r.json()).then(x=>x.sha)", konto+pfad)
        api(konto+pfad, {'content':base64.b64encode(json.dumps(wert).encode()).decode(), 'sha':sha_}, 'PUT')
    def original(datei, daten, fach='Statistik'):
        bote.evaluate("async([q,b])=>{const r=await fetch('/api/original?'+new URLSearchParams(q),{method:'PUT',body:Uint8Array.fromBase64(b)});if(!r.ok)throw Error(r.status)}",
                      [dict(fach=fach, datei=datei, hash=sha(daten), n='0', teile='1'), base64.b64encode(daten).decode()])
    api('registrieren', {'email':'bote-abgleich@student.uibk.ac.at','passwort':'nur-lokales-testkonto','agb':True}, 'POST')
    # Vom bisherigen Programm: zwei Ordner „Folien“, nummeriert, wie es sie damals fand
    alte = [('VO Folien/1.pdf', eins), ('VO Folien/2.pdf', zwei), ('VO Folien 2/3.pdf', drei)]
    legen('faecher/Statistik.json', {'dateien':[{'datei':n, 'art':'folien', 'text':f'[Seite 1]\n{lang}{n}'} for n, _ in alte]})
    for n, daten in alte: original(n, daten)

    bote.add_init_script("window.antworten=[];chrome.webview={addEventListener:(_,f)=>window.anBote=data=>f({data}),postMessage:x=>antworten.push(JSON.parse(JSON.stringify(x)))};")
    bote.route('https://datei.lernhelfer.example/**', lambda route: route.fulfill(body=dateien[route.request.url.rsplit('/', 1)[1]], headers={'Access-Control-Allow-Origin':'*'}))
    def ki_antwortet(route):
        ki.append(1)
        route.fulfill(json={'choices':[{'message':{'content':'[Abbildung: Gerade]'}}]}) if ki_geht[0] else route.fulfill(status=402, json={'error':{'message':'Budget aufgebraucht'}})
    bote.route('**/api/ki', ki_antwortet)
    bote.goto(url+'/bote')
    def sende(**nachricht):
        return bote.evaluate("async n=>{const v=antworten.length;anBote(n);while(antworten.length===v)await new Promise(r=>setTimeout(r,5));return antworten.at(-1)}", nachricht)
    kursliste = [{'kurs':k, 'titel':t, 'lernpfad':False} for k, t in (('1','2098W100001 VO Statistik'), ('2','2098W100002 PS Statistik'), ('3','2098W100003 VO Recht'), ('4','2098W100004 PS Recht'))]
    def beginn():
        sende(was='beginn', version='1.0.0.0')
        assert sende(was='stand', kurse=kursliste)['holen'] == ['1','2','3','4']
    kurs = lambda nr, *dateien, **mehr: sende(was='kurs', kurs=nr, titel=next(k['titel'] for k in kursliste if k['kurs'] == nr), dateien=list(dateien), luecken=[], **mehr)
    olat = lambda name, ordner='Folien', stelle='10', **mehr: {'stelle':stelle, 'ordner':ordner, **({'name':name} if name else {}), **mehr}
    def datei(nr, ordner, name, daten, **mehr):
        dateien['x'] = daten
        a = sende(was='datei', kurs=nr, ordner=ordner, name=name, adresse='https://datei.lernhelfer.example/x', **mehr)
        assert a['ok'], a
        return a
    stand = lambda nr='1': next(k for k in api(konto+'abruf.json')['kurse'] if k['kurs'] == nr)
    fach = lambda name='Statistik': {x['datei']:x for x in api(konto+f'faecher/{name}.json')['dateien']}
    t1, t2, t3 = ({'geaendert':f'2026-10-0{n}T08:00'} for n in (1, 2, 3))

    beginn()
    # Die Übung kommt vor ihrer Vorlesung dran: einmal warten, und sie steht nicht als angefangen da
    sende(was='stand', kurs='2')
    assert kurs('2', olat('Blatt.pdf'))['warten'] and 'begonnen' not in stand('2') and 'jetzt' not in api(konto+'abruf.json')
    assert kurs('4', olat('Blatt.pdf'))['warten']
    # OLAT reiht die beiden Ordner anders als damals: Jeder bekommt den mit seinen Dateien. Was das bisherige Programm holte, kommt einmal neu, ohne die KI
    l = [olat('3.pdf', stelle='10', **t1), olat('1.pdf', stelle='11', **t1), olat('2.pdf', stelle='11')]
    a = kurs('1', *l)
    assert sorted(a['proben']) == [0,1,2] and 'begonnen' not in stand(), a
    a = kurs('1', *l, proben=[{'nr':0,'hash':sha(drei)}, {'nr':1,'hash':sha(eins)}])
    assert (a['fach'], a['ordner'], a['fehlen']) == ('Statistik', ['Folien 2','Folien','Folien'], [0,1,2]), a
    for nr, daten in ((0, drei), (1, eins), (2, zwei)):
        a = datei('1', ['Folien 2','Folien','Folien'][nr], l[nr]['name'], daten, **{k:l[nr][k] for k in ('geaendert',) if k in l[nr]})
        assert a['schon'] and a['original'] == 'gespeichert', a
    f = fach()
    assert list(f) == [n for n, _ in alte] and [x['text'] for x in f.values()] == [f'[Seite 1]\n{lang}{n}' for n in f] and ['geholt' in x for x in f.values()] == [False,True,False], f
    assert (stand()['da'], stand()['neu'], stand()['gesamt']) == (3, 0, 3)

    # Nächster Lauf: Ohne Datum gilt eine Datei drei Tage. Eine neue Fassung, ein fehlendes Original und eine andere PDF an ihrer Stelle kommen wieder, ein vermerkter Grund nicht
    beginn()
    a = kurs('1', *l)
    assert a['fehlen'] == [] and 'proben' not in a and (stand()['da'], stand()['gesamt']) == (3, 3), a
    assert kurs('1', *l) == a and stand()['da'] == 3  # dieselbe Nachricht noch einmal
    assert kurs('1', {**l[0], **t2}, l[1], l[2])['fehlen'] == [0]
    def mit(datei, **felder):
        legen('faecher/Statistik.json', {'dateien':[{k:v for k, v in {**x, **(felder if x['datei'] == datei else {})}.items() if v is not None} for x in f.values()]})
        return kurs('1', *l)['fehlen']
    vor = lambda tage: (datetime.datetime.now(datetime.timezone.utc)-datetime.timedelta(days=tage)).strftime('%Y-%m-%dT%H:%M:%S.000Z')
    assert [mit('VO Folien/2.pdf', geholt=x) for x in (vor(2.9), vor(3.1), None, 'x')] == [[], [2], [2], [2]]
    assert [mit('VO Folien/1.pdf', **x) for x in ({'hash':'0'*64}, {'hash':None}, {'hash':'0'*64,'original':'zu groß'}, {'offen':[]}, {'offen':[1]})] == [[1], [1], [], [1], [1]]
    assert stand()['da'] == 2
    mit('VO Folien/1.pdf', original='zu groß')
    assert stand()['fehlt'] == [{'name':'1.pdf','ordner':'Folien','grund':'PDF nicht gespeichert: zu groß','teil':True,'dauerhaft':True}], stand()
    legen('faecher/Statistik.json', {'dateien':list(f.values())})
    beginn()

    # Zwei Dateien mit demselben Namen im selben Ordner: Eine kommt, die andere steht da. Eine einzelne ohne Namen gilt als da, sobald in ihrem Ordner etwas liegt
    dazu = [olat('Neu.docx', stelle='11', **t1), olat('Neu.docx', stelle='11', **t2), olat(None, 'Syllabus', '12'), olat('Scan.pdf', stelle='11', **t3), olat('Mappe.zip', 'Skript', '13', **t1), olat('Neu.docx', 'Skript', '13', **t1), olat('Kaputt.pdf', 'Skript', '13', **t1)]
    a = kurs('1', *l, *dazu)
    assert a['fehlen'] == [6,3,7,8,9,5] and (stand()['gesamt'], stand()['da']) == (10, 3), (a, stand())
    doppelt = {'name':'Neu.docx','ordner':'Folien','grund':'Im selben Ordner heißt noch eine Datei so.','dauerhaft':True}
    assert stand()['fehlt'] == [doppelt], stand()
    datei('1', 'Folien', 'Neu.docx', word('Angebot und Nachfrage'), **t1)
    datei('1', 'Skript', 'Neu.docx', word('Angebot  und Nachfrage'), **t1)
    assert 'kopie' not in fach()['VO Folien/Neu.docx'] and fach()['VO Skript/Neu.docx']['kopie'] is True  # dieselbe Datei in zwei Ordnern
    datei('1', 'Syllabus', 'Plan.pdf', vier)
    datei('1', 'Skript', 'Mappe.zip', mappe(a_txt='eins', b_txt='zwei'), **t1)
    # Nicht lesbar und daran ändert auch ein zweiter Versuch nichts: Das steht statt des Textes da, das Original ist dabei
    a = datei('1', 'Skript', 'Kaputt.pdf', b'%PDF-1.4 kaputt', **t1)
    k = fach()['VO Skript/Kaputt.pdf']
    assert (a['zeichen'], a['luecke'], k['text'], k['luecke']) == (0, 'die PDF ist beschädigt', '(Text nicht lesbar: die PDF ist beschädigt)', a['luecke']), (a, k)
    ki_geht[0] = False
    a = datei('1', 'Folien', 'Scan.pdf', scan, **t3)
    assert a['luecke'].startswith('Seite 2, 3 unvollständig') and 'offen' not in a and fach()['VO Folien/Scan.pdf']['offen'] == [2,3] and len(ki) == 2, (a, ki)
    s = stand()
    assert (s['da'], s['neu']) == (9, 6) and [(x['name'], x.get('teil'), x.get('dauerhaft')) for x in s['fehlt']] == [('Neu.docx',None,True), ('Kaputt.pdf',True,True), ('Scan.pdf',True,None)], s
    # Ausgeschaltet und mitten im Lauf wieder ein: Der Scan mit offenen Seiten kommt noch einmal und zählt trotzdem einmal
    assert kurs('1', *l, *dazu)['fehlen'] == [6] and stand()['da'] == 8
    datei('1', 'Folien', 'Scan.pdf', scan, **t3)
    s = stand()
    assert (s['da'], s['neu']) == (9, 6) and [x['name'] for x in s['fehlt']] == ['Neu.docx','Kaputt.pdf','Scan.pdf'], s

    # Schläft das Konto (server/semester.mjs), liest die KI nichts: Dann lädt auch niemand den Scan bei jedem Abruf neu aus OLAT. Er bleibt vorgemerkt
    bote.route('**/api/abruf', lambda route: route.fulfill(json={'darf':True,'scans':False}), times=1)
    beginn()
    a = kurs('1', *l, *dazu)
    assert a['fehlen'] == [] and stand()['da'] == 9 and [(x['name'], x.get('dauerhaft')) for x in stand()['fehlt']] == [('Neu.docx',True), ('Scan.pdf',None), ('Kaputt.pdf',True)], (a, stand())
    # Auch ein Foto oder ein ganz eingescanntes Skript: Der Vermerk reicht, bis das Konto wieder benutzt wird. Dann kommt es noch einmal, und die KI liest es
    foto = olat('Foto.png', stelle='11', **t1)
    ki.clear()
    assert kurs('1', *l, *dazu, foto)['fehlen'] == [10]
    png = bote.evaluate("()=>{const c=document.createElement('canvas');c.width=c.height=40;return c.toDataURL().split(',')[1]}")
    a = datei('1', 'Folien', 'Foto.png', base64.b64decode(png), **t1)
    assert not ki and fach()['VO Folien/Foto.png']['offen'] == [] and 'luecke' not in a and stand()['fehlt'][-1]['spaeter'] and 'sobald du eine Ausgabe geöffnet hast' in stand()['fehlt'][-1]['grund'], (a, ki, stand())  # für die App keine Lücke: Die KI holt es von selbst nach
    assert kurs('1', *l, *dazu, foto)['fehlen'] == []
    beginn()
    ki_geht[0] = True
    assert sorted(kurs('1', *l, *dazu, foto)['fehlen']) == [6,10]
    datei('1', 'Folien', 'Foto.png', base64.b64decode(png), **t1)
    assert len(ki) == 1 and 'offen' not in fach()['VO Folien/Foto.png'] and 'nicht lesbar' not in fach()['VO Folien/Foto.png']['text'], fach()['VO Folien/Foto.png']
    ki_geht[0] = False
    legen('faecher/Statistik.json', {'dateien':[x for x in fach().values() if x['datei'] != 'VO Folien/Foto.png']})
    # Nächster Lauf: Nur der Scan kommt wieder, und nur seine offenen Seiten gehen an die KI
    beginn()
    a = kurs('1', *l, *dazu)
    assert a['fehlen'] == [6] and stand()['da'] == 8 and [(x['name'], x.get('dauerhaft')) for x in stand()['fehlt']] == [('Neu.docx',True), ('Kaputt.pdf',True)], (a, stand())
    ki.clear()
    legen('faecher/Statistik.json', {'dateien':[{**x, **({'offen':[3], 'text':x['text'].replace('[Seite 2]\n', '[Seite 2]\nschon gelesen')} if x['datei'] == 'VO Folien/Scan.pdf' else {})} for x in fach().values()]})
    ki_geht[0] = True
    a = datei('1', 'Folien', 'Scan.pdf', scan, **t3)
    k = fach()['VO Folien/Scan.pdf']
    assert len(ki) == 1 and 'luecke' not in a and 'offen' not in k and k['text'].endswith('[Seite 2]\nschon gelesen\n\n[Seite 3]\n[Abbildung: Gerade]') and stand()['da'] == 9, (ki, a, k)

    # Neue Fassungen, die sich nicht lesen lassen: Lesbarer Text bleibt samt seiner PDF, und auch sie kommen nicht bei jedem Abruf wieder. In der ZIP bleibt nur das Fehlende alt
    beginn()
    neu = [{**x, **t2} for x in (l[1], dazu[0], dazu[4])]
    assert kurs('1', *neu)['fehlen'] == [0,1,2]
    alt = fach()
    a = datei('1', 'Folien', '1.pdf', b'%PDF-1.4 kaputt', **t2)
    assert a['luecke'] == 'neue Fassung nicht lesbar: die PDF ist beschädigt' and a['original'] == 'alte Fassung', a
    datei('1', 'Folien', 'Neu.docx', b'kaputt', **t2)
    a = datei('1', 'Skript', 'Mappe.zip', mappe(a_txt='eins neu', b_txt=''), **t2)
    assert a['luecke'] == 'Mappe/b.txt: kein Text gefunden', a
    f = fach()
    for n in ('VO Folien/1.pdf', 'VO Folien/Neu.docx'):
        assert (f[n]['text'], f[n]['hash'], f[n]['geaendert']) == (alt[n]['text'], alt[n]['hash'], t2['geaendert']), f[n]
    assert f['VO Skript/Mappe/a.txt']['text'] == 'eins neu' and f['VO Skript/Mappe/b.txt'] == alt['VO Skript/Mappe/b.txt'], f
    assert [x['datei'] for x in api('original/wo?hash='+sha(eins))['dateien']] == ['VO Folien/1.pdf']
    beginn()
    assert kurs('1', *neu)['fehlen'] == [] and all(x['teil'] and x['dauerhaft'] for x in stand()['fehlt']) and len(stand()['fehlt']) == 3, stand()
    assert kurs('1', {**l[1], **t3})['fehlen'] == [0]  # die nächste Fassung kommt wieder
    a = datei('1', 'Folien', '1.pdf', vier, **t3)
    k = fach()['VO Folien/1.pdf']
    assert a['original'] == 'gespeichert' and k['hash'] == sha(vier) and 'vier' in k['text'] and 'luecke' not in k and 'original' not in k and 'fehlt' not in stand(), (a, k)

    # Die Übung wartet nur einmal, danach bekommt sie ihr Fach auch ohne die Vorlesung.
    assert kurs('2', olat('Blatt.pdf'))['fach'] == 'Statistik' and kurs('4', olat('Blatt.pdf'))['fach'] == 'Recht'
    # Höchstens 150 Bilder in einem Lauf, der Rest beim nächsten
    ki.clear()
    beginn()
    kurs('3', olat('Viele.pdf', **t1))
    a = datei('3', 'Folien', 'Viele.pdf', viele, **t1)
    recht = lambda: next(iter(fach('Recht').values()))
    assert len(ki) == 150 and 'luecke' not in a and recht()['luecke'].endswith('In einem Abruf liest die KI höchstens 150 Bilder.') and len(recht()['offen']) == 1 and stand('3')['fehlt'][0]['spaeter'], (len(ki), a)
    beginn()
    assert kurs('3', olat('Viele.pdf', **t1))['fehlen'] == [0]
    a = datei('3', 'Folien', 'Viele.pdf', viele, **t1)
    assert len(ki) == 151 and 'luecke' not in a and 'offen' not in recht(), (len(ki), a)

    # Drei Einheiten mit je einem Ordner „Unterlagen“, das bisherige Programm hat sie von hinten nummeriert: Text und PDF bleiben, wo sie sind, die KI liest nichts neu
    legen('faecher/VWL.json', {'dateien':[{'datei':f'VO {o}/Folien.pdf', 'art':'folien', 'text':f'[Seite 1]\nschon bezahlt {n}'} for o, n in (('Unterlagen',3), ('Unterlagen 2',2), ('Unterlagen 3',1))]})
    einheit = {n:seiten(None, f'{lang}Einheit {n}') for n in (1, 2, 3)}
    for o, n in (('Unterlagen',3), ('Unterlagen 2',2), ('Unterlagen 3',1)): original(f'VO {o}/Folien.pdf', einheit[n], 'VWL')
    ki.clear()
    kursliste[:] = [{'kurs':k, 'titel':t, 'lernpfad':False} for k, t in (('5','2098W100005 VO Volkswirtschaft'), ('6','PS Mathematik'), ('7','2098W100007 VO Ethik'))]
    def beginn():
        sende(was='beginn', version='1.0.0.0')
        return sende(was='stand', kurse=kursliste)
    beginn()
    l = [olat('Folien.pdf', 'Unterlagen', str(n), **t1) for n in (1, 2, 3)]
    assert kurs('5', *l)['proben'] == [0,1,2]
    # Eine Probe ließ sich nicht laden: lieber einen Lauf warten als ein zweites Fach für immer
    assert kurs('5', *l, proben=[{'nr':0,'hash':sha(einheit[1])}])['warten']
    alle = [{'nr':i,'hash':sha(einheit[i+1])} for i in range(3)]
    a = kurs('5', *l, proben=alle)
    assert (a['fach'], a['ordner']) == ('VWL', ['Unterlagen 3','Unterlagen 2','Unterlagen']), a
    for i in range(3): assert datei('5', a['ordner'][i], 'Folien.pdf', einheit[i+1], **t1)['schon']
    assert not ki and [x['text'][-1] for x in fach('VWL').values()] == ['3','2','1'], (ki, fach('VWL'))

    # Ein Kurs ohne LV-Nummer findet sein Fach vom bisherigen Programm, dort steht die Art nicht im Ordner
    legen('faecher/Mathematik.json', {'dateien':[{'datei':f'Unterlagen/{n}', 'art':'ps', 'text':f'[Seite 1]\n{lang}{n}'} for n in ('1.pdf','2.pdf')]})
    original('Unterlagen/1.pdf', eins, 'Mathematik'); original('Unterlagen/2.pdf', zwei, 'Mathematik')
    l = [olat(n, 'Unterlagen', '10', **t1) for n in ('1.pdf','2.pdf','Neu.docx')]
    assert kurs('6', *l)['proben'] == [0,1]
    a = kurs('6', *l, proben=[{'nr':0,'hash':sha(eins)}, {'nr':1,'hash':sha(zwei)}])
    assert (a['fach'], a['ordner']) == ('Mathematik', ['Unterlagen']*3), a
    assert datei('6', 'Unterlagen', '1.pdf', eins, **t1)['schon'] and datei('6', 'Unterlagen', 'Neu.docx', word('Angabe'), **t1)
    f = fach('Mathematik')
    assert list(f) == ['Unterlagen/1.pdf','Unterlagen/2.pdf','Unterlagen/Neu.docx'] and f['Unterlagen/Neu.docx']['art'] == 'ps', f
    beginn()
    a = kurs('6', *l)
    assert a['ordner'] == ['Unterlagen']*3 and a['fehlen'] == [1] and 'proben' not in a, a

    # Scheitert nur das Speichern, liest die KI beim zweiten Anlauf nichts neu. Ist der Text da und nur die PDF noch nicht, bleibt die Datei trotzdem neu
    beginn()
    ki.clear()
    a = kurs('6', *l, olat('Scan.pdf', 'Unterlagen', '10', **t1), olat('Neu.pdf', 'Unterlagen', '10', **t1), olat('Mappe.zip', 'Unterlagen', '10', **t1), olat('Film.zip', 'Unterlagen', '10', **t1))
    def gestoert(muster, name, daten, status, text):
        def stoeren(route):
            route.fulfill(status=status, json={'error':{'message':text}}) if route.request.method == 'PUT' else route.fallback()
        bote.route(muster, stoeren)
        dateien['x'] = daten
        a = sende(was='datei', kurs='6', ordner='Unterlagen', name=name, adresse='https://datei.lernhelfer.example/x', **t1)
        bote.unroute(muster, stoeren)
        assert (a['ok'], a['server'], a['status'], a['fehler']) == (False, True, status, text), a
    foto, foto2 = (seiten(lang+n, None, None) for n in ('sieben', 'sechs'))
    gestoert('**/contents/faecher/**', 'Scan.pdf', foto, 413, 'Dein Speicher ist voll.')
    assert len(ki) == 2, ki
    assert 'luecke' not in datei('6', 'Unterlagen', 'Scan.pdf', foto, **t1) and len(ki) == 2, ki
    vorher, acht = stand('6')['neu'], seiten(lang+'acht')
    gestoert('**/api/original?*', 'Neu.pdf', acht, 500, 'Störung')
    assert 'schon' not in datei('6', 'Unterlagen', 'Neu.pdf', acht, **t1) and stand('6')['neu'] == vorher+1, stand('6')
    # Neue Fassung eines Scans, und das Guthaben ist leer: Bis die KI sie liest, steht dort der Text der alten
    beginn()
    assert kurs('6', olat('Scan.pdf', 'Unterlagen', '10', **t2))['fehlen'] == [0]
    ki_geht[0] = False
    a = datei('6', 'Unterlagen', 'Scan.pdf', foto2, **t2)
    k = fach('Mathematik')['Unterlagen/Scan.pdf']
    assert a['luecke'].startswith('Seite 2, 3 unvollständig') and k['offen'] == [2,3] and 'sechs' in k['text'] and k['text'].count('[Abbildung: Gerade]') == 2 and k['text'].endswith('\n\n[Seite 3]\n[Abbildung: Gerade]'), (a, k)
    ki_geht[0] = True
    ki.clear()
    a = datei('6', 'Unterlagen', 'Scan.pdf', foto2, **t2)
    assert len(ki) == 2 and 'luecke' not in a and 'offen' not in fach('Mathematik')['Unterlagen/Scan.pdf'], (ki, a)
    # Eine ZIP mit sehr vielen Dateien, die niemand liest: Die Lücke nennt drei davon, sonst stünden alle bei jeder anderen Datei. Ein Film darin nimmt den Unterlagen nicht den Platz
    a = datei('6', 'Unterlagen', 'Mappe.zip', mappe(**{f'{i}_txt':f'Text {i}' for i in range(700)}, **{f'{i}_js':'x' for i in range(700)}), **t1)
    assert a['luecke'].endswith('; dazu 697 weitere') and len(a['luecke']) < 300, a
    a = datei('6', 'Unterlagen', 'Film.zip', mappe(Film_mp4=bytes(501_000_000), a_txt='Text zum Film'), **t1)
    assert fach('Mathematik')['Unterlagen/Film/a.txt']['text'] == 'Text zum Film' and a['luecke'] == 'Film/Film.mp4: Bild, Video oder Ton, kein Text', a

    # Dasselbe Merkblatt in zwei Ordnern ist ein Beweis, nicht zwei
    legen('faecher/BWL.json', {'dateien':[{'datei':f'VO Orga/{n}', 'art':'folien', 'text':n} for n in ('Merkblatt.pdf','Syllabus.pdf')]})
    original('VO Orga/Merkblatt.pdf', drei, 'BWL')
    l = [olat(n, o, s) for n, o, s in (('Merkblatt.pdf','Orga','1'), ('Merkblatt.pdf','Recht','2'), ('1.pdf','Folien','3'), ('2.pdf','Folien','3'))]
    assert kurs('7', *l)['proben'] == [0,1]
    a = kurs('7', *l, proben=[{'nr':i,'hash':sha(drei)} for i in (0, 1)])
    assert a.get('fach') == 'Ethik', a

    # Heißt in jeder Einheit alles „Folien.pdf“, beweisen drei gleiche PDFs das Fach trotzdem, auch wenn es anders heißt
    kursliste[:] = [{'kurs':k, 'titel':t, 'lernpfad':False} for k, t in (('8','2098W100008 VO Einführung in die Biologie'), ('11','VO Chemie'), ('12','PS Chemie'))]
    beginn()
    legen('faecher/Zellen.json', {'dateien':[{'datei':f'VO Einheit {n}/Folien.pdf', 'art':'folien', 'text':f'Einheit {n}'} for n in (1, 2, 3)]})
    zelle = {n:seiten(f'{lang}Zelle {n}') for n in (1, 2, 3)}
    for n in (1, 2, 3): original(f'VO Einheit {n}/Folien.pdf', zelle[n], 'Zellen')
    l = [*(olat('Folien.pdf', f'Einheit {n}', str(n), **t1) for n in (1, 2, 3)), olat('Neu.pdf', 'Orga', '4', **t1)]
    assert kurs('8', *l)['proben'] == [0,1,2]
    a = kurs('8', *l, proben=[{'nr':i,'hash':sha(zelle[i+1])} for i in range(3)])
    assert (a['fach'], a['ordner']) == ('Zellen', ['Einheit 1','Einheit 2','Einheit 3','Orga']), a
    # Vorlesung und Übung ohne LV-Nummer, vom Studenten ins selbe Fach gelegt: Keine ersetzt der anderen etwas
    legen('faecher/Chemie.json', {'dateien':[{'datei':'Hochgeladen/Skript.pdf', 'text':'von Hand'}]})
    legen('kurswahl.json', {'kurse':{'11':{'fach':'Chemie'}, '12':{'fach':'Chemie'}}})
    for lauf in range(2):
        beginn()
        for nr, inhalt in (('11','Säuren'), ('12','Aufgabe')):
            a = kurs(nr, olat('1.txt', 'Folien', '1', **t1))
            assert (a['fach'], a['ordner'], a['fehlen']) == ('Chemie', ['Folien'], [] if lauf else [0]), a
            if not lauf: datei(nr, 'Folien', '1.txt', inhalt.encode(), **t1)
    f = fach('Chemie')
    assert {d:(x.get('art'), x['text']) for d, x in f.items()} == {'Hochgeladen/Skript.pdf':(None,'von Hand'), 'VO Folien/1.txt':('folien','Säuren'), 'PS Folien/1.txt':('ps','Aufgabe')}, f
    assert not fehler, fehler
    kontext.close()
    print('Abgleich der Kurse ok')


def studium_pruefen(browser, url):
    """Jedes Studium gleich: Termine beim richtigen Fach, jedes Fach mit Farbe, kein Studium von selbst angenommen."""
    heute = datetime.date.today()
    montag = heute-datetime.timedelta(days=heute.weekday() if heute.weekday() < 5 else heute.weekday()-7)  # wie wochenMontag(): ab Samstag die nächste Woche
    def konto(name, faecher, termine, ohne_netz='block', kurse=None):
        kontext = browser.new_context(viewport={'width':1260,'height':910}, service_workers=ohne_netz)
        seite = kontext.new_page()
        seite.set_default_timeout(5000)
        fehler = []
        seite.on('pageerror', lambda e: fehler.append(str(e)))
        seite.goto(url+'/app')
        def api(pfad, daten, methode='POST'):
            seite.evaluate("""async([pfad,daten,method])=>{const r=await fetch('/api/'+pfad,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(daten)});
                if(!r.ok)throw Error(r.status+' '+await r.text())}""", [pfad, daten, methode])
        def put(pfad, text):
            api('gh/repos/lernhelfer/konto/contents/'+pfad, {'content':base64.b64encode(text.encode()).decode()}, 'PUT')
        api('registrieren', {'email':name+'-probe@student.uibk.ac.at','passwort':'nur-lokales-testkonto','agb':True})
        api('pc', {})
        for f in faecher:
            put('faecher/'+f.replace('#', '%23')+'.json', json.dumps({'dateien':[{'datei':'VO Folien/1.pdf','art':'folien','text':'Probe'}]}))
        if kurse: put('kurse.json', json.dumps({'kurse':kurse}))
        if termine: put('kalender/OLAT.ics', '\r\n'.join(['BEGIN:VCALENDAR', *(z for i, titel in enumerate(termine) for z in (
            'BEGIN:VEVENT', f'DTSTART:{montag:%Y%m%d}T{8+i:02}0000', f'DTEND:{montag:%Y%m%d}T{8+i:02}4500', 'SUMMARY:'+titel, 'END:VEVENT')), 'END:VCALENDAR']))
        seite.goto(url+'/app#/kalender')
        seite.reload()  # die Startseite ist dieselbe Seite, das Konto liest sie erst beim Laden
        expect(seite.locator('.kal-eintrag')).to_have_count(len(termine))
        if os.getenv('BETA_BILDER'):
            seite.screenshot(path=str(Path(os.environ['BETA_BILDER'])/(name+'-kalender.png')))
        farben = seite.evaluate("""l=>l.map(f=>{const e=document.createElement('i');e.dataset.fach=f;document.body.append(e);
            const w=getComputedStyle(e).getPropertyValue('--fach').trim();e.remove();return w})""", faecher)
        assert not fehler, fehler
        return seite, seite.locator('.kal-eintrag b').all_inner_texts(), farben

    bio = ['Anorganische Chemie', 'Organische Chemie', 'Physik', 'Zoologie "A"']
    seite, wo, farben = konto('bio', bio, ['VO Anorganische Chemie (LV 111111-0 26W)', 'VO Organische Chemie (LV 222222-0 26W)', 'VO Mathematische Methoden der Physik (LV 333333-0 26W)'])
    assert wo == ['Anorganische Chemie VO', 'Organische Chemie VO', 'Physik VO'], wo
    assert all(farben) and len(set(farben)) == 4, farben
    # Kurse der Windows-App: Die Nummer im Termin entscheidet vor dem Namen
    kurse, wo, _ = konto('kurse', ['Chemie', 'Chemie Winter 2026', 'C# Programmierung'], ['VO Chemie (LV 111111-0 26W)', 'PS Chemie (2026W222222 Gruppe 0)'], kurse=[{'kurs':'1', 'fach':'Chemie Winter 2026', 'lv':'2026W111111'}])
    assert wo == ['Chemie Winter 2026 VO', 'Chemie PS'], wo
    # In ein vorhandenes Fach darf man immer hochladen, auch wenn sein Name aus OLAT ein # hat
    assert kurse.evaluate("""async fach=>{const f=document.createElement('form');f.innerHTML='<input name=fach><input name=art value=folien><input type=file name=dateien>';f.fach.value=fach;
        await nachladen('konto');await unterlagenHinzufuegen(f);return UL.ergebnis[0].fehler}""", 'c# programmierung') == 'Bitte erst die Dateien wählen.'
    # Lassen sich nur die Kurse nicht laden, bleiben die Termine stehen, und das wird gesagt
    for antwort in ({'status':500, 'body':'{}'}, {'status':200, 'body':'{kaputt'}):
        kurse.route('**/contents/kurse.json', lambda route: route.fulfill(**antwort))
        kurse.reload()
        expect(kurse.locator('.kal-eintrag')).to_have_count(2)
        assert kurse.locator('.kal-eintrag b').all_inner_texts() == ['Chemie VO', 'Chemie PS']
        expect(kurse.get_by_text('Deine Kurse konnten nicht geladen werden')).to_be_visible()
        kurse.unroute('**/contents/kurse.json')
    assert seite.evaluate('studium()') == 'Studium an der Universität Innsbruck'
    assert seite.evaluate("fachVon('Physik II')+'|'+fachVon('Physikalische Chemie')") == 'Physik|'
    # Was die KI liest: keine Kopie neben ihrem Original, nichts Unlesbares
    assert seite.evaluate("""()=>{const d=(datei,text,kopie)=>({datei,text,kopie});
        return zumLesen({dateien:[d('a','x',true),d('b','x'),d('c','y',true),d('d','y',true),d('e','(Text nicht lesbar: Passwort)'),d('f','x')]}).map(d=>d.datei).join('')}""") == 'bc'
    seite.goto(url+'/app#/einstellungen')
    auf = lambda: seite.get_by_text('Dein Studium und deine Fächer', exact=True).click()
    auf()
    feld = seite.get_by_label('Studium', exact=True)
    expect(feld).to_have_value('')
    seite.locator('.profil-form button').click()  # Speichern ohne Angabe erfindet nichts
    expect(seite.locator('.profil-form [role=status]')).to_contain_text('Gespeichert')
    assert seite.evaluate("'studium' in JSON.parse(JSON.stringify(PROFIL))") is False
    feld.fill('Biologie')
    seite.locator('.profil-form [name=semester]').select_option('3')
    seite.locator('.profil-form button').click()
    expect(seite.locator('.profil-form [role=status]')).to_contain_text('Gespeichert')
    assert seite.evaluate('studium()') == '3. Semester Biologie an der Universität Innsbruck'
    # Mein Tag lädt nach einem Abgleich neu: Eine eben gespeicherte Änderung bleibt
    seite.reload(); auf()
    expect(feld).to_have_value('Biologie')
    feld.fill('Chemie')
    seite.locator('.profil-form button').click()
    expect(seite.locator('.profil-form [role=status]')).to_contain_text('Gespeichert')
    assert seite.evaluate("laden().then(studium)") == '3. Semester Chemie an der Universität Innsbruck'
    seite.evaluate('kalenderLaden()')
    # ein neues Fach hat gleich Farbe und Termine, nicht erst nach dem Neuladen
    assert seite.evaluate("""async()=>{KAL[0].termine.push({lv:'VO Botanik',art:'VO',code:'VO',datum:HEUTE});terminFaecher();const vorher=KAL[0].termine.at(-1).fach;
        await unterlagenAendern('Botanik',a=>a);return [vorher,KAL[0].termine.at(-1).fach,$('fach-farben').textContent.includes('Botanik')]}""") == ['OLAT', 'Botanik', True]
    # Speichern, solange die Fachliste fehlt: PS-Test-Haken und ausgeblendete Fächer bleiben
    assert seite.evaluate("""async()=>{const alle=ALLE_FAECHER,r={...R};ALLE_FAECHER=[];for(const f in R)delete R[f];
        PROFIL={...PROFIL,pstest:{Physik:true},aus:['Botanik']};profilZeigen();document.querySelector('.profil-form').requestSubmit();
        ALLE_FAECHER=alle;Object.assign(R,r);return [PROFIL.pstest,PROFIL.aus]}""") == [{'Physik': True}, ['Botanik']]
    # Zusammenlegen in Kette: alles landet im letzten Fach; was dort gelöscht wird, bringt das alte Fach nicht zurück
    seite.evaluate("""async()=>{await teileSetzen('Physik','*','Zoologie "A"','');await teileSetzen('Zoologie "A"','*','Organische Chemie','')}""")
    kette = "async()=>[Object.keys(R),(await quelle('Organische Chemie')).dateien.length,$('fach-farben').textContent]"
    vorher = seite.evaluate(kette)
    assert vorher[:2] == [['Anorganische Chemie', 'Organische Chemie'], 3], vorher
    seite.evaluate("unterlagenAendern('Physik',()=>[])")
    assert seite.evaluate(kette) == [vorher[0], 2, vorher[2]]
    assert 'zusammenlegen' in seite.evaluate("teileListe('Anorganische Chemie',[]).textContent")  # auch ein leer geräumtes Fach
    seite.context.close()

    wiwi = ['BWL', 'Englisch', 'Mathematik', 'VWL']
    seite, wo, farben = konto('wiwi', wiwi, ['VO Grundlagen der Volkswirtschaft (LV 432002-0 26W)', 'PS Mathematik für Wirtschaft (2026W432003 Gruppe 0)'])
    assert wo == ['VWL VO', 'Mathematik PS'], wo
    # Die Fachliste kommt nach dem Kalender an und die Ausgaben noch später: Es steht nie kurz ein falsches Fach da
    langsam = lambda s: lambda route: (time.sleep(s), route.continue_())
    seite.route(re.compile(r'/contents/faecher(\?|$)'), langsam(.4))
    seite.route(re.compile(r'/contents/lernseiten/'), langsam(.2))
    seite.add_init_script("window.gesehen=new Set();setInterval(()=>document.querySelectorAll('.kal-eintrag b').forEach(b=>gesehen.add(b.textContent)),10)")
    seite.reload()
    seite.evaluate('async()=>{while(fachLaden||!gesehen.size)await new Promise(r=>setTimeout(r,20))}')
    expect(seite.locator('.kal-eintrag')).to_have_count(2)
    assert seite.evaluate('[...gesehen].sort()') == ['Mathematik PS', 'VWL VO']
    assert farben == [seite.evaluate("n=>getComputedStyle(document.body).getPropertyValue(n).trim()", f'--f-{i}') for i in range(4)], farben
    # aufgeteiltes Fach: Onlinetests und Prüfungen stehen weiter unter „VWL“ und zählen für „VWL PS“
    assert seite.evaluate("""async()=>{await notenLaden();await teileSetzen('VWL','PS','VWL PS','');const t={art:'onlinetest',titel:'Onlinetests',suche:'Onlinetest',max_je:5};
        TESTS=[{fach:'VWL',art:'test',titel:'Onlinetest 10',punkte:5},{fach:'VWL',lv:'VO',art:'test',titel:'Onlinetest VO',punkte:9}];
        NOTEN.pruefungen=[{fach:'VWL',titel:'PS-Klausur',datum:'2099-01-01'}];
        NOTEN.bewertung={'VWL PS':{lvs:[{lv:'VWL PS',fach:'VWL PS',gesamt:55,teile:[t,{titel:'PS-Klausur',max:50}]}]}};
        const l=lvStand('VWL PS');return [l.fach,l.offen,...l.teile.map(t=>t.termin?.titel)]}""") == ['VWL PS', 55, 'Onlinetest 10', 'PS-Klausur']
    # Kalender lädt nicht: sagen statt still leer; lädt er später doch, ist der Hinweis weg
    seite.route(re.compile(r'/contents/kalender'), lambda route: route.abort())
    seite.reload()
    expect(seite.get_by_text('Der Stundenplan konnte nicht geladen werden')).to_be_visible()
    seite.unroute(re.compile(r'/contents/kalender'))
    assert seite.evaluate("async()=>{HINWEIS=KAL_FEHLT;await kalenderLaden(true);return [HINWEIS,KAL.length]}") == ['', 1]
    # Kalender kommt nach allem anderen: Die Startseite zeigt die Klausur trotzdem
    seite.evaluate("""t=>gh('kalender/Uni.ics',{method:'PUT',roh:false,body:{message:'Kalender',content:base64(t)}})""", '\r\n'.join(['BEGIN:VCALENDAR','BEGIN:VEVENT',
        f'DTSTART:{heute+datetime.timedelta(days=3):%Y%m%d}T090000','SUMMARY:VO BWL Klausur','END:VEVENT','END:VCALENDAR']))
    seite.add_init_script("const f=fetch;window.fetch=async(u,o)=>{if(String(u).includes('/contents/kalender'))await new Promise(r=>setTimeout(r,1200));return f(u,o)}")
    seite.goto(url+'/app#/')
    seite.reload()
    expect(seite.locator('#tagneu .vo-liste')).to_be_visible()
    expect(seite.locator('#tagneu .vo-liste')).to_contain_text('Klausur')
    seite.context.close()

    # ohne Netz: schon nach dem ersten Besuch mit neuem sw.js liegt die Fachregel im Gerät, der Stundenplan bleibt lesbar
    kontext = browser.new_context(service_workers='allow')
    seite = kontext.new_page()
    seite.goto(url+'/app')
    assert seite.evaluate("navigator.serviceWorker.ready.then(()=>caches.match('/beta/fach.mjs')).then(Boolean)")
    kontext.close()
    seite, wo, _ = konto('netz', ['Chemie'], ['VO Chemie (LV 111111-0 26W)'], 'allow')
    seite.context.set_offline(True)
    seite.reload()
    expect(seite.locator('.kal-eintrag b')).to_have_text('Chemie VO')
    # die Boten-Seite bekommt nie eine gemerkte Antwort
    assert seite.evaluate("Promise.all([{},{'X-Frisch':'1'}].map(headers=>fetch('/api/ich',{headers}).then(r=>r.ok,()=>'kein Netz')))") == [True, 'kein Netz']
    seite.context.set_offline(False)
    seite.evaluate("api('abmelden',{}).then(()=>{neuLaden('')})")  # abgemeldet: nichts vom Konto bleibt im Gerät
    seite.wait_for_load_state('load')
    seite.wait_for_timeout(300)
    seite.context.set_offline(True)
    seite.reload()
    seite.wait_for_timeout(500)
    assert seite.evaluate('[!!ICH,Object.keys(R).length]') == [False, 0]
    seite.context.close()

    seite, _, _ = konto('leer', ['Chemie'], [], 'allow')
    seite.context.set_offline(True)
    seite.reload()
    seite.evaluate('async()=>{while(fachLaden||!KAL)await new Promise(r=>setTimeout(r,20))}')
    seite.wait_for_timeout(300)
    assert seite.evaluate("HINWEIS+$('status').textContent") == 'Du bist offline. Lesen und Mitschreiben geht weiter.'  # kein Kalender ist kein Fehler
    seite.context.close()
    print('Jedes Studium ok')


def fachart_pruefen(browser, url):
    """Fächer ohne Wochenausgaben: Der Grund steht im Fach, der Student kann es umstellen, und die Automatik sagt, welche es sind."""
    kontext = browser.new_context(viewport={'width':390,'height':844}, service_workers='block')
    seite = kontext.new_page()
    seite.set_default_timeout(5000)
    fehler = []
    seite.on('pageerror', lambda e: fehler.append(str(e)))
    seite.goto(url+'/app')
    def api(pfad, daten, methode='POST'):
        seite.evaluate("""async([pfad,daten,method])=>{const r=await fetch('/api/'+pfad,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(daten)});
            if(!r.ok)throw Error(r.status+' '+await r.text())}""", [pfad, daten, methode])
    def put(pfad, text):
        api('gh/repos/lernhelfer/konto/contents/'+pfad, {'content':base64.b64encode(text.encode()).decode()}, 'PUT')
    api('registrieren', {'email':'fachart-probe@student.uibk.ac.at','passwort':'nur-lokales-testkonto','agb':True})
    api('pc', {})
    text = 'Hier steht ein Satz, der lang genug ist, damit er als lesbar gilt.'
    for f, d in {'Spanisch':'UE Week 1/a.pdf', 'Seminar':'PS Texte/a.pdf', 'Beratung':'Infos/a.pdf', 'Altklausuren':'Klausuren/2025.pdf', 'Statik':'VO Folien/1.pdf'}.items():
        put(f'faecher/{f}.json', json.dumps({'dateien':[{'datei':d, 'art':'folien', 'text':text}]}))
    api('automatik', {'an':True, 'aus':[]})
    with sqlite3.connect(Path(os.environ['BETA_DATEN'])/'lernhelfer.db', timeout=10) as d:  # was sonst die KI sagt
        h = lambda t: hashlib.sha256(t.encode()).hexdigest()
        d.executemany("insert into uni_urteil select id,?,?,? from konten where email='fachart-probe@student.uibk.ac.at'", [('Beratung','info',h('Infos/a.pdf'+h(text))), ('Altklausuren','sammlung',h('Klausuren/2025.pdf'+h(text)))])
    d.close()
    bilder = os.getenv('BETA_BILDER')
    seite.goto(url+'/app')
    seite.reload()  # das Konto liest die Seite erst beim Laden
    for f, satz in {'Spanisch':'Hier lernst du durch Mitmachen', 'Seminar':'zusammengefasst wird die Vorlesung dazu', 'Beratung':'Hier geht es um Organisatorisches', 'Altklausuren':'Hier liegen Aufgaben und Texte zum Nachschlagen'}.items():
        seite.goto(url+'/app#/'+f)
        expect(seite.locator('#ausgabe .fu-hinweis')).to_contain_text(satz)
        expect(seite.locator('#ausgabe').get_by_role('link', name='Unterlagen ansehen')).to_be_visible()
        expect(seite.locator('#ausgabe .fu-reiter')).not_to_contain_text('Lernzettel')
        assert seite.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if bilder: seite.screenshot(path=str(Path(bilder)/f'fachart-{f}.png'))
    # Startseite und Prüfung versprechen dort keine Ausgabe
    seite.goto(url+'/app#/')
    zeile = seite.locator('.vo-zeile').filter(has_text='Altklausuren')
    expect(zeile).to_contain_text('Hier findest du deine Unterlagen und Mitschriften.')
    expect(seite.locator('.vo-zeile').filter(has_text='Statik')).to_contain_text('Noch keine Wochenausgabe')
    if bilder: seite.screenshot(path=str(Path(bilder)/'fachart-start.png'), full_page=True)
    seite.goto(url+'/app#/pruefung/Altklausuren')
    expect(seite.locator('#pruefung')).to_contain_text('Ohne Wochenausgabe')
    if bilder: seite.screenshot(path=str(Path(bilder)/'fachart-pruefung.png'), full_page=True)
    # Umstellen und zurück, gemerkt am Server
    for f, knopf in {'Beratung':'Trotzdem Wochenausgaben', 'Seminar':'Wochenausgaben auch fürs PS'}.items():
        seite.goto(url+'/app#/'+f)
        expect(seite.locator('#ausgabe .fu-hinweis')).to_be_visible()
        mehr = seite.locator('#ausgabe .kopf-aktionen')
        mehr.get_by_role('button', name='Mehr').click()
        if bilder: seite.screenshot(path=str(Path(bilder)/f'fachart-{f}-menue.png'))
        mehr.get_by_role('button', name=knopf).click()
        expect(seite.locator('#ausgabe .fu-hinweis')).to_have_count(0)
        for _ in range(20):  # gespeichert wird nebenher
            if (weg := seite.evaluate("async f=>(await (await fetch('/api/mein-tag')).json()).grund[f]===undefined", f)): break
            seite.wait_for_timeout(100)
        assert weg, f
        if bilder: seite.screenshot(path=str(Path(bilder)/f'fachart-{f}-an.png'), full_page=True)
    seite.get_by_role('button', name='Wochenausgaben ausschalten').click()
    expect(seite.locator('#ausgabe .fu-hinweis')).to_contain_text('zusammengefasst wird die Vorlesung dazu')
    # Wer die Automatik einstellt, sieht nur Fächer, bei denen es etwas zu wählen gibt, und welche fehlen
    seite.goto(url+'/app#/einstellungen')
    ohne = seite.locator('#t-konto')
    expect(ohne).to_contain_text('Ohne Wochenausgabe:')
    expect(ohne).not_to_contain_text('Ohne Wochenausgabe: Altklausuren, Beratung')  # bis der neue Stand da ist, steht der alte
    ohne.get_by_text('Wochenausgaben automatisch').click()
    satz = ohne.get_by_text('Ohne Wochenausgabe:').inner_text()
    assert 'Seminar' in satz and 'Spanisch' in satz and 'Altklausuren' in satz and 'Statik' not in satz and 'Beratung' not in satz, satz
    if bilder:
        ohne.get_by_text('Ohne Wochenausgabe:').scroll_into_view_if_needed()
        seite.screenshot(path=str(Path(bilder)/'fachart-konto.png'))
        seite.get_by_role('switch', name='Dunkler Modus').click()
        seite.goto(url+'/app#/Altklausuren'); expect(seite.locator('#ausgabe .fu-hinweis')).to_be_visible()
        seite.set_viewport_size({'width':1260,'height':800}); seite.wait_for_timeout(300)
        seite.screenshot(path=str(Path(bilder)/'fachart-dunkel-breit.png'))
    assert not fehler, fehler
    kontext.close()
    print('Fachart ok')


def netz_pruefen(browser, url):
    """Begriffe in der Ausgabe antippen: wo unterstrichen wird, Zettel, Sprünge, „Passt nicht“, Tastatur, Handy. Punkte vom echten Server, Fäden fest."""
    kontext = browser.new_context(viewport={'width':1260,'height':910}, service_workers='block', reduced_motion='reduce')
    seite = kontext.new_page()
    seite.set_default_timeout(5000)
    fehler, weg, lage = [], [], {'laeuft':False, 'aus':False, 'auf':[('Mathe|grenzkosten (gk)','Mathe|ableitung','Grenzkosten sind die Ableitung der Kosten')]}
    seite.on('pageerror', lambda e: fehler.append(str(e)))
    def antwort(route):
        if lage['aus']:
            return route.abort()
        faden = lambda l: [dict(zip(('von','zu','weil'),f)) for f in l]
        route.fulfill(json=dict(punkte=punkte, laeuft=lage['laeuft'], auf=[] if lage['laeuft'] else faden(lage['auf'])+faden([(f'Mathe|folge {i}','Mathe|ableitung','braucht sie') for i in range(1,7)]),
                 paare=[] if lage['laeuft'] else faden([('Mathe|variable kosten','Mathe|grenzkosten (gk)','Alle gegen die letzte Einheit')])))
    begriffe = [{'begriff':b,'definition':d} for b, d in [('Ableitung','Die Änderungsrate'),('Grenzkosten (GK)','Kosten der <b>letzten</b> Einheit'),
        ('Variable Kosten','Kosten je Menge'),('Kosten','Verbrauch in Euro')]+[(f'Folge {i}',f'Nummer {i}') for i in range(1,7)]]
    def ausgabe(teile, liste):
        return ('## Zusammenfassung\n**Das Wichtigste**\n- Die Ableitung zählt.\n- Zweitens.\n- Drittens.\n\n'+teile
                +'\n\n```json\n'+json.dumps({'schlagzeile':'Kosten','begriffe':liste})+'\n```')
    dateien = {
        'faecher/Mathe.json': json.dumps({'dateien':[{'datei':'VO.pdf','art':'folien','text':'x'}]}),
        'lernseiten/Mathe/2026-10-05.md': ausgabe('### Anfang\nVorspann.\n\n### Ende\nHier steht die Ableitung.', begriffe[:1]),
        'lernseiten/Mathe/2026-10-12.md': ausgabe(r"""### Ableitung und Kosten
Mit [Ableitung](https://example.org), `Ableitung` und \(Ableitung\) fängt es an. Die Ableitungen zeigen die Grenzkosten; die Ableitung hilft. Die variablen Kosten und die Kostenrechnung, dazu Kosten.

#### Check: Was sind Grenzkosten?
Kosten der letzten Einheit.

### Zwei
Die GK sind die Ableitung der Kosten.""", begriffe)}
    seite.goto(url+'/app')
    seite.evaluate("""async dateien=>{const post=(p,b,m='POST')=>fetch('/api/'+p,{method:m,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'netz-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        for(const [p,content] of Object.entries(dateien)) await post('gh/repos/lernhelfer/konto/contents/'+p,{content},'PUT')}""",
        {p:base64.b64encode(t.encode()).decode() for p, t in dateien.items()})
    punkte = seite.evaluate("fetch('/api/netz').then(r=>r.json()).then(d=>d.punkte)")
    kontext.route('**/api/netz', antwort)
    kontext.route('**/api/netz/weg', lambda route: (weg.append(route.request.post_data_json), route.fulfill(json={}))[1])
    def oeffnen(tag='2026-10-12'):
        seite.goto(url+'/app#/Mathe/'+tag)
        seite.reload()
        expect(seite.locator('#ausgabe .lernteil').first).to_be_visible()
    oeffnen()
    worte = seite.locator('.lernteil .nz-wort')
    expect(worte.first).to_be_visible()
    # je Teil das erste Vorkommen, auch gebeugt und als Kürzel; nicht in Überschrift, Link, Code, Formel; „Kosten“ nie als Stück eines anderen Begriffs
    assert seite.locator('.lernteil').evaluate_all("l=>l.map(t=>[...t.querySelectorAll('.nz-wort')].map(w=>w.textContent))") == [
        ['Ableitungen','Grenzkosten','variablen Kosten','Kosten'],['GK','Ableitung','Kosten']]
    zettel = seite.locator('#fx-box')
    titel = zettel.get_by_role('heading', level=2)
    worte.nth(1).click()
    expect(titel).to_have_text('Grenzkosten (GK)')
    expect(zettel.locator('.nz-def')).to_have_text('Kosten der <b>letzten</b> Einheit')
    expect(zettel).to_contain_text('Nicht verwechseln mitVariable KostenAlle gegen die letzte Einheit')
    zettel.get_by_role('button', name='Ableitung', exact=True).click()
    expect(titel).to_have_text('Ableitung')
    expect(zettel.locator('summary')).to_have_text('4 weitere')
    zettel.get_by_role('button', name='Zurück zu Grenzkosten (GK)').click()
    expect(titel).to_have_text('Grenzkosten (GK)')
    zettel.get_by_role('button', name='Stimmt etwas nicht?').click()
    zettel.get_by_role('button', name='Ableitung passt nicht').click()
    expect(zettel.get_by_role('button', name='Ableitung', exact=True)).to_have_count(0)
    assert weg == [{'art':'auf','von':'Mathe|grenzkosten (gk)','zu':'Mathe|ableitung'}] and titel.text_content() == 'Grenzkosten (GK)', weg
    seite.keyboard.press('Escape')
    expect(zettel).to_have_count(0)
    assert seite.evaluate("document.activeElement.textContent") == 'Grenzkosten'
    seite.keyboard.press('Shift+Tab')
    seite.keyboard.press('Enter')
    expect(titel).to_have_text('Ableitung')
    # „Steht auch in“ öffnet die andere Ausgabe an der Stelle, auch wenn der Teil zugeklappt ist
    expect(zettel.get_by_role('link', name='Im Begriffsnetz ansehen')).to_have_attribute('href', '#/netz/Mathe/2026-10-12/Mathe%7Cableitung')
    zettel.get_by_role('link', name='05.10.').click()
    expect(seite.locator('.nz-da')).to_be_in_viewport()
    assert seite.locator('.nz-da').evaluate("e=>e.closest('.lernteil, .wichtig').className") == 'wichtig' and seite.url.endswith('2026-10-05')
    expect(zettel).to_have_count(0)
    # zweimal kurz hintereinander gezeichnet (langsames Gerät: einmal beim Öffnen, einmal sobald die Fächer da sind): Üben und die nächste Vorlesung stehen nur einmal da
    oeffnen()
    seite.evaluate("Promise.all([1,2].map(()=>ausgabeZeigen('Mathe','2026-10-12')))")
    assert seite.locator('#ausgabe .bl-weg').count() == seite.locator('#ausgabe .bl-ende').count() == 1
    # und der ältere Abruf kommt später an als der neuere: Er zeichnet nichts mehr darüber
    seite.evaluate("""async()=>{const echt=ausgabe;let n=0;ausgabe=async(...a)=>{const spaet=!n++,x=await echt(...a);if(spaet)await new Promise(r=>setTimeout(r,200));return x};
        try{await Promise.all([1,2].map(()=>ausgabeZeigen('Mathe','2026-10-12')))}finally{ausgabe=echt}}""")
    assert seite.locator('#ausgabe .bl-weg').count() == seite.locator('#ausgabe .bl-ende').count() == 1
    # scheitert der ältere Abruf erst danach, bleibt die fertige Vorlesung stehen
    seite.evaluate("""async()=>{const echt=ausgabe;let n=0;ausgabe=async(...a)=>{if(n++)return echt(...a);await new Promise(r=>setTimeout(r,200));throw new Error('Netz weg')};
        try{await Promise.all([1,2].map(()=>ausgabeZeigen('Mathe','2026-10-12')))}finally{ausgabe=echt}}""")
    assert seite.locator('#ausgabe .bl-weg').count() == 1
    # „Das Wichtigste“ ja, beim Abfragen nie
    expect(seite.locator('.kern .wichtig .nz-wort')).to_have_text(['Ableitung'])
    expect(seite.locator('.bl-probe .nz-wort')).to_have_count(0)
    seite.get_by_role('button', name='Diese Vorlesung üben').click()
    expect(seite.locator('.bl-training')).to_be_visible()
    seite.wait_for_timeout(100)
    expect(seite.locator('.bl-training .nz-wort')).to_have_count(0)
    # Fäden kommen nach, während der Zettel offen ist; am Handy liegt er unten und verdeckt das Wort nicht
    seite.set_viewport_size({'width':375,'height':780})
    lage['laeuft'] = True
    seite.clock.install()
    oeffnen()
    worte.nth(1).click()
    expect(zettel).to_contain_text('werden gerade gesucht')
    lage['aus'] = True  # kurz ohne Verbindung: Zettel und Begriffe bleiben, er fragt später noch einmal
    seite.clock.fast_forward(16000)
    seite.wait_for_timeout(200)
    seite.keyboard.press('Escape')
    expect(zettel).to_have_count(0)
    worte.nth(1).click()
    expect(zettel).to_contain_text('werden gerade gesucht')
    lage.update(aus=False, laeuft=False)
    seite.clock.fast_forward(16000)
    expect(zettel).to_contain_text('Baut auf')
    wort, box = worte.nth(1).bounding_box(), zettel.bounding_box()
    assert wort['y']+wort['height'] < box['y'] and box['y']+box['height'] < 780-58, (wort, box)
    assert seite.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    # ohne Netz bleibt die Ausgabe eine normale Ausgabe
    lage['aus'] = True
    oeffnen()
    seite.wait_for_timeout(200)
    expect(seite.locator('.nz-wort')).to_have_count(0)
    seite.goto(url+'/app#/changelog')
    expect(seite.locator('#changelog')).to_contain_text('Begriffe antippen')
    assert not fehler, fehler
    kontext.close()
    print('Begriffsnetz ok')


def netzseite_pruefen(browser, url):
    """Seite „Begriffsnetz“: Karte zuerst, Lernweg gemerkt, Ausgabe und Semester, Lernstand, Zettel, „Passt nicht“, Zurück, Tastatur, Handy, Nachladen."""
    kontext = browser.new_context(viewport={'width':1400,'height':910}, service_workers='block', reduced_motion='reduce')
    seite = kontext.new_page()
    seite.set_default_timeout(5000)
    fehler, weg, lage = [], [], {'aus':False, 'laeuft':False}
    seite.on('pageerror', lambda e: fehler.append(str(e)))
    alt = ['Steigung','Ableitung','Grenzwert']
    neu = ['Partielle Ableitung','Hesse-Matrix','Matrix','<b>Rang</b>','Totales Differential','Einsam']
    faden = [('Partielle Ableitung','Ableitung'),('Ableitung','Steigung'),('Hesse-Matrix','Partielle Ableitung'),('Hesse-Matrix','Matrix'),('<b>Rang</b>','Matrix'),('Totales Differential','Partielle Ableitung')]
    kennung = lambda b, f='Mathe': f'{f}|{b.lower()}'
    faeden = [dict(von=kennung(v),zu=kennung(z),weil='braucht es') for v, z in faden]+[dict(von=kennung('Elastizität','VWL'),zu=kennung('Ableitung'),weil='ist eine')]
    def ausgabe(liste):
        return ('## Zusammenfassung\n### Anfang\nText.\n\n```json\n'+json.dumps({'schlagzeile':'S','begriffe':[{'begriff':b,'definition':'Was '+b+' heißt'} for b in liste]})+'\n```')
    dateien = {'faecher/Mathe.json': json.dumps({'dateien':[{'datei':'VO.pdf','art':'folien','text':'x'}]}), 'faecher/VWL.json': json.dumps({'dateien':[{'datei':'VO.pdf','art':'folien','text':'x'}]}),
        'lernseiten/Mathe/2026-10-05.md': ausgabe(alt), 'lernseiten/Mathe/2026-10-12.md': ausgabe(neu), 'lernseiten/VWL/2026-10-13.md': ausgabe(['Elastizität','Matrix']),
        'karten.json': json.dumps({'karten':{kennung('Ableitung'):dict(f='Mathe',b='Ableitung',d='x',datum='2026-10-05',box=3,faellig='2030-01-01',t=1),
            kennung('Steigung'):dict(f='Mathe',b='Steigung',d='x',datum='2026-10-05',box=1,faellig='2026-10-06',t=1791288000000)},'gelesen':{}})}  # „Nochmal“ am 06.10.
    seite.goto(url+'/app')
    seite.evaluate("""async dateien=>{const post=(p,b,m='POST')=>fetch('/api/'+p,{method:m,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'netzseite@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        for(const [p,content] of Object.entries(dateien)) await post('gh/repos/lernhelfer/konto/contents/'+p,{content},'PUT')}""",
        {p:base64.b64encode(t.encode()).decode() for p, t in dateien.items()})
    punkte = seite.evaluate("fetch('/api/netz').then(r=>r.json()).then(d=>d.punkte)")
    kontext.route('**/api/netz', lambda route: route.abort() if lage['aus'] else route.fulfill(json=dict(punkte=punkte, laeuft=lage['laeuft'], offen=0, auf=[] if lage['laeuft'] else faeden,
        paare=[] if lage['laeuft'] else [dict(von=kennung('Hesse-Matrix'),zu=kennung('<b>Rang</b>'),weil='beides Matrix')])))
    kontext.route('**/api/netz/weg', lambda route: (weg.append(route.request.post_data_json), route.fulfill(json={}))[1])
    netz = seite.locator('#netz')
    titel, zettel = netz.locator('.ne-zettel h2'), seite.locator('#fx-box')
    punkt = lambda b, f='Mathe': netz.locator(f'circle[data-nz="{kennung(b, f)}"]')
    gedrueckt = lambda: netz.locator('[aria-pressed=true]').all_text_contents()
    lagen = lambda: netz.locator('circle').evaluate_all("l=>l.map(c=>[c.dataset.nz,c.getAttribute('cx'),c.getAttribute('cy')])")
    # vom Lexikon der Ausgabe aus: Karte ist Standard, gewählt ist der Begriff mit dem längsten Weg davor
    seite.goto(url+'/app#/Mathe/2026-10-12')
    seite.reload()
    seite.locator('#ausgabe .abschnitte').get_by_role('link', name='Begriffsnetz').click()
    expect(titel).to_have_text('Hesse-Matrix')
    assert gedrueckt() == ['Karte','Eine Ausgabe'], gedrueckt()
    assert sorted(x[0] for x in lagen()) == sorted(kennung(b) for b in neu+['Ableitung','Steigung']), lagen()  # wenige Begriffe: auch die Stufe davor, nichts Fremdes
    expect(netz.locator('.ne-faden.an')).to_have_count(4)
    expect(netz.locator('.ne-spitze.an').first).to_be_visible()
    expect(netz.locator('.ne-faden.paar')).to_have_count(1)
    expect(netz.locator('text').filter(has_text='<b>Rang</b>')).to_have_count(1)
    assert [punkt(b).get_attribute('class').split()[0] for b in ('Ableitung','Steigung','Matrix')] == ['voll','leer','leer']
    erstes = lagen()
    # antippen: Zettel und Weg wechseln, das Bild bleibt liegen; Verweis im Zettel, „Zurück“ führt wieder her
    punkt('Totales Differential').click()
    expect(titel).to_have_text('Totales Differential')
    expect(netz.locator('.ne-faden.an')).to_have_count(3)
    netz.get_by_role('button', name='Partielle Ableitung', exact=True).click()
    expect(titel).to_have_text('Partielle Ableitung')
    expect(titel).to_be_focused()
    assert lagen() == erstes
    seite.go_back()
    expect(titel).to_have_text('Totales Differential')
    # Tastatur: Pfeile gehen von Punkt zu Punkt, Eingabe wählt
    punkt('Totales Differential').focus()
    for taste in ('ArrowLeft','ArrowRight','ArrowUp','ArrowDown'):
        seite.keyboard.press(taste)
    ziel = seite.evaluate('document.activeElement.dataset.nz')
    seite.keyboard.press('Enter')
    expect(titel).to_have_text(next(p['begriff'] for p in punkte if p['id'] == ziel))
    expect(netz.locator('circle[tabindex="0"]')).to_have_count(1)
    # Begriff aus einer anderen Ausgabe, der hier nicht steht: Sie geht auf
    seite.goto(url+'/app#/netz/VWL/2026-10-13')
    expect(titel).to_have_text('Elastizität')
    netz.get_by_role('button', name='Ableitung', exact=True).click()
    expect(titel).to_have_text('Ableitung')
    netz.get_by_role('button', name='Partielle Ableitung', exact=True).click()
    expect(netz.get_by_label('Ausgabe wählen')).to_have_value('Mathe/2026-10-12')
    # Lernweg: Grundlagen stehen links, die Wahl bleibt nach dem Neuladen
    netz.get_by_role('button', name='Lernweg').click()
    expect(netz.get_by_role('button', name='Lernweg')).to_be_focused()
    expect(netz.locator('.ne-achse')).to_be_visible()
    x = {b: float(punkt(b).get_attribute('cx')) for b in ('Steigung','Ableitung','Partielle Ableitung','Hesse-Matrix')}
    assert x['Steigung'] < x['Ableitung'] < x['Partielle Ableitung'] < x['Hesse-Matrix'], x
    expect(netz.locator('.ne-ohne')).to_have_text('Ohne Verbindung: Einsam')
    seite.reload()
    expect(netz.locator('.ne-achse')).to_be_visible()
    netz.get_by_role('button', name='Ganzes Semester').click()
    expect(netz.locator('.ne-faecher [aria-current]')).to_have_text('Mathe')
    expect(netz.locator('.ne-achse')).to_be_visible()
    # Ganzes Semester als Karte: alle Begriffe, gleicher Name in zwei Fächern bleibt zweierlei
    netz.get_by_role('button', name='Karte').click()
    expect(netz.locator('circle')).to_have_count(11)
    expect(netz.locator('header .meta')).to_have_text('11 Begriffe aus 2 Fächern, 1 davon gewusst')
    semester = lagen()
    seite.reload()
    expect(netz.locator('circle')).to_have_count(11)
    assert lagen() == semester  # gleiche Daten, gleiches Bild
    punkt('Matrix','VWL').click()
    expect(zettel.locator('.nz-def')).to_have_text('Was Matrix heißt')
    expect(zettel.get_by_role('link', name='VWL')).to_have_count(1)
    seite.keyboard.press('Escape')
    expect(zettel).to_have_count(0)
    expect(netz.locator('svg.waehlt')).to_have_count(0)
    punkt('Hesse-Matrix').click()
    zettel.get_by_role('link', name='Näher ansehen').click()
    expect(titel).to_have_text('Hesse-Matrix')
    expect(zettel).to_have_count(0)
    # Begriff finden: ein Stück des Namens genügt, auch vom ganzen Semester aus
    finden = netz.get_by_role('combobox', name='Begriff finden')
    finden.fill('partiell')
    finden.press('Enter')
    expect(titel).to_have_text('Partielle Ableitung')
    netz.get_by_role('button', name='Ganzes Semester').click()
    assert set(netz.locator('#ne-alle option').evaluate_all("l=>l.map(o=>o.value)")) >= {'Matrix (Mathe)','Matrix (VWL)','Hesse-Matrix'}
    finden.fill('gibtesnicht')
    finden.press('Enter')
    expect(netz.locator('.ne-funde')).to_have_text('Kein Begriff heißt „gibtesnicht“.')
    expect(finden).to_have_value('gibtesnicht')
    finden.fill('matrix')
    finden.press('Enter')
    expect(netz.locator('.ne-funde button')).to_have_text(['Matrix (Mathe)','Matrix (VWL)'])
    netz.get_by_role('button', name='Matrix (VWL)', exact=True).click()
    expect(titel).to_have_text('Matrix')
    netz.get_by_role('button', name='Ganzes Semester').click()
    expect(netz.locator('circle')).to_have_count(11)
    # Der Name unter einem Punkt meint seinen Begriff, auch wo er über einem fremden Punkt liegt
    seite.evaluate("""([a,b])=>{const r=document.querySelector(`#netz circle[data-nz="${CSS.escape(b)}"]`).getBoundingClientRect();
        document.querySelector(`#netz text[data-nz="${CSS.escape(a)}"]`).dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.x+r.width/2,clientY:r.y+r.height/2}))}""", [kennung('Partielle Ableitung'), kennung('Matrix')])
    expect(zettel.locator('.nz-def')).to_have_text('Was Partielle Ableitung heißt')
    seite.keyboard.press('Escape')
    finden.fill('Hesse-Matrix')
    finden.press('Enter')
    expect(titel).to_have_text('Hesse-Matrix')
    for ungenau in ('Einsame Insel', 'insam'):  # passt nur zum Teil: fragen statt springen
        finden.fill(ungenau)
        finden.press('Enter')
        expect(netz.locator('.ne-funde button')).to_have_text(['Einsam'])
        expect(titel).to_have_text('Hesse-Matrix')
    finden.fill('Partjelle')  # vertippt auch
    finden.press('Enter')
    expect(netz.locator('.ne-funde')).to_contain_text('Meinst du')
    expect(titel).to_have_text('Hesse-Matrix')
    netz.locator('.ne-funde').get_by_role('button', name='Partielle Ableitung').click()
    expect(titel).to_have_text('Partielle Ableitung')
    expect(netz.locator('.ne-funde')).to_have_text('')
    finden.fill('Hesse-Matrix')
    finden.press('Enter')
    expect(titel).to_have_text('Hesse-Matrix')
    # „Passt nicht“ nimmt den Faden weg, die Punkte bleiben
    erstes = lagen()
    netz.get_by_role('button', name='Stimmt etwas nicht?').click()
    netz.get_by_role('button', name='Matrix passt nicht', exact=True).click()
    expect(netz.locator('.ne-faden.an')).to_have_count(3)
    assert weg == [{'art':'auf','von':kennung('Hesse-Matrix'),'zu':kennung('Matrix')}] and lagen() == erstes, weg
    # Handy: Umgebung und Zettel untereinander, Lernweg als Treppe, nichts ragt hinaus
    seite.set_viewport_size({'width':360,'height':740})
    seite.reload()
    for art, da in (('Karte','svg circle'),('Lernweg','.ne-treppe li')):
        netz.get_by_role('button', name=art).click()
        expect(netz.locator(da).first).to_be_visible()
        assert seite.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    expect(netz.locator('.ne-treppe > li > button')).to_have_text(['Steigung','Ableitung','Partielle Ableitung','Hesse-Matrix'])
    netz.locator('.ne-treppe').get_by_role('button', name='Ableitung', exact=True).click()
    expect(titel).to_have_text('Ableitung')
    netz.get_by_role('button', name='Karte').click()
    # Handy, ganzes Semester: Der Zettel liegt unten und verdeckt den angetippten Punkt nicht
    netz.get_by_role('button', name='Semester').click()
    expect(netz.locator('circle')).to_have_count(11)
    unten = max(netz.locator('circle').evaluate_all("l=>l.map(c=>[c.getBoundingClientRect().bottom+scrollY,c.dataset.nz])"))[1]
    seite.evaluate("id=>[...document.querySelectorAll('#netz circle')].find(c=>c.dataset.nz===id).scrollIntoView({block:'end'})", unten)
    netz.locator(f'circle[data-nz="{unten}"]').dispatch_event('click')
    expect(zettel).to_be_visible()
    seite.wait_for_timeout(300)
    r, box = netz.locator(f'circle[data-nz="{unten}"]').bounding_box(), zettel.bounding_box()
    assert r['y']+r['height'] <= box['y'], (r, box)
    seite.keyboard.press('Escape')
    # Fäden kommen nach, ohne neu zu laden; ohne Verbindung hilft ein Knopf
    lage['laeuft'] = True
    seite.clock.install()
    seite.goto(url+'/app#/netz')
    seite.reload()
    expect(netz.get_by_role('status')).to_contain_text('werden gerade gesucht')
    expect(netz.locator('.ne-faden')).to_have_count(0)
    lage['laeuft'] = False
    seite.clock.fast_forward(16000)
    expect(netz.locator('.ne-faden')).to_have_count(7)
    expect(netz.get_by_role('status')).to_have_count(0)
    lage['aus'] = True
    seite.reload()
    expect(netz.get_by_role('button', name='Erneut versuchen')).to_be_visible()
    lage['aus'] = False
    netz.get_by_role('button', name='Erneut versuchen').click()
    expect(netz.locator('circle')).to_have_count(11)
    assert not fehler, fehler
    kontext.close()
    print('Begriffsnetz-Seite ok')


def suche_pruefen(browser, url):
    """Suchen und erklären: ein Feld für Begriff, Frage und Video. Nichts geht ungefragt an die KI, nichts Bezahltes geht verloren."""
    kontext = browser.new_context(viewport={'width':1260,'height':910}, service_workers='block', reduced_motion='reduce')
    seite = kontext.new_page()
    seite.set_default_timeout(5000)
    fehler, ki, antworten, wartend = [], [], [], []
    seite.on('pageerror', lambda e: fehler.append(str(e)))
    seite.on('dialog', lambda d: d.accept())
    def strom(text, ende='stop'):
        teile = [text[i:i+40] for i in range(0, len(text), 40)]
        return ''.join('data: '+json.dumps({'choices':[{'delta':{'content':t}}]})+'\n\n' for t in teile)+('data: '+json.dumps({'choices':[{'delta':{}, 'finish_reason':ende}], 'usage':{'cost':.01}})+'\n\ndata: [DONE]\n\n' if ende else 'data: '+json.dumps({'error':{'message':'Verbindung weg'}})+'\n\n')
    def antwort(route):
        ki.append(route.request.post_data_json)
        a = antworten.pop(0)
        if a == 'warten': return wartend.append(route)
        route.fulfill(**a)
    ok = lambda text, **k: dict(status=200, content_type='text/event-stream', body=strom(text, **k))
    kontext.route('**/api/ki', antwort)
    kontext.route(re.compile(r'youtube(-nocookie)?\.com'), lambda r: r.fulfill(json={'title':'Elastizität in 5 Minuten'}) if 'oembed' in r.request.url else r.fulfill(body='<p>Video</p>', content_type='text/html'))
    ausgabe = lambda teile, liste: '## Zusammenfassung\n**Das Wichtigste**\n- Eins.\n- Zwei.\n- Drei.\n\n'+teile+'\n\n```json\n'+json.dumps({'schlagzeile':'Woche','begriffe':[{'begriff':b,'definition':d} for b, d in liste]})+'\n```'
    grenz = ('Grenzkosten (GK)', 'Kosten der letzten Einheit, \\(K\'(x)\\)')
    dateien = {'faecher/VWL.json': json.dumps({'dateien':[{'datei':'Kapitel 7.pdf','art':'folien','text':'[Seite 3]\nDas Giffen-Paradoxon beschreibt steigende Nachfrage bei steigendem Preis.'}]}), 'faecher/Mathe.json': json.dumps({'dateien':[]}),
        'lernseiten/VWL/2026-10-05.md': ausgabe('### Elastizität messen\nDie Elastizität ist \\(\\varepsilon=\\frac{dx}{dp}\\cdot\\frac{p}{x}\\) und zeigt die Reaktion.\n\n### Märkte im Vergleich\nAuf jedem Markt treffen sich Käufer.', [grenz, ('Elastizität','Prozentuale Reaktion')]),
        'lernseiten/VWL/2026-10-12.md': ausgabe('### Kosten\nHier stehen die Grenzkosten noch einmal.\n\n#### Check: Was steigt?\nDie Geheimantwort.', [grenz, ('Kosten','Verbrauch in Euro'), ('Mathe-Angst','Furcht vor Zahlen')]),
        'lernseiten/Mathe/2026-10-06.md': ausgabe('### Ableitung\nDie Ableitung ist die Steigung. Keine Angst davor.', [('Ableitung','Die Änderungsrate'), ('Elastizität','Relative Ableitung')])}
    s, feld, los = seite.locator('#suche'), seite.locator('#su-feld'), seite.locator('#suche .su-los')
    # Ohne Konto: Das Feld ist echt, und die Frage steht nach dem Registrieren noch da
    seite.goto(url+'/app#/suche')
    expect(feld).to_be_visible()
    expect(s).to_contain_text('So sieht eine Erklärung aus')
    feld.fill('Was ist Inflation?')
    expect(seite).to_have_url(re.compile('Inflation'))
    expect(s).to_contain_text('Dafür brauchst du ein Konto')
    los.click()
    expect(seite.locator('#einstellungen input[name=email]').first).to_be_visible()
    assert seite.url.endswith('#/registrieren') and 'Inflation' in seite.evaluate('GAST_HIN') and not ki
    seite.goto(url+'/app')
    seite.evaluate("""async dateien=>{const post=(p,b,m='POST')=>fetch('/api/'+p,{method:m,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'suche-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        for(const [p,content] of Object.entries(dateien)) await post('gh/repos/lernhelfer/konto/contents/'+p,{content},'PUT')}""",
        {p:base64.b64encode(t.encode()).decode() for p, t in dateien.items()})
    def oeffnen(weg='suche'):
        seite.goto(url+'/app#/'+weg)
        seite.reload()
    # Die Adressen der zwei früheren Seiten führen hierher, das Feld ist am Computer gleich bereit
    for alt in ('thema', 'video'):
        oeffnen(alt)
        expect(feld).to_be_focused()
        assert seite.url.endswith('#/suche'), seite.url
    seite.evaluate("location.hash='#/thema'")
    expect(seite).to_have_url(re.compile('#/suche$'))
    seite.wait_for_timeout(100)
    expect(seite.locator('#status')).to_have_text('')  # ein altes Lesezeichen ist kein Fehler
    for weg in ('thema', 'video'):
        oeffnen(weg+'/gibtesnicht')
        expect(seite.locator('#'+weg)).to_contain_text('gibt es nicht mehr')
        seite.locator('#'+weg).get_by_role('link', name='Suchen und erklären').click()
        expect(feld).to_be_visible()
    oeffnen('suche/50%')
    expect(feld).to_have_value('50%')
    oeffnen('suche/50% M%C3%A4rkte')
    expect(feld).to_have_value('50% Märkte')
    # Die Suche ist offen, bevor die Fächer da sind: Auch deren ältere Ausgaben kommen noch
    halt = []
    merke = lambda r: halt.append(r)
    seite.route('**/contents/videos', merke)
    oeffnen('suche/Quallen')
    while seite.evaluate('fachLaden') or not halt: seite.wait_for_timeout(20)
    seite.wait_for_timeout(300)
    expect(s).to_contain_text('steht nichts zu')
    feld.fill('grenzkosten')
    feld.press('Enter')
    expect(s.locator('.su-begriff a').first).to_be_focused()
    seite.evaluate('sucheNeu()')  # das Laden wird fertig, während man auf dem Treffer steht
    expect(s.locator('.su-begriff a').first).to_be_focused()
    s.locator('.such-liste a').first.focus()  # derselbe Weg, aber eine andere Stelle
    seite.evaluate('sucheNeu()')
    expect(s.locator('.such-liste a').first).to_be_focused()
    feld.fill('Quallen')
    seite.route('**/lernseiten/Bio/*', lambda r: r.fulfill(body=ausgabe('### Meerestiere\nHier schweben Quallen.', [])))
    seite.evaluate("()=>{R.Bio={ausgaben:[{datum:'2026-10-05'}],cache:{},quelle:null,druckt:false,fehler:''}}")  # wie ein Fach, das gerade erst ankommt
    halt.pop().continue_()
    seite.unroute('**/contents/videos', merke)
    expect(s.locator('.such-liste')).to_contain_text('Meerestiere')
    oeffnen()
    # Begriff: steht als Karte da, mit jeder Ausgabe, und führt genau an die Stelle
    seite.evaluate("()=>{window.NEU=0;const e=history.replaceState.bind(history);history.replaceState=(...a)=>{NEU++;return e(...a)}}")
    feld.press_sequentially('grenzkosten', delay=15)
    karte = s.locator('.su-begriff')
    expect(karte.locator('h2')).to_have_text('Grenzkosten (GK)')
    expect(karte.locator('math, .katex').first).to_be_visible()
    expect(karte.locator('.meta a')).to_have_text(['12. Oktober','5. Oktober','Im Begriffsnetz ansehen'])
    expect(seite).to_have_url(re.compile('#/suche/grenzkosten$'))
    assert seite.evaluate('NEU') <= 2  # Safari wirft nach 100 Änderungen in 30 Sekunden
    karte.get_by_role('link', name='12. Oktober').click()
    expect(seite.locator('#ausgabe .nz-da')).to_be_in_viewport()
    seite.go_back()
    expect(feld).to_have_value('grenzkosten')
    # Gleicher Name in zwei Fächern: beide. Auszug mit gesetzter Formel statt rohem LaTeX, die Antwort der Check-Frage bleibt geheim
    feld.fill('Elastizitäten')
    expect(karte).to_have_count(2)
    expect(s.locator('.such-liste')).to_contain_text('Elastizität messen')
    expect(s.locator('.such-liste .fo-auszug math, .such-liste .fo-auszug .katex').first).to_be_visible()
    assert '\\' not in s.inner_text(), s.inner_text()
    feld.fill('Geheimantwort')
    expect(s).to_contain_text('steht nichts zu „Geheimantwort“')
    # Fach dazu, vertippt, und was nur nebenbei vorkommt
    feld.fill('Elastizität Mathe')
    expect(karte).to_have_count(1)
    expect(karte).to_contain_text('Relative Ableitung')
    feld.fill('Mathe-Angst')  # ein Begriff, auch wenn ein Fach Mathe heißt
    expect(karte).to_contain_text('Furcht vor Zahlen')
    feld.fill('Elastizitet')
    expect(s.locator('.su-statt')).to_contain_text('Das passt zu „Elastizität“')
    expect(s.locator('p.sr')).to_contain_text('Das passt zu „Elastizität“')
    expect(karte).to_have_count(2)
    feld.fill('a')
    expect(s.locator('.su-liste > *')).to_have_count(0)
    expect(los).to_have_count(0)
    # Enter bei einem Wort springt auf den ersten Treffer, der nächste öffnet ihn. Ohne Treffer springt es auf den Knopf, aber fragt die KI nicht
    feld.fill('markt')
    expect(s.locator('.such-liste a')).to_have_text(['Märkte im Vergleich'])
    feld.press('Enter')
    expect(s.locator('.such-liste a')).to_be_focused()
    seite.keyboard.press('Enter')
    expect(seite.locator('#ausgabe .lernteil').first).to_be_visible()
    oeffnen('suche/markt')
    k = s.locator('.such-liste .meta').bounding_box()
    seite.mouse.click(k['x']+5, k['y']+5)  # die ganze Zeile führt hin
    expect(seite.locator('#ausgabe .lernteil').first).to_be_visible()
    seite.route('**/api/original/wo', lambda r: r.fulfill(json={'dateien':[{'fach':'VWL','datei':'Folien/Kapitel 7.pdf','hash':'a'*64}]}))
    oeffnen()
    feld.fill('quaxibus')
    feld.press('Enter')
    expect(los).to_be_focused()
    # Nicht in den Ausgaben, aber in den Folien
    feld.fill('Giffen')
    expect(s.locator('.such-liste')).to_contain_text('Kapitel 7, Seite 3')
    feld.press('Enter')
    expect(s.get_by_role('button', name='Kapitel 7, Seite 3')).to_be_focused()
    s.get_by_role('button', name='Kapitel 7, Seite 3').click()
    expect(seite.locator('.folie-gross')).to_contain_text('Folie 3')
    seite.keyboard.press('Escape')
    expect(seite.locator('.folie-gross')).to_be_hidden()
    assert not ki, ki
    # Ein Regler steht dort, wo die Zahl darüber es sagt
    assert seite.evaluate("themaDiagramm({typ:'bild',kurven:[{f:'a*x'}],parameter:[{name:'a',von:.5,bis:3,start:1,schritt:.5}]}).querySelector('input').value") == '1'
    # Eine Frage: Enter fragt. Der Knopf daneben sagt, was passiert
    bausteine = ['{"typ":"meta","titel":"Was Inflation ist"}','{"typ":"kern","text":"Geld verliert an Wert."}','{"typ":"text","md":"Mehr dazu."}']
    antworten += [ok('\n\n   \n'), ok('\n'.join(bausteine))]  # nur nachgedacht, nichts geschrieben: fragt von selbst noch einmal
    feld.fill('Was ist Inflation?')
    expect(los).to_have_text('Erklär’s mir')
    feld.press('Enter')
    t = seite.locator('#thema')
    expect(t.locator('h1')).to_have_text('Was Inflation ist')
    expect(t).to_contain_text('Geld verliert an Wert.')
    # Was die KI erklärt, lässt sich melden, mit Frage und Antwort im Bericht
    t.get_by_role('button', name='Stimmt etwas nicht?').click()
    expect(seite.locator('#meldung')).to_contain_text('Geld verliert an Wert.')
    seite.keyboard.press('Escape')
    assert len(ki) == 2 and ki[0] == ki[1] and 'Was ist Inflation?' in ki[0]['messages'][1]['content']
    t.get_by_role('link', name='Suchen und erklären').click()
    expect(feld).to_have_value('')
    expect(s.locator('.t-liste')).to_contain_text('Was Inflation ist')
    # Abgebrochen: Das Bezahlte bleibt, ein Knopf schreibt nur den Rest
    antworten.append(ok('\n'.join(bausteine[:2])+'\n{"typ":"te', ende=None))
    feld.fill('Warum steigen Preise?')
    los.click()
    expect(t.locator('.fehlertext')).to_contain_text('ist gespeichert')
    seite.reload()
    antworten.append(ok('\n'.join([bausteine[0],'{"typ":"kern","text":"Zweiter Kern"}','{"typ":"text","md":"Der Rest."}'])))
    t.get_by_role('button', name='Fertig erklären').click()
    expect(t).to_contain_text('Der Rest.')
    expect(t.get_by_role('button', name='Fertig erklären')).to_have_count(0)
    expect(t).not_to_contain_text('Zweiter Kern')
    assert 'brach mittendrin ab' in ki[-1]['messages'][1]['content'] and t.locator('#t-runden > *').count() == 1
    # Weg und wieder her, während etwas entsteht: Es ist noch da und geht nicht mit dem alten Stand verloren
    antworten.append('warten')
    t.get_by_role('textbox', name='Rückfrage').fill('Und dann?')
    t.get_by_role('button', name='Fragen', exact=True).click()
    while not wartend: seite.wait_for_timeout(20)
    hier = seite.evaluate('location.hash')
    assert seite.evaluate('THEMA.job.runde.offen') and t.get_by_role('button', name='Fertig erklären').count() == 0  # wer jetzt schließt, kann später den Rest holen
    anderes = seite.evaluate("()=>'#/thema/'+THEMEN_D.daten.themen.find(x=>!location.hash.endsWith(x.id)).id")
    seite.evaluate("a=>{location.hash=a}", anderes)
    expect(t).to_contain_text('Mehr dazu.')
    seite.evaluate("a=>{location.hash=a}", hier)
    expect(t.locator('.t-zeichnet')).to_be_visible()
    # Das Konto antwortet gerade nicht: Die fertige Antwort steht da, und ein Knopf sichert sie nach
    zu = lambda r: r.fulfill(status=502, body='') if r.request.method == 'PUT' else r.continue_()
    seite.route('**/contents/themen/**', zu)
    wartend.pop().fulfill(**ok('{"typ":"text","md":"Dann steigen die Zinsen."}'))
    expect(t).to_contain_text('Dann steigen die Zinsen.')
    expect(t.locator('.fehlertext')).to_contain_text('noch nicht gespeichert')
    seite.evaluate("a=>{location.hash=a}", anderes)
    expect(t).to_contain_text('Mehr dazu.')
    seite.evaluate("a=>{location.hash=a}", hier)
    expect(t).to_contain_text('Dann steigen die Zinsen.')
    antworten.append(dict(status=500, json={'error':{'message':'Kurz weg'}}))
    t.get_by_role('textbox', name='Rückfrage').fill('Und noch etwas?')
    t.get_by_role('button', name='Fragen', exact=True).click()
    expect(t.locator('.fehlertext')).to_contain_text('Kurz weg')
    expect(t.get_by_role('button', name='Nochmal speichern')).to_be_visible()
    # Auch wer erst etwas anderes fragt, findet sie wieder. Eine Seite, die spät lädt, drängt sich nicht dazwischen
    spaet = []
    halten = lambda r: spaet.append(r)
    seite.route('**/contents/'+anderes[2:].replace('thema/','themen/')+'.json', halten)
    seite.evaluate("a=>{location.hash=a}", anderes)
    while not spaet: seite.wait_for_timeout(20)
    seite.evaluate("location.hash='#/suche'")
    antworten.append('warten')
    feld.fill('Was ist Geldpolitik?')
    los.click()
    expect(t.locator('.t-zeichnet')).to_be_visible()
    while not wartend: seite.wait_for_timeout(20)
    spaet.pop().continue_()
    seite.unroute('**/contents/'+anderes[2:].replace('thema/','themen/')+'.json', halten)
    seite.wait_for_timeout(150)
    wartend.pop().fulfill(**ok('{"typ":"meta","titel":"Geldpolitik"}\n{"typ":"kern","text":"Die Zentralbank lenkt."}\n{"typ":"text","md":"So wirkt es."}'))
    expect(t).to_contain_text('Die Zentralbank lenkt.')
    expect(t.locator('.t-zeichnet')).to_have_count(0)
    seite.evaluate("location.hash='#/suche'")
    expect(s.locator('.t-liste')).to_contain_text('Geldpolitik')  # nirgends gespeichert und trotzdem da
    seite.evaluate("a=>{location.hash=a}", hier)
    expect(t).to_contain_text('Dann steigen die Zinsen.')
    seite.unroute('**/contents/themen/**', zu)
    n = len(ki)
    # Gespeichert, aber die Antwort ging unterwegs verloren: Der nächste Versuch erkennt die eigene Fassung
    seite.evaluate("()=>{const f=window.fetch;window.fetch=async(...a)=>{const r=await f(...a);if(a[1]?.method!=='PUT')return r;window.fetch=f;throw new TypeError('Failed to fetch')}}")
    t.get_by_role('button', name='Nochmal speichern').click()
    expect(seite.locator('#status')).not_to_be_empty()
    t.get_by_role('button', name='Nochmal speichern').click()
    expect(t.get_by_role('button', name='Nochmal speichern')).to_have_count(0)
    # Ein anderes Gerät war schneller: Runden und Antworten beider bleiben, auch in der Liste. Wurde es dort gelöscht, ist das Bezahlte trotzdem gesichert
    assert seite.evaluate("""async()=>{const t=THEMA.offen, p=`themen/${t.id}.json`, put=(p,x,sha)=>gh(p,{method:'PUT',roh:false,body:{message:'x',content:base64(JSON.stringify(x)),sha}}), x=structuredClone(t);
        x.runden.splice(1,1,{...structuredClone(x.runden[0]),frage:'Vom Handy'}); x.runden[0].bloecke[0].gewaehlt=1;
        const liste=await gh('themen.json',{roh:false}), l=JSON.parse(ausBase64(liste.content)), weg=l.themen.find(x=>x.id!==t.id).id;
        l.themen=[{id:'handy',titel:'Handythema',datum:'2026-10-01',kern:''},...l.themen.filter(x=>x.id!==weg)];
        await put(p,x,(await gh(p,{roh:false})).sha); await put('themen.json',l,liste.sha);
        t.runden[1].bloecke[0].wahl=[2]; await themaSichern(t);
        const d=JSON.parse(await gh(p)), n=JSON.parse(await gh('themen.json')).themen;
        await gh(p,{method:'DELETE',roh:false,body:{message:'x',sha:THEMA.sha[t.id]}}); await themaSichern(t);
        return [d.runden.map(r=>r.frage).slice(1), d.runden[0].bloecke[0].gewaehlt, d.runden[2].bloecke[0].wahl, n.some(x=>x.id==='handy'), n.some(x=>x.id===weg), n.filter(x=>x.id===t.id).length, THEMA.ungesichert.has(t.id), !!await gh(p), THEMA.umbau.length]}""") == [['Vom Handy','Und dann?'], 1, [2], True, False, 1, False, True, 0]
    expect(t).to_contain_text('Vom Handy')
    # Gelöscht bleibt gelöscht, auch wenn gerade noch eine Antwort aufs Speichern wartet
    weg = seite.evaluate("""async()=>{const t={id:'2026-01-01-weg',titel:'Weg',datum:'2026-01-01',runden:[{frage:'x',bloecke:[{typ:'kern',text:'x'}]}]}; await themaSichern(t); themaSpaeter(t);
        const echt=window.fetch; window.fetch=async(...a)=>{const r=await echt(...a); if(a[1]?.method==='DELETE') await new Promise(r=>setTimeout(r,1800)); return r}; const h=location.hash; await themaWeg(t); window.fetch=echt; location.hash=h;
        await new Promise(r=>setTimeout(r,300)); return [await gh('themen/2026-01-01-weg.json'), THEMEN_D.daten.themen.some(x=>x.id===t.id)]}""")
    assert weg == [None, False], weg
    expect(t).to_contain_text('Vom Handy')
    seite.reload()
    expect(t).to_contain_text('Dann steigen die Zinsen.')
    assert len(ki) == n
    # Kontingent aus: kein Knopf, der wieder scheitert, sondern der Weg, der noch geht
    oeffnen()
    antworten.append(dict(status=429, json={'error':{'message':'Dein KI-Kontingent für diesen Monat ist aufgebraucht. Am 1. geht es weiter.'}}))
    feld.fill('Was sind Grenzkosten?')
    los.click()
    expect(t.locator('.fehlertext')).to_contain_text('Kontingent')
    expect(t.locator('h1')).to_have_text('Was sind Grenzkosten?')
    expect(t.get_by_role('button', name='Nochmal versuchen')).to_have_count(0)
    t.get_by_role('link', name='In deinen Vorlesungen nachsehen').click()
    expect(karte.first).to_contain_text('Grenzkosten')
    # Die Liste der Videos fehlt: lieber nicht erklären als doppelt bezahlen
    n = len(ki)
    aus = lambda r: r.fulfill(status=502, body='')
    seite.route('**/contents/videos', aus)
    oeffnen()
    feld.fill('https://youtu.be/abcdefghijk')
    while seite.evaluate('fachLaden || !SUCHE.laden?.fertig'): seite.wait_for_timeout(20)
    los.click()
    expect(seite.locator('#status')).not_to_be_empty()
    seite.unroute('**/contents/videos', aus)
    assert len(ki) == n and '#/suche' in seite.url
    oeffnen()
    # Video: Die Seite geht gleich auf, das Transkript ist gespeichert, bevor der zweite Schritt scheitert, und wird nie noch einmal bezahlt
    v = seite.locator('#video')
    antworten += [ok('[0:01] Elastizität misst', ende=None), 'warten', dict(status=500, json={'error':{'message':'Kurz weg'}})]
    n = len(ki)
    feld.fill('https://youtu.be/abcdefghijk')
    expect(los).to_have_text('Video erklären')
    los.click()
    expect(v.locator('.fehlertext')).to_contain_text('Verbindung weg')  # abgerissen, nicht „Google konnte das Video nicht öffnen“
    v.get_by_role('button', name='Nochmal versuchen').click()
    n += 1
    expect(v.locator('iframe')).to_have_count(1)
    expect(v.locator('.presse')).to_be_visible()
    while not wartend: seite.wait_for_timeout(20)
    seite.evaluate("()=>{document.querySelector('#vid-player').dataset.da='1'}")
    wartend.pop().fulfill(**ok('[0:01] Elastizität misst die Reaktion.\n[0:20] Grenzkosten und Kosten.\n[0:40] Ende.'))
    expect(v.locator('.fehlertext')).to_contain_text('Kurz weg')
    assert v.locator('iframe').get_attribute('data-da') == '1'  # der Player läuft weiter
    seite.evaluate('zeichne()')
    seite.wait_for_timeout(100)
    assert v.locator('iframe').get_attribute('data-da') == '1'
    seite.reload()
    expect(v).to_contain_text('Mitgeschrieben ist das Video schon')
    while seite.evaluate('fachLaden'): seite.wait_for_timeout(20)  # am Ende des Ladens leert sich die Statuszeile
    v.get_by_role('link', name='Suchen und erklären').click()
    feld.fill('https://youtu.be/abcdefghijk')
    antworten.append('warten')
    s.get_by_role('button', name='Fertig erklären').click()
    while not wartend: seite.wait_for_timeout(20)
    haengt = []
    hang = lambda r: haengt.append(r)
    seite.route('**/api/gh/**', hang)
    seite.evaluate("location.hash='#/karten'")
    while seite.evaluate("document.body.dataset.ansicht") != 'karten': seite.wait_for_timeout(20)
    seite.wait_for_timeout(50)
    assert haengt and v.locator('iframe').count() == 0  # auch wenn die nächste Seite noch lädt
    seite.unroute('**/api/gh/**', hang)
    for x in haengt: x.continue_()
    seite.evaluate("location.hash='#/karten'")  # wer weitergeht, wird nicht zurückgeholt, und das Video redet nicht weiter
    while seite.evaluate('ansicht') != 'karten': seite.wait_for_timeout(20)
    expect(v.locator('iframe')).to_have_count(0)
    seite.route('**/contents/videos/**', zu)
    wartend.pop().fulfill(**ok('## Worum es geht\nUm die Reaktion auf Preise.\n\n## Konzepte\nBei [0:20] geht es los.'))
    expect(seite.locator('#status')).to_contain_text('noch nicht gespeichert')
    assert seite.url.endswith('#/karten') and len(ki) == n+3, seite.url
    seite.go_back()
    expect(v).to_contain_text('Um die Reaktion auf Preise.')
    # Erst noch ein anderes Video, das scheitert: Der Knopf ist danach noch da
    antworten.append(dict(status=500, json={'error':{'message':'Kurz weg'}}))
    v.get_by_role('link', name='Suchen und erklären').click()
    feld.fill('https://youtu.be/zyxwvutsrqp')
    los.click()
    expect(v.locator('.fehlertext')).to_contain_text('Kurz weg')
    v.get_by_role('link', name='Suchen und erklären').click()
    feld.fill('https://youtu.be/abcdefghijk')
    los.click()
    expect(v).to_contain_text('Um die Reaktion auf Preise.')
    expect(v.locator('.fehlertext')).to_contain_text('noch nicht gespeichert')
    n += 1
    seite.unroute('**/contents/videos/**', zu)
    v.get_by_role('button', name='Nochmal speichern').click()
    expect(v.locator('.fehlertext')).to_have_count(0)
    # Inzwischen hat das Handy dieses Video erklärt: Die Erklärung gilt, eine zweite wird nicht bezahlt
    v.get_by_role('link', name='Suchen und erklären').click()
    feld.fill('https://youtu.be/zyxwvutsrqp')
    antworten.append('warten')
    n += 1
    los.click()
    while not wartend: seite.wait_for_timeout(20)
    seite.evaluate("""async()=>{const v=VID.job.v; await gh(`videos/${v.id}.json`,{method:'PUT',roh:false,body:{message:'x',content:base64(JSON.stringify({...v,zeilen:[{t:1,text:'Hallo'}],zusammenfassung:'Vom Handy erklärt.'}))}})}""")
    wartend.pop().fulfill(**ok('[0:01] Hallo.\n[0:20] Ende.'))
    expect(v).to_contain_text('Vom Handy erklärt.')
    expect(v.locator('.fehlertext')).to_have_count(0)
    assert len(ki) == n+3
    oeffnen()
    expect(s.locator('.t-liste')).to_contain_text('Um die Reaktion auf Preise.')
    feld.fill('https://www.youtube.com/watch?v=abcdefghijk&t=5')
    expect(los).to_have_text('Erklärung ansehen')
    los.click()
    expect(v.locator('a[href="#t=20"]').first).to_be_visible()
    assert len(ki) == n+3
    v.get_by_role('button', name='Video löschen').click()
    expect(feld).to_be_visible()
    feld.fill('youtube.com/@kanal')
    expect(s).to_contain_text('kein Link zu einem einzelnen YouTube-Video')
    expect(los).to_have_count(0)
    # Ein Teil lädt nicht: Was da ist, steht da, und der Rest hat einen Knopf
    weg = lambda r: r.fulfill(status=502, body='')
    seite.route('**/themen.json', weg)
    oeffnen('suche/grenzkosten')
    expect(karte).to_be_visible()
    expect(s.locator('.fehlertext')).to_be_visible()
    seite.unroute('**/themen.json', weg)
    s.get_by_role('button', name='Erneut versuchen').click()
    expect(s.locator('.fehlertext')).to_have_count(0)
    # Gesperrt: Die Suche geht, der Tarif steht darunter
    seite.evaluate("ICH.tarif='base';(document.querySelector('[data-server]')).dataset.verkauf='1';sucheNeu()")
    expect(karte).to_be_visible()
    expect(los).to_have_count(0)
    expect(s.locator('.sperrkarte')).to_be_visible()
    feld.fill('Quitte')
    expect(s).to_contain_text('steht nichts zu')
    feld.press('Enter')
    seite.wait_for_timeout(100)
    assert '#/suche/Quitte' in seite.url, seite.url
    expect(feld).to_be_focused()  # nicht der Knopf zu den Tarifen
    # Handy: nichts ragt hinaus, die Tastatur springt nicht von selbst auf, × leert das Feld
    handy = browser.new_context(viewport={'width':320,'height':640}, service_workers='block', reduced_motion='reduce', is_mobile=True, has_touch=True, storage_state=kontext.storage_state())
    h = handy.new_page()
    h.on('pageerror', lambda e: fehler.append(str(e)))
    h.goto(url+'/app#/suche/'+'Donaudampfschifffahrtsgesellschaft'*3)
    expect(h.locator('.su-los')).to_be_visible()
    assert h.evaluate("document.documentElement.scrollWidth <= innerWidth+1") and h.evaluate("document.activeElement.id") != 'su-feld'
    h.get_by_role('button', name='Feld leeren').click()
    expect(h.locator('.su-tipps button').first).to_be_visible()
    h.locator('.su-tipps button').first.click()
    expect(h.locator('.su-begriff').first).to_be_visible()
    assert h.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    handy.close()
    assert not fehler, fehler
    kontext.close()
    print('Suchen und erklären ok')


def kurswahl_pruefen(browser, url):
    """Seite „Kurse aus OLAT“ und der Stand des Abrufs auf Mein Tag: Konto ohne App, Reihenfolge, Schalter, Fachname, Konflikt, Netzfehler, alle Zustände, lange Namen, Nachsehen."""
    kontext = browser.new_context(viewport={'width':1400,'height':910}, service_workers='block', reduced_motion='reduce')
    seite = kontext.new_page()
    seite.set_default_timeout(5000)
    fehler = []
    seite.on('pageerror', lambda e: fehler.append(str(e)))
    seite.goto(url+'/app')
    seite.evaluate("""async()=>{const post=(p,b)=>fetch('/api/'+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'kurswahl@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{})}""")
    def setze(**dateien):  # „__“ im Namen steht für „/“
        for n, x in dateien.items():
            seite.evaluate("""async([p,content])=>{const u='/api/gh/repos/lernhelfer/konto/contents/'+p,alt=await fetch(u).then(r=>r.ok?r.json():null),
                r=await fetch(u,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({content,sha:alt?.sha})});if(!r.ok)throw Error(p+r.status)}""",
                [n.replace('__','/')+('.md' if n.startswith('lernseiten') else '.json'), base64.b64encode((x if isinstance(x, str) else json.dumps(x)).encode()).decode()])
    def wahl():
        return seite.evaluate("""()=>fetch('/api/gh/repos/lernhelfer/konto/contents/kurswahl.json').then(r=>r.ok?r.json():null)
            .then(j=>j&&JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\\s/g,'')),c=>c.charCodeAt(0)))))""")
    def gespeichert(soll):  # geschrieben wird im Hintergrund, nachdem die Seite es schon zeigt
        for _ in range(40):
            if (ist := wahl()) == soll: return
            seite.wait_for_timeout(50)
        raise AssertionError((ist, soll))
    zeit = lambda minuten=0: (datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(minutes=minuten)).strftime('%Y-%m-%dT%H:%M:%S.000Z')
    heute = datetime.date.today()
    jetzt = f'{heute.year-1}W' if heute.month < 3 else f"{heute.year}{'S' if heute.month < 10 else 'W'}"
    alt = f'{int(jetzt[:4])-1}{jetzt[4]}'
    seit, lang = zeit(-20), 'Donaudampfschifffahrtsgesellschaftsrechtsvergleichungen'
    def kurse(eins={}, zwei={}):
        l = [dict(kurs='1',titel=f'{jetzt}100001 VO Statistik',neueste='2026-10-05T09:00',**eins), dict(kurs='2',titel=f'{jetzt}100002 PS Statistik',**zwei), dict(kurs='3',titel=f'{jetzt}100003 VO <b>Chemie</b>',neueste='2026-10-08T09:00'),
            dict(kurs='4',titel=f'{jetzt}100004 VO Biologie',lernpfad=True), dict(kurs='5',titel=f'{alt}100005 VO {lang}'), dict(kurs='6',titel='Tutorium',lernpfad=None)]
        return [{'lernpfad':False, **k} for k in l]
    abruf = lambda k, lauf='laeuft', **x: dict(dict(lauf=lauf,zeit=zeit(-1),seit=seit,kurse=k), **x)
    blatt = seite.locator('#kurse')
    oben, meldung, karte = blatt.locator('.k-oben'), blatt.get_by_role('status'), seite.locator('.k-karte')
    schalter = lambda n: blatt.get_by_role('switch').nth(n)
    zeile = seite.locator('.t-work a')
    def oeffnen(wo='kurse'):
        seite.goto(url+'/app#/'+wo)
        seite.reload()
        expect(oben if wo else seite.locator('#tagneu .vo-liste')).to_be_visible()
    # Konto ohne Windows-App: auf Mein Tag bleibt alles beim Alten, die Seite selbst sagt, was fehlt
    oeffnen('')
    expect(zeile).to_have_attribute('href', '#/start')
    expect(karte).to_have_count(0)
    seite.goto(url+'/app#/kurse')
    expect(blatt.get_by_role('link', name='Unterlagen selbst hochladen')).to_be_visible()
    # Vor der ersten Kursliste steht nur in abgleich.json, wie es ausging. Von der App mit „Z“ am Ende, vom alten PC-Programm ohne: Dort bleibt alles, wie es war
    konto, start = seite.locator('section[aria-labelledby=k-pc]'), seite.locator('#start')
    def neu_auf(wo):
        seite.goto(url+'/app#/'+wo)
        seite.reload()
    tabelle = 'Stell die Kursliste in OLAT auf Kästchen um.'
    setze(abgleich=dict(zeit=zeit(-90)[:16],ok=False,text=tabelle,autologin=None))
    neu_auf('')
    expect(seite.locator('#tagneu .t-next')).to_contain_text('OLAT-Anmeldung prüfen')
    expect(seite.locator('#tagneu .t-next').get_by_role('link', name='Einrichtung prüfen')).to_be_visible()
    # Wer sich jedes Mal selbst anmelden muss, bekommt genau dann die automatische Anmeldung angeboten
    setze(abgleich=dict(zeit=zeit(-90)[:16],ok=False,text='OLAT-Anmeldung am PC abgelaufen',autologin=None))
    neu_auf('')
    expect(seite.locator('#tagneu .t-next').get_by_role('link', name='Automatische Anmeldung einschalten')).to_have_attribute('href', '#/einstellungen')
    setze(abgleich=dict(zeit=zeit(-90)[:16],ok=False,text=tabelle,autologin=None))
    neu_auf('einstellungen')
    expect(konto).to_contain_text('Ein kleines Programm auf deinem Windows-PC')
    expect(konto).to_contain_text(tabelle)
    setze(abgleich=dict(zeit=zeit(-90),ok=False,text=tabelle))
    neu_auf('')
    expect(karte).to_contain_text('Der Abruf ist angehalten'+tabelle)
    expect(karte.get_by_role('link', name='Unterlagen hochladen')).to_be_visible()
    expect(zeile).to_have_attribute('href', '#/kurse')
    neu_auf('kurse')
    expect(blatt).to_contain_text(tabelle)
    expect(blatt.locator('details')).to_have_count(0)
    expect(blatt.get_by_role('link', name='Unterlagen selbst hochladen')).to_be_visible()
    neu_auf('start')
    expect(start).to_contain_text(tabelle)
    expect(start).not_to_contain_text('PC-Programm')
    neu_auf('einstellungen')  # direkt geöffnet
    expect(konto).to_contain_text(re.compile(r'Zuletzt nicht fertig geworden: (heute|gestern), \d\d:\d\d Uhr\. '+re.escape(tabelle)))
    expect(konto).not_to_contain_text('Ein kleines Programm')
    expect(konto).to_contain_text('in der Windows-App unter „Konto“')
    expect(konto.get_by_role('button')).to_have_count(0)
    # Der nächste Abruf klappt, während das Konto offen ist: Nur dieser Abschnitt wird neu, ein offener QR-Code daneben bleibt
    seite.get_by_role('button', name='QR-Code zeigen').click()
    expect(seite.locator('.qr svg')).to_be_visible()
    seite.route('**/api/abruf', lambda r: r.fulfill(json=dict(ab=int((time.time()+11*3600)*1000),pausiert=False,veraltet=False,darf=False)))
    konto.get_by_role('link', name='Kurse ansehen').focus()
    setze(abgleich=dict(zeit=zeit(),ok=True,text='1 Datei geholt'))
    seite.evaluate('abgleichHolen()')
    expect(konto).to_contain_text(re.compile(r'Zuletzt nachgesehen: heute, \d\d:\d\d Uhr\. 1 Datei geholt\.\s*Nächster Abruf: (heute|morgen) ab \d\d:\d\d Uhr\.'))
    expect(konto.get_by_role('link', name='Kurse ansehen')).to_be_focused()
    expect(seite.locator('.qr svg')).to_be_visible()
    # Er dürfte schon, nur ist der PC aus, und die Uhr dieses Geräts geht etwas nach: Das ist kein nächster Abruf
    seite.unroute('**/api/abruf')
    seite.route('**/api/abruf', lambda r: r.fulfill(json=dict(ab=int((time.time()+300)*1000),pausiert=False,veraltet=False,darf=True)))
    seite.evaluate('abgleichHolen()')
    expect(konto).to_contain_text('Geholt wird, solange dein PC läuft')
    expect(konto).not_to_contain_text('Nächster Abruf')
    # Ist kein Platz mehr, kommt auch keiner. Die App und der Server sagen es mit eigenen Worten
    seite.unroute('**/api/abruf')
    seite.route('**/api/abruf', lambda r: r.fulfill(json=dict(ab=0,pausiert=False,veraltet=False,darf=False,voll='Dein Speicher ist voll. Alte Vorträge löschen hilft.')))
    setze(abgleich=dict(zeit=zeit(),ok=False,text='In deinem Konto ist kein Platz mehr.'))
    seite.evaluate('abgleichHolen()')
    expect(konto).to_contain_text(re.compile(r'Uhr\. In deinem Konto ist kein Platz mehr\.\s*Dein Speicher ist voll\. Alte Vorträge löschen hilft\. Danach geht der Abruf weiter\.'))
    seite.unroute('**/api/abruf')
    setze(abgleich=dict(zeit=zeit(),ok=True,text='1 Datei geholt'))
    neu_auf('')
    expect(zeile).to_contain_text(re.compile(r'OLAT · heute, \d\d:\d\d Uhr'))
    expect(karte).to_have_count(0)
    # Schreibt auf der offenen Seite wieder das alte Programm, steht dort dessen Stand, und danach wieder der der App
    offen = kontext.new_page()
    offen.on('pageerror', lambda e: fehler.append(str(e)))
    offen.clock.install()
    offen.goto(url+'/app#/')
    expect(offen.locator('.t-work a[href="#/kurse"]')).to_contain_text('OLAT · heute')
    offen.wait_for_timeout(1500)  # erst fertig laden: Mitten im Öffnen stellt jedes Zeichnen die Uhr zum Nachsehen neu
    setze(abgleich=dict(zeit=zeit(-90)[:16],ok=False,text='Bitte neu bei OLAT anmelden',autologin=None))
    offen.clock.fast_forward(60500)
    expect(offen.locator('.t-work a[href="#/start"]')).to_have_text('OLAT-Anmeldung prüfen')
    setze(abgleich=dict(zeit=zeit(),ok=True,text='1 Datei geholt'))
    offen.clock.fast_forward(60500)
    expect(offen.locator('.t-work a[href="#/kurse"]')).to_contain_text('OLAT · heute')
    offen.close()
    # Der allererste Lauf erscheint auf der offenen Startseite, solange er läuft
    seite.goto(url+'/app#/start')
    expect(start).to_contain_text('1 Datei geholt')
    setze(abruf=abruf(kurse(), jetzt='1'))
    seite.evaluate('abgleichHolen()')
    expect(seite.locator('#start')).to_contain_text('Holt gerade')
    # beim ersten Mal steht vorn, was in OLAT zuerst steht, danach der Kurs mit der neuesten Datei. Vorlesung und Übung sind ein Fach
    setze(faecher__Statistik={'dateien':[{'datei':'VO/1.pdf','art':'folien','text':'x'}]}, abruf=abruf([{**k,'neueste':None} for k in kurse()]))
    oeffnen()
    expect(oben.locator('h2')).to_have_text('Statistik '+('Winter ' if jetzt[4] == 'W' else 'Sommer ')+jetzt[:4])  # das Fach gibt es schon, vielleicht aus einem anderen Semester
    expect(oben).to_contain_text('Liegt oben, weil es eine Vorlesung ist.')
    setze(kurse={'kurse':[dict(kurs='1',fach='Statistik',titel='VO Statistik',art='VO',lv=jetzt+'100001')]}, abruf=abruf(kurse()))
    oeffnen()
    expect(oben.locator('h2')).to_have_text('b-Chemie--b')  # Zeichen, die in keinem Ordner stehen dürfen
    expect(oben).to_contain_text('weil hier die neueste Datei ist, vom 8. Oktober.')
    expect(blatt.locator('.k-tausch li')).to_have_count(1)
    expect(blatt.locator('summary')).to_have_text('6 Kurse aus OLAT: 3 werden geholt, 3 nicht')
    # „Nach oben“: gespeichert, Fokus auf dem Blatt, nach dem Neuladen noch so
    blatt.get_by_role('button', name='Statistik').press('Enter')
    expect(oben.locator('h2')).to_have_text('Statistik')
    expect(oben).to_be_focused()
    expect(oben).to_contain_text('Von dir nach oben gelegt.')
    expect(meldung).to_have_text('Gespeichert. Statistik kommt als Nächstes, nur die angefangene Datei wird noch fertig.')
    gespeichert({'zuerst':'1','kurse':{}})
    oeffnen()
    expect(oben.locator('h2')).to_have_text('Statistik')
    # Schalter: altes Semester und Lernpfad sind aus. Einschalten eines Lernpfads merkt sich, dass genau das gewollt war; unbekannte Art gilt wie Lernpfad
    blatt.locator('summary').click()
    assert [schalter(n).is_checked() for n in range(6)] == [True,True,True,False,False,False]
    expect(schalter(3)).to_have_accessible_description(re.compile('Lernpfad-Kurs: Schon das Öffnen durch die App kann Bausteine als erledigt markieren'))
    expect(schalter(4)).to_have_accessible_description(re.compile(f'semester {alt[:4]}, darum aus'))
    expect(schalter(5)).to_have_accessible_description(re.compile('OLAT nennt die Art dieses Kurses nicht'))
    for n in (3, 4, 5):
        schalter(n).check()
        expect(schalter(n)).to_be_focused()
    schalter(2).uncheck()
    expect(meldung).to_contain_text('wird nicht mehr geholt.')
    schalter(5).uncheck()
    soll = {'zuerst':'1','kurse':{'4':{'an':True,'lernpfad':True},'5':{'an':True},'6':{'an':False},'3':{'an':False}}}
    gespeichert(soll)
    oeffnen()
    blatt.locator('summary').click()
    assert [schalter(n).is_checked() for n in range(6)] == [True,True,False,True,True,False]
    # Fachname: nur vor dem ersten Lernstoff, danach führt der Stift zu „Zusammenlegen“. Ein besetztes Fach bleibt, wie es ist, Esc verwirft
    expect(blatt.get_by_role('link', name='Statistik aufteilen oder zusammenlegen')).to_have_attribute('href', '#/unterlagen/Statistik')
    stift = blatt.get_by_role('button', name='Fach Biologie umbenennen')
    feld = blatt.get_by_role('combobox', name='Name des Fachs')
    stift.press('Enter')
    expect(feld).to_be_focused()
    feld.press('Escape')
    expect(feld).to_have_count(0)
    expect(stift).to_be_focused()
    stift.click()
    feld.fill('statistik')
    feld.press('Enter')
    expect(meldung).to_have_text('Gespeichert. In statistik ist schon ein anderer Kurs dieser Art. Das Fach heißt darum Biologie.')
    # ein anderes Gerät war schneller: Die Seite hat noch dessen alten Stand gelesen, danach gilt beides
    soll['kurse']['4']['fach'] = 'statistik'
    gespeichert(soll)
    veraltet = seite.evaluate("fetch('/api/gh/repos/lernhelfer/konto/contents/kurswahl.json').then(r=>r.json())")
    setze(kurswahl={**soll,'zuerst':'5'})
    seite.route('**/contents/kurswahl.json', lambda route: route.fulfill(json=veraltet), times=1)
    stift.click()
    feld.fill('Bio')
    feld.press('Enter')
    expect(meldung).to_have_text('Gespeichert. Das Fach heißt Bio.')
    soll['kurse']['4']['fach'], soll['zuerst'] = 'Bio', '5'
    gespeichert(soll)
    expect(oben.locator('h2')).to_have_text(re.compile('^Donau'))  # was das andere Gerät gewählt hat, ist gleich zu sehen
    stift = blatt.get_by_role('button', name='Fach Bio umbenennen')
    stift.click()
    feld.fill('Bio/Zoo')
    feld.press('Enter')
    expect(meldung).to_have_text('Gespeichert. Das Fach heißt Bio-Zoo.')  # nur aufgeräumt, da ist kein Kurs im Weg
    stift = blatt.get_by_role('button', name='Fach Bio-Zoo umbenennen')
    stift.click()
    feld.press('Tab')
    blatt.get_by_role('button', name='Speichern').press('Escape')
    expect(feld).to_have_count(0)
    # Halb Getipptes bleibt, wenn daneben geschaltet wird. „Gespeichert“ steht erst da, wenn es stimmt, vorher warnt die Seite beim Verlassen
    stift.click()
    feld.fill('Halb')
    haelt = []
    seite.route('**/contents/kurswahl.json', lambda route: haelt.append(route) if route.request.method == 'PUT' else route.continue_())
    warnt = lambda: not seite.evaluate("dispatchEvent(new Event('beforeunload',{cancelable:true}))")
    assert not warnt()
    schalter(5).check()
    expect(feld).to_have_value('Halb')
    for _ in range(40):
        if haelt: break
        seite.wait_for_timeout(50)
    expect(meldung).to_have_text('Wird gespeichert … Tutorium wird geholt.')
    assert warnt()
    haelt[0].continue_()
    expect(meldung).to_have_text('Gespeichert. Tutorium wird geholt.')
    assert not warnt()
    seite.unroute('**/contents/kurswahl.json')
    schalter(5).uncheck()
    feld.fill('Bio')
    feld.press('Enter')
    gespeichert(soll)
    # Speichern geht nicht: Die Seite zeigt wieder, was gilt
    seite.route('**/contents/kurswahl.json', lambda route: route.abort() if route.request.method == 'PUT' else route.continue_())
    schalter(0).click()
    expect(meldung).to_have_text(f'Deine Wahl für {jetzt}100001 VO Statistik ist nicht gespeichert. Der Lernhelfer ist gerade nicht zu erreichen.')
    expect(schalter(0)).to_be_checked()
    expect(blatt.locator('.k-zeile').nth(0)).to_contain_text('Nicht gespeichert. Der Lernhelfer ist gerade nicht zu erreichen.')
    expect(blatt.locator('.fehlertext')).to_have_count(1)
    seite.unroute('**/contents/kurswahl.json')
    # Der Server ist ganz weg: Auch dann bleibt nichts stehen, was nicht gespeichert ist. Danach gilt nur die neue Änderung
    seite.route('**/contents/**', lambda route: route.fulfill(status=502, json={}))
    schalter(3).click()
    expect(meldung).to_contain_text('nicht gespeichert.')
    expect(schalter(3)).to_be_checked()
    seite.evaluate("()=>[1,2].forEach(n=>document.querySelectorAll('#kurse [role=switch]')[n].click())")
    expect(meldung).to_contain_text('2 Änderungen sind nicht gespeichert.')
    expect(blatt.locator('.fehlertext')).to_have_count(2)
    seite.unroute('**/contents/**')
    schalter(1).uncheck()
    expect(meldung).to_have_text(f'Gespeichert. {jetzt}100002 PS Statistik wird nicht mehr geholt.')
    expect(blatt.locator('.fehlertext')).to_have_count(0)
    soll['kurse']['2'] = {'an':False}
    gespeichert(soll)
    # Gespeichert, nur die Antwort ging verloren: Die App holt schon danach, also zeigt es auch die Seite. Ging auch das Nachlesen nicht, stimmt sie beim nächsten Nachsehen
    seite.evaluate("()=>{const echt=fetch;let weg=0;window.fetch=(u,o)=>String(u).includes('kurswahl')&&(o?.method==='PUT'||weg)?(o?.method==='PUT'?echt(u,o):Promise.resolve()).then(()=>{weg=window.ohneNetz;throw TypeError('Failed to fetch')}):echt(u,o)}")
    schalter(2).check()
    expect(meldung).to_have_text(f'Gespeichert. {jetzt}100003 VO <b>Chemie</b> wird geholt.')
    seite.evaluate('window.ohneNetz=1')
    schalter(2).click()
    expect(meldung).to_contain_text('nicht gespeichert.')
    expect(schalter(2)).to_be_checked()
    assert seite.evaluate("()=>{const s=document.querySelector('#kurse .k-meldung');return getComputedStyle(s).color!==getComputedStyle(document.querySelector('#kurse h2')).color}")
    oeffnen()
    blatt.locator('summary').click()
    expect(schalter(2)).not_to_be_checked()
    gespeichert(soll)
    # Am selben Schalter scheitert der erste Klick, der zweite geht durch: Dann ist nichts mehr offen
    einmal = []
    seite.route('**/contents/kurswahl.json', lambda route: route.fulfill(status=502, json={}) if route.request.method == 'PUT' and not einmal and not einmal.append(1) else route.continue_())
    seite.evaluate("()=>{for(let i=0;i<2;i++)document.querySelectorAll('#kurse [role=switch]')[2].click()}")
    expect(meldung).to_have_text(f'Gespeichert. {jetzt}100003 VO <b>Chemie</b> wird nicht mehr geholt.')
    expect(blatt.locator('.fehlertext')).to_have_count(0)
    seite.unroute('**/contents/kurswahl.json')
    # Kaputte Dateien: Die Wahl gilt als leer und lässt sich neu setzen, ein kaputter Stand als nicht da
    for kaputt in ('{', 'null', '5', '{"kurse":"x"}', '{"kurse":{"3":"x","__proto__":{"an":true}}}'):
        setze(kurswahl=kaputt)
        oeffnen()
        blatt.locator('summary').click()
        schalter(2).uncheck()
        gespeichert({'kurse':{'3':{'an':False}}})
    for kaputt in ('{', 'null', '{"zeit":"x","kurse":5}', '{"zeit":"2026-10-05T10:00:00Z","kurse":[null,{"kurs":"__proto__","titel":"x"}]}'):
        setze(abruf=kaputt)
        seite.goto(url+'/app#/kurse')
        seite.reload()
        expect(blatt.get_by_role('link', name='Unterlagen selbst hochladen')).to_be_visible()
    setze(kurswahl=soll, abruf={**abruf(kurse()), 'jetzt':5, 'datei':{}, 'kurse':[*kurse({'gesamt':'x','letzte':5,'luecken':[None],'fehlt':[{}]}), None]})
    oeffnen()
    # Kein Netz ist nicht „noch nie geholt“
    seite.route('**/contents/abruf.json', lambda route: route.abort())
    seite.goto(url+'/app#/start')
    seite.reload()
    expect(seite.locator('#start')).to_contain_text('Letzter Abgleich')  # beim Laden zeichnet die App zweimal
    seite.goto(url+'/app#/kurse')
    expect(blatt.get_by_role('button', name='Erneut versuchen')).to_be_visible()
    seite.unroute('**/contents/abruf.json')
    blatt.get_by_role('button', name='Erneut versuchen').click()
    expect(oben).to_be_visible()
    # Zustände: Text auf der Seite, dazu die Karte (nur solange etwas läuft, hängt oder entsteht) und die Zeile auf Mein Tag
    setze(kurswahl={'zuerst':'1','kurse':{'2':{'an':False},'3':{'an':False}}}, lernseiten__Statistik__2026_10_05='## Zusammenfassung\nx')
    basis, dazu = seite.evaluate("fetch('/api/mein-tag').then(r=>r.json())"), {}
    seite.route('**/api/mein-tag', lambda route: route.fulfill(json={**basis, **dazu}))
    ausgabe = lambda job, da=None, **x: dict(an=True,faecher=['Statistik'],ausnahmen=[],uebung=[],ps=[],liste=[dict(fach='Statistik',tag='2026-10-05',titel='x',folien=[],teile=[],da=da,job=job,fertig=True,**x)])
    halb = dict(begonnen=zeit(-10),gesamt=8,da=5,neu=5,letzte=['VO 5.pdf','VO 4.pdf'])
    voll = {**halb,'da':8,'neu':1,'fertig':zeit(-5)}
    luecke = {**voll,'da':7,'fehlt':[dict(name='VO 8.pdf',grund='Kein Zugriff in OLAT'),dict(name='VO 3.pdf',grund='nur 40 von 212 Seiten lesbar',teil=True)]}
    leer = {**voll,'gesamt':0,'da':0,'neu':0,'letzte':[],'luecken':[dict(was='o_iqtest_icon',zahl=3),dict(was='o_fo_icon',zahl=1),dict(was='o_neu_icon',zahl=1),dict(was='unbekannt',zahl=1),dict(was='datei_mp4',zahl=2),dict(was='o_video_icon',zahl=1),dict(was='datei_7z',zahl=1),dict(was='datei_',zahl=1),dict(was='o_tree_open_close',zahl=2)]}
    # Alles aus docs/OLAT.md Abschnitt 2 (lernhelfer-windows), was die App nie öffnet. Kein Wort hat nur o_unkown_icon, so nennt OLAT selbst einen Typ, den es nicht kennt
    zu_in_olat = '''o_page_icon o_cp_icon o_iqtest_icon o_iqself_icon o_ms_icon o_gta_icon o_ta_icon o_cal_icon o_pf_icon o_practice_icon o_scorm_icon o_icon_videotask o_icon_form o_survey_icon o_iqsurv_icon o_cl_icon
        o_ep_icon o_projectbroker_icon o_en_icon o_den_icon o_appointment_icon o_icon_topicbroker o_icon_cns o_fo_icon o_infomsg_icon o_cmembers_icon o_ll_icon o_icon_video o_opencast_icon o_livestream_icon o_vc_icon o_openmeetings_icon
        o_gotomeeting_icon o_vitero_icon o_wiki_icon o_blog_icon o_podcast_icon o_dialog_icon o_co_icon o_tu_icon o_lti_icon o_mediasite_icon o_edusharing_icon o_edubase_icon o_card2brain_icon o_jupyter_icon o_unkown_icon'''.split()
    unterpunkte = 'Dort liegen auch Unterpunkte, die der Lernhelfer nicht holt. Sieh sie dir in OLAT selbst an.'
    forum = [dict(was='o_fo_icon',zahl=1),dict(was='o_tree_open_close',zahl=1)]
    kaputt, zu = dict(name='VO 3.pdf',grund='die PDF ist beschädigt',teil=True,dauerhaft=True), {**leer,'luecken':[dict(was='o_lp_tree',zahl=1)]}
    for name, k, lauf, mein, seitentext, tagtext, zeilentext in [
        ('sucht', dict(begonnen=zeit(-1)), dict(jetzt='1'), {}, 'Wie viele Dateien es werden, steht fest, sobald', 'Statistik wird geholt', 'holt gerade Statistik'),
        ('holt', halb, dict(jetzt='1',datei='VO 6.pdf'), {}, 'wird geholt: 5 von 8', 'VO 6.pdfwird gelesen', 'holt gerade Statistik'),
        ('nächster Kurs', halb, dict(jetzt='9'), {}, 'Es geht hier weiter', 'Statistik ist angefangen', 'holt gerade neue Dateien'),
        ('erster Abruf', halb, dict(jetzt='1',datei='VO 6.pdf'), {**ausgabe(''),'liste':[]}, 'wird geholt: 5 von 8', 'Deine erste Wochenausgabe kommt in ein paar MinutenDu musst nicht warten.', 'holt gerade Statistik'),
        ('erste Ausgabe entsteht', voll, dict(jetzt='9'), ausgabe('laeuft'), 'Wochenausgabe entsteht', 'Die Ausgabe erscheint dann hier.Statistik ist lesbar', 'holt gerade'),
        ('es gibt schon eine', halb, dict(jetzt='1'), ausgabe('fertig','2026-10-05'), 'wird geholt: 5 von 8', 'Statistik wird geholt', 'holt gerade Statistik'),
        ('erste entsteht noch nach dem Abruf', voll, dict(lauf='fertig'), ausgabe('laeuft'), 'Wochenausgabe entsteht', 'in ein paar MinutenDu musst nicht warten. Die Ausgabe erscheint dann hier.Statistik ist lesbar', 'Uhr'),
        ('fertig', voll, dict(lauf='fertig'), ausgabe('fertig','2026-10-05'), 'Wochenausgabe vom 5. Oktober', None, 'Uhr'),
        ('pausiert', voll, dict(lauf='fertig'), ausgabe('pause',fehler='Dein Kontingent ist aufgebraucht'), 'Wochenausgabe: Dein Kontingent ist aufgebraucht. Sie entsteht später von selbst', None, 'Uhr'),
        ('nichts Neues', {**voll,'neu':0,'da':12000,'gesamt':12000}, dict(lauf='fertig'), {}, 'Alle 12 000 Dateien sind schon da, keine wurde geändert.', None, 'Uhr'),
        ('unvollständig', luecke, dict(lauf='fertig'), {}, 'Kein Zugriff in OLAT', None, '1 Datei fehlt'),
        ('vorübergehend', luecke, dict(lauf='fertig'), {}, 'Was fertig ist, bleibt. Der nächste Abruf versucht es noch einmal. Kannst', None, '1 Datei fehlt'),
        ('dauerhaft', {**voll,'fehlt':[kaputt]}, dict(lauf='fertig'), {}, 'Der Lernhelfer versucht es erst wieder, wenn sich die Datei in OLAT ändert.', None, 'Uhr'),
        ('gemischt', {**luecke,'fehlt':[kaputt]}, dict(lauf='fertig'), {}, 'Was noch gehen kann, versucht der nächste Abruf noch einmal.', None, '1 Datei fehlt'),
        ('leer', leer, dict(lauf='fertig'), {}, 'Bleibt in OLAT: 3 Tests, 1 Forum, 2 unbekannte Bausteine, 3 Videos, 2 andere Dateien. '+unterpunkte, None, 'Uhr'),
        ('alle Bausteine', {**leer,'luecken':[dict(was=w,zahl=1) for w in zu_in_olat]}, dict(lauf='fertig'), {}, ', 1 unbekannter Baustein.', None, 'Uhr'),
        ('Unterpunkte', {**voll,'luecken':forum}, dict(lauf='fertig'), {}, 'Bleibt in OLAT: 1 Forum. '+unterpunkte, None, 'Uhr'),
        ('Unterpunkte, nichts Neues', {**voll,'neu':0,'luecken':forum}, dict(lauf='fertig'), {}, 'Bleibt in OLAT: 1 Forum. '+unterpunkte, None, 'Uhr'),
        ('Unterpunkte und Lücke', {**luecke,'luecken':forum}, dict(lauf='fertig'), {}, 'Bleibt in OLAT: 1 Forum. '+unterpunkte, None, '1 Datei fehlt'),
        ('Lernpfad', zu, dict(lauf='fertig'), {}, 'StatistikLernpfad-Kurse öffnet die App noch nicht. Lade die Dateien', None, 'Uhr'),
        ('wartet auf die Vorlesung', dict(gewartet=seit), dict(jetzt='9'), {}, 'Kommt beim nächsten Abruf.', None, 'holt gerade neue Dateien'),
        ('abgebrochen', halb, dict(lauf='abgebrochen',grund='Die Anmeldung ist abgelaufen'), {}, 'Die Anmeldung ist abgelaufen. Die 5 fertigen Dateien bleiben', 'Statistik ist angehalten', 'Abruf angehalten'),
        ('PC aus', halb, dict(jetzt='1',zeit=zeit(-60)), {}, 'Dein PC hat sich seit', 'Statistik ist angehalten', 'Abruf angehalten'),
        ('nicht drangekommen', {}, dict(lauf='abgebrochen',grund='OLAT antwortet nicht.'), {}, 'OLAT antwortet nicht.Kommt beim nächsten Abruf.', 'OLAT antwortet nicht.', 'Abruf angehalten'),
        ('Anmeldung scheitert', voll, dict(lauf='fertig'), {}, 'Bei der Uni abgemeldet.8 von 8 geholtalle lesbar', 'Der Abruf ist angehaltenBei der Uni abgemeldet.', 'Abruf angehalten')]:
        dazu.clear(); dazu.update(mein)
        if name == 'Anmeldung scheitert': setze(kurswahl={'zuerst':'1','kurse':{'3':{'an':False}}})  # die Übung war noch nie dran: Das Fach ist trotzdem fertig
        setze(abruf={**abruf(kurse(k)), **lauf}, abgleich=dict(zeit=zeit(0 if name == 'Anmeldung scheitert' else -90),ok=False,text='Bei der Uni abgemeldet'))  # vor der Kursliste gescheitert steht nur dort
        oeffnen()
        expect(oben, name).to_contain_text(seitentext)
        if unterpunkte in seitentext: expect(oben.get_by_text('Bleibt in OLAT'), name).to_have_count(1)
        oeffnen('')
        expect(zeile, name).to_have_attribute('href', '#/kurse')
        expect(zeile, name).to_contain_text(zeilentext)
        expect(karte, name).to_have_count(1 if tagtext else 0)
        if tagtext: expect(karte, name).to_contain_text(tagtext)
        if tagtext and not name.startswith('erste'): expect(karte, name).not_to_contain_text('Du musst nicht warten')
        if name.startswith('erste'):
            expect(seite.locator('#tagneu').get_by_text('Noch keine Wochenausgabe'), name).to_have_count(0)
            expect(karte.get_by_role('link', name='Inzwischen ein Beispiel lesen'), name).to_have_attribute('href', '#/beispiel')
        if name.startswith('erste') and (ordner := os.environ.get('BETA_BILDER')):
            for breite, hoehe in ((390,844),(1400,910)):
                seite.set_viewport_size({'width':breite,'height':hoehe})
                seite.screenshot(path=f"{ordner}/{name.replace(' ','-')}-{breite}.png")
    # Ohne Unterpunkte bleibt der Satz in der Liste: Ein Forum hat fast jeder Kurs
    setze(abruf=abruf(kurse({**voll,'luecken':forum[:1]}), lauf='fertig'), abgleich=dict(zeit=zeit(-90),ok=True,text=''))
    oeffnen()
    expect(oben).to_contain_text('alle lesbar')
    expect(oben).not_to_contain_text('Bleibt in OLAT')
    blatt.locator('summary').click()
    expect(schalter(0)).to_have_accessible_description(re.compile(r'Bleibt in OLAT: 1 Forum\.$'))
    # Je Kurs in der Liste: Die Vorlesung öffnet die App nicht, in der Übung kommt eine Datei nie mehr
    setze(kurswahl={'kurse':{'1':{'an':True,'lernpfad':True},'3':{'an':False}}}, abruf=abruf([{**k,'lernpfad':True} if k['kurs'] == '1' else k for k in kurse(zu, {**voll,'da':7,'fehlt':[{**kaputt,'teil':None}]})], lauf='fertig'))
    oeffnen()
    expect(oben).to_contain_text(f'{jetzt}100001 VO Statistik: Lernpfad-Kurse öffnet die App noch nicht.')
    blatt.locator('summary').click()
    expect(schalter(0)).to_have_accessible_description(re.compile('Von dir eingeschaltet. Lernpfad-Kurse öffnet die App noch nicht. Lade die Dateien selbst unter Unterlagen hoch.$'))
    expect(schalter(1)).to_have_accessible_description(re.compile('1 Datei fehlt. Der Lernhelfer versucht es erst wieder, wenn sich die Datei in OLAT ändert.$'))
    # am Handy ragt nichts hinaus, auch nicht mit dem längsten Namen in der Liste und in der Karte
    dazu.clear()
    setze(kurswahl={'kurse':{'5':{'an':True}}}, abruf=abruf(kurse(halb), jetzt='1', datei='W'*80+'.pdf'))
    seite.set_viewport_size({'width':320,'height':700})
    for wo in ('kurse', ''):
        oeffnen(wo)
        if wo:
            blatt.locator('summary').click()
            schalter(4).uncheck()
            expect(meldung).to_contain_text(lang)
            schalter(4).check()
            expect(meldung).to_contain_text(f'{lang} wird geholt.')
        assert seite.evaluate('document.documentElement.scrollWidth-innerWidth') <= 0, wo
        assert not seite.evaluate("[...document.querySelectorAll('#kurse *,.k-karte *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>e.outerHTML.slice(0,80))"), wo
    # Der Schalter bleibt unter dem Finger, auch wenn darüber eine Zeile dazukommt oder wegfällt. „Nach oben“ rollt auch mit Bewegung bis zum Blatt
    seite.emulate_media(reduced_motion='no-preference')
    seite.set_viewport_size({'width':360,'height':640})
    setze(kurswahl={}, abruf=abruf(kurse(halb)+[dict(kurs=str(n),titel=f'{jetzt}2000{n} VO Fach {n}',lernpfad=False) for n in range(10,22)], jetzt='1'))
    oeffnen()
    blatt.locator('summary').click()
    lage = lambda n: seite.evaluate("n=>document.querySelectorAll('#kurse [role=switch]')[n].getBoundingClientRect().top", n)
    def bleibt(*nummern):
        for n in nummern:
            vorher = lage(n)
            for _ in range(3):
                seite.evaluate("n=>document.querySelectorAll('#kurse [role=switch]')[n].click()", n)
                assert abs(lage(n)-vorher) < 2, (n, vorher, lage(n))
                expect(meldung).to_contain_text(re.compile('Gespeichert|nicht gespeichert'))
                assert abs(lage(n)-vorher) < 2, (n, vorher, lage(n))
    schalter(12).scroll_into_view_if_needed()
    bleibt(12, 0)
    seite.route('**/contents/kurswahl.json', lambda route: route.fulfill(status=502, json={}) if route.request.method == 'PUT' else route.continue_())
    bleibt(2)
    seite.unroute('**/contents/kurswahl.json')
    # auch ganz oben, wo sich nicht weiter rollen lässt, und ganz unten
    for x, y in ((1400,900), (360,640)):
        seite.set_viewport_size({'width':x,'height':y})
        setze(kurswahl={}, abruf=abruf(kurse(halb), jetzt='1'))
        oeffnen()
        blatt.locator('summary').click()
        seite.evaluate('scrollTo(0,0)')
        bleibt(0, 2)
        seite.evaluate("()=>[2,0].forEach(n=>document.querySelectorAll('#kurse [role=switch]')[n].click())")
        platz = seite.evaluate("[document.querySelector('.k-alle').style.marginTop,scrollY]")
        assert platz[0] == '' and platz[1] < 70, (x, platz)  # wieder alles an: Der Platz ist zurückgegeben, gerollt ist höchstens um die Meldung
        expect(meldung).to_contain_text('Gespeichert')
        seite.evaluate('scrollTo(0,1e6)')
        bleibt(5, 4)
    setze(kurswahl={}, abruf=abruf(kurse(halb)+[dict(kurs=str(n),titel=f'{jetzt}2000{n} VO Fach {n}',lernpfad=False) for n in range(10,22)], jetzt='1'))
    oeffnen()
    blatt.get_by_role('button', name=re.compile('weitere zeigen')).click()
    letzter = blatt.locator('.k-tausch button').last
    letzter.scroll_into_view_if_needed()
    fach = letzter.locator('.b-z-titel').text_content()
    letzter.click()
    expect(oben.locator('h2')).to_have_text(fach)
    seite.wait_for_timeout(600)
    stelle = seite.evaluate("['.k-meldung','.k-oben'].map(s=>document.querySelector('#kurse '+s).getBoundingClientRect().top)")
    assert 0 <= stelle[0] < stelle[1] < 300, stelle
    # scheitert „Nach oben“, steht der Grund dort, wo die Seite jetzt steht
    seite.route('**/contents/kurswahl.json', lambda route: route.fulfill(status=502, json={}) if route.request.method == 'PUT' else route.continue_())
    letzter.scroll_into_view_if_needed()
    letzter.click()
    expect(meldung).to_contain_text('nicht gespeichert. Der Lernhelfer ist gerade nicht zu erreichen.')
    expect(oben.locator('h2')).to_have_text(fach)
    assert 0 <= seite.evaluate("document.querySelector('#kurse .k-meldung').getBoundingClientRect().top") < 300
    seite.unroute('**/contents/kurswahl.json')
    seite.emulate_media(reduced_motion='reduce')
    setze(kurswahl={'kurse':{'5':{'an':True}}}, abruf=abruf(kurse(halb), jetzt='1'))
    # während des Abrufs alle zehn Sekunden nachsehen: Der Stand läuft weiter, was gerade getippt wird, bleibt. Danach wird es ruhig
    seite.set_viewport_size({'width':1400,'height':910})
    seite.clock.install()
    oeffnen()
    blatt.get_by_role('button', name='Statistik').click()
    expect(meldung).to_contain_text('Gespeichert.')
    folien = oben.get_by_role('link', name='Folien öffnen')
    folien.focus()
    setze(abruf=abruf(kurse({**halb,'da':4}), jetzt='1'))
    seite.clock.fast_forward(10500)
    expect(oben).to_contain_text('wird geholt: 4 von 8')
    expect(folien).to_be_focused()
    blatt.locator('summary').click()
    blatt.get_by_role('button', name=re.compile('^Fach Donau')).click()
    feld.fill('Schiff')
    setze(abruf=abruf(kurse({**halb,'da':6}), jetzt='1'))
    seite.clock.fast_forward(10500)
    expect(oben).to_contain_text('wird geholt: 6 von 8')
    expect(feld).to_have_value('Schiff')
    expect(feld).to_be_focused()
    assert not fehler, fehler
    kontext.close()
    print('Kurswahl ok')


def lfu_semester():
    h = datetime.date.today()
    return f'{h.year-1 if h.month < 3 else h.year}'[2:]+('S' if 3 <= h.month < 10 else 'W')


def lfu_attrappe():
    """LFU:online mit der echten Seite aus stundenplan.probe.*, Termine am Mittwoch dieser Woche (am Wochenende der nächsten, wie wochenMontag())."""
    h = datetime.date.today()
    mittwoch = h+datetime.timedelta(days=2-h.weekday()+(7 if h.weekday() > 4 else 0))
    lies = lambda x: Path(__file__).with_name('stundenplan.probe.'+x).read_bytes().decode().replace('26W', lfu_semester())
    seite, ics = lies('html'), lies('ics').replace('20261014', f'{mittwoch:%Y%m%d}')
    class Dienst(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            g = q.get('gruppen_id_in', [None])[0]
            self.send_response(200); self.end_headers()
            if 'suche_in' in q: return self.wfile.write(b'<input name="suche_in">')  # nichts gefunden
            self.wfile.write(seite.encode('latin1') if g is None else ics.replace('846106-2', '846106-'+g).encode())
        def log_message(self, *a): pass
    dienst = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Dienst)
    threading.Thread(target=dienst.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{dienst.server_port}/'


def neukunde_pruefen(browser, url):
    """Ein neues Konto mit Kursen, wie sie in OLAT wirklich heißen: vom ersten Abruf an, dann jede Seite am PC und am Handy. Nirgends steht ein Wort Buchstabe für Buchstabe untereinander, nichts ragt über den Rand."""
    kontext = browser.new_context(viewport={'width':1400,'height':910}, service_workers='block', reduced_motion='reduce')
    seite, bote = kontext.new_page(), kontext.new_page()
    fehler = []
    for x in (seite, bote):
        x.set_default_timeout(5000)
        x.on('pageerror', lambda e: fehler.append(str(e)))
    seite.goto(url+'/app')
    seite.evaluate("""async()=>{const post=(p,b)=>fetch('/api/'+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'neukunde@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('automatik',{an:true,aus:[]})}""")
    s = '20'+lfu_semester()
    kurse = [('1', s+'400001 VO Einführung in das Denken der Gesteinskunde und ihrer Nachbarfächer','Gesteinskunde','vorlesung'), ('2', s+'400002 PS Grundlagen der angewandten Mineralogie','Gesteinskunde','uebung'), ('3','Wetterkunde','Wetterkunde','vorlesung'),
        ('4', s+'400004 UE Fachsprachliche Lehrveranstaltung: Fachenglisch 1: Writing In Science','Fachenglisch 1','uebung'), ('5','Gipfel Labs - Bergsport in der Praxis','Gipfel Labs','angebot')]
    gefragt, neulich = [], f'{datetime.date.today()-datetime.timedelta(days=3)}T14:30'
    bote.route('**/api/kursnamen', lambda r: (gefragt.extend(k['titel'] for k in r.request.post_data_json['kurse']), r.fulfill(json={'kurse':{k: {'heisst':n,'was':w} for k,_,n,w in kurse}})))
    bote.route('https://datei.lernhelfer.example/**', lambda r: r.fulfill(body=('Die Schichtung sagt, was älter ist. Das ist ein ganzer Satz zu Kurs '+r.request.url[-1]).encode(), headers={'Access-Control-Allow-Origin':'*'}))
    bote.add_init_script("window.antworten=[];chrome.webview={addEventListener:(_,f)=>window.anBote=data=>f({data}),postMessage:x=>antworten.push(JSON.parse(JSON.stringify(x)))};")
    bote.goto(url+'/bote')
    def sende(**n):
        a = bote.evaluate("async n=>{const v=antworten.length;anBote(n);while(antworten.length===v)await new Promise(r=>setTimeout(r,5));return antworten.at(-1)}", n)
        assert a['ok'], (n, a)
        return a
    sende(was='beginn', version='1.0.0')
    sende(was='stand', kurse=[dict(kurs=k,titel=t,lernpfad=False) for k,t,_,_ in kurse])
    for k, t, name, _ in kurse:
        a = sende(was='kurs', kurs=k, titel=t, luecken=[], dateien=[dict(stelle='1',ordner='Folien',name=f'Einheit {k}.txt',geaendert=neulich)])
        assert a['fach'] == name, (name, a)
        sende(was='datei', adresse='https://datei.lernhelfer.example/'+k, ordner=a['ordner'][0], name=f'Einheit {k}.txt', geaendert=neulich, kurs=k)
        sende(was='stand', kurs=k, fertig=True)
    sende(was='ende', ok=True, text='')
    bote.close()
    assert gefragt == [t for _, t, _, _ in kurse], gefragt
    pruefung = datetime.date.today()+datetime.timedelta(days=30)
    seite.evaluate("""async x=>{const r=await fetch('/api/gh/repos/lernhelfer/konto/contents/pruefungsstoff.json',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({content:btoa(unescape(encodeURIComponent(JSON.stringify(x))))})});if(!r.ok)throw Error(r.status)}""",
        {'Gesteinskunde':{'dateien':{},'rahmen':{'h':'x','zeit':f'{datetime.date.today()}T12:00:00.000Z','plan':[],'pruefung':[{'was':'Termin','text':f'Die Prüfung ist am {pruefung.day}.{pruefung.month}., um 10 Uhr.','beleg':'x','datei':'Syllabus.pdf'}]}}})
    # Ein Kurs, in dem man nur eingeschrieben ist, verschwindet gleich nach dem Abruf von selbst aus den Fächern
    automatik = "()=>fetch('/api/automatik',{method:'POST',headers:{'Content-Type':'application/json'},body:'{\"an\":true,\"aus\":[]}'})"
    profil = "()=>fetch('/api/gh/repos/lernhelfer/konto/contents/profil.json',{headers:{Accept:'application/vnd.github.raw'}}).then(r=>r.ok?r.json():{})"
    seite.evaluate(automatik)
    for _ in range(100):
        if seite.evaluate(profil).get('extras'): break
        seite.wait_for_timeout(100)
    assert seite.evaluate(profil)['aus'] == ['Gipfel Labs']
    d = seite.evaluate("fetch('/api/mein-tag').then(r=>r.json())")
    assert d['arten'] == {'Gesteinskunde':['VO','PS'],'Wetterkunde':['VO'],'Fachenglisch 1':['UE']} and d['grund'] == {'Fachenglisch 1':'uebung'}, d
    assert not [x for x in d['liste'] if x['fach'] in d['grund'] and x.get('job')], d['liste']  # dafür entsteht nichts
    zerhackt = """()=>{const l=[];for(const e of document.querySelectorAll('body *')){const t=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.data.trim()).join('');if(t.length<6||!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
        const r=e.getBoundingClientRect(),z=parseFloat(getComputedStyle(e).fontSize);if(r.width<z*2.2&&r.height>z*5&&r.width>2)l.push(t.slice(0,60))}
        if(document.documentElement.scrollWidth>innerWidth+1)l.push('breiter als das Fenster');return l}"""
    faecher = [n for n in dict.fromkeys(k[2] for k in kurse) if n != 'Gipfel Labs']
    wege = ['', 'unterlagen', 'kurse', 'start', 'pruefung', 'kalender', 'noten', 'netz', 'karten', 'notizen', 'suche', 'vortrag', 'einstellungen', *faecher, *('pruefung/'+f for f in faecher), *('unterlagen/'+f for f in faecher)]
    for breite, hoehe in ((1400,910),(390,844)):
        seite.set_viewport_size({'width':breite,'height':hoehe})
        for ort in wege:
            seite.goto(url+'/app#/'+ort)
            seite.reload()
            expect(seite.locator('#nav-faecher a')).to_have_count(3)
            seite.wait_for_timeout(250)
            assert not (l := seite.evaluate(zerhackt)), (ort, breite, l)
            if os.getenv('BETA_BILDER'):
                seite.screenshot(path=os.path.join(os.environ['BETA_BILDER'], f"neukunde-{breite}-{re.sub(r'[^a-z0-9]+','_',ort.lower()) or 'tag'}.png"), full_page=True)
    seite.set_viewport_size({'width':1400,'height':910})
    # Was ein Fach ist, steht überall dabei
    seite.goto(url+'/app#/pruefung')
    assert seite.locator('#nav-faecher a').evaluate_all('l=>l.map(a=>[a.innerText.trim(),a.dataset.marke])') == [['Gesteinskunde','VO + PS'],['Wetterkunde','VO'],['Fachenglisch 1','UE']]
    # Vor dem Klick sieht man, wo eine Wochenausgabe wartet und wo die Mitschrift, auch gleich nach dem Neuladen
    gruppen = ['Mit Wochenausgabe','Gesteinskunde','Wetterkunde','Nur Mitschrift','Fachenglisch 1']
    assert seite.locator('#nav-faecher > *').evaluate_all('l=>l.map(a=>a.innerText.trim())') == gruppen
    assert seite.evaluate("JSON.parse(merk('grund'))") == {'Fachenglisch 1':'uebung'}
    # Prüfung: der Termin kommt aus dem Syllabus, und eine Übung ist keine Vorlesung, der ein Termin fehlt
    p = seite.locator('#pruefung')
    expect(p.locator('.pf-gross')).to_contain_text('Gesteinskunde')
    expect(p.locator('.pf-gross .pf-tage')).to_have_text('30 Tage')
    teil = lambda name: p.locator('.teil', has=seite.get_by_role('heading', name=name)).locator('.pf-text > b')
    expect(teil('Termin noch offen')).to_have_text(['Wetterkunde'])
    expect(teil('Ohne Vorlesungsprüfung')).to_have_text(['Fachenglisch 1'])
    seite.goto(url+'/app#/netz')
    expect(seite.get_by_role('link', name=re.compile('Erste Ausgabe für'))).to_have_text('Erste Ausgabe für Gesteinskunde erstellen')  # nicht für die Übung
    seite.goto(url+'/app#/kalender')
    expect(seite.locator('.kal-leer').last).to_contain_text('Ohne Termine: Wetterkunde')
    # Prüfung: Die der Vorlesung steht groß da, auch wenn die Klausur im Proseminar früher ist. Steht der Tag schon im Titel, steht er nicht zweimal da
    frueher, MONATE = pruefung-datetime.timedelta(days=9), 'Jänner Februar März April Mai Juni Juli August September Oktober November Dezember'.split()
    seite.evaluate("async x=>{await notenLaden();NOTEN.pruefungen.push(x);await notenSpeichern()}", {'id':'ps','fach':'Gesteinskunde','titel':f'PS-Klausur am {frueher.day}. und {frueher.day+1}. {MONATE[frueher.month-1]}','datum':str(frueher),'quelle':'ausgabe'})
    seite.goto(url+'/app#/pruefung')
    expect(p.locator('.pf-gross .pf-tage')).to_have_text('30 Tage')
    expect(p.locator('.pf-gross .meta').first).to_contain_text(f'. Davor: PS-Klausur am {frueher.day}. und {frueher.day+1}. {MONATE[frueher.month-1]}')
    neu = frueher+datetime.timedelta(days=4)  # von Hand verschoben: Es gilt der neue Tag, nicht der im Titel
    seite.evaluate("d=>{NOTEN.pruefungen.find(x=>x.id==='ps').datum=d;zeichne()}", str(neu))
    expect(p.locator('.pf-gross .meta').first).to_contain_text(f'Davor: PS-Klausur am {neu.day}. {MONATE[neu.month-1]}')
    # Unter „Kurse“ steht, warum der Extra-Kurs fehlt, und er lässt sich zurückholen. Das bleibt dann so
    seite.goto(url+'/app#/kurse')
    expect(seite.locator('#kurse .k-tausch')).not_to_contain_text('Gipfel Labs')
    seite.get_by_text('1 davon ist kein Prüfungsfach').click()
    labs = seite.locator('#kurse .k-zeile', has_text='Gipfel Labs')
    expect(labs).to_contain_text('Darum steht er nicht bei deinen Fächern.')
    if os.getenv('BETA_BILDER'): seite.screenshot(path=os.path.join(os.environ['BETA_BILDER'], 'neukunde-1400-kurse-extra.png'), full_page=True)
    labs.get_by_role('button', name='Doch als Fach zeigen').click()
    expect(seite.locator('#nav-faecher a')).to_have_count(4)
    expect(labs).not_to_contain_text('Darum steht er nicht')
    seite.evaluate(automatik); seite.wait_for_timeout(600)
    assert seite.evaluate(profil)['aus'] == []
    seite.goto(url+'/app#/Gipfel Labs')
    expect(seite.locator('.fu-reiter a')).to_have_text(['Mitschriften'])
    # Benennt der Server ein Fach um, während es offen ist, zieht die Seite mit. Ein langer Name hat höchstens zwei Zeilen, und der Textmarker deckt beide ab
    seite.goto(url+'/app#/Wetterkunde')
    expect(seite.locator('#nav-faecher a[aria-current]')).to_have_text('Wetterkunde')
    lang = 'Wetterwissenschaftliche Lehrveranstaltung für Fortgeschrittene im Hochgebirge'
    bote = kontext.new_page(); bote.goto(url+'/recht')
    assert bote.evaluate("""async lang=>{const p='/api/gh/repos/lernhelfer/konto/contents/profil.json',a=await fetch(p).then(r=>r.json()),d=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(a.content),c=>c.charCodeAt(0))));
        d.teile={...d.teile,Wetterkunde:{'*':lang}};return (await fetch(p,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({sha:a.sha,content:btoa(unescape(encodeURIComponent(JSON.stringify(d))))})})).ok}""", lang)
    bote.close()
    seite.evaluate("standLaden(true)")
    hier = seite.locator('#nav-faecher a[aria-current]')
    expect(hier).to_have_text(lang)
    assert urllib.parse.unquote(seite.url).endswith('#/'+lang), seite.url
    m = hier.evaluate("a=>{const r=a.getBoundingClientRect(),t=a.querySelector('.nav-fach').getBoundingClientRect(),s=getComputedStyle(a).backgroundSize;return {hoch:r.height,text:t.height,zeile:parseFloat(getComputedStyle(a).lineHeight),s}}")
    assert 1.8 < m['text']/m['zeile'] < 2.2, m
    if os.getenv('BETA_BILDER'): seite.screenshot(path=os.path.join(os.environ['BETA_BILDER'], 'neukunde-1400-langer-name.png'))
    assert not fehler, fehler
    kontext.close()
    print('Neuer Kunde ok')


def plan_pruefen(browser, url):
    """Stundenplan von selbst: Der Kalender fragt einmal nach der Übungsgruppe, danach stehen die Termine da, auch zum Ändern."""
    kontext = browser.new_context(viewport={'width':1260,'height':910}, service_workers='block', reduced_motion='reduce')
    seite = kontext.new_page()
    seite.set_default_timeout(5000)
    fehler = []
    seite.on('pageerror', lambda e: fehler.append(str(e)))
    seite.goto(url+'/app')
    lv = '20'+lfu_semester()+'846106'
    dateien = {'faecher/Bauphysik.json':{'dateien':[{'datei':'UE Folien/1.pdf','art':'folien','text':'Probe'}]}, 'kurse.json':{'kurse':[{'kurs':'1','fach':'Bauphysik','titel':lv+' UE Bauphysik','art':'UE','lv':lv}]}}
    seite.evaluate("""async dateien=>{const post=(p,b,m='POST')=>fetch('/api/'+p,{method:m,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status);return r.json()});
        await post('registrieren',{email:'plan@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        for(const [p,content] of Object.entries(dateien)) await post('gh/repos/lernhelfer/konto/contents/'+p,{content},'PUT');
        for(let i=0;i<40;i++){if((await(await fetch('/api/stundenplan')).json()).gruppen.length)return;await new Promise(r=>setTimeout(r,300))}throw Error('keine Gruppen')}""",
        {p:base64.b64encode(json.dumps(x).encode()).decode() for p, x in dateien.items()})
    def bild(name, knoten='.kal-gruppe'):
        for art, breite, dunkel in (('hell',1260,False), ('dunkel',1260,True), ('handy',390,False)):
            seite.set_viewport_size({'width':breite,'height':910})
            seite.evaluate("d => { localStorage.setItem('thema', d ? 'dunkel' : 'hell'); aussehen(); }", dunkel)
            seite.wait_for_timeout(400)  # Farbübergang
            assert seite.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), name+art
            if os.getenv('BETA_BILDER'):
                seite.locator(knoten).scroll_into_view_if_needed()
                seite.screenshot(path=str(Path(os.environ['BETA_BILDER'])/f'{name}-{art}.png'))
        seite.set_viewport_size({'width':1260,'height':910})
        seite.evaluate("localStorage.setItem('thema','hell');aussehen()")
    seite.goto(url+'/app#/kalender')
    seite.reload()
    frage = seite.locator('.kal-gruppe')
    expect(frage).to_contain_text('Welche Gruppe hast du in UE Bauphysik?')
    expect(frage.get_by_role('button')).to_have_count(6)
    bild('plan-frage')
    frage.get_by_role('button', name='Gruppe 2').click()
    expect(frage).to_have_count(0)
    expect(seite.locator('.kal-eintrag')).to_have_count(1)
    expect(seite.locator('.kal-eintrag')).to_contain_text(re.compile('1[12]:00–1[23]:30'))  # Winter- oder Sommerzeit
    expect(seite.locator('.kal-eintrag b')).to_have_text('Bauphysik UE')
    liste = seite.locator('.kal-liste')
    expect(liste).to_contain_text('Von selbst aus LFU:online, 2 Termine')
    expect(liste.get_by_role('button', name='Entfernen')).to_have_count(0)
    bild('plan-da', '.kal-liste')
    seite.reload()
    expect(seite.locator('.kal-eintrag')).to_have_count(1)
    assert frage.count() == 0  # nur einmal gefragt
    seite.locator('#kal-eigene > summary').click()
    liste.get_by_role('button', name='Gruppe ändern: UE Bauphysik').click()
    expect(frage.locator('[aria-pressed=true]')).to_contain_text('Gruppe 2')
    frage.get_by_role('button', name='Gruppe 3').click()
    expect(frage).to_have_count(0)
    assert '846106-3' in seite.evaluate("gh('kalender/LFU.ics')") and '846106-2' not in seite.evaluate("gh('kalender/LFU.ics')")
    # Lädt man die Datei auch noch selbst hoch, steht nichts doppelt
    seite.evaluate("""async()=>{const t=(await gh('kalender/LFU.ics')).replace('PRODID:-//Lernhelfer//LFU//DE','PRODID:-//Uni//DE');await kalenderHochladen([new File([t],'meine.ics')])}""")
    expect(seite.locator('.kal-eintrag')).to_have_count(1)
    assert not fehler, fehler
    kontext.close()


def lesen_pruefen(browser, url):
    """Eine Ausgabe lesen: oben eine Frage zum Antippen, nie mehr als 120 Wörter am Stück, die echten Folien am Teil, „Weiterlesen“, am Ende der Stempel und die nächste Vorlesung."""
    kontext = browser.new_context(viewport={'width':390,'height':780}, reduced_motion='reduce', service_workers='block')
    seite = kontext.new_page()
    seite.set_default_timeout(5000)
    fehler, geholt = [], []
    seite.on('pageerror', lambda e: fehler.append(str(e)))
    seite.on('request', lambda q: '/api/original?' in q.url and q.method == 'GET' and geholt.append(q.headers.get('range')))
    heute = datetime.date.today()
    neu, alt, vorbei = (str(heute-datetime.timedelta(days=n)) for n in (1,8,30))
    begriffe = {'Grenzkosten':'Was im Monopol die letzte zusätzliche Einheit kostet', 'Nachfrageverschiebungskurve':'Die ganze Kurve wandert', 'Privater Wert':'Der private Wert ist der eigene Nutzen',
                'Verkaufsoption':'Recht auf einen festen Preis', 'Put-Option':'Englische Bezeichnung für eine Verkaufsoption', 'Fixkosten':'Fallen auch ohne Produktion an', 'Durchschnittskosten':'Gesamte Kosten geteilt durch die Menge',
                'Umsatz':'Preis mal verkaufte Menge', 'Monopol':'Nur ein Anbieter am ganzen Markt', 'Integral':'Fläche unter der Kurve ∫a^b f(x)dx'}
    lang = ' '.join(f'Satz {i} sagt, was eine Einheit mehr wirklich kostet und warum das zählt.' for i in range(1,31))
    ausgabe = lambda titel, todo, **mehr: f"""## Zusammenfassung
**Das Wichtigste**
- Die Grenzkosten sind die Kosten der letzten Einheit.
- Ein Monopol ist der einzige Anbieter.
- Das merkt man {'am Preis, an der Menge, an der Auswahl im Laden und '*4}am Ende auf dem Konto.
- Die Menge sinkt.

### Umsatz: Was kostet eine Einheit mehr?
*Quelle: Einheit 1.pdf, S. 2–3, 9*

Die Durchschnittskosten sind die Kosten je Stück, das Integral ist ihre Summe. {lang}

Die Fixkosten bleiben dabei gleich. {lang}

#### Check: Was sind Grenzkosten?
Die Kosten der letzten Einheit.

### Wer bestimmt den Preis?
Im Monopol der Anbieter.

#### Check: Was ist ein Monopol?
Nur ein Anbieter.

## Übungsaufgaben
### Laden
Rechne den Umsatz für 3 Stück zu 2 € aus.
#### Lösung
{lang.replace(' Satz', chr(10)*2+'Satz')}

6 €

```json
""" + json.dumps({'schlagzeile':titel, 'todo':todo, 'termine':[], **mehr, 'begriffe':[{'begriff':b,'definition':d} for b, d in begriffe.items()]}) + '\n```'
    dateien = {f'lernseiten/VWL/{neu}.md':ausgabe('Kosten', [f'Aufgabe {i}' for i in range(1,6)]), f'lernseiten/VWL/{alt}.md':ausgabe('Märkte', ['Damals dran']),
               f'lernseiten/Recht/{alt}.md':ausgabe('Verträge', []).replace('Ein Monopol ist der einzige Anbieter', 'Ein Vertrag braucht zwei', 1).replace('am Ende auf dem Konto', 'an der Verkaufsoption', 1),
               f'lernseiten/Statistik/{vorbei}.md':ausgabe('Streuung', ['Längst vorbei'], erwartung={'was':'Klausur Statistik','datum':str(heute+datetime.timedelta(days=3))}),
               **{f'faecher/{f}.json':json.dumps({'dateien':[{'datei':d,'art':'folien','text':x,'hochgeladen':alt,'lesart':2} for d, x in [('VO/Einheit 1.pdf','[Seite 1] Kosten'), ('UE/1.pdf','[Seite 1]\nAgenda 2030\nErasmus-Programm Wirtschaft\nUniversität Musterstadt\n[Seite 2]\nAgenda für heute\n12.11.2026\n1. Rückblick\n2. Nachfrage und Angebot\nSeite 2 von 30\n3. Elastizität')][:1+(f=='Statistik')]]}) for f in ('VWL','Recht','Statistik')}}
    blatt = kontext.new_page()
    blatt.set_content(''.join(f'<h1 style="break-after:page">Folie {i}</h1>' for i in (1,2))+'<h1>Folie 3</h1>')
    pdf = blatt.pdf(width='960px', height='540px')
    blatt.close()
    seite.goto(url+'/app')
    seite.evaluate("""async([dateien,q,pdf])=>{const los=(p,o)=>fetch('/api/'+p,o).then(r=>{if(!r.ok)throw Error(p+r.status)}), post=(p,b,method='POST')=>los(p,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
        await post('registrieren',{email:'lesen-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        for(const [p,content] of Object.entries(dateien)) await post('gh/repos/lernhelfer/konto/contents/'+p,{content},'PUT');
        await los('original?'+new URLSearchParams(q),{method:'PUT',body:Uint8Array.fromBase64(pdf)})}""",
        [{p:base64.b64encode(t.encode()).decode() for p, t in dateien.items()}, {'fach':'VWL','datei':'VO/Einheit 1.pdf','hash':hashlib.sha256(pdf).hexdigest(),'n':0,'teile':1}, base64.b64encode(pdf).decode()])
    knopf = lambda name, wo=seite: wo.get_by_role('button', name=name, exact=True)
    teil = seite.locator('.artikel .lernteil')
    strecke = lambda: seite.evaluate("""()=>{let n=0,max=0;const r=document.createRange(),geh=e=>{for(const k of e.childNodes){
        if(k.nodeType===3){r.selectNodeContents(k);if(r.getClientRects().length)n+=k.data.match(/[\\p{L}\\d]+/gu)?.length||0;max=Math.max(max,n);continue}
        if(k.nodeType!==1||!k.checkVisibility())continue;
        const bruch=k.matches('button,summary,img,textarea,input,.knopf,.bl-rest');if(bruch)n=0;geh(k);if(bruch)n=0}};geh(document.querySelector('#ausgabe'));return max}""")
    def oeffnen(tag=neu):
        seite.goto(url+'/app#/VWL/'+tag)
        seite.reload()
        expect(seite.locator('#ausgabe .bl-ende')).to_have_count(1)
    oeffnen()

    # Gleich unter „Das Wichtigste“ eine Frage: antippen statt schreiben, und sie verrät ihre Antwort nicht
    oben = seite.locator('.kern .bl-oben')
    expect(oben).to_be_visible()
    satz = oben.locator('.bl-frage').inner_text()
    antwort = next(b for b, d in begriffe.items() if d in satz)
    assert antwort in ('Grenzkosten','Monopol') and antwort not in satz, satz  # nach dem, was gerade zu lesen war
    knopf(antwort, oben).click()
    expect(oben).to_contain_text('Genau: '+antwort)
    # Der Kasten zeigt zuerst nur, was neben die Frage passt
    punkte = seite.locator('.kern li')
    assert not punkte.nth(2).is_visible() and not punkte.last.is_visible()
    knopf('Noch 2 Punkte', seite.locator('.kern')).click()
    expect(punkte.last).to_be_visible()
    knopf('Weiter bei Teil 1', oben).click()
    expect(teil.first).to_have_attribute('open','')
    expect(teil.first).to_be_in_viewport()
    expect(teil.first.locator('summary').first).to_be_focused()  # sonst springt der nächste Tab zurück nach oben

    # Mitten im Teil: erst nach der Erklärung. „Umsatz“ steht nur im Titel, „Integral“ hat eine Formel als Text, „Fixkosten“ kommen erst danach
    expect(teil.first.locator('.nz-wort').first).to_be_visible()
    mitten = teil.first.locator('.bl-mitten .bl-frage').all_text_contents()
    assert [b for s in mitten for b, d in begriffe.items() if d in s] == ['Durchschnittskosten','Fixkosten'], mitten
    assert not seite.locator('.bl-probe .nz-wort').count()  # eine Frage verrät nie, was ein Begriff heißt

    # Nie mehr als 120 Wörter am Stück; was hinter „Weiterlesen“ steht, bleibt offen, auch nach dem nächsten Zeichnen
    assert strecke() <= 120, strecke()
    halt = teil.first.locator('.bl-halt')
    expect(halt.first).to_be_visible()
    rest = teil.first.locator('.bl-rest').first
    assert rest.get_attribute('hidden') == 'until-found' and not rest.is_visible()
    assert rest.evaluate('e=>getComputedStyle(e).display') != 'none'  # sonst findet die Suche im Browser nichts darin
    while halt.locator('visible=true').count():
        assert strecke() <= 120, strecke()
        halt.locator('visible=true').first.locator('button').click()
    expect(rest).to_be_visible()
    # Ein nachgezeichnetes Schaubild steht vor der Check-Frage, und was man geöffnet hat, bleibt offen
    seite.evaluate("""async tag=>{bilderNach=async text=>({text,neu:[{i:0,bild:{}}]}); bildSvg=()=>el('figure',{class:'bild'},'Schaubild'); await bilderSpaeter('VWL',tag)}""", neu)
    expect(teil.first.locator('.bild + .fw-frage')).to_have_count(1)
    seite.evaluate('zeichne()')
    expect(seite.locator('#ausgabe .bild')).to_have_count(0)
    expect(halt).to_have_count(0)

    # Die echten Folien: Seite 9 gibt es nicht, also bleiben zwei. Groß mit Pfeiltasten, „Zurück“ schließt nur die Folie
    folien = teil.first.locator('.folie')
    teil.first.locator('.teil-quelle').scroll_into_view_if_needed()
    expect(folien).to_have_count(2)
    expect(folien.locator('img')).to_have_count(2)
    assert len(geholt) <= 2, geholt  # je PDF einmal, nicht je Folie
    folien.first.click()
    gross = seite.locator('.folie-gross')
    expect(gross).to_contain_text('Folie 2 · 1 von 2')
    breit = lambda: seite.evaluate("(b=>b.scrollWidth-b.clientWidth)(document.querySelector('.folie-gross .blatt'))")
    assert breit() <= 1, breit()  # erst die ganze Folie, ein Tipp holt sie näher
    gross.locator('img').click()
    assert breit() > 300, breit()
    seite.keyboard.press('ArrowRight')
    expect(gross).to_contain_text('Folie 3 · 2 von 2')
    assert breit() <= 1, breit()
    expect(knopf('Nächste', gross)).to_be_disabled()
    seite.go_back()
    expect(gross).to_be_hidden()
    assert seite.url.endswith('/VWL/'+neu), seite.url
    folien.first.click()
    seite.keyboard.press('Escape')
    expect(gross).to_be_hidden()
    expect(teil.first).to_be_visible()

    # Teil für Teil: gewusst klappt zu und öffnet den nächsten; am Ende der Stempel und die nächste ungelesene Vorlesung
    ende = seite.locator('.bl-ende')
    teil.first.locator('.fw-frage > summary').click()
    knopf('Gewusst', teil.first).click()
    expect(teil.nth(1)).to_have_attribute('open','')
    expect(ende).to_contain_text('1 von 2 Teilen verstanden')
    expect(teil.nth(1).locator('summary').first).to_be_focused()
    expect(teil.first.locator('summary').first).to_contain_text('Teil 1, verstanden')
    teil.nth(1).locator('.fw-frage > summary').click()
    knopf('Gewusst', teil.nth(1)).click()
    expect(ende).to_contain_text('Alle 2 Teile verstanden')
    expect(ende.locator('.bl-stempel')).to_be_visible()
    expect(ende.get_by_role('link', name='Weiter mit Recht')).to_have_attribute('href', '#/Recht/'+alt)

    # Üben: nie eine Frage, in der ihre Antwort noch dasteht, nie zwei richtige zur Wahl. Zurück geht es dorthin, wo man war
    knopf('Diese Vorlesung üben', ende).click()
    runde, gefragt = seite.locator('.bl-training'), []
    assert seite.url.endswith('/test')
    while True:
        wahl = runde.locator('.bl-optionen button').all_text_contents()
        gefragt.append((runde.locator('.bl-frage').inner_text(), wahl))
        knopf('Keine Ahnung' if wahl else 'Lösung zeigen', runde).click()
        if not wahl: knopf('Nochmal üben', runde).click()
        if not knopf('Nächste Frage', runde).count(): break
        knopf('Nächste Frage', runde).click()
    assert len(gefragt) == len(begriffe)-1+3 and not any('private Wert' in f or {'Verkaufsoption','Put-Option'} <= set(w) for f, w in gefragt), gefragt
    seite.evaluate('zeichne()')
    knopf('Zurück zur Ausgabe').click()
    assert seite.url.endswith('/VWL/'+neu), seite.url
    expect(seite.locator('.artikel .lernteil[open] > summary')).to_be_focused()
    expect(seite.locator('.artikel .lernteil[open] > summary')).to_be_in_viewport()
    assert seite.evaluate('ort===location.hash')  # sonst springt die Seite beim nächsten Zeichnen nach oben
    seite.locator('.artikel .lernteil[open] > summary').click()

    # Höchstens drei Aufgaben offen da, der Rest hinter „Noch 2“; bei einer älteren Ausgabe liegt das Nächste von damals ganz unten
    klar = seite.locator('.klar')
    expect(klar.locator('.haken:visible')).to_have_count(3)
    klar.get_by_text('Noch 2').click()
    expect(klar.locator('.haken:visible')).to_have_count(5)
    # Übung: die lange Lösung kommt schrittweise
    aufgabe = seite.locator('#teil-uebungen .aufgabe')
    expect(aufgabe).to_be_hidden()
    knopf('Üben', seite.locator('.abschnitte')).click()
    seite.get_by_text('1 Übungsaufgabe', exact=True).click()
    expect(aufgabe).not_to_have_attribute('open','')
    aufgabe.locator('> summary').click()
    aufgabe.locator('.loesung > summary').click()
    assert strecke() <= 120 and not aufgabe.get_by_text('6 €').is_visible()
    while knopf('Nächster Schritt', aufgabe).is_visible(): knopf('Nächster Schritt', aufgabe).click()
    expect(aufgabe.get_by_text('6 €')).to_be_visible()
    knopf('Nochmal üben', aufgabe).click()
    expect(aufgabe.locator('.bl-reihe')).to_be_focused()
    # Lexikon: erst umdrehen, dann urteilen
    lexikon = seite.locator('#teil-lexikon')
    lexikon.locator('> summary').click()
    expect(knopf('Gewusst', lexikon)).to_have_count(0)
    knopf('Umdrehen', lexikon).click()
    seite.wait_for_timeout(260)  # ein Doppeltipp ist noch kein Urteil
    knopf('Gewusst', lexikon).click()
    expect(lexikon).to_contain_text('1 von 10 gewusst')
    expect(knopf('Gewusst', lexikon)).to_have_count(0)
    seite.set_viewport_size({'width':320,'height':640})
    expect(lexikon.locator('.karte:not(.geht) .begriff')).to_have_text('Nachfrageverschiebungskurve')
    assert lexikon.locator('.karte:not(.geht) .begriff').evaluate('e=>e.scrollWidth<=e.clientWidth')
    assert seite.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    # „Steht auch in“: Der Begriff liegt in der anderen Ausgabe hinter „Weiterlesen“
    seite.locator('.artikel .lernteil summary').first.click()
    seite.locator('.artikel .nz-wort', has_text='Fixkosten').first.click()
    seite.locator(f'a[href="#/VWL/{alt}"]').filter(visible=True).first.click()
    expect(seite.locator('.nz-da')).to_have_text('Fixkosten')
    expect(seite.locator('.nz-da')).to_be_in_viewport()
    # „Bis zum nächsten Mal“ gilt nur, bis es da war; eine Klausur, die noch kommt, bleibt oben
    damals = seite.locator('#teil-nachschlagen .liste', has_text='Was damals zu tun war')
    oeffnen(alt)
    expect(klar).to_be_hidden()
    damals.locator('> summary').click()
    expect(klar).to_contain_text('Damals dran')
    seite.goto(url+'/app#/Statistik/'+vorbei)
    expect(seite.locator('#ausgabe > .klar')).to_contain_text('Klausur Statistik')
    expect(seite.locator('#ausgabe > .klar')).not_to_contain_text('Längst vorbei')
    damals.locator('> summary').click()
    expect(damals.locator('.klar')).to_contain_text('Längst vorbei')
    # Hängt die Liste der Folien, steht die Ausgabe trotzdem da. In aufgeteilten Fächern gehören sie zum Teil, nicht zum Ordner
    haengt, frei = [], []
    seite.route('**/api/original/wo', lambda r: r.continue_() if frei else haengt.append(r))
    oeffnen(alt)
    frei.append(True)
    # Wer schreibt, behält Cursor und Text: wenn das Urteil kommt, wenn der Kalender spät kommt und wenn „Passt“ kommt, während man schon beim nächsten Teil ist
    urteile = []
    seite.route('**/api/check', lambda r: urteile.append(r))
    def schreiben(n):
        if teil.nth(n).get_attribute('open') is None: teil.nth(n).locator('> summary').click()
        while teil.nth(n).locator('.bl-halt button:visible').count(): teil.nth(n).locator('.bl-halt button:visible').first.click()
        teil.nth(n).get_by_role('button', name='Lieber aufschreiben').click()
        return teil.nth(n).locator('textarea')
    feld = schreiben(0)
    feld.fill('Die Kosten der letzten Einheit')
    knopf('Antwort prüfen', teil.first).click()
    feld.click()
    seite.keyboard.press('Control+End')
    seite.keyboard.type(', sagt')
    urteile[0].fulfill(json={'bestanden':False,'grund':'Fast.'})
    expect(teil.first).to_contain_text('Noch nicht. Fast.')
    seite.keyboard.type(' er ')
    seite.evaluate('kalenderNachladen()')
    seite.wait_for_timeout(300)
    expect(feld).to_have_value('Die Kosten der letzten Einheit, sagt er ')
    expect(feld).to_be_focused()
    knopf('Nochmal prüfen', teil.first).click()
    zweites = schreiben(1)
    seite.keyboard.type('Nur')
    urteile[1].fulfill(json={'bestanden':True,'grund':'Genau.'})
    expect(teil.first.locator('summary').first).to_contain_text('Teil 1, verstanden')
    seite.keyboard.type(' einer')
    expect(zweites).to_have_value('Nur einer')
    expect(teil.first).to_have_attribute('open','')
    knopf('Weiter', teil.first).click()
    expect(teil.first).not_to_have_attribute('open','')
    assert not seite.evaluate("()=>{const h=el('input',{type:'checkbox'});document.body.append(h);h.focus();const s=schreibt();h.remove();return s}")  # ein Häkchen ist kein Schreiben
    # Auf den Lernstand wartet die Ausgabe, auf sonst nichts. Folien und Semesterplan kommen nach, jedes an seine Stelle, und wer schreibt, schreibt weiter
    warten = {'lernstellen':[], 'pruefungsstoff':[], 'original/wo':[]}
    halten = lambda r: warten[next(n for n in warten if n in r.request.url)].append(r)
    plan = {f:{'rahmen':{'plan':[{'datum':d,'titel':d} for d in tage]}} for f, tage in {'VWL':[alt,neu], 'Statistik':[vorbei,str(heute+datetime.timedelta(days=5))]}.items()}
    def nachliefern():
        while warten['pruefungsstoff']: warten['pruefungsstoff'].pop().fulfill(json={'content':base64.b64encode(json.dumps(plan).encode()).decode(), 'sha':'x'})
        while warten['original/wo']: warten['original/wo'].pop().continue_()
    seite.route(re.compile('|'.join(warten)), halten)
    seite.goto(url+'/app#/VWL/'+alt)
    seite.reload()
    seite.wait_for_timeout(700)
    expect(seite.locator('#ausgabe .bl-ende')).to_have_count(0)
    while warten['lernstellen']: warten['lernstellen'].pop().continue_()
    expect(seite.locator('#ausgabe .bl-ende')).to_have_count(1)
    expect(seite.locator('#ausgabe .zurueck')).to_have_text('Alle Ausgaben in VWL')
    expect(folien).to_have_count(0)
    nummer = seite.locator('#ausgabe .unterzeile')
    expect(nummer).not_to_contain_text('VO')
    feld = schreiben(1)
    seite.keyboard.type('Die ')
    nachliefern()
    expect(nummer).to_contain_text('VO 1')
    expect(folien.first).to_be_attached()
    seite.keyboard.type('Kosten')
    expect(feld).to_have_value('Die Kosten')
    seite.goto(url+'/app#/Statistik/'+vorbei)
    seite.reload()
    while not warten['lernstellen']: seite.wait_for_timeout(20)
    warten['lernstellen'].pop().continue_()
    expect(damals).to_have_count(1)
    nachliefern()
    expect(seite.locator('#ausgabe > .klar')).to_contain_text('Längst vorbei')  # laut Semesterplan ist die nächste erst in fünf Tagen
    expect(damals).to_have_count(0)
    seite.unroute(re.compile('|'.join(warten)), halten)
    for l in warten.values():
        while l: l.pop().continue_()
    # Alter Link, und die Ausgabe lädt nicht: Da steht die Meldung, nicht die Ausgabe von vorhin
    weg = lambda r: r.abort()
    seite.route(re.compile(neu+r'\.md'), weg)
    oeffnen(alt)
    seite.goto(url+f'/app#/VWL/{neu}/los/0')
    expect(seite.locator('#ausgabe .bl-ende')).to_have_count(0)
    expect(seite.locator('#ausgabe h1')).to_have_text('VWL')
    seite.unroute(re.compile(neu+r'\.md'), weg)
    # Wer weitergeht, bevor sie steht, behält die neue Adresse
    spaet = []
    seite.route(re.compile(neu+r'\.md'), lambda r: spaet.append(r))
    seite.goto(url+'/app#/VWL/'+alt)
    expect(seite.locator('#ausgabe .bl-ende')).to_have_count(1)
    seite.goto(url+f'/app#/VWL/{neu}/los/0')
    while not spaet: seite.wait_for_timeout(20)
    seite.goto(url+'/app#/suche')
    seite.unroute(re.compile(neu+r'\.md'))
    for r in spaet: r.continue_()
    seite.wait_for_timeout(300)
    assert seite.url.endswith('#/suche'), seite.url
    # Was nach dem Zeichnen noch lädt, hält die kurze Adresse nicht auf und wirft niemanden nach oben, der schon liest
    vorschau = []
    seite.route('**/api/ausgaben-vorschau*', lambda r: vorschau.append(r))
    oeffnen(alt)
    seite.goto(url+f'/app#/VWL/{neu}/los/0')
    expect(seite).to_have_url(re.compile(neu+'$'))
    seite.goto(url+'/app#/VWL/'+alt)
    expect(seite.locator('#ausgabe .ausgabe-kopf')).to_contain_text('Märkte')
    seite.wait_for_timeout(300)
    seite.evaluate('scrollTo(0,300)')
    assert vorschau
    seite.unroute('**/api/ausgaben-vorschau*')
    for r in vorschau: r.continue_()
    seite.wait_for_timeout(400)
    assert seite.evaluate('scrollY') == 300, seite.evaluate('scrollY')
    # Übung: Die Einheit heißt nach den Punkten ihrer Folie „Agenda“, nicht nach Nummer, Datum oder Seitenzahl. Ohne Folien verspricht der Knopf keine
    ue = {'fach':'Statistik','tag':str(heute+datetime.timedelta(days=2)),'lv':'UE Statistik','titel':'UE Statistik','folien':[{'datei':'UE/1.pdf','von':'Statistik'}]}
    seite.route('**/api/mein-tag', lambda r: r.fulfill(json={'liste':[ue],'gelesen':[]}))
    seite.goto(url+'/app#/Statistik')
    seite.evaluate("t=>{KAL=[{name:'Probe',termine:[{fach:'Statistik',art:'UE',lv:'UE Statistik',datum:t}]}];return zeichne()}", ue['tag'])
    expect(seite.locator('#ausgabe .fu-titel')).to_have_text('Nachfrage und Angebot · Elastizität')
    expect(seite.get_by_role('link', name='Mitschrift zu UE 1')).to_be_visible()
    ue['folien'] = []
    seite.evaluate('zeichne()')
    expect(seite.get_by_role('link', name='Mitschrift zu UE 1')).to_be_visible()
    # Der Zettel („Serie“) und die Statuszeile stehen beide oben: Solange er da ist, wartet sie
    assert seite.evaluate("()=>{const z=el('div',{role:'status'},el('div',{class:'b-zettel'})),s=$('status');document.body.append(z);s.classList.add('frisch');const o=getComputedStyle(s).opacity;z.remove();return o}") == '0'
    seite.evaluate("PROFIL.teile={VWL:{VO:'Recht'}}")
    seite.goto(url+'/app#/Recht/'+alt)
    expect(seite.locator('#ausgabe h1')).to_have_text('Recht')
    teil.first.locator('.teil-quelle').scroll_into_view_if_needed()
    expect(folien.locator('img')).to_have_count(2)
    # Kommt man zurück, zeigt der Kasten oben dieselben Punkte wie vorhin, auch wenn nur eine Frage dazu passte
    kasten = seite.locator('#ausgabe .kern').inner_text()
    seite.evaluate('zeichne()')
    assert seite.locator('#ausgabe .kern').inner_text() == kasten
    # Falsches lässt sich markieren und melden, auch die Lösung einer Übungsaufgabe; das Menü passt aufs Handy
    seite.evaluate("()=>{const p=[...document.querySelectorAll('#ausgabe .text p')].find(x=>x.getClientRects().length&&x.textContent.length>40),r=document.createRange();r.selectNodeContents(p);r.setEnd(p.firstChild,Math.min(30,p.firstChild.length));getSelection().removeAllRanges();getSelection().addRange(r)}")
    expect(seite.locator('#t-auswahl')).to_be_visible()
    assert seite.evaluate("()=>{const r=document.querySelector('#t-auswahl').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth}")
    seite.locator('#t-auswahl [data-art=falsch]').click()
    expect(seite.locator('#meldung')).to_contain_text('Die KI kann sich irren.')
    seite.locator('#meldung').get_by_role('button', name='Abbrechen').click()
    for kopf in ('Lösung', 'Lösung und Rechenweg'):  # die zweite schrieb die Automatik: Die Lösung stand offen unter der Aufgabe
        assert seite.evaluate("k=>uebungen('### Laden\\nWie viel?\\n#### '+k+'\\n6 €').querySelectorAll('.loesung > .stimmt-nicht').length", kopf) == 1, kopf
    # Ohne Kasten „Das Wichtigste“ nur ganze Sätze. Mit nur einem Teil bleibt das Schreiben erreichbar
    # Nennt die KI einen Begriff zweimal, gibt es ihn nur einmal, mit der ersten Erklärung
    assert seite.evaluate("t=>zerlege(t,'2026-01-01').begriffe.map(b=>b.begriff+b.definition)", '## Auf einen Blick\n- x\n\n```json\n{"begriffe":[{"begriff":"Rotation","definition":"1"},{"begriff":"Rotation ","definition":"2"},{"begriff":"Rente","definition":"3"}]}\n```') == ['Rotation1', 'Rente3']
    assert seite.evaluate("t=>BetaLernen.wichtigstes(zerlege(t,'2026-01-01')).map(x=>x.satz)", '## Zusammenfassung\n### Teil\nMerke:\n\nDie Menge sinkt z. B. Unternehmen zuliebe.\n\nTypische Fehler:\n\n- Umsatz ist Gewinn.\n\n| a | b |\n|---|---|\n| 1 | 2. |') == ['Die Menge sinkt z. B. Unternehmen zuliebe.']
    assert seite.evaluate("()=>{const t=aufbereiten(markdown(el('div'),'### Teil\\n\\nText\\n\\n#### Check: Was?\\nDas.'),'text',{f:'VWL',datum:'2026-01-01'});return [...t.querySelectorAll('button')].filter(b=>/aufschreiben/.test(b.textContent)&&!b.closest('details')).length}") == 1
    for r in haengt: r.abort()
    assert not fehler, fehler
    kontext.close()
    print('Ausgabe lesen ok')


def lernzettel_pruefen(browser, url):
    """Nach dem Lesen eine Aufgabe zum Antippen, vor der Prüfung je Vorlesung ein Lernzettel. Fehlt beides, bleibt die Ausgabe, wie sie war."""
    kontext = browser.new_context(viewport={'width':390,'height':780}, reduced_motion='reduce', service_workers='block')
    seite = kontext.new_page()
    seite.set_default_timeout(5000)
    fehler, gefragt = [], []
    seite.on('pageerror', lambda e: fehler.append(str(e)))
    heute = datetime.date.today()
    neu, alt = (str(heute-datetime.timedelta(days=n)) for n in (1,8))
    ausgabe = lambda titel: '## Zusammenfassung\n### Umsatz\nDer Umsatz ist Preis mal Menge.\n\n## Formeln Schritt für Schritt\n### Umsatz\n\\[U = p \\cdot x\\]\n\n## Übungsaufgaben\n### Laden\nRechne.\n#### Lösung\n6 €\n\n```json\n' + json.dumps({'schlagzeile':titel, 'todo':[], 'termine':[], 'begriffe':[]}) + '\n```'
    seite.goto(url+'/app')
    seite.evaluate("""async dateien=>{const post=(p,b,method="POST")=>fetch("/api/"+p,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post("registrieren",{email:"zettel-probe@student.uibk.ac.at",passwort:"nur-lokales-testkonto",agb:true}); await post("pc",{});
        for(const [p,content] of Object.entries(dateien)) await post("gh/repos/lernhelfer/konto/contents/"+p,{content},"PUT")}""",
        {p:base64.b64encode(t.encode()).decode() for p, t in {f'lernseiten/VWL/{neu}.md':ausgabe('Kosten'), f'lernseiten/VWL/{alt}.md':ausgabe('Märkte'), 'faecher/VWL.json':json.dumps({'dateien':[]})}.items()})
    zeile = lambda n, formel='': {'name':n, 'formel':formel, 'merke':f'Merke {n}: 1,05^3 und P_D bei P* = 8', 'falle':'So ist es richtig.'}
    schritte = [{'frage':f'Frage {i}?', 'wahl':[['Falsch', 'Weil das der Nachbar ist.'], [f'Richtig {i}'], ['Auch falsch', 'Weil nicht.']], 'zeile':['Name', f'2 · 3 = **{i}**']} for i in (1,2,3)]
    da, kommt = {}, [neu]
    halten, gehalten = [], []
    def antwort(route):
        tage = urllib.parse.parse_qs(urllib.parse.urlparse(route.request.url).query)['tage'][0].split(',')
        gefragt.append(tage)
        senden = lambda: route.fulfill(json={'da':{t:da[t] for t in tage if t in da}, 'kommt':[t for t in tage if t in kommt]})
        if tage in halten: gehalten.append(senden)
        else: senden()
    seite.route('**/api/lernzettel?*', antwort)
    seite.clock.install()
    seite.goto(url+f'/app#/VWL/{neu}')
    seite.reload()
    ueben, nach = seite.locator('#teil-ueben'), seite.locator('#teil-nachschlagen')
    expect(ueben.locator('.lz-platz')).to_contain_text('entsteht gerade eine Aufgabe zum Antippen')
    expect(ueben.locator('#teil-uebungen')).to_have_count(1)
    da[neu], kommt[:] = {'aufgabe':{'titel':'Steuer', 'text':'Es gilt \\(Q=1\\).', 'schritte':schritte}, 'zettel':{'beispiel':'100 Euro', 'zeilen':[zeile('Umsatz', 'U=p\\cdot x'), zeile('Gewinn'), {**zeile('Kosten'), 'merke':r'Also \(\pi(400)=-6\,400\,000+9\,600\,000-1\,200\,000=2\,000\,000\) Euro.', 'falle':r'\(L=\left]-\infty,-2\right[\cup\left]3,\infty\right[\not=\{1+2\}=**96**\)'}]}}, []
    seite.clock.fast_forward(6500)  # kommt nach, ohne Neuladen
    tipp, bogen = ueben.locator('.lz-tipp'), ueben.locator('.lz-bogen li')
    expect(tipp).to_contain_text('Frage 1?')
    expect(nach.locator('.zeilen').first.locator('> details').nth(0)).to_have_id('teil-zettel')
    expect(nach.locator('#teil-uebungen, #teil-formeln')).to_have_count(2)
    assert ueben.locator('.zeilen > details').count() == 1, 'nur die Frage bleibt'
    hoch = tipp.bounding_box()['height']
    tipp.get_by_role('button', name='Falsch', exact=True).click()
    expect(tipp).to_contain_text('Weil das der Nachbar ist.')
    expect(tipp.locator('.lz-antippen').first).to_be_disabled()
    expect(bogen.nth(0)).to_have_text('1')
    for i in (1,2,3):
        tipp.get_by_role('button', name=f'Richtig {i}').click()
        expect(bogen.nth(i-1)).to_have_text(f'Name2 · 3 = {i}')
        if i == 2: assert tipp.bounding_box()['height'] >= hoch, 'das Blatt darunter springt nicht hoch'
        seite.clock.fast_forward(1000)
    expect(tipp).to_contain_text('Dein Blatt ist voll')
    tipp.get_by_role('button', name='Lernzettel ansehen').click()
    blatt = nach.locator('#teil-zettel .lz-blatt')
    assert not seite.evaluate('document.documentElement.scrollWidth > innerWidth'), 'auch eine lange Formel im Satz ragt am Handy nicht hinaus'
    lang = blatt.locator('.lz-merke').nth(2).locator('.formel')
    expect(lang).to_have_count(1)  # angetippt erklärt sie sich als Ganzes
    assert [re.sub(r'[^\w()=+−]', '', t) for t in lang.locator('math').all_text_contents()] == ['π(400)', '=−6400000', '+9600000', '−1200000', '=2000000']
    offen = blatt.locator('li').nth(2).locator('.lz-falle .formel')
    assert offen.locator('math').all_text_contents()[0].startswith('L') and '*' not in offen.inner_text() and not offen.locator('.katex-error').count(), 'offene Intervalle bleiben ganz'
    expect(blatt.locator('li')).to_have_count(3)
    expect(blatt.locator('li').nth(1).locator('sup')).to_have_text('3')
    expect(blatt.locator('li').nth(1).locator('sub')).to_have_text('D')
    expect(blatt.locator('li').nth(1)).to_contain_text('P* = 8')
    blatt.get_by_role('button', name='Abdecken und abfragen').click()
    expect(blatt.locator('.lz-decke:visible')).to_have_count(3)
    blatt.locator('.lz-decke').first.click()
    expect(blatt.locator('.lz-decke:visible')).to_have_count(2)
    tipp.get_by_role('button', name='Nochmal von vorn').click()
    expect(tipp).to_contain_text('Frage 1?')
    assert seite.evaluate("t => t.map(texBruch)", [r'2/\sqrt3', r'\sqrt3/2', r'\sqrt 3/2', r'2/\sqrt{3}+1', r'\frac12/3', r'1/\sqrt x_1', r'\sqrt\pi/2', r'\Delta Q/Q']) == [
        r'\frac{2}{\sqrt3}', r'\frac{\sqrt3}{2}', r'\frac{\sqrt 3}{2}', r'\frac{2}{\sqrt{3}}+1', r'\frac{\frac12}{3}', r'\frac{1}{\sqrt x_1}', r'\frac{\sqrt\pi}{2}', r'\frac{\Delta Q}{Q}']
    # Die Ausgabe ist neu geschrieben, der neue Zettel entsteht noch: Der alte bleibt einmal stehen, eine angefangene Aufgabe auch, und beim nächsten Öffnen ist der neue da
    da[alt] = {'aufgabe':None, 'zettel':{'beispiel':'', 'zeilen':[zeile('Markt'), zeile('Preis'), zeile('Menge')]}}
    kommt[:] = [neu]
    seite.goto(url+f'/app#/VWL/{alt}')
    expect(nach.locator('#teil-zettel')).to_contain_text('Merke Markt')
    seite.goto(url+f'/app#/VWL/{neu}')
    tipp.get_by_role('button', name='Richtig 1').click()
    seite.clock.fast_forward(1000)
    for _ in range(3): seite.clock.fast_forward(6500)
    expect(tipp).to_contain_text('Frage 2?')
    expect(nach.locator('#teil-zettel')).to_have_count(1)
    da[neu]['zettel']['zeilen'][0] = zeile('Erlös')
    kommt.clear()
    seite.goto(url+f'/app#/VWL/{alt}')
    expect(nach.locator('#teil-zettel')).to_contain_text('Merke Markt')
    # Schnell weitergeblättert: Die späte Antwort zur einen Ausgabe nimmt der anderen nichts weg
    halten.append([neu])
    with seite.expect_request('**/api/lernzettel?*'): seite.goto(url+f'/app#/VWL/{neu}')
    seite.goto(url+f'/app#/VWL/{alt}')
    expect(nach.locator('#teil-zettel')).to_contain_text('Merke Markt')
    halten.clear()
    assert len(gehalten) == 1, 'die Antwort zur ersten Ausgabe steht noch aus'
    with seite.expect_response('**/api/lernzettel?*'): gehalten.pop()()
    seite.wait_for_timeout(200)
    expect(ueben.locator('#teil-uebungen')).to_have_count(1)
    expect(nach.locator('#teil-zettel')).to_have_count(1)
    expect(nach.locator('#teil-zettel')).to_contain_text('Merke Markt')
    seite.goto(url+f'/app#/VWL/{neu}')
    expect(nach.locator('#teil-zettel')).to_contain_text('Merke Erlös')
    # Die Fachseite: je Vorlesung ein Blatt in der Reihenfolge des Kurses, dazu die Suche und unten die Formeln einzeln
    seite.evaluate("location.hash = '#/VWL'")
    seite.get_by_role('link', name='Lernzettel').click()
    blaetter = seite.locator('.lz-seite .lz-blatt')
    expect(blaetter).to_have_count(2)
    expect(blaetter.locator('h2')).to_contain_text(['Märkte', 'Kosten'])
    assert gefragt[-1] == [alt, neu], gefragt[-1]
    seite.get_by_role('searchbox', name='Im Lernzettel suchen').fill('gewinn')
    expect(seite.locator('.lz-zeilen > li:visible')).to_have_count(1)
    expect(blaetter.nth(0)).to_be_hidden()
    seite.get_by_role('searchbox', name='Im Lernzettel suchen').fill('gibtesnicht')
    expect(seite.locator('.lz-seite')).to_contain_text('Auf keinem Lernzettel steht „gibtesnicht“.')
    seite.get_by_text('Die Formel einzeln').click()
    expect(seite.locator('.lz-formeln .fx-feld')).to_have_count(1)
    assert not seite.evaluate('document.documentElement.scrollWidth > innerWidth'), 'nichts ragt am Handy hinaus'
    # Ohne Aufgabe bleiben die Übungen oben. Kommt gar nichts, steht nichts Leeres da, und die Fachseite sagt, woran sie ist
    seite.goto(url+f'/app#/VWL/{alt}')
    expect(nach.locator('#teil-zettel')).to_have_count(1)
    expect(ueben.locator('#teil-uebungen')).to_have_count(1)
    expect(ueben.locator('.lz-aufgabe')).to_have_count(0)
    da.clear()
    seite.goto(url+'/app#/VWL/formeln')
    seite.reload()
    expect(seite.locator('.lz-seite')).to_contain_text('Noch gibt es keinen Lernzettel. Der Lernhelfer versucht es später noch einmal.')
    seite.goto(url+f'/app#/VWL/{neu}')
    expect(ueben.locator('#teil-uebungen')).to_have_count(1)
    expect(ueben.locator('.lz-platz')).to_be_hidden()
    seite.unroute_all()
    seite.route('**/api/lernzettel?*', lambda route: route.abort())
    seite.goto(url+'/app#/VWL/formeln')
    seite.reload()
    expect(seite.locator('.lz-seite')).to_contain_text('nicht zu erreichen')
    seite.route(f'**/contents/lernseiten/VWL/{alt}.md*', lambda route: route.abort())  # eine Ausgabe fehlt: Die Formeln verschwinden nicht still
    seite.reload()
    seite.get_by_text('Alle Formeln einzeln').click()
    expect(seite.locator('.lz-formeln .fx-blatt')).to_contain_text('nicht zu erreichen')
    assert not fehler, fehler
    kontext.close()
    print('Lernzettel ok')


def semesterplan_pruefen(browser, url):
    """Der Syllabus nennt oft nur jedes zweite Datum: Jede Vorlesung steht trotzdem für sich da, auch die ohne Ausgabe, und keine Ausgabe wird überschrieben."""
    kontext = browser.new_context(viewport={'width':390,'height':780}, reduced_motion='reduce', service_workers='block')
    seite = kontext.new_page()
    seite.set_default_timeout(5000)
    fehler, auftraege = [], []
    seite.on('pageerror', lambda e: fehler.append(str(e)))
    heute = datetime.date.today()
    tage = [str(heute-datetime.timedelta(days=n)) for n in (28,25,21,18,14)]  # am dritten ist Feiertag: Er steht in keinem Kalender
    ausgabe = lambda titel, von: f'## Zusammenfassung\n### A\nEin Satz.\n*Quelle: {von}, S. 1*\n### B\nEin Satz.\n*Quelle: {von}, S. 2–3*\n\n```json\n' + json.dumps({'schlagzeile':titel, 'quellen':['vo1.pdf'], 'todo':[], 'termine':[], 'begriffe':[]}) + '\n```'
    plan = [{'datum':d, 'titel':f'Thema {i}', 'datei':f'vo{i}.pdf'} for i, d in enumerate((None, tage[1], None, tage[3]), 1)] + [{'datum':tage[4], 'titel':'Strategie und Wertekette'}]
    termin = lambda d: f'BEGIN:VEVENT\nSUMMARY:VO VWL\nDTSTART:{d.replace("-","")}T090000\nDTEND:{d.replace("-","")}T110000\nEND:VEVENT\n'
    dateien = {'faecher/VWL.json':json.dumps({'dateien':[{'datei':f'VO/{n}.pdf','art':'folien','text':f'Folien {n}, ein ganzer Satz zum Lesen.'} for n in ('vo1','vo2','vo3','vo4','Strategie')]}),
        'pruefungsstoff.json':json.dumps({'VWL':{'rahmen':{'plan':plan}}}), 'kalender/Uni.ics':'BEGIN:VCALENDAR\n' + ''.join(termin(d) for d in tage if d != tage[2]) + 'END:VCALENDAR',
        **{f'lernseiten/VWL/{tage[i]}.md':ausgabe(titel, von) for i, titel, von in ((0,'Eins','vo1.pdf'), (1,'Zwei','vo2.pdf'), (3,'Vier','vo4.pdf'), (4,'Vier noch einmal','VO/vo4.pdf'))}}
    seite.goto(url+'/app')
    seite.evaluate("""async dateien=>{const post=(p,b,method='POST')=>fetch('/api/'+p,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'plan-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        for(const [p,content] of Object.entries(dateien)) await post('gh/repos/lernhelfer/konto/contents/'+p,{content},'PUT')}""",
        {p:base64.b64encode(t.encode()).decode() for p, t in dateien.items()})
    seite.goto(url+'/app#/VWL')
    seite.reload()
    zeilen = seite.locator('.fu-ol > .fu-zeile')
    expect(zeilen).to_have_count(5)
    expect(seite.locator('.fu-kopf')).to_contain_text('3 von 5 Vorlesungen zusammengefasst')
    for i, titel in enumerate(('Eins', 'Zwei', 'Thema 3', 'Vier noch einmal', 'Strategie und Wertekette')): expect(zeilen.nth(i).locator('.fu-titel')).to_have_text(titel)
    expect(zeilen.nth(3)).to_contain_text('Ältere Fassung')
    expect(seite.get_by_text('Ältere Fassung')).to_have_count(1)
    def auftrag(route):
        auftraege.append(route.request.post_data_json)
        route.fulfill(status=402, json={'error':{'message':'Nur ein Test.'}})
    seite.route('**/api/ausgabe', auftrag)
    for i, tag, thema in ((2, tage[2], 'Thema 3'), (4, str(heute-datetime.timedelta(days=13)), 'Strategie und Wertekette')):  # am letzten Tag liegt schon die Ausgabe zu einer anderen Vorlesung
        zeilen.nth(i).get_by_role('button', name='Zusammenfassen').click()
        expect(seite.locator('#ausgabe .fehlertext')).to_contain_text('Nur ein Test.')
        assert auftraege[-1]['datum'] == tag and thema in json.dumps(auftraege[-1], ensure_ascii=False), (auftraege[-1]['datum'], tag)
    # „Neu erstellen“ schreibt die Ausgabe neu, die offen ist, nie die neueste. Die letzte fasst laut Quelle die Folien der Vorlesung davor zusammen, und dabei bleibt es
    fragen = []
    seite.on('dialog', lambda d: (fragen.append(d.message), d.accept()) if 'neu schreiben' in d.message else None)
    for tag, folien, knopf in ((tage[1], 'vo2', 'Neu erstellen'), (tage[4], 'vo4', 'Neu erstellen'), (tage[0], 'vo1', 'Jetzt neu erstellen')):
        seite.goto(url+f'/app#/VWL/{tag}')
        seite.locator('#teil-neu > summary').click()
        if knopf != 'Neu erstellen': seite.locator('#teil-neu').get_by_role('button', name='Fassung').click()
        with seite.expect_request('**/api/ausgabe') as anfrage: seite.get_by_role('button', name=knopf, exact=True).click()
        x = anfrage.value.post_data_json
        assert x['datum'] == tag and f'=== LETZTE EINHEIT: VO/{folien}.pdf ===' in x['messages'][0]['content'], (tag, x['datum'], fragen)
        expect(seite.locator('#ausgabe .fehlertext')).to_contain_text('Nur ein Test.')
        assert len(fragen) == 1 and fragen.pop().startswith('Die Ausgabe vom '), fragen
    # Nachholen für die Prüfung: Ist rund um den Tag alles belegt, bekommt die Ausgabe einen früheren. Gelesen wird trotzdem die verlangte Datei, mit den Themen, die fehlen
    seite.once('dialog', lambda d: d.accept())
    with seite.expect_request('**/api/ausgabe') as anfrage: seite.evaluate("""async ([ab, bis]) => { await stoffModul(); for (let t = ab; t <= bis; t = plusTageVon(t, 1)) if (!R.VWL.ausgaben.some(a => a.datum === t)) R.VWL.ausgaben.push({ datum:t });
        const fehlt = { titel:'Skalenerträge', punkte:[{ titel:'steigend' }] }; stoffAusgabe('VWL', { datei:'VO/vo4.pdf' }, { titel:'Thema 4', themen:[{ titel:'Schon erklärt', punkte:[] }, fehlt] }, [fehlt]); }""", [tage[3], str(heute)])
    nachgeholt = anfrage.value.post_data_json
    text = nachgeholt['messages'][0]['content']
    assert nachgeholt['datum'] < tage[3] and '=== LETZTE EINHEIT: VO/vo4.pdf ===' in text and text.count('=== LETZTE EINHEIT') == 1 and '· Skalenerträge: steigend' in text and '· Schon erklärt' not in text, text[-3000:]
    assert text.index('SCHWERPUNKT DIESER AUSGABE') < text.index('\n==='), 'steht im Auftrag, nicht bei den Unterlagen'
    # Zwei Vorlesungen an einem Tag gehen beide mit, ein PS-Blatt mit demselben Namen bleibt bei den Unterlagen
    vorn, rest = seite.evaluate("""() => { const d = (datei, art = 'folien') => ({ datei, art, text:'x' }), plan = [{ datum:'1', datei:'a.pdf' }, { datum:'2', datei:'b.pdf' }, { datum:'2', datei:'c.pdf' }];
        const u = unterlagenFuer([d('VO/a.pdf'), d('VO/b.pdf'), d('VO/c.pdf'), d('PS/a.pdf'), d('PS/b.pdf', 'uebung'), d('Hochgeladen/b.pdf', 'ps')], plan, ['b.pdf', 'c.pdf']); return [u.vorn, u.rest].map(l => l.map(x => x.split('\\n')[0]).join()); }""")
    assert vorn == '=== LETZTE EINHEIT: VO/b.pdf ===,=== LETZTE EINHEIT: VO/c.pdf ===' and rest == '=== FOLIEN: PS/a.pdf ===,=== UEBUNG: PS/b.pdf ===,=== PS: Hochgeladen/b.pdf ===', (vorn, rest)
    # Dieselben Folien im PS- und im VO-Ordner: Es gelten die der Vorlesung, egal welche zuerst kam
    assert seite.evaluate("""() => zumLesen({ dateien:[{ datei:'PS/a.pdf', text:'x' }, { datei:'VO/a.pdf', text:'x', kopie:true }, { datei:'VO/b.pdf', text:'y', kopie:true }, { datei:'VO/c.pdf', text:'y' }] }).map(d => d.datei).join()""") == 'VO/a.pdf,VO/c.pdf'
    # Auch ein Auftrag von „Unterlagen“ kennt die Folien der Ausgaben: Er nimmt den freien Tag, statt die fremde nach einer falschen Rückfrage zu ersetzen
    seite.goto(url+'/app#/unterlagen/VWL')
    seite.reload()
    seite.on('dialog', lambda d: (fehler.append(d.message), d.dismiss()))
    expect(seite.locator('#unterlagen')).to_contain_text('5 Dateien')
    with seite.expect_request('**/api/ausgabe') as anfrage: seite.evaluate("drucke('VWL')")
    assert anfrage.value.post_data_json['datum'] == str(heute-datetime.timedelta(days=13)), anfrage.value.post_data_json['datum']
    assert not fehler, fehler
    kontext.close()
    print('Semesterplan ok')


def pruefung_pruefen(browser, url):
    """Prüfung: je Fach eine Seite mit Termin, Stand und Stoff. Nach der Prüfung fragt sie einmal, „Geschafft“ stellt das Fach nach hinten, auch auf der Startseite."""
    kontext = browser.new_context(viewport={'width':390,'height':780}, reduced_motion='reduce', service_workers='block', locale='de-AT')
    seite = kontext.new_page()
    seite.set_default_timeout(5000)
    fehler = []
    seite.on('pageerror', lambda e: fehler.append(str(e)))
    heute = datetime.date.today()
    tag = lambda n: str(heute+datetime.timedelta(days=n))
    kurz = lambda n: (lambda d: f'{d.day}.{d.month}.')(heute+datetime.timedelta(days=n))
    ausgabe = lambda i: f'## Zusammenfassung der letzten Einheit\n### Markt {i}\nEin Satz.\n*Quelle: vo{i}.pdf, S. 1*\n### Preis {i}\nEin Satz.\n*Quelle: vo{i}.pdf, S. 2*\n\n```json\n' + json.dumps({'schlagzeile':f'Eins {i}', 'todo':[], 'termine':[], 'begriffe':[]}) + '\n```'
    folien = lambda i: f'=== Seite 1 ===\nMarkt {i}\n=== Seite 2 ===\nPreis {i} und alles, was dazugehört.'
    thema = lambda t, s: {'titel':t, 'beleg':t, 'teile':[s], 'punkte':[]}
    stoff = {'VWL':{'stand':heute.isoformat()+'T08:00:00.000Z', 'haken':{}, 'dateien':{f'VO/vo{i}.pdf':{'rolle':'stoff', 'titel':f'Vorlesung {i}', 'echt':True, 'themen':[thema(f'Markt {i}',1), thema(f'Preis {i}',2)], 'ohne':[], 'weg':[]} for i in (1,2,3)},
        'rahmen':{'plan':[{'datum':tag(n), 'titel':f'Vorlesung {i}', 'datei':f'vo{i}.pdf'} for i, n in ((1,-21),(2,-14),(3,-7))],
            'pruefung':[{'was':'Anmeldung', 'text':f'Anmeldung von {kurz(-9)} bis {kurz(-2)}'}, {'was':'Anmeldung', 'text':f'Anmeldung zum zweiten Termin bis {kurz(9)}'}, {'was':'Form', 'text':'Zwölf Fragen'}]}}}
    dateien = {'faecher/VWL.json':json.dumps({'dateien':[{'datei':f'VO/vo{i}.pdf','art':'folien','text':folien(i)} for i in (1,2,3)]}), 'faecher/Recht.json':json.dumps({'dateien':[{'datei':'VO/Recht.pdf','art':'folien','text':'Verträge und Fristen, ein ganzer Satz.'}]}),
        'pruefungsstoff.json':json.dumps(stoff), 'noten.json':json.dumps({'lv':{}, 'eintraege':[], 'pruefungen':[{'id':'a','fach':'VWL','titel':'VO-Prüfung','datum':tag(20),'zeit':'10:00'}, {'id':'b','fach':'Recht','titel':'Klausur','datum':tag(-4)}, {'id':'c','fach':'VWL','titel':'Präsentation','datum':tag(3)}]}),
        f'lernseiten/Recht/{tag(-8)}.md':ausgabe(9), **{f'lernseiten/VWL/{tag(n)}.md':ausgabe(i) for i, n in ((1,-21),(2,-14),(3,-7))}}
    seite.goto(url+'/app')
    seite.evaluate("""async dateien=>{const post=(p,b,method='POST')=>fetch('/api/'+p,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'pruefung-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        const {stoffHash}=await import('/stoff.mjs'), s=JSON.parse(dateien['pruefungsstoff.json']); for(const d of JSON.parse(dateien['faecher/VWL.json']).dateien) s.VWL.dateien[d.datei].h=stoffHash(d.text); dateien['pruefungsstoff.json']=JSON.stringify(s);
        for(const [p,text] of Object.entries(dateien)) await post('gh/repos/lernhelfer/konto/contents/'+p,{content:btoa(String.fromCharCode(...new TextEncoder().encode(text)))},'PUT')}""", dateien)
    # Übersicht: Was kommt, steht oben mit einem Knopf, eine Präsentation zählt nicht als Prüfung. Darunter, was schon war
    seite.goto(url+'/app#/pruefung')
    seite.evaluate("([a, b]) => { merk('gelernt:VWL:'+a, '[0,1]'); merk('gelernt:VWL:'+b, '[0]'); }", [tag(-21), tag(-14)])
    seite.reload()
    vwl, recht = seite.locator('.pf-karte[data-fach=VWL]'), seite.locator('.pf-karte[data-fach=Recht]')
    expect(vwl).to_contain_text('20 Tage')
    expect(vwl).to_contain_text('Noch 2 Vorlesungen')
    expect(vwl.locator('.knopf.voll')).to_have_text('Weiter mit VO 2')
    expect(recht).to_contain_text('Wie ist sie gelaufen?')
    expect(seite.locator('#pruefung .rubrik h2')).to_have_text(['Schon vorbei'])
    # Die Seite eines Fachs: der alte Link zum Stoff führt hierher
    seite.goto(url+'/app#/stoff/VWL')
    expect(seite).to_have_url(url+'/app#/pruefung/VWL')
    termin, liste = seite.locator('.pf-termin'), seite.locator('#pf-stoff')
    expect(termin.locator('h2')).to_have_text('In 20 Tagen')
    expect(termin.locator('.pf-anmelden')).to_have_text(f'Anmeldung zum zweiten Termin bis {kurz(9)}')  # die vergangene Frist nicht mehr
    expect(termin.locator('.pf-vos a')).to_have_text(['1','2','3'])
    assert termin.locator('.pf-vos a').evaluate_all('l=>l.map(a=>a.className)') == ['pf-da','pf-dran','']
    expect(seite.locator('.fu-reiter a, .fu-reiter button')).to_have_text(['Ausgaben','Lernzettel','Prüfung','Klausuren'])
    # Was man in der Ausgabe verstanden hat, ist abgehakt; ein Haken von Hand bleibt, auch ein entfernter
    zahl = liste.locator('.pf-zahl')
    expect(zahl).to_contain_text('3 von 6 Themen abgehakt')
    liste.locator('.stoff-auf > summary').nth(1).click()
    haken = liste.locator('.stoff-auf').nth(1).locator('input')
    assert haken.evaluate_all('l=>l.map(x=>x.checked)') == [True, False]
    haken.nth(1).check()
    haken.nth(0).uncheck()
    haken.nth(0).check()
    expect(zahl).to_contain_text('4 von 6 Themen abgehakt')
    expect(seite.locator('#status')).not_to_contain_text('Fehler')
    seite.wait_for_timeout(1500)  # gespeichert wird mit kurzem Abstand
    seite.reload()
    expect(zahl).to_contain_text('4 von 6 Themen abgehakt')
    # Termin ändern
    termin.get_by_role('button', name='Ändern').click()
    termin.locator('input[type=date]').fill(tag(1))
    termin.get_by_role('button', name='Speichern').click()
    expect(termin.locator('h2')).to_have_text('Morgen')
    expect(seite.locator('#pruefung .knopf.voll').first).to_have_text('Das Nötigste wiederholen')
    # Eine laufende Probeklausur steht nach dem Neuzeichnen noch offen da
    seite.evaluate("PK={fach:'VWL',titel:'Probe',bis:Date.now()+18e5,aufgaben:[{frage:'Was kostet das?',typ:'zahl',punkte:2}],antworten:[]};zeichne()")
    expect(seite.locator('#pf-probe')).to_have_attribute('open','')
    expect(seite.locator('#pf-probe')).to_contain_text('läuft')
    # Abgegeben: Sie bleibt mit Antwort und Lösung zum Nachlesen da, auch nach dem Neuladen. Von älteren gibt es nur die falschen Fragen
    seite.evaluate("async()=>{NOTEN.proben.push({id:'alt',fach:'VWL',datum:'2026-10-19',punkte:1,max:4,falsch:['Was ist knapp?']});PK.antworten=['7'];Object.assign(PK.aufgaben[0],{richtig:6});await pkAbgeben()}")
    expect(seite.locator('#pf-probe .pf-anders > summary')).to_have_text(['Vom 19. Oktober: 25 %'])
    seite.evaluate("PK=null;merk('pk',null)")
    seite.reload()
    frueher = seite.locator('#pf-probe .pf-anders')
    seite.locator('#pf-probe > summary').click()
    expect(frueher).to_have_count(3)
    frueher.nth(1).locator('> summary').click()
    expect(frueher.nth(1)).to_contain_text('Deine Antwort: 7')
    frueher.nth(2).locator('> summary').click()
    expect(frueher.nth(2)).to_contain_text('Was ist knapp?')
    seite.evaluate("PK=null;merk('pk',null);zeichne()")
    # Inzwischen hat das Handy die Noten geändert: Beides ist danach da, und je Eintrag gilt, wer ihn geändert hat
    seite.evaluate('''async()=>{await notenLaden();const n=(id,titel)=>({id,lv:'VWL PS',titel,datum:'2026-12-01',punkte:3,max:4});NOTEN.eintraege.push(n('bleibt','Alt'),n('weg','Alt'),n('hier','Alt'));await notenSpeichern();
        const j=await gh('noten.json',{roh:false,frisch:true}),d=JSON.parse(ausBase64(j.content)),e=id=>d.eintraege.find(x=>x.id===id);e('bleibt').titel='Vom Handy';e('hier').titel='Vom Handy';d.eintraege.push(n('neu','Vom Handy'));d.lv['VWL PS']={ects:3};
        d.proben.push({id:'handy',fach:'VWL',datum:'2026-12-02',punkte:3,max:4,falsch:[]});await gh('noten.json',{method:'PUT',roh:false,body:{message:'x',content:base64(JSON.stringify(d)),sha:j.sha}});
        NOTEN.eintraege=NOTEN.eintraege.filter(x=>x.id!=='weg');NOTEN.eintraege.find(x=>x.id==='hier').titel='Hier';
        PK={fach:'VWL',titel:'Zweite',bis:Date.now()+18e5,aufgaben:[{frage:'Und das?',typ:'zahl',punkte:1,richtig:3}],antworten:['3']};const fertig=pkAbgeben();PK=null;await fertig}''')
    dort = seite.evaluate("gh('noten.json',{roh:false,frisch:true}).then(j=>JSON.parse(ausBase64(j.content)))")
    assert {x['id']:x['titel'] for x in dort['eintraege'] if x['id'] in ('bleibt','weg','hier','neu')} == {'bleibt':'Vom Handy','hier':'Hier','neu':'Vom Handy'}, dort['eintraege']
    assert [x['id'] for x in dort['proben']].count('handy') == 1 and dort['proben'][-1]['klausur']['aufgaben'][0]['frage'] == 'Und das?' and dort['lv']['VWL PS'] == {'ects':3}, dort
    # Die Regel dahinter gilt auch für Profil, WordPower und eigene Tests
    gemischt = seite.evaluate('''()=>{const davor={aus:['A','B'],teile:{X:{a:1,b:1}},log:['t','t'],semester:1,tests:[{erstellt:'1',p:1},{erstellt:'2',p:1}],e:[{id:'i',olat:'o',p:1}]},hier=structuredClone(davor),dort=structuredClone(davor);
        hier.aus=['B','C'];dort.aus=['A','B','D'];hier.teile.X.a=2;dort.teile.X.b=2;dort.teile.Y={c:1};hier.log.push('t');dort.semester=2;hier.tests=[{erstellt:'2',p:5}];dort.tests[1].q=7;
        hier.e.push({id:'h',olat:'neu',p:2});dort.e.push({id:'d',olat:'neu',p:2});dort.nurDort=1;hier.nurHier=1;const h=hier;mischenDrei(hier,dort,davor);return h}''')
    assert sorted(gemischt.pop('aus')) == ['B','C','D'] and len(gemischt.pop('e')) == 2, gemischt
    assert gemischt == {'teile':{'X':{'a':2,'b':2},'Y':{'c':1}},'log':['t','t','t'],'semester':2,'tests':[{'erstellt':'2','p':5,'q':7}],'nurDort':1,'nurHier':1}, gemischt
    # Beim Abgeben war das Netz weg: Beim nächsten Öffnen kommt sie nach
    seite.route('**/contents/noten.json', lambda r: r.abort() if r.request.method == 'PUT' else r.continue_())
    seite.evaluate("async()=>{PK={fach:'VWL',titel:'Dritte',bis:Date.now()+18e5,aufgaben:[{frage:'Ohne Netz?',typ:'zahl',punkte:1,richtig:3}],antworten:['3']};await pkAbgeben()}")
    seite.unroute('**/contents/noten.json')
    seite.reload()
    for _ in range(60):
        letzte = seite.evaluate("gh('noten.json',{roh:false,frisch:true}).then(j=>JSON.parse(ausBase64(j.content)).proben.at(-1).klausur?.aufgaben[0].frage)")
        if letzte == 'Ohne Netz?': break
        time.sleep(.1)
    assert letzte == 'Ohne Netz?', letzte
    seite.evaluate("async()=>{await notenLaden();PK=null;merk('pk',null);NOTEN.eintraege=NOTEN.eintraege.filter(x=>x.lv!=='VWL PS');delete NOTEN.lv['VWL PS'];await notenSpeichern();zeichne()}")
    # Nach der Prüfung: geschafft, zurückgenommen, noch einmal
    seite.goto(url+'/app#/pruefung')
    recht.get_by_role('button', name='Geschafft').click()
    expect(seite.locator('#pruefung .rubrik h2')).to_have_text(['Geschafft'])
    expect(recht).not_to_contain_text('Wie ist sie gelaufen?')
    seite.goto(url+'/app#/')
    seite.reload()
    expect(seite.locator('#tagneu .vo-zeile').last).to_contain_text('Recht')
    expect(seite.locator('#tagneu .vo-zeile').last).to_contain_text('geschafft')
    # Ein geschafftes Fach fragt nichts mehr, auch nicht nach der eigenen Mitschrift. Sind alle geschafft, steht dort gar keine Frage
    frage = seite.locator('.t-quiz')
    seite.evaluate("t => BetaLernen.sichern({id:'s1', art:'heft', fach:'Recht', tag:t, seite:1, satz:'Verträge und Fristen', index:0, neben:[], frage:'Was gehört zusammen?', antwort:'Verträge und Fristen', gut:false, faellig:t})", tag(-8))
    seite.reload()
    expect(frage).to_contain_text('VWL')
    expect(frage).not_to_contain_text('Mitschrift')
    seite.evaluate("t => { PROFIL.fertig.VWL = t; zeichne() }", tag(0))
    expect(seite.locator('#tagneu .vo-gruss')).to_have_text('Alle Prüfungen geschafft. Genieß die freie Zeit.')
    expect(frage).to_have_count(0)
    seite.evaluate("() => { delete PROFIL.fertig.VWL }")
    seite.goto(url+'/app#/pruefung/Recht')
    expect(termin.locator('h2')).to_have_text('Das Fach ist geschafft')
    termin.get_by_role('button', name='Doch noch nicht').click()
    expect(termin).to_contain_text('Wie ist sie gelaufen?')
    seite.goto(url+'/app#/')
    seite.reload()
    expect(seite.locator('#tagneu a[href="#/pruefung/Recht"]')).to_contain_text('Wie ist sie gelaufen?')
    seite.goto(url+'/app#/pruefung/Recht')
    termin.get_by_role('button', name='Ich trete noch einmal an').click()
    termin.locator('input[type=date]').fill(tag(40))
    termin.get_by_role('button', name='Speichern').click()
    expect(termin.locator('h2')).to_have_text('In 40 Tagen')
    # Ohne Notentracker (Base): dieselbe Seite, nur ohne „Ändern“
    seite.evaluate("ICH.tarif='base';location.hash='#/pruefung/VWL'")
    expect(liste.locator('.pf-zahl')).to_be_visible()
    expect(termin.locator('.pf-vos a')).to_have_count(3)
    expect(seite.get_by_role('button', name='Ändern')).to_have_count(0)
    assert seite.evaluate('document.documentElement.scrollWidth') <= 390
    assert not fehler, fehler
    kontext.close()
    print('Prüfung ok')


def pruefungslagen_pruefen(browser, url):
    """Prüfung, die schwierigen Lagen, je Fach eine: Vorlesungen ohne Ausgabe, geänderter Termin aus der Ausgabe, Zwischentest, nicht bestanden, zweiter Termin. Auf einem neuen Gerät geöffnet, das noch nichts gelernt hat."""
    kontext = browser.new_context(viewport={'width':390,'height':780}, reduced_motion='reduce', service_workers='block', locale='de-AT')
    seite = kontext.new_page()
    seite.set_default_timeout(5000)
    fehler = []
    seite.on('pageerror', lambda e: fehler.append(str(e)))
    heute = datetime.date.today()
    tag = lambda n: str(heute+datetime.timedelta(days=n))
    lang = lambda n: (lambda d: f"{d.day}. {['Jänner','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'][d.month-1]}")(heute+datetime.timedelta(days=n))
    ausgabe = lambda **x: '## Zusammenfassung der letzten Einheit\n### Markt\nEin Satz.\n*Quelle: vo1.pdf, S. 1*\n### Preis\nEin Satz.\n*Quelle: vo1.pdf, S. 2*\n\n```json\n' + json.dumps({'schlagzeile':'Eins', 'todo':[], 'termine':[], 'begriffe':[], **x}) + '\n```'
    faecher = ('Bauphysik','Chemie','Recht','Statik','Physik')
    nennt = {'datum':tag(5), 'zeit':'10:00', 'titel':'VO-Prüfung'}
    dateien = {**{f'faecher/{f}.json':json.dumps({'dateien':[{'datei':'VO/vo1.pdf','art':'folien','text':'=== Seite 1 ===\nMarkt, ein ganzer Satz.'}]}) for f in (*faecher,'Zoologie')},
        **{f'lernseiten/{f}/{tag(-3)}.md':ausgabe(**({'pruefungen':[nennt], 'termine':[{**nennt,'art':'Test'}]} if f == 'Chemie' else {})) for f in faecher},
        'lernstand.json':json.dumps({f'Bauphysik/{tag(-3)}':[0,1]}),
        'pruefungsstoff.json':json.dumps({'Bauphysik':{'stand':tag(0)+'T08:00:00.000Z', 'haken':{}, 'dateien':{}, 'rahmen':{'plan':[{'datum':tag(-7*(8-i)-3), 'titel':f'Vorlesung {i}'} for i in range(1,9)], 'pruefung':[{'was':'Anmeldung', 'text':f'Anmeldung nur bis {lang(-3)} möglich'}, {'was':'Anmeldung', 'text':f'Anmeldung bis {lang(9)}'}]}}}),
        'noten.json':json.dumps({'lv':{}, 'eintraege':[], 'pruefungen':[{'id':i,'fach':f,'titel':t,'datum':tag(n)} for i, f, t, n in (('a','Bauphysik','VO-Prüfung',30), ('b','Recht','Zwischentest 1',-1), ('c','Statik','VO-Prüfung',-3), ('d','Physik','VO-Prüfung',-2), ('e','Physik','VO-Prüfung',40), ('f','Chemie','PS-Klausur',33))]})}
    seite.goto(url+'/app')
    seite.evaluate("""async dateien=>{const post=(p,b,method='POST')=>fetch('/api/'+p,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'lagen-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        for(const [p,text] of Object.entries(dateien)) await post('gh/repos/lernhelfer/konto/contents/'+p,{content:btoa(String.fromCharCode(...new TextEncoder().encode(text)))},'PUT')}""", dateien)
    oeffnen = lambda weg: (seite.goto(url+'/app#/'+weg), seite.reload())
    termin, karte = seite.locator('.pf-termin'), lambda f: seite.locator(f'.pf-karte[data-fach={f}]')
    # Sieben von acht Vorlesungen haben keine Ausgabe: Das steht da, auch auf einem Gerät, das noch nichts gelernt hat. Der Monat in der Frist ist ein Wort
    oeffnen('pruefung/Bauphysik')
    expect(termin).to_contain_text('Alles gelesen, was da ist. Zu 7 Vorlesungen gibt es noch keine Ausgabe.')
    expect(seite.locator('#pruefung .unterzeile')).to_contain_text('1 von 8 Vorlesungen verstanden')
    expect(termin.locator('.pf-anmelden')).to_have_text(f'Anmeldung bis {lang(9)}')
    # Ein Termin aus der Ausgabe, geändert und zweimal gespeichert: Es gibt ihn einmal, auch neben einer anderen Prüfung am selben Tag, und auch die Startseite kennt nur den neuen
    oeffnen('pruefung/Chemie')
    expect(termin.locator('h2')).to_have_text('In 5 Tagen')
    termin.get_by_role('button', name='Ändern').click()
    termin.locator('input[type=date]').fill(tag(33))
    seite.evaluate("()=>{const f=document.querySelector('.pf-form');f.requestSubmit();f.requestSubmit()}")
    expect(termin.locator('h2')).to_have_text('In 33 Tagen')
    expect(termin.locator('.meta', has_text='Danach')).to_have_text(f'Danach PS-Klausur am {lang(33)}')
    oeffnen('')
    expect(seite.locator('#tagneu .vo-zeile', has_text='Chemie')).to_be_visible()
    seite.wait_for_timeout(600)
    expect(seite.locator('#tagneu')).not_to_contain_text('VO-Prüfung')
    assert seite.evaluate("NOTEN.pruefungen.filter(p=>p.fach==='Chemie'&&!p.weg).length") == 2
    # Verschoben wird nur die eine. Zurückgestellt gilt wieder ihre alte Uhrzeit
    stellen = lambda n: (termin.get_by_role('button', name='Ändern').click(), termin.locator('input[type=date]').fill(tag(n)), termin.get_by_role('button', name='Speichern').click())
    seite.evaluate("NOTEN.pruefungen.find(p=>p.titel==='PS-Klausur').datum='%s';location.hash='#/pruefung/Chemie'" % tag(35))
    expect(termin.locator('h2')).to_have_text('In 33 Tagen')
    stellen(5)
    expect(termin.locator('h2')).to_have_text('In 5 Tagen')
    expect(termin).to_contain_text('10:00 Uhr')
    stellen(35)
    expect(termin.locator('h2')).to_have_text('In 35 Tagen')
    stellen(36)
    expect(termin.locator('h2')).to_have_text('In 36 Tagen')
    expect(termin.locator('.meta', has_text='Davor')).to_have_text(f'Davor: PS-Klausur am {lang(35)}')
    assert seite.evaluate("NOTEN.pruefungen.filter(p=>p.fach==='Chemie'&&!p.weg).map(p=>p.titel).sort()") == ['PS-Klausur','VO-Prüfung']
    oeffnen('')
    # Nach einem Zwischentest fragt niemand, ob das Fach geschafft ist
    expect(seite.locator('#tagneu a[href="#/pruefung/Recht"]')).to_have_count(0)
    expect(seite.locator('#tagneu a[href="#/pruefung/Statik"]')).to_contain_text('Wie ist sie gelaufen?')
    oeffnen('pruefung')
    expect(karte('Recht').get_by_role('button')).to_have_count(0)
    # In der Übersicht gibt es genau einen Hauptknopf, und er tut etwas
    expect(seite.locator('#pruefung .knopf.voll')).to_have_text(['Probeklausur schreiben'])
    seite.locator('#pruefung .knopf.voll').click()
    expect(seite).to_have_url(url+'/app#/pruefung/Bauphysik')
    expect(seite.locator('#pf-probe')).to_have_attribute('open','')
    # Nicht bestanden, ohne neuen Termin und auch in Base: Danach geht das Lernen weiter, und die Frage kommt nicht wieder
    oeffnen('pruefung')
    expect(karte('Statik')).to_contain_text('Wie ist sie gelaufen?')
    seite.evaluate("ICH.tarif='base';zeichne()")
    karte('Statik').get_by_role('button', name='Ich trete noch einmal an').click()
    expect(seite).to_have_url(url+'/app#/pruefung/Statik')
    expect(seite.locator('#pruefung .knopf.voll').first).to_contain_text('Los mit')
    expect(termin).not_to_contain_text('Wie ist sie gelaufen?')
    oeffnen('')
    expect(seite.locator('#tagneu .vo-zeile', has_text='Statik')).to_be_visible()
    expect(seite.locator('#tagneu a[href="#/pruefung/Statik"]')).to_have_count(0)
    # Beim ersten Termin bestanden, der zweite steht noch im Kalender
    oeffnen('pruefung/Physik')
    expect(termin.locator('h2')).to_have_text('In 40 Tagen')
    termin.get_by_role('button', name='Geschafft').click()
    expect(termin.locator('h2')).to_have_text('Das Fach ist geschafft')
    # Der Gruß zum Schluss kommt erst, wenn wirklich jedes Fach geschafft ist, auch eines ohne Ausgabe
    seite.evaluate("t=>{for(const f of Object.keys(R))if(f!=='Zoologie')PROFIL.fertig={...PROFIL.fertig,[f]:t};location.hash='#/'}", tag(0))
    expect(seite.locator('#tagneu .vo-zeile', has_text='Zoologie')).to_be_visible()
    expect(seite.locator('#tagneu')).not_to_contain_text('Alle Prüfungen geschafft')
    seite.evaluate("t=>{PROFIL.fertig.Zoologie=t;zeichne()}", tag(0))
    expect(seite.locator('#tagneu .vo-gruss')).to_contain_text('Alle Prüfungen geschafft')
    assert not fehler, fehler
    kontext.close()
    print('Prüfungslagen ok')


def uebung_pruefen(browser, url):
    """Ein Proseminar neben und ohne Vorlesung: Abgaben und Präsentationen mit Tag, Ergebnisse und Note aus OLAT, der Platz bei der Prüfung. Auf der Startseite stehen Ausgaben, keine leeren Zeilen."""
    bilder = os.getenv('BETA_BILDER')
    kontext = browser.new_context(viewport={'width':390,'height':780}, reduced_motion='reduce', service_workers='block', locale='de-AT')
    seite = kontext.new_page()
    seite.set_default_timeout(5000)
    fehler = []
    seite.on('pageerror', lambda e: fehler.append(str(e)))
    heute = datetime.date.today()
    tag = lambda n: str(heute+datetime.timedelta(days=n))
    lang = lambda n: (lambda d: f"{d.day}. {['Jänner','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'][d.month-1]}")(heute+datetime.timedelta(days=n))
    ausgabe = '## Zusammenfassung der letzten Einheit\n### Markt\nEin Satz.\n*Quelle: vo1.pdf, S. 1*\n\n```json\n' + json.dumps({'schlagzeile':'Eins', 'todo':[], 'termine':[], 'begriffe':[]})
    vo, ps = {'datei':'VO Folien/vo1.pdf','art':'folien','text':'=== Seite 1 ===\nMarkt, ein ganzer Satz.'}, {'datei':'PS Syllabus/Syllabus.pdf','art':'ps','text':'Abgaben und Präsentationen im Proseminar.'}
    klausur = lambda note, punkte, richtig, falsch: 'Klausurergebnisse\n' + (f'Note: {note}\n' if note else '') + f'Punkte: {punkte}\nAuswertung\nFrage Punkte Gegebene Antwort Richtige Antwort\n' + '\n'.join([f'{i+1} 5 _b___ _b___' for i in range(richtig)] + [f'{richtig+i+1} 0 a____ _b___' for i in range(falsch)])
    punkte = lambda fach, titel, text, lv, **x: {'fach':fach, 'titel':titel, 'art':'bewertung', 'lv':lv, 'startseite':text, 'bis':None, **x}
    dateien = {'faecher/Soziologie.json':json.dumps({'dateien':[vo, ps]}), 'faecher/Marketing.json':json.dumps({'dateien':[ps]}), 'faecher/Spanisch.json':json.dumps({'dateien':[{**ps,'datei':'UE Woche 1/Vokabeln.pdf','text':'Hola'}]}), 'faecher/Statik.json':json.dumps({'dateien':[vo]}),
        **{f'lernseiten/{f}/{tag(-3)}.md':ausgabe for f in ('Soziologie','Statik')},
        'profil.json':json.dumps({'fertig':{'Soziologie':tag(-1)}}),
        'pruefungsstoff.json':json.dumps({'Soziologie':{'haken':{}, 'dateien':{}, 'stand':None, 'rahmen':None, 'uebung':{'h':'a', 'zeit':tag(0)+'T08:00:00.000Z', 'termine':[{'titel':'Präsentationen','datum':tag(14),'zeit':None},{'titel':'Präsentationen','datum':tag(21),'zeit':None}], 'bewertung':['PS-Tests: 60 Punkte']}},
            'Marketing':{'haken':{}, 'dateien':{}, 'stand':None, 'rahmen':None, 'uebung':{'h':'b', 'zeit':tag(0)+'T08:00:00.000Z', 'termine':[{'titel':'Abgabe 6','datum':tag(-20),'zeit':None},{'titel':'Abgabe 7: Forschungsprojekt','datum':tag(12),'zeit':'23:59'}], 'bewertung':['Abgaben: 70 Punkte','Mitarbeit: 15 Punkte']}}}),
        'noten.json':json.dumps({'lv':{}, 'eintraege':[], 'pruefungen':[{'id':'a','fach':'Statik','titel':'VO-Prüfung, voraussichtlich','datum':tag(-4),'zeit':None,'quelle':'ausgabe'}]}),
        'onlinetests.json':json.dumps([punkte('Statik','Termin-Sitzplatz',f'Bewertet\nBeginn: {lang(-3)} {(heute-datetime.timedelta(days=3)).year} (Fr), 10:00\nOrt: Halle 4\nSitzplatz: 12','VO'),
            punkte('Statik','Antritt 1',klausur(5,40,8,12),'VO',datum=tag(-90)), punkte('Statik','vo-klausur',klausur(4,55,11,9),'VO',datum=tag(-2)),
            punkte('Soziologie','PS-Test Woche 2','Bewertet\nPunkte\n12 von 15 Punkten','PS',datum=tag(-30))])}
    seite.goto(url+'/app')
    seite.evaluate("""async dateien=>{const post=(p,b,method='POST')=>fetch('/api/'+p,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'uebung-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        for(const [p,text] of Object.entries(dateien)) await post('gh/repos/lernhelfer/konto/contents/'+p,{content:btoa(String.fromCharCode(...new TextEncoder().encode(text)))},'PUT')}""", dateien)
    oeffnen = lambda weg: (seite.goto(url+'/app#/'+weg), seite.reload())
    bild = lambda name: bilder and (seite.wait_for_timeout(400), seite.screenshot(path=str(Path(bilder)/f'uebung-{name}.png'), full_page=True))
    termin, karte = seite.locator('.pf-termin'), lambda f: seite.locator(f'.pf-karte[data-fach={f}]')
    # Die Abgabe des Proseminars steht bei den Prüfungen, auch die des Fachs, dessen Vorlesung geschafft ist
    oeffnen('pruefung')
    expect(karte('Marketing')).to_contain_text('Abgabe 7: Forschungsprojekt, ')
    expect(karte('Marketing').locator('.pf-tage')).to_have_text('12 Tage')
    expect(karte('Soziologie')).to_contain_text('Vorlesung geschafft. Präsentationen, ')
    expect(karte('Soziologie').locator('.pf-tage')).to_have_text('14 Tage')
    expect(seite.locator('#pruefung .rubrik h2')).to_have_text(['Schon vorbei','Ohne Vorlesungsprüfung'])
    # Die Note steht schon in OLAT: Dann wird nicht gefragt, wie es war. Der Tag aus OLAT ersetzt den voraussichtlichen
    expect(karte('Statik')).to_contain_text(f'Die Prüfung am {lang(-3)} ist vorbei. In OLAT steht deine Note: 4, Genügend.')
    bild('pruefungen')
    oeffnen('pruefung/Marketing')
    expect(termin.locator('h2')).to_have_text('In 12 Tagen')
    expect(termin).to_contain_text('Abgabe 7: Forschungsprojekt')
    expect(termin).to_contain_text('23:59 Uhr')
    seite.locator('#pf-bewertung summary').click()
    expect(seite.locator('#pf-bewertung li')).to_have_text(['Abgaben: 70 Punkte','Mitarbeit: 15 Punkte'])
    bild('ohne-vorlesung')
    oeffnen('pruefung/Soziologie')
    expect(termin.locator('h2')).to_have_text('Die Vorlesung ist geschafft')
    expect(termin).to_contain_text('Das Proseminar läuft für sich weiter. Als Nächstes: Präsentationen, ')
    expect(termin).to_contain_text(f'Danach am {lang(21)}.')
    expect(termin.get_by_role('link', name='Note eintragen')).to_be_visible()
    bild('vorlesung-geschafft')
    # Auf der Seite des Proseminars steht die Abgabe auch, obwohl niemand vorher die Noten geöffnet hat
    oeffnen('Marketing')
    expect(seite.locator('.fu-ps li')).to_contain_text(['Abgabe 7: Forschungsprojekt'])
    bild('proseminar')
    # Noten: Die Note der Vorlesungsprüfung ist die Endnote, vom zweiten Antritt. Punkte und Maximum kommen aus der Auswertung
    oeffnen('noten')
    expect(seite.locator('#noten')).to_contain_text('Endnote: Genügend, aus OLAT')
    assert seite.evaluate("(l=>[l.p,l.m,l.c.note])(lvStand('Statik VO'))") == [55,100,4]
    assert seite.evaluate("(l=>[l.p,l.m,l.c.note??null])(lvStand('Soziologie PS'))") == [12,15,None]
    assert seite.evaluate("NOTEN.pruefungen.filter(p=>p.fach==='Statik'&&!p.weg).map(p=>[p.datum,p.zeit,p.ort])") == [[tag(-3),'10:00','Halle 4, Sitzplatz 12']]
    bild('noten')
    # Vorlesung geschrieben, aber noch ohne Note: Es fehlen keine Punkte mehr, nur das Ergebnis
    zeile = seite.locator('.ziel-zeile', has_text='Soziologie VO')
    seite.evaluate("()=>{const teil={titel:'VO-Prüfung',art:'pruefung',suche:'VO-Prüfung',anzahl:1,max_je:100,zaehlen:null,max:100};NOTEN.bewertung={Soziologie:{text:'x',lvs:[{fach:'Soziologie',lv:'Soziologie VO',ects:null,gesamt:100,bedingung:null,schluessel:[50,60,75,85],teile:[teil]}]}};notenZeigen()}")
    expect(zeile).to_contain_text('Prüfung geschrieben, die Note fehlt noch')
    expect(zeile).not_to_contain_text('Punkte fehlen')
    seite.evaluate("()=>{PROFIL.fertig={};notenZeigen()}")
    expect(zeile).to_contain_text('VO-Prüfung: 75 % nötig')
    # Mit Note ist im geschafften Fach nichts mehr einzutragen
    oeffnen('pruefung/Statik')
    termin.get_by_role('button', name='Geschafft').click()
    expect(termin).to_contain_text('Deine Note: 4, Genügend.')
    expect(termin.get_by_role('link', name='Note eintragen')).to_have_count(0)
    # Im Kalender ist es eine Abgabe und eine Präsentation, kein Test
    assert sorted(seite.evaluate("alleTermine().map(t=>t.fach+' '+t.art+' '+t.datum)")) == sorted([f'Marketing Abgabe {tag(-20)}',f'Marketing Abgabe {tag(12)}',f'Soziologie Präsentation {tag(14)}',f'Soziologie Präsentation {tag(21)}',f'Statik Test {tag(-3)}'])
    # Startseite: Fächer ohne Ausgabe stehen klein darunter. Wird dort bald etwas fällig, bekommen sie eine Zeile, die das sagt
    oeffnen('')
    expect(seite.locator('#tagneu .vo-still')).to_have_text('Ohne Wochenausgabe: Marketing PS, Spanisch UE')
    expect(seite.locator('#tagneu .vo-zeile', has_text='Marketing')).to_have_count(0)
    bild('start')
    # Nur im Speicher geändert: Lädt die Seite die Noten danach noch einmal, ist das Datum wieder weg. Darum setzen, bis die Zeile steht
    seite.wait_for_function("t=>{const p=NOTEN.pruefungen.find(p=>p.titel.startsWith('Abgabe 7'));if(p.datum!==t){p.datum=t;zeichne()}return [...document.querySelectorAll('#tagneu .vo-zeile h2')].some(h=>h.textContent.startsWith('Abgabe 7'))}", arg=tag(3), polling=300)
    expect(seite.locator('#tagneu .vo-zeile', has_text='Marketing').locator('h2')).to_have_text('Abgabe 7: Forschungsprojekt')
    expect(seite.locator('#tagneu .vo-still')).to_have_text('Ohne Wochenausgabe: Spanisch UE')
    bild('start-bald')
    # Hochladen: In einer Übung sind es keine Vorlesungsfolien. Eine eigene Wahl bleibt
    oeffnen('unterlagen')
    expect(seite.locator('#unterlagen .ul-fach').first).to_be_visible()
    seite.locator('#ul-neu summary').click()
    fach, art = seite.locator('#unterlagen [name=fach]'), seite.locator('#unterlagen [name=art]')
    expect(fach).to_have_value('Marketing')
    expect(art).to_have_value('ps')
    for name, erwartet in (('Soziologie','folien'), ('Spanisch','ps')):
        fach.fill(name); fach.press('Tab')
        expect(art).to_have_value(erwartet)
    art.select_option('altklausur')
    fach.fill('Soziologie'); fach.press('Tab')
    expect(art).to_have_value('altklausur')
    # Zweite Runde: OLAT verschiebt den Tag, ein Kurs ohne Art, ein Proseminar mit Klausur und Abgabe am selben Tag. Je Prüfung ein Eintrag, auch nach dem dritten Laden. Die 5 vom ersten Antritt gilt nach „Geschafft“ nicht
    platz = lambda fach, n, lv: punkte(fach,'Termin-Sitzplatz',f'Bewertet\nBeginn: {lang(n)} {(heute+datetime.timedelta(days=n)).year} (Fr), 10:00\nOrt: Halle 4',lv)
    seite.evaluate("""async dateien=>{for(const [p,x] of Object.entries(dateien)){const w='/api/gh/repos/lernhelfer/konto/contents/'+p,sha=(await(await fetch(w)).json()).sha;
        const r=await fetch(w,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({sha,content:btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(x))))})});if(!r.ok)throw Error(p+r.status)}}""", {
        'onlinetests.json':[platz('Statik',5,'VO'), platz('Soziologie',10,None), platz('Marketing',9,'PR'), punkte('Statik','Antritt 1',klausur(5,40,8,12),'VO',datum=tag(-90))],
        'noten.json':{'lv':{}, 'eintraege':[], 'pruefungen':[{'id':'a','fach':'Statik','titel':'VO-Prüfung','datum':tag(-3),'zeit':'10:00','ort':'Halle 4','quelle':'olat','olat':'Statik|Termin-Sitzplatz'}]},
        'pruefungsstoff.json':{'Marketing':{'haken':{}, 'dateien':{}, 'stand':None, 'rahmen':None, 'uebung':{'h':'b', 'zeit':tag(0)+'T08:00:00.000Z', 'termine':[{'titel':'PS-Klausur und Abgabe 8','datum':tag(9),'zeit':None}], 'bewertung':['Abgaben: 70 Punkte']}}}})
    for _ in range(3):
        oeffnen('noten')
        expect(seite.locator('#noten')).to_contain_text('Statik')  # direkt geöffnet: Die Termine kommen auch, wenn „Noten“ vor der Fachliste lädt
        seite.evaluate("(async()=>{while(fachLaden)await new Promise(r=>setTimeout(r,50));await notenLaden()})()")
    soll = [['Marketing',tag(9),'PS-Klausur und Abgabe 8','Halle 4',False], ['Soziologie',tag(10),'Prüfung','Halle 4',False], ['Statik',tag(5),'VO-Prüfung','Halle 4',False]]
    for _ in range(30):  # start() lädt die Noten nach der Fachliste noch einmal, erst dann stimmt der Titel
        da = seite.evaluate("NOTEN.pruefungen.map(p=>[p.fach,p.datum,p.titel,p.ort,!!p.weg]).sort()")
        if da == soll: break
        seite.wait_for_timeout(100)
    assert da == soll, da
    assert seite.evaluate("['PS-Klausur und Abgabe 8','Abgabe 7: Testkonzept','Präsentation'].map(t=>BetaPruefung.KEINE.test(t))") == [False,True,True]
    assert seite.evaluate("(l=>[l.p,l.m,l.c.note??null])(lvStand('Statik VO'))") == [0,0,None]
    # Die Hauptseite vergleicht nur text. Was aus der Übung dazukommt, steht daneben, sonst fragten beide abwechselnd die KI
    assert seite.evaluate("""async()=>{let n=0;anfrage=async()=>{n++;return{choices:[{message:{content:'{"lvs":[]}'}}]}};NOTEN.bewertung={};const lauf=()=>{BEW_LAEUFT.clear();return bewertungenPruefen()};
        await lauf();const eins=n;await lauf();const b=NOTEN.bewertung.Marketing;return[eins>0,n-eins,b.text,!!b.uebung]}""") == [True,0,'',True]
    # Nach „Ich trete noch einmal an“ zählt die 5 von damals nicht, eine neue 5 schon. Ein selbst eingetragener Tag bleibt stehen, der verschobene aus OLAT kommt dazu
    fuenf = """([am,pruefung])=>{PROFIL={...PROFIL,fertig:{},nochmal:{Statik:'2026-01-10'}};NOTEN.eintraege=[{id:'x',lv:'Statik VO',titel:'A',datum:am,punkte:40,max:100,note:5}];
        NOTEN.pruefungen=pruefung?[{id:'y',fach:'Statik',titel:'VO-Prüfung',datum:pruefung}]:[];return lvStand('Statik VO').c.note??null}"""
    assert [seite.evaluate(fuenf, x) for x in (['2026-01-12',None], ['2026-01-12','2026-02-20'], ['2026-02-25','2026-02-20'])] == [None,None,5]
    selbst = seite.evaluate("""async()=>{NOTEN.pruefungen=[{id:'z',fach:'Statik',titel:'VO-Prüfung',datum:HEUTE,olat:'Statik|Termin-Sitzplatz'}];await notenSpeichern();NOTEN_P=null;await notenLaden();NOTEN_P=null;await notenLaden();
        return NOTEN.pruefungen.filter(p=>p.fach==='Statik').map(p=>[p.datum,p.quelle||''])}""")
    assert selbst == [[tag(0),''],[tag(5),'olat']], selbst
    # Zieht OLAT auf den eigenen Tag zurück, bleibt nur der. Zwei Rückgaben im selben Baustein sind zwei Prüfungen, auch nach dem zweiten Laden
    folge = seite.evaluate("""async()=>{const alle=TESTS,t={...alle.find(x=>x.fach==='Statik'&&/Beginn:/.test(x.startseite)),kurs:'9',baustein:'8'},
        auf=(d,datei)=>({...t,datei,titel:datei||t.titel,startseite:`Beginn: ${d.split('-').reverse().join('.')}, 10:00`}),lauf=async(...l)=>{TESTS=l;NOTEN_P=null;await notenLaden();return NOTEN.pruefungen.filter(p=>p.fach==='Statik'&&!p.weg).map(p=>p.datum).sort()};
        const r=[];NOTEN.pruefungen=[{id:'z',fach:'Statik',titel:'VO-Prüfung',datum:'2027-03-10'}];await notenSpeichern();
        for(const d of ['2027-03-10','2027-03-14','2027-03-10'])r.push(await lauf(auf(d)));
        NOTEN.pruefungen=[];await notenSpeichern();for(let i=0;i<2;i++)r.push(await lauf(auf('2027-03-10','A.pdf'),auf('2027-04-20','B.pdf')));TESTS=alle;return r}""")
    assert folge == [['2027-03-10'],['2027-03-10','2027-03-14'],['2027-03-10']]+[['2027-03-10','2027-04-20']]*2, folge
    assert seite.evaluate("()=>{PROFIL={...PROFIL,fertig:{},nochmal:{Statik:'2026-01-10'}};NOTEN.pruefungen=[];NOTEN.eintraege=['2026-01-12','2026-02-25'].map((datum,i)=>({id:'n'+i,lv:'Statik VO',titel:'A'+i,datum,punkte:40,max:100,note:5}));return lvStand('Statik VO').c.note}") == 5
    # Ein Gerät verknüpft die Prüfung mit OLAT, das andere löscht sie: Sie bleibt gelöscht
    assert seite.evaluate("()=>{const x={id:'a',fach:'F',titel:'P',datum:'2027-01-01'},hier={pruefungen:[{...x,weg:true}]};mischenDrei(hier,{pruefungen:[{...x,olat:'o',quelle:'olat'}]},{pruefungen:[x]});return hier.pruefungen.map(p=>[p.id,!!p.weg])}") == [['a',True]]
    serie = 'BEGIN:VEVENT\nUID:a\nSUMMARY:PS X\nDTSTART:20261006T090000\nDTEND:20261006T110000\nRRULE:FREQ=WEEKLY;COUNT=3\nEND:VEVENT\nBEGIN:VEVENT\nUID:a\nRECURRENCE-ID;TZID=Europe/Vienna:20261013T090000\nSUMMARY:PS X\nDTSTART:20261015T090000\nDTEND:20261015T110000\nEND:VEVENT'
    assert seite.evaluate("t=>icsLesen(t).map(x=>x.datum).sort()", serie) == ['2026-10-06','2026-10-15','2026-10-20']
    assert not fehler, fehler
    kontext.close()
    print('Übung und Ergebnisse ok')


def termine_pruefen(browser, url):
    """Termine und Noten: eine Seite mit Woche, dem Nächsten in einer Liste und Noten. Jede alte Adresse führt zu ihrem Teil. An einem Samstag, an dem noch etwas ansteht, bleibt die Woche stehen."""
    kontext = browser.new_context(viewport={'width':390,'height':780}, reduced_motion='reduce', service_workers='block', locale='de-AT', timezone_id='Europe/Vienna')
    seite = kontext.new_page()
    seite.set_default_timeout(5000)
    fehler = []
    seite.on('pageerror', lambda e: fehler.append(str(e)))
    uhr = lambda t: seite.clock.set_fixed_time(datetime.datetime.fromisoformat(t+'T12:00:00+01:00'))
    uhr('2026-12-12')  # Samstag
    termin = lambda d, art, titel: {'datum':d, 'zeit':None, 'art':art, 'titel':titel, 'code':art}
    ausgabe = '## Zusammenfassung der letzten Einheit\n### Markt\nEin Satz.\n*Quelle: vo1.pdf, S. 1*\n\n```json\n' + json.dumps({'schlagzeile':'Eins', 'todo':[], 'begriffe':[], 'termine':[termin('2026-12-12','Test','Klausur am Samstag'), termin('2026-12-20','Abgabe','Blatt 4')]}) + '\n```'
    ics = '\r\n'.join(['BEGIN:VCALENDAR','PRODID:-//Uni//DE','BEGIN:VEVENT','DTSTART:20261210T000000','SUMMARY:Feiertag','END:VEVENT','BEGIN:VEVENT','DTSTART:20261211T100000','DTEND:20261211T113000','SUMMARY:Sprechstunde','END:VEVENT','END:VCALENDAR',''])
    test = lambda n, von, bis, **x: {'fach':'VWL', 'titel':f'Onlinetest {n}', 'von':von, 'bis':bis, 'punkte':4, **x}
    gezaehlt, warten, haelt = [], [], {'kalender':False, 'noten':False}  # was die Seite als geöffnet meldet, und Anfragen, die der Test festhält
    seite.on('request', lambda q: q.url.endswith('/api/nutzung') and gezaehlt.append(q.post_data_json['was']))
    seite.route('**/contents/kalender*', lambda r: warten.append(r) if haelt['kalender'] else r.continue_())
    seite.route('**/contents/noten.json*', lambda r: warten.append(r) if haelt['noten'] and r.request.method == 'PUT' else r.continue_())
    def weiter():
        haelt.update(kalender=False, noten=False)
        while warten: warten.pop().continue_()
    dateien = {'faecher/VWL.json':json.dumps({'dateien':[{'datei':'VO/vo1.pdf','art':'folien','text':'=== Seite 1 ===\nMarkt'}]}), 'lernseiten/VWL/2026-12-09.md':ausgabe, 'kalender/Uni_20260911131855.ics':ics,
        'onlinetests.json':json.dumps([test(1,'2026-12-01T08:00','2026-12-05T08:00',erledigt=True), test(2,'2026-12-10T08:00','2026-12-14T08:00'), test(3,'2026-12-30T08:00','2027-01-04T08:00'), *(test(n,'2026-12-01T08:00',None) for n in range(4,8))]),
        'noten.json':json.dumps({'lv':{}, 'eintraege':[{'id':'e','lv':'VWL PS','titel':'Zwischentest','datum':'2026-12-01','punkte':8,'max':10}], 'pruefungen':[{'id':'a','fach':'VWL','titel':'VO-Prüfung','datum':'2026-12-28','zeit':'10:00'}]})}
    seite.goto(url+'/app')
    seite.evaluate("""async dateien=>{const post=(p,b,method='POST')=>fetch('/api/'+p,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'termine-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        for(const [p,text] of Object.entries(dateien)) await post('gh/repos/lernhelfer/konto/contents/'+p,{content:btoa(String.fromCharCode(...new TextEncoder().encode(text)))},'PUT')}""", dateien)
    oben = lambda teil: seite.evaluate("t=>Math.round($(t).getBoundingClientRect().top)", teil)
    # Die Woche: Die Klausur hat ihren eigenen Tag, der Feiertag keine Uhrzeit, der Dateiname keine Ziffern
    seite.goto(url+'/app#/kalender')
    seite.reload()
    kal, als, noten = seite.locator('#kalender'), seite.locator('#onlinetests'), seite.locator('#noten')
    expect(kal.locator('.unterzeile')).to_contain_text('7. Dezember bis 12. Dezember')
    expect(kal.locator('.kal-eintrag')).to_have_count(3)
    expect(kal.locator('.kal-eintrag', has_text='Feiertag')).to_contain_text('ganztägig')
    expect(kal.locator('.kal-eintrag', has_text='Feiertag').locator('b')).to_have_text('Uni')
    expect(kal.locator('.kal-eintrag', has_text='Klausur am Samstag').locator('.zeit')).to_have_text('ganztägig')  # beim Freitag stünde davor „Sa“
    # Tests und Prüfungen in einer Liste, das Nächste zuerst, Tests ohne Frist zuletzt. Was vorbei ist, liegt zugeklappt darunter
    expect(als.locator('.pr-titel, .testzeile a').locator('visible=true')).to_have_text(['Onlinetest 2','VO-Prüfung','Onlinetest 3','Onlinetest 4','Onlinetest 5','Onlinetest 6'])
    # Gezählt wird ein Teil erst, wenn er zu sehen ist
    seite.wait_for_timeout(300)
    assert 'seite:kalender' in gezaehlt and 'seite:noten' not in gezaehlt, gezaehlt
    seite.evaluate('scrollTo(0,document.documentElement.scrollHeight)')
    for _ in range(30):  # neben anderen Proben reichten feste 300 ms nicht immer
        if 'seite:noten' in gezaehlt: break
        seite.wait_for_timeout(100)
    seite.wait_for_timeout(300)
    assert gezaehlt.count('seite:noten') == 1, gezaehlt
    als.locator('#test-fertig > summary').click()
    expect(als.locator('#test-fertig a')).to_have_text(['Onlinetest 1'])
    expect(noten.locator('#noten-alle')).not_to_have_attribute('open','')
    # Jede Adresse führt zu ihrem Teil, Neuzeichnen verschiebt nichts, ein einzelner Test bleibt eine eigene Seite
    for teil in ('noten','onlinetests'):
        seite.goto('about:blank')
        seite.goto(url+'/app#/'+teil)
        expect(noten.locator('.ziel-blatt')).to_be_visible()
        seite.wait_for_timeout(400)
        assert abs(oben(teil)) < 40 or seite.evaluate("scrollY+innerHeight>=document.documentElement.scrollHeight-2"), (teil, oben(teil))
        assert seite.evaluate('document.activeElement.id') == teil  # die Tabulatortaste geht dort weiter, nicht oben beim Kalender
    # Auch eine aufgeklappte Prüfung bleibt offen
    als.locator('.pr-zeile > summary').click()
    seite.evaluate("scrollTo(0,300);zeichne()")
    seite.wait_for_timeout(300)
    assert seite.evaluate("scrollY") == 300
    expect(als.locator('.pr-zeile[open]')).to_have_count(1)
    # Eine Prüfung eintragen und noch während des Speicherns einen Test öffnen: Er bleibt offen, Zurück führt zur Liste
    seite.goto('about:blank')
    seite.goto(url+'/app#/kalender')
    als.locator('#pruefung-neu > summary').click()
    als.locator('[name=titel]').fill('Nachprüfung')
    als.locator('[name=datum]').fill('2026-12-13')
    haelt['noten'] = True
    als.get_by_role('button', name='Eintragen').click()
    als.get_by_role('link', name='Onlinetest 2').click()
    expect(als.locator('h1')).to_have_text('Onlinetest 2')
    expect(kal).to_be_hidden()
    weiter()
    seite.wait_for_timeout(500)
    expect(als.locator('h1')).to_have_text('Onlinetest 2')
    seite.go_back()
    expect(kal).to_be_visible()
    for _ in range(12):  # unter Last lädt der Kalender darüber später fertig
        seite.wait_for_timeout(400)
        if abs(oben('onlinetests')) < 40: break
    assert seite.url.endswith('#/onlinetests') and abs(oben('onlinetests')) < 40, (seite.url, oben('onlinetests'))
    # Sie steht gleich in der Liste und im Kalender, gelöscht fehlt sie in beiden
    nach = kal.locator('.kal-eintrag', has_text='Nachprüfung')
    expect(als.locator('.testzeile').first).to_contain_text('Nachprüfung')
    expect(nach).to_be_visible()
    seite.once('dialog', lambda d: d.accept())
    als.locator('.pr-zeile > summary').first.click()
    als.get_by_role('button', name='Termin löschen').first.click()
    expect(nach).to_have_count(0)
    expect(als.locator('.testzeile').first).to_contain_text('Onlinetest 2')
    # Eine Prüfung aus der Ausgabe, verschoben: Am alten Tag fehlt sie, zurückgestellt ist sie wieder da
    assert seite.evaluate("""()=>{const da=()=>alleTermine().filter(t=>t.titel==='Klausur am Samstag').map(t=>t.datum), p=(datum,weg)=>NOTEN.pruefungen.push({id:datum+weg,fach:'VWL',titel:'Klausur am Samstag',datum,weg}), aus=[da()];
        p('2026-12-12',true); p('2026-12-15'); aus.push(da()); NOTEN.pruefungen.at(-1).weg=true; p('2026-12-12'); aus.push(da()); NOTEN.pruefungen.splice(-3); return aus}""") == [['2026-12-12'],['2026-12-15'],['2026-12-12']]
    # Kommt der Kalender erst, wenn man bei den Noten schon tippt, bleiben Feld und Stelle
    seite.goto('about:blank')
    haelt['kalender'] = True
    seite.goto(url+'/app#/noten')
    noten.locator('#noten-neu > summary').click()
    noten.locator('#noten-form [name=lv]').click()
    seite.keyboard.type('Mathe')
    stelle = oben('noten-form')
    seite.evaluate("document.documentElement.style.overflowAnchor='none'")  # wie in Safari: Dort gleicht der Browser den Rollstand nicht selbst aus
    weiter()
    expect(kal.locator('.kal-eintrag', has_text='Feiertag')).to_be_visible()
    seite.wait_for_timeout(300)
    seite.keyboard.type('matik')
    expect(noten.locator('#noten-form [name=lv]')).to_have_value('Mathematik')
    assert abs(oben('noten-form')-stelle) < 5, (stelle, oben('noten-form'))
    # Ein Testkonto ohne Onlinetests behält Liste und Formular für Prüfungen, sie stehen dann bei den Noten
    seite.evaluate("ICH.beta=['kalender','noten'];ICH.ecke=false;zeichne()")
    expect(noten.locator('.pr-titel')).to_have_text('VO-Prüfung')
    expect(noten.locator('#pruefung-neu')).to_be_visible()
    expect(als).to_be_hidden()
    seite.evaluate('ICH.beta=null')
    # Sonntag ohne Rest: Dann zeigt der Kalender schon die nächste Woche
    uhr('2026-12-13')
    seite.reload()
    expect(kal.locator('.unterzeile')).to_contain_text('14. Dezember bis 18. Dezember')
    expect(kal.locator('.kal-eintrag')).to_contain_text('Blatt 4')  # die Abgabe am Sonntag steht beim Freitag
    # Base: Kalender und Noten bleiben gesperrt, die Tests offen
    seite.evaluate("ICH.tarif='base';location.hash='#/onlinetests';zeichne()")
    expect(seite.locator('#reiter nav a')).to_have_count(3)
    expect(seite.locator('#reiter nav')).to_be_visible()
    expect(als.locator('.testzeile a').first).to_have_text('Onlinetest 2')
    expect(als.locator('.pr-titel')).to_have_count(0)
    expect(kal).to_be_hidden()
    expect(noten).to_be_hidden()
    seite.evaluate("TESTS=[];ABGLEICH=null;testUebersicht()")  # noch nie verbunden: Das ist hier der eine Hauptknopf
    expect(als.locator('.knopf.voll')).to_have_text('Mit OLAT verbinden')
    assert seite.evaluate('document.documentElement.scrollWidth') <= 390
    assert not fehler, fehler
    kontext.close()
    print('Termine ok')


def bremse_pruefen(browser, url):
    """Kostenbremse der Automatik: „Mein Tag“ nennt die Ausgabe, auf die die nächste wartet. Gelesen ist sie nach zehn sichtbaren Sekunden, nicht durchs Vorladen."""
    kontext = browser.new_context(viewport={'width':1260,'height':910}, service_workers='block', reduced_motion='reduce')
    seite = kontext.new_page()
    seite.set_default_timeout(5000)
    fehler, gemeldet = [], []
    seite.on('pageerror', lambda e: fehler.append(str(e)))
    seite.on('request', lambda q: q.url.endswith('/api/uni-antwort') and gemeldet.append(q.post_data_json))
    heute = datetime.date.today()
    termine = {'VWL':[heute-datetime.timedelta(days=n) for n in (8,1)], 'Recht':[heute-datetime.timedelta(days=n) for n in (9,2)]}
    ics = 'BEGIN:VCALENDAR\n'+''.join(f'BEGIN:VEVENT\nSUMMARY:VO {f}\nDTSTART:{t:%Y%m%d}T090000\nDTEND:{t:%Y%m%d}T100000\nEND:VEVENT\n' for f, l in termine.items() for t in l)+'END:VCALENDAR'
    plan = {f:{'rahmen':{'plan':[{'datum':str(t),'datei':f'Thema-{i}.pdf'} for i, t in enumerate(l, 1)]}} for f, l in termine.items()}
    tag = str(termine['VWL'][1])
    ausgabe = '*Automatisch*\n\n## Auf einen Blick\nPreise.\n\n## Zusammenfassung der letzten Einheit\n### Wie stark reagiert die Nachfrage?\nSteigt der Preis, sinkt die Menge.\n\n```json\n{"schlagzeile":"Wie stark reagiert die Nachfrage?","begriffe":[]}\n```'
    dateien = {'kalender/Uni.ics':ics, 'pruefungsstoff.json':json.dumps(plan), f'lernseiten/VWL/{tag}.md':ausgabe,
        **{f'faecher/{f}.json':json.dumps({'dateien':[{'datei':f'VO/Thema-{i}.pdf','art':'folien','text':f'Einheit {i} der Vorlesung {f}.'} for i in (1,2)]}) for f in termine}}
    seite.goto(url+'/app')
    seite.evaluate("""async dateien=>{const post=(p,b,m='POST')=>fetch('/api/'+p,{method:m,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'bremse@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        for(const [p,content] of Object.entries(dateien)) await post('gh/repos/lernhelfer/konto/contents/'+p,{content},'PUT');
        await post('automatik',{an:true,aus:[]})}""", {p:base64.b64encode(t.encode()).decode() for p, t in dateien.items()})
    db = sqlite3.connect(Path(os.environ['BETA_DATEN'])/'lernhelfer.db', timeout=5)
    db.execute("insert or replace into uni_job(konto,fach,tag,status,sha,quelle) select konto,'VWL',?,'fertig',sha,'alt' from dateien where pfad=?", (tag, f'lernseiten/VWL/{tag}.md'))
    db.commit()
    gelesen = lambda: db.execute("select gelesen from uni_job where fach='VWL' and tag=?", (tag,)).fetchone()[0]
    satz = 'Die nächste Ausgabe entsteht, sobald du diese geöffnet hast.'
    seite.clock.install()
    seite.goto(url+'/app#/')
    seite.reload()
    expect(seite.locator('#tagneu')).to_contain_text(satz)
    assert seite.locator('#tagneu').inner_text().count(satz) == 1
    recht = seite.locator('#tagneu article').filter(has_text='Recht').first
    expect(recht).to_contain_text('Kommt von selbst, sobald du eine andere gelesen hast.')
    for name, breite, dunkel in (('bremse-hell',1260,False), ('bremse-dunkel',1260,True), ('bremse-handy',390,False)):
        seite.set_viewport_size({'width':breite,'height':910})
        seite.evaluate("d => { localStorage.setItem('thema', d ? 'dunkel' : 'hell'); aussehen(); }", dunkel)
        assert seite.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), name
        if os.getenv('BETA_BILDER'):
            seite.screenshot(path=str(Path(os.environ['BETA_BILDER'])/(name+'.png')))
    seite.clock.run_for(15000)
    assert not gemeldet and gelesen() == 0, gemeldet  # vorgeladen, aber nicht offen
    def ausgabe_oeffnen():
        seite.goto(url+f'/app#/VWL/{tag}/los/0')
        expect(seite.locator('#ausgabe h1')).to_have_text('VWL')
        expect(seite.locator('#ausgabe .bl-ende')).to_have_count(1)
    # „Nach Datum“ gilt für Fächer mit mehreren Ausgaben: Hier gibt es noch keine, also bleiben die Knöpfe zum Zusammenfassen
    seite.evaluate("merk('fu-sicht','datum')")
    seite.goto(url+'/app#/Recht')
    expect(seite.get_by_role('button', name='Zusammenfassen', exact=True)).to_have_count(2)
    ausgabe_oeffnen()
    expect(seite.locator('#ausgabe .unterzeile')).to_contain_text('VO 2')
    assert seite.evaluate("t=>{const d=STOFF_D.daten;STOFF_D.daten=null;const n=einheitName('VWL',t);STOFF_D.daten=d;return n}", tag) == ''  # ohne Semesterplan wäre die Nummer geraten
    assert seite.url.endswith('/VWL/'+tag), seite.url  # „/los/0“ gilt nur beim Öffnen
    seite.clock.run_for(8000)
    seite.goto(url+'/app#/VWL')  # die Übersicht des Fachs ist nicht die Ausgabe
    expect(seite.locator('#ausgabe .bl-weg')).to_have_count(0)
    seite.clock.run_for(15000)
    ausgabe_oeffnen()
    seite.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true})")
    seite.clock.run_for(15000)
    assert not gemeldet, gemeldet
    seite.evaluate("delete document.hidden")
    seite.route('**/api/uni-antwort', lambda route: route.abort(), times=1)  # Netz weg: zehn Sekunden später noch einmal
    seite.clock.run_for(11000)
    seite.wait_for_timeout(200)
    assert len(gemeldet) == 1 and gelesen() == 0, gemeldet
    with seite.expect_response('**/api/uni-antwort'):
        seite.clock.run_for(10000)
    seite.clock.run_for(30000)
    assert gemeldet == [{'art':'gelesen','fach':'VWL','tag':tag}]*2 and gelesen() == 1, gemeldet
    seite.goto(url+'/app#/')
    expect(seite.locator('#tagneu h1')).to_be_visible()
    expect(seite.locator('#tagneu')).not_to_contain_text(satz)
    zeile = seite.locator('#tagneu .vo-zeile').filter(has_text='VWL')
    expect(zeile).to_have_class(re.compile('vo-gelesen'))  # der Server weiß es, also auf jedem Gerät
    assert not fehler, fehler
    db.close()
    kontext.close()
    print('Kostenbremse ok')


def einstieg_pruefen(browser, url):
    """Ohne Konto: Folie antippen, Beispiel lesen, eigene Folien hochladen und dabei das Konto anlegen. Danach die leeren Seiten."""
    fehler, auftraege, lage = [], [], {'fertig':False}
    def neu(kontext=None):
        s = (kontext or browser.new_context(viewport={'width':375,'height':664}, service_workers='block', reduced_motion='reduce')).new_page()
        s.set_default_timeout(5000)
        s.on('pageerror', lambda e: fehler.append(str(e)))
        def auftrag(route):  # der Server schreibt die Ausgabe; hier nur, was die App davon sieht
            if route.request.method == 'POST':
                auftraege.append(route.request.post_data_json)
                return route.fulfill(json=dict(fach=auftraege[-1]['fach'], datum=auftraege[-1]['datum'], hinweis='Schreibt …', start=int(time.time()*1000)))
            a = auftraege[-1:] and dict(fach=auftraege[-1]['fach'], datum=auftraege[-1]['datum'], hinweis='', **({'ende':1,'sha':'x'} if lage['fertig'] else {}))
            route.fulfill(json=dict(auftraege=[a] if a else []))
        s.route('**/api/ausgabe', auftrag)
        return s
    haupt = lambda s: s.locator('main .knopf.voll:visible').all_inner_texts()
    def begonnen(s, n):  # der Auftrag geht erst hinaus, wenn die Seite schon „Bis dahin“ sagt, und nur einmal
        for _ in range(40):
            if len(auftraege) >= n: break
            s.wait_for_timeout(100)
        s.wait_for_timeout(300)
        assert len(auftraege) == n, len(auftraege)
    schicken = """async([p,b,m])=>{const r=await fetch('/api/'+p,{method:m,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});if(!r.ok)throw Error(p+r.status)}"""
    folien = dict(name='VO Statistik 03 Streuung WiSe26.txt', mimeType='text/plain', buffer=('Varianz: mittlere quadrierte Abweichung vom Mittelwert. '*20).encode())
    kaputt = dict(name='Skript.pdf', mimeType='application/pdf', buffer=b'%PDF-1.4 kaputt')
    def waehlen(s, knopf, dateien):
        with s.expect_file_chooser() as w:
            s.get_by_text(knopf).locator('visible=true').click()
        w.value.set_files(dateien)
    def hochladen(s, mail, dateien=None):
        s.goto(url+'/app')
        waehlen(s, 'Eigene Folien hochladen', dateien or [folien, kaputt])
        form = s.locator('.bl-neu')
        expect(form.locator('[name=fach]')).to_have_value('Statistik')  # aus dem Dateinamen, ohne Nummer und Semester
        form.locator('button.voll').click()  # noch leer: sagt, was fehlt, und behält alles
        expect(form.get_by_role('alert')).to_be_visible()
        form.locator('[name=email]').fill(mail)
        form.locator('[name=passwort]').fill('nur-lokales-testkonto')
        form.locator('[name=agb]').check()
        form.locator('button.voll').click()

    # erstes Bild am Handy: ein Hauptknopf, ganz zu sehen; die Folie erklärt sich beim Antippen
    s = neu()
    s.goto(url+'/app')
    knopf = s.get_by_role('link', name='Beispiel lesen')
    expect(knopf).to_be_visible()
    lage_knopf = knopf.bounding_box()
    assert lage_knopf['y']+lage_knopf['height'] <= 664, lage_knopf
    assert haupt(s) == ['Beispiel lesen']
    expect(s.locator('#seitenleiste')).to_be_hidden()
    s.locator('.bl-blatt button').filter(has_text='Testing').click()
    expect(s.locator('.bl-satz')).to_contain_text('56 statt 42 %')
    knopf.click()
    for wahl in ('Ich lerne es in 34 % weniger Zeit neu', 'Zuklappen und aufschreiben, was ich noch weiß', 'In etwa elf Tagen'):
        s.get_by_role('button', name=wahl).click()
        s.locator('.lernteil[open] .knopf.voll:visible').click()
    expect(s.locator('#ausgabe')).to_contain_text('3 von 3 Teilen verstanden')
    assert not auftraege

    # andere Seiten ohne Konto: zeigen, was es dort gibt. Nur wo es nichts zu zeigen gibt, kommt gleich das Konto
    s.goto(url+'/app#/karten')
    expect(s.locator('#karten')).to_contain_text('So ist eine Karte')
    assert haupt(s) == ['Folien wählen']
    s.goto(url+'/app#/kalender')
    expect(s.locator('#ei-schlagzeile')).to_contain_text('„Kalender“')

    # nichts Lesbares gewählt: gleich sagen, nicht erst nach einem Konto fragen
    s = neu()
    s.goto(url+'/app')
    waehlen(s, 'Eigene Folien hochladen', [kaputt])
    expect(s.locator('#unterlagen')).to_contain_text('Die PDF ist beschädigt')
    expect(s.locator('.bl-neu')).to_have_count(0)
    assert haupt(s) == ['Andere Datei wählen']

    # eigene Folien: das Konto entsteht im selben Formular, die erste Ausgabe beginnt und öffnet sich von selbst. Was sich nicht lesen ließ, steht dabei
    hochladen(s, 'einstieg@student.uibk.ac.at')
    expect(s).to_have_url(re.compile('#/Statistik$'))
    expect(s.locator('#status')).to_contain_text('„Skript.pdf“ fehlt')
    expect(s.locator('#ausgabe')).to_contain_text('Bis dahin eine Frage')
    begonnen(s, 1)
    assert 'Varianz' in json.dumps(auftraege[0]['messages'], ensure_ascii=False), auftraege
    text = '## Zusammenfassung\n**Das Wichtigste**\n- Streuung misst Abstand.\n\n### Varianz\nMittlere quadrierte Abweichung.\n\n#### Check: Was misst sie?\nDie Streuung.\n'
    s.evaluate(schicken, [f"gh/repos/lernhelfer/konto/contents/lernseiten/Statistik/{auftraege[0]['datum']}.md", {'content':base64.b64encode(text.encode()).decode()}, 'PUT'])
    lage['fertig'] = True
    expect(s).to_have_url(re.compile(r'#/Statistik/20\d\d-'))
    expect(s.locator('#ausgabe .kern')).to_contain_text('Streuung misst Abstand')

    # abgemeldet auf eine Seite, die ein Konto braucht: sagt wofür, und führt nach dem Anmelden dorthin
    s.evaluate(schicken, ['abmelden', {}, 'POST'])
    s.goto(url+'/app#/karten')
    s.reload()
    expect(s.locator('#ei-schlagzeile')).to_contain_text('„Üben“')
    s.goto(url+'/app#/registrieren')
    s.locator('.gast-konto').get_by_role('link', name='Anmelden').click()
    expect(s.locator('#ei-titel')).to_have_text('Anmelden')
    s.locator('.gast-konto [name=email]').first.fill('einstieg@student.uibk.ac.at')
    s.locator('.gast-konto [name=passwort]').fill('nur-lokales-testkonto')
    s.locator('.gast-konto button.voll').first.click()
    expect(s.locator('#karten')).to_be_visible()
    assert s.url.endswith('#/karten')

    # Adresse noch nicht bestätigt: Die Folien sind gespeichert, und nach dem Bestätigen geht es ohne weiteren Tipp los
    s = neu()
    lage['fertig'] = False
    hochladen(s, 'einstieg@example.com')
    expect(s.locator('main')).to_contain_text('einstieg@example.com')
    assert len(auftraege) == 1
    s.get_by_role('link', name='Unterlagen ansehen').click()  # eine falsche Datei lässt sich auch jetzt entfernen
    expect(s.locator('#unterlagen').get_by_role('button', name='Entfernen')).to_be_visible()
    db = sqlite3.connect(Path(os.environ['BETA_DATEN'])/'lernhelfer.db', timeout=5)
    db.execute("update konten set bestaetigt=1 where email='einstieg@example.com'")
    db.commit()
    db.close()
    s.evaluate('bestaetigtPruefen()')
    expect(s).to_have_url(re.compile('#/Statistik$'))
    expect(s.locator('#ausgabe')).to_contain_text('Bis dahin eine Frage')
    begonnen(s, 2)

    # Mail-Link im selben Fenster: bestätigt und macht gleich weiter. Das Schaubild in der PDF liest die KI erst jetzt, es darf nicht still fehlen
    blatt = browser.new_page()
    blatt.set_content('<p style="break-after:page">Die Varianz ist die mittlere quadrierte Abweichung.</p><svg width="300" height="200"><path d="M0 0L300 200" stroke="#000"/></svg>')
    pdf = blatt.pdf()
    blatt.close()
    s = neu()
    def ki(r):
        if lage.get('link'): return r.fulfill(json={'choices':[{'message':{'content':'[Abbildung: Gerade nach unten]'}}]})
        r.fulfill(status=403, json={'error':{'message':'Bitte bestätige zuerst deine E-Mail-Adresse.'}})  # wie mitKontingent() im Server, dem hier der Schlüssel fehlt
    s.context.route('**/api/ki', ki)
    hochladen(s, 'link@example.com', [{'name':'VO Statistik 03.pdf','mimeType':'application/pdf','buffer':pdf}])
    expect(s.locator('main')).to_contain_text('link@example.com')
    expect(s.locator('.bl-neu')).to_contain_text('Bitte bestätige zuerst')
    lage['link'] = True
    db = sqlite3.connect(Path(os.environ['BETA_DATEN'])/'lernhelfer.db', timeout=5)
    db.execute("insert into marken values (?,(select id from konten where email='link@example.com'),'bestaetigen',?)", (hashlib.sha256(b'probe-link').hexdigest(), int(time.time()*1000)+3600_000))
    db.commit()
    db.close()
    s.evaluate("location.hash='#bestaetigen=probe-link'")
    expect(s).to_have_url(re.compile('#/Statistik$'))
    begonnen(s, 3)
    assert 'Gerade nach unten' in json.dumps(auftraege[2]['messages'], ensure_ascii=False)
    # die Ausgabe läuft noch: Eine zweite Datei kommt dazu, und die Seite sagt, dass sie dort noch fehlt
    s.goto(url+'/app#/beispiel')
    alt = dict(name='VO Statistik 05.doc', mimeType='application/msword', buffer=b'x'*400)
    waehlen(s, 'Folien wählen', [{**folien, 'name':'VO Statistik 04.txt'}, alt])
    s.locator('.bl-neu button.voll').click()
    expect(s.locator('#status')).to_contain_text('kennt diese Dateien noch nicht')
    expect(s.locator('#status')).to_contain_text('„VO Statistik 05.doc“ fehlt')
    begonnen(s, 3)

    # schon ein Konto, und das Fach hat eine ältere Ausgabe: anmelden im selben Formular, die neue beginnt trotzdem
    s.evaluate(schicken, ['gh/repos/lernhelfer/konto/contents/lernseiten/IT/2026-01-15.md', {'content':base64.b64encode(text.encode()).decode()}, 'PUT'])
    s.evaluate(schicken, ['gh/repos/lernhelfer/konto/contents/lernseiten/F&E/2026-01-15.md', {'content':base64.b64encode(text.encode()).decode()}, 'PUT'])
    s.evaluate(schicken, ['gh/repos/lernhelfer/konto/contents/lernseiten/Chemie/2026-01-15.md', {'content':base64.b64encode(text.encode()).decode()}, 'PUT'])
    s = neu()
    s.goto(url+'/app?ref=NIXDA1')
    waehlen(s, 'Eigene Folien hochladen', [{**folien, 'name':'VO Chemie Einheit 3.txt'}])
    form = s.locator('.bl-neu')
    expect(form.locator('[name=code]')).to_have_value('NIXDA1')  # ein falscher Code lässt sich leeren
    form.get_by_role('button', name='Anmelden').click()
    form.locator('[name=email]').fill('link@example.com')
    form.locator('[name=passwort]').fill('nur-lokales-testkonto')
    form.locator('button.voll').click()
    begonnen(s, 4)
    assert auftraege[3]['fach'] == 'Chemie', auftraege[3]['fach']
    s.goto(url+'/app#/beispiel')
    waehlen(s, 'Folien wählen', [{**folien, 'name':'VO Physik Einheit 3.txt'}])
    expect(s.locator('.bl-neu [name=fach]')).to_have_value('Physik')  # nicht „IT“
    waehlen(s, 'Andere Datei', [alt])
    s.locator('.bl-neu button.voll').click()
    expect(s.locator('.bl-neu').get_by_role('alert')).to_contain_text('Office-Format')
    s.evaluate("location.hash='#passwort=probe'")  # Mail-Link im selben Fenster: Der Fehler im Formular hält ihn nicht auf
    expect(s.locator('main')).to_contain_text('Neues Passwort setzen')

    # Mail-Link in einem neuen Tab: Dort beginnt die zuletzt gewählte Datei und sagt, was noch fehlt. Der alte Tab liest es nach und beginnt keine zweite Ausgabe
    lage['link'] = False
    s = neu()
    s.context.route('**/api/ki', ki)
    hochladen(s, 'tab@example.com', [folien])
    expect(s.locator('#unterlagen')).to_contain_text('Statistik ist gespeichert')
    s.goto(url+'/app#/beispiel')
    waehlen(s, 'Folien wählen', [{'name':'VO Botanik 04.pdf','mimeType':'application/pdf','buffer':pdf}])
    s.locator('.bl-neu button.voll').click()
    expect(s.locator('.bl-neu')).to_contain_text('Bitte bestätige zuerst')
    db = sqlite3.connect(Path(os.environ['BETA_DATEN'])/'lernhelfer.db', timeout=5)
    db.execute("update konten set bestaetigt=1 where email='tab@example.com'")
    db.commit()
    db.close()
    zwei = neu(s.context)
    zwei.goto(url+'/app')
    begonnen(zwei, 5)
    assert auftraege[4]['fach'] == 'Botanik', auftraege[4]['fach']
    expect(zwei.locator('#status')).to_contain_text('„VO Botanik 04.pdf“ hat die KI noch nicht ganz gelesen')
    lage['link'] = True
    s.evaluate('bestaetigtPruefen()')
    expect(s.locator('#status')).to_contain_text('kennt diese Dateien noch nicht')
    begonnen(s, 5)

    # Server kurz weg: Wer ein Konto hat, sieht das, nicht die Seite für Gäste
    s.route('**/api/ich', lambda r: r.abort())
    s.goto(url+'/app#/unterlagen')
    s.reload()
    expect(s.locator('#start')).to_be_visible()
    expect(s.locator('#unterlagen')).to_be_hidden()

    # neues Konto ohne Vorlesung: Jede Seite nennt genau einen nächsten Schritt, und der geht am Handy. Die Suche braucht keine Vorlesung (suche_pruefen)
    s = neu()
    s.goto(url+'/app')
    s.evaluate(schicken, ['registrieren', dict(email='leer@student.uibk.ac.at', passwort='nur-lokales-testkonto', agb=True), 'POST'])
    for weg in ('', 'unterlagen', 'karten', 'pruefung', 'briefing', 'netz', 'arena'):
        s.goto(url+'/app#/'+weg)
        s.reload()
        try: s.locator('main .knopf.voll:visible').first.wait_for()
        except Exception: pass
        assert haupt(s) == ['Folien wählen'], (weg, haupt(s), s.locator('main').inner_text()[:300])
    assert not fehler, fehler
    print('Einstieg ok')


def anmeldung_pruefen(browser, url):
    """Kurze Registrierung in der Windows-App, erster Start mit einem Knopf, Handy per QR-Code."""
    fehler, bilder = [], os.getenv('BETA_BILDER')
    def neu(app=False, breite=1260):
        k = browser.new_context(viewport={'width':breite,'height':910}, service_workers='block', reduced_motion='reduce',
                                **({'user_agent':'Mozilla/5.0 Chrome/140 LernhelferApp/1.0.0'} if app else {}))
        s = k.new_page()
        s.set_default_timeout(5000)
        s.on('pageerror', lambda e: fehler.append(str(e)))
        return s
    def bild(s, name):
        for zusatz, breite, dunkel in (('hell',1260,False), ('dunkel',1260,True), ('handy',390,False)):
            s.set_viewport_size({'width':breite,'height':910})
            s.evaluate("d => { localStorage.setItem('thema', d ? 'dunkel' : 'hell'); aussehen(); }", dunkel)
            s.wait_for_timeout(400)
            assert s.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), name+zusatz
            if bilder:
                s.screenshot(path=str(Path(bilder)/f'{name}-{zusatz}.png'))
        s.set_viewport_size({'width':1260,'height':910})

    app = neu(app=True)
    app.add_init_script("window.anApp=[];window.chrome=window.chrome||{};chrome.webview={addEventListener(){},postMessage:x=>anApp.push(x)};")
    app.goto(url+'/app#/einstellungen')
    form = app.locator('.gast-konto form')
    expect(form.get_by_label('E-Mail')).to_be_visible()
    expect(form.locator('input[name=code]')).to_be_hidden()
    form.get_by_text('Freundescode eingeben').click()
    expect(form.locator('input[name=code]')).to_be_visible()
    form.get_by_text('Freundescode eingeben').click()
    bild(app, 'registrieren')
    form.get_by_label('E-Mail').fill('anmeldung@student.uibk.ac.at')
    form.locator('input[name=passwort]').fill('nur-lokales-testkonto')
    form.locator('input[name=agb]').check()
    form.get_by_role('button', name='Kostenlos registrieren').click()
    knopf = app.get_by_role('button', name='Mit OLAT verbinden')
    expect(knopf).to_be_visible()
    assert app.url.endswith('#/start')
    assert 'bestätigt' not in app.locator('body').inner_text()
    app.evaluate('anApp.length=0')
    knopf.click()
    assert app.evaluate('anApp') == ['olat']
    bild(app, 'erster-start')

    # „Unterlagen aus OLAT“ im Konto: verbinden, und nach dem ersten Abruf die Seite der App für den Uni-Zugang
    app.goto(url+'/app#/einstellungen')
    olat = app.locator('section[aria-labelledby=k-pc]')
    def klick(name, soll):
        app.evaluate('anApp.length=0')
        olat.get_by_role('button', name=name).click()
        assert app.evaluate('anApp') == [soll], name
    klick('Mit OLAT verbinden', 'zugang')  # „olat“ holte gleich, wenn am PC schon ein Zugang liegt
    expect(olat).not_to_contain_text('Programm')
    app.evaluate("""async()=>{const put=async(p,x)=>{const r=await fetch('/api/gh/repos/lernhelfer/konto/contents/'+p,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({content:btoa(JSON.stringify(x))})});if(!r.ok)throw Error(p+r.status)};
        await put('faecher/Chemie.json',{dateien:[{datei:'Folien.pdf',art:'folien',text:'Test'}]}); await put('abgleich.json',{zeit:new Date().toISOString(),ok:true,text:'1 Datei geholt'}); await abgleichHolen()}""")
    expect(olat).to_contain_text('1 Datei geholt')
    expect(app.locator('#nav-faecher')).to_contain_text('Chemie')
    app.goto(url+'/app#/start')
    app.reload()
    expect(app.locator('#start')).to_contain_text('1 Datei geholt')
    expect(app.locator('#start')).not_to_contain_text('Einmal einrichten')
    app.goto(url+'/app#/einstellungen')
    expect(olat).to_contain_text('1 Datei geholt')
    expect(olat).not_to_contain_text('in der Windows-App')
    klick('Uni-Zugang', 'zugang')
    olat.scroll_into_view_if_needed()
    bild(app, 'status-app')

    # QR-Code unter „Konto“: Der Link darin meldet ein leeres Handy an, einmal
    app.goto(url+'/app#/einstellungen')
    teil = app.locator('section[aria-labelledby=k-handy]')
    def code():
        app.evaluate("if(!window.qrLinks){window.qrLinks=[];const alt=qrSvg;qrSvg=t=>(qrLinks.push(t),alt(t))};0")
        with app.expect_response('**/api/handy'):
            teil.get_by_role('button', name='QR-Code zeigen').click()
        expect(teil.locator('.qr svg')).to_be_visible()
        return app.evaluate('qrLinks.at(-1)')
    link = code()
    assert re.fullmatch(re.escape(url)+r'/app#handy=[\w-]{20,}', link), link
    teil.scroll_into_view_if_needed()
    bild(app, 'qr')
    handy = neu(breite=390)
    handy.goto(link)
    expect(handy.locator('#status')).to_contain_text('Angemeldet als anmeldung@student.uibk.ac.at')
    assert 'handy=' not in handy.url
    zweites = neu(breite=390)
    zweites.goto(link)
    expect(zweites.locator('#status')).to_contain_text('abgelaufen oder wurde schon benutzt')

    # Anderes Konto am Handy: erst fragen. Nein lässt alles, der Code gilt weiter; Ja wechselt und räumt den Speicher des Browsers
    teil.get_by_role('button', name='QR-Code verbergen').click()
    link = code()
    zweites.evaluate("""fetch('/api/registrieren',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'anderes@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true})}).then(r=>{if(!r.ok)throw Error(r.status)})""")
    zweites.reload()
    wer = lambda s: s.evaluate("fetch('/api/ich').then(r=>r.json()).then(k=>k.email)")
    zweites.evaluate("localStorage.setItem('entwurf','vom anderen Konto')")
    fragen = []
    zweites.once('dialog', lambda d: (fragen.append(d.message), d.dismiss()))
    zweites.evaluate("h => { location.hash = h }", link.split('#')[1])
    expect(zweites).not_to_have_url(re.compile('handy='))  # wait_for_function scheitert an der CSP, sobald es ein zweites Mal nachsehen muss
    zweites.wait_for_timeout(300)
    assert len(fragen) == 1 and 'anderes@student.uibk.ac.at' in fragen[0], fragen
    assert wer(zweites) == 'anderes@student.uibk.ac.at' and zweites.evaluate("localStorage.getItem('entwurf')")
    zweites.once('dialog', lambda d: d.accept())
    zweites.evaluate("h => { location.hash = h }", link.split('#')[1])
    expect(zweites.locator('#status')).to_contain_text('Angemeldet als anmeldung@student.uibk.ac.at')
    assert wer(zweites) == 'anmeldung@student.uibk.ac.at' and zweites.evaluate("localStorage.getItem('entwurf')") is None

    # Wer über einen Einladungslink kommt, sieht den Code gleich im Formular
    netz = neu()
    netz.goto(url+'/app#/registrieren')
    netz.evaluate("merk('ref','FREUND')")
    netz.reload()
    expect(netz.locator('.gast-konto input[name=code]')).to_have_value('FREUND')
    expect(netz.locator('.gast-konto').get_by_label('E-Mail')).to_be_visible()
    assert not fehler, fehler
    print('Anmeldung ok')


def umzug_pruefen(browser, url):
    """beta. schickt auf die Hauptadresse: mit der Anmeldung und der geöffneten Seite, aber erst, wenn nichts mehr nur im Gerät liegt."""
    fehler, frueher = [], url.replace('//', '//beta.')
    k = browser.new_context(viewport={'width':1260,'height':910}, reduced_motion='reduce')
    s = k.new_page()
    s.set_default_timeout(8000)
    s.on('pageerror', lambda e: fehler.append(str(e)))
    app = {'user_agent':'Mozilla/5.0 Edg/143 LernhelferApp/0.1.0'}
    hier = lambda an: k.add_cookies([{'name':'hier','value':'1','url':frueher}]) if an else k.clear_cookies(name='hier')
    hefte = """aendern=>new Promise(ok=>{const r=indexedDB.open('Lernhelfer-Hefte');r.onupgradeneeded=()=>r.transaction.abort();r.onerror=()=>ok(null);
        r.onsuccess=()=>{const t=r.result.transaction('hefte','readwrite'),o=t.objectStore('hefte'),l=[];o.openCursor().onsuccess=e=>{const c=e.target.result;if(!c)return;
        if(/:hefte\\//.test(c.key)){if(aendern)c.update({...c.value,dirty:true,rev:c.value.rev+1});l.push(!!c.value.dirty)}c.continue()};t.oncomplete=()=>{r.result.close();ok(l)}}})"""
    # Gast: die geöffnete Seite bleibt, gemerkt oder angelegt wird auf der alten Adresse nichts
    s.goto(frueher+'/app?ref=FREUND#/recht')
    s.wait_for_url(url+'/app*#/recht')
    assert s.evaluate("merk('ref')") == 'FREUND'
    # Angemeldet, eine Mitschrift nur im Gerät: Die App bleibt da, bis das Heft im Konto ist
    hier(True)
    s.goto(frueher+'/app#/konto')
    s.evaluate("""async()=>{const post=(p,b,m='POST')=>fetch('/api/'+p,{method:m,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'umzug@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        await post('gh/repos/lernhelfer/konto/contents/faecher/Chemie.json',{content:btoa('{"dateien":[]}')},'PUT')}""")
    sqlite3.connect(str(Path(os.environ['BETA_DATEN'])/'lernhelfer.db')).executescript('update konten set bestaetigt=1')
    s.reload()
    s.goto(frueher+f'/app#/notizen/Chemie/{datetime.date.today().isoformat()}')
    blatt = s.locator('#heft .h-paper').first
    expect(blatt).to_be_visible()
    s.wait_for_timeout(500)
    b = blatt.bounding_box()
    s.mouse.move(b['x']+200, b['y']+200); s.mouse.down(); s.mouse.move(b['x']+300, b['y']+260, steps=6); s.mouse.up()
    expect(s.locator('#heft')).to_contain_text('Gesichert')
    s.goto('about:blank'); s.goto(frueher+'/icon-180.png')
    assert s.evaluate(hefte, True) == [False]
    hier(False)
    k.route('**/contents/hefte/**', lambda r: r.abort())
    s.goto(frueher+'/app#/konto')
    expect(s.locator('#nav-faecher')).to_contain_text('Chemie')
    s.wait_for_timeout(4000)
    assert s.url.startswith(frueher) and s.evaluate(hefte, False) == [True], s.url
    k.unroute('**/contents/hefte/**')
    s.reload()
    for _ in range(40):
        if s.evaluate(hefte, False) == [False]: break
        s.wait_for_timeout(250)
    else: raise AssertionError('Das Heft kam nicht ins Konto')
    # Ebenso Antworten vom Üben, die ohne Netz liegen blieben
    s.evaluate("localStorage.setItem('beta2:offen:1:karten.json','{}')")
    hier(False)
    s.goto(frueher+'/icon-180.png'); s.goto(frueher+'/app')
    expect(s.locator('#nav-faecher')).to_contain_text('Chemie')
    assert s.url.startswith(frueher)
    s.evaluate("localStorage.removeItem('beta2:offen:1:karten.json')")
    # Ebenso eine laufende Probeklausur
    s.evaluate("localStorage.setItem('beta2:pk',JSON.stringify({fach:'Chemie',aufgaben:[],antworten:[],bis:Date.now()+6e5}))")
    hier(False)
    s.goto(frueher+'/icon-180.png'); s.goto(frueher+'/app')
    expect(s.locator('#nav-faecher')).to_contain_text('Chemie')
    assert s.url.startswith(frueher)
    s.evaluate("localStorage.setItem('beta2:pk',JSON.stringify({fach:'Chemie',aufgaben:[],antworten:[],bis:Date.now()-1}))")
    # Kommt die Anmeldung drüben nicht an, gilt der Code nach dem Neuladen noch. Was das frühere Design dort gemerkt hat, ist da
    s.goto(url+'/icon-180.png'); s.evaluate("localStorage.setItem('frist:Chemie|2026-12-01||Abgabe','1')")
    k.route('**/api/handy-anmelden', lambda r: r.abort())
    hier(False)
    s.goto(frueher+'/icon-180.png'); s.goto(frueher+'/app#/Chemie')
    s.wait_for_url(re.compile(r'//localhost:\d+/app#handy='))
    expect(s.locator('#status')).to_contain_text('Bitte neu laden')
    assert re.search(r'#handy=[\w-]+#/Chemie$', s.url), s.url
    k.unroute('**/api/handy-anmelden')
    s.reload()
    s.wait_for_url(url+'/app#/Chemie')
    expect(s.locator('#nav-faecher')).to_contain_text('Chemie')
    assert s.evaluate("[merk('frist:Chemie|2026-12-01||Abgabe'),localStorage.getItem('frist:Chemie|2026-12-01||Abgabe')]") == ['1', None]
    # Alles im Konto: weiter, angemeldet, auf dieselbe Seite. Auf der alten Adresse bleibt nichts zurück
    s.evaluate("fetch('/api/abmelden',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})")
    hier(True)
    s.goto(frueher+'/app#/konto')
    s.evaluate("fetch('/api/anmelden',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'umzug@student.uibk.ac.at',passwort:'nur-lokales-testkonto'})})")
    hier(False)
    s.goto(frueher+'/icon-180.png'); s.goto(frueher+'/app#/Chemie')
    s.wait_for_url(url+'/app#/Chemie')
    expect(s.locator('#nav-faecher')).to_contain_text('Chemie')
    s.goto(frueher+'/icon-180.png')
    assert s.evaluate("fetch('/api/ich').then(r=>r.status)") == 401
    rest = s.evaluate("async()=>[...await (await caches.open('lernhelfer')).keys()].map(r=>r.url).filter(u=>u.includes('/api/'))")
    assert [s.evaluate(hefte, False), s.evaluate('localStorage.length'), rest] == [None, 0, []], rest
    s.goto(frueher+'/')
    s.wait_for_url(url+'/app*')
    expect(s.locator('#nav-faecher')).to_contain_text('Chemie')
    # Eine Windows-App von vor dem Umzug kennt nur die alte Adresse und bleibt dort
    # Ab ihrem zweiten Start holt der Service Worker die Seite, und dem gibt WebView2 ihre Kennung nicht mit (gemessen): Nur die Seite selbst kennt sie dann noch
    for kennung, skript in ((app, ''), ({}, f"Object.defineProperty(navigator,'userAgent',{{get:()=>'{app['user_agent']}'}})")):
        alt = browser.new_context(**kennung).new_page()
        alt.add_init_script(skript)
        for _ in range(2):
            alt.goto(frueher+'/app#/einstellungen')
            expect(alt.locator('.gast-konto form')).to_be_visible()
            assert alt.url.startswith(frueher)
            alt.goto('about:blank')
    # Kommt die Umzugsseite dort doch einmal aus dem Speicher (Netz hängt), meldet sie nie ab
    alt = browser.new_context(**app, service_workers='block').new_page()
    alt.context.add_cookies([{'name':'hier','value':'1','url':frueher}])
    alt.route('**/app', lambda r: r.fulfill(path=str(Path(__file__).parent.parent/'beta/umzug.html'), content_type='text/html'))
    gefragt = []
    alt.on('request', lambda r: '/api/' in r.url and gefragt.append(r.url))
    alt.goto(frueher+'/app')
    alt.wait_for_timeout(1500)
    assert not gefragt and alt.url.startswith(frueher), gefragt
    assert not fehler, fehler
    print('Umzug ok')

def caddy_attrappe(url):
    """Der Proxy vor dem Server. lage: Wege, die auf „wo“ passen, beantwortet er selbst mit „nr“, wie Caddy, während der Server neu startet. -1 legt auf.
    danach: Der Server bekommt die Anfrage, die Antwort geht verloren. warten: so viele Sekunden hängt, was auf „wo_warten“ passt."""
    lage, port = {'nr':0, 'wo':'.', 'gefragt':0}, urllib.parse.urlparse(url).port
    class Dienst(http.server.BaseHTTPRequestHandler):
        def weiter(self):
            roh = self.rfile.read(int(self.headers.get('Content-Length') or 0))
            if lage['nr'] and re.search(lage['wo'], self.command+' '+self.path):
                lage['gefragt'] += 1
                if lage['nr'] < 0: return self.connection.shutdown(socket.SHUT_RDWR)
                self.send_response(lage['nr']); self.send_header('Content-Length', '0'); return self.end_headers()
            if lage.get('warten') and re.search(lage['wo_warten'], self.command+' '+self.path): time.sleep(lage['warten'])
            v = http.client.HTTPConnection('127.0.0.1', port)
            alt, neu = lage.get('fassung') or ('', '')  # so tun, als läge am Server eine neue Fassung der Seite
            v.request(self.command, self.path.replace('?v='+neu, '?v='+alt) if alt else self.path, roh, {**{k: w for k, w in self.headers.items() if not (alt and k.lower() in ('if-none-match', 'accept-encoding'))}, 'Host':f'localhost:{port}', 'Connection':'close', **({'Origin':url} if self.headers.get('Origin') else {})})
            a = v.getresponse()
            if lage.get('danach') and re.search(lage['danach'], self.command+' '+self.path): a.read(); return self.connection.shutdown(socket.SHUT_RDWR)
            self.send_response(404 if alt and self.path.endswith('?v='+alt) else a.status)
            for k, w in a.getheaders():
                if k.lower() not in ('connection', 'transfer-encoding', 'date'): self.send_header(k, w.replace(alt, neu) if alt else w)
            self.end_headers()
            self.wfile.write(a.read().replace(alt.encode(), neu.encode()) if alt else a.read())
        do_GET = do_POST = do_PUT = do_DELETE = do_HEAD = weiter
        def log_message(self, *a): pass
    dienst = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Dienst)
    dienst.handle_error = lambda *a: None  # der Browser bricht beim Neuladen Anfragen ab
    threading.Thread(target=dienst.serve_forever, daemon=True).start()
    return f'http://localhost:{dienst.server_port}', lage


def fehler_pruefen(browser, url):
    """Jeder Fehler sagt, was los ist, und hat einen Knopf: Server startet neu (mit und ohne sw.js), Konto nicht ladbar, jede Seite, Sitzung abgelaufen, offline."""
    url, lage = caddy_attrappe(url)
    WEG, NOCHMAL = 'Der Lernhelfer ist gerade nicht zu erreichen.', 'Erneut versuchen'
    fehler, bilder = [], os.getenv('BETA_BILDER')
    def neu(sw='block'):
        k = browser.new_context(viewport={'width':1260,'height':910}, service_workers=sw, reduced_motion='reduce')
        s = k.new_page()
        s.set_default_timeout(5000)
        s.on('pageerror', lambda e: fehler.append(str(e)))
        return s
    def bild(s, name):
        for zusatz, breite, hoehe, dunkel in [(g+a, b, h, a == '-dunkel') for g, b, h in (('pc',1260,910), ('ipad',820,1180), ('handy',390,844)) for a in ('-hell','-dunkel')]:
            s.set_viewport_size({'width':breite,'height':hoehe})
            s.evaluate("d => { localStorage.setItem('thema', d ? 'dunkel' : 'hell'); aussehen(); }", dunkel)
            s.wait_for_timeout(400)
            assert s.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), name+zusatz
            if bilder:
                s.screenshot(path=str(Path(bilder)/f'{name}-{zusatz}.png'))
        s.set_viewport_size({'width':1260,'height':910})
        s.evaluate("localStorage.setItem('thema','hell');aussehen()")
    def kaputt(nr=502, wo='.'):
        lage.update(nr=nr, wo=wo, gefragt=0)
    ganz = lambda: kaputt(0)
    def oeffnen(s, weg):
        s.goto(url+'/app#/'+weg)
        s.reload()

    heute = datetime.date.today()
    alt, juengst = [(heute-datetime.timedelta(days=t)).isoformat() for t in (9, 2)]
    termin = heute if heute.weekday() < 5 else heute+datetime.timedelta(days=7-heute.weekday())  # am Wochenende zeigt der Kalender schon die nächste Woche
    ausgabe = lambda titel: ('## Zusammenfassung\n**Das Wichtigste**\n- Umsatz ist Preis mal Menge.\n- Zweitens.\n- Drittens.\n\n### '+titel+'\n\\[U = p \\cdot x\\]\nDabei ist \\(p\\) der Preis.\n\n```json\n'
        + json.dumps({'schlagzeile':titel, 'begriffe':[{'begriff':'Umsatz', 'definition':'Preis mal Menge'}]})+'\n```')
    dateien = {'faecher/Mathematik.json':{'dateien':[{'datei':'VO.pdf','art':'folien','text':'=== Folie 1 ===\nUmsatz ist Preis mal Menge.'}]},
        f'lernseiten/Mathematik/{alt}.md':ausgabe('Alter Umsatz'), f'lernseiten/Mathematik/{juengst}.md':ausgabe('Neuer Umsatz'),
        f'themen/{juengst}-probe1.json':{'id':f'{juengst}-probe1', 'titel':'Grenzkosten', 'datum':juengst, 'fach':'Mathematik', 'runden':[]},
        f'videos/{juengst}-abcdefghijk.json':{'id':f'{juengst}-abcdefghijk', 'vid':'abcdefghijk', 'url':'https://www.youtube.com/watch?v=abcdefghijk', 'titel':'Umsatz erklärt', 'datum':juengst, 'fach':'', 'zeilen':[], 'zusammenfassung':'', 'kosten':0},
        'faecher/Chemie.json':{'dateien':[]}, 'profil.json':{'pstest':{}, 'aus':['Chemie']},
        'themen.json':{'themen':[{'id':f'{juengst}-probe1', 'titel':'Grenzkosten', 'datum':juengst, 'fach':'Mathematik'}]},
        'kalender/OLAT.ics':'\r\n'.join(['BEGIN:VCALENDAR','BEGIN:VEVENT',f'DTSTART:{termin:%Y%m%d}T080000',f'DTEND:{termin:%Y%m%d}T094500','SUMMARY:VO Mathematik','END:VEVENT','END:VCALENDAR'])}
    seite = neu()
    seite.goto(url+'/app')
    seite.evaluate("""async dateien=>{const post=(p,b,m='POST')=>fetch('/api/'+p,{method:m,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'fehler-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        for(const [p,content] of Object.entries(dateien)) await post('gh/repos/lernhelfer/konto/contents/'+p,{content},'PUT')}""",
        {p:base64.b64encode((x if isinstance(x, str) else json.dumps(x)).encode()).decode() for p, x in dateien.items()})
    kekse = seite.context.cookies()
    da = lambda s: expect(s.locator('#tagneu')).to_contain_text('Mathematik')
    liest = lambda s: expect(s.locator('#ausgabe')).to_contain_text('Neuer Umsatz')

    def saetze():
        """Die gemeinsame Holfunktion: ohne Antwort ein TypeError mit Satz, 5xx ohne Text derselbe Satz; status() mit dem passenden Knopf"""
        oeffnen(seite, '')
        da(seite)
        seite.evaluate("nachladen('forum')")  # dort wohnt anOhne
        was = "()=>Promise.all([api('ich'),gh('profil.json'),anfrage({},[]),anOhne('ich')].map(p=>p.then(()=>'ging',e=>[e instanceof TypeError,e.message,e.status||0])))"
        kaputt(-1, '/api/')
        assert seite.evaluate(was) == [[True, WEG, 0]]*4, seite.evaluate(was)
        kaputt(502, '/api/')
        ist = seite.evaluate(was)
        assert [x[:2] for x in ist] == [[False, WEG]]*4 and ist[0][2] == 502, ist
        assert seite.evaluate("strom({messages:[]},()=>{},()=>{}).catch(e=>e.message)") == WEG
        ganz()
        # Ein Strom reißt ab: Der halbe Text ist ein Fehler, der fertige gilt, auch wenn der Server ihn gerade noch gegenliest
        abriss = """async ende => { const alt = hole; hole = async () => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('data: ' + JSON.stringify({ choices:[{ delta:{ content:'Text' }, finish_reason:ende }] }) + '\\n\\n: puls\\n\\n')); setTimeout(() => c.error(new TypeError('weg')), 50); } }));
            try { return await strom({ messages:[] }, () => {}, () => {}).then(r => r.text, e => 'Fehler: ' + e.message); } finally { hole = alt; } }"""
        assert [seite.evaluate(abriss, ende) for ende in ('stop', None)] == ['Text', 'Fehler: weg']
        assert seite.evaluate("fetch('/api/x',{signal:AbortSignal.abort()}).catch(netzFehler).catch(e=>e.name)") == 'AbortError'
        for text, soll in ((WEG, []), ('Da ist etwas schiefgegangen.', ['Fehler melden']), ('Der Stundenplan konnte nicht geladen werden. Bitte neu laden.', ['Neu laden'])):
            seite.evaluate("t=>status(t,true)", text)
            expect(seite.locator('#status')).to_contain_text(text)
            assert seite.locator('#status button').all_inner_texts() == soll, text
        # sw.js: was die App zurückschreibt, kommt bei 502 nie aus dem Gerät, am Server und bei eigenem GitHub-Speicher
        muster = re.search(r'GESCHRIEBEN = /(.+)/;', (Path(__file__).parent.parent/'sw.js').read_text(encoding='utf-8'))[1].replace('\\/', '/')
        for vorn in ('/api/gh/repos/lernhelfer/konto/contents/', '/repos/wer/daten/contents/'):
            for p, soll in (('faecher/Mathematik.json', True), ('hefte/M/2026-01-01.json', True), ('themen.json', True), ('faecher/profil.json', True), ('profil.json', False), ('kurse.json', False), ('faecher', False), ('lernseiten/M/2026-01-01.md', False)):
                assert bool(re.search(muster, vorn+p)) == soll, vorn+p
        kaputt(502, '/kalender')
        oeffnen(seite, 'kalender')
        expect(seite.locator('main')).to_contain_text('Bitte neu laden.')
        ganz()
        seite.get_by_role('button', name='Neu laden').first.click()
        expect(seite.locator('.kal-eintrag b')).to_have_text('Mathematik VO')

    def konto():
        """Konto beim Start nicht ladbar: eine Seite mit Knopf statt der Gast-Ansicht, und sie geht von selbst auf"""
        blatt = seite.locator('#start')
        def weg():
            expect(blatt.get_by_role('heading', level=1)).to_have_text('Dein Konto lädt gerade nicht')
            expect(blatt.locator('.fehlertext')).to_have_text(WEG)
            assert seite.locator('.bl-gast').count() == 0 and seite.locator('#status').inner_text() == ''
        for wo in ('/api/ich', '/api/tarife'):
            kaputt(502, wo)
            oeffnen(seite, '')
            weg()
        bild(seite, 'konto-weg')
        blatt.get_by_role('button', name=NOCHMAL).click()  # immer noch weg
        weg()
        ganz()
        blatt.get_by_role('button', name=NOCHMAL).click()
        da(seite)
        # Tief verlinkt: danach steht die gewünschte Seite da. Zurück im Netz geht es sofort weiter
        kaputt(-1, '/api/ich')
        oeffnen(seite, 'noten')
        weg()
        ganz()
        seite.evaluate("dispatchEvent(new Event('online'))")
        expect(seite.locator('#noten h2').first).to_have_text('Noten')
        # Nur der Server war weg: Kein Ereignis meldet das, also fragt die Seite alle zehn Sekunden. Knopf und Fokus bleiben solange stehen
        s = neu()
        s.context.add_cookies(kekse)
        s.clock.install()
        kaputt(502, '/api/ich')
        s.goto(url+'/app#bestaetigen=abc-def')
        knopf = s.get_by_role('button', name=NOCHMAL)
        expect(knopf).to_be_visible()
        assert s.url.endswith('#bestaetigen=abc-def')  # der Link aus der Mail gilt noch
        knopf.focus()
        vorher = lage['gefragt']
        s.clock.fast_forward(11000)
        for _ in range(40):
            if lage['gefragt'] > vorher: break
            s.wait_for_timeout(50)
        assert lage['gefragt'] == vorher+1
        s.wait_for_timeout(200)
        assert s.evaluate("document.activeElement.textContent") == NOCHMAL
        ganz()
        s.clock.fast_forward(11000)
        da(s)
        assert 'bestaetigen' not in s.url
        s.context.close()

    def eine(weg, wo, kasten, text, foto=None, vorher='0'):
        def los():
            kaputt(502, wo)
            oeffnen(seite, '')
            da(seite)  # von hier aus: Direkt geöffnet zeichnet sich jede Seite ein zweites Mal, sobald die Fächer da sind
            seite.evaluate("w => SPAETER[w] && nachladen(SPAETER[w])", weg.split('/')[0])
            seite.evaluate(f"() => {{ {vorher}; location.hash = '#/{weg}' }}")
            k = seite.locator(kasten)
            expect(k.locator('.fehlertext')).to_have_text(WEG)
            expect(seite.locator('#status')).not_to_contain_text(WEG)  # nicht zweimal derselbe Satz
            if foto: bild(seite, foto)
            ganz()
            k.get_by_role('button', name=NOCHMAL).click()
            expect(k).to_contain_text(text)
            expect(k.get_by_role('button', name=NOCHMAL)).to_have_count(0)
            assert seite.evaluate("document.activeElement!==document.body")
        los.__name__ = 'seite '+weg
        return los

    def abgelaufen():
        """401: Der Knopf heißt „Anmelden“ und führt zum Formular"""
        s = neu()
        s.context.add_cookies(kekse)
        oeffnen(s, '')
        da(s)
        s.context.clear_cookies()
        s.evaluate("location.hash='#/vortrag'")
        expect(s.locator('#vortrag .fehlertext')).to_have_text('Bitte neu anmelden.')
        s.locator('#vortrag').get_by_role('button', name='Anmelden').click()
        expect(s.locator('#einstellungen input[name=passwort]').first).to_be_visible()
        s.context.close()

    def neustart():
        """Server startet neu, mit sw.js: Lesen geht aus dem Gerät weiter, Speichern und X-Frisch nicht, die Wartungsseite kommt durch"""
        s = neu('allow')
        s.context.add_cookies(kekse)
        s.goto(url+'/app#/Mathematik')
        s.evaluate("navigator.serviceWorker.ready.then(()=>0)")
        s.reload()
        liest(s)
        s.evaluate("gh('faecher',{roh:false}).then(()=>gh('faecher/Mathematik.json')).then(()=>gh('kurse.json')).then(()=>0)")
        frage = "([p,o])=>fetch(p,o).then(r=>r.status)"
        for nr in (502, 504):
            kaputt(nr)
            s.reload()
            liest(s)
            expect(s.locator('#status')).to_have_text('')
            assert s.evaluate('Object.keys(R)') == ['Mathematik'], 'ohne Profil wäre das ausgeblendete Fach wieder da'
            assert s.evaluate(frage, ['/api/ich', {}]) == 200
            assert s.evaluate(frage, ['/api/ich', {'headers':{'X-Frisch':'1'}}]) == nr
            assert s.evaluate(frage, ['/api/gh/repos/lernhelfer/konto/contents/nie-geholt.json', {}]) == nr
            assert s.evaluate(frage, ['/api/pc', {'method':'POST'}]) == nr
            assert s.evaluate("api('pc',{}).catch(e=>e.message)") == WEG
            assert s.evaluate(frage, ['/api/gh/repos/lernhelfer/konto/contents/faecher/Mathematik.json', {'headers':{'Accept':'application/vnd.github.raw+json'}}]) == nr  # gemerkt, aber die App schriebe es zurück
        kaputt(503)
        assert s.evaluate(frage, ['/api/ich', {}]) == 503
        # Was gleich zurückgeschrieben wird, kommt nie aus dem Gerät: Sonst überschriebe ein alter Stand den neuen
        kaputt(502, 'GET .*/contents/faecher')
        assert s.evaluate("unterlagenAendern('Mathematik',d=>d).then(()=>'geschrieben',e=>e.message)") == WEG
        ganz()
        s.context.close()

    def zaeh():
        """Das Netz hängt, statt auszufallen: Nach wenigen Sekunden kommt, was im Gerät liegt. Was die App zurückschreibt, scheitert wie ohne Netz"""
        s = neu('allow')
        s.context.add_cookies(kekse)
        s.goto(url+'/app#/Mathematik')
        s.evaluate("navigator.serviceWorker.ready.then(()=>0)")
        s.reload()
        liest(s)
        lage.update(warten=40, wo_warten='^GET ')
        try:
            los = time.time()
            s.reload(wait_until='commit', timeout=15000)
            expect(s.locator('#ausgabe')).to_contain_text('Neuer Umsatz', timeout=25000)
            assert 2 < time.time()-los < 25, f'{time.time()-los:.1f} s'
            los = time.time()
            s.evaluate("location.hash='#/'")
            da(s)
            expect(s.locator('#tagneu')).to_contain_text('Neuer Umsatz')
            assert time.time()-los < 6, f'Startseite {time.time()-los:.1f} s'
            wer = "p=>fetch(p,{headers:{Accept:'application/vnd.github.raw+json'}}).then(r=>r.status,()=>'scheitert')"
            assert s.evaluate(wer, '/api/gh/repos/lernhelfer/konto/contents/faecher/Mathematik.json') == 'scheitert'
        finally: lage['warten'] = 0
        s.context.close()
        # Träge, aber es geht: Was die App zurückschreibt, bekommt trotz eines Hängers davor die volle Zeit
        s = neu('allow')
        s.context.add_cookies(kekse)
        s.goto(url+'/app#/')
        s.evaluate("navigator.serviceWorker.ready.then(()=>0)")
        s.reload()
        da(s)
        try:
            lage.update(warten=40, wo_warten='/api/tarife')
            assert s.evaluate(wer, '/api/tarife') == 200, 'aus dem Gerät'
            lage.update(warten=2, wo_warten='Mathematik.json')
            assert s.evaluate(wer, '/api/gh/repos/lernhelfer/konto/contents/faecher/Mathematik.json') in (200, 404)
        finally: lage['warten'] = 0
        s.context.close()

    def geteilt():
        """Was erst beim Öffnen kommt (beta/spaeter): fehlt es, sagt die Seite das und hat einen Knopf. Einmal vorgeladen, geht jede Seite ohne Netz auf"""
        s = neu()
        s.context.add_cookies(kekse)
        s.route('**/beta/spaeter/**', lambda r: r.abort())
        oeffnen(s, 'karten')
        expect(s.locator('#karten')).to_contain_text('Dieser Teil der App ließ sich nicht laden')
        s.wait_for_timeout(1500)  # beim Start zeichnet die Seite mehrmals
        s.unroute('**/beta/spaeter/**')
        s.locator('#karten').get_by_role('button', name='Erneut versuchen').click()
        expect(s.locator('#karten')).to_contain_text('Üben')
        # „Zurück“ führt an die Stelle, an der man war, eine neue Seite beginnt oben
        s.evaluate("location.hash='#/anleitung'")
        expect(s.locator('#anleitung')).to_be_visible()
        s.evaluate("scrollTo(0,300)")
        s.wait_for_timeout(500)
        s.evaluate("location.hash='#/karten'")
        expect(s.locator('#karten')).to_contain_text('Üben')
        s.wait_for_timeout(400)
        assert s.evaluate("scrollY") == 0
        s.go_back()
        expect(s.locator('#anleitung')).to_be_visible()
        s.wait_for_timeout(400)
        assert abs(s.evaluate("scrollY")-300) < 3, s.evaluate("scrollY")
        # Abmelden braucht den Heft-Teil. Kommt er nicht, bleibt man angemeldet und erfährt es
        s.route('**/beta/spaeter/notizen.js*', lambda r: r.abort())
        s.evaluate("delete GEHOLT.notizen")
        assert s.evaluate("hefteSichern()") is None
        expect(s.locator('#status')).to_contain_text('Du bist noch angemeldet.')
        s.context.close()
        s = neu('allow')
        s.context.add_cookies(kekse)
        s.goto(url+'/app#/')
        s.evaluate("navigator.serviceWorker.ready.then(()=>0)")
        s.reload()
        da(s)
        s.evaluate("vorladen()")
        assert s.evaluate("Object.keys(GEHOLT).sort()") == ['klausuren', 'konto', 'notizen', 'pruefung', 'vortrag'], 'Admin-Ecke, Changelog und Forum lädt niemand auf Verdacht'
        # Neue Fassung am Server: Die offene alte Seite bekommt ihre Teile weiter, und gemerkt wird die neue erst mit allen Teilen
        alt = s.evaluate("APP_STAND")
        lage['fassung'] = (alt, alt+'9')
        assert s.evaluate("v=>fetch('beta/spaeter/konto.js?v='+v).then(r=>r.status)", alt) == 200, 'Teil der alten Fassung aus dem Gerät'
        s.reload()
        da(s)
        assert s.evaluate("APP_STAND") == alt+'9'
        s.wait_for_timeout(1500)
        assert s.evaluate("caches.open('lernhelfer').then(c=>c.keys()).then(l=>l.filter(x=>x.url.endsWith('9')).length)") == 5
        kaputt(-1)
        for weg, wo in (('karten', '#karten'), ('kalender', '#kalender'), ('noten', '#noten'), ('pruefung', '#pruefung'), ('vortrag', '#vortrag'), ('unterlagen', '#unterlagen'), ('einstellungen', '#einstellungen'), ('notizen', '#heft')):
            s.goto(url+'/app#/'+weg)
            s.reload()
            s.wait_for_timeout(600)
            assert 'ließ sich nicht laden' not in s.locator('#inhalt').inner_text(), weg
            assert s.evaluate("w=>!document.querySelector(w).hidden&&document.querySelector(w).textContent.trim().length>20", wo), weg
        ganz()
        lage['fassung'] = None
        s.context.close()

    def tippen():
        """Wird nebenbei etwas fertig, bleibt im Formular, was man gerade tippt, samt Schreibmarke"""
        s = neu()
        s.context.add_cookies(kekse)
        s.goto(url+'/app#/einstellungen')
        s.get_by_text('Dein Studium und deine Fächer').click()
        feld = s.get_by_label('Studium', exact=True)
        feld.fill('Biolo')
        feld.evaluate("x=>x.alt=true")
        s.evaluate("zeichneNebenbei()")
        assert not feld.evaluate("x=>x.alt"), 'nicht neu gezeichnet'
        expect(feld).to_have_value('Biolo')
        expect(feld).to_be_focused()
        # Drei gleiche Formulare: Jeder Wert bleibt in seinem, Unberührtes bleibt, wie es gespeichert ist, und was man während des Zeichnens tippt oder abschickt, gilt
        s.evaluate("""() => {
          const form = (n, wahl) => el('form', { class: 'lv', onsubmit: e => { e.preventDefault(); } }, el('input', { name: 'ects', value: n }), el('select', { name: 'note' }, [1, 2, 3, 4].map(x => el('option', { selected: x === wahl }, String(x)))));
          const entwurf = () => { const f = form('', 1); f.className = 'entwurf'; f.ects.value = globalThis.ENTWURF || ''; f.ects.oninput = e => { globalThis.ENTWURF = e.target.value; }; return f; };  // wie chat(): das Feld bringt seinen Entwurf selbst mit
          const bauen = () => $('einstellungen').replaceChildren(form('5', 2), form('6', 3), form('7', 4), el('details', { id: 'zu' }, el('summary', {}, 'Frage'), entwurf()));
          bauen();
          globalThis.echt = zeichne;
          zeichne = async () => { await new Promise(ok => { globalThis.weiter = ok; }); bauen(); };
        }""")
        lv = s.locator('#einstellungen .lv')
        lv.nth(1).locator('input').fill('8')
        s.evaluate("void zeichneNebenbei()")
        lv.nth(1).locator('input').press_sequentially('.5')
        s.evaluate("weiter()")
        s.wait_for_timeout(50)
        assert lv.evaluate_all("l=>l.map(f=>f.ects.value+'/'+f.note.value)") == ['5/2', '8.5/3', '7/4']
        expect(lv.nth(1).locator('input')).to_be_focused()
        s.evaluate("void zeichneNebenbei()")
        lv.nth(1).locator('input').press('Enter')
        s.evaluate("weiter()")
        s.wait_for_timeout(50)
        assert lv.evaluate_all("l=>l.map(f=>f.ects.value)") == ['5', '6', '7'], 'Abgeschicktes stand wieder da'
        s.locator('#zu summary').click()
        s.locator('#zu input').press_sequentially('Was heißt')
        s.evaluate("void zeichneNebenbei()")
        s.evaluate("weiter()")
        expect(s.locator('#zu input')).to_be_focused()
        expect(s.locator('#zu input')).to_have_value('Was heißt')
        s.context.close()

    def geschlossen():
        """Ohne Netz geübt und den Tab geschlossen: Beim nächsten Öffnen kommen die Antworten ins Konto"""
        s = neu()
        s.context.add_cookies(kekse)
        s.goto(url+'/app#/karten')
        expect(s.locator('#karten')).to_contain_text('Üben')
        s.evaluate("kartenLaden(true)")
        f, b = s.evaluate("(()=>{const k=Object.values(KARTEN.karten).find(k=>!k.t&&k.art!=='frage');return [k.f,k.b]})()")
        s.evaluate("([f,b])=>begriffAntwort(f,b,true)", [f, b])
        s.evaluate("kartenSichern()")  # im Konto: der Stand davor
        kaputt(-1)
        s.evaluate("([f,b])=>begriffAntwort(f,b,false).then(kartenSichern)", [f, b])
        expect(s.locator('#status')).to_contain_text('Deine Antworten kommen nach')
        k = s.context
        s.close()
        ganz()
        s = k.new_page()
        s.goto(url+'/app#/')
        da(s)
        s.evaluate("vorladen()")
        im_konto = "([f,b])=>gh('karten.json',{frisch:true}).then(t=>JSON.parse(t).karten[karteId(f,b)].gut)"
        for _ in range(30):
            if s.evaluate(im_konto, [f, b]) is False: break
            s.wait_for_timeout(200)
        assert s.evaluate(im_konto, [f, b]) is False, 'Antwort ohne Netz verloren'
        assert s.evaluate("KARTEN_D.offen()") is None
        # Ein anderer Tab hat etwas liegen lassen: Es geht mit hinaus, statt überschrieben zu werden. Und Kaputtes sperrt nichts
        s.evaluate("""([f, b]) => { const x = structuredClone(KARTEN_D.daten); x.karten[karteId(f, b)] = { ...x.karten[karteId(f, b)], gut: true, t: Date.now() + 1000 }; KARTEN_D.offen(JSON.stringify(x)); KARTEN_NEU.add(KARTEN_D); return kartenSichern(); }""", [f, b])
        assert s.evaluate(im_konto, [f, b]) is True, 'Antwort aus dem anderen Tab überschrieben'
        assert s.evaluate("(KARTEN_D.offen('{'), KARTEN_D.vergessen(), KARTEN_D.laden().then(d => !!d.karten))")
        k.close()

    def geschrieben():
        """Gespeichert, Server weg, wieder geöffnet: Nie ersetzt ein gemerkter alter Stand den neuen"""
        s = neu('allow')
        s.context.add_cookies(kekse)
        s.goto(url+'/app#/suche')
        s.evaluate("navigator.serviceWorker.ready.then(()=>0)")
        s.reload()
        expect(s.locator('#suche')).to_contain_text('Grenzkosten')
        s.evaluate("""async()=>{THEMEN_D.daten.themen.push({id:'neu-1',titel:'Neues Thema',datum:'2026-12-01'});await THEMEN_D.speichern()}""")
        kaputt(502)
        s.reload()
        expect(s.locator('#suche .fehlertext')).to_have_text(WEG)
        ganz()
        s.reload()
        expect(s.locator('#suche')).to_contain_text('Neues Thema')
        # Mitschrift: Im Gerät liegen vier Striche, gemerkt ist die Antwort mit einem
        heft = f'hefte/Mathematik/{heute.isoformat()}.json'
        striche = "n=>({sets:{'':[{id:'blatt',w:1440,h:1018,typ:'Linien',items:[...Array(n)].map((_,i)=>({id:'s'+i,w:'Text',text:'Strich '+i,x:46,y:55+40*i,size:28}))}]},active:''})"
        s.evaluate(f"""async p=>{{const x=await gh(p,{{method:'PUT',roh:false,body:{{content:base64(JSON.stringify(({striche})(1)))}}}});
            await gh(p,{{roh:false}}); await gh(p,{{method:'PUT',roh:false,body:{{content:base64(JSON.stringify(({striche})(4))),sha:x.content.sha}}}})}}""", heft)
        zahl = lambda: s.evaluate("""p=>new Promise(ok=>{const r=indexedDB.open('Lernhelfer-Hefte');r.onsuccess=()=>{const q=r.result.transaction('hefte').objectStore('hefte').openCursor();
            q.onsuccess=()=>{const c=q.result;if(c&&!String(c.key).endsWith(p))return c.continue();r.result.close();ok(c?JSON.parse(c.value.json).sets[''].reduce((n,b)=>n+b.items.length,0):-1)}}})""", heft)
        def bis(soll):
            for _ in range(60):
                if zahl() == soll: return
                s.wait_for_timeout(50)
            raise AssertionError((soll, zahl()))
        s.evaluate("location.hash='#/notizen/Mathematik'")
        gesichert = lambda: expect(s.get_by_text('Gesichert ✓')).to_be_visible()  # erst dann gibt es den Speicher im Gerät
        gesichert()
        bis(4)
        s.evaluate("p=>caches.open('lernhelfer').then(async c=>{for(const k of await c.keys())if(k.url.includes(p)){const j=await(await c.match(k,{ignoreVary:true})).json();j.content=btoa(JSON.stringify({sets:{'':[{id:'blatt',w:1440,h:1018,typ:'Linien',items:[]}]},active:''}));await c.put(k,new Response(JSON.stringify(j)))}})", heft)
        for nr in (502, -1):  # -1: im WLAN, aber ohne Internet
            s.evaluate("location.hash='#/Mathematik'")
            liest(s)
            kaputt(nr, 'GET .*/contents/hefte')
            s.evaluate("location.hash='#/notizen/Mathematik'")
            s.wait_for_timeout(700)
            assert zahl() == 4, (nr, zahl())
            ganz()
        s.evaluate("nachladen('vortrag')")  # dort wohnt vtLaden
        # Vortrag und Video: Inhalt und sha gehören zusammen, auch wenn nur der Inhalt aus dem Gerät kommt
        for ordner, sammlung, laden in (('vortraege', 'VT', 'vtLaden'), ('videos', 'VID', 'vidLaden')):
            weg = f'{ordner}/2026-12-01-x.json'
            alt_sha, neu_sha = s.evaluate("""async p=>{const legen=(titel,sha)=>gh(p,{method:'PUT',roh:false,body:{content:base64(JSON.stringify({id:'2026-12-01-x',titel,datum:'2026-12-01'})),sha}}).then(x=>x.content.sha);
                const a=await legen('Stand 1');await gh(p,{roh:false});await gh(p);return [a,await legen('Stand 2',a)]}""", weg)
            kaputt(-1, 'GET .*/contents/'+weg)
            ist = s.evaluate(f"async()=>{{{sammlung}.geladen=false;{sammlung}.alle={{}};{sammlung}.sha={{}};await {laden}();return [{sammlung}.alle['2026-12-01-x'].titel,{sammlung}.sha['2026-12-01-x']]}}")
            assert ist == ['Stand 1', alt_sha] and alt_sha != neu_sha, (ordner, ist)
            ganz()
            assert s.evaluate(f"async()=>{{{sammlung}.alle={{}};await {laden}();return {sammlung}.sha['2026-12-01-x']}}") == neu_sha
        s.context.close()

    def gast():
        """Sitzung abgelaufen: vom Konto bleibt nichts im Gerät. Ein Gast ohne Netz sieht keine Konto-Seite, ein Mail-Link behält seinen Knopf"""
        s = neu('allow')
        s.context.add_cookies(kekse)
        s.goto(url+'/app#/')
        s.evaluate("navigator.serviceWorker.ready.then(()=>0)")
        s.reload()
        da(s)
        kaputt(502)
        s.evaluate("location.hash='#bestaetigen=abc-def'")
        expect(s.locator('#status').get_by_role('button', name='Neu laden')).to_be_visible()
        assert s.url.endswith('#bestaetigen=abc-def')
        ganz()
        s.evaluate("location.hash='#/changelog'")
        expect(s.locator('#status')).to_have_text('')  # der Link ist weg, sein Hinweis auch
        s.context.clear_cookies()
        s.goto(url+'/app#/')
        s.reload()
        expect(s.locator('.bl-gast').first).to_be_visible()
        s.reload()  # die Seite selbst ist jetzt wieder gemerkt
        expect(s.locator('.bl-gast').first).to_be_visible()
        kaputt(502)
        s.reload()
        expect(s.locator('#status')).to_contain_text(WEG)
        assert s.evaluate('ICH') is None and s.locator('.konto-weg').count() == 0
        ganz()
        s.context.set_offline(True)  # Mail-Link ohne Netz: Der Knopf bleibt, auch wenn es wiederkommt
        s.evaluate("location.hash='#bestaetigen=abc-def'")
        expect(s.locator('#status')).to_contain_text('Du bist gerade offline.')
        s.context.set_offline(False)
        s.wait_for_timeout(300)
        expect(s.locator('#status').get_by_role('button', name='Neu laden')).to_be_visible()
        s.evaluate("history.replaceState(null,'',location.pathname+'#/')")
        kaputt(502)
        s.reload()
        expect(s.locator('.bl-gast').first).to_be_visible()
        assert s.evaluate("fetch('/api/ich').then(r=>r.status)") == 502
        ganz()
        s.context.close()

    def offline():
        """Offline-Zeile: kommt und geht von selbst, übersteht den Seitenwechsel, und Gemerktes bleibt lesbar"""
        zeile = 'Du bist offline. Lesen und Mitschreiben geht weiter.'
        s = neu('allow')
        s.context.add_cookies(kekse)
        s.goto(url+'/app#/Mathematik')
        s.evaluate("navigator.serviceWorker.ready.then(()=>0)")
        s.reload()
        liest(s)
        st = s.locator('#status')
        expect(st).to_have_text('')
        s.context.set_offline(True)
        expect(st).to_have_text(zeile)
        assert st.locator('button').count() == 0 and not st.evaluate("e=>e.classList.contains('fehler')")
        bild(s, 'offline')
        s.evaluate("location.hash='#/changelog'")
        expect(s.locator('#ausgabe')).to_be_hidden()
        s.evaluate("location.hash='#/Mathematik'")
        liest(s)
        expect(st).to_have_text(zeile)
        s.evaluate("status('Gespeichert.');status('')")
        expect(st).to_have_text(zeile)
        s.evaluate("location.hash='#/praesentation'")
        expect(s.locator('#praesentation .fehlertext')).to_have_text('Du bist gerade offline.')
        s.context.set_offline(False)
        expect(st).to_have_text('')
        s.locator('#praesentation').get_by_role('button', name=NOCHMAL).click()
        expect(s.locator('#praesentation')).to_contain_text('worüber du sprichst')
        s.evaluate("location.hash='#/Mathematik'")
        liest(s)
        s.context.set_offline(True)
        s.reload()  # offline geöffnet: Seite und Konto liegen im Gerät
        liest(s)
        expect(st).to_have_text(zeile)
        s.context.set_offline(False)
        expect(st).to_have_text('')
        s.context.close()

    teile = [saetze, konto,
        eine('noten', r'noten\.json', '#noten', 'Alle deine Punkte an einem Ort', 'seite-weg'),
        eine('briefing/Mathematik', alt, '#briefing', 'aus 2 Ausgaben'),
        eine('karten', r'karten\.json', '#karten', 'Eine Karte, etwa eine Minute'),
        eine('vortrag', '/vortraege', '#vortrag', 'Vortrag proben'),
        eine('suche', '/videos', '#suche', 'Grenzkosten'),
        eine(f'video/{juengst}-abcdefghijk', '/videos', '#video', 'Auf YouTube'),
        eine('praesentation', '/api/folien', '#praesentation', 'worüber du sprichst'),
        eine('suche', r'/themen\.json', '#suche', 'Grenzkosten'),
        eine(f'thema/{juengst}-probe1', '/themen/', '#thema', 'Suchen und erklären'),
        eine('karten/zeit', alt, '#karten', 'ein paar Begriffe mehr', vorher="UE.fach='Mathematik'"),
        eine('karten/laut', '/api/arena/stoff', '#karten', 'eine zusammengefasste Vorlesung', vorher="UE.fach=''"),
        eine('pruefung/Mathematik', r'pruefungsstoff\.json', '#pf-stoff', 'Themen sammeln'),
        eine('pruefung/Mathematik', r'/stoff\.mjs', '#pf-stoff', 'Themen sammeln'),  # auch ein Modul, das nicht ankam, wird neu geholt
        eine('onlinetests', r'onlinetests\.json', '#onlinetests', 'siehst du nur in OLAT'),
        eine('unterlagen', r'faecher/Mathematik\.json', '#unterlagen', '1 Datei'),
        eine('kurse', r'abruf\.json', '#kurse', 'sobald die Windows-App'),
        eine('netz', '/api/netz', '#netz', '1 Begriff'),
        eine('Mathematik/'+alt, alt, '#ausgabe', 'Alter Umsatz'),
        eine('Mathematik/formeln', '/api/lernzettel', '.lz-seite', 'Noch gibt es keinen Lernzettel'),
        eine('pruefung/Mathematik', '/training/', '#pruefung', 'Übungen zu deinen Schwächen'),
        eine('recht', '/api/recht', '#recht', 'Noch nicht hinterlegt.'),
        eine('wordpower/voll', r'wordpower\.json', '#wordpower', 'Neue Woche ins Glossar', vorher="ICH.admin=ICH.ecke=true;WPT.teil='glossar'"),  # sieht nur der Betreiber
        abgelaufen, neustart, zaeh, geteilt, tippen, geschlossen, geschrieben, gast, offline]
    nur = os.getenv('BETA_TEIL')
    for teil in teile:
        if not nur or getattr(teil, '__name__', '') == nur: teil()
    assert not fehler, fehler
    print('Fehlerzustände ok')


def mitschrift_pruefen(browser, url):
    """Das Heft verliert nichts: ohne Pause schreiben, schließen mitten im Strich, Antwort verloren, zwei Geräte, volle Ablage, WLAN ohne Internet."""
    direkt = url
    url, lage = caddy_attrappe(url)
    fehler, heute = [], datetime.date.today().isoformat()
    def geraet(basis=url, mit={}):
        k = browser.new_context(**{'viewport':{'width':1180,'height':820}, **mit}, service_workers='block', reduced_motion='reduce')
        k.add_cookies(kekse)
        s = k.new_page()
        s.set_default_timeout(6000)
        s.on('pageerror', lambda e: (print('Browser:', str(e)), fehler.append(str(e))))
        s.clock.install()
        s.goto(basis+'/app#/konto')
        return s
    leser = browser.new_page()
    leser.goto(direkt+'/app')
    faecher = ['Dauer', 'Schluss', 'Echo', 'Zwei', 'Offen', 'Wechsel', 'Voll', 'Platz', 'Ruck', 'Ohne', 'Ohne2', 'Konto', 'Weg', 'Ab', 'Raus', 'Hand', 'Spaet', 'Spaet2', 'Lade', 'Beide', 'Rueck', 'Rueck2', 'Lange', 'Liste', 'Halten', 'Lahm', 'Lahm2', 'Lahm3', 'Spaet3', 'Lade1', 'Lade2', 'Lade3', 'Kunde', 'Mitten']
    leser.evaluate("""async f=>{const post=(p,b,m='POST')=>fetch('/api/'+p,{method:m,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'heft-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        for(const x of f) await post('gh/repos/lernhelfer/konto/contents/faecher/'+x+'.json',{content:btoa('{"dateien":[]}')},'PUT')}""", faecher)
    kekse = leser.context.cookies()
    sqlite3.connect(str(Path(os.environ['BETA_DATEN'])/'lernhelfer.db')).executescript('update konten set bestaetigt=1')
    leser.reload()

    def auf(s, fach, papier=True):
        s.evaluate("h=>{location.hash='#/konto';setTimeout(()=>location.hash=h,30)}", f'#/notizen/{fach}/{heute}')
        s.clock.run_for(100)
        if not papier: return
        expect(s.locator('#heft .h-fach')).to_have_text(fach)
        expect(s.locator('#heft .h-bg').first).to_be_visible()
    def blatt(s):
        """Lage des Blatts, sobald sie steht: Die Textleiste schiebt es erst im nächsten Bild nach unten"""
        alt = None
        while (neu := s.locator('#heft .h-paper').first.bounding_box()) != alt:
            alt = neu
            time.sleep(.08)
        return neu
    def strich(s, y, los=True):
        b = blatt(s)
        s.mouse.move(b['x']+200, b['y']+y)
        s.mouse.down()
        s.mouse.move(b['x']+320, b['y']+y+6, steps=4)
        if los: s.mouse.up()
    def ruhe(s, ms=7500):  # so lange nicht geschrieben: sichern, dann ins Konto
        s.clock.run_for(ms)
        s.evaluate("new Promise(r=>requestAnimationFrame(()=>r()))")
    ZAEHL = "d=>Object.values(d.sets).flat().concat(d.side||[]).reduce((n,p)=>n+p.items.length,0)"
    def konto(fach):  # Striche je Heft, wie sie im Konto liegen
        return leser.evaluate("async f=>{const o={};for(const x of await gh('hefte/'+f,{roh:false,frisch:true})||[])o[x.name]=("+ZAEHL+")(JSON.parse(ausBase64((await gh(x.path,{roh:false,frisch:true})).content)));return o}", fach)
    def im_geraet(s, fach):  # Striche in der Ablage dieses Geräts, -1: nichts da
        return s.evaluate("p=>new Promise(ok=>{const r=indexedDB.open('Lernhelfer-Hefte');r.onsuccess=()=>{const q=r.result.transaction('hefte').objectStore('hefte').openCursor();"
            "q.onsuccess=()=>{const c=q.result;if(c&&!String(c.key).endsWith(p))return c.continue();r.result.close();ok(c?.value?("+ZAEHL+")(JSON.parse(c.value.json)):-1)}}})", f'hefte/{fach}/{heute}.json')
    def bis(was, soll):
        for _ in range(50):
            ist = was()
            if ist == soll: return
            time.sleep(.06)
        raise AssertionError(f'{ist} statt {soll}')
    def verstecken(s, weg=True):
        s.evaluate("w=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>w});document.dispatchEvent(new Event('visibilitychange'))}", weg)
    eins = {heute+'.json':1}
    stand = lambda s: s.locator('#heft .h-stand')
    def normal():
        lage.update(nr=0, danach=None, warten=0)

    def dauerschreiben():
        """Wer nie fünf Sekunden Pause macht, war bisher ungesichert, bis er eine macht"""
        s = geraet()
        auf(s, 'Dauer')
        for i in range(12):
            strich(s, 60+20*i)
            s.clock.run_for(2500)
        s.wait_for_timeout(300)
        assert im_geraet(s, 'Dauer') >= 6, im_geraet(s, 'Dauer')

    def mitten_im_strich():
        """iPad zu, während der Stift noch aufliegt"""
        s = geraet()
        auf(s, 'Schluss')
        strich(s, 60)
        strich(s, 120, los=False)
        verstecken(s)
        bis(lambda: im_geraet(s, 'Schluss'), 2)
        verstecken(s, False)
        s.mouse.move(700, 500)
        s.mouse.up()  # nur kurz weg: Der Strich geht weiter und liegt einmal da
        strich(s, 180)
        ruhe(s)
        bis(lambda: konto('Schluss'), {heute+'.json':3})

    def antwort_verloren():
        """Das Heft kam im Konto an, die Antwort nicht mehr hierher: kein zweites Gerät, keine Kopie, Gelöschtes bleibt gelöscht"""
        s = geraet()
        auf(s, 'Echo')
        strich(s, 60)
        strich(s, 100)
        lage['danach'] = 'PUT .*/contents/hefte'
        ruhe(s)
        bis(lambda: konto('Echo'), {heute+'.json':2})
        normal()
        s.locator('#heft button[title="Rückgängig"]').click()
        strich(s, 160)
        strich(s, 200)
        ruhe(s)
        bis(lambda: konto('Echo'), {heute+'.json':3})
        # Dasselbe, und die App ist inzwischen zu
        lage['danach'] = 'PUT .*/contents/hefte'
        strich(s, 240)
        ruhe(s)
        bis(lambda: konto('Echo'), {heute+'.json':4})
        lage.update(danach=None, nr=-1, wo='PUT .*/contents/hefte')
        s.locator('#heft button[title="Radierer"]').click()  # der Strich, dessen Ankunft niemand gemeldet hat
        p = blatt(s)
        s.mouse.click(p['x']+202, p['y']+240)
        verstecken(s)
        bis(lambda: im_geraet(s, 'Echo'), 3)
        normal()
        s.reload()
        expect(s.locator('#heft .h-bg').first).to_be_visible()
        ruhe(s)
        bis(lambda: konto('Echo'), {heute+'.json':3})

    def zwei_geraete():
        """Beide schreiben, ohne voneinander zu wissen: Danach haben beide alles"""
        a, b = geraet(), geraet()
        auf(a, 'Zwei')
        expect(a.locator('#heft .h-neu')).to_contain_text('Dein Heft')  # nur beim allerersten Mal, der erste Strich räumt es weg
        strich(a, 60); ruhe(a)
        expect(a.locator('#heft .h-neu')).to_be_hidden()
        assert a.evaluate("() => merk('heft')") == '1'
        bis(lambda: konto('Zwei'), eins)
        auf(b, 'Zwei')
        strich(a, 100); strich(b, 140); strich(b, 180)
        ruhe(a)
        bis(lambda: konto('Zwei'), {heute+'.json':2})
        ruhe(b); ruhe(b)
        bis(lambda: konto('Zwei'), {heute+'.json':4})
        # a liegt offen daneben und bekommt es von selbst. Dort löscht jemand einen Strich, das kommt bei b an
        ruhe(a, 40000)
        bis(lambda: im_geraet(a, 'Zwei'), 4)
        a.locator('#heft button[title="Radierer"]').click()
        p = blatt(a)
        a.mouse.click(p['x']+202, p['y']+60)
        ruhe(a)
        bis(lambda: konto('Zwei'), {heute+'.json':3})
        ruhe(b, 40000)
        bis(lambda: im_geraet(b, 'Zwei'), 3)
        # Ein offenes Textfeld wird nicht unter den Fingern ausgetauscht
        b.locator('#heft button[title="Text"]').click()
        p = blatt(b)
        b.mouse.click(p['x']+400, p['y']+300)
        b.keyboard.type('Satz eins')
        a.locator('#heft button[title="Stift"]').click()
        strich(a, 330); ruhe(a)
        bis(lambda: konto('Zwei'), {heute+'.json':4})
        ruhe(b, 40000)
        b.keyboard.type(' und zwei')
        b.keyboard.press('Control+Enter')
        ruhe(b); ruhe(b)
        bis(lambda: konto('Zwei'), {heute+'.json':5})
        text = lambda: leser.evaluate("p=>gh(p,{frisch:true})", f'hefte/Zwei/{heute}.json')
        assert 'Satz eins und zwei' in text()
        # Denselben Text auf beiden geändert: Keiner von beiden ist weg
        ruhe(a, 40000)
        bis(lambda: im_geraet(a, 'Zwei'), 5)
        for s in (b, a):
            s.locator('#heft button[title="Text"]').click()
            p = blatt(s)  # die Textleiste schiebt das Blatt nach unten
            s.mouse.click(p['x']+410, p['y']+305)
            expect(s.locator('#heft .h-editor')).to_have_value('Satz eins und zwei')
        a.keyboard.type('!')
        a.keyboard.press('Control+Enter')
        ruhe(a)
        bis(lambda: 'und zwei!' in text(), True)
        ruhe(b, 40000)
        b.keyboard.type(' und drei')
        b.keyboard.press('Control+Enter')
        ruhe(b); ruhe(b)
        bis(lambda: 'und zwei!' in text() and 'zwei und drei' in text(), True)

    def zuerst_offline():
        """Beide beginnen das Heft von heute, bevor eines im Konto liegt"""
        a, b = geraet(), geraet()
        auf(a, 'Offen'); auf(b, 'Offen')
        strich(a, 60); strich(b, 100)
        ruhe(a); bis(lambda: konto('Offen'), eins)
        ruhe(b); ruhe(b)
        bis(lambda: konto('Offen'), {heute+'.json':2})

    def hin_und_her():
        """Heft wechseln und zurück, während das erste noch hochlädt"""
        s = geraet()
        auf(s, 'Wechsel')
        strich(s, 60)
        lage.update(warten=1.2, wo_warten='PUT .*/contents/hefte')
        ruhe(s)
        auf(s, 'Dauer'); auf(s, 'Wechsel')
        strich(s, 100)
        verstecken(s)
        bis(lambda: im_geraet(s, 'Wechsel'), 2)
        for _ in range(16):  # das alte Hochladen wird fertig und legt nichts Älteres darüber
            s.wait_for_timeout(100)
            assert im_geraet(s, 'Wechsel') == 2
        verstecken(s, False)
        normal()
        ruhe(s); ruhe(s)
        bis(lambda: konto('Wechsel'), {heute+'.json':2})
        bis(lambda: im_geraet(s, 'Wechsel'), 2)

    def volle_ablage():
        """Im Gerät ist kein Platz: Das Heft geht auf und kommt trotzdem ins Konto. Hilft es, machen die Folien Platz, sie lassen sich neu laden"""
        s = geraet()
        s.evaluate("""()=>{const put=IDBObjectStore.prototype.put;window.VOLL=true;IDBObjectStore.prototype.put=function(v,k){if(window.VOLL&&/hefte\\//.test(k))throw new DOMException('Kein Platz','QuotaExceededError');return put.call(this,v,k)}}""")
        auf(s, 'Voll')
        strich(s, 60)
        ruhe(s)
        bis(lambda: konto('Voll'), eins)
        expect(stand(s)).to_have_text('Gesichert ✓')
        lage.update(nr=-1, wo='/api/')
        strich(s, 100)
        ruhe(s)
        expect(s.locator('#heft .h-toast')).to_contain_text('kein Platz')
        assert s.evaluate('heftLeeren(false)') == -1  # Abmelden fragt dann nach
        normal()
        ruhe(s, 40000)
        bis(lambda: konto('Voll'), {heute+'.json':2})
        da, weiter = anhalten(s, '/contents/hefte/Voll/')
        strich(s, 140); ruhe(s); da()
        s.evaluate("document.querySelector('#heft .h-toast').hidden=true")  # die Meldung von vorhin
        s.locator('#heft .h-fach').click()  # auch dann kommt man noch weg
        s.locator('#heft .h-popup button', has_text=re.compile('^Zwei$')).click()
        s.wait_for_timeout(300); s.clock.run_for(8100)
        expect(s.locator('#heft .h-toast')).to_contain_text('kein Platz')
        expect(s.locator('#heft .h-fach')).to_have_text('Zwei')
        weiter()
        bis(lambda: konto('Voll'), {heute+'.json':3})
        s.evaluate("""()=>{const del=IDBObjectStore.prototype.delete;IDBObjectStore.prototype.delete=function(k){if(/:[0-9a-f]{64}$/.test(k))window.VOLL=false;return del.call(this,k)};
            return new Promise(ok=>{const r=indexedDB.open('Lernhelfer-Hefte');r.onsuccess=()=>{const t=r.result.transaction('hefte','readwrite');t.objectStore('hefte').put(new ArrayBuffer(9),ICH.id+':'+'a'.repeat(64));t.oncomplete=()=>{r.result.close();ok()}}})}""")
        auf(s, 'Platz')
        strich(s, 60)
        verstecken(s)
        bis(lambda: im_geraet(s, 'Platz'), 1)

    def verbindung_weg():
        """iOS trennt die Ablage im Hintergrund: Das nächste Sichern öffnet sie neu"""
        s = geraet()
        auf(s, 'Ruck')
        s.evaluate("""()=>{const t=IDBDatabase.prototype.transaction,tot=new WeakSet;let erste;IDBDatabase.prototype.transaction=function(...a){erste??=this;if(this===erste)throw new DOMException('Connection to Indexed Database server lost','UnknownError');return t.apply(this,a)}}""")
        strich(s, 60)
        verstecken(s)
        bis(lambda: im_geraet(s, 'Ruck'), 1)

    def ohne_internet():
        """WLAN da, Internet nicht (Hörsaal): Das Heft von heute geht trotzdem auf, und später kommt alles zusammen"""
        a, s = geraet(), geraet()
        auf(a, 'Ohne2'); strich(a, 60); ruhe(a)
        bis(lambda: konto('Ohne2'), eins)
        auf(s, 'Konto')  # die Fächerliste kennt das Gerät
        for fach, danach in (('Ohne', 1), ('Ohne2', 2)):
            lage.update(nr=-1, wo='/api/')
            auf(s, fach)
            expect(s.locator('#heft')).to_contain_text('Keine Verbindung')
            strich(s, 100)
            ruhe(s)
            bis(lambda: im_geraet(s, fach), 1)
            normal()
            ruhe(s, 40000)  # das WLAN meldet nichts, es war ja nie weg
            bis(lambda: konto(fach), {heute+'.json':danach})

    def haengt():
        """Das Netz antwortet gar nicht: Ein Heft aus dem Gerät ist trotzdem gleich da"""
        s = geraet()
        auf(s, 'Weg'); strich(s, 60); ruhe(s)
        bis(lambda: konto('Weg'), eins)
        auf(s, 'Dauer')
        s.evaluate("location.hash='#/konto'")
        s.clock.run_for(100)
        lage.update(warten=20, wo_warten='/api/')
        s.evaluate("h=>{location.hash=h}", f'#/notizen/Weg/{heute}')
        s.wait_for_timeout(200)
        s.clock.run_for(5000)
        expect(s.locator('#heft .h-fach')).to_have_text('Weg')
        expect(s.locator('#heft .h-bg').first).to_be_visible()
        strich(s, 100)
        verstecken(s)
        bis(lambda: im_geraet(s, 'Weg'), 2)
        normal()

    def konto_voll():
        """Der Server nimmt es nicht: Das steht dauerhaft da, nicht nur sechs Sekunden"""
        s = geraet()
        s.route('**/contents/hefte/**', lambda r: r.fulfill(status=413, json={'error':{'message':'Dein Speicher ist voll. Alte Vorträge löschen hilft.'}}) if r.request.method == 'PUT' else r.continue_())
        auf(s, 'Konto')
        strich(s, 60)
        ruhe(s)
        expect(s.locator('#heft .h-toast')).to_contain_text('Speicher ist voll')
        s.clock.run_for(20000)
        expect(s.locator('#heft .h-toast')).to_be_hidden()
        expect(stand(s)).to_have_text('Nur auf diesem Gerät')

    def folie_fehlt():
        """Das Original ist nicht zu haben: Die eigenen Notizen stehen trotzdem da, und die Folie kommt nach"""
        s = geraet()
        pdf = leser.pdf(width='10in', height='7in')
        h = hashlib.sha256(pdf).hexdigest()
        leser.evaluate("async([h,b])=>{const r=await fetch('/api/original?'+new URLSearchParams({fach:'Ab',datei:'Hochgeladen/VO 1.pdf',hash:h,n:0,teile:1}),{method:'PUT',body:Uint8Array.fromBase64(b)});if(!r.ok)throw Error(await r.text())}", [h, base64.b64encode(pdf).decode()])
        leser.evaluate("""([p,h])=>gh(p,{method:'PUT',roh:false,body:{content:base64(JSON.stringify({sets:{'':[],[h]:[{id:'a',w:1440,h:1008,typ:'Folie',src:h,n:1,items:[{id:'z',w:'Text',text:'Meine Notiz',x:90,y:90,size:60}]}]},active:h}))}})""", [f'hefte/Ab/{heute}.json', h])
        lage.update(nr=503, wo='/api/original')
        auf(s, 'Ab')
        expect(s.locator('#heft .h-toast')).to_contain_text('Folie')
        dunkel = "()=>{const c=[...document.querySelectorAll('#heft .h-paper canvas')][1],d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)n+=d[i]>99;return n>500}"
        bis(lambda: s.evaluate(dunkel), True)
        strich(s, 300)
        ruhe(s)
        bis(lambda: konto('Ab'), {heute+'.json':2})
        s.locator('#heft button[title="Herunterladen"]').click()
        with s.expect_download(): s.get_by_role('button', name='Als PDF herunterladen').click()
        expect(s.locator('#heft .h-toast')).to_contain_text('Eine Folie fehlt in der Datei')
        normal()
        s.evaluate("dispatchEvent(new Event('online'))")
        bis(lambda: s.evaluate("p=>new Promise(ok=>{const r=indexedDB.open('Lernhelfer-Hefte');r.onsuccess=()=>{const q=r.result.transaction('hefte').objectStore('hefte').getKey(p);q.onsuccess=()=>{r.result.close();ok(!!q.result)}}})", str(leser.evaluate('ICH.id'))+':'+h), True)

    def folien_spaeter():
        """In der Vorlesung: losschreiben, die Folien kommen erst danach. Das Heft sagt es, und das Geschriebene bleibt"""
        s = geraet()
        pdf = leser.pdf(width='10in', height='7in')
        for f in ('Spaet', 'Spaet2'):
            leser.evaluate("""async f=>{const p='faecher/'+f+'.json';await gh(p,{method:'PUT',roh:false,body:{sha:(await gh(p,{roh:false,frisch:true})).sha,content:btoa(JSON.stringify({dateien:[{datei:'VO Folien/VO 3.pdf',art:'folien',text:'=== Folie 1 ===\\nPreis'}]}))}})}""", f)
        hinweis = s.locator('#heft .h-hinweis')
        for f, vorher in (('Spaet', 1), ('Spaet2', 0)):
            auf(s, f)
            expect(hinweis).to_contain_text('noch unterwegs')
            if vorher: strich(s, 60); ruhe(s)
            leser.evaluate("async([f,h,b])=>{const r=await fetch('/api/original?'+new URLSearchParams({fach:f,datei:'VO Folien/VO 3.pdf',hash:h,n:0,teile:1}),{method:'PUT',body:Uint8Array.fromBase64(b)});if(!r.ok)throw Error(await r.text())}", [f, hashlib.sha256(pdf).hexdigest(), base64.b64encode(pdf).decode()])
            verstecken(s); verstecken(s, False)
            if vorher:
                expect(hinweis).to_contain_text('Die Folien sind da.')
                hinweis.get_by_role('button', name='Folien zeigen').click()
            expect(s.locator('#heft .h-folien')).to_contain_text('VO 3')
            expect(hinweis).to_be_hidden()
        auf(s, 'Spaet')
        s.locator('#heft .h-folien').click()
        s.locator('#heft .h-popup button', has_text='Leeres Heft').click()
        expect(s.locator('#heft .h-folien')).to_contain_text('Leeres Heft')
        ruhe(s)
        bis(lambda: konto('Spaet'), {heute+'.json':1})
        auf(s, 'Zwei'); auf(s, 'Spaet')  # wer das leere Heft selbst gewählt hat, wird nicht mehr gefragt
        expect(s.locator('#heft .h-folien')).to_contain_text('Leeres Heft')
        expect(hinweis).to_be_hidden()
        # Die Nachfrage nach den Folien kommt erst zurück, wenn schon das nächste Heft lädt: Das vorige geht nicht wieder auf
        leser.evaluate("p=>gh(p,{roh:false,frisch:true}).then(x=>gh(p,{method:'PUT',roh:false,body:{sha:x.sha,content:btoa(JSON.stringify({dateien:[{datei:'VO Folien/VO 3.pdf',art:'folien',text:'=== Folie 1 ===\\nPreis'}]}))}}))", 'faecher/Spaet3.json')
        s = geraet()
        hinweis = s.locator('#heft .h-hinweis')
        auf(s, 'Spaet3')
        expect(hinweis).to_contain_text('noch unterwegs')
        da, weiter = anhalten(s, 'api/mein-tag', alle=False)
        verstecken(s); verstecken(s, False); da()
        da, danach = anhalten(s, '/contents/hefte/Spaet/')
        s.locator('#heft .h-fach').click()
        s.locator('#heft .h-popup button', has_text=re.compile('^Spaet$')).click()
        da(); expect(hinweis).to_be_hidden()
        weiter(); s.wait_for_timeout(600)
        assert s.locator('#heft .h-paper').count() == 0
        danach()
        expect(s.locator('#heft .h-bg').first).to_be_visible()

    def herunterladen():
        """Die Datei lässt sich öffnen, und der letzte Strich ist drin, auch wenn er noch nirgends gesichert ist"""
        s = geraet()
        auf(s, 'Lade')
        strich(s, 60)
        s.locator('#heft button[title="Blatt"]').click()
        s.locator('#heft .h-popup button').first.click()
        strich(s, 200)
        def laden(art):
            s.locator('#heft button[title="Herunterladen"]').click()
            with s.expect_download() as d: s.get_by_role('button', name=f'Als {art} herunterladen').click()
            return Path(d.value.path()).read_bytes()
        tinte = """async b=>{await pdfjsLaden();const d=await pdfjsLib.getDocument({data:Uint8Array.fromBase64(b)}).promise,o=[];for(let i=1;i<=d.numPages;i++){const p=await d.getPage(i),v=p.getViewport({scale:1}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;
            await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;const x=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let k=0;k<x.length;k+=4)n+=x[k]<110&&x[k+2]>150;o.push(n>50)}return o}"""
        assert s.evaluate(tinte, base64.b64encode(laden('PDF')).decode()) == [True, True]
        with zipfile.ZipFile(io.BytesIO(laden('PNG'))) as z:
            assert z.testzip() is None and z.namelist() == ['Seite 01.png', 'Seite 02.png'] and all(z.read(n)[:4] == b'\x89PNG' for n in z.namelist())

    def fremd(fach, tun):  # ein anderes Gerät ändert das Heft im Konto
        leser.evaluate("async p=>{const x=await gh(p,{roh:false,frisch:true}),d=JSON.parse(ausBase64(x.content)),z=()=>({id:crypto.randomUUID(),w:'Stift',size:5,c:'#111111',p:[[600,600,1],[800,610,1]]});"+tun+";await gh(p,{method:'PUT',roh:false,body:{sha:x.sha,content:base64(JSON.stringify(d))}})}", f'hefte/{fach}/{heute}.json')
    def anhalten(s, wo, alle=True):  # Anfragen hängen, bis man sie weiterlässt
        haengen, frei = [], []
        s.route(re.compile(wo), lambda r: r.continue_() if frei or haengen and not alle else haengen.append(r))
        def weiter():
            frei.append(1)
            for r in haengen: r.continue_()
        bis_da = lambda: bis(lambda: (s.wait_for_timeout(20), len(haengen) > 0)[1], True)
        return bis_da, weiter

    def folien_beide():
        """Beide öffnen dieselben Folien: Wer sie später fertig lädt, legt keine leeren Seiten über das Geschriebene"""
        s, pdf = geraet(), leser.pdf(width='10in', height='7in')
        h = hashlib.sha256(pdf).hexdigest()
        leser.evaluate("async([h,b])=>{const r=await fetch('/api/original?'+new URLSearchParams({fach:'Beide',datei:'Hochgeladen/VO 1.pdf',hash:h,n:0,teile:1}),{method:'PUT',body:Uint8Array.fromBase64(b)});if(!r.ok)throw Error(await r.text())}", [h, base64.b64encode(pdf).decode()])
        auf(s, 'Beide'); strich(s, 60); ruhe(s)
        bis(lambda: konto('Beide'), eins)
        da, weiter = anhalten(s, '/api/original')
        s.locator('#heft .h-folien').click()
        s.locator('#heft .h-popup button', has_text='VO 1').click()
        da()
        fremd('Beide', f"d.sets['{h}']=[{{id:'f',w:1440,h:1008,typ:'Folie',src:'{h}',n:1,items:[z(),z()]}}]")
        s.evaluate("dispatchEvent(new Event('online'))")
        bis(lambda: im_geraet(s, 'Beide'), 3)
        strich(s, 140, los=False)  # und schreibt gerade, wenn sie kommen
        weiter()
        expect(s.locator('#heft .h-folien')).to_contain_text('VO 1')
        s.mouse.up()
        strich(s, 100); ruhe(s)
        bis(lambda: konto('Beide'), {heute+'.json':5})

    def hin_und_zurueck():
        """Die Nachfrage beim Konto hängt, inzwischen war man in einem anderen Heft: Ihre Antwort legt nichts Altes über das Neue"""
        s = geraet()
        auf(s, 'Rueck'); strich(s, 60); ruhe(s)
        bis(lambda: konto('Rueck'), eins)
        fremd('Rueck', "d.sets[''][0].items.push(z())")
        da, weiter = anhalten(s, r'/contents/hefte/Rueck(\?|$)', alle=False)
        s.clock.run_for(31000); da()
        for f in ('Rueck2', 'Rueck'):
            s.locator('#heft .h-fach').click()
            s.locator('#heft .h-popup button', has_text=re.compile('^'+f+'$')).click()
            expect(s.locator('#heft .h-fach')).to_have_text(f)
            expect(s.locator('#heft .h-bg').first).to_be_visible()
        lage.update(nr=503, wo='PUT .*/contents/hefte')
        strich(s, 100); strich(s, 140)
        ruhe(s)
        weiter()
        s.wait_for_timeout(600)
        assert im_geraet(s, 'Rueck') >= 3, im_geraet(s, 'Rueck')
        normal()
        ruhe(s, 40000); ruhe(s)
        bis(lambda: konto('Rueck'), {heute+'.json':4})

    def lange_offline():
        """Die Antwort ging verloren, danach zwölf Minuten kein Netz: Gelöschtes bleibt trotzdem gelöscht"""
        s = geraet()
        auf(s, 'Lange'); strich(s, 60); strich(s, 100)
        lage['danach'] = 'PUT .*/contents/hefte'
        ruhe(s)
        bis(lambda: konto('Lange'), {heute+'.json':2})
        lage.update(danach=None, nr=503, wo='/contents/hefte')
        s.locator('#heft button[title="Radierer"]').click()
        p = blatt(s)
        s.mouse.click(p['x']+202, p['y']+60)
        for _ in range(24): ruhe(s, 31000); s.wait_for_timeout(30)
        normal()
        ruhe(s, 31000); ruhe(s)
        bis(lambda: konto('Lange'), eins)

    def liste_haengt():
        """Nur die Liste eines Fachs antwortet nicht: Das Heft aus dem Gerät geht trotzdem auf"""
        s = geraet()
        auf(s, 'Liste'); strich(s, 60); ruhe(s)
        bis(lambda: konto('Liste'), eins)
        auf(s, 'Rueck2')
        da, weiter = anhalten(s, r'/contents/hefte/[^/?]+(\?|$)')
        s.evaluate("h=>{location.hash='#/konto';setTimeout(()=>location.hash=h,30)}", f'#/notizen/Liste/{heute}')
        s.clock.run_for(100); da(); s.clock.run_for(5000)
        expect(s.locator('#heft .h-fach')).to_have_text('Liste')
        expect(s.locator('#heft .h-bg').first).to_be_visible()
        weiter()

    def halten():
        """Eine Auswahl ziehen und still halten, während Neues kommt: Nichts wird unter dem Stift ausgetauscht"""
        s = geraet()
        auf(s, 'Halten'); strich(s, 100); ruhe(s)
        bis(lambda: konto('Halten'), eins)
        lage_x = lambda: leser.evaluate("async p=>Math.min(...JSON.parse(ausBase64((await gh(p,{roh:false,frisch:true})).content)).sets[''][0].items.map(z=>z.p[0][0]))", f'hefte/Halten/{heute}.json')
        vorher = lage_x()
        s.locator('#heft button[title="Lasso"]').click()
        p = blatt(s)
        s.mouse.move(p['x']+150, p['y']+60); s.mouse.down()
        for x, y in ((380,60),(380,150),(150,150),(150,62)): s.mouse.move(p['x']+x, p['y']+y, steps=3)
        s.mouse.up()
        s.mouse.move(p['x']+260, p['y']+103); s.mouse.down()
        s.mouse.move(p['x']+200, p['y']+103, steps=3)
        fremd('Halten', "d.sets[''][0].items.push(z())")
        ruhe(s, 31000); s.wait_for_timeout(300)
        s.mouse.move(p['x']+140, p['y']+103, steps=3); s.mouse.up()
        s.locator('#heft button[title="Stift"]').click()
        ruhe(s); ruhe(s)
        bis(lambda: konto('Halten'), {heute+'.json':2})
        bis(lambda: lage_x() < vorher-100, True)

    def am_handy():
        """Am Handy: Ein Finger mit Stift sagt, wie Schreiben geht, der Stand steht da, wenn etwas nicht im Konto ist, und nichts liegt übereinander"""
        s = geraet(mit=dict(viewport={'width':390,'height':664}, has_touch=True, is_mobile=True))
        pdf = leser.pdf(width='10in', height='7in')
        leser.evaluate("""async([h,b])=>{await gh('faecher/Hand.json',{method:'PUT',roh:false,body:{sha:(await gh('faecher/Hand.json',{roh:false,frisch:true})).sha,content:btoa(JSON.stringify({dateien:[{datei:'VO Folien/VO 3.pdf',art:'folien',text:'=== Folie 1 ===\\nPreis'}]}))}});
            const r=await fetch('/api/original?'+new URLSearchParams({fach:'Hand',datei:'Hochgeladen/VO 3.pdf',hash:h,n:0,teile:1}),{method:'PUT',body:Uint8Array.fromBase64(b)});if(!r.ok)throw Error(await r.text())}""", [hashlib.sha256(pdf).hexdigest(), base64.b64encode(pdf).decode()])
        auf(s, 'Hand')
        expect(s.locator('#heft .h-hinweis')).to_be_visible()
        s.locator('#heft .h-folien').click()
        menue = s.locator('#heft .h-popup')
        assert menue.bounding_box()['height'] < 60*menue.locator('button').count(), menue.bounding_box()
        menue.locator('button', has_text='VO 3').click()
        expect(s.locator('#heft .h-folien')).to_contain_text('VO 3')
        expect(s.locator('#heft .h-hinweis')).to_be_hidden()
        def wischen(y):
            b, c = blatt(s), s.context.new_cdp_session(s)
            for a, l in [('touchStart',[0]), *[('touchMove',[i*9]) for i in range(1,7)], ('touchEnd',[])]:
                c.send('Input.dispatchTouchEvent', {'type':a, 'touchPoints':[{'x':b['x']+60+d,'y':b['y']+y} for d in l]})
        wischen(60)
        s.get_by_role('button', name='Mit dem Finger schreiben').click()
        wischen(90)
        s.context.set_offline(True)
        ruhe(s)
        bis(lambda: im_geraet(s, 'Hand'), 1)
        expect(stand(s)).to_have_text('Gespeichert · wartet auf Netz')
        expect(stand(s)).to_be_visible()
        lage.update(nr=503, wo='PUT .*/contents/hefte')
        s.context.set_offline(False)
        ruhe(s)
        expect(stand(s)).to_be_visible()
        s.evaluate("document.querySelector('#heft .h-toast').hidden=false")
        s.locator('#heft button[title="Papier"]').click()
        expect(s.locator('#heft .h-toast')).to_be_hidden()
        normal()
        s.evaluate("dispatchEvent(new Event('online'))")
        ruhe(s)
        bis(lambda: konto('Hand'), {heute+'.json':1})
        expect(stand(s)).to_be_hidden()
        # Tippen auf dem kleinen Blatt: Es kommt heran, bis man lesen kann, was man schreibt, und die Zeile beginnt links
        s.locator('#heft button[title="Text"]').click()
        b = blatt(s)
        s.touchscreen.tap(b['x']+b['width']*.5, b['y']+b['height']*.4)
        feld = s.locator('#heft .h-editor').bounding_box()
        assert blatt(s)['width'] > 1.5*b['width'] and 0 <= feld['x'] < 60, (b, blatt(s), feld)
        assert s.locator('#heft .h-editor').evaluate("t=>parseFloat(getComputedStyle(t).fontSize)*t.getBoundingClientRect().width/t.offsetWidth") > 15.5
        s.keyboard.press('Escape')

    def folie_haengt():
        """Die Folie lädt ewig (Hörsaal): Nach ein paar Sekunden schreibt man trotzdem, und sie kommt dazu. Auch eine kaputte Seite sperrt nichts"""
        # Zwei Seiten im Format 16:9, die zweite gibt es in der Datei nicht
        pdf = b'%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 2/Kids[3 0 R 9 0 R]>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 960 540]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF'
        h = hashlib.sha256(pdf).hexdigest()
        leser.evaluate("async([h,b])=>{for(const f of ['Lahm','Lahm2']){const p='faecher/'+f+'.json';await gh(p,{method:'PUT',roh:false,body:{sha:(await gh(p,{roh:false,frisch:true})).sha,content:btoa(JSON.stringify({dateien:[{datei:'VO Folien/VO 3.pdf',art:'folien',text:'=== Folie 1 ===\\nPreis'}]}))}});const r=await fetch('/api/original?'+new URLSearchParams({fach:f,datei:'VO Folien/VO 3.pdf',hash:h,n:0,teile:1}),{method:'PUT',body:Uint8Array.fromBase64(b)});if(!r.ok)throw Error(await r.text())}}", [h, base64.b64encode(pdf).decode()])
        leser.evaluate("([p,h])=>gh(p,{method:'PUT',roh:false,body:{content:base64(JSON.stringify({sets:{'':[],[h]:[1,2].map(n=>({id:'a'+n,w:1440,h:1018,typ:'Folie',src:h,n,items:[]}))},active:h}))}})", [f'hefte/Lahm/{heute}.json', h])
        for f in ('Lahm', 'Lahm2'):  # schon darauf geschrieben, und eben erst gekommen
            s = geraet()
            da, weiter = anhalten(s, '/api/original')
            auf(s, f, papier=False); da(); s.clock.run_for(4500)
            expect(s.locator('#heft .h-bg').first).to_be_visible()
            form = lambda: s.evaluate("()=>{const b=document.querySelector('#heft .h-bg');return Math.round(b.height/b.width*1440)}")
            if f == 'Lahm': assert form() == 810, form()  # höher, und unten Geschriebenes läge später unter dem Rand
            strich(s, 60)
            if f == 'Lahm2': expect(s.locator('#heft .h-toast')).to_contain_text('lädt noch')
            weiter()
            if f == 'Lahm2':
                s.wait_for_timeout(500)
                expect(s.locator('#heft .h-hinweis')).to_contain_text('Die Folien sind da.')
            else:
                expect(s.locator('#heft .h-bg').first).to_be_visible()
                bis(lambda: s.evaluate("()=>{const b=[...document.querySelectorAll('#heft .h-bg')][0];return !!b&&!b.fehlt}"), True)
                assert form() == 810, form()
                s.locator('#heft button[title="Nächste Seite"]').click()
                expect(s.locator('#heft .h-toast')).to_contain_text('Seite 2 dieser PDF')
                expect(s.locator('#heft .h-bg').first).to_be_visible()
                strich(s, 90)
            ruhe(s)
            bis(lambda: konto(f), {heute+'.json':2 if f == 'Lahm' else 1})
        # Die erste gewählte hängt, die zweite ist gleich da: Dabei bleibt es
        leser.evaluate("p=>gh(p,{roh:false,frisch:true}).then(x=>gh(p,{method:'PUT',roh:false,body:{sha:x.sha,content:btoa(JSON.stringify({dateien:[3,4].map(n=>({datei:'VO Folien/VO '+n+'.pdf',art:'folien',text:'Preis'}))}))}}))", 'faecher/Lahm3.json')
        for n, x in ((3, pdf), (4, leser.pdf(width='10in', height='7in'))):
            leser.evaluate("async([n,h,b])=>{const r=await fetch('/api/original?'+new URLSearchParams({fach:'Lahm3',datei:'VO Folien/VO '+n+'.pdf',hash:h,n:0,teile:1}),{method:'PUT',body:Uint8Array.fromBase64(b)});if(!r.ok)throw Error(await r.text())}", [n, hashlib.sha256(x).hexdigest(), base64.b64encode(x).decode()])
        s = geraet()
        auf(s, 'Lahm3')
        da, weiter = anhalten(s, '/api/original.hash='+h)
        for n in (3, 4):
            s.locator('#heft .h-folien').click()
            s.locator('#heft .h-popup button', has_text=f'VO {n}').click()
            da()
        folien = s.locator('#heft .h-folien')
        expect(folien).to_contain_text('VO 4')
        strich(s, 60)
        s.clock.run_for(9000); s.wait_for_timeout(300)
        expect(folien).to_contain_text('VO 4')
        weiter(); s.wait_for_timeout(500)
        expect(folien).to_contain_text('VO 4')
        ruhe(s)
        bis(lambda: konto('Lahm3'), eins)
        # Beide laden noch: Die zuletzt gewählte gilt, auch wenn die andere zuerst da ist
        s = geraet()
        h4 = hashlib.sha256(x).hexdigest()
        da, weiter = anhalten(s, '/api/original.hash='+h)
        da4, weiter4 = anhalten(s, '/api/original.hash='+h4)
        auf(s, 'Lahm3', papier=False); da4(); s.clock.run_for(4500)
        folien = s.locator('#heft .h-folien')
        for n in (3, 4):
            folien.click()
            s.locator('#heft .h-popup button', has_text=f'VO {n}').click()
            if n == 3: da()
        weiter(); s.wait_for_timeout(500); weiter4()
        expect(folien).to_contain_text('VO 4')
        # Wechselt man das Heft, während eine Folie lädt, geht das vorige nicht noch einmal auf
        s = geraet()
        auf(s, 'Lahm3'); expect(folien := s.locator('#heft .h-folien')).to_contain_text('VO 4')
        da, weiter = anhalten(s, '/api/original.hash='+h)
        folien.click(); s.locator('#heft .h-popup button', has_text='VO 3').click(); da()
        s.clock.run_for(5000)
        da, danach = anhalten(s, 'api/(mein-tag|gh/.*/hefte)')
        auf(s, 'Zwei', papier=False); da()
        s.clock.run_for(3500); s.wait_for_timeout(300)
        assert s.locator('#heft .h-paper').count() == 0
        danach(); weiter()
        expect(s.locator('#heft .h-fach')).to_have_text('Zwei')
        expect(s.locator('#heft .h-bg').first).to_be_visible()

    def waehrend_es_laedt():
        """Das nächste Heft lädt noch: Kein Knopf und kein Strich trifft das vorige"""
        s = geraet()
        auf(s, 'Lade1'); strich(s, 60); ruhe(s)
        bis(lambda: konto('Lade1'), eins)
        for weg in ('menue', 'adresse'):
            da, weiter = anhalten(s, 'api/(mein-tag|gh/.*/hefte)')
            if weg == 'menue':
                s.locator('#heft .h-fach').click()
                s.locator('#heft .h-popup button', has_text=re.compile('^Lade2$')).click()
            else: auf(s, 'Lade3', papier=False)
            da()
            assert s.locator('#heft .h-paper').count() == 0
            assert s.evaluate("[...document.querySelectorAll('#heft .h-tools, #heft .h-foot')].every(x=>x.inert)")
            weiter()
            expect(s.locator('#heft .h-bg').first).to_be_visible()
            assert not s.evaluate("[...document.querySelectorAll('#heft .h-tools, #heft .h-foot')].some(x=>x.inert)")
        strich(s, 100); ruhe(s)
        bis(lambda: konto('Lade3'), eins)
        assert konto('Lade1') == eins

    def zwei_konten():
        """In einem anderen Tab meldet sich jemand anderer an: Dieser Tab schreibt nichts in dessen Konto"""
        s = geraet()
        auf(s, 'Kunde'); strich(s, 60); ruhe(s)
        bis(lambda: konto('Kunde'), eins)
        t = s.context.new_page()
        t.goto(url+'/app#/einstellungen')
        t.evaluate("async()=>{const r=await fetch('/api/registrieren',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'heft-zwei@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true})});if(!r.ok)throw Error(r.status)}")
        strich(s, 100); ruhe(s)
        s.wait_for_timeout(400)
        assert t.evaluate("fetch('/api/gh/repos/lernhelfer/konto/contents/hefte/Kunde').then(r=>r.status)") == 404
        assert im_geraet(s, 'Kunde') == 2
        with s.expect_navigation(): t.evaluate('localStorage.clear()')  # so meldet die App ab

    def abmelden_im_hochladen():
        """Abmelden, während das Heft gerade hochgeht: Darauf wartet es"""
        s = geraet()
        s.on('dialog', lambda d: d.accept())
        auf(s, 'Mitten'); strich(s, 60)
        da, weiter = anhalten(s, r'/contents/hefte/Mitten/')
        s.clock.run_for(7500); da()
        s.evaluate("location.hash='#/einstellungen'")
        s.get_by_role('button', name='Abmelden', exact=True).last.click()
        s.wait_for_timeout(300)
        weiter()
        expect(s.locator('#status')).to_have_text(re.compile('Abgemeldet\\.\\s*$'))
        rein(leser); kekse[:] = leser.context.cookies()  # alle Geräte hier teilen sich eine Sitzung
        assert konto('Mitten') == eins

    rein = lambda x: x.evaluate("fetch('/api/anmelden',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'heft-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto'})}).then(r=>{if(!r.ok)throw Error(r.status)})")

    def abmelden():
        """Beim Abmelden geht zuerst alles ins Konto. Geht das nicht, bleibt das Heft im Gerät, und das steht da"""
        s = geraet()
        s.on('dialog', lambda d: d.accept())
        def raus():
            lage.update(nr=503, wo='PUT .*/contents/hefte')
            verstecken(s)
            bis(lambda: im_geraet(s, 'Raus'), n)
            s.evaluate("location.hash='#/einstellungen'")
            if n == 2: normal()
            s.get_by_role('button', name='Abmelden', exact=True).last.click()
            expect(s.locator('#status')).to_contain_text('Abgemeldet.')
            rein(leser)  # beide teilten sich die Sitzung
        n = 1
        auf(s, 'Raus'); strich(s, 60)
        raus()
        expect(s.locator('#status')).to_contain_text('Ein Heft ist noch nicht im Konto')
        assert im_geraet(s, 'Raus') == 1 and konto('Raus') == {}
        normal()
        rein(s)
        s.reload()
        s.wait_for_timeout(400); s.clock.run_for(4000)  # ohne die Mitschrift zu öffnen
        bis(lambda: konto('Raus'), eins)
        auf(s, 'Raus'); strich(s, 100)
        n = 2
        raus()
        expect(s.locator('#status')).not_to_contain_text('noch nicht im Konto')
        assert konto('Raus') == {heute+'.json':2} and im_geraet(s, 'Raus') == -1

    teile = [dauerschreiben, mitten_im_strich, antwort_verloren, zwei_geraete, zuerst_offline, hin_und_her, volle_ablage, verbindung_weg, ohne_internet, haengt, konto_voll, folie_fehlt, folien_spaeter, folien_beide, hin_und_zurueck, lange_offline, liste_haengt, halten, folie_haengt, waehrend_es_laedt, zwei_konten, herunterladen, am_handy, abmelden_im_hochladen, abmelden]
    nur, rot = os.getenv('BETA_TEIL'), []
    for t in teile:
        if nur and t.__name__ != nur: continue
        normal()
        try: t()
        except Exception as e: rot.append(t.__name__); print('ROT', t.__name__, str(e).split('Call log')[0][:300].replace('\n',' '))
        else: print('ok ', t.__name__)
        for k in browser.contexts[:]:
            if k is not leser.context: k.close()
    assert not rot, rot
    assert not fehler, fehler
    print('Mitschrift ok')


def ueben_pruefen(browser, url):
    """Üben: ein Stapel aus Begriffen, eigenen Fehlern und markierten Stellen, dazu Auf Zeit und Laut erklären. Was sitzt, wissen Stapel, Lexikon und Begriffsnetz gemeinsam."""
    fehler, gesichert, bilder = [], [], os.getenv('BETA_BILDER')
    def neu(kekse=None, **mehr):
        k = browser.new_context(**{**dict(viewport={'width':390,'height':844}, service_workers='block', reduced_motion='reduce'), **mehr})
        if kekse: k.add_cookies(kekse)
        s = k.new_page()
        s.set_default_timeout(5000)
        s.on('pageerror', lambda e: fehler.append(str(e)))
        s.on('request', lambda r: r.method == 'PUT' and gesichert.append(r.url.split('/contents/')[-1]))
        return s
    tag = lambda n: str(datetime.date.today()+datetime.timedelta(days=n))
    begriffe = {('VWL',-3):{'Nachfrage':'Was Käufer zu jedem Preis haben wollen.','Angebot':'Was Verkäufer zu jedem Preis hergeben.','Elastizität':'Wie stark eine Menge auf Änderungen reagiert.','Steuerlast':'Wer eine Abgabe am Ende wirklich trägt.','Höchstpreis':'Mehr darf eine Ware nicht kosten.','Freihandel':'Waren gehen ohne Zoll über die Grenze.'},
        ('VWL',-10):{'Knappheit':'Es gibt weniger, als alle gern hätten.','Anreiz':'Etwas, das Menschen zum Handeln bringt.','Tausch':'Beide geben etwas her und gewinnen dabei.','Grenznutzen':'Was die nächste Einheit noch bringt.','Isoquante':'Alle Mischungen mit derselben Ausbringung.','Monopol':'Ein einziger Verkäufer beherrscht den Markt.'},
        ('BWL',-1):{'Bilanz':'Vermögen und Kapital an einem Stichtag.','Umsatz':'Preis mal verkaufte Stückzahl.','Gewinn':'Was nach allen Kosten übrig bleibt.','Fixkosten':'Sie fallen auch ohne Produktion an.','Inventur':'Alles im Lager wird gezählt und bewertet.'},
        ('Chemie',-2):{'Atom':'Kleinster Baustein eines Elements.','Molekül':'Mehrere verbundene Teilchen bilden es.','Ion':'Geladenes Teilchen in einer Lösung.','Säure':'Sie gibt Protonen an andere ab.','Lauge':'Sie färbt Lackmus kräftig blau.'}}
    def ausgabe(f, n):
        return (f'## Zusammenfassung\n### Grundlagen {f}\n'+'Ein Satz über den Stoff, den man hier wirklich braucht. '*12+'\n\n```json\n'+json.dumps({'schlagzeile':f, 'todo':[],
            'termine':[{'art':'Test','datum':tag(5),'zeit':'10:00','titel':'VO-Prüfung'}] if f == 'VWL' else [], 'begriffe':[{'begriff':b,'definition':d} for b, d in begriffe[f, n].items()]})+'\n```')
    stelle = 'heft-'+'a'*64
    karte = lambda f, b, **k: {'f':f, 'b':b, 'd':'Definition.', 'datum':tag(-20), **k}
    gestern = int((time.time()-86400)*1000)
    dateien = {**{f'faecher/{f}.json':json.dumps({'dateien':[{'datei':'VO.pdf','art':'folien','text':'Text der Folien.'}]}) for f in ('VWL','BWL','Chemie')},
        **{f'lernseiten/{f}/{tag(n)}.md':ausgabe(f, n) for f, n in begriffe}, 'profil.json':json.dumps({'pstest':{}, 'fertig':{'Chemie':tag(-1)}}),
        'karten.json':json.dumps({'karten':{'VWL|?wo greift er?':karte('VWL','Wo greift er?',art='frage',d='Unter **dem** Gleichgewicht.',datum=tag(-3),box=1,faellig=tag(0),t=gestern), 'BWL|umsatz':karte('BWL','Umsatz',box=2,faellig=tag(-1),t=gestern),
            'BWL|gewinn':karte('BWL','Gewinn',box=3,faellig=tag(5),t=gestern), 'Chemie|atom':karte('Chemie','Atom',box=2,faellig=tag(-4),t=gestern)}, 'gelesen':{}}),
        'lernstellen.json':json.dumps({stelle:{'id':stelle,'art':'heft','fach':'VWL','tag':tag(-3),'seite':2,'frage':'Wer trägt die Steuer?','antwort':'Die weniger bewegliche Seite.','erklaerung':'Sie kann nicht ausweichen.','faellig':tag(0),'zeit':1}})}
    s = neu()
    s.goto(url+'/app')
    s.evaluate("""async dateien=>{const post=(p,b,method='POST')=>fetch('/api/'+p,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'ueben-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        for(const [p,text] of Object.entries(dateien)) await post('gh/repos/lernhelfer/konto/contents/'+p,{content:btoa(String.fromCharCode(...new TextEncoder().encode(text)))},'PUT')}""", dateien)
    kekse = s.context.cookies()
    gesichert.clear()
    oben = lambda s: s.locator('#karten .stapel > .karte:not(.geht)')
    knopf = lambda s, name: s.locator('#karten').get_by_role('button', name=name, exact=True)
    haupt = lambda s: s.locator('main .knopf.voll:visible').all_inner_texts()
    an = lambda s: s.locator('#karten .striche path[data-an]').count()
    def oeffnen(s, weg='karten'):
        s.goto(url+'/app#/'+weg)
        s.reload()
    def umdrehen(s):
        oben(s).click()
        s.wait_for_timeout(260)  # ein Doppeltipp ist noch kein Urteil
    def urteil(s, gewusst=True):
        vorn = oben(s).locator('.begriff').inner_text()
        umdrehen(s)
        knopf(s, 'Gewusst' if gewusst else 'Nochmal').click()
        return vorn
    def liegt(s, pfad='karten.json'):
        s.evaluate("async () => { if (KARTEN) await kartenSichern(); await nacheinander(async () => {}); }")  # auch was schon unterwegs ist
        return s.evaluate("p => gh(p).then(JSON.parse)", pfad)
    def foto(s, name):
        for dunkel in (False, True) if bilder else ():
            s.evaluate("d => { localStorage.setItem('thema', d ? 'dunkel' : 'hell'); aussehen(); }", dunkel)
            s.wait_for_timeout(300)
            s.screenshot(path=str(Path(bilder)/f'ueben-{name}{"-dunkel" if dunkel else ""}.png'))
        assert s.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), name

    # Die erste Karte liegt schon da, ohne Auswahl davor. Was dran ist, kommt vor Neuem, das Fach mit der Prüfung zuerst, ein geschafftes gar nicht
    oeffnen(s)
    expect(oben(s)).to_contain_text('Wo greift er?')
    expect(s.locator('.ue-stand')).to_contain_text('10 Karten, etwa 3 Minuten')
    assert haupt(s) == ['Umdrehen']
    expect(knopf(s, 'Umdrehen')).to_have_attribute('aria-description', 'Karteikarte Wo greift er?. Tippen zum Umdrehen.')  # wer nur hört, erfährt den Begriff vor der Antwort
    expect(knopf(s, 'Gewusst')).to_have_count(0)  # wer die Antwort nicht gesehen hat, urteilt nicht
    expect(s.locator('.ue-quelle')).to_be_hidden()
    foto(s, 'karte')
    s.wait_for_timeout(300)
    assert not gesichert and s.evaluate('KARTEN_UHR === null')  # nur anschauen ist kein Üben
    assert s.evaluate("(() => { const b = document.querySelector('.stapel-buehne').buehne; b.umdrehen(); return b.urteil(true); })()") is False
    expect(s.locator('.ue-quelle a')).to_have_attribute('href', f'#/VWL/{tag(-3)}')
    expect(oben(s).locator('.worum')).to_have_text('Wo greift er?')  # hinten steht noch, wonach gefragt war
    expect(knopf(s, 'Gewusst')).to_have_attribute('aria-description', 'Wo greift er?: Unter dem Gleichgewicht.')
    foto(s, 'um')
    # „Stimmt nicht“ steht erst auf der Rückseite, schickt die Karte mit und verlangt keinen Text; danach liegt sie noch da
    falsch = s.locator('#karten .stimmt-nicht')
    falsch.click()
    expect(s.locator('#meldung')).to_contain_text('Die KI kann sich irren.')
    expect(s.locator('#meldung button[name=knopf]')).to_be_focused()  # nicht das Textfeld: Am Handy ginge sonst die Tastatur auf
    s.locator('#meldung button[name=knopf]').click()
    expect(s.locator('#meldung')).to_contain_text('Danke!')
    s.locator('#meldung').get_by_role('button', name='Schließen').click()
    with sqlite3.connect(Path(os.environ['BETA_DATEN'])/'lernhelfer.db') as db:
        assert db.execute('select meldung, text from fehler').fetchall() == [('Stimmt nicht · Karte: „Wo greift er?: Unter dem Gleichgewicht.“', '')]
    db.close()
    s.wait_for_timeout(260)
    knopf(s, 'Nochmal').click()
    s.evaluate("document.querySelector('#karten .karten-aktionen .knopf').click()")  # ein Doppeltipp zeigt nicht schon die nächste Antwort
    expect(knopf(s, 'Umdrehen')).to_be_visible()
    expect(falsch).to_be_hidden()
    assert s.evaluate('STAPEL.liste.length') == 10
    folge = [urteil(s), urteil(s, False), *[urteil(s) for _ in range(7)]]
    assert folge == ['Wer trägt die Steuer?', 'Umsatz', *begriffe['VWL',-3], 'Bilanz'], folge
    assert an(s) == 8
    # Was nicht saß, kommt in diesem Päckchen einmal wieder. Beim zweiten Mal ist es morgen dran, niemand hängt daran fest
    assert [urteil(s, False), urteil(s)] == ['Wo greift er?', 'Umsatz']
    s.evaluate("document.querySelector('#karten .karten-aktionen .knopf').click()")  # der zweite Tipp eines Doppeltipps überspringt das Ende nicht
    expect(s.locator('#karten .ende')).to_contain_text('Geschafft')
    expect(s.locator('#karten .ende')).to_contain_text('9 von 10 gewusst. Der Rest kommt morgen wieder.')
    assert an(s) == 9 and haupt(s) == ['8 weitere'], (an(s), haupt(s))
    foto(s, 'geschafft')
    k = liegt(s)
    was = lambda id: [k['karten'][id].get(x) for x in ('box','faellig','gut')]
    assert [was('VWL|?wo greift er?'), was('BWL|umsatz'), was('VWL|nachfrage')] == [[1,tag(1),False], [1,tag(1),True], [1,tag(1),True]], k
    assert [k['neu']['n'], k['wdh']['n']] == [7,2] and was('Chemie|atom')[0] == 2, k
    st = liegt(s, 'lernstellen.json')[stelle]
    assert [st['box'], st['faellig'], st['gut']] == [2,tag(3),True], st
    # Tastatur, und eine Antwort zählt für die Lern-Serie. Zweimal nicht gewusst gilt nicht als gewusst, auch wenn die Karte erst morgen wiederkommt
    s.wait_for_timeout(320)
    knopf(s, '8 weitere').click()
    expect(knopf(s, 'Umdrehen')).to_be_focused()
    erste = oben(s).locator('.begriff').inner_text()
    assert erste in begriffe['VWL',-10], erste
    for _ in range(3):  # gehalten: dreht um, urteilt aber nicht
        s.wait_for_timeout(320)
        s.keyboard.down('Enter')
    s.keyboard.up('Enter')
    assert s.evaluate("[STAPEL.liste.length, !!document.querySelector('#karten .karte.um')]") == [8,True]
    oben(s).click()
    s.evaluate('document.activeElement.blur(); STAPEL = null; kartenZeigen()')
    expect(knopf(s, 'Umdrehen')).to_be_visible()
    for runde, taste in enumerate(['1', '2', *['ArrowRight']*6, 'ArrowLeft']):
        s.keyboard.press('2')  # vor dem Umdrehen: nichts
        assert an(s) == max(0, runde-1), runde
        s.keyboard.press(' ')
        expect(knopf(s, 'Gewusst')).to_be_visible()
        s.wait_for_timeout(260)
        s.keyboard.press(taste)
    expect(s.locator('#karten .ende')).to_contain_text('7 von 8 gewusst.')
    assert haupt(s) == ['Zu deinen Vorlesungen'], haupt(s)
    k = liegt(s)
    assert was(f'VWL|{erste.lower()}') == [1,tag(1),False], k
    assert s.evaluate("([a, b]) => [zuletztGewusst('VWL', a), zuletztGewusst('VWL', b), zuletztGewusst('BWL', 'Umsatz'), zuletztGewusst('Chemie', 'Ion')]", [erste, 'Nachfrage']) == [False,True,True,False]
    # Karten zählen für die Lern-Serie. Gemeldet wird gesammelt, beim Weglegen des Handys sofort
    s.evaluate("() => { Object.defineProperty(document, 'visibilityState', { value:'hidden', configurable:true }); document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; }")
    expect(s.locator('.b-zettel')).to_contain_text('Tag geschafft')
    # Beginnt auf ihm ein Wischen, meldet das Handy nur den Anfang. Er geht trotzdem von selbst weg
    s.evaluate("() => { const z = document.querySelector('.b-zettel'), o = { pointerType:'touch', pointerId:5 }; z.dispatchEvent(new PointerEvent('pointerenter', o)); z.dispatchEvent(new PointerEvent('pointercancel', o)); }")
    expect(s.locator('.b-zettel')).to_have_count(0, timeout=9000)
    s.context.close()

    # Auf einem anderen Gerät: nichts mehr dran. Das Lexikon weiß, was im Stapel saß, und sagt es ihm zurück
    a = neu(kekse, viewport={'width':1260,'height':910})
    oeffnen(a)
    expect(a.locator('#karten .ende')).to_contain_text('Für heute liegt nichts da')
    assert haupt(a) == ['Zehn Begriffe auf Zeit'], haupt(a)
    oeffnen(a, f'BWL/{tag(-1)}')
    lexikon = a.locator('#teil-lexikon')
    lexikon.locator('> summary').click()
    expect(lexikon.locator('.fortschritt')).to_have_text('5 von 5 gewusst')
    drin = lambda name: lexikon.get_by_role('button', name=name, exact=True)
    expect(lexikon.locator('.ende')).to_contain_text('Alle 5 gewusst.')
    a.wait_for_timeout(320)
    drin('Von vorn').click()
    a.wait_for_timeout(320)
    vorn = lexikon.locator('.karte:not(.geht) .begriff').inner_text()
    # Vor ihrem Tag gewusst: Der Plan bleibt. Und je Tag kommt nur so viel, dass kein Berg entsteht
    assert a.evaluate("begriffAntwort('BWL', 'Gewinn', true).then(() => [KARTEN.karten['BWL|gewinn'].box, KARTEN.karten['BWL|gewinn'].faellig])") == [3,tag(5)]
    assert a.evaluate("""async () => { await nachladen('pruefung'); const alt = KARTEN; KARTEN = { karten: Object.fromEntries(Array.from({ length: 200 }, (_, i) => ['BWL|' + i, { f: 'BWL', b: String(i), d: 'x', datum: HEUTE, box: i % 2, faellig: i % 2 ? HEUTE : null }])), neu: { datum: HEUTE, n: 15 } };
        const n = () => [0, 1].map(b => stapelRest().filter(x => x.k.box === b).length), ohne = n(); UE.fach = 'BWL'; const mit = n(); UE.fach = ''; KARTEN = alt; return [ohne, mit]; }""") == [[5,80],[100,100]]
    drin('Umdrehen').click()
    assert lexikon.locator('.knopf.voll').count() == 0  # der Hauptknopf der Ausgabe steht woanders
    a.wait_for_timeout(260)
    drin('Nochmal').click()
    expect(lexikon.locator('.fortschritt')).to_have_text('4 von 5 gewusst')
    a.goto(url+'/app#/karten')
    expect(oben(a)).to_contain_text(vorn)
    assert knopf(a, 'Gewusst').count() == 0
    # Falsch angetippt, irgendwo in der App: liegt heute noch einmal da
    a.goto(url+f'/app#/VWL/{tag(-10)}')
    a.get_by_role('button', name='Diese Vorlesung üben').click()
    a.get_by_role('button', name='Keine Ahnung').click()
    wort = a.locator('.bl-loesung strong').inner_text().removeprefix('Richtig ist: ')
    expect(a.locator('.bl-training')).to_contain_text('Kommt morgen wieder.')
    k = liegt(a)
    assert was(f'VWL|{wort.lower()}') == [1,tag(0),False], (wort, k)


    # Nur ein Fach: gilt überall, ohne Tagesgrenze, auch für ein geschafftes. Danach die Woche, und der Export nimmt, was gewählt ist
    a.goto(url+'/app#/karten')
    wahl = lambda name: a.locator(f'#karten select[name={name}]')
    expect(wahl('woche')).to_have_count(0)
    wahl('fach').select_option('VWL')
    expect(wahl('fach')).to_be_focused()
    assert wahl('woche').locator('option').count() == 3  # alle, und die zwei Wochen mit Karten
    a.locator('#karten summary').filter(has_text='Für Anki und Quizlet').click()
    with a.expect_download() as d:
        knopf(a, 'Für Anki herunterladen').click()
    anki = Path(d.value.path()).read_text(encoding='utf-8')
    assert d.value.suggested_filename == 'Lernhelfer Karteikarten VWL.txt' and anki.startswith('#separator:tab\n') and 'Freihandel\tWaren gehen ohne Zoll über die Grenze.\tVWL' in anki and 'Bilanz' not in anki, anki
    wahl('fach').select_option('Chemie')
    expect(oben(a)).to_contain_text('Atom')
    expect(a.locator('.ue-stand')).to_contain_text('5 Karten')
    # Kommt gerade eine Klausur zurück und legt Karten in den Stapel, geht das Päckchen weiter, das daliegt. Wie viele sitzen, zählt es beim Aufklappen neu
    a.evaluate('STAPEL = null')
    umdrehen(a)
    knopf(a, 'Gewusst').click()
    expect(a.locator('.ue-stand')).to_contain_text('Noch 4 Karten')
    a.locator('#karten summary').filter(has_text='Für Anki und Quizlet').click()
    expect(a.locator('#karten details[open]')).to_contain_text('5 Karten, eine sitzt schon.')
    assert liegt(a)['karten']['Chemie|atom']['box'] == 3
    # Kommt eine Antwort nicht beim Server an, bleibt sie hier, sagt das einmal und geht von selbst hinaus, sobald es wieder geht
    weg = lambda r: r.abort() if r.request.method == 'PUT' else r.fallback()
    a.route('**/contents/karten.json', weg)
    umdrehen(a)
    knopf(a, 'Gewusst').click()
    assert a.evaluate('kartenSichern()') is False and a.evaluate('KARTEN_UHR !== null')
    expect(a.locator('#status')).to_contain_text('Deine Antworten kommen nach, sobald es wieder geht.')
    a.evaluate("status('')")
    assert a.evaluate('kartenSichern()') is False
    expect(a.locator('#status')).to_have_text('')
    a.unroute('**/contents/karten.json', weg)
    a.evaluate("dispatchEvent(new Event('online'))")
    expect(a.locator('#status')).to_contain_text('Deine Antworten sind gespeichert.')
    assert a.evaluate('KARTEN_UHR') is None and sum(k['f'] == 'Chemie' and k['box'] > 0 for k in a.evaluate("gh('karten.json').then(JSON.parse)")['karten'].values()) == 2
    # Eine Klausuraufgabe hat keine Vorlesung zum Nachlesen. Vorgelesen wird die Karte mit Bruchstrich, und nichts Langes ragt hinaus
    assert a.evaluate("""() => { const f = 'Wirtschaftswissenschaftliches Rechnungswesen und Controllinggrundlagen', b = document.body.appendChild(el('div', { class: 'karten-seite', style: 'width: 280px; font-size: 200%' }));
        const k = karteKnopf({ f, b: 'Kehrwert', d: 'Das ist 1/x, ein Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen.' }, el('span', { class: 'pille' }, f)); b.append(k); k.click();
        const breit = q => { const x = k.querySelector(q); return x.scrollWidth > x.parentElement.clientWidth || x.offsetLeft + x.offsetWidth > x.parentElement.clientWidth; };
        const r = [k.getAttribute('aria-label').startsWith('Kehrwert: Das ist 1/x,'), breit('.definition'), k.querySelector('.pille').offsetWidth <= 252]; b.remove(); return r; }""") == [True,False,True]
    a.evaluate("kartenDazu([{ f:'Chemie', frage:'Was ist ein Mol?', antwort:'Eine Menge.', datum:HEUTE, gewusst:false }]).then(() => kartenZeigen())")
    expect(oben(a)).to_contain_text('Was ist ein Mol?')
    expect(a.locator('.ue-quelle')).to_have_text('')
    umdrehen(a)
    knopf(a, 'Gewusst').click()

    # Mit der Maus gezogen und losgelassen: Die Karte gleitet zurück und dreht sich dabei nicht um
    umdrehen(a)
    ort = oben(a).bounding_box()
    a.mouse.move(ort['x']+200, ort['y']+100)
    a.mouse.down()
    a.mouse.move(ort['x']+240, ort['y']+100, steps=6)
    assert oben(a).evaluate("e => parseFloat(getComputedStyle(e).translate)") == 40
    a.wait_for_timeout(120)
    a.mouse.up()
    expect(oben(a)).to_have_class('karte um')
    expect(knopf(a, 'Gewusst')).to_be_visible()

    # Wischen mit dem Finger: erst nach dem Umdrehen, rechts gewusst, links nochmal; kurz und langsam oder längs ist kein Urteil
    h = neu(kekse, has_touch=True, is_mobile=True, reduced_motion='no-preference')
    oeffnen(h)
    h.locator('#karten select[name=fach]').select_option('Chemie')
    finger = h.context.new_cdp_session(h)
    def wischen(dx, dy=0, pause=8, schritte=12):
        b = oben(h).bounding_box()
        x, y = b['x']+b['width']/2, b['y']+110
        finger.send('Input.dispatchTouchEvent', {'type':'touchStart', 'touchPoints':[{'x':x, 'y':y}]})
        for i in range(1, schritte+1):
            h.wait_for_timeout(pause)
            finger.send('Input.dispatchTouchEvent', {'type':'touchMove', 'touchPoints':[{'x':x+dx*i/schritte, 'y':y+dy*i/schritte}]})
        if bilder and abs(dx) > 100: h.screenshot(path=str(Path(bilder)/f'ueben-wisch-{dx}.png'))
        finger.send('Input.dispatchTouchEvent', {'type':'touchEnd', 'touchPoints':[]})
        h.wait_for_timeout(500)
    expect(h.locator('.ue-stand')).to_contain_text('4 Karten')
    wischen(130)
    expect(knopf(h, 'Umdrehen')).to_be_visible()
    umdrehen(h)
    wischen(40, pause=40)
    wischen(0, 60)
    expect(knopf(h, 'Gewusst')).to_be_visible()
    assert an(h) == 0 and oben(h).evaluate("e => getComputedStyle(e).translate") == 'none'
    wischen(130)
    assert an(h) == 1
    expect(knopf(h, 'Umdrehen')).to_be_visible()  # der Wisch hat die nächste Karte nicht gleich mit umgedreht
    umdrehen(h)
    wischen(-130)
    assert an(h) == 1 and h.evaluate('STAPEL.liste.length') == 3
    # Ein zweiter Finger reißt die gezogene Karte nicht mit
    umdrehen(h)
    b = oben(h).bounding_box()
    x, y = b['x']+b['width']/2, b['y']+120
    punkte = lambda art, *xs: finger.send('Input.dispatchTouchEvent', {'type':art, 'touchPoints':[{'x':p, 'y':y, 'id':i} for i, p in enumerate(xs)]})
    punkte('touchStart', x-60)
    for i in range(1, 9):
        punkte('touchMove', x-60+i*5)
        h.wait_for_timeout(30)
    punkte('touchStart', x-20, x+110)
    punkte('touchMove', x-20, x+112)
    assert oben(h).evaluate("e => parseFloat(getComputedStyle(e).translate)") == 40
    punkte('touchEnd')
    h.wait_for_timeout(500)
    # Zwei Finger vergrößern die umgedrehte Karte, sie urteilen nicht
    finger.send('Input.dispatchTouchEvent', {'type':'touchStart', 'touchPoints':[{'x':x-20, 'y':y, 'id':0}]})
    for i in range(0, 13):
        finger.send('Input.dispatchTouchEvent', {'type':'touchMove' if i else 'touchStart', 'touchPoints':[{'x':x-20-i*10, 'y':y, 'id':0},{'x':x+20+i*10, 'y':y, 'id':1}]})
        h.wait_for_timeout(16)
    finger.send('Input.dispatchTouchEvent', {'type':'touchEnd', 'touchPoints':[]})
    h.wait_for_timeout(300)
    assert h.evaluate("[STAPEL.liste.length, !!document.querySelector('#karten .karte.um:not(.geht)'), visualViewport.scale > 1.2]") == [3,True,True]
    finger.send('Emulation.setPageScaleFactor', {'pageScaleFactor':1})
    # Wer die Karte noch einmal umdreht, kann sie trotzdem wegwischen
    oben(h).click()
    assert oben(h).evaluate("e => getComputedStyle(e).touchAction") == 'pan-y pinch-zoom'
    wischen(-130)
    assert h.evaluate("[STAPEL.liste.length, !!document.querySelector('#karten .karte.um:not(.geht)')]") == [3,False]
    umdrehen(h)
    # Nach einer hohen Karte liegt die nächste im Bild, nicht über dem Rand, und die alte fliegt los, wo sie lag
    assert h.evaluate("""async () => { const box = document.querySelector('#karten .stapel-buehne'), k = document.querySelector('#karten .karte.um:not(.geht)'); k.querySelector('.innen').style.minHeight = '1200px';
        box.querySelector('.karten-aktionen').scrollIntoView({ block: 'end' }); const lag = k.getBoundingClientRect().top; box.buehne.urteil(false);
        const r = [lag < -100, box.getBoundingClientRect().top >= 0, Math.abs(k.offsetTop + box.getBoundingClientRect().top - lag) < 2], z = k.getAnimations().find(x => x.effect.getKeyframes().some(y => 'zIndex' in y));
        for (const t of [130, 165]) { z.currentTime = t; r.push(getComputedStyle(k).zIndex); } return r; }""") == [True,True,True,'3','0']
    h.wait_for_timeout(500)
    # Die alte Karte fliegt, die neue ist sofort dran. Wer weniger Bewegung will, sieht nur ein Überblenden
    flug = """() => { const b = document.querySelector('.stapel-buehne').buehne; b.umdrehen(); return new Promise(f => setTimeout(() => { b.urteil(true); b.umdrehen();
        f([document.querySelector('.geht').getAnimations().some(x => x.effect.getKeyframes().some(y => 'translate' in y)), [...document.querySelectorAll('#karten .karten-aktionen .knopf')].map(x => x.textContent)]); }, 260)); }"""
    assert h.evaluate(flug) == [True, ['Nochmal','Gewusst']]
    assert h.evaluate("""async () => { const warte = ms => new Promise(f => setTimeout(f, ms)), breit = []; packen(STAPEL.liste.slice(0, 1)); await kartenZeigen();
        const b = document.querySelector('.stapel-buehne').buehne; b.umdrehen(); await warte(260); b.urteil(true);
        for (let i = 0; i < 6; i++) { await warte(40); breit.push(document.documentElement.scrollWidth - innerWidth); } return Math.max(...breit); }""") <= 0  # auch die letzte Karte macht die Seite nicht breiter
    h.emulate_media(reduced_motion='reduce')
    h.wait_for_timeout(500)
    h.evaluate('kartenZeigen(STAPEL = null)')
    expect(knopf(h, 'Umdrehen')).to_be_visible()
    assert h.evaluate(flug)[0] is False
    h.context.close()

    # Auf Zeit: Die Uhr läuft ab dem ersten Tipp, ein Fehler kostet fünf Sekunden und legt den Begriff in den Stapel
    a.goto(url+'/app#/')
    a.goto(url+'/app#/karten')
    wahl('fach').select_option('VWL')
    a.locator('#karten').get_by_role('link', name='Auf Zeit').click()
    expect(a.locator('#karten h1')).to_have_text('Auf Zeit')
    expect(a.locator('#karten .ausgabe-kopf')).to_contain_text('Nur VWL')
    loesung = {d: b for (f, _), l in begriffe.items() for b, d in l.items()}
    satz, uhr = a.locator('.zeit-satz'), a.locator('.zeit-uhr')
    a.wait_for_timeout(320)
    expect(a.locator('.ue-stand')).to_contain_text('Die Uhr startet beim ersten Tipp')
    expect(uhr).to_have_count(0)
    richtig = loesung[satz.inner_text()]
    foto(a, 'zeit')
    daneben = a.locator('.zeit-wahl .knopf').filter(has_not_text=richtig).first
    daneben.click()
    expect(daneben).to_have_attribute('aria-disabled', 'true')
    daneben.evaluate('e => e.click()')  # noch einmal dasselbe kostet nichts
    a.wait_for_timeout(150)
    assert 5 <= float(uhr.inner_text().replace(',', '.')) < 9, uhr.inner_text()
    for i in range(10):
        wort = loesung[satz.inner_text()]
        texte = a.locator('.zeit-wahl .knopf').all_inner_texts()
        a.keyboard.press(str(texte.index(wort)+1)) if i % 2 else a.locator('.zeit-wahl .knopf').nth(texte.index(wort)).click()
        a.evaluate("document.querySelectorAll('#karten :is(.zeit-wahl, .karten-aktionen) .knopf').forEach(k => k.click())")  # der zweite Tipp eines Doppeltipps trifft weder die nächste Frage noch „Noch einmal“
        if i < 9: expect(a.locator('.zeit-wahl [aria-disabled]')).to_have_count(0)
        a.wait_for_timeout(310)
    expect(a.locator('#karten .ende')).to_contain_text('Deine erste Bestzeit.')
    expect(a.locator('#karten .ende')).to_contain_text('Liegt jetzt in deinem Stapel: '+richtig)
    assert a.url.endswith('#/karten/zeit')
    foto(a, 'zeit-ende')
    k = liegt(a)
    assert was(f'VWL|{richtig.lower()}') == [1,tag(0),False], (richtig, k)
    knopf(a, 'Noch einmal').click()
    expect(a.locator('.zeit-wahl .knopf').first).to_be_focused()
    a.locator('#karten .zurueck').click()
    expect(oben(a)).to_be_visible()
    assert a.evaluate("b => STAPEL.liste.some(x => x.k.b === b)", richtig)

    # Laut erklären, die Schnittstelle nachgestellt: sprechen, nachfragen, Rückmeldung. Ein offenes Gespräch übersteht das Neuladen
    fragen = ['Was macht die Menge, wenn der Preis steigt?', 'Und bei Insulin?', 'Woran sieht man das?']
    lauf, gesendet = {'verlauf':[], 'weg':False, 'vorbei':False}, []
    def methode(route):
        b = route.request.post_data_json
        gesendet.append(b)
        weg, lauf['weg'] = lauf['weg'], False
        if lauf['vorbei'] or not (b.get('start') or b.get('abbruch') or b.get('lauf') == 7): return route.fulfill(status=410, json={'error':{'message':'Diese Übung ist abgelaufen. Fang einfach neu an.'}})
        if b.get('start'): lauf['verlauf'] = [{'frage':fragen[0]}]
        elif b.get('frage') and b['frage'] != lauf['verlauf'][-1]['frage']: pass  # wie der Server: gehört zu einer früheren Frage, zählt nicht noch einmal
        elif b.get('schritt'):
            if lauf['verlauf'][-1].get('antwort'): return route.fulfill(status=409, json={'error':{'message':'Die Frage ist schon beantwortet.'}})
            lauf['verlauf'][-1]['antwort'] = b['antwort']
            if len(lauf['verlauf']) < 3: lauf['verlauf'].append({'frage':fragen[len(lauf['verlauf'])]})
            if weg: return route.abort()  # die Antwort kam an, die Nachfrage nicht zurück
        else:
            if b.get('antwort'): lauf['verlauf'][-1]['antwort'] = b['antwort']
            return route.fulfill(json={'ergebnis':{'fach':'VWL','teil':'Grundlagen VWL','fazit':'Das Wichtigste saß.','ernsthaft':True,'verlauf':[x for x in lauf['verlauf'] if x.get('antwort')],'lesen':'Zum **Nachlesen**.',
                'punkte':[{'begriff':'Preis','kern':'Steigt er, sinkt die Menge.','stand':'ok','rueck':''},{'begriff':'Insulin','kern':'Die Menge bleibt fast gleich.','stand':'fehlt','rueck':'Kam nicht vor.'}]}})
        route.fulfill(json={'methode':{'methode':'sprechen','start':7,'fach':'VWL','teil':'Grundlagen VWL','phase':'frage','aufgabe':{'verlauf':lauf['verlauf'],'woerter':[['Preis'],['Menge','Mengen'],['Insulin']],'abgedeckt':[1] if len(lauf['verlauf']) > 1 else []}}})
    a.context.add_init_script("""window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { this.t = setTimeout(() => this.onresult({ results: [[{ transcript: 'Steigt der Preis, dann kaufen alle weniger davon' }]] }), 30); } stop() { clearTimeout(this.t); } }""")
    a.route('**/api/arena/methode', methode)
    oeffnen(a, 'karten/laut')
    expect(a.locator('#karten select option').nth(1)).to_have_text(re.compile('Grundlagen'))
    assert haupt(a) == ['Los'] and 'Chemie' not in a.locator('#karten select').inner_html()
    knopf(a, 'Los').click()
    frage, feld = a.locator('.laut-frage'), a.locator('#laut-antwort')
    expect(frage).to_have_text('Was macht die Menge, wenn der Preis steigt?')
    assert haupt(a) == ['Laut antworten'], haupt(a)  # erst reden, dann abschicken
    knopf(a, 'Laut antworten').click()
    expect(feld).to_have_value('Steigt der Preis, dann kaufen alle weniger davon')
    expect(a.locator('.kerne li').first).to_have_text('Preis')
    knopf(a, 'Zuhören beenden').click()
    assert haupt(a) == ['Antwort abschicken'], haupt(a)
    foto(a, 'laut')
    a.reload()
    expect(feld).to_have_value('Steigt der Preis, dann kaufen alle weniger davon')
    knopf(a, 'Antwort abschicken').click()
    expect(frage).to_have_text('Und bei Insulin?')
    expect(frage).to_be_focused()
    expect(feld).to_have_value('')
    expect(a.locator('.kerne li[data-art=ok]')).to_have_text('Preis')
    feld.fill('Kurz.')
    knopf(a, 'Antwort abschicken').click()
    expect(a.locator('#status')).to_contain_text('Erklär noch ein bisschen mehr')
    # Reißt die Verbindung ab, steht die Antwort noch da. Beim zweiten Mal zählt sie nicht für die nächste Frage, auch nicht nach der letzten
    for weiter in (fragen[2], None):
        feld.fill('Bei Insulin bleibt die Menge fast gleich, weil es niemand weglassen kann.')
        lauf['weg'] = True
        knopf(a, 'Antwort abschicken').click()
        expect(knopf(a, 'Antwort abschicken')).to_be_visible()
        expect(feld).to_have_value(re.compile('^Bei Insulin'))
        knopf(a, 'Antwort abschicken').click()
        if weiter:
            expect(frage).to_have_text(weiter)
            expect(feld).to_have_value('')
            assert 'antwort' not in lauf['verlauf'][-1], lauf
    expect(a.locator('.laut-fazit')).to_contain_text('1 von 2 Kernpunkten erklärt. Das Wichtigste saß.')
    assert gesendet[-1] == {'lauf':7}, gesendet[-3:]
    expect(a.locator('#status')).to_have_text('')  # die Meldung von vorhin ist erledigt
    foto(a, 'laut-ende')
    knopf(a, 'Noch ein Abschnitt').click()
    knopf(a, 'Los').click()
    expect(frage).to_be_visible()
    # Nach drei Stunden ist das Gespräch am Server vorbei: Was du gesagt hast, bleibt trotzdem stehen
    feld.fill('Das ist meine lange Antwort, die nicht verschwinden darf.')
    lauf['vorbei'] = True
    knopf(a, 'Antwort abschicken').click()
    expect(a.locator('#status')).to_contain_text('Fang einfach neu an.')
    expect(feld).to_have_value(re.compile('^Das ist meine lange Antwort'))
    a.once('dialog', lambda d: d.accept())
    knopf(a, 'Anderer Abschnitt').click()
    expect(knopf(a, 'Los')).to_be_visible()

    # Base: keine Sperrseite. Auf Zeit und Laut erklären gehen, die Karteikarten nennen ihren Tarif, und gespeichert wird nichts, was der Server ablehnt
    a.evaluate("ICH.tarif = 'base'; location.hash = '#/karten'")
    expect(a.locator('#karten .ende')).to_contain_text('Zehn Begriffe auf Zeit')
    expect(a.locator('#karten .sperrkarte')).to_contain_text('Pro')
    assert haupt(a)[:1] == ['Los'], haupt(a)
    foto(a, 'base')
    gesichert.clear()
    a.locator('#karten').get_by_role('link', name='Los', exact=True).click()
    a.locator('.zeit-wahl .knopf').first.click()
    a.evaluate("begriffAntwort('BWL', 'Umsatz', true)")
    a.wait_for_timeout(200)
    assert a.evaluate("[KARTEN_UHR, merk('lex:BWL:Umsatz')]") == [None,'1'] and 'karten.json' not in gesichert, gesichert
    # Markierte Stellen liegen in jedem Tarif im Stapel. Was seit dem Packen anderswo beantwortet oder entfernt wurde, überschreibt er nicht, und nach der letzten ist Schluss
    a.goto(url+'/app#/karten')
    b, c = 'heft-'+'b'*64, 'heft-'+'c'*64
    dazu = """([id, fach]) => { BetaLernen.stand.daten[id] = { id, art:'heft', fach, tag:HEUTE, seite:1, frage:'Frage '+fach, antwort:'Antwort.', faellig:HEUTE, zeit:1 }; STAPEL = null; return kartenZeigen(); }"""
    a.evaluate(dazu, [b,'VWL'])
    a.evaluate(dazu, [c,'BWL'])
    expect(a.locator('.ue-stand')).to_contain_text('2 Karten')
    a.evaluate("([b, c]) => { const d = BetaLernen.stand.daten; d[b] = { ...d[b], box:4, gut:true, zeit:Date.now() }; d[c] = { id:c, weg:true, zeit:Date.now() }; }", [b,c])
    for _ in range(2): urteil(a)
    expect(a.locator('#karten .ende')).to_contain_text('Alle 2 gewusst.')
    assert haupt(a) == ['Zu deinen Vorlesungen'], haupt(a)
    assert a.evaluate('kartenSichern()')
    st = liegt(a, 'lernstellen.json')
    assert [st[b]['box'], st[b]['faellig'], sorted(st[c])] == [5,tag(30),['id','weg','zeit']], st
    # Ohne Netz beantwortet: Auch die Antwort auf eine markierte Stelle bleibt hier und geht hinaus, sobald es wieder da ist
    a.evaluate(dazu, [c,'BWL'])
    a.context.set_offline(True)
    urteil(a)
    assert haupt(a) == ['Zu deinen Vorlesungen'], haupt(a)  # eben beantwortet liegt sie nicht noch einmal da
    expect(a.locator('#status')).to_contain_text('Deine Antworten kommen nach')
    assert a.evaluate('kartenSichern()') is False
    a.context.set_offline(False)
    expect(a.locator('#status')).to_contain_text('Deine Antworten sind gespeichert.')
    assert liegt(a, 'lernstellen.json')[c].get('tagAntwort') == tag(0)
    # „Gespeichert“ steht erst da, wenn es für alle Antworten stimmt: nicht, solange ein Versuch noch hängt, und nicht, wenn nur der andere Speicher durchkam
    a.evaluate("""() => { const d = BetaLernen.stand; window.echte = [d.speichern, KARTEN_D.speichern]; KARTEN_OFFEN = true; KARTEN_NEU.add(d); status('');
        d.speichern = () => new Promise((_, nein) => window.scheitern = () => nein(Error('Kein Netz.'))); KARTEN_D.speichern = async () => {}; kartenSichern(); dispatchEvent(new Event('online')); }""")
    a.wait_for_timeout(100)
    assert a.evaluate("[KARTEN_OFFEN, $('status').textContent]") == [True,'']
    a.evaluate("async () => { scheitern(); await new Promise(ok => setTimeout(ok)); KARTEN_NEU.delete(BetaLernen.stand); KARTEN_NEU.add(KARTEN_D); const p = kartenSichern(); KARTEN_NEU.add(BetaLernen.stand); await p; }")
    assert a.evaluate("[KARTEN_OFFEN, $('status').textContent]") == [True,'']
    assert a.evaluate("() => { [BetaLernen.stand.speichern, KARTEN_D.speichern] = echte; return kartenSichern(); }")
    expect(a.locator('#status')).to_contain_text('Deine Antworten sind gespeichert.')
    # Eine neue Fassung der App liegt am Server: Neu geladen wird erst, wenn keine Antwort mehr hinaus muss
    a.route(url+'/app', lambda r: r.fulfill(headers={'etag':'neu'}) if r.request.method == 'HEAD' else r.continue_())
    zurueck = "offen => { window.nochDa = true; KARTEN_OFFEN = offen; document.dispatchEvent(new Event('visibilitychange')); }"
    a.evaluate(zurueck, True)
    a.wait_for_timeout(400)
    assert a.evaluate('window.nochDa') is True
    with a.expect_navigation(): a.evaluate(zurueck, False)
    a.unroute(url+'/app')
    expect(a.locator('#karten .stapel, #karten .ende').first).to_be_visible()
    a.evaluate("ICH.tarif = 'base'")
    # Auf dem anderen Gerät entfernt, hier noch beantwortet: Sie bleibt entfernt
    a.evaluate(dazu, [c,'BWL'])
    a.evaluate("""c => fetch('/api/gh/repos/lernhelfer/konto/contents/lernstellen.json').then(r => r.json()).then(j => { const d = JSON.parse(ausBase64(j.content)); d[c] = { id:c, weg:true, zeit:2 };
        return fetch('/api/gh/repos/lernhelfer/konto/contents/lernstellen.json', { method:'PUT', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ content:base64(JSON.stringify(d)), sha:j.sha }) }); }).then(r => { if (!r.ok) throw Error(r.status); })""", c)
    urteil(a)
    assert liegt(a, 'lernstellen.json')[c].get('weg') is True
    # Die letzte Stelle des gewählten Fachs entfernt: Die Auswahl steht nicht mehr da, also gilt wieder alles
    a.evaluate(dazu, [c,'BWL'])
    a.locator('#karten select[name=fach]').select_option('BWL')
    a.locator('#karten summary').filter(has_text='Deine markierten Stellen').click()
    a.locator('.bl-stelle').get_by_role('button', name='Entfernen').click()
    expect(a.locator('#karten .bl-stelle').first).to_contain_text('VWL')
    assert a.evaluate('UE.fach') == ''
    # Währenddessen woanders hin: Dort bleibt stehen, was dasteht
    a.evaluate("() => { [...document.querySelectorAll('.bl-stelle button')].find(x => x.textContent === 'Entfernen').click(); location.hash = '#/karten/laut'; }")
    a.wait_for_timeout(500)
    expect(knopf(a, 'Los')).to_be_visible()
    # Eine Adresse, die es nicht gibt, ist der Stapel
    oeffnen(a, 'karten/irgendwas')
    expect(a.locator('#karten .stapel-buehne')).to_be_visible()
    assert not fehler, fehler
    print('Üben ok')


def hoeren_pruefen(browser, url):
    """Anhören: vier Teile mit Stille dazwischen, Bezahltes geht bei einem Fehler nicht verloren, halber Ton gilt nicht, der alte Ton gilt nicht für eine neue Ausgabe.
    Antwortet die erste Stimme nicht, spricht die zweite die ganze Folge, nie nur einen Teil."""
    kontext = browser.new_context(viewport={'width':390,'height':844}, reduced_motion='reduce', service_workers='block')
    s = kontext.new_page()
    s.set_default_timeout(5000)
    fehler, ki, ton, stimmen = [], [], [], []
    lage = {'bruch':None, 'code':503, 'halb':False, 'voll':False, 'haelt':None, 'abbruch':0}
    s.on('pageerror', lambda e: fehler.append(str(e)))
    satz = lambda wer, text: {'sprecher':wer, 'text':text and '[curious] '+text, 'regie':'curious'}
    folge = {'teile':[{'titel':f'Gedanke {n}', 'turns':[satz('b', f'Teil {n}: Ein Beispiel aus dem Stoff. Überleg kurz.'), satz('a', f'Meine Antwort auf Teil {n}.'), satz('a', '')]} for n in range(1,5)]}
    def schreibt(route):
        ki.append(route.request.post_data_json)
        lage['abbruch'] -= 1
        antwort = folge if lage['abbruch'] < 0 else {'teile':folge['teile'][:3]+[{'titel':'Ende', 'turns':[{'speaker':'a', 'text':'placeholder', 'regie':'placeholder'}]}]}
        route.fulfill(content_type='text/event-stream', body='data: '+json.dumps({'choices':[{'delta':{'content':'```json\n'+json.dumps(antwort)+'\n```'},'finish_reason':'stop'}]})+'\n\ndata: [DONE]\n\n')
    def spricht(route):
        b = route.request.post_data_json
        text = b['turns'][0]['text'].replace('[curious] ', '')
        ton.append(text[:6]); stimmen.append(b['stimme'])
        if lage['bruch'] and text.startswith(lage['bruch']) and (lage['code'] != 424 or b['stimme'] == 'fish'): return route.fulfill(status=lage['code'], json={'error':{'message':'Die Stimme ist gerade weg.'}})
        los = lambda: route.fulfill(content_type='audio/pcm;rate=22050;channels=1', body=b'\x01\x00'*(22050 if not lage['halb'] else 2205)*(4 if not lage['halb'] else 1))
        lage['haelt'].append(los) if lage['haelt'] is not None else los()
    s.route('**/api/ki', schreibt)
    s.route('**/api/sprache', spricht)
    s.route('**/contents/hoeren/**', lambda r: r.fulfill(status=507, json={'message':'Speicher voll'}) if lage['voll'] and r.request.method == 'PUT' else r.continue_())
    tag = datetime.date.today().isoformat()
    ausgabe = '## Auf einen Blick\nKurz.\n\n## Zusammenfassung\n### Markt\nEin Satz.\n\n## Nächste Vorlesung\nAm Dienstag Abgabe von Blatt vier.\n\n```json\n'+json.dumps({'schlagzeile':'Eins','todo':[],'begriffe':[],'termine':[]})+'\n```'
    dateien = {'faecher/VWL.json':json.dumps({'dateien':[{'datei':'VO.pdf','art':'folien','text':'Text'}]}), 'faecher/BWL.json':json.dumps({'dateien':[{'datei':'VO.pdf','art':'folien','text':'Text'}]}),
        f'lernseiten/VWL/{tag}.md':ausgabe, f'lernseiten/BWL/{tag}.md':ausgabe}
    s.goto(url+'/app')
    s.evaluate("""async dateien=>{const post=(p,b,method='POST')=>fetch('/api/'+p,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'hoer-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        for(const [p,text] of Object.entries(dateien)) await post('gh/repos/lernhelfer/konto/contents/'+p,{content:btoa(String.fromCharCode(...new TextEncoder().encode(text)))},'PUT')}""", dateien)
    liegt = lambda f: s.evaluate("p => gh(p).then(x => x && JSON.parse(x))", f'hoeren/{f}/{tag}.json')
    knopf = lambda name: s.get_by_role('button', name=name, exact=True).locator('visible=true')
    kasten = s.locator('.hoeren')
    laenge = lambda: s.evaluate("async () => { const a = document.querySelector('.hoeren audio'); if (!a.duration) await new Promise(ok => a.onloadedmetadata = ok); return a.duration; }")
    s.goto(url+f'/app#/VWL/{tag}')
    s.reload()
    def neu_geladen():  # draußen liegt eine neue Fassung, und man kommt zur App zurück
        s.evaluate("window.nochDa = true")
        s.route('**/app', lambda r: r.fulfill(headers={'etag':'"neu"'}) if r.request.method == 'HEAD' else r.continue_())
        s.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        s.wait_for_timeout(400)
        s.wait_for_load_state()
        s.unroute('**/app')
        return not s.evaluate("window.nochDa")
    # Speichern scheitert: Das bezahlte Gespräch bleibt, beim Nochmal schreibt es niemand neu. Danach fällt eine Stimme aus: Nur ihr Teil wird nachgeholt
    lage.update(voll=True, bruch='Teil 3')
    knopf('Anhören').click()
    expect(kasten.locator('.fehlertext')).to_be_visible()
    assert len(ki) == 1 and not ton and liegt('VWL') is None, (len(ki), ton)
    assert not neu_geladen()
    assert 'Abgabe von Blatt' not in ki[0]['messages'][1]['content'], 'Termine gehören nicht in die Folge'
    lage['voll'] = False
    knopf('Nochmal versuchen').click()
    expect(kasten.locator('.fehlertext')).to_have_text('Die Stimme ist gerade weg.')
    assert len(ki) == 1 and sorted(ton) == ['Teil 1','Teil 2','Teil 3','Teil 4'], (len(ki), ton)
    assert not neu_geladen()
    ton.clear(); lage['bruch'] = None
    knopf('Nochmal versuchen').click()
    expect(kasten.locator('audio')).to_be_visible()
    assert len(ki) == 1 and ton == ['Teil 3'] and set(stimmen) == {'fish'}, (len(ki), ton, stimmen)
    assert abs(laenge() - (4*4 + 3*5)) < .1, laenge()  # vier Teile, dazwischen je fünf Sekunden zum Überlegen
    assert [x.get('teil') for x in liegt('VWL')['turns']] == ['Gedanke 1',None,'Gedanke 2',None,'Gedanke 3',None,'Gedanke 4',None]
    # Mitlesen; ausblenden und wieder zeigen lässt alles, wie es ist
    kasten.get_by_text('Zum Mitlesen').click()
    expect(kasten.locator('h3')).to_have_text(['Gedanke 1','Gedanke 2','Gedanke 3','Gedanke 4'])
    expect(kasten.locator('.quellen p').first).to_have_text('Max: Teil 1: Ein Beispiel aus dem Stoff. Überleg kurz.')
    knopf('Anhören ausblenden').click()
    expect(kasten).to_have_count(0)
    knopf('Anhören').click()
    expect(kasten.locator('.quellen[open]')).to_have_count(1)
    assert s.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    # Am nächsten Tag: Der Ton liegt im Gerät, auch bei schnellem Doppeltipp fragt niemand die KI
    s.reload()
    knopf('Anhören').dblclick()
    expect(kasten.locator('audio')).to_be_visible()
    expect(kasten.get_by_text('Zum Mitlesen')).to_be_visible()
    expect(kasten.get_by_role('button', name='Stimmt etwas nicht?')).to_be_visible()
    # Zur Ausgabe kommen Schaubilder dazu: Der Text ist derselbe, der Ton gilt weiter, auch nach dem Neuladen
    s.evaluate("bilderNach = async roh => ({ text: roh + '\\n', neu: [{ i: 99, bild: {} }] })")
    schaubilder = lambda f: s.evaluate("async ([f, t]) => { const alt = R[f].ausgaben[0].sha; await bilderSpaeter(f, t); zeichne(); return alt !== R[f].ausgaben[0].sha; }", [f, tag])
    umgezogen = lambda f: s.wait_for_function("([f, t]) => gh(`hoeren/${f}/${t}.json`).then(x => x && JSON.parse(x).sha === R[f].ausgaben[0].sha)", arg=[f, tag])
    assert schaubilder('VWL')
    umgezogen('VWL')
    expect(kasten.locator('audio')).to_be_visible()
    s.evaluate("document.querySelector('.hoeren audio').play()")
    assert not neu_geladen()  # wer im Bus zuhört und das Handy entsperrt, hört weiter
    s.evaluate("document.querySelector('.hoeren audio').pause()")
    assert neu_geladen()
    s.evaluate("bilderNach = async roh => ({ text: roh + '\\n', neu: [{ i: 99, bild: {} }] })")
    knopf('Anhören').wait_for()
    s.evaluate("async t => { await bilderSpaeter('VWL', t); await hoerenKlick('VWL', t); }", tag)  # gleich danach getippt: Der Klick wartet, bis Gespräch und Ton umgezogen sind
    expect(kasten.locator('audio')).to_be_visible()
    umgezogen('VWL')
    assert s.evaluate("() => audioDb().then(d => new Promise(ok => { const r = d.transaction('audio').objectStore('audio').count(); r.onsuccess = () => ok(r.result); }))") == 1  # der alte Eintrag ist weg, sonst flöge ein fremder Ton hinaus
    s.reload()
    knopf('Anhören').click()
    expect(kasten.locator('audio')).to_be_visible()
    expect(kasten.get_by_text('Zum Mitlesen')).to_be_visible()
    assert len(ki) == 1 and ton == ['Teil 3'], (len(ki), ton)
    # Ausgabe neu erstellt: Der alte Ton gehört nicht mehr dazu
    s.evaluate("R.VWL.ausgaben[0].sha = 'neu'; zeichne()")
    expect(kasten).to_have_count(0)
    ton.clear(); stimmen.clear(); lage.update(bruch='Teil 2', code=424)
    knopf('Anhören').click()
    expect(kasten.locator('audio')).to_be_visible()
    assert len(ki) == 2 and sorted(ton) == sorted(['Teil 1','Teil 2','Teil 3','Teil 4']*2) and stimmen == ['fish']*4+['qwen']*4, (len(ki), ton, stimmen)
    lage.update(bruch=None, code=503)
    # Eine Folge, die für die alten Stimmen geschrieben ist, wird neu geschrieben. Kommt der Ton nur halb an, gilt er nicht
    s.goto(url+f'/app#/BWL/{tag}')
    s.wait_for_function("f => location.hash.includes('BWL') && R.BWL?.ausgaben[0]?.sha", arg=None)
    s.evaluate("t => gh(`hoeren/BWL/${t}.json`, {method:'PUT', roh:false, body:{message:'x', content:base64(JSON.stringify({sha:R.BWL.ausgaben[0].sha, turns:[{teil:'Alt',sprecher:'a',text:'Genau.',ton:''}]}))}})", tag)
    s.evaluate("t => { hoerenKlick('BWL', t); hoerenKlick('BWL', t); }", tag)  # auf und gleich wieder zu: Es beginnt nichts, was man nicht sieht
    s.wait_for_timeout(300)
    assert len(ki) == 2 and not s.evaluate("t => HOER[`BWL/${t}`].laeuft", tag)
    lage['halb'] = True
    knopf('Anhören').dblclick()
    expect(kasten.locator('.fehlertext')).to_contain_text('nur halb')
    assert len(ki) == 3 and liegt('BWL')['turns'][0]['teil'] == 'Gedanke 1', len(ki)
    lage.update(halb=False, haelt=[])
    knopf('Nochmal versuchen').click()
    for _ in range(60):
        if len(lage['haelt']) == 4: break
        s.wait_for_timeout(50)
    s.evaluate("bilderNach = async roh => ({ text: roh + '\\n', neu: [{ i: 99, bild: {} }] })")
    assert schaubilder('BWL')  # mitten im Einsprechen
    umgezogen('BWL')
    for los in lage['haelt']: los()
    lage['haelt'] = None
    expect(kasten.locator('audio')).to_be_visible()
    assert len(ki) == 3
    assert s.evaluate("t => audioHolen(tonKey(`BWL/${t}`, R.BWL.ausgaben[0].sha)).then(Boolean)", tag)
    # Bricht die KI mitten im Gespräch ab, schreibt sie es von selbst noch einmal, aber nicht endlos. Der Abbruch wird nie vorgelesen
    s.evaluate("R.BWL.ausgaben[0].sha = 'neu'; zeichne()")
    ton.clear(); lage['abbruch'] = 3
    knopf('Anhören').click()
    expect(kasten.locator('.fehlertext')).to_contain_text('nicht ganz an')
    assert len(ki) == 5 and not ton, (len(ki), ton)
    knopf('Nochmal versuchen').click()
    expect(kasten.locator('audio')).to_be_visible()
    assert len(ki) == 7 and sorted(ton) == ['Teil 1','Teil 2','Teil 3','Teil 4'], (len(ki), ton)
    # Die Denkpause ist zu hören, aber viel leiser als eine Stimme, und endet ohne Knacks
    laut = s.evaluate("() => { const x = new Int16Array(denkpause(22050).buffer); return [x.length, Math.max(...x), x.at(-1)]; }")
    assert laut[0] == 5*22050 and 1000 < laut[1] < 6000 and laut[2] == 0, laut
    if os.getenv('BETA_BILDER'):
        kasten.get_by_text('Zum Mitlesen').click()
        kasten.screenshot(path=str(Path(os.environ['BETA_BILDER'])/'hoeren.png'))
    assert not fehler, fehler
    print('Anhören ok')


def vortrag_pruefen(browser, url):
    """Vortrag: Folien und Proben auf einer Seite, jede Adresse führt zu ihrem Teil. Bezahltes geht beim Speichern nicht verloren, und niemand wird aus einer anderen Seite gerissen."""
    kontext = browser.new_context(viewport={'width':390,'height':844}, reduced_motion='reduce', service_workers='block')
    s = kontext.new_page()
    s.set_default_timeout(6000)
    fehler, ki, warten = [], [], []
    lage = {'voll':False, 'kaputt':False, 'haelt':False}
    s.on('pageerror', lambda e: fehler.append(str(e)))
    s.on('dialog', lambda d: d.accept())
    analyse = {'thema':'Der Bullwhip-Effekt','sprache':'Deutsch','kriterien':[{'name':'Aufbau','punkte':8,'begruendung':'Klar.'}],'staerken':['Guter Einstieg'],'tipps':['Langsamer sprechen'],'fuellwoerter':[],'befunde':[{'zeit':'0:01','zitat':'also ähm','problem':'Füllwort','besser':'Heute','art':'fuellwort'}]}
    def antwortet(route):
        schreibt = route.request.post_data_json['messages'][0]['role'] == 'system'
        ki.append('analyse' if schreibt else 'transkript')
        text = '[0:01] Also ähm heute geht es um Lager.' if not schreibt else '{"kriterien":[' if lage['kaputt'] else '```json\n'+json.dumps(analyse).replace('Klar.','Klar \\sigma.')+'\n```'  # ein Backslash aus LaTeX macht es nicht kaputt
        los = lambda: route.fulfill(content_type='text/event-stream', body='data: '+json.dumps({'choices':[{'delta':{'content':text},'finish_reason':'stop'}]})+'\n\ndata: [DONE]\n\n')
        warten.append(los) if lage['haelt'] else los()
    s.route('**/api/ki', antwortet)
    s.route('**/contents/vortraege/**', lambda r: r.fulfill(status=507, json={'message':'Speicher voll'}) if lage['voll'] and r.request.method == 'PUT' else r.continue_())
    fertig = {'id':7,'titel':'Lieferketten','thema':'Lieferketten','status':'fertig','n':6,'dauer':5,'schluessel':'abc','fertig':int(time.time()*1000),'erstellt':int(time.time()*1000),'folien':[],'log':[],'nutzerbilder':[]}
    s.route('**/api/folien/stand*', lambda r: r.fulfill(json=fertig))
    s.goto(url+'/app')
    s.evaluate("""async()=>{const post=(p,b,m='POST')=>fetch('/api/'+p,{method:m,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'vortrag-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        await post('gh/repos/lernhelfer/konto/contents/faecher/VWL.json',{content:btoa('{"dateien":[]}')},'PUT')}""")
    ton = io.BytesIO()
    with wave.open(ton, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000)
        w.writeframes(b''.join(int(9000*math.sin(i/12)).to_bytes(2,'little',signed=True) for i in range(16000*4)))
    folien, proben = s.locator('#praesentation'), s.locator('#vortrag')
    knopf = lambda ort, name: ort.get_by_role('button', name=name, exact=True)
    def foto(name):
        assert s.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), name
        if os.getenv('BETA_BILDER'): s.screenshot(path=str(Path(os.environ['BETA_BILDER'])/f'vortrag-{name}.png'), full_page=True)
    # Eine Seite, zwei Karten, je eine Hauptsache. Alles Weitere ist zugeklappt, leere Listen stehen nicht da
    s.goto(url+'/app#/praesentation')
    s.reload()
    expect(s.locator('main h1:visible')).to_have_text(['Vortrag'])
    expect(s.locator('main h2:visible')).to_have_text(['Folien erstellen','Vortrag proben'])
    expect(s.locator('main .knopf.voll:visible')).to_have_text(['Präsentation erstellen','Video oder Aufnahme wählen'])
    expect(s.locator('#reiter nav')).to_be_hidden()
    assert s.locator(':is(#praesentation, #vortrag) :is(input:not(.sr), textarea, select)').locator('visible=true').count() == 2
    expect(folien.locator('.pr-vorlage')).to_contain_text('kann sie als Täuschung zählen')
    foto('leer')
    folien.locator('select').select_option('5')
    expect(folien.locator('.knopfreihe .meta')).to_contain_text('Fertig in etwa')
    folien.locator('input[name=thema]').fill('Lager')
    # Die alte Adresse springt zu ihrem Teil, was schon getippt ist, bleibt
    s.evaluate("location.hash = '#/vortrag'")
    expect(proben).to_be_in_viewport()
    s.wait_for_function("() => Math.abs($('vortrag').getBoundingClientRect().top) < 120 || scrollY + innerHeight >= document.documentElement.scrollHeight - 2")
    expect(folien.locator('input[name=thema]')).to_have_value('Lager')
    folien.locator('input[name=thema]').focus()  # auch beim Neuzeichnen bleibt der Cursor im Feld
    s.evaluate("zeichne()")
    assert s.evaluate("document.activeElement.name") == 'thema'
    proben.get_by_text('YouTube-Link, Titel oder Anlass angeben').click()
    proben.locator('input[name=titel]').focus()
    s.evaluate("zeichne()")
    assert s.evaluate("document.activeElement.name") == 'titel'
    warnt = lambda: s.evaluate("() => { const e = new Event('beforeunload', { cancelable: true }); dispatchEvent(e); return e.defaultPrevented; }")
    def neu_geladen():  # draußen liegt eine neue Fassung, und man kommt zur App zurück
        s.evaluate("window.nochDa = true")
        s.route('**/app', lambda r: r.fulfill(headers={'etag':'"neu"'}) if r.request.method == 'HEAD' else r.continue_())
        s.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        s.wait_for_timeout(400)
        s.wait_for_load_state()
        s.unroute('**/app')
        return not s.evaluate("window.nochDa")
    # Speichern scheitert: Das bezahlte Transkript ist trotzdem da
    lage['voll'] = True
    proben.locator('input[type=file]').set_input_files({'name':'probe.wav','mimeType':'audio/wav','buffer':ton.getvalue()})
    expect(s.locator('#vortrag .knopf.voll:visible')).to_have_text(['Transkript erstellen'])
    knopf(proben, 'Transkript erstellen').click()
    expect(proben.locator('.fehlertext:visible')).to_contain_text('Fertig, aber noch nicht gespeichert.')
    expect(proben).to_contain_text('heute geht es um Lager')
    expect(folien).to_be_hidden()
    weg = s.evaluate("location.hash.split('/')[2]")
    liegt = lambda: s.evaluate("p => gh(p).then(x => x && JSON.parse(x))", f'vortraege/{weg}.json')
    assert liegt() is None and ki == ['transkript'], ki
    assert warnt()
    s.evaluate("location.hash = '#/vortrag'")
    folien.locator('input[name=thema]').evaluate("e => { e.value = ''; }")
    assert not neu_geladen()
    expect(proben.locator('.testzeile .pille')).to_have_text('nicht gespeichert')
    proben.locator('.testzeile a').click()
    assert s.evaluate('VT.form.elements.datei.files.length') == 0  # niemand schickt dieselbe Aufnahme noch einmal
    lage['voll'] = False
    knopf(proben, 'Nochmal speichern').click()
    s.wait_for_function('() => !VT.job')
    expect(proben.locator('.fehlertext:visible')).to_have_count(0)
    assert liegt()['zeilen'] and ki == ['transkript'], ki
    assert not warnt()
    s.evaluate("id => { VT.alle[id].partnerships = ['raise awareness']; }", weg)
    assert proben.locator('form :is(input, textarea, select):visible').count() == 3  # nur die drei Fragen
    foto('reflexion')
    # Eine kaputte Antwort sagt es, eine im ```json-Zaun gilt
    def ohne():
        knopf(proben, 'Reflexion überspringen').click()
        s.get_by_role('button', name='Ohne Reflexion analysieren').click()
    lage['kaputt'] = True
    ohne()
    expect(proben.locator('.fehlertext:visible')).to_contain_text('kam unvollständig an')
    lage.update(kaputt=False, haelt=True)
    ohne()
    s.wait_for_function("() => VT.job")
    # Inzwischen woanders: Dort bleibt man, samt Cursor, und erfährt es
    s.evaluate("location.hash = '#/praesentation'")
    folien.locator('input[name=thema]').fill('Lieferketten')
    for _ in range(50):
        if warten: break
        s.wait_for_timeout(50)
    lage['haelt'] = False
    warten.pop()()
    expect(s.locator('#status')).to_contain_text('Bewertet: probe')
    assert s.evaluate("location.hash") == '#/praesentation' and s.evaluate("document.activeElement.name") == 'thema'
    expect(folien.locator('input[name=thema]')).to_have_value('Lieferketten')
    expect(proben.locator('.testzeile')).to_contain_text('Note 2')
    foto('voll')
    proben.get_by_role('link', name='probe').click()
    expect(proben.locator('.vt-note')).to_be_visible()
    assert liegt()['analyse']['punkte'] == 80 and liegt()['partnerships'] == ['raise awareness']
    expect(proben.locator('.vt-tipps')).to_have_text('Langsamer sprechen')  # auch als bloßer Text statt als Objekt
    foto('analyse')
    # Zweite Aufnahme: Wer inzwischen oben am Thema schreibt, bleibt dort
    def losgelassen():
        for _ in range(100):
            if warten: break
            s.wait_for_timeout(50)
        lage['haelt'] = False
        warten.pop()()
    s.evaluate("location.hash = '#/vortrag'")
    proben.locator('input[type=file]').set_input_files({'name':'zweite.wav','mimeType':'audio/wav','buffer':ton.getvalue()})
    lage['haelt'] = True
    s.evaluate("() => { const echt = fetch; window.fetch = async (u, o) => { const r = await echt(u, o); if (o?.method === 'PUT' && String(u).includes('vortraege')) { window.fetch = echt; throw new TypeError('weg'); } return r; }; }")  # gespeichert, aber die Antwort kommt nie an
    knopf(proben, 'Transkript erstellen').click()
    folien.locator('input[name=thema]').focus()
    losgelassen()
    zweite = proben.locator('.testzeile', has_text='zweite')
    expect(zweite.locator('.pille')).to_have_text('nicht gespeichert')
    assert s.evaluate("location.hash") == '#/vortrag' and s.evaluate("document.activeElement.name") == 'thema'
    # Läuft gerade ein anderer Vortrag, sagt es der Knopf
    lage['haelt'] = True
    s.evaluate("id => { vtBewerten(VT.alle[id], '', null, false, 'kurs', '', VT.alle[id].partnerships); }", weg)
    zweite.get_by_role('link').click()
    ohne()
    expect(proben.locator('.fehlertext:visible', has_text='Gerade läuft noch eine andere Analyse')).to_have_count(1)
    losgelassen()
    s.wait_for_function("() => !VT.job")
    # Gelöscht ist gelöscht, auch wenn das Speichern nur scheinbar gescheitert war
    weg2 = s.evaluate("location.hash.split('/')[2]")
    assert weg2 != weg and s.evaluate("p => gh(p)", f'vortraege/{weg2}.json')
    s.evaluate("id => { VT.fehler = { id, text: 'Von vorhin' }; }", weg2)
    proben.get_by_role('button', name='Löschen').click()
    expect(proben.locator('.testzeile')).to_have_count(1)
    assert s.evaluate("p => gh(p)", f'vortraege/{weg2}.json') is None
    expect(proben.locator('.fehlertext:visible')).to_have_count(0)
    s.evaluate("id => { location.hash = '#/vortrag/' + id; }", weg2)  # die Zurück-Taste
    expect(s.locator('main h2:visible').first).to_have_text('Folien erstellen')
    assert s.evaluate("location.hash") == '#/vortrag'
    # Von fertigen Folien gleich zur Probe
    s.evaluate("location.hash = '#/praesentation/7'")
    knopf(folien, 'Vortrag proben').click()
    expect(proben.locator('input[name=titel]')).to_have_value('Lieferketten')
    expect(proben.locator('textarea[name=kontext]')).to_have_value('Präsentation, 5 Minuten.')
    # Wer schon tippt, während die Folien noch laden, behält den Cursor
    halt = []
    s.route('**/api/folien', lambda r: halt.append(r))
    s.evaluate("location.hash = '#/suche'")
    expect(proben).to_be_hidden()
    s.evaluate("SPRUNG = ''; location.hash = '#/vortrag'")
    for _ in range(60):
        if halt: break
        s.wait_for_timeout(50)
    expect(proben.locator('input[name=titel]')).to_be_visible()
    proben.locator('input[name=titel]').focus()
    for r in halt: r.continue_()
    s.unroute('**/api/folien')
    s.wait_for_function("() => SPRUNG === '#/vortrag'")
    assert s.evaluate("document.activeElement.name") == 'titel'
    # Ist ein Teil gesperrt, bleiben es zwei Reiter
    s.evaluate("ICH.tarif = 'pro'; zeichne()")
    expect(folien).to_be_hidden()
    expect(proben).to_be_visible()
    expect(s.locator('#reiter nav a')).to_have_count(2)
    s.evaluate("ICH.tarif = 'base'; location.hash = '#/praesentation'")
    expect(s.locator('#gesperrt')).to_be_visible()
    expect(s.locator('#reiter nav a')).to_have_count(2)
    s.evaluate("document.querySelectorAll('input[type=text], textarea').forEach(e => { e.value = ''; })")
    assert neu_geladen()  # sonst kommt die neue Fassung wie immer
    assert not fehler, fehler
    print('Vortrag ok')


def konto_pruefen(browser, url):
    """Konto und Anleitung: Daten mitnehmen (klein und groß), Passwort ändern, löschen, nichts bleibt am Gerät, jede Sprungmarke zeigt ihren Abschnitt."""
    fehler, kontakt = [], {'email':'konto-probe@student.uibk.ac.at','passwort':'nur-lokales-testkonto'}
    def neu(breite=390):
        s = browser.new_context(viewport={'width':breite,'height':844}, service_workers='block', reduced_motion='reduce').new_page()
        s.set_default_timeout(6000)
        s.on('pageerror', lambda e: fehler.append(str(e)))
        s.goto(url+'/app')
        return s
    post = """([p,b,m])=>fetch('/api/'+p,{method:m||'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>r.status)"""
    s, zweit = neu(), neu()
    assert s.evaluate(post, ['registrieren', {**kontakt,'agb':True}]) == 200
    assert s.evaluate(post, ['gh/repos/lernhelfer/konto/contents/faecher/VWL.json', {'content':base64.b64encode(b'{"dateien":[]}').decode()}, 'PUT']) in (200, 201)
    assert zweit.evaluate(post, ['anmelden', kontakt]) == 200
    s.goto(url+'/app#/einstellungen')
    s.reload()
    teil = s.locator('#k-weg-teil')
    knopf = lambda ort, name: ort.get_by_role('button', name=name, exact=True)
    assert s.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    # Automatische Anmeldung des Programms: Ist sie aus, steht ein Knopf da, und davor, was er erlaubt und was das heißt. Von selbst geht sie nicht an
    abgleich = json.dumps({'zeit':datetime.datetime.now().isoformat(),'ok':True,'text':'Zwei Faecher'}).encode()
    assert s.evaluate(post, ['gh/repos/lernhelfer/konto/contents/abgleich.json', {'content':base64.b64encode(abgleich).decode()}, 'PUT']) in (200, 201)
    s.reload()
    uni = s.locator('section[aria-labelledby=k-pc]')
    schalter, an = uni.get_by_role('switch'), knopf(uni, 'Automatische Anmeldung einschalten')
    expect(an).to_be_visible()
    expect(schalter).to_be_hidden()
    assert not s.evaluate('OLAT_D.laden().then(d => d.autologin)')
    expect(uni.get_by_text('Mit dem Knopf erlaubst du dem Lernhelfer, sich für dich bei der Uni anzumelden.')).to_be_visible()
    expect(uni.get_by_text('Wer deinen offenen Computer benutzt, kommt damit auch in dein Uni-Konto.')).to_be_visible()
    uni.get_by_text('Ob die Uni das erlaubt, ist noch nicht geklärt').click()
    expect(uni.get_by_text('lässt sich nicht ausschließen')).to_be_visible()
    an.click()
    expect(schalter).to_be_checked()
    expect(an).to_be_hidden()
    assert s.evaluate('OLAT_D.laden().then(d => [d.autologin, d.zustimmung])') == [True, 1]
    schalter.uncheck()
    expect(an).to_be_visible()
    assert s.evaluate('OLAT_D.laden().then(d => d.autologin)') is False
    # Wann das Kontingent neu anfängt, steht immer da; was ohne es noch geht, erst wenn es knapp wird
    tarif = s.locator('section[aria-labelledby=k-tarif]')
    expect(tarif).to_contain_text(re.compile(r'am 1\. \S+ fängt es neu an'))
    expect(tarif).not_to_contain_text('schreibt die KI nichts Neues')
    s.evaluate("ICH.genutzt = 99; zeichne()")
    expect(tarif).to_contain_text('Ist es aufgebraucht, schreibt die KI nichts Neues')
    # Halb getippt bleibt beim Neuzeichnen stehen, etwa wenn nebenbei eine Ausgabe fertig wird
    teil.locator('summary', has_text='Passwort ändern').click()
    teil.locator('input[name=alt]').fill('halb')
    s.evaluate('zeichne()')
    s.wait_for_timeout(300)
    expect(teil.locator('input[name=alt]')).to_be_visible()
    expect(teil.locator('input[name=alt]')).to_have_value('halb')
    teil.locator('summary', has_text='Passwort ändern').click()
    # Kommt das Abmelden nicht an, ist man noch angemeldet: Das steht da, und am Gerät bleibt alles
    s.evaluate("localStorage.setItem('lh_probe','x')")
    s.on('dialog', lambda d: d.accept())
    for pfad, name, satz in (('abmelden','Abmelden','Du bist noch angemeldet'), ('ueberall-abmelden','Überall abmelden','Die anderen Geräte sind noch angemeldet')):
        s.route('**/api/'+pfad, lambda r: r.fulfill(status=502, body=''))
        knopf(teil, name).click()
        expect(s.locator('#status')).to_contain_text(satz)
        s.unroute('**/api/'+pfad)
        assert s.evaluate("fetch('/api/ich').then(r=>r.status)") == 200 and s.evaluate("localStorage.getItem('lh_probe')") == 'x'
    # Gesperrter Bereich ohne Verkauf: Man kann schreiben, und es heißt nicht „Fehler“
    s.evaluate("ICH.tarif = 'base'; location.hash = '#/kalender'")
    knopf(s.locator('#gesperrt'), 'Schreiben').click()
    expect(s.locator('#meldung')).to_contain_text('Schreib uns')
    expect(s.locator('#meldung')).not_to_contain_text('Fehler melden')
    knopf(s.locator('#meldung'), 'Abbrechen').click()
    s.evaluate("ICH.tarif = 'start'; location.hash = '#/einstellungen'")
    expect(teil).to_be_visible()
    # Klein: gleich als Datei. Groß: der Browser lädt selbst, die Seite hält nichts im Speicher
    with s.expect_download() as d: knopf(teil, 'Alle meine Daten herunterladen').click()
    with zipfile.ZipFile(d.value.path()) as z:
        assert z.testzip() is None and 'konto.json' in z.namelist() and 'dateien/faecher/VWL.json' in z.namelist(), z.namelist()
    expect(knopf(teil, 'Heruntergeladen')).to_be_enabled()
    s.evaluate("""()=>{const f=window.fetch;window.fetch=async(a,b)=>{if(a!=='api/export')return f(a,b);window.signal=b.signal;return new Response('x',{headers:{'X-Folien-Bytes':'495000000'}})}; zeichne()}""")
    with s.expect_download() as d: knopf(teil, 'Alle meine Daten herunterladen').click()
    assert d.value.url.endswith('/api/export') and zipfile.is_zipfile(d.value.path())
    assert s.evaluate('signal.aborted')
    expect(s.locator('body')).to_contain_text('rund 495 MB')
    # Passwort ändern: falsch bleibt mit Grund stehen, richtig wirft das andere Gerät hinaus
    teil.locator('summary', has_text='Passwort ändern').click()
    form = teil.locator('form', has=s.locator('input[name=alt]'))
    form.locator('input[name=alt]').fill('falsch-falsch')
    form.locator('input[name=passwort]').fill('ein-neues-testpasswort')
    knopf(form, 'Passwort ändern').click()
    expect(form.get_by_role('status')).to_contain_text('bisherige Passwort stimmt nicht')
    form.locator('input[name=alt]').fill(kontakt['passwort'])
    knopf(form, 'Passwort ändern').click()
    expect(form).to_contain_text('Gespeichert')
    expect(form.locator('input[name=alt]')).to_have_value('')
    assert s.evaluate("fetch('/api/ich').then(r=>r.status)") == 200
    assert zweit.evaluate("fetch('/api/ich').then(r=>r.status)") == 401
    # Löschen: sagt vorher, was weg ist, und lässt auch am Gerät nichts liegen
    s.evaluate("""()=>{localStorage.setItem('lh_probe','x');return new Promise((ja,nein)=>{const r=indexedDB.open('lernhelfer',1);r.onupgradeneeded=()=>r.result.createObjectStore('ton');r.onsuccess=()=>{r.result.close();ja()};r.onerror=nein})}""")
    teil.locator('summary', has_text='Konto löschen').click()
    form = teil.locator('form', has_text='Konto endgültig löschen')
    for was in ('Folien', 'Mitschriften', 'Karten', 'lade zuerst oben deine Daten herunter'): expect(form).to_contain_text(was)
    form.locator('input[name=passwort]').fill('falsch-falsch')
    knopf(form, 'Konto löschen').click()
    expect(form.get_by_role('status')).to_contain_text('Passwort')
    form.locator('input[name=passwort]').fill('ein-neues-testpasswort')
    s.route('**/api/konto-loeschen', lambda r: r.continue_() if r.request.post_data_json.get('trotzdem') else r.fulfill(status=409, json={'error':{'message':'Der Download läuft noch.'}}))
    fragen = []
    s.on('dialog', lambda d: fragen.append(d.message))
    knopf(form, 'Konto löschen').click()
    expect(s.locator('body')).to_contain_text('Dein Konto ist gelöscht.')
    assert fragen == ['Der Download läuft noch. Trotzdem löschen?'], fragen
    assert s.evaluate("fetch('/api/ich').then(r=>r.status)") == 401
    assert s.evaluate("localStorage.getItem('lh_probe')") is None
    assert 'lernhelfer' not in s.evaluate("indexedDB.databases().then(l=>l.map(x=>x.name))"), 'Podcasts liegen noch am Gerät'
    # Symbol am Home-Bildschirm: Startadresse und jedes Bild aus dem Manifest gibt es wirklich, in der Größe, die dasteht
    assert s.evaluate("""async()=>{const m=await fetch('/manifest.webmanifest').then(r=>r.json()), gut=[(await fetch('/'+m.start_url)).ok];
        for(const i of m.icons){const b=new Image();b.src='/'+i.src;await b.decode();gut.push(b.naturalWidth+'x'+b.naturalHeight===i.sizes)}return gut}""") == [True]*3
    # Anleitung, auch ohne Konto: zugeklappt, und jede Sprungmarke der App öffnet ihren Abschnitt
    app = ''.join(d.read_text(encoding='utf8') for d in Path(__file__).parent.parent.joinpath('beta').rglob('*') if d.suffix in ('.html', '.js'))
    marken = sorted(set(re.findall(r"#(a-[a-z-]+)['\"]", app)))
    assert len(marken) >= 5, marken
    s.goto(url+'/app#/anleitung')
    expect(s.locator('#anleitung')).to_be_visible()
    assert s.evaluate("document.querySelectorAll('#anleitung > details[open], #anleitung details[id][open]').length") == 0
    for m in marken:
        s.evaluate("m => { location.hash = '#/anleitung'; document.querySelectorAll('#anleitung details').forEach(d => { d.open = false; }); location.hash = '#' + m; }", m)
        expect(s.locator('#'+m)).to_be_in_viewport()
        assert s.evaluate("m => { const e = document.getElementById(m); return !e.closest('details') || e.closest('details').open; }", m), m
    # Neu gezeichnet wird auch beim Lesen: Die Seite bleibt, wo sie ist. Der Fokus liegt im Abschnitt, und derselbe Verweis geht auch ein zweites Mal
    s.evaluate("location.hash = '#/anleitung'"); s.evaluate("location.hash = '#a-virus'")
    s.wait_for_function("() => document.activeElement.parentElement?.id === 'a-virus'")
    s.evaluate("scrollTo(0, 40)")
    s.evaluate('zeichne()')
    s.wait_for_timeout(300)
    assert s.evaluate('scrollY') == 40
    link = s.evaluate("document.querySelector('#anleitung a[href^=\"#a-\"]').hash")
    for _ in range(2):
        s.evaluate("h => { const z = document.querySelector(h); (z.closest('details') || z).open = false; document.querySelector('#anleitung a[href=\"'+h+'\"]').click(); }", link)
        s.wait_for_function("h => { const z = document.querySelector(h); return (z.closest('details') || z).open; }", arg=link)
    # In der Windows-App bietet sie nicht das alte Programm an
    app = browser.new_context(user_agent='Mozilla/5.0 Chrome/140 LernhelferApp/1.0.0', service_workers='block').new_page()
    app.goto(url+'/app#a-programm')
    expect(app.locator('#a-programm')).to_contain_text('Windows-App')
    expect(app.locator('#a-programm')).not_to_contain_text('herunterladen')
    assert not fehler, fehler
    print('Konto ok')


def fenster_pruefen(browser, url):
    """Fenster der Windows-App: Erinnerung als Windows-Hinweis, Diktat von Windows statt Spracherkennung. Dazu im Browser: dasselbe Fach unter zwei Namen."""
    fehler, kurs = [], '2026W432001 VO Grundlagen der Volkswirtschaft'
    knopf = lambda s, name: s.get_by_role('button', name=name, exact=True)
    def neu(app, erinnern=None, zustand=None):
        k = browser.new_context(viewport={'width':1260,'height':910}, service_workers='block', reduced_motion='reduce', storage_state=zustand,
                                **({'user_agent':'Mozilla/5.0 Chrome/140 LernhelferApp/1.0.0'} if app else {}))
        if app: k.add_init_script("window.gesagt = []; window.chrome = { webview: { postMessage: x => gesagt.push(x) } };" + (f"window.LH_ERINNERN = '{erinnern}'" if erinnern is not None else ''))
        s = k.new_page()
        s.set_default_timeout(5000)
        s.on('pageerror', lambda e: fehler.append(str(e)))
        return s
    def bild(s, name):
        if not os.getenv('BETA_BILDER'): return
        for zusatz, breite, dunkel in (('hell',1260,False), ('dunkel',1260,True), ('handy',390,False)):
            s.set_viewport_size({'width':breite,'height':910})
            s.evaluate("d => { localStorage.setItem('thema', d ? 'dunkel' : 'hell'); aussehen(); }", dunkel)
            s.wait_for_timeout(300)
            assert s.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), name+zusatz
            s.screenshot(path=str(Path(os.environ['BETA_BILDER'])/f'{name}-{zusatz}.png'), full_page=True)
        s.set_viewport_size({'width':1260,'height':910})
        s.evaluate("localStorage.setItem('thema', 'hell'); aussehen()")
    s = neu(False)
    s.goto(url+'/app')
    def api(pfad, daten, methode='POST'):
        s.evaluate("""async([pfad,daten,method])=>{const r=await fetch('/api/'+pfad,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(daten)});
            if(!r.ok)throw Error(r.status+' '+await r.text())}""", [pfad, daten, methode])
    api('registrieren', {'email':'fenster-probe@student.uibk.ac.at','passwort':'nur-lokales-testkonto','agb':True})
    md = '## Zusammenfassung\n**Das Wichtigste**\n- Eins ist so.\n- Zwei ist so.\n\n### Umsatz\nText.\n\n```json\n{"schlagzeile":"Preise","termine":[],"begriffe":[{"begriff":"Umsatz","definition":"Preis mal Menge"}]}\n```'
    for i, f in enumerate(('VWL', kurs, 'BWL', 'BWL VO')):
        for pfad, text in ((f'faecher/{f}.json', json.dumps({'dateien':[{'datei':'VO Folien/1.pdf','art':'folien','text':'Text der Vorlesung. '*30}]})), (f'lernseiten/{f}/{datetime.date.today()-datetime.timedelta(days=i+1)}.md', md)):
            api('gh/repos/lernhelfer/konto/contents/'+pfad, {'content':base64.b64encode(text.encode()).decode()}, 'PUT')

    # Dasselbe Fach unter zwei Namen: fragen, nie von selbst zusammenlegen
    frage = s.locator('.vo-doppelt')
    s.reload()
    expect(frage).to_have_count(1)
    expect(frage).to_contain_text('Bei Ja ist die fertige Ausgabe davon ausgeblendet, bis du wieder trennst.')
    expect(frage.locator('h3')).to_have_text(f'Ist „{kurs}“ dasselbe Fach wie VWL?')
    assert s.evaluate('PROFIL.teile?.[Object.keys(R).find(f => f.startsWith("2026W"))]') is None and s.evaluate('Object.keys(R).length') == 4
    bild(s, 'fach-doppelt')
    knopf(s, 'Nein, zwei Fächer').click()
    expect(frage).to_have_count(0)
    s.reload()
    expect(s.locator('.vo-zeile')).to_have_count(4)
    s.wait_for_timeout(500)
    assert not frage.count()  # gemerkt
    s.evaluate("async () => { delete PROFIL.zweiFaecher; PROFIL_D.daten = PROFIL; await PROFIL_D.speichern(); zeichne(); }")
    knopf(s, 'Ja, zusammenlegen').click()
    expect(frage).to_have_count(0)
    expect(s.locator('#status')).to_contain_text('gehört jetzt zu VWL')
    s.reload()
    expect(s.locator('.vo-zeile')).to_have_count(3)
    assert s.evaluate("PROFIL.teile") == {kurs: {'*': 'VWL'}}
    s.evaluate("k => teileSetzen(k, '*', k, '')", kurs)  # wieder getrennt: Alles ist da, und die Frage kommt nicht noch einmal
    expect(s.locator('.vo-zeile')).to_have_count(4)
    s.wait_for_timeout(500)
    assert not frage.count()
    s.evaluate("k => teileSetzen(k, '*', 'VWL', '')", kurs)
    expect(s.locator('.vo-zeile')).to_have_count(3)

    # Erinnerung: Die App meldet sich selbst, ohne Dienst des Browsers. Ohne Uni-Zugang endet sie mit dem Fenster, dann verspricht sie nichts
    api('lerntag', {'art':'pruefung'})
    zustand = s.context.storage_state()
    ohne = neu(True, None, zustand)
    ohne.goto(url+'/app')
    expect(ohne.locator('.b-s-zahl')).to_have_count(1)
    assert not ohne.locator('.b-erinnern').count()
    a = neu(True, '', zustand)
    a.goto(url+'/app')
    karte = a.locator('.b-erinnern')
    expect(karte).to_be_visible()
    a.locator('.b-erinnern summary').click()
    expect(karte).to_contain_text('auf diesem PC')
    expect(karte).not_to_contain_text('Dienst deines Browsers')
    bild(a, 'app-erinnern')
    a.route('**/api/lerntag/einstellungen', lambda r: r.fulfill(status=503, body='{}'))  # die Erinnerung liegt am PC, der Server muss dafür nicht da sein
    karte.locator('input').fill('18:15')
    karte.get_by_role('button', name='Erinnern', exact=True).click()
    expect(karte).to_have_count(0)
    expect(a.locator('#status')).to_contain_text('Ab morgen um 18:15')
    assert a.evaluate('gesagt.filter(x => x.startsWith("erinnern"))') == ['erinnern:18:15']
    a.evaluate("document.querySelectorAll('#tagneu details').forEach(d => d.open = true)")
    aus = a.get_by_role('button', name='Erinnerung um 18:15 ausschalten')
    aus.click()
    expect(aus).to_have_count(0)
    assert a.evaluate('gesagt.at(-1)') == 'erinnern:' and not a.evaluate("fetch('/api/lerntag').then(r => r.json()).then(x => x.push)")

    # Laut erklären: im Fenster mit dem Diktat von Windows, im Browser ohne Mikrofon mit einem Satz statt endlos von vorn
    lauf = {'methode':'sprechen','start':7,'fach':'VWL','teil':'Umsatz','phase':'frage','aufgabe':{'verlauf':[{'frage':'Was ist der Umsatz?'}],'woerter':[['Preis'],['Menge']],'abgedeckt':[]}}
    b = neu(False, zustand=zustand)
    b.context.add_init_script("""window.gestartet = 0; window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { gestartet++; setTimeout(() => { this.onerror({ error: 'audio-capture' }); this.onend(); }) } stop() {} }""")
    for x in (a, b):
        x.route('**/api/arena/methode', lambda route: route.fulfill(json={'methode':lauf}))
        x.route('**/api/arena/stoff', lambda route: route.fulfill(json={'VWL':['Umsatz']}))
        x.goto(url+'/app#/karten/laut')
        x.reload()
        knopf(x, 'Los').click()
        expect(x.locator('.laut-frage')).to_have_text('Was ist der Umsatz?')
    expect(a.locator('#karten')).to_contain_text('Windows-Taste + H')
    assert not knopf(a, 'Laut antworten').count()
    bild(a, 'app-laut')
    knopf(b, 'Laut antworten').click()
    expect(b.locator('#status')).to_contain_text('kein Mikrofon')
    b.wait_for_timeout(300)
    assert b.evaluate('gestartet') == 1
    expect(knopf(b, 'Laut antworten')).to_have_count(1)
    assert not fehler, fehler
    print('App-Fenster ok')


def bewegung_pruefen(browser, url):
    """Neue Bewegung: Das Blatt wächst aus seiner Zeile und hält niemanden auf, der blaue Faden, Kringel und Stempel kommen einmal, und wer weniger Bewegung will, bekommt keine."""
    fehler = []
    kontext = browser.new_context(viewport={'width':390,'height':844}, service_workers='block', reduced_motion='no-preference')
    s = kontext.new_page()
    s.set_default_timeout(5000)
    s.on('pageerror', lambda e: fehler.append(str(e)))
    tag = lambda n: str(datetime.date.today()+datetime.timedelta(days=n))
    ausgabe = ('## Zusammenfassung\n'+''.join(f'### Teil {t}\n'+'Ein Satz über den Stoff, den man hier wirklich braucht. '*4+'\n\n' for t in ('eins','zwei','drei'))
        +'```json\n'+json.dumps({'schlagzeile':'Was Kosten machen','todo':[],'termine':[],'begriffe':[]})+'\n```')
    dateien = {'faecher/VWL.json':json.dumps({'dateien':[{'datei':'VO.pdf','art':'folien','text':'Text der Folien.'}]}), f'lernseiten/VWL/{tag(-1)}.md':ausgabe,
        'noten.json':json.dumps({'lv':{}, 'eintraege':[], 'pruefungen':[{'id':'a','fach':'VWL','titel':'VO-Prüfung','datum':tag(-2)}]})}
    s.goto(url+'/app')
    s.evaluate("""async dateien=>{const post=(p,b,method='POST')=>fetch('/api/'+p,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'bewegung-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        for(const [p,text] of Object.entries(dateien)) await post('gh/repos/lernhelfer/konto/contents/'+p,{content:btoa(String.fromCharCode(...new TextEncoder().encode(text)))},'PUT')}""", dateien)
    # Das Blatt: hin und zurück mit Bewegung, ein Tipp mittendrin gilt sofort, danach bleibt nichts am Dokument hängen
    s.goto(url+'/app#/')
    s.reload()
    blatt = s.locator('html[data-blatt]')
    merken = "() => { window.BLAETTER = []; new MutationObserver(() => document.documentElement.dataset.blatt && BLAETTER.push(document.documentElement.dataset.blatt)).observe(document.documentElement, { attributeFilter: ['data-blatt'] }); }"
    zeile = s.locator('#tagneu .vo-link')
    expect(zeile).to_be_visible()
    s.evaluate(merken)
    s.wait_for_function("t => R.VWL?.cache[t]", arg=tag(-1))
    zeile.click()
    s.get_by_text('Teil eins').first.click()
    expect(s.locator('.lernteil').first).not_to_have_attribute('open', '')
    expect(blatt).to_have_count(0)
    s.go_back()
    expect(zeile).to_be_visible()
    expect(blatt).to_have_count(0)
    assert s.evaluate('BLAETTER') == ['auf','zu'], s.evaluate('BLAETTER')
    zeile.focus()
    s.keyboard.press('Enter')  # Tastatur: sofort dort
    teile = s.locator('.lernteil')
    expect(teile.first).to_be_visible()
    assert s.evaluate('BLAETTER') == ['auf','zu']
    # Der Faden läuft vom Haken zum nächsten Teil, dort zieht sich der Kreis. Am Ende fällt der Stempel, beim nächsten Öffnen liegt er schon da
    art = "([w, pseudo]) => { const x = document.querySelector(w); return x ? getComputedStyle(x, pseudo || null).animationName : 'fehlt'; }"
    s.evaluate("() => document.querySelector('.lernteil').open = true")
    teile.first.get_by_role('button', name='Verstanden, weiter').click()
    assert s.evaluate(art, ['.lernteil.fertig','::before']) == 'bl-faden'
    expect(teile.nth(1).locator('.lern-ring')).to_be_visible()
    expect(teile.nth(2).locator('.lern-ring')).to_be_hidden()
    for n in (1, 2): teile.nth(n).get_by_role('button', name='Verstanden, weiter').click()
    assert s.evaluate(art, ['.bl-ende .bl-stempel','']) == 'bl-stempeln'
    s.reload()
    expect(s.locator('.bl-ende .bl-stempel')).to_be_visible()
    assert s.evaluate(art, ['.bl-ende .bl-stempel','']) == 'none' and s.evaluate(art, ['.lernteil.fertig','::before']) == 'none'
    s.goto(url+'/app#/pruefung/VWL')
    s.locator('#pruefung').get_by_role('button', name='Geschafft').click()
    expect(s.locator('.pf-termin.frisch .bl-stempel')).to_be_visible()
    s.evaluate('() => zeichne()')
    expect(s.locator('.pf-termin:not(.frisch) .bl-stempel')).to_be_visible()
    # Falsche Antwort: durchgestrichen, das kurze Richtige eingekringelt, ein ganzer Satz nicht
    s.goto(url+'/app#/runde/umsatz')
    s.locator('.bl-optionen').get_by_role('button', name='Nein').click()
    expect(s.locator('.bl-kringel')).to_have_text('Ja')
    expect(s.locator('.bl-kringel path')).to_have_attribute('d', re.compile(r'^M[\d.]+ [\d.]+C'))
    assert s.evaluate("() => kringel('Ein ganzer Satz, der über mehrere Zeilen am Handy geht.')") == 'Ein ganzer Satz, der über mehrere Zeilen am Handy geht.'
    # Weniger Bewegung: derselbe Weg, nichts bewegt sich
    s.emulate_media(reduced_motion='reduce')
    assert s.evaluate(art, ['.bl-kringel path','']) == 'none' and s.evaluate(art, ['.bl-daneben s','']) == 'none'
    s.goto(url+'/app#/VWL')
    s.reload()
    s.evaluate(merken)
    s.locator('a.fu-eintrag').first.click()
    expect(teile.first).to_be_visible()
    assert s.evaluate('BLAETTER') == []
    assert not fehler, fehler
    kontext.close()
    print('Bewegung ok')


def ehrlich_pruefen(browser, url):
    """Was die Seite behauptet, stimmt: Lückensätze im Wortlaut, „gelesen“ nur bei Verstandenem, Tests ohne Fragen sagen es, ein Fehltipp geht zurück, große Mengen kommen in Portionen."""
    fehler = []
    kontext = browser.new_context(viewport={'width':390,'height':844}, service_workers='block', reduced_motion='reduce')
    s = kontext.new_page()
    s.set_default_timeout(5000)
    s.on('pageerror', lambda e: fehler.append(str(e)))
    tag = lambda n: str(datetime.date.today()+datetime.timedelta(days=n))
    satz = 'Fixe Kosten bleiben gleich, auch wenn die gesamten Kosten steigen.'
    begriffe = [('Fixe Kosten',satz),('Umsatz','Preis mal verkaufte Stückzahl.'),('Gewinn','Was am Ende wirklich übrig bleibt.')]
    ausgabe = lambda mehr: ('## Zusammenfassung\n'+''.join(f'### Teil {t}\n'+'Ein Satz über den Stoff, den man hier wirklich braucht. '*12+'\n\n' for t in ('eins','zwei','drei'))+('\\[K = F + V\\]' if mehr[1:] else '\\[K=F+\\,V.\\]')+'\n\n```json\n'
        +json.dumps({'schlagzeile':'Was Kosten machen', 'todo':[], 'termine':[], 'begriffe':[{'begriff':b,'definition':d} for b, d in begriffe+mehr]})+'\n```')
    test = lambda titel, **x: {'fach':'VWL','titel':titel,**x}
    dateien = {'faecher/VWL.json':json.dumps({'dateien':[{'datei':'VO.pdf','art':'folien','text':'Text der Folien.'}]}),
        f'lernseiten/VWL/{tag(-8)}.md':ausgabe([(f'Wort{n}', f'Erklärung Nummer {n} mit genug Text.') for n in range(60)]), f'lernseiten/VWL/{tag(-1)}.md':ausgabe([('Kontinuität','Kapitalgesellschaften sind kontinuitätsfester als andere Formen von Gesellschaften.')]),
        'noten.json':json.dumps({'lv':{}, 'eintraege':[], 'pruefungen':[{'id':'a','fach':'VWL','titel':'VO-Prüfung','datum':tag(-2)}, {'id':'b','fach':'VWL','titel':'PS-Präsentation','datum':tag(20)}]}),
        'onlinetests.json':json.dumps([test('Onlinetest 1', bis=tag(-5)+'T08:00', punkte=5, ergebnis=True, startseite='Titel\nPunkte\n5 von 5 Punkten\n'),
            test('Selbsttest 1', art='selbsttest', startseite='Nur zur Übung'), test('Onlinetest 9', von=tag(3)+'T08:00', bis=tag(9)+'T08:00')])}
    s.goto(url+'/app')
    s.evaluate("""async dateien=>{const post=(p,b,method='POST')=>fetch('/api/'+p,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'ehrlich-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        for(const [p,text] of Object.entries(dateien)) await post('gh/repos/lernhelfer/konto/contents/'+p,{content:btoa(String.fromCharCode(...new TextEncoder().encode(text)))},'PUT')}""", dateien)
    # Eine Vorlesung üben: Aus der Lücke wird wieder der Satz, der dort stand, und nach zehn Fragen ist Pause
    s.goto(url+f'/app#/VWL/{tag(-8)}/test')
    s.reload()
    runde = s.locator('.bl-training')
    expect(runde).to_contain_text('1 von 10')
    for _ in range(10):
        if s.locator('.bl-luecke').count(): break
        runde.get_by_role('button', name='Keine Ahnung').click()
        runde.get_by_role('button', name='Nächste Frage').click()
    expect(runde.locator('.bl-luecke')).to_have_count(2)
    runde.get_by_role('button', name='Umsatz').click()
    expect(runde.locator('.bl-frage')).to_have_text(satz)
    expect(runde.locator('.bl-daneben')).to_have_text('Umsatz')
    while runde.get_by_role('button', name='Nächste Frage').count():
        runde.get_by_role('button', name='Nächste Frage').click()
        runde.get_by_role('button', name='Keine Ahnung').click()
    runde.get_by_role('button', name='Runde abschließen').click()
    runde.get_by_role('button', name='Zehn weitere').click()
    expect(runde).to_contain_text('1 von 10')
    # Eine Lücke, in die keine der Antworten passt, wird keine Frage
    s.goto(url+f'/app#/VWL/{tag(-1)}/test')
    gefragt = []
    while True:
        gefragt.append(runde.locator('.bl-frage, h2').first.inner_text())
        runde.get_by_role('button', name='Keine Ahnung').click()
        if not runde.get_by_role('button', name='Nächste Frage').count(): break
        runde.get_by_role('button', name='Nächste Frage').click()
    assert len(gefragt) == 3 and not any('Kapitalgesellschaften' in x for x in gefragt), gefragt
    # Startseite: Nur geöffnet ist nicht gelesen, und Angefangenes geht dort weiter, wo man war
    s.evaluate("t => api('uni-antwort', {art:'gelesen', fach:'VWL', tag:t})", tag(-1))
    s.goto(url+'/app#/')
    s.reload()
    zeile = s.locator('.vo-zeile')
    expect(zeile.locator('.vo-zeit')).to_have_text('angesehen')
    s.evaluate("t => lernMerken('VWL', t, [0])", tag(-1))
    s.reload()
    expect(zeile).to_contain_text('1 von 3 Teilen verstanden')
    zeile.get_by_text('Weiter bei Teil 2').click()
    expect(s.locator('.lernteil[open]')).to_have_count(1)
    expect(s.locator('.lernteil[open]')).to_contain_text('Teil zwei')
    # Onlinetests: das Ergebnis steht dabei, ein Test ohne Fragen sagt, wo es ihn gibt, vor einem kommenden Test geht es zum Stoff
    s.goto(url+'/app#/onlinetests')
    tests = s.locator('#onlinetests')
    tests.locator('#pr-b > summary').click()  # eine Präsentation probt man, Probeklausur und Karten helfen dabei nicht
    expect(tests.locator('#pr-b .lernplan')).to_contain_text('laut proben')
    expect(tests.locator('#pr-b .lernplan')).not_to_contain_text('Karteikarten')
    tests.locator('#test-fertig > summary').click()
    expect(tests.locator('#test-fertig')).to_contain_text('5 von 5 Punkten')
    tests.locator('#test-ueben > summary').click()
    expect(tests.locator('#test-ueben')).to_contain_text('nur in OLAT')
    tests.get_by_role('link', name='Selbsttest 1').click()
    expect(tests.locator('h2').first).to_have_text('Diesen Test machst du in OLAT')
    s.go_back()
    tests.get_by_role('link', name='Onlinetest 9').click()
    expect(tests.get_by_role('link', name='Das Nötigste dafür')).to_have_attribute('href', '#/briefing/VWL')
    s.goto(url+'/app#/briefing/VWL')
    expect(s.locator('.brief-formeln > div')).to_have_count(1)  # in zwei Ausgaben, einmal anders gesetzt
    # Der Anriss einer Übung besteht aus ganzen Sätzen der Folien, sonst steht keiner da
    folie = '[Seite 1]\nBusiness \n© Dr. Muster \nCOMPLAINTS \nMany specialists agree with the following statement: It is easier \nto keep a customer than win one. Therefore, eBective handling is \ncrucial for loyalty. You may feel you cannot be blamed for a fault.1 \nThis one never ends because the \n• First point without an end'
    assert s.evaluate('t=>BetaFach.anriss(t)', folie) == 'Many specialists agree with the following statement: It is easier to keep a customer than win one. You may feel you cannot be blamed for a fault.'
    assert s.evaluate('t=>BetaFach.anriss(t)', '[Seite 1]\nOnly a heading that goes on for quite a while\n• in formally scheduled yearly reviews).') == ''
    # Unterlagen: Wer schon Vorlesungen hat, sieht zuerst seine Dateien
    s.goto(url+'/app#/unterlagen')
    s.goto(url+'/app#/unterlagen/VWL')  # so kommt man von „Alte Klausur hochladen“
    expect(s.locator('#ul-dateien')).to_be_visible()
    s.goto(url+'/app#/unterlagen')
    expect(s.locator('#ul-dateien')).to_be_hidden()
    s.get_by_text('Dateien hinzufügen').click()
    expect(s.locator('#ul-neu')).to_have_attribute('open', '')
    # „Ich trete noch einmal an“ aus Versehen: Die alte Prüfung ist mit einem Tipp wieder da
    s.goto(url+'/app#/pruefung/VWL')
    pruefung = s.locator('#pruefung')
    pruefung.get_by_role('button', name='Ich trete noch einmal an').click()
    pruefung.get_by_role('button', name='Doch nicht').click()
    expect(pruefung.get_by_role('button', name='Geschafft')).to_be_visible()
    # Begriffsnetz am Handy: zuerst eine Ausgabe, das ganze Semester auf Wunsch
    s.goto(url+'/app#/netz')
    netz = s.locator('#netz')
    expect(netz.locator('.ne-welche')).to_have_value(f'VWL/{tag(-8)}')  # die neueste hat nur drei Begriffe, das ist noch kein Netz
    netz.get_by_role('button', name='Semester').click()
    expect(netz).to_contain_text('64 Begriffe')
    assert not fehler, fehler
    kontext.close()
    print('Ehrlich ok')


def mac_pruefen(browser, url):
    """Der Lernhelfer am Mac: ohne Freigabe nichts Neues, der Befehl erst beim Klick, dann wie es dem Mac geht, auf Start, im Konto und unter „Kurse“."""
    apple = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.4 Safari/605.1.15'
    mac = browser.new_context(user_agent=apple, viewport={'width':1280,'height':900}, service_workers='block', reduced_motion='reduce', permissions=['clipboard-read','clipboard-write'])
    s = mac.new_page()
    fehler, codes = [], []
    s.on('pageerror', lambda e: fehler.append(str(e)))
    s.on('request', lambda r: codes.append(1) if r.url.endswith('/api/mac') else None)
    s.goto(url+'/app')
    s.evaluate("""()=>fetch('/api/registrieren',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'mac-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true})})""")
    def setze(sql, *werte):
        with sqlite3.connect(Path(os.environ['BETA_DATEN'])/'lernhelfer.db', timeout=10) as db:
            db.execute(sql, werte)
        db.close()
    def mac_ist(tage=0, **was):
        was = dict(dict(schritt=9, fassung='26.7.3-Arm64', gemeldet=int((time.time()-tage*86400)*1000)-60000, lage='ok', weg=0), **was)
        setze(f"update mac set {', '.join(k+' = ?' for k in was)}", *was.values())
    def oeffnen(wo, seite=s):
        seite.goto(url+'/app#/'+wo)
        seite.reload()
        return seite.locator({'einstellungen':'#k-pc >> xpath=..'}.get(wo, '#'+wo))
    knopf = lambda ort: ort.locator('button', has_text='Befehl für den Mac kopieren')
    # Ohne Freigabe bleibt am Mac alles, wie es war
    for wo in ('start', 'anleitung', 'einstellungen'):
        ort = oeffnen(wo)
        expect(knopf(ort)).to_have_count(1)
        expect(ort.get_by_text('Erst prüfen, dann laden')).to_have_count(1)
        expect(ort.get_by_text('Was macht der Befehl?')).to_have_count(0)
    # Freigegeben: der neue Befehl. Einen Code gibt es erst mit dem Klick, und kopiert ist genau, was darunter steht
    setze('insert into mac (konto) select id from konten')
    for wo in ('anleitung', 'einstellungen', 'start'):
        ort = oeffnen(wo)
        expect(knopf(ort)).to_have_count(1)
        expect(ort.get_by_text('Erst prüfen, dann laden')).to_have_count(0)
    expect(ort.get_by_role('heading', name='OLAT einmal verbinden')).to_be_visible()
    expect(s.get_by_role('link', name='Kurse', exact=True)).to_have_count(0)
    assert not codes
    knopf(ort).click()
    feld = ort.get_by_label('Befehl für das Terminal')
    expect(feld).to_have_value(re.compile(r'^curl -fsSL http://localhost:\d+/mac\.sh \| bash -s -- [a-z2-9]{5}-[a-z2-9]{5}$'))
    expect(ort.get_by_role('button', name='Befehl kopiert')).to_be_visible()
    assert s.evaluate('navigator.clipboard.readText()') == feld.input_value() and len(codes) == 1
    s.evaluate("navigator.clipboard.writeText('etwas anderes')")
    ort.get_by_role('button', name='Kopieren', exact=True).click()  # Safari lässt den ersten Klick nicht immer kopieren
    expect(ort.get_by_role('button', name='Kopiert', exact=True)).to_be_visible()
    assert s.evaluate('navigator.clipboard.readText()') == feld.input_value() and len(codes) == 1
    ort.get_by_text('Was macht der Befehl?').click()
    expect(ort.get_by_role('link', name='Skript lesen')).to_be_visible()
    assert s.evaluate("fetch('mac.sh').then(r=>r.text())").startswith('#!/bin/bash')
    # Am Handy steht, wo es geht, unter Windows bleibt alles, wie es war. Mit dem alten Programm am Mac heißt es anders
    handy = browser.new_context(user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1', viewport={'width':390,'height':844}, service_workers='block', reduced_motion='reduce')
    pc = browser.new_context(user_agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', service_workers='block')
    for k in (handy, pc):
        k.add_cookies(mac.cookies())
    h = handy.new_page()
    h.on('pageerror', lambda e: fehler.append(str(e)))
    expect(oeffnen('start', h).get_by_text('Das geht nur an deinem PC oder Mac')).to_be_visible()
    expect(oeffnen('start', pc.new_page()).get_by_role('button', name='PC-Programm herunterladen')).to_be_visible()
    pc.close()
    s.evaluate("api('pc', {})")
    expect(oeffnen('start').get_by_role('heading', name='Das neue Programm für den Mac')).to_be_visible()
    # Fertig eingerichtet, aber nie gemeldet: Das bleibt nicht ewig „gleich“
    mac_ist(gemeldet=None, lage=None, schritt_zeit=int((time.time()-20*86400)*1000)-60000)
    expect(oeffnen('kurse').get_by_role('heading', name='Dein Mac hat sich seit 20 Tagen nicht gemeldet')).to_be_visible()
    mac_ist(schritt_zeit=None)
    # Eingerichtet: Es steht überall, auch bevor der erste Abruf durch ist
    mac_ist(gemeldet=None, lage=None)
    for wo in ('start', 'einstellungen', 'kurse'):
        ort = oeffnen(wo)
        expect(ort.get_by_role('heading', name='Dein Mac holt neue Folien von selbst')).to_be_visible()
        expect(ort.get_by_text('Er meldet sich gleich zum ersten Mal.')).to_be_visible()
        expect(knopf(ort)).to_have_count(0)
    expect(ort.get_by_text('sobald dein Mac sie in OLAT gesehen hat')).to_be_visible()
    expect(oeffnen('anleitung').get_by_text('Bei dir holt sie dein Mac.')).to_have_count(1)
    # Mit Kursen: Geht es ihm gut, steht er unten. Braucht er Hilfe, steht er oben, am Mac mit dem Befehl
    stand = dict(lauf='fertig', zeit=time.strftime('%Y-%m-%dT%H:%M:%S.000Z', time.gmtime()), seit=time.strftime('%Y-%m-%dT%H:%M:%S.000Z', time.gmtime(time.time()-600)),
                 kurse=[dict(kurs='1', titel='2026W100001 VO Statistik', lernpfad=False, neueste='2026-10-05T09:00')])
    s.evaluate("""async c=>{const r=await fetch('/api/gh/repos/lernhelfer/konto/contents/abruf.json',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({content:c})});if(!r.ok)throw Error(r.status)}""", base64.b64encode(json.dumps(stand).encode()).decode())
    # Lief schon einmal ein Abruf, gibt es den Befehl trotzdem: für einen neuen Mac, nach dem Trennen und wenn die Einrichtung abbrach
    for was in (dict(schritt=None, fassung=None), dict(schritt=4), dict(weg=2)):
        mac_ist(**dict(dict(gemeldet=None, lage=None), **was))
        for wo in ('start', 'einstellungen', 'kurse'):
            expect(knopf(oeffnen(wo))).to_have_count(1)
            assert knopf(oeffnen(wo, h)).count() == 0
        expect(oeffnen('anleitung').get_by_text('Bei dir holt sie die Windows-App')).to_have_count(0)
    # „Kurse“ sieht jede Minute nach. Der Befehl bleibt dabei stehen, gerade wird er ja im Terminal eingefügt
    mac_ist(lage='passwort')
    k = mac.new_page()
    k.on('pageerror', lambda e: fehler.append(str(e)))
    k.clock.install()
    ort = oeffnen('kurse', k)
    knopf(ort).click()
    ort.get_by_text('So geht es').click()
    befehl = ort.get_by_label('Befehl für das Terminal')
    expect(befehl).to_have_value(re.compile('mac.sh'))
    for _ in range(2):
        k.clock.fast_forward(61000)
        k.wait_for_timeout(300)
    expect(befehl).to_be_visible()
    expect(ort.get_by_text('Füg den Befehl mit ⌘ V ein')).to_be_visible()
    k.close()
    titel = lambda ort: ort.locator('h2').all_text_contents()
    for tage, was, satz in ((0, {}, 'Dein Mac holt neue Folien von selbst'), (4, {}, 'Dein Mac hat sich seit 4 Tagen nicht gemeldet'), (0, {'lage':'passwort'}, 'Dein Mac kommt nicht in dein Uni-Konto'),
                            (0, {'lage':'schluesselbund'}, 'Dein Mac kommt nicht an deinen Uni-Zugang'), (0, {'lage':'vergeblich'}, 'Neue Folien kommen gerade nicht an'), (0, {'lage':'abgemeldet'}, 'Dein Mac ist beim Lernhelfer abgemeldet')):
        mac_ist(tage, **was)
        gut = not tage and not was
        for seite in (s, h):
            ort = oeffnen('kurse', seite)
            expect(ort.get_by_role('heading', name=satz)).to_be_visible()
            assert titel(ort).index(satz) == (len(titel(ort))-1 if gut else 0), (titel(ort), satz)
            expect(knopf(ort)).to_have_count(0 if gut or seite is h else 1)
            expect(ort.get_by_text('wenn du die Seite am Mac öffnest')).to_have_count(1 if seite is h and not gut else 0)
            expect(ort.get_by_text('So geht es')).to_have_count(0 if gut or seite is h else 1)
        ort = oeffnen('einstellungen')
        expect(ort.get_by_role('heading', name=satz)).to_be_visible()
        expect(ort.get_by_text('in der Windows-App')).to_have_count(0)
    ort = oeffnen('kurse')
    expect(ort.get_by_text('mac.sh | bash -s -- weg').last).to_be_visible()
    ort.get_by_role('button', name='Hinweis ausblenden').click()
    expect(ort.get_by_role('heading', name='Dein Mac ist beim Lernhelfer abgemeldet')).to_have_count(0)
    # Trennen fragt vorher, sagt dann, worauf es wartet, und ist weg, sobald der Mac es gehört hat
    mac_ist()
    ort = oeffnen('kurse')
    s.once('dialog', lambda d: d.dismiss())
    ort.get_by_role('button', name='Mac trennen').click()
    expect(ort.get_by_role('heading', name='Dein Mac holt neue Folien von selbst')).to_be_visible()
    s.once('dialog', lambda d: d.accept())
    ort.get_by_role('button', name='Mac trennen').click()
    expect(ort.get_by_role('heading', name='Dein Mac wird getrennt')).to_be_visible()
    expect(ort.get_by_role('button', name='Mac trennen')).to_have_count(0)
    setze('update mac set weg = 2')  # der Mac hat gefragt und es gehört (server/test.mjs)
    expect(oeffnen('kurse').get_by_text('Dein Mac')).to_have_count(0)
    # Wer das Konto löscht, liest, wie der Lernhelfer vom Mac kommt
    mac_ist()
    s.goto(url+'/app#/einstellungen')
    s.reload()
    s.locator('#k-weg-teil summary', has_text='Konto löschen').click()
    expect(s.locator('#k-weg-teil').get_by_text('mac.sh | bash -s -- weg')).to_be_visible()
    # Auf lernfaul.com heißt alles Lernfaul, auf beiden Adressen stimmt, was am Mac wirklich so heißt: das Programm „Lernfaul“, der Token bei der Uni weiter „Lernhelfer“
    faul = url.replace('//localhost', '//lernfaul.localhost')
    f = mac.new_page()
    f.on('pageerror', lambda e: fehler.append(str(e)))
    f.goto(faul+'/app')
    f.evaluate("""()=>fetch('/api/anmelden',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'mac-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto'})}).then(r=>{if(!r.ok)throw Error(r.status)})""")
    for basis, seite, dienst in ((url, s, 'beim Lernhelfer'), (faul, f, 'bei Lernfaul')):
        def text(tage=0, **was):
            mac_ist(tage, **was)
            seite.goto(basis+'/app#/kurse')
            seite.reload()
            expect(seite.locator('#kurse').get_by_text('Dein Mac').first).to_be_visible()
            return seite.locator('#kurse').text_content()
        assert 'ob „Lernfaul“ eingeschaltet ist' in text(4)
        assert f'Dein Mac ist {dienst} abgemeldet' in text(lage='abgemeldet')
        assert 'Soll Lernfaul dort weg' in seite.locator('#kurse').text_content()
        assert 'Den Token „Lernhelfer“ in deinem Uni-Konto' in text(weg=1)
        assert 'löscht er Lernfaul und deinen Uni-Zugang' in seite.locator('#kurse').text_content()
    mac_ist(gemeldet=None, lage=None, schritt=None)
    f.goto(faul+'/app#/start')
    f.reload()
    knopf(f.locator('#start')).click()
    expect(f.locator('#start').get_by_label('Befehl für das Terminal')).to_have_value(re.compile(r'^curl -fsSL http://lernfaul\.localhost:\d+/mac\.sh \| bash -s -- [a-z2-9]{5}-[a-z2-9]{5}$'))
    assert not fehler, fehler
    handy.close()
    mac.close()
    print('Mac ok')


GOOGLE = {'wer': ('1', 'neu@gmail.com')}  # (Nummer, Adresse), die sich gerade „bei Google anmeldet“; None: abgebrochen


def klausuren_pruefen(browser, url):
    """Alte Klausuren: hineinlegen, lösen lassen, drei Aufgaben üben, mit Uhr schreiben, in der Ausgabe wiederfinden. Die KI spielt server/klausur.probe.mjs."""
    kontext = browser.new_context(viewport={'width':1360,'height':900}, reduced_motion='reduce', service_workers='block')
    seite = kontext.new_page()
    seite.set_default_timeout(5000)
    fehler = []
    seite.on('pageerror', lambda e: (print('Browser:', str(e)), fehler.append(str(e))))
    probe = json.loads(subprocess.run(['node', '-e', "import(process.argv[1]).then(m=>console.log(JSON.stringify(m.PROBE.map(k=>({name:k.datei.split('/').pop().replace('.pdf','.txt'),text:m.probeText(k)})))))",
        Path(__file__).with_name('klausur.probe.mjs').as_uri()], capture_output=True, encoding='utf8', check=True).stdout)
    ausgabe = lambda titel, themen, von: '## Zusammenfassung\n**Das Wichtigste**\n- Eins.\n- Zwei.\n- Drei.\n\n'+'\n\n'.join(f'### {t}\n*Quelle: {von}, S. {i+1}*\n\nEin Satz dazu.\n\n#### Check: Was ist {t}?\nDas da.' for i, t in enumerate(themen))+'\n\n```json\n'+json.dumps({'schlagzeile':titel,'begriffe':[]})+'\n```'
    stoff = lambda *themen: {'h':'x','zeit':'2026-10-20T10:00:00.000Z','rolle':'stoff','titel':themen[0],'echt':True,'offen':[],'weg':[],'ohne':[],'themen':[{'titel':t,'beleg':'','teile':[i+1],'punkte':[]} for i, t in enumerate(themen)]}
    themen = {'1.pdf':('Lage und Streuung','Boxplot'), '2.pdf':('Satz von Bayes','Bäume'), '3.pdf':('Normalverteilung','Zufallsvariablen'), '4.pdf':('Korrelation','Regression'), '5.pdf':('Hypothesentest','Fehlerarten')}
    dateien = {'faecher/Statistik.json':json.dumps({'dateien':[{'datei':'VO Folien/'+d,'art':'folien','text':'[Seite 1]\nEin Satz.\n[Seite 2]\nNoch einer.'} for d in themen]}),
        'pruefungsstoff.json':json.dumps({'Statistik':{'haken':{},'rahmen':{'h':'x','plan':[],'pruefung':[]},'alt':None,'dateien':{'VO Folien/'+d:stoff(*t) for d, t in themen.items()}}}),
        **{f'lernseiten/Statistik/2026-10-{n:02}.md':ausgabe(f'Woche {d[0]}', themen[d], d) for n, d in ((5,'1.pdf'),(12,'2.pdf'),(19,'3.pdf'))}}
    ort = seite.locator('#klausuren')
    def eine(richtig=True, a=None):
        """beantwortet eine Aufgabe bis zum Ergebnis; zurück kommt die Überschrift danach"""
        a = a or next(a for a in sorted(K['aufgaben'], key=lambda a:-len(a['text'])) if a['text'].split('?')[0][:60] in ort.locator('.kl-links').inner_text())
        gut = set(a['tun']) | {t['name'] for t in K['themen'] if t['key'] in a['themen']}
        for _ in range(12):
            if ort.locator('.kl-danach').count(): return ort.locator('.kl-danach h2').inner_text()
            zahl, frage = ort.locator('.kl-zahl input:enabled'), ort.locator('.kl-wahl').last
            if zahl.count(): zahl.fill(str(a['zahl']).replace('.', ',') if richtig else '12345'); seite.keyboard.press('Enter'); continue
            offen = frage.locator('button:enabled')
            if not offen.count(): seite.wait_for_timeout(100); continue
            texte = offen.all_inner_texts(); worum = 'Worum' in ort.locator('.kl-frage h2').last.inner_text()
            i = a['richtig'][0] if a['art'] == 'auswahl' and not worum else next(i for i, t in enumerate(texte) if t in gut)
            seite.keyboard.press(str((i if richtig or worum else (i+1) % len(texte))+1))
            seite.wait_for_timeout(60 if richtig or worum else 800)
        raise AssertionError('Aufgabe endet nicht')
    # Ohne Konto: am Beispiel üben, bis eine gereicht hätte. Nichts davon geht an den Server
    gesendet = []
    seite.on('request', lambda r: r.method != 'GET' and gesendet.append(r.url))
    seite.goto(url+'/app')
    seite.get_by_role('link', name='Würdest du heute bestehen?').click()
    expect(ort.locator('.kl-stand h2')).to_have_text('Heute hättest du noch keine bestanden')
    K = seite.evaluate("({themen:KLAUSUR_BEISPIEL.themen,aufgaben:Object.values(KLAUSUR_BEISPIEL.klausuren).flatMap(k=>k.aufgaben).map(a=>({id:a.id,text:a.text,themen:a.themen,art:a.art,richtig:a.richtig,zahl:a.zahl,tun:a.schritte.map(s=>s.tun)}))})")
    ort.get_by_role('link', name=re.compile('^Los mit')).click()
    for n in range(3): assert eine() == 'Richtig.'; ort.get_by_role('button', name=re.compile('Nächste Aufgabe|Zum Ergebnis')).click()
    expect(ort.locator('.kl-schluss h1')).to_have_text('Jetzt hättest du eine von drei bestanden')
    expect(ort.get_by_role('button', name='Eigene Klausur hineinlegen')).to_be_visible()
    # Mitten in einer falschen Antwort weg: Auch dann bleibt das Beispiel im Beispiel
    seite.goto(url+'/app#/klausuren/!beispiel/ueben'); seite.reload()
    ort.locator('.kl-wahl button').first.click()
    gut = {t for a in K['aufgaben'] for t in a['tun']}; frage = ort.locator('.kl-wahl').nth(1).locator('button')
    frage.nth(next(i for i, t in enumerate(frage.all_inner_texts()) if t not in gut)).click()
    # Jede Aufgabe des Beispiels, abwechselnd richtig und falsch: Keine darf hängen bleiben
    for n, a in enumerate(K['aufgaben']):
        seite.evaluate("id=>{location.hash=klausurAdresse('!beispiel','a',id)}", a['id']); expect(ort.locator('.kl-tisch')).to_be_visible(); expect(ort.locator('.kl-danach')).to_have_count(0)
        gut = n % 2 == 0 or a['art'] == 'auswahl' and len(a['richtig']) > 1
        assert eine(gut, a) == ('Richtig.' if gut else 'Noch nicht ganz.') or gut and a['art'] != 'auswahl', a
    assert {(a['art'], len(a['richtig'] or [])) for a in K['aufgaben'][::2]} >= {('auswahl', 1)}, 'eine zum Ankreuzen war richtig'
    seite.evaluate("location.hash='#/'"); seite.wait_for_timeout(2600)
    assert not gesendet, gesendet
    seite.goto(url+'/app')
    seite.evaluate("""async dateien=>{const post=(p,b,method='POST')=>fetch('/api/'+p,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(!r.ok)throw Error(p+r.status)});
        await post('registrieren',{email:'klausur-probe@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true}); await post('pc',{});
        for(const [p,content] of Object.entries(dateien)) await post('gh/repos/lernhelfer/konto/contents/'+p,{content},'PUT')}""",
        {p:base64.b64encode(t.encode()).decode() for p, t in dateien.items()})
    sqlite3.connect(str(Path(os.environ['BETA_DATEN'])/'lernhelfer.db')).executescript('update konten set bestaetigt=1')
    def bild(name):
        if os.getenv('BETA_BILDER'): seite.screenshot(path=str(Path(os.environ['BETA_BILDER'])/(name+'.png')), full_page=True)
        assert seite.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), name
    def hin(ziel):
        seite.goto(url+'/app#/'+ziel); seite.reload()
    # Leer, dann hineinlegen: Der Server liest, ordnet und löst, die Seite füllt sich von selbst
    hin('klausuren/Statistik')
    expect(ort.locator('.kl-leer h2')).to_have_text('Würdest du heute bestehen?')
    bild('klausuren-leer')
    ort.locator('input[type=file]').first.set_input_files([{'name':k['name'],'mimeType':'text/plain','buffer':k['text'].encode()} for k in probe])
    expect(ort.locator('.kl-stand h2')).to_have_text('Heute hättest du noch keine bestanden', timeout=30000)
    expect(ort.locator('.kl-blaetter a.kl-blatt')).to_have_count(3, timeout=15000)
    expect(ort.locator('.kl-muster .kl-zeile')).to_have_count(5, timeout=15000)
    expect(ort.locator('.presse, [role=progressbar]')).to_have_count(0, timeout=15000)
    assert [t.strip() for t in ort.locator('.kl-blaetter b').all_inner_texts()] == ['Februar 2026','September 2025','Juli 2025','Dazulegen']
    expect(ort.locator('.kl-schief')).to_have_count(0)
    bild('klausuren-stand')
    # Üben. K kennt die richtige Antwort; die erste Frage geht mit der Taste
    K = seite.evaluate("klausurWissen('Statistik').then(x=>({themen:x.K.themen,aufgaben:KM.alleAufgaben(x.K).map(a=>({text:a.text,themen:a.themen,art:a.art,richtig:a.richtig,zahl:a.zahl,tun:a.schritte.map(s=>s.tun)}))}))")
    ort.get_by_role('link', name=re.compile('^Los mit')).click()
    expect(ort.locator('.kl-oben .meta')).to_have_text('Aufgabe 1 von 3')
    bild('klausuren-frage')
    assert eine() == 'Richtig.'
    bild('klausuren-richtig')
    ort.get_by_role('button', name='Nächste Aufgabe').click()
    assert eine(False) == 'Noch nicht ganz.'
    expect(ort.locator('.kl-danach')).to_contain_text('Die kommt wieder dran')
    ort.get_by_role('button', name='Nächste Aufgabe').click()
    assert eine() == 'Richtig.'
    ort.get_by_role('button', name='Zum Ergebnis').click()
    expect(ort.locator('.kl-schluss')).to_contain_text('Zwei von drei richtig. Unterstrichenes zählt, sobald du es noch einmal kannst.')
    assert ort.locator('.kl-schluss .kl-m').count()  # schon einmal Richtiges sieht man
    bild('klausuren-schluss')
    # Bis eine reicht: Der Stempel fällt, und nach dem Neuladen steht es noch da
    for _ in range(4):
        if 'noch keine' not in ort.locator('.kl-schluss h1').inner_text(): break
        ort.get_by_role('button', name='Noch drei').click()
        for n in range(3): eine(); ort.get_by_role('button', name=re.compile('Nächste Aufgabe|Zum Ergebnis')).click()
        expect(ort.locator('.kl-schluss')).to_be_visible()
    satz = ort.locator('.kl-schluss h1').inner_text()
    assert re.search('(eine|zwei) von drei|alle drei', satz), satz
    seite.wait_for_function("fetch('/api/gh/repos/lernhelfer/konto/contents/klausurstand.json').then(r=>r.ok)")
    hin('klausuren/Statistik')
    expect(ort.locator('.kl-stempel').first).to_have_text('Bestanden')
    assert seite.evaluate("gh('klausurstand.json',{frisch:true}).then(t=>Object.keys(JSON.parse(t).Statistik.von).length)") == 5  # sonst ginge der Lernstand verloren, wenn der Server Themen neu ordnet
    assert ort.locator('.kl-stand h2').inner_text().split('du ')[1] == satz.split('du ')[1]
    # Mit Uhr: Neu laden kostet nichts, danach zählt nur, was sicher ist, den Rest bewertet man selbst
    ort.get_by_role('link', name=re.compile('Februar 2026')).first.click()
    expect(ort.locator('.kl-bogen > li')).to_have_count(7)
    bild('klausuren-ganze')
    ort.get_by_role('link', name='Mit Uhr schreiben').click()
    ort.get_by_role('button', name='Uhr starten').click()
    expect(ort.locator('.kl-uhr')).to_have_text(re.compile(r'^(60:00|59:\d\d)$'))
    ort.locator('.kl-bogen input:not([type])').first.fill('6')
    ort.locator('.kl-bogen textarea').first.fill('Ausreißer ziehen nur das Mittel mit.')
    seite.reload()
    expect(ort.locator('.kl-leiste .meta')).to_have_text('2 von 7 beantwortet')
    expect(ort.locator('.kl-bogen input:not([type])').first).to_have_value('6')
    seite.once('dialog', lambda d: d.accept())
    ort.locator('.kl-leiste').get_by_role('button', name='Abgeben').click()
    expect(ort.locator('.kl-schluss h1')).to_have_text('Fast fertig')
    ort.get_by_role('button', name='Zur Hälfte').click()
    expect(ort.locator('.kl-schluss h1')).to_have_text('Diesmal nicht')
    expect(ort.locator('.kl-schluss')).to_contain_text('6 von 40 Punkten, bestanden ab 20')
    expect(ort.get_by_role('link', name='Drei üben, die am meisten bringen')).to_be_visible()
    bild('klausuren-uhr')
    # Die Wochenausgabe weiß, was davon drankam, und die Startseite, wie es steht
    hin('Statistik/2026-10-12')
    expect(seite.locator('#ausgabe .kl-mal')).to_have_text('3× in alten Klausuren')
    expect(seite.locator('#ausgabe .kl-kam')).to_contain_text('Februar 2026, September 2025, Juli 2025, zusammen')
    hin('')
    expect(seite.locator('[data-klausur=Statistik]').first).to_contain_text('alten Klausuren bestanden', timeout=15000)
    # Fotos: zusammen ausgewählt ist es eine Klausur, und das nächste image.jpg ersetzt sie nicht
    assert seite.evaluate("""async()=>{createImageBitmap=async()=>({});let n=0;bildText=async()=>'Text '+(++n);const l=k=>Array.from({length:k},()=>new File(['x'],'image.jpg',{type:'image/jpeg'}));
        for(const k of [2,1]) await unterlagenLesen('Fotos','altklausur',l(k),()=>{}); return (await quelle('Fotos')).dateien.map(d=>[d.datei,d.text])}""") == [['Hochgeladen/Fotos, Foto 1','[Seite 1]\nText 1\n\n[Seite 2]\nText 2'],['Hochgeladen/Fotos, Foto 2','[Seite 1]\nText 3']]
    # Eine gescheiterte Nachfrage heißt nicht, dass alles gelöst ist
    lauf = {'fach':'Statistik','start':1,'ende':0,'teile':[{'name':'Themen','was':'liest'}]}; antworten = [502, 200, 200]
    def auftrag(r):
        if r.request.method == 'POST': return r.fulfill(json=lauf)
        schief = [{'name':'Lösungen '+n,'was':'Fehler','fehler':'Die KI ist weg.'} for n in ('Juli 2025','Juli 2025','März 2025')]
        return r.fulfill(status=502, body='') if antworten.pop(0) == 502 else r.fulfill(json={'auftraege':[{**lauf,**({} if antworten else {'ende':1,'teile':schief})}]})
    seite.route('**/api/klausuren', auftrag); hin('klausuren/Statistik')
    expect(ort.locator('[role=progressbar], .presse').first).to_be_visible()
    seite.wait_for_timeout(2600); assert len(antworten) == 2 and ort.locator('[role=progressbar], .presse').count(), antworten
    expect(ort.locator('[role=progressbar], .presse')).to_have_count(0, timeout=9000); seite.unroute('**/api/klausuren')
    expect(ort.locator('.kl-schief p')).to_have_text(['Lösungen Juli 2025 und März 2025: Die KI ist weg.'])
    # Abgemeldet: Der Balken bleibt nicht für immer stehen
    mal = []; seite.route('**/api/klausuren', lambda r: (mal.append(1), r.fulfill(json=lauf) if len(mal) == 1 else r.fulfill(status=401, json={'error':{'message':'Bitte anmelden.'}})))
    hin('klausuren/Statistik'); expect(ort.locator('[role=progressbar], .presse').first).to_be_visible()
    expect(ort.locator('[role=progressbar], .presse')).to_have_count(0, timeout=9000); seite.unroute('**/api/klausuren')
    # Zusammengelegte Fächer: Entfernen findet die Klausur auch, wenn sie noch im früheren Fach liegt
    seite.evaluate("""async()=>{let k; let feb; await unterlagenAendern('Statistik',l=>{k=l.find(d=>/Juli/.test(d.datei));feb=l.find(d=>/Februar/.test(d.datei));return l.filter(d=>d!==k)}); await unterlagenAendern('Statistik alt',l=>[...l,k,{...feb,text:feb.text.replace(/\\d+ Minuten/,'33 Minuten')}]); await teileSetzen('Statistik alt','*','Statistik','ok')}""")
    hin('klausuren/Statistik'); ort.get_by_role('link', name=re.compile('Juli 2025')).first.click()
    seite.once('dialog', lambda d: d.accept()); ort.get_by_text('Diese Klausur', exact=True).click(); ort.get_by_role('button', name='Entfernen').click()
    expect(ort.locator('.kl-blaetter a.kl-blatt')).to_have_count(2, timeout=15000)
    assert seite.evaluate("gh('faecher/Statistik alt.json',{frisch:true}).then(t=>JSON.parse(t).dateien.length)") == 1
    # Am Handy passt alles hinein
    seite.set_viewport_size({'width':360,'height':720})
    for ziel in ('klausuren', 'klausuren/Statistik', 'klausuren/Statistik/ueben', 'klausuren/Statistik/k/Hochgeladen%2FStatistik_Februar_2026.txt'):
        hin(ziel); expect(ort.locator('.kl-blatt, .kl-faecher, .kl-tisch, .kl-bogen').first).to_be_visible(); bild('klausuren-handy-'+re.sub(r'\W+', '-', ziel)[:30])
    # Entfernen nimmt die Aufgaben mit. Heißt im zusammengelegten Fach eine andere genauso, bleibt sie und kommt zum Vorschein
    expect(ort.locator('.unterzeile')).to_contain_text('60 Minuten')
    seite.once('dialog', lambda d: d.accept())
    ort.get_by_text('Diese Klausur', exact=True).click()
    ort.get_by_role('button', name='Entfernen').click()
    seite.wait_for_function("klausurWissen('Statistik',true).then(x=>{const l=KM.klausuren(x.K);return l.length===2&&l.some(k=>k.minuten===33&&k.aufgaben.every(a=>a.sicher))})", timeout=20000)
    seite.once('dialog', lambda d: d.accept()); hin('klausuren/Statistik'); ort.get_by_role('link', name=re.compile('Februar 2026')).first.click()
    ort.get_by_text('Diese Klausur', exact=True).click(); ort.get_by_role('button', name='Entfernen').click()
    expect(ort.locator('.kl-blaetter a.kl-blatt')).to_have_count(1, timeout=15000)
    # Eine Aufgabe ohne Thema endet auch nach einer falschen Antwort, und was noch nicht gelöst ist, gibt es nicht mit Uhr
    a = seite.evaluate("""async()=>{const x=await klausurWissen('Statistik'),k=KM.klausuren(x.K)[0],a=k.aufgaben.find(a=>a.art==='rechnung');a.themen=[];location.hash=klausurAdresse('Statistik','a',a.id);
        return {text:a.text,themen:[],art:a.art,zahl:a.zahl,tun:a.schritte.map(s=>s.tun),datei:k.datei}}""")
    assert eine(False, a) == 'Noch nicht ganz.'
    seite.evaluate("async datei=>{const x=await klausurWissen('Statistik');delete x.K.klausuren[datei].aufgaben[0].sicher;location.hash=klausurAdresse('Statistik','k',datei)}", a['datei'])
    expect(ort.get_by_role('button', name='Auch lösen')).to_be_visible(); expect(ort.get_by_role('link', name='Mit Uhr schreiben')).to_have_count(0)
    # Der Link aus WhatsApp zeigt das Beispiel auch dem, der hier schon ein Konto hatte und abgemeldet ist
    seite.evaluate("fetch('/api/abmelden',{method:'POST'})"); hin('klausuren/!beispiel')
    expect(ort.locator('.kl-stand h2')).to_have_text('Heute hättest du noch keine bestanden')
    assert not fehler, fehler
    kontext.close()


def google_attrappe():
    class A(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            q = dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query))
            GOOGLE['anfrage'] = q
            zurueck = {'state': q['state'], **({'code': q['nonce']} if GOOGLE['wer'] else {'error': 'access_denied'})}
            self.send_response(302)
            self.send_header('Location', q['redirect_uri']+'?'+urllib.parse.urlencode(zurueck))
            self.end_headers()
        def do_POST(self):
            f = dict(urllib.parse.parse_qsl(self.rfile.read(int(self.headers['Content-Length'])).decode()))
            wer = dict(iss='https://accounts.google.com', aud=f['client_id'], exp=time.time()+3600, nonce=f['code'], sub=GOOGLE['wer'][0], email=GOOGLE['wer'][1], email_verified=True)
            text = json.dumps({'id_token': 'x.'+base64.urlsafe_b64encode(json.dumps(wer).encode()).decode().rstrip('=')+'.x'}).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(text)))
            self.end_headers()
            self.wfile.write(text)
        def log_message(self, *_): pass
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), A)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{s.server_port}'


def google_pruefen(browser, url):
    """„Weiter mit Google“: neu, wiederkommen, abbrechen, verbinden, neben den gewählten Folien, aus der Windows-App, löschen."""
    fehler, bilder = [], os.getenv('BETA_BILDER')
    def neu(app=False):
        k = browser.new_context(viewport={'width':1260,'height':910}, service_workers='block', reduced_motion='reduce', **({'user_agent':'Mozilla/5.0 Chrome/140 LernhelferApp/1.0.0'} if app else {}))
        s = k.new_page()
        s.set_default_timeout(5000)
        s.on('pageerror', lambda e: fehler.append(str(e)))
        return s
    def bild(s, name):
        for zusatz, breite, dunkel in (('hell',1260,False), ('dunkel',1260,True), ('handy',390,False)):
            s.set_viewport_size({'width':breite,'height':910})
            s.evaluate("d => { localStorage.setItem('thema', d ? 'dunkel' : 'hell'); aussehen(); }", dunkel)
            s.wait_for_timeout(400)
            assert s.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), name+zusatz
            if bilder:
                s.screenshot(path=str(Path(bilder)/f'google-{name}-{zusatz}.png'))
        s.set_viewport_size({'width':1260,'height':910})
    knopf = lambda s: s.locator('main .google:visible')
    ich = lambda s: s.evaluate("fetch('/api/ich').then(r=>r.ok?r.json():null)")

    # Neu: erst die Zustimmung, dann das Konto, danach dorthin, wo man hinwollte
    s = neu()
    s.goto(url+'/app#/registrieren')
    expect(knopf(s)).to_have_text('Weiter mit Google')
    bild(s, 'registrieren')
    s.goto(url+'/app#/anmelden')
    bild(s, 'anmelden')
    GOOGLE['wer'] = None
    knopf(s).click()
    expect(s.locator('#status')).to_contain_text('abgebrochen')
    expect(s.locator('#ei-titel')).to_have_text('Anmelden')
    bild(s, 'abgebrochen')
    s.goto(url+'/app#/suche')
    s.goto(url+'/app#/registrieren')
    GOOGLE['wer'] = ('1', 'neu@gmail.com')
    knopf(s).click()
    expect(s.locator('#ei-schlagzeile')).to_contain_text('neu@gmail.com')
    bild(s, 'neu')
    s.get_by_role('button', name='Konto erstellen').click()
    expect(s.locator('.gast-konto .fehlertext:visible')).to_contain_text('AGB')
    assert ich(s) is None
    s.locator('input[name=agb]').check()
    s.get_by_role('button', name='Konto erstellen').click()
    expect(s.locator('#suche')).to_be_visible()
    assert ich(s)['email'] == 'neu@gmail.com'
    # Wiederkommen: ein Klick
    zweites = neu()
    zweites.goto(url+'/app#/anmelden')
    knopf(zweites).click()
    zweites.wait_for_function("()=>typeof ICH!=='undefined' && ICH?.email==='neu@gmail.com'")
    # Falscher Link oder zu lange gewartet: kein leeres Formular
    fremd = neu()
    fremd.goto(url+'/app#/google')
    expect(fremd.locator('#ei-titel')).to_have_text('Anmelden')
    expect(fremd.locator('#status')).to_contain_text('Tipp bitte noch einmal')

    # Es gibt schon ein Konto: einmal das Passwort
    fremd.evaluate("fetch('/api/registrieren',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'alt@student.uibk.ac.at',passwort:'nur-lokales-testkonto',agb:true})})")
    v = neu()
    GOOGLE['wer'] = ('2', 'alt@student.uibk.ac.at')
    v.goto(url+'/app#/anmelden')
    knopf(v).click()
    expect(v.locator('#ei-titel')).to_have_text('Mit Google verbinden')
    bild(v, 'verbinden')
    v.locator('.gast-konto input[name=passwort]').fill('nur-lokales-testkonto')
    v.get_by_role('button', name='Verbinden und anmelden').click()
    v.wait_for_function("()=>typeof ICH!=='undefined' && ICH?.google && ICH.email==='alt@student.uibk.ac.at'")

    # Folien schon gewählt: Google läuft daneben, die Dateien bleiben
    f = neu()
    GOOGLE['wer'] = ('3', 'folien@gmail.com')
    f.goto(url+'/app#/unterlagen')
    f.locator('input[type=file]').first.set_input_files({'name':'Statistik 01.txt','mimeType':'text/plain','buffer':b'Der Mittelwert ist die Summe geteilt durch die Anzahl der Werte.'})
    form = f.locator('form.bl-neu')
    expect(form).to_be_visible()
    bild(f, 'folien')
    form.get_by_label('Fach').fill('')
    knopf(f).click()
    expect(form.locator('.fehlertext')).to_be_visible()
    form.get_by_label('Fach').fill('Statistik')
    with f.context.expect_page() as p:
        knopf(f).click()
    neben = p.value
    neben.locator('input[name=agb]').check()
    neben.get_by_role('button', name='Konto erstellen').click()
    f.wait_for_function("()=>ICH?.email==='folien@gmail.com' && !!R.Statistik")
    f.wait_for_timeout(300)
    assert neben.is_closed()

    # Aus der Windows-App: Sie öffnet den Browser, dort gibt ein Knopf den Code zurück, und mit dem ist die App angemeldet
    app = neu(app=True)
    app.add_init_script("window.anApp=[];window.chrome=window.chrome||{};chrome.webview={addEventListener(){},postMessage:x=>anApp.push(x)};")
    app.goto(url+'/app#/registrieren')
    app.evaluate('anApp.length=0')
    knopf(app).click()
    assert app.evaluate('anApp') == ['google']
    expect(app.locator('.g-teil')).to_contain_text('Dein Browser öffnet sich')
    bild(app, 'app')
    draussen = neu()
    GOOGLE['wer'] = ('4', 'app@gmail.com')
    draussen.goto(url+'/api/google?ziel=%23/in-app')
    draussen.locator('input[name=agb]').check()
    draussen.get_by_role('button', name='Konto erstellen').click()
    expect(draussen.locator('#ei-titel')).to_have_text('Zurück zur App')
    bild(draussen, 'in-app')
    with draussen.expect_response('**/api/handy') as r:
        draussen.get_by_role('button', name='In der App weitermachen').click()
    app.goto(url+'/app#handy='+r.value.json()['token'])
    app.wait_for_function("()=>typeof ICH!=='undefined' && ICH?.email==='app@gmail.com'")

    # Löschen ohne Passwort: noch einmal zu Google, dann ist der Kasten offen
    GOOGLE['wer'] = ('1', 'neu@gmail.com')
    s.goto(url+'/app#/einstellungen')
    expect(s.locator('#ei-schlagzeile')).to_contain_text('auch mit Google')
    s.get_by_text('Konto löschen', exact=True).first.click()
    s.get_by_role('link', name='Mit Google bestätigen').click()
    expect(s.get_by_text('Mit Google bestätigt.')).to_be_visible()
    if bilder:
        s.locator('#k-weg-teil').screenshot(path=str(Path(bilder)/'google-loeschen.png'))
    s.route('**/api/konto-loeschen', lambda r: r.fulfill(status=403, json={'error':{'message':'Das Passwort stimmt nicht.'}}), times=1)  # die zehn Minuten sind um
    s.route('**/api/ich', lambda r: r.fulfill(json={**r.fetch().json(), 'frisch':False}))
    s.locator('#k-weg-teil').get_by_role('button', name='Konto löschen').click()
    expect(s.get_by_text('Die Bestätigung mit Google ist abgelaufen.')).to_be_visible()
    s.get_by_text('Konto löschen', exact=True).first.click()
    s.unroute('**/api/ich')
    s.get_by_role('link', name='Mit Google bestätigen').click()
    expect(s.get_by_text('Mit Google bestätigt.')).to_be_visible()
    s.locator('#k-weg-teil').get_by_role('button', name='Konto löschen').click()
    s.wait_for_function("()=>typeof ICH!=='undefined' && !ICH")
    assert ich(s) is None
    fehler[:] = [f for f in fehler if '403' not in str(f)]
    assert not fehler, fehler
    print('Google ok')


def gesicht_pruefen(browser, url):
    """Die zweite Oberfläche am Handy: vorn die Ausgaben statt einer Frage, unten vier Ziele mit Symbol, das Netz öffnet mit allen Fächern."""
    url = url.replace('//localhost', '//lernfaul.localhost')
    kontext = browser.new_context(viewport={'width':390,'height':844}, has_touch=True, is_mobile=True, reduced_motion='reduce', service_workers='block')
    s = kontext.new_page()
    s.set_default_timeout(5000)
    fehler = []
    s.on('pageerror', lambda e: fehler.append(str(e)))
    s.goto(url+'/app')
    def api(pfad, daten, methode='POST'):
        return s.evaluate("""async([pfad,daten,method])=>{const r=await fetch('/api/'+pfad,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(daten)});
            if(!r.ok)throw Error(r.status+' '+await r.text());return r.json()}""", [pfad, daten, methode])
    api('registrieren', {'email':'gesicht-probe@student.uibk.ac.at','passwort':'nur-lokales-testkonto','agb':True})
    for fach, alt in (('VWL', 1), ('Mathematik', 3)):
        meta = {'schlagzeile':f'Neues aus {fach}', 'termine':[], 'begriffe':[{'begriff':f'{fach} {i}','definition':f'Das ist Nummer {i}'} for i in range(40)]}
        md = '## Zusammenfassung\n**Das Wichtigste**\n- Eins ist so.\n- Zwei ist so.\n\n### Umsatz\nText.\n\n#### Check: Was ist der Umsatz?\nPreis mal Menge.\n\n```json\n'+json.dumps(meta)+'\n```'
        for pfad, text in ((f'faecher/{fach}.json', json.dumps({'dateien':[{'datei':'Probe.pdf','art':'folien','text':'Text der Vorlesung. '*30,'hochgeladen':str(datetime.date.today()),'lesart':2}]})),
                           (f'lernseiten/{fach}/{datetime.date.today()-datetime.timedelta(days=alt)}.md', md)):
            api(f'gh/repos/lernhelfer/konto/contents/{pfad}', {'content':base64.b64encode(text.encode()).decode()}, 'PUT')
    s.goto(url+'/app#/')
    s.reload()
    expect(s.locator('#tagneu .vo-gross')).to_contain_text('Neues aus VWL')
    expect(s.locator('#tagneu .vo-zeile')).to_have_count(2)
    expect(s.locator('#tagneu .t-quiz')).to_have_count(0)
    s.goto(url+'/app#/anmelden')  # als Lesezeichen gemerkt und längst angemeldet: kein „Diese Seite gibt es nicht“
    s.reload()
    expect(s.locator('#tagneu .vo-gross')).to_be_visible()
    expect(s.locator('#status')).not_to_contain_text('gibt es nicht')
    assert s.locator('.tabs > *').evaluate_all("l => l.filter(x => x.offsetWidth).map(x => [x.textContent.trim(), !!x.querySelector('svg.ic')])") == [[t, True] for t in ('Vorlesungen', 'Mitschrift', 'Üben', 'Mehr')]
    s.locator('.tabs').get_by_text('Üben').tap()
    expect(s).to_have_url(url+'/app#/karten')
    s.locator('#tab-mehr').tap()
    assert s.locator('.navi:not(#nav-faecher) > a').evaluate_all("l => l.filter(x => x.offsetWidth && !x.querySelector('svg.ic')).map(x => x.textContent)") == []
    s.locator('.navi').get_by_text('Begriffsnetz').tap()
    expect(s.locator('.ne-fach')).to_have_count(2)
    expect(s).to_have_url(url+'/app#/netz')
    assert s.evaluate('document.documentElement.scrollWidth') <= 390
    assert not fehler, fehler
    kontext.close()


if __name__ == '__main__':
    proben = (gesicht_pruefen, google_pruefen, pruefen, klausuren_pruefen, neukunde_pruefen, bewegung_pruefen, ehrlich_pruefen, fenster_pruefen, umzug_pruefen, hoeren_pruefen, vortrag_pruefen, mitschrift_pruefen, ueben_pruefen, startseite_pruefen, bote_pruefen, abgleich_pruefen, studium_pruefen, fachart_pruefen, netz_pruefen, netzseite_pruefen, suche_pruefen, kurswahl_pruefen, lesen_pruefen, lernzettel_pruefen, semesterplan_pruefen, pruefung_pruefen, pruefungslagen_pruefen, uebung_pruefen, termine_pruefen, bremse_pruefen, plan_pruefen, einstieg_pruefen, anmeldung_pruefen, konto_pruefen, mac_pruefen, fehler_pruefen)
    nur = os.getenv('BETA_NUR')  # eine Probe allein: BETA_NUR=bote_pruefen
    if not nur:  # jede mit eigenem Server: Gemeinsam teilen sie sich Konten und das Start-Geschenk je Netz
        sys.exit(max(subprocess.run([sys.executable, __file__], env={**os.environ, 'BETA_NUR': p.__name__}).returncode for p in proben))
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port = sock.getsockname()[1]
    with tempfile.TemporaryDirectory() as daten, sync_playwright() as pw:
        env = {k:v for k,v in os.environ.items() if not k.startswith('LH_')}
        os.environ['BETA_DATEN'] = daten
        env.update(LH_DATEN=daten,LH_HOST='127.0.0.1',LH_PORT=str(port),LH_KLAUSUREN='1',
                   LH_URL=f'http://localhost:{port}',LH_OR_URL='http://127.0.0.1:1',LH_LFU_URL=lfu_attrappe(),LH_LFU_PAUSE_MS='1')
        if nur == 'google_pruefen':  # sonst stünde der Knopf in jeder Probe
            google = google_attrappe()
            env.update(LH_GOOGLE_ID='test',LH_GOOGLE_GEHEIM='test',LH_GOOGLE_HIN=google+'/auth',LH_GOOGLE_TOKEN=google+'/token')
        if nur == 'klausuren_pruefen':
            with socket.socket() as sock:
                sock.bind(('127.0.0.1',0))
                ki_port = str(sock.getsockname()[1])
            ki = subprocess.Popen(['node',str(Path(__file__).with_name('klausur.probe.mjs')),ki_port])
            env.update(LH_OR_URL='http://127.0.0.1:'+ki_port,LH_OR_KEY='probe',LH_NEU_ULTRA='60')
        server = subprocess.Popen(['node',str(Path(__file__).with_name('server.mjs'))],env=env)
        try:
            browser = pw.chromium.launch(executable_path=os.getenv('BETA_CHROMIUM'),
                                         args=['--host-resolver-rules=MAP *localhost 127.0.0.1',
                                               '--log-file='+str(Path(daten)/'chromium.log')])
            for _ in range(60):
                try:
                    with socket.create_connection(('127.0.0.1',port),timeout=.2):
                        break
                except OSError:
                    time.sleep(.1)
            next(p for p in proben if p.__name__ == nur)(browser, f'http://localhost:{port}')
            browser.close()
        finally:
            server.terminate()
            server.wait()
            if nur == 'klausuren_pruefen': ki.terminate()
