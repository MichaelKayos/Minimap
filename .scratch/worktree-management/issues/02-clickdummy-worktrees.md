# 02: Clickdummy: Worktrees beim Start, auf der Karte und im Reiter

**What to build:** Ein klickbarer Clickdummy (Skill `ui-clickdummy`) zeigt den Schalter „Worktree“ im Startdialog, den Aufbau mit den neuen Schritten, die Session-Karte mit Worktree und Zustand, den Reiter „Worktrees“ und die Rückfrage beim Aufräumen.

**Type:** prototype

**Status:** ready-for-agent

Plan: [spec.md](../spec.md).

## Abnahmekriterien

- [ ] Clickdummy unter `.scratch/worktree-management/prototype/worktrees/` im echten Stil der App.
- [ ] Dialog „Neue Session“ mit Worktree-Auswahl (vorhandener des Tickets/Features vorausgewählt, neuer, keiner), Basis-Branch, Warnung „Ungespeicherte Änderungen bleiben im Hauptordner“ und dem ausgegrauten Zustand „Kein Git“.
- [ ] Der Schalter an Ticket-Karte, Feature und „Neue Session“ im Raster.
- [ ] Aufbau mit „Worktree wird angelegt“, „Dateien werden kopiert“, „Worktree wird vorbereitet“, aufklappbarer Ausgabe und einem gescheiterten Schritt mit „Trotzdem starten“ / „Abbrechen“.
- [ ] Session-Karte mit Name des Worktrees und jedem Zustand als Wort: sauber, ungespeicherte Änderungen, n Commits voraus, zusammengeführt, fehlt.
- [ ] Reiter „Worktrees“ neben „Sessions“ und „Explorer“ mit Besitzer, Branch, Zustand, Sessions, Anzahl und den Aktionen Explorer, Terminal, Zusammenführen …, Aufräumen.
- [ ] Board-Karte mit dem Hinweis „im Worktree <Name>“.
- [ ] Rückfrage beim Aufräumen mit den Sessions, die danach nicht mehr fortsetzbar sind, und den ignorierten Dateien, die verloren gehen.
- [ ] Rückfrage bei einer zweiten Session im selben Worktree: „Zur Session wechseln“ / „Trotzdem hier starten“ / „Neuen Worktree“.
- [ ] Keine erklärenden Hinweissätze oder Tooltips.

## Comments
