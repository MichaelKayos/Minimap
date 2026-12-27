---
stage: verify
---

# 12: Schneller bis zur Rückfrage beim Löschen

**What to build:** Die Zeit vom Klick auf „Sandbox löschen …“ bis zur Rückfrage sinkt, ohne eine Prüfung auf fremde Arbeit zu verlieren.

**Type:** task

**Status:** ready-for-agent

Anlass: [Retro zu PR #278](../../../docs/retros/pr-claude-sandbox-projekt-9ca4c4-ef5e7c0.md). Ein Blick dauert laut `docs/sandbox-loeschen.md` gut zwei Sekunden.

Schon erledigt mit [PR #278](https://github.com/MichaelKayos/Minimap/pull/278): Die Anbieter werden nebeneinander gefragt, gleichzeitige Fragen teilen sich eine Abfrage (`src/main/sandbox/gathered.ts`), das Löschen selbst fragt nicht mehr doppelt, und eine verwaiste Sandbox fragt sofort. Offen ist die Dauer der einen Abfrage vor der Rückfrage: welcher Anbieter sie bestimmt und ob die Rückfrage schon erscheinen kann, während er noch antwortet.

Entscheidung: Die Rückfrage erscheint sofort und füllt sich, sobald die Antworten da sind. Bis dahin ist der Knopf zum Löschen gesperrt, damit niemand zustimmt, ohne zu sehen, was läuft. Arbeitet dort Fremdes, schließt sie sich mit dem Grund.

## Abnahmekriterien

- [x] Die Zeit je Anbieter ist vorher und nachher gemessen und steht im Ticket
  - Prüfung: standard · Werte aus der laufenden App · manual
  - Beleg: manuell · in der Dev-App gemessen, Tabelle unter Comments
- [x] Jede Antwort stammt weiter aus einer Abfrage, die nach der Frage begann
  - Prüfung: critical · `tests/unit/main/sandbox/gathered.test.ts` bleibt gültig · manual
  - Beleg: test · `gathered.test.ts` unverändert und grün · a33917061
- [x] Vor dem Löschen selbst wird weiter frisch nachgesehen
  - Prüfung: critical · Test mit einer Session, die nach der Rückfrage beginnt · manual
  - Beleg: test · `remove-open.test.ts`, „beginnt nach der Rückfrage eine fremde Session, sieht das Löschen sie“, grün · a33917061

## Comments

**Umgesetzt.** Die Rückfrage steht sofort da und füllt sich mit jeder Antwort. Bis Änderungen und Laufendes bekannt sind, steht dort „Wird geprüft …“, und „Löschen“ ist gesperrt; „Abbrechen“ und Esc gehen immer. Späte Antworten einer abgebrochenen Frage zählen nicht. Bei Fremdem schließt sie sich mit dem bisherigen Hinweis. Das Wort an Karte und Umschalter während des Nachsehens entfällt.

Gemessen in der laufenden Dev-App mit eigenem Profil, je fünfmal „Sandbox löschen …“ im Umschalter, Windows, mehrere andere Läufe gleichzeitig auf dem Rechner. Werte in ms; geändert ist nur, wann die Rückfrage erscheint, nicht die Abfragen:

| | vorher | nachher |
| --- | --- | --- |
| Klick bis Rückfrage | 4053 bis 5932 | 15 bis 26 |
| Klick bis „Löschen“ frei | 4053 bis 5932 | 3773 bis 5531 |
| Claude Code (`claude agents`) | 4200 bis 5597 | 3667 bis 5639 |
| Gemini (nicht installiert) | 35 bis 39 | 35 bis 46 |
| Änderungen (`git`) | 1482 bis 5916 | 2011 bis 5525 |

- Codex und Ollama haben keine Liste und werden nicht gefragt. Die Abfragen laufen schon nebeneinander; die feste Wartezeit sind 50 ms zum Sammeln (`gathered.ts`). Im Hauptprozess blieb darum alles, wie es ist.
- Claude Code brauchte hier meist länger als die Frist von 4 Sekunden (`lookMs`): Dann steht „Sessions unbekannt“ da, und der Knopf heißt „Stoppen und löschen“. Das war vorher ebenso. Seit die Rückfrage sofort dasteht, könnte die Frist länger sein; das ist nicht entschieden.
- Frische: `gathered.test.ts` ist unverändert; beide Abfragen beginnen erst nach dem Öffnen der Frage (`use-sandbox-removal.node.test.ts`). Vor dem Löschen: neuer Fall in `remove-open.test.ts` mit einer Session, die nach der Rückfrage beginnt.
- Angesehen in der Dev-App und in einem Wegwerf-Clickdummy bei 340, 480 und 900 px, deutsch und englisch: Die Knöpfe stehen in jedem Zustand an derselben Stelle, der Fokus bleibt auf „Abbrechen“. Ein helles Schema hat die App nicht.
- Die Startseite lädt den Dialog erst beim ersten Fragen, sonst wäre das Budget des Einstiegs um 769 Bytes überschritten.
- Nachgebessert: Auch die Rückfrage zu einer verwaisten Sandbox wartet jetzt. Liest ihre Karte die Änderungen noch, steht dort „Wird geprüft …“, und „Löschen“ ist gesperrt; vorher stand dort „Änderungen unbekannt“ und „Löschen“ war frei. Eine gescheiterte Abfrage wird zu „Änderungen unbekannt“ und gibt den Knopf frei. Test: `StartPage.orphans.test.ts`.
