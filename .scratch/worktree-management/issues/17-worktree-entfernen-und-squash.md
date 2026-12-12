---
stage: verify
---

# 17: Worktree entfernen, auch wenn er nie „zusammengeführt“ wird

**What to build:** Ein Worktree, der nie „zusammengeführt“ wird (Squash- oder Rebase-Merge, Merge nur auf dem Remote, keine Commits, aufgegebene Arbeit, fremd angelegt), lässt sich in Minimap entfernen, ohne committete Arbeit zu verlieren.

**Type:** task

**Blocked by:** 11

**Status:** ready-for-agent

Priorität P1, aus dem UX-Review vom 11. Dezember 2026 (Befunde 1 und 6).

## Was passiert

„Aufräumen“ gibt es nur im Zustand `merged` (`src/shared/git/worktree-cleanup.ts`, `cleanUpRefusal`); im Menü steht es sonst gesperrt. Squash-Merges bleiben „n Commits voraus“ (`src/shared/git/worktrees.ts`), ein Worktree ohne Commits bleibt „sauber“, einer ohne gemerkte Basis ebenso. Andere Wege zum Entfernen gibt es nicht; „Eintrag entfernen …“ gilt nur für „fehlt“. Jeder liegengebliebene Worktree behält sein `node_modules` und seinen Port-Block.

Nach gescheitertem Anlegen (Zeitüberschreitung, Fehler von `worktree add`) legt „Erneut versuchen“ einen zweiten Worktree an; der halbe erste bleibt ohne gemerkte Basis zurück und lässt sich nicht entfernen. Git's Grund steht nur im Log.

## Entwurf

- Neue Aktion „Worktree entfernen …“ / “Remove worktree …” im ⋯-Menü und im Kopf der Ansicht: `git worktree remove` ohne `--force`, der Branch bleibt. Angeboten bei `clean` und `ahead`, wenn keine Session läuft und nichts uncommittet ist. Die Rückfrage nennt den Branch unter „Bleibt“ / “Kept”, wie „Eintrag entfernen …“.
- „Aufräumen“ (Ordner und Branch) bleibt für `merged`.
- Squash-Merge erkennen: Inhalt des Branches steckt in der Basis (etwa leeres `git diff <basis>...<branch>` gegen den heutigen Stand oder `git cherry`). Zustand „zusammengeführt (Squash)“ / “merged (squash)”; Aufräumen löscht den Branch dann erst nach Rückfrage mit `branch -D`. Braucht einen Eintrag in ADR 0016 (bisher nur `branch -d`).
- Nach gescheitertem Anlegen: Prüfen, ob der Ordner in `git worktree list` steht; dann neuer Schritt „Worktree unvollständig“ / “Worktree incomplete” mit „Entfernen“ und „Erneut anlegen“, statt einen zweiten anzulegen. Die erste Zeile von Git's stderr unter dem gescheiterten Schritt, zugeklappt wie die „Ausgabe“ der Vorbereitung.

## Entscheidungen (Interview 2026-12-11)

- **Squash erkannt:** Zustand „zusammengeführt (Squash)“ / “merged (squash)”, wenn jede auf dem Branch geänderte Datei in der Basis genauso steht (rein lesend: `git diff --name-only <basis>...<branch>`, dann `git diff --quiet <basis> <branch> -- <diese Dateien>`). „Aufräumen“ entfernt den Ordner und löscht den Branch mit `branch -D` erst nach der Rückfrage, die den Branch nennt. ADR 0016 bekommt `branch -D` nur für diesen Fall.
- **„Worktree entfernen …“** bei „sauber“ und „n Commits voraus“, nicht bei offenen Änderungen oder laufender Session; ohne `--force`, der Branch bleibt.

## Abnahmekriterien

- [x] Ein Worktree im Zustand „sauber“ oder „n Commits voraus“ ohne laufende Session und ohne uncommittete Änderungen lässt sich über „Worktree entfernen …“ entfernen; der Branch bleibt und die Rückfrage nennt ihn.
- [x] Ein Worktree, dessen Inhalt per Squash in der Basis steckt, zeigt „zusammengeführt (Squash)“ und bietet Aufräumen an.
- [x] Nach gescheitertem Anlegen entsteht beim erneuten Versuch kein zweiter Worktree; der halbe erste lässt sich entfernen.
- [x] Git's Grund für ein Scheitern beim Anlegen und beim Entfernen ist im Schritt bzw. in der Rückfrage lesbar.

## Comments

- 2026-12-11, aus dem UX-Review der Worktree-Abläufe.

**2026-12-11:** Gebaut in Welle 1, Prüfung am Ende (Commits `b6948eb9`..`3473c846` auf `feature/worktree-ux-17`). Neu im Port `GitCli`: `sameContent` (`diff --quiet --no-ext-diff --no-textconv <basis> <branch> -- <dateien>`) und `forceDeleteBranch` (`branch -D`, nur nach frisch bestätigtem Squash); beides in ADR 0016 unter „Umsetzung“. „Worktree entfernen …“ nutzt die vorhandenen Befehle (unlock, remove ohne `--force`, lock).
Offen (Kriterium 3 nicht abgehakt): Ein halb angelegter Worktree, dessen Checkout abbrach, hat offene oder fehlende Dateien. Minimap prüft vor jedem Git-Schritt den frischen Zustand und verweigert dann mit „Nicht mehr sauber oder voraus. Nichts wurde entfernt.“ (ohne Zeile von Git, kein `worktree remove`); auch Git selbst verweigert ihn ohne `--force` („contains modified or untracked files“, mit git 2.48.1 nachgestellt). Entfernen lässt sich also nur ein halber Worktree, dessen Checkout fertig wurde; sonst bleibt ohne `--force` (ADR 0016) nur der Weg von Hand. Entscheidung nötig. Kein zweiter Worktree entsteht in jedem Fall: „Erneut versuchen“ ist dort durch „Entfernen“ und „Erneut anlegen“ ersetzt. Nach „Entfernen“ bleibt der Branch, ein neues Anlegen bekommt daher einen Namen mit `-2`.
Prüfungen: `check:fast` grün bis auf Zeitlimits unter Last (`setup.test.ts`, `workflow.test.ts`, `ProjectSetup.test.ts`, `branch-watch.test.ts`, `MainPages.test.ts`), alle allein grün; `quality:change -- --base feature/worktree-ux` ohne Befund; ESLint der geänderten Dateien ohne Fehler; E2E-Fall Squash in `25-worktree-aufraeumen.e2e.mjs` ergänzt, nicht ausgeführt.

**2026-12-11:** Nach Q42 umgesetzt, Kriterium 3 abgehakt: „Entfernen“ und „Erneut anlegen“ verwerfen den halben Worktree mit `worktree remove --force` und `branch -D` (Port `forceRemoveWorktree`, `discardIncomplete` in `src/main/git/incomplete-worktree.ts`, frisch geprüft: in diesem Lauf halb angelegt, eigen, Branch ohne Commits); „Erneut anlegen“ bekommt so denselben Namen. Auch der Start im Feld und der Schnellstart mit Vorbereitung (21) zeigen den Schritt. „Worktree entfernen …“ verweigert wie Aufräumen bei offener Shell (22), das Verwerfen des halben Worktrees nicht. Merges von `feature/worktree-ux` mit 21 und 22.

**2026-12-11 (Review):**

- Ohne Branch (detached HEAD) kein „Worktree entfernen …“, der Hauptprozess verweigert mit `detached` („Ohne Branch. Nichts wurde entfernt.“): Ohne Branch hielte nichts die Commits des Worktrees.
- Abweichung vom Wortlaut „im ⋯-Menü“: Bei offenen Änderungen, ohne Branch oder ohne lesbaren Zustand steht „Worktree entfernen …“ im Menü nicht mehr grau ohne Wort, sondern gar nicht; hält ihn eine Session oder ein Terminal, steht es gesperrt mit dem Wort da („Worktree entfernen … · 1 Session läuft“). Kopf der Ansicht und Menü teilen die Regel (`worktreeMenuState`, `headerActions`, `heldOf` in `src/renderer/src/sessions/worktree-offers.ts`).
- Nach Squash löscht Minimap den Branch nicht mehr mit `branch -D`, sondern mit `update-ref --no-deref -d refs/heads/<branch> <geprüfter Commit>` (Port `deleteBranchAt`, ADR 0016), nachdem ein frisches `worktree list` zeigt, dass ihn kein Ordner ausgecheckt hat: Kam zwischen Vergleich und Löschen ein Commit dazu, verweigert Git, und der Branch bleibt. Q42 (halber Worktree) verwirft nur, wenn darin nichts lief (Grund `used`).

### Prüfung am Ende (2026-12-12, implement-feature)

Geprüft auf `feature/worktree-ux` mit 16–25 zusammen und den Review-Fixes:
- `npm run check`-Teile: Format, Typprüfung, Lint, Unit-Tests mit Coverage (690 Dateien, 8392 bestanden, 31 übersprungen), Build, Budget, Qualität (Deckel 35/35, lange Dateien 27/27) grün. Einzelne Zeitlimits unter Last (setup, ProjectSetup, MainPages, workflow) liefen allein grün.
- `npm run quality:change -- --base d31f5749`: keine neuen Funde (Hinweis `StartSteps.vue` css-dead-surface ist falsch positiv: Klassen über `:class="step.state"`).
- E2E fake: 170 bestanden, 20 rot; 17 davon schon auf `d31f5749` rot (Datei nach Esc öffnen, veraltete Erwartungen in 15/22, 03); 04:114 und 07:295 allein grün (Last); 25:143 (Squash) nach `update-ref` behoben und allein grün.
- Review (Spec, Zusammenspiel, Standards): P0/P1 behoben, siehe Commits auf dem Branch. Offen (P2): laufende Vorbereitung sperrt einen Session-Start nicht; der startende Worktree erscheint im Fenster nicht als gehalten (main lehnt ab); „Abbrechen“ kurz vor `launching` kann verloren gehen.

Von Hand prüfen: Aufräumen/Entfernen mit echtem `claude` und echtem Git (Windows), Abbrechen während `npm ci`, „Vorbereiten“, Squash-Aufräumen.
