# 32: Triage-Regel sichtbar und geschützt

**Früher:** `ai-workflow/32`

**What to build:** Das Board zeigt, was eine Session mit einem Ticket tun wird, und lässt ungeklärte Tickets nicht in den Bau rutschen.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] Der Start heißt je nach Phase „Triagieren“, „Klären“, „Begleiten“, „Umsetzen“ oder „Nachprüfen“ auf Karte, Liste, Details und im Dialog „Neue Session“; der Dialog sagt in einem Satz, was die Session tut.
- [x] Status erscheinen als Wörter (z. B. „ungeklärt“, „bereit für Agent“, „erledigt“), der Tracker-Wert steht im Tooltip und in den Details.
- [x] `needs-triage`- und `needs-info`-Tickets lassen sich nicht über die Klärungs-Spalten hinaus schieben; der Grund „Erst triagieren“ steht da.
- [x] Ein Start aus der Spalte „Nachprüfen“ nutzt den Prüf-Auftrag und verschiebt das Ticket nie nach links; das Ticket „Erstes Konzept“ landet nicht mehr in „Bauen“.
- [x] Nach einer beendeten Triage-Session bietet die Karte wieder den nächsten Start an.

## Comments

- Aus der UI/UX-Prüfung vom 6. Dezember 2026 (Impeccable `critique`, fünf Berichte für Übersicht, Board, Details, Dialoge und Abläufe).
- Grundlage (7. Dezember 2026): `sessionPhase` leitet die Phase aus Status und Spalte ab (triage, clarify, human, build, review), „Nachprüfen“ hat einen eigenen Prüf-Auftrag, `sessionMove` verschiebt beim Start nur beim Bauen und nur nach rechts, auch für „Erstes Konzept“. `moveRefusal` lehnt das Verschieben ungeklärter Tickets über die Klärungs-Spalten hinaus mit dem Grund `triage` ab, auch beim Schreiben im Hauptprozess. Statuswörter, Bedeutungen, Namen der Starts und der Satz für den Dialog stehen im Katalog; `nextStart` sagt, welcher Start nach einer freien oder beendeten Session folgt. Die Anzeige auf Karte, Liste, Details und im Dialog fehlt noch.
- Dialog „Neue Session“ (7. Dezember 2026): Mit Ticket-Vorgabe steht unter dem Titel die Phase („Triagieren · #02“) und darunter der Satz aus `phase.explain` („Diese Session triagiert das Ticket und setzt es nicht um.“). Der Haken „Ticket nach … verschieben“ erscheint nur, wenn `sessionMove` eine Spalte rechts anbietet. Karte, Liste und Details liegen bei den anderen Teilen; nicht im Fenster geprüft.
- Ticket-Details (UI/UX-Runde): Der Start heißt nach Phase („Triagieren …“, „Umsetzen …“, „Nachprüfen …“ über `nextStart`/`phaseAction`), bleibt bei Blockern gesperrt sichtbar mit Grund; der Status steht als Wort mit dem Tracker-Wert daneben und der Bedeutung im Tooltip.
- Board (UI/UX-Runde): Karte und Liste zeigen den Status als Wort (Tracker-Wert und Bedeutung im Tooltip) und den Start mit dem Namen der Phase, Satz der Phase im Tooltip; nur der Bau eines `ready-for-agent`-Tickets trägt den Akzent. Beim Ziehen sind abgelehnte Spalten gedämpft und nennen den Grund („Erst triagieren“); Alt+←/→ und die Spaltenauswahl der Liste bieten nur erlaubte Spalten an. Mit freier oder beendeter Session zeigt die Karte das Session-Wort, „Session öffnen“ und den nächsten Start; braucht die Session dich oder läuft sie, nur „Öffnen“.
- Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests, E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` und Screenshots aller Zustände vor und nach der Überarbeitung. Nicht unter macOS und Windows geprüft.
