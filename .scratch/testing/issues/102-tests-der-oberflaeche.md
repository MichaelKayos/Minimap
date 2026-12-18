---
stage: verify
---
# 102: Tests der Oberfläche: ein Stil, gemeinsame Bausteine

**Früher:** `codebase-quality/84`

**What to build:** Tests der Oberfläche: ein Stil, gemeinsame Bausteine.

**Type:** task

**Blocked by:** [user-interface/10](../../user-interface/issues/10-navigation-an-einer-stelle.md), [app-rahmen/52](../../app-rahmen/issues/52-overlays-und-eine-rueckfrage.md)

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 4.10, Größe M, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.11 (ohne den Alias, der in 3.9 kommt); Review 6, 7. **Was:** Keine neue `.ssr.test.ts` (Lint); eine vorhandene wird auf `mountWithApp` umgestellt, wenn ein Paket ihre Komponente ändert. Bausteine für Session und Ticket in `tests/unit/builders.ts` statt der lokalen; `squeeze`/`sortClasses` einmal. Eigene Tests für `stores/dialogs`, `leave-guards`, `use-overlay`, `use-popup-menu`, `use-view-history`, soweit 4.3 und 4.7 sie nicht schon liefern.

## Abnahmekriterien

- [x] Die Zahl der `.ssr.test.ts` steht mit Datum im Ticket (heute 31) und kann nur fallen (Lint).
- [x] Lokale Bausteine für Session und Ticket: Zahl vorher und nachher im Ticket.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 4. Zahlen auf `1d08ee9e` (nach dem Merge der Felder) nachgezählt, siehe Spalte „Nach Welle 3“ der Messlatte.
- 2026-12-10, umgesetzt (Paket 4.10, Branch `pol/codebase-quality-84`, Stand `39d99301`). **Nicht abgehakt, nicht verschoben.**
  - **Vorhanden, nicht neu geschrieben:** `stores/dialogs` (`dialogs.test.ts`, 4.7), die Navigation mit Wächtern (`view.navigate.test.ts`, 4.3), `use-followers` und `use-dom-event` (4.8).
  - **Neu:** `tests/unit/renderer/src/stores/leave-guards.test.ts` (8 Tests; `leave-guards.ts` gibt es noch, unter `stores/`, gefragt wird von `navigate`), `composables/use-overlay.test.ts` (4), `use-popup-menu.test.ts` (7), `use-view-history.test.ts` (5, die Verbindung zum Verlauf: Aufzeichnen, fehlende Dateien, andere Fenster, Maustasten, Aushängen).
  - **`status-menu-keys.test.ts`:** Sie prüfte `menuKey` aus `menus/menu-keyboard.ts` (`menu-keys.ts` gibt es seit 4.1 nicht mehr). Verschoben in `tests/unit/renderer/src/menus/menu-keyboard.test.ts` (dort als eigener `describe`, die Datei unter `components/workflow/` entfällt).
  - **`squeeze`/`sortClasses`:** einmal in `tests/unit/renderer/src/components/render.testutil.ts`; vorher in 4 Dateien (`squeeze` 4 Mal, `sortClasses` 2 Mal), jetzt 0 lokale.
  - **Lint:** `tests/lint/ssr-tests-fallen-nur.test.ts`, eine Ratsche über die Zahl `MAX_SSR_TESTS = 31` (Stand 2026-12-10); sie schlägt bei mehr fehl und verlangt, die Zahl zu senken, wenn weniger da sind. Keine Zeile in `eslint.config.js`.
  - **Bausteine für Session und Ticket:** Lokale Funktionen, die ein volles `Session`- oder `Ticket`-Literal bauen (auch mit `as Session`): vorher 26 in 24 Dateien (11 Ticket, 15 Session), nachher 0; die Funktionen heißen in den Tests weiter `session(...)`/`ticket(...)`, sind aber dünne Hüllen um `session`/`ticket` aus `tests/unit/builders.ts` (sie geben Titel, Pfad oder Nummer vor). Nicht angefasst: `workflow-fixture.ts` und `workflow-board.test.ts` (bauten schon über `builders`), kleine Ableitungen wie `sessionNode`, `running`-Hüllen mit Teilobjekten ohne `Session`-Literal.
  - **Abweichung:** In `ReadingView.ssr` und `SessionTile.ssr` stand `status: 'idle'`, den es nicht gibt (verdeckt durch `as Session`); jetzt `'free'`, die Tests bleiben grün.
  - **Zahlen:** `.ssr.test.ts` 31 vorher, 31 nachher (keine neue, keine gelöscht, keine umgestellt; kein Paket hat eine Komponente dieser Tests geändert). `max-lines`-Warnungen: 33 vorher, 33 nachher (`board.test.ts` schrumpfte von 723 auf 708 Zeilen (Codezeilen jetzt 652), bleibt darüber; keine Datei wuchs über 450).
  - **Geprüft:** `npm run typecheck`, `npm run lint` (0 Fehler), `npm run quality:change -- --base feature/fundament` (keine Befunde), die 30 geänderten und neuen Testdateien (270 Tests) und der Lint-Test grün. **Nicht geprüft:** `npm run check` (laut Regeln nicht gelaufen), E2E.
  - **Kriterien:** (1) Zahl mit Datum steht oben, Ratsche per Lint-Test vorhanden. (2) Zahl vorher und nachher steht oben. Beide nicht abgehakt.
- 2026-12-10, Ende Welle 4: `npm run check` grün (534 Testdateien, 6010 Tests), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün (`49afee36`, Windows und macOS). In die Prüfspalte.
