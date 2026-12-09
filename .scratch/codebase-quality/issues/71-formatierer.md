# 71: Ein Formatierer für das ganze Repo

**What to build:** Ein Formatierer für das ganze Repo, eingeführt als ein einzelner Commit, der nur formatiert; `npm run format` und eine Prüfung in `npm run check`.

**Type:** task

**Blocked by:** technik/159

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 0.0b. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: „Entscheidungen“, entschieden am 9. Dezember 2026. **Was:** Ein Formatierer (Vorschlag: oxfmt; passt er nicht, Prettier) für das ganze Repo, eingeführt als ein einzelner Commit, der nur formatiert, bevor die übrigen Pakete der Welle 0 beginnen. Ein Befehl `npm run format`; `npm run check` prüft die Formatierung. Der Commit kommt in `.git-blame-ignore-revs`.

## Abnahmekriterien

- [ ] Ein Commit enthält nur die Formatierung; `npm run check` ist davor und danach grün.
- [ ] `.git-blame-ignore-revs` nennt ihn; CLAUDE.md nennt `npm run format`.
- [ ] Eine falsch formatierte Datei lässt `npm run check` scheitern (Probe im Ticket).

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.
