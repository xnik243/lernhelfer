"""Lernhelfer Beta: nur freigegebene Kurs-PDFs aus dem vorhandenen lokalen Download.
Kein Browser, kein OLAT-Zugriff. Eigenes Gerätetoken, unabhängig von der Anmeldung.
"""
import base64, hashlib, json, os, re, subprocess, sys
from pathlib import Path
from urllib.request import build_opener, HTTPRedirectHandler, Request
from urllib.parse import urlencode
from urllib.error import HTTPError

ROOT = Path(__file__).resolve().parent
ALT = ROOT.parent / "Lernhelfer" / "material"
ADRESSE = "https://beta.lernhelfer.xyz/api/original"
BUND = "Lernhelfer Beta Folien"

def _dpapi(daten, verschluesseln):
    import ctypes
    from ctypes import wintypes

    class Blob(ctypes.Structure):
        _fields_ = [("n", wintypes.DWORD), ("p", ctypes.POINTER(ctypes.c_char))]
    puffer = ctypes.create_string_buffer(daten, len(daten))
    rein, raus = Blob(len(daten), ctypes.cast(puffer, ctypes.POINTER(ctypes.c_char))), Blob()
    crypt = ctypes.WinDLL("crypt32")
    f = crypt.CryptProtectData if verschluesseln else crypt.CryptUnprotectData
    if not f(ctypes.byref(rein), None, None, None, None, 1, ctypes.byref(raus)):  # 1 = nie mit einem Dialog nachfragen
        raise ctypes.WinError()
    try:
        return ctypes.string_at(raus.p, raus.n)
    finally:
        frei = ctypes.WinDLL("kernel32").LocalFree
        frei.argtypes = [ctypes.c_void_p]
        frei(raus.p)



class OhneUmleitung(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None

def anfrage(pfad, token="", body=None, methode="GET"):
    header = {"Content-Type": "application/json" if methode == "POST" else "application/octet-stream"}
    if token:
        header["Authorization"] = "Bearer " + token
    r = Request(ADRESSE + pfad, data=body, headers=header, method=methode)
    with build_opener(OhneUmleitung).open(r, timeout=90) as a:
        return json.load(a)

def koppeln(code):
    if code.startswith("PDF."):
        code = anfrage("/koppeln", body=json.dumps({"code": code[4:]}).encode(), methode="POST")["pdf"]
    if not re.fullmatch(r"[\w-]{43}", code):
        raise ValueError("Einmalcode ungültig")
    if sys.platform == "win32":
        (ROOT / "geraet.bin").write_bytes(_dpapi(code.encode(), True))
    else:
        subprocess.run(["security", "-i"], input=f'add-generic-password -U -s "{BUND}" -a lernhelfer -w {code}\n',
                       text=True, capture_output=True, check=True)
        if zugang()!=code:
            raise OSError("Schlüsselbund hat den Zugang nicht gespeichert.")

def zugang():
    if sys.platform == "win32":
        return _dpapi((ROOT / "geraet.bin").read_bytes(), False).decode()
    return subprocess.check_output(["security","find-generic-password","-s",BUND,"-w"],text=True).strip()

def abgleich(token, material=ALT, api=anfrage):
    liste = api("/liste",token)
    block = min(4000000, max(1, int(liste["block"])))
    anzahl = 0
    for d in liste["dateien"]:
        teile = [d["fach"], *d["datei"].split("/")]
        if len(teile)!=3 or any(t in (".","..","") or re.search(r"[\\/:\x00]",t) for t in teile):
            continue
        if teile[1].casefold() in ("tests","hochgeladen") or not teile[-1].lower().endswith(".pdf"):
            continue
        pfad = material.joinpath(*teile)
        if not pfad.is_file() or not pfad.resolve().is_relative_to(material.resolve()) or pfad.stat().st_size>80000000:
            continue
        with pfad.open("rb") as f:
            if f.read(5)!=b"%PDF-":
                continue
            f.seek(0)
            h = hashlib.file_digest(f,"sha256").hexdigest()
            if h == d.get("hash"):
                continue
            f.seek(0)
            n = (pfad.stat().st_size + block-1)//block
            for i in range(n):
                query = urlencode(dict(fach=d["fach"],datei=d["datei"],hash=h,n=i,teile=n))
                api("?"+query,token,f.read(block),"PUT")
            anzahl += 1
    return anzahl

if __name__=="__main__":
    if sys.platform=="darwin":
        import truststore
        truststore.inject_into_ssl()
    if "--koppeln" in sys.argv:
        koppeln(sys.stdin.readline().strip())
    else:
        try:
            print("Neue PDFs:", abgleich(zugang()))
        except HTTPError as e:
            sys.exit("PDF-Upload pausiert, siehe Konto in der Beta. HTTP " + str(e.code))