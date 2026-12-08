# 55: Terminal-Logik aus TerminalPane.vue herausziehen und prüfen

**What to build:** Entscheidungen, die heute im Template von `TerminalPane.vue` stecken (Datei annehmen, Mausmeldungen filtern), und zwei Hinweise bei Terminal-Fehlern haben Unit-Tests; die echten Terminal-Fälle bleiben E2E, aber kürzer.

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [ ] `takes()` (Datei nur im Vollbild und bei laufendem attach annehmen) aus `TerminalPane.vue` nach `src/renderer/src/file-drag.ts` gezogen und getestet (5280).
- [ ] Filter der SGR-Mausmeldungen im Mausmodus aus `TerminalPane.vue` gezogen und in `terminal-keys.test.ts` geprüft (5229).

- [ ] `src/main/windows-pty.test.ts`: Ein fehlendes ConPTY wird genau einmal protokolliert (real:72).
- [ ] `src/renderer/src/stores/terminals.test.ts`: Hinweis nach Absturz des ConPTY-Helfers genau einmal (3239).
- [ ] Optional: Banner „Neu verbinden“ mit gemocktem xterm (3294), nur wenn der Test nicht bloß den Stub prüft.
- [ ] E2E: 5280 entfernt; 3239, 4886, 5229, real:72 gekürzt (Ticket 56).
- [ ] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Ändert App-Code (`TerminalPane.vue`). Braucht keine neue Infrastruktur; die Link-Rückfrage steht in Ticket 51. Fokus, Darstellung und PTY bleiben E2E (2595, 3128, 3418).
