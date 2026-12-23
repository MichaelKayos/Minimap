# 94: Wackelt: autopilot-fortsetzen.e2e.mjs liest eine halb geschriebene JSON-Datei

**What to build:** In der CI von PR #280 scheitert `tests/e2e/jobs/09-agenten-koordinieren/autopilot-fortsetzen.e2e.mjs:51` › „Die Antwort aus der Inbox setzt den angehaltenen Autopilot-Lauf mit genau diesem Text fort“ mit `SyntaxError: Unexpected end of JSON input`. Der Test soll eine Datei erst lesen, wenn sie vollständig ist.

**Type:** bug

**Status:** needs-triage

## Was passiert

E2E (Linux) / Electron (3/3) auf `1049c9e15` ([Lauf 50724356195](https://github.com/MichaelKayos/Minimap/actions/runs/50724356195)): 69 von 70 Fällen bestanden, dieser scheitert mit `SyntaxError: Unexpected end of JSON input`. Der Commit ändert nur Ticketdateien; `2f6a7c3f5` davor bestand alle 14 Prüfungen. Die Journey gehört zum Autopilot auf main, nicht zu agenten-zugriff.

Vermutete Ursache (nicht bestätigt): Der Test liest JSON-Dateien direkt mit `JSON.parse(await readFile(…))`, während die App oder die nachgebaute CLI sie noch schreibt. Kandidaten im Test: `agentsFile` (Zeilen 64 und 125) und `callFile` (Zeile 121). Welche Zeile gescheitert ist, sagt der Stack im Protokoll des Laufs.

## Abnahmekriterien

- [ ] Die Ursache ist benannt (Test, Treiber oder App) und unter `## Comments` beschrieben.
- [ ] Der Test liest die Datei erst, wenn sie vollständig ist (etwa `waitUntil` mit Parsen, oder der Schreiber schreibt atomar über eine Zwischendatei und `rename`), und besteht wiederholt.
- [ ] Der nächste Lauf der betroffenen Specs ist für diesen Fall grün.

## Comments

- 2026-12-21: angelegt auf Bitte der Session „Nightly run issues review“. Die gescheiterten Jobs des Laufs 50724356195 sind neu gestartet; das Ergebnis steht noch aus und kommt hierher.
