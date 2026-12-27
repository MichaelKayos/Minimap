---
stage: verify
---

# 07: Kostenseiten für Feature, Ticket und Session

**What to build:** Eigene Seiten zeigen die Kosten eines Features (je Ticket), eines Tickets (je Session) und einer Session (je Modell, je Art der Tokens, je Tag). Man erreicht sie aus der Übersicht „Kosten“ und geht über den Zurück-Link wieder hinauf.

**Type:** task

**Blocked by:** 06

**Status:** ready-for-agent

## Abnahmekriterien

- [x] **Feature:** Tabelle der Tickets mit Sessions, Tokens, Betrag und Anteil, sortierbar. Die Fußzeile zeigt die Summe des Features, in der jede Session einmal zählt. Tickets mit einer geteilten Session tragen den Hinweis, und ein Satz unter der Tabelle erklärt, warum die Zeilen mehr ergeben als die Summe.
- [x] **Ticket:** Kopf mit Ticket-Typ. Tabelle der Sessions mit Status (Wort und Punkt), Beginn, Laufzeit, Tokens, Betrag und Anteil. Je Session stehen die Hinweise „geteilt mit n Tickets“, „gestartet aus …“, „n Subagenten“, „Transkript gelöscht“ und „Betrag gemeldet“, wenn sie zutreffen. Dazu gibt es einen Eintrag „Ohne Ticket“ mit derselben Tabelle.
- [x] **Kennzahlen (Ticket 12):** Feature, Ticket und Epic zeigen in der Summe Werkzeugaufrufe, Subagenten, geänderte Dateien (je Pfad einmal) und Zeilen. Die Session zeigt alle Kennzahlen aus 12: Werkzeuge je Name mit Fehlern, Subagenten je Typ, die Liste der geänderten Dateien, Zeilen, Prompts, Turns, Verdichtungen, Skills, Websuchen, Werkzeugzeit, verknüpfte Pull Requests und ob sie im Worktree lief.
- [x] **Session:** Summenzeile mit Kennung, Status, Tickets, Feature und Epic, Beginn und Ende, Laufzeit und Modellzeit (oder „aus Zeitstempeln“), gemeldetem und geschätztem Betrag; Tabellen nach Provider, Modell (Subagenten erkennbar; angefragtes Modell, wenn es abweicht), Effort und Art der Tokens; Verlauf je Tag über die Tage der Session; gestartete Sessions mit eigenen Summen darunter.
- [x] **Epic:** eigene Seite mit der Tabelle seiner Features und den direkt verknüpften Sessions (Ticket 13), Summe wie auf der Übersicht. Der Zurück-Link führt Feature → Epic → Kosten, wenn das Feature einem Epic angehört.
- [x] Läuft die Session, ziehen die Zahlen nach, höchstens etwa einmal pro Sekunde. Dabei gehen Fokus und Scrollstand nicht verloren.
- [x] Jede Seite hat den Zeitraum und einen CSV-Knopf für ihren Umfang („CSV des Features“, „CSV des Tickets“, „CSV der Session“). „Preise konfigurieren“ gibt es nur auf der Übersicht.
- [x] Die Ticketseite hat „Ticket öffnen“ (Details im Board), die Sessionseite „Session öffnen“ (Vollbild wie ein Klick auf die Kachel). „Ohne Ticket“ hat je Zeile „Mit Ticket verknüpfen“ und kennzeichnet außerhalb der App gestartete Sessions.
- [x] Der Zurück-Link führt dorthin, woher man kam, sonst eine Ebene hinauf (Session → Ticket → Feature → Kosten). Alt+Links geht zurück. Nach dem Wechsel liegt der Fokus auf der Überschrift.
- [x] Sortierbare Spaltenköpfe sind Knöpfe mit `aria-sort`. Nach dem Sortieren oder Zeitraumwechsel bleibt der Fokus auf dem gedrückten Knopf.
- [x] Deutsch und Englisch, Komponententests.

## Comments

- 2026-12-19: Gebaut in Welle 5 (implement-feature), Commits `7d28e2578`, `d98e35a88`, `eed1251d0`, `d605fd480` auf `worktree-kosten-felder`. Seiten je Umfang (Feature, Ticket, Session, Epic, „Ohne Ticket“), die Zeilen der Übersicht führen dorthin. „Außerhalb der App gestartet“ heißt: Ursprung Claude Desktop oder VS Code, oder Ort Terminal; eine beendete CLI-Session aus einem fremden Terminal lässt sich nicht unterscheiden und bleibt ohne Marke. Eine gestartete Session führt nach oben zuerst zu ihrer startenden Session. Die CSV heißt auf jeder Seite `kosten-<Tag>.csv`. E2E-Schritt bis zur Session geschrieben, läuft in der Prüfung am Ende.

- 2026-12-08: Ersetzt „Summen im Workflow-Board und in den Ticket-Details“. Der Nutzer will Kosten nur in eigenen Ansichten, nicht im Board und nicht an Feature-Überschriften.

- 2026-12-19: Fertig gebaut (implement-feature). CI grün: Lauf [50486303561](https://github.com/MichaelKayos/Minimap/actions/runs/50486303561) auf `0017f429c`. Nach dem Review: MainPages ist einziger Besitzer des Fokus auf der Überschrift auch der nachgeladenen Kostenseite (`3b8f1d55f`); Tabellen bei 1030 px ohne Silbenbruch (`a401d2226`); der E2E-Fall bis zur Session lief in der CI grün. Bekannte Grenze: Eine beendete CLI-Session aus einem fremden Terminal ist nicht von einer in der App gestarteten zu unterscheiden und bleibt ohne Marke „außerhalb gestartet“. Von Hand prüfen: Kostenseiten gegen den Klick-Dummy, Fokus und Scrollstand beim Nachziehen einer laufenden Session.
- 2026-12-19, Review: abnehmen — Seiten für Feature, Ticket, Session, Epic und „Ohne Ticket“ erfüllen alle Kriterien samt Zurück-Link, Alt+←, Fokus auf der Überschrift, aria-sort, gelöschten Umfängen und Nachziehen höchstens einmal je Sekunde; dass „Mit Ticket verknüpfen“ bei 1280 und 1030 px seitlich abgeschnitten ist, gehört in die Politur, nicht in die Rückgabe.
- 2026-12-19: Nach dem Review (`eecbd361c`): „Mit Ticket verknüpfen“ ist bei 1280 und 1030 px ganz sichtbar (schmal nur als Symbol mit Namen). CI grün: Lauf [50495083253](https://github.com/MichaelKayos/Minimap/actions/runs/50495083253) auf `89ec08605`.
