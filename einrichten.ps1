# Richtet den OLAT-Abgleich auf einem Windows-PC ein. Gestartet von „Lernhelfer-PC-einrichten.cmd“ aus der App,
# die LH_REPO, LH_TOKEN und LH_APP setzt (beim Lernhelfer-Server auch LH_API). Braucht keine Administratorrechte; alles landet in %LOCALAPPDATA%\Lernhelfer.
# Nochmal starten = aktualisieren (Python und Kurse bleiben, holen.py und Zugang werden erneuert).
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'  # sonst lädt Invoke-WebRequest in Windows PowerShell quälend langsam
[Console]::OutputEncoding = [Text.Encoding]::UTF8
[Net.ServicePointManager]::SecurityProtocol = 'Tls12'
$App = if ($env:LH_APP) { $env:LH_APP.TrimEnd('/') + '/' } else { 'https://xnik243.github.io/lernhelfer/' }  # Server-Version: holen.py von dort
$PythonZip = 'https://www.python.org/ftp/python/3.14.8/python-3.14.8-embed-amd64.zip'
$PythonSha = 'a93abe456ab01bd96d7a085b3cdb6566b3063f4241360d114142fbdb07f0a310'  # wie auf python.org angegeben
$LH = if ($env:LH_ORT) { $env:LH_ORT } else { Join-Path $env:LOCALAPPDATA 'Lernhelfer' }  # LH_ORT: nur zum Testen
$Aufgabe = if ($env:LH_ORT) { 'Lernhelfer OLAT-Abgleich (Test)' } else { 'Lernhelfer OLAT-Abgleich' }
$OhneBom = New-Object Text.UTF8Encoding $false
# prüft holen.py vor dem ersten Start wie das Selbst-Update (Python liest das über stdin, darum nur ASCII)
$Signatur = @'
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
'@

function Schritt($nr, $text) { Write-Host ''; Write-Host " $nr/5  $text" -ForegroundColor Cyan }

function Install-LernhelferFolien([string]$Code) {
  if ($env:LH_ORT) { return }
  $python = Join-Path $LH 'python\python.exe'
  if (-not (Test-Path -LiteralPath $python)) { throw 'Bitte zuerst das OLAT-Programm einrichten.' }
  $ordner = Join-Path $env:LOCALAPPDATA 'LernhelferBetaFolien'
  New-Item -ItemType Directory -Force -Path $ordner | Out-Null
  $pfad = Join-Path $ordner 'folien-pc.py'
  $neu = Join-Path $ordner 'folien-pc.neu'
  Invoke-WebRequest -UseBasicParsing -Uri 'https://beta.lernhelfer.xyz/folien-pc.py' -OutFile $neu
  if ((Get-FileHash -LiteralPath $neu -Algorithm SHA256).Hash -ne '70628ed4a5bbc5276f81075d6238bce9f76b5377b691bd2ae46fe31447cf63a8') { throw 'PDF-Zusatz unvollständig.' }
  Move-Item -Force -LiteralPath $neu -Destination $pfad
  $Code | & $python $pfad --koppeln
  if ($LASTEXITCODE) { throw 'Verbindung für Originalfolien fehlgeschlagen.' }
  $aktion = New-ScheduledTaskAction -Execute (Join-Path $LH 'python\pythonw.exe') -Argument "`"$pfad`"" -WorkingDirectory $ordner
  $start = @((New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"),(New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(2) -RepetitionInterval (New-TimeSpan -Minutes 20)))
  $regeln = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew
  Register-ScheduledTask -TaskName 'Lernhelfer Beta Originalfolien' -Action $aktion -Trigger $start -Settings $regeln -Description 'Überträgt vorhandene PDFs aus dem OLAT-Abgleich in das eigene Beta-Konto.' -Force | Out-Null
  Start-ScheduledTask -TaskName 'Lernhelfer Beta Originalfolien'
}
if ($env:LH_TOKEN -like 'PDF.*') {
  Install-LernhelferFolien $env:LH_TOKEN
  Write-Host 'Originalfolien verbunden. Die bisherige Installation bleibt erhalten.'
  exit 0
}
# Die Beta darf eine bestehende Hauptinstallation weder aktualisieren noch entfernen.
if (-not $env:LH_ORT) {
  $marke = Join-Path $LH '.beta-installation'
  if (((Test-Path -LiteralPath $LH) -or $env:LH_ENTFERNEN) -and -not (Test-Path -LiteralPath $marke)) {
    throw 'Dieses Gerät ist für die bisherige Version eingerichtet. Nutze in der Beta den PDF-Zusatz.'
  }
  $zugang = Join-Path $LH 'zugang.json'
  if (Test-Path -LiteralPath $zugang) {
    $alt = Get-Content -LiteralPath $zugang -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($alt.api -ne 'https://beta.lernhelfer.xyz/api/gh') { throw 'Deine bisherige Installation bleibt unverändert.' }
  }
}
# LH_ENTFERNEN=1 (Datei „Lernhelfer-PC-entfernen.cmd“ aus der App): alles wieder weg, was das Einrichten angelegt hat.
# Der verschlüsselte Login (.olat-login), die Sitzung und das Chrome-Profil liegen im Lernhelfer-Ordner und gehen mit ihm.
if ($env:LH_ENTFERNEN) {
  try {
    Write-Host ''
    Write-Host ' LERNHELFER · OLAT-Abgleich vom PC entfernen' -ForegroundColor Yellow
    Unregister-ScheduledTask -TaskName $Aufgabe -Confirm:$false -ErrorAction SilentlyContinue
    Write-Host ('      Aufgabe ' + $Aufgabe + ' gelöscht')
    # laufenden Abgleich und sein Chrome beenden, sonst sind Dateien im Ordner gesperrt
    Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like "$LH\*" -or $_.CommandLine -like "*$LH\*" } |
      ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    if (-not $env:LH_ORT) { Remove-Item (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Lernhelfer OLAT.lnk') -Force -ErrorAction SilentlyContinue }
    foreach ($versuch in 1..5) {
      if (Test-Path $LH) { Remove-Item $LH -Recurse -Force -ErrorAction SilentlyContinue }
      if (-not (Test-Path $LH)) { break }
      Start-Sleep 2
    }
    if (Test-Path $LH) { throw "Der Ordner $LH ließ sich nicht ganz löschen. Bitte den PC neu starten und diesen Ordner von Hand löschen." }
    Write-Host "      Ordner $LH gelöscht (Programm, Zugang, gespeicherter Uni-Login, OLAT-Sitzung, Chrome-Profil)"
    Write-Host ''
    Write-Host ' Fertig. Auf diesem PC ist vom Lernhelfer nichts mehr übrig.' -ForegroundColor Green
    Write-Host ' Deine Unterlagen in der App bleiben. Löschen: in der App unter Konto / Konto löschen (ohne Server: dein Daten-Repo bei GitHub).'
    exit 0
  } catch {
    Write-Host ''
    Write-Host (' Fehler: ' + $_.Exception.Message) -ForegroundColor Red
    exit 1
  }
}

try {
  if (-not $env:LH_REPO -or -not $env:LH_TOKEN -or $env:LH_REPO -eq 'undefined' -or $env:LH_TOKEN -eq 'undefined') { throw 'Bitte die Datei Lernhelfer-PC-einrichten.cmd aus der App starten (Einrichten / PC).' }
  Write-Host ''
  Write-Host ' LERNHELFER · OLAT-Abgleich einrichten' -ForegroundColor Yellow
  Write-Host ' Dauert beim ersten Mal 5 bis 15 Minuten. Fenster bitte offen lassen.'
  New-Item -ItemType Directory -Force $LH | Out-Null
  if (-not $env:LH_ORT) { [IO.File]::WriteAllText($marke, 'Beta') }
  $Py = Join-Path $LH 'python\python.exe'

  Schritt 1 'Python laden (einmalig, etwa 12 MB)'
  if (Test-Path $Py) { Write-Host '      schon da' } else {
    $zip = Join-Path $LH 'python.zip'
    Invoke-WebRequest -UseBasicParsing $PythonZip -OutFile $zip
    if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $PythonSha) { Remove-Item $zip; throw 'Die Python-Datei kam nicht vollständig an. Bitte nochmal starten.' }
    Expand-Archive $zip (Join-Path $LH 'python') -Force
    Remove-Item $zip
    $pth = Get-ChildItem (Join-Path $LH 'python') -Filter 'python*._pth' | Select-Object -First 1
    (Get-Content $pth.FullName) -replace '^#\s*import site', 'import site' | Set-Content $pth.FullName -Encoding Ascii  # damit pip-Pakete gefunden werden
    Invoke-WebRequest -UseBasicParsing 'https://bootstrap.pypa.io/get-pip.py' -OutFile (Join-Path $LH 'get-pip.py')
    & $Py (Join-Path $LH 'get-pip.py') --quiet --no-warn-script-location
    if ($LASTEXITCODE) { throw 'pip ließ sich nicht installieren.' }
    Remove-Item (Join-Path $LH 'get-pip.py')
  }

  Schritt 2 'Browser-Steuerung und PDF-Leser installieren'
  & $Py -m pip install --quiet --upgrade --no-warn-script-location playwright==1.64.1 pypdf==6.21.2  # feste Versionen: kein ungeprüftes neues Paket; ab und zu anheben (auch in einrichten-mac.sh)
  if ($LASTEXITCODE) { throw 'Die Pakete ließen sich nicht installieren. Internetverbindung prüfen und nochmal starten.' }
  $chrome = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
              "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ }
  Write-Host ('      Browser für OLAT: ' + $(if ($chrome) { 'Google Chrome' } else { 'Microsoft Edge (Chrome nicht gefunden)' }))

  Schritt 3 'Lernhelfer-Abgleich laden und verbinden'
  $neu, $sig = (Join-Path $LH 'holen.py.neu'), (Join-Path $LH 'holen.py.sig')
  Invoke-WebRequest -UseBasicParsing ($App + 'holen.py') -OutFile $neu
  Invoke-WebRequest -UseBasicParsing ($App + 'holen.py.sig') -OutFile $sig
  $Signatur | & $Py - $neu $sig
  $echt = -not $LASTEXITCODE
  Remove-Item $sig
  if (-not $echt) { Remove-Item $neu; throw 'holen.py kam nicht vollständig oder nicht in der signierten Fassung an. In ein paar Minuten nochmal starten.' }
  Move-Item -Force $neu (Join-Path $LH 'holen.py')
  # Erst nach der Installation einlösen. Der Code in der Startdatei selbst kann keine Dateien lesen.
  if ($env:LH_TOKEN.StartsWith('LH1.')) {
    $url = $env:LH_API -replace '/gh$', '/pc/koppeln'
    if ($url -notmatch '^https://[a-zA-Z0-9.-]+/api/pc/koppeln$') { throw 'Ungültige Kopplungsadresse.' }
    $antwort = Invoke-RestMethod -Method Post -Uri $url -ContentType 'application/json' -MaximumRedirection 0 -Body (@{code=$env:LH_TOKEN} | ConvertTo-Json)
    if ($antwort.token -notmatch '^[\w-]{43}$') { throw 'Code ungültig. Bitte neu laden.' }
    $env:LH_TOKEN = $antwort.token
  }
  # Speicher-Schlüssel mit dem Windows-Konto verschlüsseln (DPAPI)
  Add-Type -AssemblyName System.Security
  $geheim = [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($env:LH_TOKEN), $null, 'CurrentUser'))
  [IO.File]::WriteAllText((Join-Path $LH 'zugang.json'), (@{ repo = $env:LH_REPO; token_dpapi = $geheim; api = $env:LH_API; app = $App } | ConvertTo-Json), $OhneBom)
  if ($antwort.pdf) { Install-LernhelferFolien $antwort.pdf }
  # Doppelklick-Datei für den Abgleich von Hand (neu einloggen, sofort abgleichen), dazu eine Verknüpfung auf dem Desktop
  [IO.File]::WriteAllText((Join-Path $LH 'Abgleich starten.cmd'), "@echo off`r`ncd /d `"%~dp0`"`r`ntitle Lernhelfer OLAT-Abgleich`r`npython\python.exe holen.py %*`r`necho.`r`npause`r`n", $OhneBom)
  if (-not $env:LH_ORT) {
    $lnk = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Lernhelfer OLAT.lnk'))
    $lnk.TargetPath = Join-Path $LH 'Abgleich starten.cmd'; $lnk.WorkingDirectory = $LH
    $lnk.Description = 'OLAT-Unterlagen sofort abgleichen oder neu bei OLAT einloggen'; $lnk.Save()
  }

  Schritt 4 'Automatischen Abgleich einrichten (Aufgabenplanung)'
  $aktion = New-ScheduledTaskAction -Execute (Join-Path $LH 'python\pythonw.exe') -Argument "`"$LH\holen.py`" --auto" -WorkingDirectory $LH
  $ausloeser = @(
    (New-ScheduledTaskTrigger -Once -At (Get-Date).Date.AddHours(6) -RepetitionInterval (New-TimeSpan -Minutes 30) -RepetitionDuration (New-TimeSpan -Days 3650)),
    (New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"))
  $einstellung = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Hours 1) -MultipleInstances IgnoreNew
  Register-ScheduledTask -TaskName $Aufgabe -Action $aktion -Trigger $ausloeser -Settings $einstellung -Force `
    -Description "Prüft alle 30 min, ob ein Abgleich fällig ist; OLAT sieht höchstens alle 12 h einen Abgleich, nur tagsüber. Log: $LH\holen.log" | Out-Null
  Write-Host '      gleicht etwa alle 12 Stunden mit OLAT ab, nur zwischen 7 und 23 Uhr, solange der PC an ist'

  Schritt 5 'Erster Abgleich: Im Chrome-Fenster, das sich gleich öffnet, einmal bei OLAT einloggen.'
  Write-Host '      Mit Zugangsdaten loggt er sich künftig selbst ein. Sie bleiben verschlüsselt auf diesem PC.'
  Write-Host '      Danach sucht der Lernhelfer deine Kurse und lädt die Unterlagen. Bewertete Onlinetests'
  Write-Host '      startet er nie, er liest nur ihre Startseite. Gespeichert oder abgeschickt wird nie etwas.'
  Push-Location $LH
  & $Py holen.py
  $fehler = $LASTEXITCODE
  Pop-Location
  if ($fehler) { throw 'Der erste Abgleich ist nicht durchgelaufen. Nochmal versuchen: auf dem Desktop Lernhelfer OLAT doppelklicken.' }
  Write-Host ''
  Write-Host ' Fertig. Die App zeigt jetzt deine Fächer.' -ForegroundColor Green
  Write-Host ' Läuft die OLAT-Anmeldung einmal ab, öffnet sich Chrome von selbst oder du doppelklickst Lernhelfer OLAT.'
  exit 0
} catch {
  Write-Host ''
  Write-Host (' Fehler: ' + $_.Exception.Message) -ForegroundColor Red
  exit 1
}
