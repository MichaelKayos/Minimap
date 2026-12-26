---
stage: verify
---

# 57: „Alles erlauben“ hält

**What to build:** Wer in einem Chat alles erlaubt, wird dort nicht wieder gefragt, bis er es zurücknimmt.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

Plan: [Von der Idee zum Backlog](../specs/idee-bis-pr.md) · Entscheidungen 12, 13, 16, 43, 70, 74

**Anforderungen:** A1

## Anlass

Vom Nutzer am 25.12.2026: „die approvals im main chat scheinen nicht korrekt zu funktionieren. Ich werde immer gefragt und es sprint zwischen den buttons. Generell fühlt sich die seite sluggish an. Manchmal verschwindet der seiten titel. Inhalte laden oft spät rein, es gibt viel flash of content und wenig user feedback. Auch die UI beäuchte noch etwas polishing“

Das ständige Fragen folgt aus den Entscheidungen, es ist kein Fehler einer einzelnen Stelle:

- „Für diese Session erlauben“ gilt bei Befehlen nur für genau denselben Text (`native-grants.ts`, Entscheidung 12). Der Agent schreibt fast jeden Befehl neu.
- „Alles erlauben“ endet mit dem Schließen des Chats und wird nie gespeichert (Entscheidung 16). Der Hauptchat geht nach seinem Ende aber weiter (20), dann wieder mit Rückfragen, etwa nach einem Neustart der App.

## Entschieden

Vom Nutzer am 26.12.2026: „Alles erlauben“ gilt über das Ende des Chats und einen Neustart hinaus, bis man es zurücknimmt (Entscheidung 74). Gefragt war nach dem Hauptchat; er wird ein normaler Chat (70), deshalb merkt sich jeder Chat seine Wahl selbst. Lesende Befehle stehen in Ticket 66.

## Abnahmekriterien

- [x] „Alles erlauben“ gilt nach Ende, Fortsetzen und Neustart weiter, nur in diesem Chat, bis man „Wieder fragen“ wählt.
  - Prüfung: critical · Unit-Test mit Ende, Fortsetzen und Neustart · manual
- [x] Im Chat ist jederzeit zu sehen, ob er gerade fragt oder alles erlaubt, und es lässt sich dort umschalten. Endet eine Erlaubnis, sagt er es.
  - Prüfung: standard · Komponententest · manual
- [x] Fragen an den Nutzer und das Recht „Freigaben und Terminaleingaben“ gelten unverändert.
  - Prüfung: critical · Unit-Test · manual

## Comments

- 26.12.2026: Gebaut, unabhängig geprüft und nachgebessert, `Entwurf grün` für `4009281914` ([Lauf 51875529858](https://github.com/MichaelKayos/Minimap/actions/runs/51875529858)).
