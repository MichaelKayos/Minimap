# 09: Ungenutzte Exporte, Typ-Exporte und Store-Mitglieder entfernen

**What to build:** Die 58 ungenutzten Exporte, 126 ungenutzten Typ-Exporte und 3 ungenutzten Store-Mitglieder aus dem fallow-Bericht sind weg: überflüssiges `export` entfernt, toter Code gelöscht.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `npm run quality -- dead-code` meldet keine ungenutzten Exporte, Typ-Exporte und Store-Mitglieder mehr.
- [ ] Wird ein Name nur in der eigenen Datei benutzt, fällt nur das `export` weg; wird er gar nicht benutzt, fällt der Code weg (mit `fallow dead-code --trace <datei>:<export>` vorher geprüft).
- [ ] Ungenutzte Re-Exporte in den `index.ts` der Adapter (`claude-data`, `claude-cli`) sind entfernt; die ESLint-Regel „nur über ClaudeData“ gilt weiter.
- [ ] Die Store-Mitglieder `useTerminalsStore.showFileBeside`, `useWorkflowStore.conflict` und `.sessionsOf` sind entfernt, samt Code, der nur ihnen diente.
- [ ] Keine neuen Ausnahmen in `.fallowrc.jsonc` und keine `fallow-ignore`-Kommentare.
- [ ] `npm run check` grün.

## Comments

Liste: `../research/fallow/bericht-2026-12-07-nach-pr20.md` (nach dem Merge von PR20; `phaseOf` ist dort schon weggefallen, neu sind u. a. Exporte aus Projekt-Einrichtung, Vorlagen, Löschen im Explorer und dem Playwright-Gerüst), Abschnitte „Unused exports“, „Unused type exports“, „Unused store members“. Entscheidungen 2 und 3 in Ticket 05. Stichproben im Review von 03 waren alle echte Befunde.
