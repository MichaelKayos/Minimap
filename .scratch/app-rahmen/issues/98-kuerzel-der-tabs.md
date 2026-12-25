---
stage: verify
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 98: Kürzel der Tabs

**What to build:** Ctrl+Tab und Ctrl+Shift+Tab (auch Ctrl+PageDown/PageUp) wechseln zum nächsten und vorigen Tab in der Reihenfolge der Leiste, Mod+1 bis Mod+8 springen, Mod+9 zum letzten. Mod+W schließt den aktiven Tab, beim letzten das Fenster. Die App fängt diese Tasten vor dem Terminal ab.

**Type:** task

**Blocked by:** 92

**Status:** ready-for-agent

## Ausgangslage

Plan: Entscheidungen 10, 24 und 25, Risiken „Mod+W“ und „Ctrl+Tab“. Register in `src/shared/commands.ts` und `src/shared/app-menu-commands.ts`; Ctrl+W heute Electron `role: 'close'` (`menu-template.ts`, ADR 0025); Abfangen vor xterm wie `switchesPane` in `terminal-keys.ts`. Kürzel und Menü „Gehe zu“ in `docs/user-flows.md` nachtragen.

## Abnahmekriterien

- [x] Ctrl+Tab, Ctrl+Shift+Tab, Ctrl+PageDown und Ctrl+PageUp wirken überall im Fenster, auch im Terminal, und gehen nicht an die CLI (Entscheidung 25)
  - Prüfung: standard · Unit-Test von `terminal-keys.ts` · manual
- [x] Mod+1 bis 8 zeigen Tab 1 bis 8, Mod+9 den letzten; unter Windows und Linux gehen Ctrl+1 bis 9 bei Fokus im Terminal an die CLI, unter macOS wirken Cmd+1 bis 9 überall
  - Prüfung: standard · Unit-Test von `terminal-keys.ts` · manual
- [x] Cmd+T (macOS) bzw. Ctrl+T außerhalb des Terminals (Windows, Linux) öffnet einen neuen Workspace-Tab; im Terminal geht Ctrl+T an die CLI (Entscheidung 24)
  - Prüfung: standard · Unit-Test von `terminal-keys.ts` · manual
- [x] Mod+W schließt den aktiven Tab mit denselben Rückfragen wie ✕; beim letzten Tab verbirgt bzw. schließt es das Fenster wie heute
  - Prüfung: critical · Unit-Test der Menüvorlage und E2E für Tab und Fenster · manual
- [x] Vorher nachgeschlagen: welche Strg-Tasten Claude Code, Codex und Gemini im Terminal nutzen (Liste im Kommentar); ist eine der App-Tasten dort belegt, geht sie bei Fokus im Terminal an die CLI (Entscheidung 25)
  - Prüfung: standard · Liste im Kommentar mit Quellen · manual
- [ ] Alle Befehle stehen unter „Gehe zu“ und in der Übersicht der Tastenkürzel; `docs/user-flows.md` nennt sie
  - Prüfung: standard · Inhalt verglichen · manual
- [x] `npm run check:fast`, betroffene E2E und `npm run quality:change` grün; CI grün
  - Prüfung: standard · CI grün auf dem Commit · manual

## Comments
- 2026-12-20: Prüfung von Hand nach dem Bau (Nutzer): Ctrl+Tab unter macOS, Windows und Linux (Fenstermanager), Mod+W am letzten Tab unter Windows und macOS. Ein Konflikt geht als neues Ticket zurück.
- 2026-12-20: Übergabe an den Autopilot.
- 2026-12-22: Gebaut in Welle 3 (c24fa14ac, 63bc10b02, 622de39d8, 00eddcbde), Prüfung am Ende. Strg-Tasten der CLIs nachgeschlagen: Claude Code (https://code.claude.com/docs/en/keybindings) Ctrl+T Aufgabenliste, Ctrl+W frei (Meta+W belegt), frei: Ctrl+Tab, Ctrl+Shift+Tab, Ctrl+PgUp/PgDn, Ctrl+1..9; Codex CLI (https://github.com/openai/codex/blob/main/codex-rs/tui/src/keymap.rs) Ctrl+T Verlauf, Ctrl+W Wort löschen, frei wie oben; Gemini CLI (https://github.com/google-gemini/gemini-cli/blob/main/docs/reference/keyboard-shortcuts.md) Ctrl+T TODO-Liste, Ctrl+W Wort löschen, frei wie oben. Folge: Ctrl+Tab, Ctrl+Shift+Tab und Ctrl+PgUp/PgDn gehören immer der App (Plan bleibt); Ctrl+T, Ctrl+W und Ctrl+1..9 gehen unter Windows und Linux im Terminal an die CLI. Mod+W schließt den vorderen Tab über den Befehl `go-closeTab`, am letzten Tab das Fenster über `window-close` (Weg wie das ✕ des Fensters, ADR 0025). Mod+1..8 ohne Eintrag unter „Gehe zu“, in der Übersicht als eine Zeile. E2E lokal nicht gelaufen (Speicher).
- 2026-12-23: In die Prüfspalte. Gesamtstand 2026-12-23: CI grün auf f58974b25 (Prüfungen 51191213128: Unit-Tests mit Coverage, fallow, ESLint, Typprüfung, Linux-E2E der betroffenen Specs, Probe Entfernen für alle neun Erweiterungen); `npm run quality:change` gegen main ohne neuen Befund; lokal je Welle die Unit-Tests der berührten Ordner und eingeschränkte Typprüfung (der volle `check:fast` passt nicht in den Speicher dieses Rechners), E2E lokal für Job 02, 06, 08, 11. Drei Reviews (Spezifikation, Zusammenspiel, Standards) mit Befunden P0/P1 behoben. Offen: Mod+1 bis 8 stehen nicht einzeln unter „Gehe zu“ (nur „Letzter Tab“), in der Übersicht als eine Zeile.
- 2026-12-23: Das offene Kriterium geht als Folgeticket 105 weiter.
