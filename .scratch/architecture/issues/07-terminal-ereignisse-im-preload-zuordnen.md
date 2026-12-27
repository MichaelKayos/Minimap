# 07: Ereignisse je Terminal im Preload-Skript zuordnen (Arbeitspaket 1.4)

**Früher:** `technik/16`, davor `architektur/12`

**What to build:** `onTerminalExit` und `onReadTerminalScreen` melden heute jedem Terminal jedes Ereignis, jedes filtert selbst nach seiner Session. Das Preload-Skript ordnet sie künftig der Session zu, wie heute schon die Ausgabe. `setMaxListeners(0)` entfällt. Befund B3 im [Review](../../../docs/review/review.md). Bezug: [Plan](../../../docs/review/spec.md), Phase 1, Arbeitspaket 1.4.

**Blocked by:** [04](04-vertrag-und-router.md)

**Status:** resolved

- [x] Das Preload-Skript ordnet Ende und Bildschirm-Anfrage der Session zu; `setMaxListeners(0)` ist entfallen
- [x] 30 offene Terminals erzeugen je Ereignis einen Aufruf, nicht 30

## Comments

- **Umgesetzt (4. Dezember 2026):** `preload/by-session.ts` hat je Kanal einen einzigen Empfänger bei `ipcRenderer` und gibt jedes Ereignis nur an die Anmeldung seiner Session weiter. Je Session gilt die letzte Anmeldung; die Abmeldung eines ersetzten Terminals löscht die neue nicht. Darüber laufen Ausgabe (`terminal.onData`), Ende (`terminal.onSessionExit`) und Bildschirm-Anfrage (`terminal.onReadScreen`), alle mit `sessionId` als erstem Argument. Die Bildschirm-Anfrage steht im Vertrag jetzt neben `terminalData` als `terminalReadScreen`, außerhalb des Namensraums. `TerminalPane.vue` filtert nicht mehr selbst. `setMaxListeners(0)` ist entfallen.
- **Abweichung:** `terminal.onExit` für alle Sessions bleibt: Der Store hört dort einmal je Fenster mit. Bei 30 offenen Terminals ruft ein Ende darum zwei Empfänger (Store und das eine Terminal), nicht 30.
- **Geprüft:** `by-session.test.ts`: 30 Anmeldungen, ein Ereignis, genau ein Aufruf und ein einziger Empfänger bei `ipcRenderer`; Abmelden; Ersetzen. `npm run typecheck`, `npm run lint` grün; `npm test` 477 bestanden, 11 übersprungen, `file-list.test.ts` wie zuvor `EPERM: symlink`; `npm run test:e2e` 50 bestanden, 1 rot („speichert eine Diagnoseaufzeichnung …“, rot schon vor diesem Branch), darunter Umbenennen im Terminal (Bildschirm-Anfrage) und Beenden (Ende). Gepackte App und macOS nicht geprüft.
