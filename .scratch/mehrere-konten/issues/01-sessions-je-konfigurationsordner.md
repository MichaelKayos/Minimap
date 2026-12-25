# 01: Sessions je Konfigurationsordner lesen

**What to build:** Klären, wie Minimap Sessions, Transkripte, Verbrauch und Jobs aus mehreren Claude-Konfigurationsordnern gleichzeitig liest, umbenennt und archiviert, ohne die Umgebung des Hauptprozesses zu ändern.

**Type:** research

**Status:** resolved

**Plan:** [Entwurf](../specs/konten.md) Q8, Offene Frage 4 · [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md)

Heute nehmen `listSessions`, `getSessionInfo`, `renameSession` und `archiveSession` aus dem Agent SDK nur einen Projektordner (`dir`) und lesen den Konfigurationsordner aus der Umgebung des Prozesses (`src/main/adapters/claude-data/index.ts`). Die eigenen Leser für Transkripte, Verbrauch und Jobs gehen von einem `claudeDir()` aus.

## Abnahmekriterien

- [x] Belegt ist, ob das Agent SDK einen anderen Konfigurationsordner je Aufruf annimmt (Option, Umgebung je Aufruf oder gar nicht), mit Quelle und geprüfter Version.
  - Prüfung: review · Aussage mit Primärquelle oder Probe gegen Testdaten · manual
  - Beleg: manuell · `sdk.mjs` 0.3.332 liest `process.env.CLAUDE_CONFIG_DIR` je Aufruf; `ListSessionsOptions` und `GetSessionInfoOptions` kennen nur `dir` (Projektordner) und `sessionStore` (alpha)
- [x] Für Transkripte, Verbrauch (`usage-reader`), Jobs und Agentenansicht (`claude agents --json`) steht je Weg fest, wie er einen Ordner je Konto bekommt.
  - Prüfung: standard · Tabelle Weg, Ordnerquelle, Beleg · manual
  - Beleg: manuell · Ergebnis unter Comments
- [x] Die Empfehlung für Ticket 03 nennt den gewählten Weg und was er ausschließt, etwa keine Änderung von `process.env` zur Laufzeit.
  - Prüfung: review · Empfehlung im Ticket 03 verlinkt · manual
  - Beleg: manuell · Entscheidung R1, in Ticket 03 übernommen
- [x] Die Probe liest keine Anmeldedaten und arbeitet nur mit Testordnern.
  - Prüfung: critical · Keine Datei aus `.credentials.json` oder dem Schlüsselbund berührt · manual
  - Beleg: manuell · Nur Typdefinitionen und Quelltext des SDK gelesen

## Comments

2026-12-20: Ergebnis. Das Agent SDK 0.3.332 liest `CLAUDE_CONFIG_DIR` bei jedem Aufruf aus `process.env` und hat keine Option für den Konfigurationsordner. Der Schlüsselbund-Name trägt je Ordner einen Zusatz aus SHA-256 des Pfads (8 Zeichen).

| Weg | Ordnerquelle je Konto |
|---|---|
| SDK `listSessions`, `getSessionInfo`, `renameSession`, `archiveSession` | Worker-Thread je Konto mit eigener Umgebung (`new Worker(…, { env })`) |
| Transkripte, Verbrauch (`usage-reader`), Jobs | Wurzel als Parameter statt `claudeDir()` |
| Agentenansicht | `claude agents --json` mit `CLAUDE_CONFIG_DIR` des Kontos |

Entscheidung R1 des Nutzers: Worker je Konto, nie `process.env` zur Laufzeit ändern. Vom Nutzer im Grilling angenommen, damit geschlossen.
