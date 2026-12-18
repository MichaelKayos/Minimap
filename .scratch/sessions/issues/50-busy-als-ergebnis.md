---
stage: verify
---
# 50: `Failed('busy')` wird ein Ergebnis

**What to build:** Failed('busy') wird ein Ergebnis.

**Type:** task

**Blocked by:** [architecture/97](../../architecture/issues/97-terminals-teilen-follow-workflow-write-queue.md)

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 3.5, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Smell aus dem Standards-Review nach Welle 2; Muster aus 2.12 (architecture/96). **Was:** Die sechs `throw new Failed('busy', …)` (`terminals.ts` 2, `rename/index.ts` 4; in `setup/setup.ts` steht heute keine mehr) werden `{ ok: false, failure }` mit `FailureKind` `busy`. Die Aufrufer und Routen reichen das Ergebnis durch; die Oberfläche zeigt denselben Satz wie heute.

## Abnahmekriterien

- [x] Kein `Failed('busy'` in `src` (Suche).
- [x] Je Stelle ein Test, der das Ergebnis prüft statt einer Ausnahme; die Oberfläche zeigt denselben Text (ein Test der Oberfläche für das Umbenennen).
- [x] E2E `19-umbenennen` und `07-terminal-anhaengen` unverändert grün.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
- 2026-12-10, Teilstand (Schritt 1): In `src/main/rename/index.ts` sind die vier `Failed('busy', …)` Ergebnisse: `typeRename` und `renameEnded` liefern `Failure | undefined`, `blockedBy` ein `Failure`, neuer Helfer `busy`; `renameSession` macht daraus `{ ok: false, failure }`. Die Antwort von `renameSession` war schon ein Ergebnis, Vertrag, Routen und Oberfläche bleiben, der Satz ist derselbe. Geprüft: `npx vitest run --project node tests/unit/main/rename` (35 grün, die `busy`-Fälle prüfen schon das Ergebnis), `npm run typecheck`, `npm run lint`. Nicht geprüft: `npm run check`, E2E 19 und 07. Kriterien bleiben offen.
- Offen (Schritt 2, `opus`): Die zwei `Failed('busy')` in `src/main/terminal/terminals.ts` (`attachTerminal`, `closeTerminal`). Dafür müssen `terminal.attach` (heute `v.boolean()`) und `sessions.stop` (heute `v.boolean()`) ganz auf `{ ok: true, … } | { ok: false, failure }` umgestellt werden, samt `elsewhere` und `cli-failed` (`halt`, `stopRunning`, `stopSession`, `stopFromWindow`, `quit.ts` `stopAll`, `TerminalPane.vue`, `attach-outcome.ts`, Tests, E2E 07 und 19). Das ändert den Vertrag zweier Einträge; deshalb nicht in Schritt 1.
- 2026-12-10, Schritt 2: Vor dem Umbau `feature/fundament` (architecture/109, architecture/97) in `pol/sessions-50` zusammengeführt, ohne Konflikte. `terminal.attach` und `sessions.stop` sind ganz auf Ergebnisse umgestellt: neue Typen `AttachSessionResult = { ok: true; attached: boolean } | { ok: false; failure }` (`src/shared/terminal.ts`) und `StopSessionResult = { ok: true; stopped: boolean } | { ok: false; failure }` (`src/shared/session.ts`), Schemas im Vertrag (`contract/terminal.ts`, `contract/sessions.ts`, bisher `v.boolean()`). Im Hauptprozess: `attachTerminal` liefert `busy` (endendes `attach`), `closeTerminal` `Failure | undefined` (Helfer `detachIncomplete`), `check` in der Route `elsewhere` als `Failure` statt Ausnahme, `attachAttempt`/`attachSession` reichen das Ergebnis durch; `halt`/`stopRunning`/`stopSession` liefern `busy`, `elsewhere`, `cli-failed` als Ergebnis (`claude stop` als eigener Schritt `cliStop`, damit `halt` unter der Schwelle von fallow bleibt), `stopsSucceeded` zählt ein `ok: false` als gescheitert, `stopFromWindow` zeigt den Hinweis mit `failure.message` (derselbe Text wie `detailOf`) und gibt das Ergebnis zurück, `quit.ts` `stopAll` liest `failure.message` statt der Meldung der Ausnahme. Ausnahmen bleiben nur für Unerwartetes (gescheiterte Abfrage der Liste, Fehler im Nachschlagen); `stopFromWindow` und `stopAll` machen daraus mit `failureOf` dasselbe wie bisher. Oberfläche: `TerminalPane.vue` zeigt bei `ok: false` `failure.message` im selben Satz wie bisher (`attachFailed`), der Store fürs Beenden kehrt bei `ok: false` oder `stopped: false` still zurück (die Meldung zeigt der Hauptprozess, wie bisher). `attach-outcome.ts` blieb unverändert (nimmt schon Zustände, keine Booleans der Route).
  - Zahlen: `Failed('busy'` in `src`: vorher 2 (nach Schritt 1), nachher 0. `throw new Failed` in `terminal/`, `quit/` und `ipc/routes/terminal.ts`: vorher 5, nachher 0.
  - Kriterium 1 (kein `Failed('busy'`): erfüllt, `grep -rn "Failed('busy'" src` ohne Treffer.
  - Kriterium 2 (Tests): `attachTerminal` → `tests/unit/main/terminal/terminals.test.ts` („ein Anhängen während des Endens wird abgelehnt“, „nach /clear …“: `toEqual(busy)`); `closeTerminal` → dieselbe Datei („lässt eine Trennung erst nach …“, „gilt nach der letzten Grenze als verloren“: `resolves` mit `kind: 'busy'`); Beenden mit `busy` → `tests/unit/main/quit/stop.test.ts` („endet das Terminal nicht rechtzeitig …“) und `stop-from-window.test.ts` (Ergebnis `busy`, derselbe Satz im Hinweis); `stopAll` → `quit.test.ts` („nennt den Grund aus dem Ergebnis …“); `elsewhere` beim Anhängen → `tests/unit/main/ipc/routes/terminal.test.ts`. Oberfläche Terminal: `tests/unit/renderer/src/components/terminal/TerminalPane.test.ts` („zeigt `busy` als Ergebnis mit demselben Satz wie früher als abgelehnte Anfrage“, vergleicht beide Wege). Umbenennen: keine Änderung in der Oberfläche, der vorhandene Test `tests/unit/renderer/src/components/dialogs/RenameDialog.test.ts` („zeigt die Meldung bei Misserfolg und bleibt offen“) deckt `{ ok: false, failure }` ab.
  - Kriterium 3 (E2E): `MINIMAP_E2E_GREP=07-terminal-anhaengen npm run test:e2e -- --stage=fake`: 6 bestanden, 1 übersprungen (Absturz des Helfers, nur Windows); `MINIMAP_E2E_GREP=19-umbenennen …`: 2 bestanden; keine Abweichung vom Vertrag im Protokoll.
  - Geprüft: `npm run typecheck`, `npm run lint`, `npm run check:fast` (324 Dateien, 3538 Tests grün), `npm run quality:change -- --base feature/fundament` (kein toter Code, keine Zyklen; ein Befund CRAP mit geschätzter Abdeckung: `typeRename` aus Schritt 1, mit gemessener Abdeckung der Tests von `rename/` fällt er heraus). Nicht geprüft: `npm run check`, die volle E2E-Suite.
  - Nebenbei: Commit `3fed1428` hatte den Symlink `node_modules` mit eingecheckt; dieser Commit nimmt ihn aus dem Index (die Datei bleibt).
- 2026-12-10, Nach Review Welle 3: `typeRename` und `renameEnded` in `src/main/rename/index.ts` liefern jetzt alle erwartbaren Fälle als `Failure` (`not-running`, `not-ready`), `renameSession` ebenso `invalid-input` und `gone`; neuer Helfer `fail(kind, message)`. `try/catch` bleibt nur für Unerwartetes (etwa `writeTitle` aus dem Agent SDK). Meldungen und Arten unverändert; die Tests unter `tests/unit/main/rename/` prüften schon das Ergebnis (35 grün, ohne Änderung).
- 2026-12-10, Nach Review Welle 3: Die Form `Failure | undefined` (`closeTerminal`, Schritte in `rename/`) ist in `docs/architecture.md` („Fehler und Ergebnisse“) als erlaubte interne Form im Hauptprozess genannt; nach außen `{ ok, failure }`. Nicht vereinheitlicht: `closeTerminal` wird von `quit/stop.ts` gelesen, ein Umbau auf `{ ok }` hätte zwei Module und ihre Tests berührt, ohne etwas an der Grenze zu ändern.
- 2026-12-10, Nach Review Welle 3: Kommentar an `notStopped` in `src/main/quit/stop-from-window.ts` berichtigt („aus einem Fenster“: Der Zustand gilt je Prozess).
- 2026-12-10, Ende Welle 3: `npm run check` grün (522 Testdateien), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün. Alle Kriterien erfüllt, in die Prüfspalte.
