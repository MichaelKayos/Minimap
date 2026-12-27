---
stage: build
---

# 76: M15 · Reviews aus dem Arbeitsstand öffnen und zurückkehren

**What to build:** Im Detail die zugehörigen Prüfungen aus dem vorhandenen Prüflistenbestand anzeigen. Die Prüfseite erhält einen optionalen Rücksprung zum Arbeitsstand.

**Type:** task

**Blocked by:** 60

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Vor Anschluss die Verfügbarkeit des Vertrags aus PR #68 im Zielstand nachweisen. Nur eine Prüfliste und ein Urteil je Ticket. Gleiches Ticket in zwei Arbeitsständen zeigt denselben Stand und zählt pro Arbeitsstand genau einmal.
- [x] Zwei gleich nummerierte Tickets aus verschiedenen Features, separate Ordner und mehrere Worktrees getrennt auflösen. Unklare Treffer bleiben unzugeordnet. Gelöschte oder fehlende Quellen geben keine privaten Inhalte preis.
- [x] Im Reiter „Reviews“ bleiben Arbeitsstände und Worktrees links sichtbar. Offene Prüftickets, entschiedene Tickets, fehlender Prüfstand und leerer Zustand sind klar unterscheidbar. Keine Ticketabnahme ohne Ticket.
- [ ] Auswahl öffnet die vorhandene Prüfseite mit ihrer Ticketliste. Zurück führt zum richtigen Reiter mit Fokus und Scrollposition. Aus dem Backlog bleibt der Rückweg dorthin erhalten. Bei verschwundenem Ursprung sicher zur Übersicht zurückkehren.
- [ ] Navigation verändert weder Git-Ordner noch Schreibziel, Freigaben oder Prüfstatus. Geänderte Fassung und unbekannte Basis nach den bestehenden Regeln von #68 anzeigen.

- [x] D49 · Der Detailreiter Reviews und das Feature Backlog verwenden dieselbe offene Prüfliste. Ein einzelnes Urteil erscheint in beiden Ansichten und ändert keinen Arbeitsstand.
- [ ] D53 · Aus breitem Fenster mit Chatentwurf in die Prüfung, dann auf 800 und 390 Pixel verkleinern und zurückkehren. Die Prüfliste bleibt frei, die vorherige Zeile hat sichtbaren Fokus. Entwurf per Schalter wieder öffnen. Im breiten Fenster den vorherigen Inhalt wiederherstellen.

## Comments

Welle 3 · [Abstimmung zu PR #68](../specs/m15-reviews.md) · [Prüfplan](../specs/m15-plan.md). Der externe Integrationsstand ist zusätzlich zur Board-Abhängigkeit Voraussetzung. Kein separater Ribbon-Bereich.

17.12.2026 · Im Umsetzungslauf `feature/m15-arbeitsstaende` zurückgestellt: braucht den Prüffluss aus PR #68, der noch offen ist. [Lauf](../specs/m15-lauf.md).

18.12.2026 · Nicht mehr zurückgestellt: PR #68 ist in `main` (6b987b634), `main` ist in `feature/m15-arbeitsstaende` gemergt. Freigegeben im Lauf.

18.12.2026 · Gebaut in Welle 7 (0bcab9529, 3e55f1371, Merge 7754064f8), Prüfung am Ende. D53 nur teilweise: bei 800 px gilt das Fenster als breit, die Größenjourney braucht E2E oder Live-Prüfung; Fokus und Scroll im echten Fenster unbewiesen. Rückkehr nach Entscheidung und Serien in 77. Der Editor importiert ReviewRow direkt (Einstiegsbudget prüfen).

18.12.2026 · Gesamtprüfung: Nacharbeit: 1266df31d (Reviews mit Prüfungen statt Casts), 3f24f64d6 (Kurzansicht zählt Reviews), ebbf10905 (Kopf der Prüfungen als eigene Komponente). Offen: 76.4, Fokus und Scrollposition im echten Fenster unbewiesen, Gesamtweg S-75 offen. 76.5, geänderte Fassung und unbekannte Basis nur über `ReviewRow` geerbt, kein Test am M15-Einstieg. D53, bei 800 px gilt das Fenster als breit (Grenze 760 px), keine Größenjourney. Von Hand: S-75 mit 800 und 390 px. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).

19.12.2026 · S-28/S-75 gebaut (Nutzerentscheid „je Projekt merken“; fdaed2c93, b42f34282, f1a7ccb09, f598a971e, Merge 043d0710b): Die Wahl der rechten Seitenleiste (Session oder Shell) steht je Projekt in `right-sidebar.json`, Schlüssel ist der Pfad der Umgebung des Fensters aus dem Hauptprozess; beim Öffnen des Fensters kommt sie zurück, wenn die Session noch öffnbar und nicht schon in einem Feld ist bzw. die Shell noch läuft, sonst bleibt die Leiste leer. Studio-Folgen hat Vorrang. Tests: `right-sidebar-store.test.ts`, `app.test.ts`, `sidebar-memory.node.test.ts`, `right-sidebar-memory.test.ts`. Ungeprüft: echtes Schließen und Öffnen, Neustart (Shells kommen dann nicht zurück), E2E. Kriterien bleiben bis zum E2E- oder Live-Nachweis offen.
