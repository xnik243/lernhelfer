#!/bin/bash
# Lernfaul am Mac einrichten. Den ganzen Befehl zeigt dir lernfaul.com, sobald du dort angemeldet bist:
#   curl -fsSL https://lernfaul.com/mac.sh | bash -s -- <dein Code>
#
# Was hier passiert: Das Skript lädt ein Programm in deinen eigenen Ordner, vergleicht seine Prüfsumme und startet es.
# Das Programm lädt noch einen eigenen, unsichtbaren Browser von Google, räumt das alte Programm „Lernhelfer OLAT“ weg und öffnet eine Seite,
# auf der du dich mit deiner Uni verbindest. Danach holt es deine Folien von selbst.
#   Es braucht kein Administrator-Passwort und fragt hier im Terminal nie nach einem.
#   Alles liegt in ~/Library/Application Support/Lernfaul, dazu eine Startdatei in ~/Library/LaunchAgents.
#   Kennung und Passwort bleiben im Schlüsselbund dieses Macs, der Server bekommt sie nie.
# Alles wieder löschen: derselbe Befehl mit „weg“ statt des Codes.

# Diese Zeilen schreibt das Werkzeug, das eine neue Fassung herausgibt. Die Prüfsummen sind SHA-256 des entpackten Programms.
fassung='0.0.0'
summe_arm64=''
summe_x64=''

website='https://lernfaul.com'
quelle="https://github.com/xnik243/lernhelfer/releases/download/mac-${fassung}"
ordner="${HOME}/Library/Application Support/Lernfaul"
programm="${ordner}/Lernfaul"

sagen() { printf '%s\n' "$@" >&2; }  # nicht in die Ausgabe: Steht der Befehl versehentlich zweimal hintereinander da, bekäme der zweite sie als Skript
pruefsumme() { [ -f "$1" ] && shasum -a 256 < "$1" | cut -d ' ' -f 1; }

# Wie weit die Einrichtung ist, für die Hilfe, wenn sie hängen bleibt: Nummer, macOS-Fassung und Chip. Antwortet mit dem Statuscode.
schritt() {
  curl -s -m 20 -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' \
    -d "{\"code\":\"${code}\",\"schritt\":$1,\"mac\":\"${macos}-${chip}\"}" "${website}/api/mac-schritt"
}

entfernen() {
  if [ -x "${programm}" ] && "${programm}" weg; then return 0; fi
  # Das Programm fehlt oder startet nicht: dasselbe von Hand
  launchctl bootout "gui/$(id -u)/com.lernfaul.dienst" 2>/dev/null
  for eintrag in Lernfaul 'Lernhelfer OLAT' 'Lernhelfer OLAT Sitzung' 'Lernhelfer Zugang'; do  # die letzten drei sind vom alten Programm, auch darin liegt der Uni-Zugang
    ende=0
    while [ "${ende}" = 0 ]; do security delete-generic-password -s "${eintrag}" >/dev/null 2>&1; ende=$?; done
    if [ "${ende}" != 44 ]; then  # 44: Es gibt keinen Eintrag mehr. Alles andere heißt, der Schlüsselbund gibt ihn nicht her
      sagen 'Noch nicht ganz weg: Dein Schlüsselbund ist gesperrt, darin liegt noch dein Uni-Zugang.' 'Melde dich am Mac einmal ab und wieder an, dann füg diesen Befehl noch einmal ein.'
      return 1
    fi
  done
  rm -f "${HOME}/Library/LaunchAgents/com.lernfaul.dienst.plist"
  rm -rf "${ordner}"
  sagen 'Lernfaul ist von diesem Mac gelöscht, dein Uni-Zugang auch.'
}

laden() {
  [ -n "${summe}" ] && [ "$(pruefsumme "${programm}")" = "${summe}" ] && return 0  # schon da, von einem früheren Versuch
  mkdir -p "${ordner}" && chmod 700 "${ordner}" || return 1
  curl -fL --progress-bar --retry 2 -o "${programm}.gz" "${quelle}/Lernfaul-${chip}.gz" && gunzip -c "${programm}.gz" > "${programm}.laden"
  rm -f "${programm}.gz"
  if [ -z "${summe}" ] || [ "$(pruefsumme "${programm}.laden")" != "${summe}" ]; then rm -f "${programm}.laden"; return 1; fi
  chmod 700 "${programm}.laden" && mv -f "${programm}.laden" "${programm}"
}

# Alles steht in einer Funktion, die erst die letzte Zeile aufruft: Bricht das Laden dieses Skripts ab, passiert nichts.
los() {
  code="${1:-}"
  if [ "$(uname -s)" != Darwin ]; then sagen 'Dieser Befehl ist für den Mac.'; return 1; fi
  if [ "$(id -u)" = 0 ]; then sagen 'Bitte ohne „sudo“: Lernfaul braucht keine Administrator-Rechte.'; return 1; fi
  if [ "${code}" = weg ]; then entfernen; return; fi
  case "${code}" in '' | *[!a-z0-9-]*) sagen 'Am Ende des Befehls fehlt dein Code. Kopier den ganzen Befehl noch einmal von lernfaul.com.'; return 1;; esac

  macos="$(sw_vers -productVersion)"
  if [ "${macos%%.*}" -lt 15 ]; then
    sagen "Lernfaul braucht macOS 15 oder neuer, hier läuft ${macos}. Installiert ist nichts." \
      'Aktualisieren ist kostenlos: Apfel-Menü, Systemeinstellungen, Allgemein, Softwareupdate. Danach denselben Weg noch einmal.'
    return 1
  fi
  # Der Chip selbst, nicht was das Terminal sagt: Das läuft auf Apple-Chips manchmal im Intel-Modus
  if [ "$(sysctl -in hw.optional.arm64)" = 1 ]; then chip=arm64; summe="${summe_arm64}"; else chip=x64; summe="${summe_x64}"; fi

  if [ "$(schritt 1)" = 400 ]; then sagen 'Dieser Befehl gilt nicht mehr. Hol dir auf lernfaul.com einen neuen und füg ihn hier ein.'; return 1; fi
  sagen '' "Lernfaul für den Mac, Fassung ${fassung}" '  M1  Der Befehl stimmt'
  frei="$(df -Pk "${HOME}" | awk 'NR == 2 { print int($4 / 1024) }')"
  if [ "${frei:-1000}" -lt 1000 ]; then sagen "Es fehlt Platz: Lernfaul braucht 1 GB, frei sind ${frei} MB. Installiert ist nichts."; return 1; fi
  if ! laden; then sagen 'Das Laden hat nicht geklappt. Schau, ob du Internet hast, und füg denselben Befehl noch einmal ein.'; return 1; fi
  schritt 2 > /dev/null
  sagen '  M2  Programm geladen und geprüft'
  exec "${programm}" einrichten "${code}"
}

los "$@"
