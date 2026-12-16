#!/bin/bash
# Richtet den OLAT-Abgleich auf einem Mac ein. Start: den Befehl aus der App (Einrichten bzw. Konto → Mac) ins Terminal einfügen;
# er setzt LH_REPO (beim Lernhelfer-Server auch LH_API) und LH_APP, die Adresse der App; den Zugangsschlüssel fragt das Skript ab.
# Braucht kein Administratorpasswort; alles landet in ~/Library/Lernhelfer, der automatische Abgleich ist ein launchd-Job.
# Nochmal starten = aktualisieren (Python und Kurse bleiben, holen.py und Zugang werden erneuert).
# Läuft mit dem bash 3.2 von macOS: keine Arrays, kein ${x,,}, kein mapfile.
set -euo pipefail

APP="${LH_APP:-https://xnik243.github.io/lernhelfer/}"
case "$APP" in */) ;; *) APP="$APP/" ;; esac
LH="${LH_ORT:-$HOME/Library/Lernhelfer}"  # LH_ORT: nur zum Testen
LABEL="at.lernhelfer.olat${LH_ORT:+.test}"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
PY="$LH/python/bin/python3"
# Python ohne Installer und ohne Admin-Rechte: python-build-standalone (wie uv), Fassung und Prüfsummen fest
PY_URL='https://github.com/astral-sh/python-build-standalone/releases/download/20260924/cpython-3.14.7%2B20260924-ARCH-apple-darwin-install_only.tar.gz'
PY_SHA_aarch64='d3da099bb2bdd57e2f5ff8496cb9827f7d92eee332b09f8dc93706dabfc51a96'
PY_SHA_x86_64='11ff6db91dadbf8544d437e617586ee5184382ce95e4a44b7a64864db48cfe87'

schritt() { printf '\n \033[36m%s/5  %s\033[0m\n' "$1" "$2"; }
info() { printf '      %s\n' "$1"; }
fehler() { printf '\n \033[31mFehler: %s\033[0m\n\n' "$1" >&2; exit 1; }
trap 'printf "\n \033[31mEtwas hat nicht geklappt (Zeile %s). Die Meldung oben und die Anleitung im Lernhelfer helfen weiter.\033[0m\n\n" "$LINENO" >&2' ERR

[ "$(uname -s)" = Darwin ] || fehler 'Das ist das Mac-Programm. Für Windows gibt es in der App die Datei „Lernhelfer-PC-einrichten“.'
pdf_einrichten() {
  [ -z "${LH_ORT:-}" ] || return 0
  [ -x "$PY" ] || fehler 'Bitte zuerst das OLAT-Programm einrichten.'
  local ort="$HOME/Library/LernhelferBetaFolien" label="at.lernhelfer.betafolien" domain="gui/$(id -u)"
  local plist="$HOME/Library/LaunchAgents/$label.plist"
  mkdir -p "$ort" "$HOME/Library/LaunchAgents"
  curl -fsS https://beta.lernhelfer.xyz/folien-pc.py -o "$ort/folien.neu"
  [ "$(shasum -a 256 "$ort/folien.neu" | cut -d ' ' -f1)" = "70628ed4a5bbc5276f81075d6238bce9f76b5377b691bd2ae46fe31447cf63a8" ] || fehler 'PDF-Zusatz unvollständig.'
  mv -f "$ort/folien.neu" "$ort/folien-pc.py"
  printf '%s\n' "$1" | "$PY" "$ort/folien-pc.py" --koppeln
  "$PY" - "$plist" "$label" "$ort" <<'PY'
import plistlib,sys
pfad,label,ort=sys.argv[1:]
with open(pfad,"wb") as f:
    plistlib.dump({"Label":label,"ProgramArguments":[sys.executable,ort+"/folien-pc.py"],"WorkingDirectory":ort,"StartInterval":1200,"RunAtLoad":True},f)
PY
  launchctl bootout "$domain/$label" 2>/dev/null || true
  launchctl bootstrap "$domain" "$plist"
}
if [ "${LH_REPO:-}" = "lernhelfer/pdf" ]; then
  printf 'Persönlichen Einmalcode für die Originalfolien einfügen und Enter drücken. '
  IFS= read -rs pdf_code
  [[ "$pdf_code" == PDF.* ]] || fehler 'Ungültiger Einmalcode.'
  pdf_einrichten "$pdf_code"
  echo 'Originalfolien verbunden.'
  exit 0
fi
# Schlüsselbund und Zeitplan sind geräteweit. Bestehende Installationen bleiben unangetastet.
if [ -z "${LH_ORT:-}" ]; then
  if { [ -e "$LH" ] || [ -n "${LH_ENTFERNEN:-}" ]; } && [ ! -f "$LH/.beta-installation" ]; then
    fehler 'Dieses Gerät nutzt die bisherige Version. Nutze in der Beta den PDF-Zusatz.'
  fi
  if [ -f "$LH/zugang.json" ] && ! grep -Fq 'https://beta.lernhelfer.xyz/api/gh' "$LH/zugang.json"; then
    fehler 'Deine bisherige Installation bleibt unverändert.'
  fi
fi
# LH_ENTFERNEN=1 (Befehl aus der App): alles wieder weg, was das Einrichten angelegt hat, auch die Einträge im Schlüsselbund.
if [ -n "${LH_ENTFERNEN:-}" ]; then
  printf '\n \033[33mLERNHELFER · OLAT-Abgleich vom Mac entfernen\033[0m\n'
  launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || launchctl unload "$PLIST" 2>/dev/null || true
  rm -f "$PLIST"
  info 'automatischen Abgleich (launchd) entfernt'
  pkill -f "$LH/" 2>/dev/null || true  # laufender Abgleich und sein Browser
  for DIENST in 'Lernhelfer OLAT' 'Lernhelfer OLAT Sitzung' 'Lernhelfer Zugang'; do
    while security delete-generic-password -s "$DIENST" >/dev/null 2>&1; do :; done
  done
  info 'gespeicherten Uni-Login, Sitzungs- und Speicher-Schlüssel aus dem Schlüsselbund gelöscht'
  [ -n "${LH_ORT:-}" ] || rm -f "$HOME/Desktop/Lernhelfer OLAT.command"
  [ -n "$LH" ] && rm -rf "$LH"
  info "Ordner $LH gelöscht (Programm, Zugang, OLAT-Sitzung, Browser-Profil)"
  if [ -d "$HOME/Library/Caches/ms-playwright" ]; then
    info 'Übrig ist ~/Library/Caches/ms-playwright (Chromium, etwa 250 MB). Brauchst du es nicht für andere Programme:'
    info 'rm -rf ~/Library/Caches/ms-playwright'
  fi
  printf '\n \033[32mFertig. Der Lernhelfer-Abgleich ist von diesem Mac entfernt.\033[0m\n'
  echo ' Deine Unterlagen in der App bleiben. Löschen: in der App unter Konto → Konto löschen (ohne Server: dein Daten-Repo bei GitHub).'
  echo
  exit 0
fi
# Der Zugangsschlüssel steht nicht im Befehl (sonst bliebe er im Terminal-Verlauf), sondern wird hier unsichtbar eingefügt.
# Ältere Befehle mit LH_TOKEN='…' davor gehen weiter.
if [ -z "${LH_TOKEN:-}" ]; then
  printf '\n \033[33mJetzt in der App auf „Zugangsschlüssel kopieren“ tippen, hier mit ⌘ V einfügen und Enter drücken.\033[0m\n'
  printf ' Der Schlüssel bleibt beim Einfügen unsichtbar.\n Zugangsschlüssel: '
  IFS= read -rs LH_TOKEN || true
  echo
  LH_TOKEN="$(printf '%s' "$LH_TOKEN" | tr -d '[:space:]')"
fi
export LH_TOKEN
case "${LH_REPO:-}${LH_TOKEN:-}" in *undefined*|'') fehler 'Bitte den ganzen Befehl aus der App kopieren (Einrichten bzw. Konto → Mac) und hier einfügen.' ;; esac
[ -n "${LH_REPO:-}" ] && [ -n "${LH_TOKEN:-}" ] || fehler 'Bitte den ganzen Befehl aus der App kopieren (Einrichten bzw. Konto → Mac) und hier einfügen.'
MACOS="$(sw_vers -productVersion)"
[ "${MACOS%%.*}" -ge 12 ] || fehler "Der Abgleich braucht macOS 12 (Monterey) oder neuer, dieser Mac hat $MACOS."
ARCH="$(uname -m)"
if [ "$(sysctl -in sysctl.proc_translated 2>/dev/null || true)" = 1 ]; then ARCH=arm64; fi  # Terminal unter Rosetta: trotzdem die Apple-Silicon-Fassung
case "$ARCH" in arm64) ARCH=aarch64; SHA="$PY_SHA_aarch64" ;; x86_64) SHA="$PY_SHA_x86_64" ;; *) fehler "Unbekannter Prozessor: $ARCH" ;; esac

printf '\n \033[33mLERNHELFER · OLAT-Abgleich für den Mac einrichten\033[0m\n'
echo ' Dauert beim ersten Mal 5 bis 15 Minuten. Fenster bitte offen lassen.'
mkdir -p "$LH"
[ -n "${LH_ORT:-}" ] || touch "$LH/.beta-installation"

schritt 1 'Python laden (einmalig, etwa 27 MB)'
if "$PY" -c 'import sys; assert sys.version_info >= (3, 12)' 2>/dev/null; then info 'schon da'; else
  rm -rf "$LH/python" "$LH/python.tgz"
  curl -fL --retry 3 --progress-bar -o "$LH/python.tgz" "${PY_URL/ARCH/$ARCH}" || fehler 'Python ließ sich nicht laden. Internetverbindung prüfen und nochmal starten.'
  [ "$(shasum -a 256 "$LH/python.tgz" | cut -d' ' -f1)" = "$SHA" ] || { rm -f "$LH/python.tgz"; fehler 'Die Python-Datei kam nicht vollständig an. Bitte nochmal starten.'; }
  tar -xzf "$LH/python.tgz" -C "$LH"
  rm -f "$LH/python.tgz"
  "$PY" -V >/dev/null || fehler 'Python ließ sich nicht starten.'
fi

schritt 2 'Browser-Steuerung und PDF-Leser installieren'
"$PY" -m pip install --quiet --upgrade --disable-pip-version-check --only-binary=:all: playwright==1.64.1 pypdf==6.21.2 truststore \
  || fehler 'Die Pakete ließen sich nicht installieren. Internetverbindung prüfen und nochmal starten.'
if [ -d '/Applications/Google Chrome.app' ]; then info 'Browser für OLAT: Google Chrome'
else
  info 'Google Chrome ist nicht da, darum lädt der Lernhelfer sein eigenes Chromium (einmalig, etwa 250 MB).'
  "$PY" -m playwright install chromium || fehler 'Chromium ließ sich nicht laden. Internetverbindung prüfen und nochmal starten.'
fi

schritt 3 'Lernhelfer-Abgleich laden und verbinden'
curl -fsSL --retry 3 -o "$LH/holen.py.neu" "${APP}holen.py" || fehler 'holen.py ließ sich nicht laden. Internetverbindung prüfen und nochmal starten.'
curl -fsSL --retry 3 -o "$LH/holen.py.sig" "${APP}holen.py.sig" || fehler 'holen.py ließ sich nicht laden. Internetverbindung prüfen und nochmal starten.'
# prüft holen.py vor dem ersten Start wie das Selbst-Update (derselbe Prüfcode wie in einrichten.ps1)
"$PY" - "$LH/holen.py.neu" "$LH/holen.py.sig" <<'PY' || { rm -f "$LH/holen.py.neu" "$LH/holen.py.sig"; fehler 'holen.py kam nicht vollständig oder nicht in der signierten Fassung an. In ein paar Minuten nochmal starten.'; }
# Ed25519 nach RFC 8032 wie signatur_gilt() in holen.py; Schluessel fest hier drin, nicht aus der geladenen Datei
import base64, hashlib, sys
A = bytes.fromhex("8c6bd24b77cc4aa64b4fe9086dbf723a72b10e058cd0a7ca6b09852de9a4be39")
P, L = 2**255 - 19, 2**252 + 27742317777372353535851937790883648493
D = -121665 * pow(121666, P - 2, P) % P
def plus(a, b):
    (x1, y1, z1, t1), (x2, y2, z2, t2) = a, b
    a, b, c, d = (y1 - x1) * (y2 - x2) % P, (y1 + x1) * (y2 + x2) % P, 2 * t1 * t2 * D % P, 2 * z1 * z2 % P
    e, f, g, h = b - a, d - c, d + c, b + a
    return e * f % P, g * h % P, f * g % P, e * h % P
def mal(s, q):
    r = (0, 1, 1, 0)
    while s:
        r, q, s = plus(r, q) if s & 1 else r, plus(q, q), s >> 1
    return r
def punkt(b):
    y = int.from_bytes(b, "little")
    vz, y = y >> 255, y & ((1 << 255) - 1)
    if len(b) != 32 or y >= P:
        raise ValueError
    xx = (y * y - 1) * pow(D * y * y + 1, P - 2, P) % P
    x = pow(xx, (P + 3) // 8, P)
    if (x * x - xx) % P:
        x = x * pow(2, (P - 1) // 4, P) % P
    if (x * x - xx) % P or (x == 0 and vz):
        raise ValueError
    if x & 1 != vz:
        x = P - x
    return x, y, 1, x * y % P
def gilt(daten, sig):
    try:
        sig = base64.b64decode(sig.strip())
        r, s = punkt(sig[:32]), int.from_bytes(sig[32:], "little")
        if len(sig) != 64 or s >= L:
            return False
        h = int.from_bytes(hashlib.sha512(sig[:32] + A + daten).digest(), "little") % L
        li, re = mal(s, punkt((4 * pow(5, P - 2, P) % P).to_bytes(32, "little"))), plus(r, mal(h, punkt(A)))
        return (li[0] * re[2] - re[0] * li[2]) % P == 0 and (li[1] * re[2] - re[1] * li[2]) % P == 0
    except ValueError:
        return False
sys.exit(0 if gilt(open(sys.argv[1], "rb").read(), open(sys.argv[2], "rb").read()) else 1)
PY
rm -f "$LH/holen.py.sig"
mv -f "$LH/holen.py.neu" "$LH/holen.py"
( umask 077  # Klartext nur einen Augenblick und nur für dich lesbar: zugang_sichern() legt den Schlüssel gleich in den Schlüsselbund
  pdf_secret=$(LH_APP="$APP" "$PY" -c 'import json, os, sys
code = os.environ["LH_TOKEN"]
if code.startswith("LH1."):
    import re, subprocess
    url = os.environ["LH_API"].removesuffix("/gh") + "/pc/koppeln"
    if not re.fullmatch(r"https://[a-zA-Z0-9.-]+/api/pc/koppeln", url):
        sys.exit("Ungültige Kopplungsadresse.")
    data = subprocess.check_output(["curl", "-fsS", "-H", "Content-Type: application/json", "--data-binary", "@-", url],
                                   input=json.dumps({"code": code}).encode())
    token = json.loads(data)["token"]
    print(json.loads(data).get("pdf",""))
    if not re.fullmatch(r"[\w-]{43}", token):
        sys.exit("Code ungültig. Bitte neu laden.")
    os.environ["LH_TOKEN"] = token
json.dump({"repo": os.environ["LH_REPO"], "token": os.environ["LH_TOKEN"], "api": os.environ.get("LH_API") or None, "app": os.environ["LH_APP"]},
          open(sys.argv[1], "w", encoding="utf-8"))' "$LH/zugang.json")
  if [ -n "$pdf_secret" ]; then pdf_einrichten "$pdf_secret"; fi
  cd "$LH" && "$PY" -c 'import holen; holen.zugang_sichern()' )
# Doppelklick-Datei für den Abgleich von Hand (neu einloggen, sofort abgleichen); selbst erzeugt, darum ohne Gatekeeper-Warnung
cat > "$LH/Lernhelfer OLAT.command" <<EOF
#!/bin/bash
# OLAT-Unterlagen sofort abgleichen oder neu bei OLAT einloggen
cd "$LH" && ./python/bin/python3 holen.py "\$@"
echo
read -r -p 'Fertig. Mit Enter schließen.' _ || true
EOF
chmod +x "$LH/Lernhelfer OLAT.command"
VERKNUEPFUNG="$LH/Lernhelfer OLAT.command"
if [ -z "${LH_ORT:-}" ]; then  # fragt macOS, ob das Terminal auf den Schreibtisch darf: „Erlauben“; sonst bleibt sie im Lernhelfer-Ordner
  if cp -f "$LH/Lernhelfer OLAT.command" "$HOME/Desktop/" 2>/dev/null; then VERKNUEPFUNG="$HOME/Desktop/Lernhelfer OLAT.command"
  else info 'Auf den Schreibtisch durfte die Verknüpfung nicht, sie liegt im Lernhelfer-Ordner (öffnet sich gleich im Finder).'; open -R "$VERKNUEPFUNG" || true; fi
fi

schritt 4 "Erster Abgleich: Im $( [ -d '/Applications/Google Chrome.app' ] && echo Chrome || echo Chromium )-Fenster, das sich gleich öffnet, einmal bei OLAT einloggen."
info 'Mit Zugangsdaten loggt er sich künftig selbst ein. Sie bleiben verschlüsselt im Schlüsselbund dieses Macs.'
info 'Danach sucht der Lernhelfer deine Kurse und lädt die Unterlagen. Bewertete Onlinetests'
info 'startet er nie, er liest nur ihre Startseite. Gespeichert oder abgeschickt wird nie etwas.'
ERSTER=0
( cd "$LH" && "$PY" holen.py ) || ERSTER=$?

schritt 5 'Automatischen Abgleich einrichten (launchd)'
mkdir -p "$HOME/Library/LaunchAgents"
"$PY" - "$PLIST" "$LABEL" "$LH" <<'EOF'
import plistlib, sys
ziel, label, lh = sys.argv[1:4]
with open(ziel, "wb") as f:  # beim Anmelden und alle 30 Minuten; verpasste Läufe holt launchd nach dem Aufwachen nach
    plistlib.dump({"Label": label, "ProgramArguments": [lh + "/python/bin/python3", lh + "/holen.py", "--auto"], "WorkingDirectory": lh,
                   "RunAtLoad": True, "StartInterval": 1800, "StandardOutPath": lh + "/launchd.log", "StandardErrorPath": lh + "/launchd.log",
                   "EnvironmentVariables": {"PATH": "/usr/bin:/bin:/usr/sbin:/sbin"}}, f)
EOF
plutil -lint "$PLIST" >/dev/null || fehler 'Die launchd-Datei ist kaputt.'
DOMAIN="gui/$(id -u)"
launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
GELADEN=''
for _ in 1 2 3; do  # direkt nach bootout meldet launchd manchmal noch „Input/output error“
  if launchctl bootstrap "$DOMAIN" "$PLIST" 2>/dev/null; then GELADEN=1; break; fi
  sleep 2
done
[ -n "$GELADEN" ] || launchctl load -w "$PLIST" 2>/dev/null || fehler 'Der automatische Abgleich ließ sich nicht einschalten. Bitte nochmal starten.'
info 'gleicht etwa alle 12 Stunden mit OLAT ab, nur zwischen 7 und 23 Uhr, solange der Mac wach ist'
info 'Meldet macOS „Hintergrundobjekt hinzugefügt“: Das ist der Abgleich, bitte eingeschaltet lassen.'

[ "$ERSTER" = 0 ] || fehler "Der erste Abgleich ist nicht durchgelaufen. Nochmal versuchen: „Lernhelfer OLAT“ doppelklicken ($VERKNUEPFUNG)."
printf '\n \033[32mFertig. Die App zeigt jetzt deine Fächer.\033[0m\n'
echo ' Läuft die OLAT-Anmeldung einmal ab, öffnet sich das Login-Fenster von selbst, oder du doppelklickst „Lernhelfer OLAT“.'
echo
