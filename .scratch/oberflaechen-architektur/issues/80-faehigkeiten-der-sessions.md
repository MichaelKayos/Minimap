# 80: Sessions und Terminal: Beiträge nach Maß als Fähigkeiten

**What to build:** Übersicht, nativer Chat, Terminal-Kopf und Browser-Einstieg der Sessions kommen als Fähigkeit statt über den Rahmen.

**Type:** task

**Blocked by:** 13, 45, 46, 48

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 6 · Entscheidungen 20, 48, 88

**Anforderungen:** A7, A21

**Umfang** (Tabelle „Ziel je Art von Beitrag“ im Plan):

- `sessionOverviewItems`, `overviewButtons` → `sessions.overview` (viele, Teile `hints` und `buttons`)
- `nativeChat` → `sessions.native-chat` (einer)
- `terminalSession` → `terminal-session` (einer; Sessions und Terminal lesen sie)
- `panes.devBrowserEntry` → `dev-browser-entry` (einer; Interaktionen und Sessions lesen sie)

**Geteilte Dateien:** `src/shared/capabilities/names.ts`, `src/renderer/src/plugins/define.ts`, `frame/plugin-slots.ts`: nur die eigenen Zeilen ändern.

## Abnahmekriterien

- [ ] Die genannten Beiträge sind Fähigkeiten nach dem Muster `design-studio.tabs`, mit `OFFERED_BY: 'core'`; der Bereich liest sie über den Store `capabilities`, nicht über `plugin-slots`.
  - Prüfung: standard · Unit-Test je Fähigkeit: angeboten, gelesen, ohne Anbieter leer · test
- [ ] `plugins/define.ts` und `frame/plugin-slots.ts` enthalten die alten Arten nicht mehr; `docs/breaking-changes.md` nennt den Wechsel.
  - Prüfung: standard · `git grep` nach den alten Namen ohne Treffer · manual
- [ ] Übersicht, nativer Chat, Kopf der Session und Verweise im Terminal verhalten sich wie vorher.
  - Prüfung: standard · Bestehende Tests grün; E2E `--affected` · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen, dazu die Ausnahmen unten (Entscheidungen 95 und 116).
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe außer den genannten · manual

Ausnahmen von der Testregel (Zeilen nach dem Stand `76be9f239`, beim Bau neu abgleichen):

- `tests/unit/renderer/src/plugins/inbox.node.test.ts` (20), `interactions.node.test.ts` (25, 31, 32, 44, 48, 52), `switched-slots.node.test.ts` und `tests/unit/renderer/src/components/interactions/TerminalDecisionEntry.test.ts` (116, 118): `sessionOverviewItems`, `overviewButtons` und `terminalSession` entfallen.
- Der Fall bleibt, nur der Name ändert sich: Geprüft wird dieselbe Zahl oder Komponente an der Fähigkeit. Fallen beim Bauen weitere Zeilen auf, bestätigt sie der Nutzer vor der Änderung.

## Comments

- 2026-12-25, aus Ticket 62 geteilt (Ticket 13).
- 2026-12-25, nachgezogen mit den Entscheidungen 112 bis 118 (Nachprüfung, Ticket 15).
