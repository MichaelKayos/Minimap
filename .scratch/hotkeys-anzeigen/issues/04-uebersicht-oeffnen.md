---
stage: build
---

# 04: Übersicht öffnen

**What to build:** `?` außerhalb von Eingaben, Cmd+/ (macOS) bzw. F1 (Windows, Linux) überall (auch aus dem Terminal) und der Menüeintrag Hilfe → Tastenkürzel öffnen den Dialog aus 03, mit den Grenzen aus der Spec.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Vor dem Bau geprüft und unter `## Comments` festgehalten, ob Claude Code Ctrl+/ (Windows, Linux) oder Cmd+/ (macOS) selbst nutzt; wenn ja, ein freies Kürzel gewählt und in Spec und Doku eingetragen.
- [x] Das Kürzel ist ein Befehl im Register mit stabiler Kennung und steht im Menü Hilfe als „Tastenkürzel“ / „Keyboard shortcuts“; es greift in jedem Fenster, auch aus dem Terminal (das Fenster fängt es vor `claude` ab), und schließt die offene Übersicht wieder.
- [x] `?` öffnet die Übersicht nur, wenn der Fokus nicht in einem Textfeld, Editor oder Terminal liegt; dort kommt `?` als Zeichen an, im Terminal bei `claude`.
- [x] Ist ein anderer Dialog, ein Popup oder ein Kontextmenü offen, öffnen weder `?` noch das Kürzel die Übersicht; ist die Übersicht offen, geht `?` in ihren Filter.
- [x] Im Fenster der Startseite öffnet die Übersicht mit den dort geltenden Kürzeln.
- [x] Die Übersicht selbst zeigt `?` und das Kürzel unter „Allgemein“.
- [x] Unit-Tests für die Regel „wann `?` greift“; ein E2E-Test öffnet die Übersicht mit `?`, mit dem Kürzel aus dem Terminal und über das Menü, und prüft, dass `?` in einem Eingabefeld getippt wird.
- [x] `docs/user-flows.md`: Tabelle „Tastenkürzel“ um `?` und das Kürzel ergänzt und berichtigt (Ctrl+Shift+T Neues Terminal, Zoom).
- [ ] `npm run check` und `npm run quality:change` laufen durch.

## Comments

- Entscheidungen: `spec.md`, „Öffnen“, „Grenzen“. Verhalten zum Ausprobieren im Clickdummy (`prototype/uebersicht/clickdummy.html`: ins Raster, ins Filterfeld, ins Terminal klicken und `?` drücken).
- 14.12.2026: Claude Code bindet Cmd+/ und Ctrl+/ nicht, aber Ctrl+_ an „Rückgängig“ (code.claude.com/docs/en/keybindings); Terminals senden für Ctrl+/ meist dasselbe Zeichen. Der Nutzer hat entschieden: Cmd+/ unter macOS, F1 unter Windows und Linux (Spec, „Öffnen“). Ticket 02 führt `?` und `{ darwin: 'Command+/', other: 'F1' }` schon als Katalog-Eintrag `key-overview`; dieses Ticket ersetzt das Kürzel mit Modifier durch den Register-Befehl.
- Gebaut in Welle 3 (9f439b3e3, f170b6239, e403d17de, 154c8b23c, 84f8aab72, bc72714e2), Prüfung am Ende. `check:fast` grün, E2E `71-tastenkuerzel` 4/4. Zusatz: Cmd+/ ist unter macOS im Markdown-Editor nicht mehr „Kommentar umschalten“ (CodeMirror hätte das Kürzel geschluckt); unter Windows/Linux bleibt Strg+/ dafür. Nicht geprüft: Cmd+/ auf deutscher Mac-Tastatur (Umschalt+7), F1 als echte Taste unter Windows/Linux (nur Unit-Test).
- Gesamtprüfung am Ende (14.12.2026, Branch `feature/hotkeys-anzeigen`, Start 607506466):
  - `npm run check`: Unit-Tests 1320 Dateien, 13401 Tests grün (30 übersprungen); Format, Typprüfung, Lint, Build grün. Exit 1 nur in der Qualitätsstufe durch zwei Befunde, die schon auf `feature/gitintegration` bestehen und Dateien betreffen, die dieses Feature nicht anfasst: Komplexität `src/renderer/src/components/frame/EnvironmentView.vue:224 <template>` und ein Duplikat `GitDiffPane.vue:35-39` / `GitRemoteBranchesPane.vue:36-41`. Darum bleibt das Kriterium „`npm run check` … läuft durch“ offen.
  - `npm run quality:change -- --base 607506466`: ohne neuen Befund.
  - Fake-E2E-Stufe: 226 bestanden, 1 gescheitert (`31-workspace-ansichten.e2e.mjs:248`, scheitert auch auf dem Branch-Start 607506466, geprüft in eigenem Worktree), 8 übersprungen. `71-tastenkuerzel`: 4/4. `01-erster-start` scheiterte in einem Lauf und auf dem Branch-Start (Zwischenablage), im letzten Lauf grün.
  - Drei Reviews (Spec, Integration, Standards): zwei P1 (`?` in Explorer/Session-Baum verschluckt, `?` beim Start einer Session) und elf P2 behoben (Commits seit a1fcad9b5).
  - Von Hand prüfen: Cmd+/ auf deutscher Mac-Tastatur (Umschalt+7); F1 als echte Taste unter Windows und Linux (nur Unit-Test, E2E nimmt dort das Menü nur unter macOS); Dialog bei 1280/1030 px gegen den Clickdummy nach den Review-Korrekturen.
- Bleibt in „Bauen“ (Regel in `docs/agents/issue-tracker.md`: nur mit allen Kriterien in die Prüfspalte). Offen ist allein der grüne `npm run check`, der an den zwei Befunden aus `feature/gitintegration` scheitert; sind die dort behoben, kann das Ticket nach einem neuen Lauf in „Nachprüfen“.
