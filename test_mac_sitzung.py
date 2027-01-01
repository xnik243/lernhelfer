"""Die gespeicherte OLAT-Sitzung am echten Mac: CommonCrypto und Schlüsselbund, nichts nachgebaut. Läuft nur dort (.github/workflows/mac.yml).
  python test_mac_sitzung.py [alte holen.py]   mit der Fassung davor: Ihre Datei darf die neue nicht aus dem Tritt bringen"""
import importlib.util, json, os, subprocess, sys, tempfile
from pathlib import Path

import holen

assert sys.platform == "darwin", "nur am Mac"
k, iv, klar = bytes.fromhex("603deb1015ca71be2b73aef0857d77811f352c073b6108d72d9810a30914dff4"), bytes(range(16)), bytes.fromhex("6bc1bee22e409f96e93d7e117393172a")
assert holen._aes(k, iv, klar, True)[:16].hex() == "f58c4c04d6e5f1ba779eabfb5f7bfbd6", "NIST SP 800-38A F.2.5"
# dasselbe Ergebnis wie ein fremdes AES, in jeder Länge rund um die Blockgrenze und bei großen Dateien
for n in [*range(0, 50), 4095, 4096, 300_000]:
    daten = os.urandom(n)
    c = holen._aes(k, iv, daten, True)
    fremd = subprocess.run(["openssl", "enc", "-aes-256-cbc", "-K", k.hex(), "-iv", iv.hex()], input=daten, capture_output=True, check=True).stdout
    assert c == fremd and holen._aes(k, iv, c, False) == daten, n
    blob = holen.versiegeln(k, daten)
    assert holen.entsiegeln(k, blob) == daten
    for falsch in (blob[:-1] + bytes([blob[-1] ^ 1]), bytes([blob[0] ^ 1]) + blob[1:], blob[:40], blob[:-16], b""):
        try:
            holen.entsiegeln(k, falsch)
        except ValueError:
            continue
        raise AssertionError("verändert, aber angenommen")

zustand = {"cookies": [{"name": f"c{i}", "value": "geheim123ü" * 50, "domain": "lms.uibk.ac.at"} for i in range(200)], "origins": []}
ctx = type("Ctx", (), {"storage_state": lambda self: zustand})()
holen.SCHLUESSELBUND_SITZUNG = "Lernhelfer OLAT Sitzung (Test)"
with tempfile.TemporaryDirectory() as t:
    def hin(modul):
        modul.SCHLUESSELBUND_SITZUNG, modul.SITZUNG, modul.SITZUNG_ALT = holen.SCHLUESSELBUND_SITZUNG, Path(t) / ".olat-sitzung", Path(t) / ".olat-sitzung.json"
    hin(holen)
    try:
        assert holen.sitzung_lesen() is None, "noch nichts da"
        if len(sys.argv) > 1:
            spec = importlib.util.spec_from_file_location("alt", sys.argv[1])
            alt = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(alt)
            hin(alt)
            alt.sitzung_speichern(ctx)
            assert alt.sitzung_lesen() == zustand, "die alte Fassung konnte es schon nicht"
            assert holen.sitzung_lesen() is None, "alte Datei: neu einloggen, kein Absturz"
            print("Datei der Fassung davor: wird abgelehnt, ohne Absturz")
        holen.sitzung_speichern(ctx)  # Schlüssel aus dem echten Schlüsselbund, derselbe wie davor
        assert holen.sitzung_lesen() == zustand and b"geheim123" not in holen.SITZUNG.read_bytes()
        # der nächste Lauf ist ein eigener Prozess
        code = "import holen,sys,pathlib,json; holen.SCHLUESSELBUND_SITZUNG=sys.argv[1]; holen.SITZUNG=pathlib.Path(sys.argv[2]); print(len(holen.sitzung_lesen()['cookies']))"
        assert subprocess.run([sys.executable, "-c", code, holen.SCHLUESSELBUND_SITZUNG, str(holen.SITZUNG)], capture_output=True, text=True, check=True).stdout.strip() == "200"
        if len(sys.argv) > 1:
            assert alt.sitzung_lesen() is None, "auch zurück auf die alte Fassung: neu einloggen, kein Absturz"
    finally:
        subprocess.run(["security", "delete-generic-password", "-s", holen.SCHLUESSELBUND_SITZUNG], capture_output=True)
print("ok Sitzung am Mac,", os.uname().machine, sys.version.split()[0])
