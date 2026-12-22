"""Lokale Browserprobe mit einer leeren Datenbank. Benötigt Python-Playwright und Chromium."""
import base64
import datetime
import json
import os
import re
from pathlib import Path
import socket
import subprocess
import tempfile
import time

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

    seite.goto(url+'/')
    expect(seite.locator('.bl-gast')).to_be_visible()
    bild('gast')
    knopf('Ja').click()
    expect(seite.locator('.bl-rechnung')).to_contain_text('1.045')
    seite.wait_for_timeout(460)
    bild('antwort')
    seite.set_viewport_size({'width':375, 'height':780})
    bild('handy')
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
    expect(seite.locator('.bl-jetzt')).to_contain_text('VWL')
    expect(seite.locator('.t-quiz')).to_contain_text('VWL')
    expect(seite.locator('#tagneu .t-work')).to_contain_text('OLAT ·')
    bild('tag')
    seite.get_by_text('Einfach anfangen',exact=True).click()
    expect(seite.locator('.bl-lesen')).to_contain_text('Preiselastizität')
    bild('los')
    knopf('Jetzt ausprobieren').click()
    seite.locator('.bl-probe').get_by_text('Ja',exact=True).click()
    expect(seite.locator('.bl-probe')).to_contain_text('1.045')
    expect(seite.locator('.bl-probe')).to_contain_text('drei Tagen')
    knopf('Nächste Frage').click()
    knopf('Lösung zeigen').click()
    expect(seite.locator('.bl-probe')).to_contain_text('4,5')
    knopf('Konnte ich').click()
    expect(seite.locator('.bl-probe')).to_contain_text('drei Tagen')
    knopf('Ich hab 2 Minuten').click()
    expect(seite.locator('.bl-kurz li')).to_have_count(3)
    bild('kurz')
    knopf('Ich war nicht da').click()
    expect(seite.locator('.artikel .lernteil[open]')).to_contain_text('Preiselastizität')
    bild('lang')
    seite.locator('.artikel .lernteil summary').filter(has_text='Gewinn').first.click()
    seite.locator('.artikel .lernteil').filter(has_text='Gewinn').last.get_by_text('Diesen Teil üben').click()
    expect(seite.locator('.bl-training')).to_contain_text('Gewinn')
    seite.locator('.bl-training summary').first.click()
    seite.locator('.bl-training textarea').fill('Meine Antwort')
    knopf('Ich hab 2 Minuten').click()
    knopf('Ich muss das können').click()
    expect(seite.locator('.bl-training textarea')).to_have_value('Meine Antwort')
    bild('test')
    seite.set_viewport_size({'width':375, 'height':780})
    bild('mobiltest')
    seite.goto(url+'/app#/')
    expect(seite.locator('.bl-jetzt')).to_be_visible()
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
    seite.goto(url+'/app#/')
    seite.reload()
    expect(seite.locator('.bl-stellen')).to_contain_text('1 markiert')
    seite.clock.set_fixed_time(datetime.datetime.combine(heute+datetime.timedelta(days=1), datetime.time(8,0)))
    seite.reload()
    expect(seite.locator('.bl-stellen')).to_contain_text('1 fällig')
    bild('wiederholen')
    knopf('Fällige üben').click()
    expect(seite.locator('.bl-stellen img')).to_be_visible()
    bildstelle = seite.locator('.bl-stellen img')
    expect(bildstelle).to_have_attribute('src',re.compile('^data:image/jpeg;base64,'))
    assert bildstelle.evaluate('async img=>{await img.decode();return img.naturalWidth>0}')
    seite.locator('.bl-stellen').get_by_text('Lösung zeigen').click()
    expect(seite.locator('.bl-stellen')).to_contain_text('Preis mal Menge')
    seite.locator('.bl-stellen').get_by_text('Konnte ich').click()
    expect(seite.locator('.bl-stellen')).to_contain_text('In drei Tagen')
    seite.locator('.bl-stellen').get_by_text('Ins Heft').click()
    expect(seite.locator('#heft .h-paper').first).to_be_visible()
    seite.goto(url+'/app#/')
    expect(seite.locator('.bl-stellen')).to_contain_text('0 fällig')
    seite.locator('.bl-stellen summary').click()
    seite.locator('.bl-stellen').get_by_text('Entfernen').click()
    expect(seite.locator('.bl-stellen')).to_have_count(0)
    seite.reload()
    expect(seite.locator('#tagneu .t-work')).to_be_visible()
    expect(seite.locator('.bl-stellen')).to_have_count(0)
    print('Lasso, Sichern und Wiederholen ok')
    # Hochladen von Hand: beta/lesen.js liest PDF und Text auf dem Gerät aus, gespeichert wird in der Fachdatei
    blatt = kontext.new_page()
    blatt.set_content('<p style="break-after:page">Der Gewinn ist Erlös minus Kosten.</p><svg width="300" height="200"><path d="M0 0L300 200" stroke="#000"/></svg>')
    pdf = blatt.pdf()
    blatt.close()
    seite.set_viewport_size({'width':1260, 'height':910})
    seite.goto(url+'/app#/unterlagen')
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
            seite.goto(url+'/app#/'+fach+'/'+datei.stem+'/kurz/0')
            seite.reload()
            expect(seite.locator('.bl-kurz li')).to_have_count(3)
            assert seite.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
            knopf('Ich muss das können').click()
            expect(seite.locator('.bl-training')).to_be_visible()
            assert seite.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
            print('Lokaler Archivtest ok',fach)
    assert not fehler, fehler
    kontext.close()


if __name__ == '__main__':
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port = sock.getsockname()[1]
    with tempfile.TemporaryDirectory() as daten, sync_playwright() as pw:
        env = {k:v for k,v in os.environ.items() if not k.startswith('LH_')}
        env.update(LH_DATEN=daten,LH_HOST='127.0.0.1',LH_PORT=str(port),
                   LH_URL=f'http://localhost:{port}',LH_OR_URL='http://127.0.0.1:1')
        server = subprocess.Popen(['node',str(Path(__file__).with_name('server.mjs'))],env=env)
        try:
            browser = pw.chromium.launch(executable_path=os.getenv('BETA_CHROMIUM'),
                                         args=['--host-resolver-rules=MAP beta.localhost 127.0.0.1',
                                               '--log-file='+str(Path(daten)/'chromium.log')])
            for _ in range(60):
                try:
                    with socket.create_connection(('127.0.0.1',port),timeout=.2):
                        break
                except OSError:
                    time.sleep(.1)
            pruefen(browser,f'http://beta.localhost:{port}')
            browser.close()
        finally:
            server.terminate()
            server.wait()
