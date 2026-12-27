---
stage: verify
---
# 50: `useXterm`: ein Aufbau für Kachel und Start-Terminal

**What to build:** useXterm: ein Aufbau für Kachel und Start-Terminal.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 4.6, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.6; Review 5.5, 6. **Was:** Ein Composable für Aufbau, Größe, Addons, Kontextverlust und Abbau von xterm, genutzt von `TerminalPane.vue` und `StartTerminal.vue`. Was nur für Claude Code gilt (Bild beruhigt, Schritte, Vortippen), bleibt außerhalb. Bezug zu terminal/31 (WebGL-Kontexte ab 17 Sessions): Der Kontextverlust wird einmal behandelt; die Messung und Entscheidung von terminal/31 bleibt in jenem Ticket.

## Abnahmekriterien

- [x] Der Aufbau von xterm steht einmal (`new Terminal(` nur im Composable); ein Test deckt Anhängen, Ende und Kontextverlust am Composable.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 4. Zahlen auf `1d08ee9e` (nach dem Merge der Felder) nachgezählt, siehe Spalte „Nach Welle 3“ der Messlatte.
- 2026-12-10, umgesetzt (Paket 4.6): `useXterm` in `src/renderer/src/composables/use-xterm.ts` baut das Terminal (Aussehen der App plus Optionen des Aufrufers, `blinkFollowsMotion`), lädt Schrift, Fit-Addon und weitere Addons vor dem Öffnen, folgt der Größe des Hosts (`ResizeObserver`, Rückruf `resized` oder `fit`), zeichnet mit WebGL samt Kontextverlust (`useWebgl`, unverändert aus `TerminalPane.vue`) und baut mit der Komponente ab. `TerminalPane.vue` und `StartTerminal.vue` nutzen es; Bild beruhigt, Schritte, Vortippen, Anhängen der Session, Links (nur der Handler), Tasten und Ziehen bleiben in `TerminalPane.vue`, die Tastenbehandlung unverändert. `minimapTerminal` (E2E) bleibt in `TerminalPane.vue`, damit das Start-Terminal keine Kachel-Selektoren trifft; der Zähler `minimapFits` sitzt jetzt in `fit` des Composables und zählt auch beim Start-Terminal (liest kein E2E).
- Zahlen: `new Terminal(` vorher 2 (`TerminalPane.vue`, `StartTerminal.vue`), nachher 1 (`use-xterm.ts`). `TerminalPane.vue` 745 → 700 Zeilen, `StartTerminal.vue` 89 → 72, neu `use-xterm.ts` 98.
- Kriterium: erfüllt. Beleg: `grep -rn "new Terminal(" src` nur im Composable; `tests/unit/renderer/src/composables/use-xterm.test.ts` (7 Fälle) deckt Anhängen (Schrift, Addons vor dem Öffnen, Beobachten der Größe; kein Öffnen nach dem Abbau), Ende (Beobachter getrennt, Terminal abgebaut) und Kontextverlust (Addon abgebaut, nächstes `useWebgl` lädt neu; Windows ohne WebGL).
- Verhalten von terminal/26 (`cursorBlink`, `blinkFollowsMotion`) und terminal/31 (Kontextverlust „bis zum nächsten Vollbild“, Aufrufe von `useWebgl` in `activate`) unverändert übernommen. Kleine Änderung der Reihenfolge beim Abbau: Das Composable baut das Terminal in seinem `onUnmounted` ab, das vor dem der Komponente läuft (vorher zuletzt); dazwischen läuft nichts Asynchrones. Das Start-Terminal lädt das Fit-Addon beim Öffnen statt beim Bau.
- Geprüft: `npm run typecheck`, `npm run lint`, `npm run check:fast` (8 Dateien, 85 Tests), die unveränderten Tests von `TerminalPane` und `StartTerminal` (25), `npm run build` und `npm run budget`, `npm run quality:change -- --base feature/fundament` (kein neuer Befund), E2E `05-raster-und-terminal` einzeln (15 bestanden). Nicht geprüft: `npm run check` (Regel der Welle), übrige E2E (etwa Start einer neuen Session mit dem Start-Terminal), Windows und macOS.
- 2026-12-10, Ende Welle 4: `npm run check` grün (534 Testdateien, 6010 Tests), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün (`49afee36`, Windows und macOS). In die Prüfspalte.
