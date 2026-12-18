---
stage: verify
---

# 63: Neue Session im geteilten Ordner ohne blockierende Rückfrage

**What to build:** Ein manueller Start in einem Ordner mit laufenden Sessions startet sofort. Die Ordnerwahl zeigt die Belegung vorher als Wort an, und der modale Dialog „Another task can change these files“ entfällt.

**Type:** task

**Status:** claimed

Entscheidung in [ADR 0024](../../../docs/adr/0024-geteilter-ordner-informiert-statt-zu-blockieren.md) (Status: angenommen). Folgt auf [integrationsreview/06](../../integrationsreview/issues/06-belegung.md).

## Ausgangslage

Wer einen neuen Chat startet, bekommt fast immer diesen Dialog. Er listet jede offene Session im Ordner als Schreiber auf, auch solche, die nur auf eine Eingabe warten. Die Zustimmung „Start in parallel once“ gilt nur für diesen einen Start.

![Dialog beim Start einer neuen Session](assets/63-geteilter-ordner-ohne-blockierende-rueckfrage-1.png)

Stellen im Code:

- `reserve()` in `src/main/git/native-folders.ts`: Bei belegtem Ordner fragt die Funktion `owner.confirm` und prüft danach `coveredByConsent`.
- `confirmWriter` und `manualReservation` in `src/main/ipc/routes/confirm-writer.ts`; dazu `src/main/ipc/routes/start-direct.ts`, `src/main/sessions/new-session.ts` und `src/main/sessions/resume.ts`.
- `followWriterQuestions` in `src/renderer/src/stores/writer-questions.ts` (Dialog `writer-question`) mit den Texten `nativeChat.writer` in `src/shared/i18n/{de,en}/native-chat.ts`.
- `terminalOccupancy` und `coveredByConsent` in `src/shared/sessions/checkout-occupancy.ts`.
- Die Ordnerwahl zeigt die Belegung bisher nur als „· busy“ an (`NewAgentOptions.vue`).

## Abnahmekriterien

- [x] Ein manueller Start (neue Terminal-Session, Fortsetzen, direkter Agent, Chat-Agent) in einem Ordner mit offenen Sessions startet ohne Dialog.
- [x] Ist ein Ordner belegt, zeigt die Ordnerwahl beim Start die Zahl der dort laufenden Sessions als Wort an (z. B. „3 aktiv“). „Neuer Worktree“ bleibt in derselben Auswahl einen Klick entfernt. Erklärende Sätze und Tooltips kommen nicht dazu.
- [x] Startet, stoppt oder wird im Ordner gerade eine Session fortgesetzt (`'blocked'`), oder hält ein früherer Schreiber ihn noch, weist die App den manuellen Start weiterhin ab. Die Abweisung erscheint als Zustand, nicht als modaler Dialog.
- [x] `automatic`- und `workflow`-Schreiber erhalten einen belegten Ordner weiterhin nicht. Die bestehenden Tests dazu bleiben grün.
- [x] Zwei Prozesse schreiben nie in dieselbe Session. Die bestehenden Tests dazu bleiben unverändert grün.
- [x] Jeder manuelle Schreiber wird weiter in `writers` geführt und genau einmal freigegeben. Belegungsanzeige, Workflows und Aufräumen von Worktrees zählen ihn mit.
- [x] Dialog `writer-question`, `followWriterQuestions`, `confirmWriter`, der IPC-Kanal `writerQuestion` und die Texte, die nicht mehr gebraucht werden, sind entfernt. `confirm` und `coveredByConsent` sind entfernt, sofern kein anderer Aufrufer sie braucht. `npm run check` und `npm run quality:change` finden keine toten Reste.
- [x] Unit-Tests für `reserve()`: belegt plus manuell ergibt eine Reservierung ohne Rückfrage, `'blocked'` ergibt `busy`, belegt plus `automatic` ergibt `busy`.
- [x] Die E2E-Journeys zur Belegung, die den Dialog erwarten, sind angepasst (`node tests/e2e/run.mjs --affected`).
- [x] Live geprüft (`npm run live`): Mit drei offenen Sessions im Hauptordner startet eine neue Session sofort, und die Ordnerwahl zeigt „3 aktiv“.
- [x] ADR 0024 steht nach der Umsetzung auf „angenommen“.
- [x] Auch die Rückfrage „In <Worktree> läuft schon eine Session“ (worktree-management/05, Q12) entfällt; vorhandene Worktrees zeigen ihre Zahl wie der Hauptordner (Entscheidung des Nutzers während der Umsetzung).

## Comments

16.12.2026 · Umsetzung im Worktree `.claude/worktrees/geteilter-ordner` (Branch `docs/geteilter-ordner-adr`, PR #91).

- Ein Start mit Menschen davor meldet sich mit `attended: true` an (`CheckoutWriter`). Geteilt wird nur mit Schreibern, die selbst `attended` sind und `canShare` melden; ein Ordner, den ein Workflow hält, bleibt für manuelle Starts gesperrt. `terminalOccupancy` meldet nur noch frei, `blocked` oder `shared`.
- Abweisung als Zustand: Der Start scheitert mit `busy` und dem Text „Ordner gerade belegt. Gleich erneut starten.“ (`nativeChat.writer.busy`).
- Erweiterung: Auch der Worktree-Dialog `WorktreeBusyDialog` ist entfernt, samt `sessionInWorktree` und den Fällen `busy` in `fixtures/git/worktree-preselect.json`. Das Board fragt am Ticket wieder selbst („Zur Session wechseln“), wenn am Ticket schon eine Session läuft; diese Frage gilt doppelter Arbeit am Ticket, nicht dem Ordner.
- E2E: `writerQuestion` und `confirmParallel` sind aus `tests/e2e/support/shared.mjs` entfernt; acht Spezifikationen und die `job.md` der Jobs 02, 03, 07, 08, 12 angepasst. `neue-session-starten` prüft „Kein Git · 2 aktiv“ in der Ordnerwahl.
- Live (`npm run live`, eigener Testordner mit Git, echte `claude` 2.1.348): zwei Sessions ohne Rückfrage nacheinander gestartet; der Dialog zeigte „Keiner · 2 aktiv“, „Starten“ startete die dritte ohne Dialog, danach „Keiner · 3 aktiv“. Die drei Sessions sind mit `claude stop` beendet.
- `npm run check` lief zuerst mit 14 Fehlern: zwei echte in `EnvironmentView.worktrees.test.ts` (erwarteten den entfernten Dialog, angepasst), die übrigen Zeitüberschreitungen unter Last (`typbasiert.test.ts` „Test timed out in 120000ms“, `workflow.test.ts` „Test timed out in 5000ms“, dazu `App.test.ts`, `LayoutArea.test.ts`, `MainPages.test.ts`, `FilePreview*.test.ts`), die einzeln grün liefen. Danach mit `MINIMAP_TEST_WORKERS=8` grün: 14064 Tests, Build, Budget, Qualität ohne Funde. `npm run quality:change`: keine neuen Funde.
- Beobachtet, nicht geklärt: In der Fake-Stufe der E2E meldet der Hauptprozess mehrfach „Session anhängen: Keine kurze ID für …“ (`checkBackgroundAttach`), für verschiedene Fake-Sessions; kein Fall scheitert daran. Ob es auf `main` genauso auftritt, ist nicht geprüft.

- E2E parallel (`npm run test:e2e:parallel`): 6 Fälle gescheitert, alle außer einem an der Zwischenablage (`Received: ""`). Einzeln wiederholt: `dateien-loeschen` grün, die fünf Fälle mit Zwischenablage (`claude-code-nachinstallieren`, `beendete-nachlesen`, `ausgabe-lesen-und-kopieren`, `datei-ansehen`, `ausgabe-der-shell-nutzen`) wieder rot. Ursache auf diesem Rechner: Die Windows-Zwischenablage war während des Laufs gesperrt, auch `Set-Clipboard`/`Get-Clipboard` in PowerShell scheiterten mit „Der angeforderte Clipboard-Vorgang war nicht erfolgreich“. Keiner dieser Fälle berührt die Belegung; auf einem Rechner mit freier Zwischenablage zu wiederholen.
