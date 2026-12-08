# 44: Session-Liste gezielt aktualisieren (getSessionInfo statt listSessions)

**What to build:** Minimap fragt zwischen zwei vollständigen Abfragen nur die Sessions neu ab, deren Transkript sich geändert hat (`getSessionInfo`), statt jedes Mal `listSessions()` über alle Projekte. Die Liste bleibt dabei inhaltlich gleich, nachgewiesen durch einen Paritätstest.

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [ ] Die volle `listSessions()` läuft beim Start und danach nur noch in größerem Abstand (Vorschlag 30–60 s) als Abgleich; dazwischen mischt Minimap das Ergebnis von `getSessionInfo(id)` für jedes Transkript ein, das `watchTranscripts` als neu oder geändert meldet, und entfernt Sessions, deren Transkript gelöscht wurde.
- [ ] Nichts geht verloren: Startseite (Status aller zuletzt geöffneten Ordner), Sessions in Unterordnern der Umgebung (`isInside`), neue, umbenannte, archivierte (SDK und Desktop-App) und gelöschte Sessions, Fortsetzungen nach `/bg` (`replaces`), `cwdInEnvironment`, `sessionInEnvironment`.
- [ ] Liefert `getSessionInfo` `undefined` (keine Zusammenfassung, Sidechain, Datei weg), bleibt der letzte bekannte Stand, bis der nächste Abgleich entscheidet.
- [ ] Paritätstest: Nach einer Folge von Ereignissen (neu, geändert, umbenannt, archiviert, gelöscht) ist die inkrementell gepflegte Liste gleich einer frischen `listSessions()` (über die Naht `SessionStore` in `adapters/claude-data/index.ts`).
- [ ] Messung vorher und nachher mit `timeOperation('sdk.listSessions')` und einer neuen Messung für `getSessionInfo`; Ergebnis hier unter Comments.
- [ ] `npm run check` und `npm run test:e2e` grün.

## Entscheidungen

- Nicht `listSessions({ dir })` je Umgebung: Das liefert nur den Projektordner samt Git-Worktrees, nicht Unterordner, die Minimap heute über `isInside` mitzählt.
- Die volle Liste bleibt als Abgleich: Sie fängt verpasste Ereignisse des Wächters auf, und die Startseite braucht Sessions aller Projekte.

## Comments

- Herkunft: Empfehlung E2 in [`research/agent-sdk-integration.md`](../research/agent-sdk-integration.md).
- Gemessen am 8.12.2026 unter Windows mit Agent SDK 0.3.332 und 293 Sessions: `listSessions()` ca. 560 ms, `listSessions({ dir })` ca. 300 ms, `getSessionInfo(id, { dir })` ca. 4 ms, ohne `dir` ca. 15 ms. Heute läuft die volle Liste unter Windows bei aktiven Sessions bis zu alle 2,5 s (`sessionListReuseMs` in `src/main/sessions/index.ts`).
- Gleichwertigkeit geprüft: Für alle 293 Sessions liefert `getSessionInfo(id, { dir: cwd })` dieselben Felder (`archived`, `createdAt`, `customTitle`, `cwd`, `fileSize`, `firstPrompt`, `gitBranch`, `lastModified`, `sessionId`, `summary`, `tag`) und bei 289 dieselben Werte. Die 4 übrigen liefen und änderten sich während der Messung (`lastModified`, `fileSize`, einmal der Titel). Keine fehlte.
