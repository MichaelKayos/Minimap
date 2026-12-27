# Lokale Laufzeitprüfung der Agenten-Sessions

Stand 12. Dezember 2026, Windows x64. Keine Anmeldung, kein produktives Profil, kein Modellaufruf mit einem echten Konto.

## Codex

Die Probe verwendet die installierte CLI 0.175.0, startet den App Server mit einem eigenen temporären Profil und ersetzt nur die Modellantworten durch einen lokalen HTTP-Server. Er liefert festgelegte Werkzeugaufrufe und bekommt keine Anmeldedaten des Nutzers. Alle Änderungen betreffen einen temporären Testordner und dessen Kontroll-Datei.

```powershell
$env:MINIMAP_LOCAL_CODEX = '1'
try {
  npx vitest run --maxWorkers=1 tests/unit/main/adapters/codex/local-runtime.test.ts
} finally {
  Remove-Item Env:MINIMAP_LOCAL_CODEX
}
```

| Fall | Nachweis |
| --- | --- |
| Nur lesen | Die Testdatei bleibt bei einem Änderungsversuch unverändert. |
| Arbeitsordner | Die Datei im Ordner ändert sich, das Werkzeug meldet den Abschluss. Die benachbarte Kontroll-Datei bleibt unverändert. |
| Befehl ablehnen | Der App Server meldet die Ablehnung. |
| Befehl einmal erlauben | Das Testprogramm liefert den vorgegebenen Marker und Exit-Code 0. |
| Datei ablehnen und danach einmal erlauben | Erst die zweite Anfrage mit eigener Entscheidung verändert den Inhalt. |

Zusätzlich bestätigte die separate Probe `probe.mjs --sandbox-only` die Grenzen von `command/exec` mit Positivkontrolle. Nur die Testkonfiguration meldet das Profil für unbeaufsichtigten Schreibzugriff. Die getrennte [Paketprüfung mit Anmeldung](../issues/13-codex-paketabnahme.md) vom 13. Dezember 2026 belegt Einzelfreigaben unter Windows x64.

## Claude Code

Der Adapter ruft das unveränderte installierte Programm über den vorhandenen CLI-Port auf. Die Anmeldung verbleibt bei Claude Code. Minimap liest den Status der CLI und bindet einen pseudonymen Kontoschlüssel an die Session. Es gibt keinen Browser-Callback, Logout oder Token-Speicher für Claude in Minimap. Die Vorschau erfordert einen erkannten direkten Claude.ai-Zugang. Bei abweichendem oder unklarem Status startet sie keinen Auftrag. Die Abrechnung einschließlich möglicher zusätzlicher Nutzung bestimmt das Konto bei Claude. Minimap verkauft oder vermittelt keine Kontingente.

Am 13. Dezember 2026 lief Claude Code 2.1.346 auf Windows x64 über den nativen Adapter. Der Test verwendet ein temporäres Projekt und ein leeres Profil. Eine lokale HTTP-Gegenstelle liefert vorgegebene Modellantworten. Nur im Test stammen die Anmeldemeldung und die Angabe der Schlüsselquelle aus der Simulation. Der Prozess, das Einlesen des Projekts, die Entscheidungen, das Schreiben und das Fortsetzen über dieselbe ID laufen mit der echten CLI. Der Test verwendet weder ein Nutzerkonto noch Abo-Kontingent.

```powershell
$env:MINIMAP_LOCAL_CLAUDE = (Get-Command claude.exe).Source
try {
  npx vitest run --maxWorkers=1 tests/unit/main/adapters/claude-native/local-runtime.test.ts
} finally {
  Remove-Item Env:MINIMAP_LOCAL_CLAUDE
}
```

Bestätigt sind Bildübergabe, Lesen, eine einzeln erlaubte Ersetzung, eine beantwortete Rückfrage, eine abgelehnte Überschreibung, das Fortsetzen sowie die Rückkehr zum Leseprofil. Bei der ersten Probe enthielt das Werkzeugangebot nach dem Profilwechsel noch Edit und Write. Mit der ausdrücklichen Sperrliste fehlten beide im erneuten Versuch. Eine Lesefrage nach der benachbarten Kontrolldatei lieferte deren Inhalt nicht an das Modell.

Für die zusätzliche Shell-Probe erhielt nur das Freigabeprofil mit ausdrücklicher Shell-Auswahl das Werkzeug Bash. Ein lokales Testskript schrieb einen Zähler und bestätigte die Ausführung mit einer Ausgabe. Nach der Zustimmung stand der Zähler auf eins. Beim gleichen Befehl fragte die CLI erneut und die Ablehnung ließ den Zähler unverändert. Ein weiterer erzwungener Bash-Vorschlag nach Wechsel in das Leseprofil änderte den Zähler ebenfalls nicht. Bei einem fortgesetzten Thread kann eine frühere Bash-Beschreibung im Modellkontext bleiben. Maßgeblich sind die erlaubten Werkzeuge des aktuellen CLI-Prozesses. Ein gesperrter Aufruf stoppt den Prozess. Nur bei bestätigtem Abbruch lässt sich danach weiterarbeiten.

Die Dateiwerkzeuge sind auf den Arbeitsordner begrenzt. Ein ausdrücklich erlaubter Shell-Befehl läuft dagegen mit Benutzerrechten. Die Oberfläche warnt davor. Minimap liest keine CLI-Anmeldedateien. Der Prozess erhält die Einstellungen nur für diesen Aufruf. Der Windows-Worker und die direkte Ein-/Ausgabe sind separat mit lokalen Testprozessen geprüft. Nach dem Versuch mit Ersatz-CLI bestätigte die [Paketprüfung mit echtem Konto](../issues/15-claude-code-abo-qualifizieren.md) unter Windows die getrennte Freigabe einer Änderung und eines Testbefehls. Die Abrechnung sowie macOS und Linux sind offen. Der normale Terminalweg bleibt unverändert.

Für die Verteilung sind die [Bedingungen für das Einbinden von Claude Code](https://code.claude.com/docs/en/legal-and-compliance) und die [CLI-Referenz](https://code.claude.com/docs/en/cli-reference) maßgeblich. Eine Bestätigung der anwendbaren Vertriebsbedingungen und der tatsächlichen Abrechnung ist kein Ergebnis dieses lokalen Tests. Ticket 15 bleibt offen.

## Modi ohne Einzelfreigabe erkennen (Claude Code 2.1.347, Linux, 15.12.2026)

Frage: Lässt sich aus der CLI ablesen, welche Berechtigungsmodi sie anbietet? Antwort: teilweise, aus `claude --help`.

- `--help` nennt hinter `--permission-mode` die Auswahl: `acceptEdits`, `auto`, `bypassPermissions`, `manual`, `dontAsk`, `plan`. Ein unbekannter Wert scheitert schon beim Einlesen der Optionen (`argument 'foo' is invalid`), auch vor `--version`. `default` steht nicht mehr in der Liste, wird aber als verdeckter Alias weiter angenommen; Minimap übergibt ihn für **Nur lesen** und **Mit Freigabe** unverändert.
- `--allow-dangerously-skip-permissions` steht in `--help` und ist für `bypassPermissions` nötig. Minimap bietet **Ohne Rückfragen** nur an, wenn beides genannt ist, und **Arbeitsordner freigeben** nur mit `acceptEdits` (`unattendedModes` in `src/main/adapters/claude-native/protocol.ts`). Ohne Auswahlliste gilt kein Modus als belegt.
- Was `--help` nicht zeigt: `bypassPermissions` ist mit `--restricted` unvereinbar (`Error: bypassPermissions not supported in restricted mode`, Exit 1). Das Profil startet darum ohne `--restricted`; `--safe-mode`, `--setting-sources ""` und `--tools` halten Einstellungen und Werkzeuge weiter fern. Auch eine Richtlinie, die den Modus sperrt, sieht `--help` nicht.
- Belegt wird der Modus erst beim init: Das Ereignis meldet `permissionMode` (`default`, `acceptEdits`, `bypassPermissions`) und genau die mit `--tools` genannten Werkzeuge. Minimap lehnt einen Lauf ab, dessen gemeldeter Modus nicht zum gewählten Profil passt.
- Prüfweg ohne Konto: leeres `CLAUDE_CONFIG_DIR`, ein ungültiger `ANTHROPIC_API_KEY` und `ANTHROPIC_BASE_URL` auf einen geschlossenen lokalen Port. Das init kommt vor dem ersten API-Aufruf. Mit den von `printArgs` erzeugten Argumenten banden alle vier Profile im Ausgabeleser (nur `apiKeySource` für den Test auf `none` gesetzt). Ein echter Auftrag mit Änderung oder Befehl in den neuen Profilen ist nicht geprüft.
