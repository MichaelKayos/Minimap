# 02: Clickdummy: Worktrees beim Start, auf der Karte und im Reiter

**What to build:** Ein klickbarer Clickdummy (Skill `ui-clickdummy`) zeigt den Schalter „Worktree“ im Startdialog, den Aufbau mit den neuen Schritten, die Session-Karte mit Worktree und Zustand, den Reiter „Worktrees“ und die Rückfrage beim Aufräumen.

**Type:** prototype

**Status:** ready-for-human

Plan: [spec.md](../spec.md).

## Abnahmekriterien

- [x] Clickdummy unter `.scratch/worktree-management/prototype/worktrees/` im echten Stil der App.
- [x] Dialog „Neue Session“ mit Worktree-Auswahl (vorhandener des Tickets/Features vorausgewählt, neuer, keiner), Basis-Branch, Warnung „Ungespeicherte Änderungen bleiben im Hauptordner“ und dem ausgegrauten Zustand „Kein Git“.
- [x] Der Schalter in den Ticket-Details (nicht auf der Ticket-Karte, entschieden 2026-12-10), am Feature und an „Neue Session“ im Raster.
- [x] Aufbau mit „Worktree wird angelegt“, „Dateien werden kopiert“, „Worktree wird vorbereitet“, aufklappbarer Ausgabe und einem gescheiterten Schritt mit „Trotzdem starten“ / „Abbrechen“.
- [x] Session-Karte mit dem Namen des Worktrees in der Zeile der Angaben (Runde 2, Q27); jeder Zustand als Wort in Kopfzeile und Reiter: sauber, ungespeicherte Änderungen, n Commits voraus, zusammengeführt, fehlt.
- [x] Reiter „Worktrees“ neben „Sessions“ und „Explorer“ mit Besitzer, Branch, Zustand, Sessions, Anzahl und den Aktionen Explorer, Terminal, Zusammenführen …, Aufräumen.
- [x] Board-Karte mit dem Hinweis „im Worktree <Name>“.
- [x] Rückfrage beim Aufräumen mit den Sessions, die danach nicht mehr fortsetzbar sind, und den ignorierten Dateien, die verloren gehen.
- [x] Rückfrage bei einer zweiten Session im selben Worktree: „Zur Session wechseln“ / „Trotzdem hier starten“ / „Neuen Worktree“.
- [x] Keine erklärenden Hinweissätze oder Tooltips.

## Comments

**2026-12-10, Runde 1:** [Clickdummy](../prototype/worktrees/clickdummy.html), [README](../prototype/worktrees/README.md) mit Hash-Links. Festgelegt vom Nutzer: alle Abläufe in einer Datei, echte Daten dieses Repos, im Dialog ein Auswahlfeld „Worktree“ unter „Startordner“.

- Schalter: an „Neue Session“ im Raster, an „▶ Neue Session“ im Feature und in den Ticket-Details neben „▶ Ticket bearbeiten“. Entschieden 2026-12-10: nicht auf der Ticket-Karte selbst (Spec Q26).
- Geprüft im Browser bei 1280 und 1030 px; `impeccable shot` fand kein Chrome. Gesehen: Im Stress-Fall (14 Worktrees) passen etwa sechs in die Seitenleiste; in schmalen Board-Spalten wird der Name im Hinweis „im Worktree …“ gekürzt (voller Name im Tooltip).
- `npm run check` scheitert unabhängig von dieser Änderung (nur `.scratch/` geändert) am Budget für den Einstieg:

  ```
  > Budget für den Einstieg (fallow list --entry-weight)
  src/renderer/src/main.ts: 1258929 Bytes laden vor dem ersten Bild, erlaubt sind 1258600 (1198667 plus 5 %). Größere Teile per import() nachladen oder, wenn der Zuwachs gewollt ist, scripts/quality/entry-budget.json anheben.
  ```

**2026-12-10, Runde 2:** Auf der Session-Karte steht nur noch der Name des Worktrees, in der Zeile der Angaben direkt nach dem Status. Zustand und „Aufräumen“ sind von der Karte genommen, weil die Fußzeile mit Herkunft, Subagents und Ticket schon voll ist (Spec Q27). Zum Vergleich zeigt die Fußzeile im Clickdummy jetzt dieselben Angaben wie in der App.
