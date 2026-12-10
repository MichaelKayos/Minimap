# 38: Screenreader-Modus für Terminals

**What to build:** Ist am System ein Screenreader aktiv, schalten alle Terminals von Minimap den `screenReaderMode` von xterm.js ein, damit NVDA, Narrator und VoiceOver die Ausgabe lesen können.

**Type:** task

**Status:** ready-for-agent

Research: [Terminals einbetten](../research/terminal-einbettung-best-practices.md), Abschnitt 4, Nr. 11 (VS Code koppelt ihn an den Barrierefreiheits-Dienst).

## Entwurf

- Quelle: `app.isAccessibilitySupportEnabled()` und das Ereignis `accessibility-support-changed` von Electron; der Renderer bekommt den Wert über den Preload.
- Betrifft `TerminalPane.vue` (Optionen von xterm.js).
- Entschieden 2026-12-10: Minimap folgt dem System, auch live; kein eigener Schalter. Gilt für alle Terminals, Sessions wie Shells.

## Abnahmekriterien

- [ ] Mit aktivem Screenreader ist `screenReaderMode` in jedem Terminal an, in Sessions wie in Shells, sonst aus. Es gibt keine Einstellung dafür.
- [ ] Ändert sich der Zustand, während Minimap läuft, folgen offene Terminals ohne Neuladen.
- [ ] Test für die Weitergabe des Werts; von Hand mit NVDA (Windows) und VoiceOver (macOS) geprüft, im Ticket vermerkt.
- [ ] `npm run check` und `npm run quality:change` grün.


## Comments
