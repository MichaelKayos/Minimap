---
stage: verify
---
# 11: Echte SDK-Auflistung gegen ein Fixture-Home

**Früher:** `technik/61`

**What to build:** Ein Test ruft das echte `listSessions` des Agent SDK gegen ein Claude-Home aus Fixtures auf und vergleicht mit `expected/sessions.json`. Heute ersetzt `read-model.test.ts:12` das SDK, die echte Auflistung ist nur in E2E abgedeckt. Die Dateien sind später die Referenz für eine Rust-Implementierung.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt G3. Plan: [Tauri-Bereitschaft](../../architecture/specs/tauri-readiness.md).

## Entwurf

- Fixture-Home `src/main/sessions/fixtures/claude-home` erweitern: eigener Titel (`custom-title`), KI-Titel, Sidechain, archivierte Session (`archived.json`), verlegter Ordner (`cwd` weicht vom Projektordner ab).
- Neuer Test `src/main/adapters/claude-data/sdk-listing.test.ts`: setzt `CLAUDE_CONFIG_DIR` auf eine Kopie des Fixture-Homes in einem Temp-Ordner, ruft den echten Adapter und vergleicht die genutzten Felder (`sessionId`, `cwd`, `summary`, `lastModified`, `createdAt`, `archived`) mit `expected/sessions.json`.
- Je ein kleiner Fall für `renameSession` und `archiveSession`: Welche Datei ändert sich wie (erwartete Zeile bzw. Datei als Fixture).
- Die Logiktests in `read-model.test.ts` behalten ihren Ersatz.

## Dateien

- `src/main/sessions/fixtures/**`
- neuer Test
- `src/main/adapters/claude-data/index.ts` nur, falls ein Pfad hineingereicht werden muss

## Risiken

- Das SDK könnte `~/.claude` des Nutzers anfassen oder zwischenspeichern: Der Test darf das echte Home nie lesen oder schreiben (Temp-Ordner, Umgebung des Tests prüfen).
- Zeiten aus dem Dateisystem (`lastModified`) im Test festlegen (`utimes`) oder aus dem Vergleich nehmen und das im Ticket festhalten.

## Abnahmekriterien

- [x] Der Test scheitert, wenn sich die Ausgabe des SDK für das Fixture-Home ändert.
- [x] Kein Netz, kein Zugriff auf das echte `~/.claude`.
- [x] `expected/*.json` enthält nur JSON-Werte und ist ohne Node lesbar.
- [x] Umbenennen und Archivieren sind je mit einem Fall belegt.
- [x] `npm run check` grün.

## Comments

- Umsetzung: `src/main/adapters/claude-data/sdk-listing.test.ts` ruft den echten Adapter (`claudeData` ohne Ersatz-Store, also das echte `listSessions`, `renameSession`, `archiveSession` aus `@anthropic-ai/claude-agent-sdk` 0.3.332). `index.ts` blieb unverändert: Das SDK liest `process.env.CLAUDE_CONFIG_DIR`, sonst `os.homedir()/.claude` (nachgelesen in `sdk.mjs`, Funktion hinter `projects`); ein Pfad muss nicht hineingereicht werden.
- Schutz des echten Homes: Jeder Fall kopiert `src/main/sessions/fixtures/claude-home` in einen frischen Temp-Ordner (`mkdtemp`, `realpath`), setzt `CLAUDE_CONFIG_DIR` auf die Kopie und zusätzlich `HOME` und `USERPROFILE` auf den Temp-Ordner, stellt alle drei danach wieder her und löscht den Ordner. Der Adapter (und damit das SDK) wird erst danach dynamisch geladen. Vor jedem Aufruf des SDK prüft eine Wache, dass `CLAUDE_CONFIG_DIR` gesetzt ist und im Temp-Ordner liegt, sonst bricht der Test ab. Ins Repository schreibt der Test nichts. Netz braucht keiner der drei Aufrufe.
- Fixture-Home erweitert um den Projektordner `-home-alice-code-shop`: eigener Titel (`custom-title`, `cccc…03`), KI-Titel (`ai-title`, `dddd…04`), Sidechain (`eeee…05`, das SDK lässt sie weg), archivierte Session (`ffff…06/archived.json`). Verlegter Ordner: Die vorhandenen `D--demo`-Sessions haben `cwd` `/Users/alice/code/demo`, der Ordnername passt nicht dazu. Alle Zeilen sind synthetisch und minimal.
- Erwartete Werte unter `src/main/sessions/fixtures/expected/`: `sessions.json` (genutzte Felder `sessionId`, `cwd`, `summary`, `lastModified`, `createdAt`, `archived`; ein fehlendes Feld fehlt auch im JSON), `rename.json` (die angehängte Zeile als exakter Text), `archive.json` (Inhalt der Marke `archived.json`).
- Normalisiert: `lastModified` ist die mtime des Transkripts; der Test setzt sie nach dem Kopieren mit `utimes` aus `src/main/sessions/fixtures/mtimes.json`, dadurch ist sie fest und nicht normalisiert. Beim Archivieren ist `at` die Uhrzeit des Aufrufs: Der Test prüft, dass sie im Zeitfenster des Tests liegt, und ersetzt sie dann durch `"<Zeit>"`. Sonst ist nichts normalisiert; Temp-Pfade kommen in keinem verglichenen Wert vor.
- Umbenennen und Archivieren prüfen zusätzlich, dass sich keine andere Datei unter dem Home ändert; Archivieren auch, dass das Transkript seine mtime behält und die Auflistung danach `archived: true` zeigt.
- Bekannte Grenze: Umbenennen und Archivieren laufen unter Windows nicht (`it.skipIf(win32)`). Der Projektordner der Fixture kodiert einen POSIX-Pfad; Minimap gibt den `cwd` als `dir` weiter, und unter Windows kodierte das SDK ihn mit Laufwerk. Unter Windows nicht geprüft, auch die Auflistung nicht (nur Linux lokal).
- Befund am Rande (nicht geändert): Für eine Session in einem verlegten Ordner (`cwd` passt nicht zum Ordnernamen, etwa `aaaa…01` in `D--demo`) scheitern `renameSession` und `archiveSession` mit `dir` = `cwd` („not found in project directory for …“), weil Minimap den `cwd` als `dir` gibt. Ausprobiert mit einem Skript gegen eine Temp-Kopie, kein Test dafür.
- Die Logiktests in `read-model.test.ts` behalten ihren Ersatz für das SDK; sie laufen mit dem erweiterten Fixture-Home unverändert grün.
- `flock /tmp/minimap-check.lock npm run check` grün unter Linux: 377 Testdateien, 3809 Tests bestanden, 15 übersprungen (fallow nur berichtend).
