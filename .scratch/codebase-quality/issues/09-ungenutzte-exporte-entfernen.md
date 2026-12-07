# 09: Ungenutzte Exporte, Typ-Exporte und Store-Mitglieder entfernen

**What to build:** Die 49 ungenutzten Exporte, 108 ungenutzten Typ-Exporte und 4 ungenutzten Store-Mitglieder aus dem fallow-Bericht sind weg: überflüssiges `export` entfernt, toter Code gelöscht.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `npm run quality -- dead-code` meldet keine ungenutzten Exporte, Typ-Exporte und Store-Mitglieder mehr.
- [ ] Wird ein Name nur in der eigenen Datei benutzt, fällt nur das `export` weg; wird er gar nicht benutzt, fällt der Code weg (mit `fallow dead-code --trace <datei>:<export>` vorher geprüft).
- [ ] Ungenutzte Re-Exporte in den `index.ts` der Adapter (`claude-data`, `claude-cli`) sind entfernt; die ESLint-Regel „nur über ClaudeData“ gilt weiter.
- [ ] Die Store-Mitglieder `useTerminalsStore.showFileBeside`, `useWorkflowStore.conflict`, `.sessionsOf` und `.phaseOf` sind entfernt, samt Code, der nur ihnen diente.
- [ ] Keine neuen Ausnahmen in `.fallowrc.jsonc` und keine `fallow-ignore`-Kommentare.
- [ ] `npm run check` grün.

## Comments

Liste: `../research/fallow/bericht-2026-12-07.md`, Abschnitte „Unused exports“, „Unused type exports“, „Unused store members“. Entscheidungen 2 und 3 in Ticket 05. Stichproben im Review von 03 waren alle echte Befunde.
