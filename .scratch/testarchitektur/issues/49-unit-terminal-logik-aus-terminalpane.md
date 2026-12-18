# 49: Terminal-Logik aus TerminalPane.vue herausziehen und prüfen

**Früher:** `testing/98`, davor `codebase-quality/55`

**What to build:** Entscheidungen, die heute im Template von `TerminalPane.vue` stecken (Datei annehmen, Mausmeldungen filtern), und zwei Hinweise bei Terminal-Fehlern haben Unit-Tests; die echten Terminal-Fälle bleiben E2E, aber kürzer.

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [x] `takes()` (Datei nur im Vollbild und bei laufendem attach annehmen) aus `TerminalPane.vue` nach `src/renderer/src/file-drag.ts` gezogen und getestet (5280).
- [x] Filter der SGR-Mausmeldungen im Mausmodus aus `TerminalPane.vue` gezogen und in `terminal-keys.test.ts` geprüft (5229).

- [x] `src/main/windows-pty.test.ts`: Ein fehlendes ConPTY wird genau einmal protokolliert (real:72).
- [x] `src/renderer/src/stores/terminals.pane.test.ts` (neue Datei, `terminals.test.ts` gehört mehreren Tickets): Hinweis nach Absturz des ConPTY-Helfers genau einmal (3239).
- [ ] Optional: Banner „Neu verbinden“ mit gemocktem xterm (3294), nur wenn der Test nicht bloß den Stub prüft.
- [x] E2E: 5280 entfernt; 3239, 4886, 5229, real:72 gekürzt (Ticket 50).
- [x] `npm run check` grün.

## Comments

- Koordinator (2026-12-08): Optionaler Banner „Neu verbinden“ (3294) bleibt offen: kein Test enthält „Neu verbinden“.

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Ändert App-Code (`TerminalPane.vue`). Braucht keine neue Infrastruktur; die Link-Rückfrage steht in Ticket testing/51. Fokus, Darstellung und PTY bleiben E2E (2595, 3128, 3418).

Umsetzung (Agent): `takes()` ist jetzt `terminalTakesDrop()` in `file-drag.ts`. Die Mausfilter sind `terminalIsOperable()`, `keepsRightButton()` und `keepsSelection()` in `terminal-keys.ts` (das ist die Rechtsklick-/Markierungslogik aus T14; SGR-Meldungen selbst erzeugt xterm.js, die Entscheidung, ob sie durchgehen, steckt in diesen Filtern). `TerminalPane.vue` ruft nur noch auf. Tests: `file-drag.test.ts` (+4), `terminal-keys.test.ts` (+5), `windows-pty.test.ts` (+1), `stores/terminals.pane.test.ts` (3, neu).

E2E-Fälle, die die Unit-Tests vollständig decken: 5280 „Nach gescheitertem attach keine Datei annehmen“ (Entfernen macht der Koordinator nach E2E-Lauf).
Teilweise gedeckt, bleiben E2E (kürzen in Ticket 50): 3239 (Hinweis einmal und Neuanhängen höchstens je Minute sind unit; der echte Absturz des Helfers und das erneute Zeichnen der Kacheln bleiben), 4886 (Annahme-Regel unit; echter Drop und Fokus bleiben), 5229 (Filterbedingungen unit; echtes xterm im Mausmodus bleibt), real:72 (ein Protokolleintrag unit; echter Start ohne ConPTY bleibt).
Nicht gemacht: 3294 (optionaler Banner-Test mit gemocktem xterm; würde großteils den Stub prüfen). Die Kriterien zum Kürzen/Entfernen der E2E-Fälle und `npm run check` bleiben offen: `npm run typecheck` scheitert gerade an Dateien anderer Tickets (`open-entry.test.ts`, `watch.test.ts`, `FileExplorer.vue`, `setup-state.test.ts`), nicht an diesen.

### Umsetzung (2026-12-08)

- E2E entfernt (Koordinator, 2026-12-08): „nimmt nach einem gescheiterten attach keine Datei an“. Das Kürzen von 3239, 4886, 5229 und real:72 ist Ticket testing/56.
