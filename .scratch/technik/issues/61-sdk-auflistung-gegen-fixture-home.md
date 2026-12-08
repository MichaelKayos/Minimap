# 61: Echte SDK-Auflistung gegen ein Fixture-Home

**What to build:** Ein Test ruft das echte `listSessions` des Agent SDK gegen ein Claude-Home aus Fixtures auf und vergleicht mit `expected/sessions.json`. Heute ersetzt `read-model.test.ts:12` das SDK, die echte Auflistung ist nur in E2E abgedeckt. Die Dateien sind später die Referenz für eine Rust-Implementierung.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt G3. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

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

- [ ] Der Test scheitert, wenn sich die Ausgabe des SDK für das Fixture-Home ändert.
- [ ] Kein Netz, kein Zugriff auf das echte `~/.claude`.
- [ ] `expected/*.json` enthält nur JSON-Werte und ist ohne Node lesbar.
- [ ] Umbenennen und Archivieren sind je mit einem Fall belegt.
- [ ] `npm run check` grün.

## Comments
