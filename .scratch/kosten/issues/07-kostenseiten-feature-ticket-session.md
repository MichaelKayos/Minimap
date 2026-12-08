# 07: Kostenseiten für Feature, Ticket und Session

**What to build:** Eigene Seiten zeigen die Kosten eines Features (je Ticket), eines Tickets (je Session) und einer Session (je Modell, je Art der Tokens, je Tag). Man erreicht sie aus der Übersicht „Kosten“ und geht über den Zurück-Link wieder hinauf.

**Type:** task

**Blocked by:** 06

**Status:** needs-triage

## Abnahmekriterien

- [ ] **Feature:** Tabelle der Tickets mit Sessions, Tokens, Betrag und Anteil, sortierbar. Die Fußzeile zeigt die Summe des Features, in der jede Session einmal zählt. Tickets mit einer geteilten Session tragen den Hinweis, und ein Satz unter der Tabelle erklärt, warum die Zeilen mehr ergeben als die Summe.
- [ ] **Ticket:** Tabelle der Sessions mit Status (Wort und Punkt), Tokens, Betrag und Anteil. Je Session stehen die Hinweise „geteilt mit n Tickets“, „gestartet aus …“, „n Subagenten“, „Transkript gelöscht“ und „Betrag gemeldet“, wenn sie zutreffen. Dazu gibt es einen Eintrag „Ohne Ticket“ mit derselben Tabelle.
- [ ] **Session:** Summenzeile mit Kennung, Status und Tickets; Tabellen nach Modell (Subagenten erkennbar) und nach Art der Tokens; Verlauf je Tag über die Tage der Session; gestartete Sessions mit eigenen Summen darunter.
- [ ] Läuft die Session, ziehen die Zahlen nach, höchstens etwa einmal pro Sekunde. Dabei gehen Fokus und Scrollstand nicht verloren.
- [ ] Jede Seite hat den Zeitraum und einen CSV-Knopf für ihren Umfang („CSV des Features“, „CSV des Tickets“, „CSV der Session“). „Preise konfigurieren“ gibt es nur auf der Übersicht.
- [ ] Die Ticketseite hat „Ticket öffnen“ (Details im Board), die Sessionseite „Session öffnen“ (Vollbild wie ein Klick auf die Kachel). „Ohne Ticket“ hat je Zeile „Mit Ticket verknüpfen“ und kennzeichnet außerhalb der App gestartete Sessions.
- [ ] Der Zurück-Link führt dorthin, woher man kam, sonst eine Ebene hinauf (Session → Ticket → Feature → Kosten). Alt+Links geht zurück. Nach dem Wechsel liegt der Fokus auf der Überschrift.
- [ ] Sortierbare Spaltenköpfe sind Knöpfe mit `aria-sort`. Nach dem Sortieren oder Zeitraumwechsel bleibt der Fokus auf dem gedrückten Knopf.
- [ ] Deutsch und Englisch, Komponententests.

## Comments

- 2026-12-08: Ersetzt „Summen im Workflow-Board und in den Ticket-Details“. Der Nutzer will Kosten nur in eigenen Ansichten, nicht im Board und nicht an Feature-Überschriften.
