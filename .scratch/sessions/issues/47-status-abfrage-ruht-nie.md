# 47: Die Status-Abfrage ruht nie

**What to build:** Die Status-Abfrage ruht nie.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 1.11. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 3.7 und 8.3. **Was:** `claude agents --json` läuft seltener, wenn kein Fenster den Fokus hat und sich nichts geändert hat, und sofort bei einem Ereignis der Transkript- oder Job-Dateien. Die Regel ist eine reine Funktion in `src/shared`.

## Abnahmekriterien

- [ ] Ein Leistungsvertrag (zählt Aufrufe mit falscher Uhr, misst keine Zeit): Aufrufe je Minute mit Fokus, ohne Fokus, nach einem Ereignis.
- [ ] Die Zeit bis zur Anzeige eines Statuswechsels im fokussierten Fenster ist nicht länger als heute (Messung mit dem vorhandenen Zeitmaß `claude.agents`).

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
- 2026-12-09, umgesetzt (Kriterien nicht abgehakt, Prüfung offen).
  - **Regel:** `nextPollInMs` in `src/shared/sessions/poll-interval.ts` (rein, Zeit als Parameter; Tests in `tests/unit/shared/sessions/poll-interval.test.ts`). Mit Fokus alle 2 s (`ACTIVE_POLL_MS`, unverändert). Ohne Fokus 2 s, bis sich 30 s nichts geändert hat (`QUIET_AFTER_MS`), danach alle 10 s (`QUIET_POLL_MS`). Ein Ereignis zählt wie Fokus: Die nächste Abfrage folgt höchstens 2 s nach dem Beginn der letzten, also nie häufiger als heute; ein Schwarm von Ereignissen ergibt einen Aufruf. `watchActivity` (`src/main/sessions/activity.ts`) hat dafür `wake()` und die Frage nach dem Fokus.
  - **Ereignisse:** jede Meldung des Transkript-Wächters (`append`, `metadata`, `subagents`), neu ein Wächter über `jobs/<ID>/state.json` (`src/main/adapters/claude-data/job-watch.ts`, Port `ClaudeData.watchJobs`, liest nichts) und der Fokus eines Fensters (`browser-window-focus`). Der Wächter über Jobs startet mit der Abfrage und schließt mit `dispose`.
  - **Werte begründet:** 10 s ohne Fokus ist fünf Mal seltener, der Status ist dann nur beim Zurückkehren wichtig, und der Fokus löst sofort aus. 30 s Ruhe vor dem Absenken, damit eine eben bewegte Session ohne Fokus nicht träge wirkt. Keine zweite Stufe (etwa 30 s): Mehr Regel für wenig Gewinn, und die Zeit bis zur Anzeige ohne Ereignis bliebe unter 10 s. `listedNow`, `listedAfresh`, `whereabouts` und `sessionIdOf` fragen weiter frisch ab: Anhängen, Beenden und Fortsetzen verlassen sich nie auf den langsamen Takt.
  - **Leistungsvertrag:** `tests/unit/main/sessions/activity-calls.test.ts` (falsche Uhr, CLI antwortet sofort, zählt Aufrufe). Zahlen:

    | Fall | vorher | nachher |
    |---|---|---|
    | Mit Fokus, je Minute | 30 | 30 |
    | Ohne Fokus, ohne Änderung, je Minute (nach den ersten 30 s) | 30 | 6 |
    | Ohne Fokus, erste Minute nach dem Start | 30 | 18 |
    | Ereignis ohne Fokus, 100 Meldungen auf einmal | kein Ereignis; Aufruf nach bis zu 2 s | 1 Aufruf, sofort wenn der letzte >= 2 s her ist, sonst 2 s nach dessen Beginn |
    | Ereignis ohne Fokus, danach ohne Änderung, 60 s | 30 | 6 (mit dem Aufruf des Ereignisses) |
    | Ereignis ohne Fokus, das den Stand ändert, 60 s danach | 30 | 18 (15 im 2-s-Takt für 30 s, 3 im 10-s-Takt) |

    „Vorher" ist der feste Takt von 2 s (30 je Minute, immer, solange ein Fenster offen war).
  - **Zeit bis zur Anzeige im fokussierten Fenster:** nicht länger als heute. Beleg über die Regel (Intervall mit Fokus ist dieselbe Konstante 2 s, ein Test prüft den Wert) und über den Test „Zeit bis zur Anzeige eines Statuswechsels mit Fokus: höchstens 2 Sekunden", der den Wechsel zu drei Zeitpunkten zwischen zwei Abfragen setzt. Ohne Fokus gilt höchstens 10 s, mit Ereignis höchstens 2 s (ebenfalls getestet). Eine echte Messung mit `claude.agents` ging hier nicht: Das Zeitmaß misst die Dauer eines einzelnen Aufrufs (`timeOperation`), nicht die Zeit von Wechsel bis Anzeige; sie braucht eine laufende Session unter einer echten `claude`-CLI mit angemeldetem Konto, und die Dauer eines Aufrufs ändert die Änderung nicht, nur ihre Zahl.
  - **Offen:** (1) Ob die Job-Datei `state.json` bei jedem Wechsel des Zustands geschrieben wird, ist aus der Windows-CLI abgeleitet (siehe `jobs.ts`) und für andere Systeme und CLI-Versionen nicht belegt; ohne diese Ereignisse gilt ohne Fokus höchstens 10 s. (2) Ein Wächter über `jobs/` kostet bei vielen Jobs Beobachter; Tiefe 1 und nur `state.json` begrenzen das. (3) Mit echtem `claude` unter macOS/Windows einmal prüfen.
