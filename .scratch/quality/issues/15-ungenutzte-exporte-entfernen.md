---
stage: verify
---
# 15: Ungenutzte Exporte, Typ-Exporte und Store-Mitglieder entfernen

**Früher:** `codebase-quality/09`

**What to build:** Die 58 ungenutzten Exporte, 126 ungenutzten Typ-Exporte und 3 ungenutzten Store-Mitglieder aus dem fallow-Bericht sind weg: überflüssiges `export` entfernt, toter Code gelöscht.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `npm run quality -- dead-code` meldet keine ungenutzten Exporte, Typ-Exporte und Store-Mitglieder mehr.
- [x] Wird ein Name nur in der eigenen Datei benutzt, fällt nur das `export` weg; wird er gar nicht benutzt, fällt der Code weg (mit `fallow dead-code --trace <datei>:<export>` vorher geprüft).
- [x] Ungenutzte Re-Exporte in den `index.ts` der Adapter (`claude-data`, `claude-cli`) sind entfernt; die ESLint-Regel „nur über ClaudeData“ gilt weiter.
- [x] Die Store-Mitglieder `useTerminalsStore.showFileBeside`, `useWorkflowStore.conflict` und `.sessionsOf` sind entfernt, samt Code, der nur ihnen diente.
- [x] Keine neuen Ausnahmen in `.fallowrc.jsonc` und keine `fallow-ignore`-Kommentare.
- [x] `npm run check` grün.

## Comments

Liste: `../research/fallow/bericht-2026-12-07-nach-pr20.md` (nach dem Merge von PR20; `phaseOf` ist dort schon weggefallen, neu sind u. a. Exporte aus Projekt-Einrichtung, Vorlagen, Löschen im Explorer und dem Playwright-Gerüst), Abschnitte „Unused exports“, „Unused type exports“, „Unused store members“. Entscheidungen 2 und 3 in Ticket 05. Stichproben im Review von 03 waren alle echte Befunde.
- Umgesetzt mit fallow vorher/nachher: ungenutzte Exporte 58 → 0, ungenutzte Typ-Exporte 126 → 0, ungenutzte Store-Mitglieder 3 → 0 (dead-code gesamt 212 → 23; übrig sind die 13 doppelten Exporte für Ticket 10/07 und 10 Dev-Abhängigkeiten). `npm run check` Exit 0.
- Vorgehen: `fallow fix` für die Exporte (die `.fallowrc.jsonc`-Änderung, die es vorschlägt, wurde verworfen), Typ-Exporte und Re-Exporte von Hand. Gelöscht wurde nur toter Code: `sessionPhases`, `InputOf`, `EditModel`, `Conflict`, `templateOrigins` (jetzt direkter Union-Typ), `useWorkflowStore.conflict`/`sessionsOf` samt Importen; `showFileBeside` bleibt im Store als lokale Funktion, nur das Mitglied fiel weg. Folgebefunde (`LinkedSession`, `MarkdownImage`) verloren ihr `export` ebenfalls.
- Abweichung: In `tests/e2e/**` fiel nur das `export` weg (`markdownReply`, `electronApp`, `selector`, `centerOf`; `defaultTimeout` ist jetzt eine lokale Konstante).
- Nach dem Merge von PR20 (fb961bb) kamen mit dem Session-Baum (sessions/42, sessions/43) und dem Linux-Rauchtest 3 ungenutzte Exporte und 8 ungenutzte Typ-Exporte dazu; aufgelöst im Commit „15: ungenutzte Exporte aus dem Session-Baum entfernt“. Alle werden nur in der eigenen Datei benutzt (vorher mit `fallow dead-code --trace` geprüft), also fiel nur das `export` weg: `LINE` (`scripts/lib/smoke.mjs`), `STARTED_FROM_KEPT` und `StartedFromStore` (`started-from.ts`), `isExpanded`, `SessionNode`, `FoldNode`, `TicketNode`, `GroupNode`, `TextPart` (`session-tree.ts`), `StartScan` (`started-sessions.ts`). Der Re-Export `StartedSession` aus `started-sessions.ts` ist gelöscht; der Typ kommt weiter aus `ports/claude-data`.
