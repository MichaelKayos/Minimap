---
stage: build
---

# 07: Kostenseiten für Feature, Ticket und Session

**What to build:** Eigene Seiten zeigen die Kosten eines Features (je Ticket), eines Tickets (je Session) und einer Session (je Modell, je Art der Tokens, je Tag). Man erreicht sie aus der Übersicht „Kosten“ und geht über den Zurück-Link wieder hinauf.

**Type:** task

**Blocked by:** 06

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] **Feature:** Tabelle der Tickets mit Sessions, Tokens, Betrag und Anteil, sortierbar. Die Fußzeile zeigt die Summe des Features, in der jede Session einmal zählt. Tickets mit einer geteilten Session tragen den Hinweis, und ein Satz unter der Tabelle erklärt, warum die Zeilen mehr ergeben als die Summe.
- [ ] **Ticket:** Kopf mit Ticket-Typ. Tabelle der Sessions mit Status (Wort und Punkt), Beginn, Laufzeit, Tokens, Betrag und Anteil. Je Session stehen die Hinweise „geteilt mit n Tickets“, „gestartet aus …“, „n Subagenten“, „Transkript gelöscht“ und „Betrag gemeldet“, wenn sie zutreffen. Dazu gibt es einen Eintrag „Ohne Ticket“ mit derselben Tabelle.
- [ ] **Kennzahlen (Ticket 12):** Feature, Ticket und Epic zeigen in der Summe Werkzeugaufrufe, Subagenten, geänderte Dateien (je Pfad einmal) und Zeilen. Die Session zeigt alle Kennzahlen aus 12: Werkzeuge je Name mit Fehlern, Subagenten je Typ, die Liste der geänderten Dateien, Zeilen, Prompts, Turns, Verdichtungen, Skills, Websuchen, Werkzeugzeit, verknüpfte Pull Requests und ob sie im Worktree lief.
- [ ] **Session:** Summenzeile mit Kennung, Status, Tickets, Feature und Epic, Beginn und Ende, Laufzeit und Modellzeit (oder „aus Zeitstempeln“), gemeldetem und geschätztem Betrag; Tabellen nach Provider, Modell (Subagenten erkennbar; angefragtes Modell, wenn es abweicht), Effort und Art der Tokens; Verlauf je Tag über die Tage der Session; gestartete Sessions mit eigenen Summen darunter.
- [ ] **Epic:** eigene Seite mit der Tabelle seiner Features und den direkt verknüpften Sessions (Ticket 13), Summe wie auf der Übersicht. Der Zurück-Link führt Feature → Epic → Kosten, wenn das Feature einem Epic angehört.
- [ ] Läuft die Session, ziehen die Zahlen nach, höchstens etwa einmal pro Sekunde. Dabei gehen Fokus und Scrollstand nicht verloren.
- [ ] Jede Seite hat den Zeitraum und einen CSV-Knopf für ihren Umfang („CSV des Features“, „CSV des Tickets“, „CSV der Session“). „Preise konfigurieren“ gibt es nur auf der Übersicht.
- [ ] Die Ticketseite hat „Ticket öffnen“ (Details im Board), die Sessionseite „Session öffnen“ (Vollbild wie ein Klick auf die Kachel). „Ohne Ticket“ hat je Zeile „Mit Ticket verknüpfen“ und kennzeichnet außerhalb der App gestartete Sessions.
- [ ] Der Zurück-Link führt dorthin, woher man kam, sonst eine Ebene hinauf (Session → Ticket → Feature → Kosten). Alt+Links geht zurück. Nach dem Wechsel liegt der Fokus auf der Überschrift.
- [ ] Sortierbare Spaltenköpfe sind Knöpfe mit `aria-sort`. Nach dem Sortieren oder Zeitraumwechsel bleibt der Fokus auf dem gedrückten Knopf.
- [ ] Deutsch und Englisch, Komponententests.

## Comments

- 2026-12-19: Gebaut in Welle 5 (implement-feature), Commits `7d28e2578`, `d98e35a88`, `eed1251d0`, `d605fd480` auf `worktree-kosten-felder`. Seiten je Umfang (Feature, Ticket, Session, Epic, „Ohne Ticket“), die Zeilen der Übersicht führen dorthin. „Außerhalb der App gestartet“ heißt: Ursprung Claude Desktop oder VS Code, oder Ort Terminal; eine beendete CLI-Session aus einem fremden Terminal lässt sich nicht unterscheiden und bleibt ohne Marke. Eine gestartete Session führt nach oben zuerst zu ihrer startenden Session. Die CSV heißt auf jeder Seite `kosten-<Tag>.csv`. E2E-Schritt bis zur Session geschrieben, läuft in der Prüfung am Ende.

- 2026-12-08: Ersetzt „Summen im Workflow-Board und in den Ticket-Details“. Der Nutzer will Kosten nur in eigenen Ansichten, nicht im Board und nicht an Feature-Überschriften.
