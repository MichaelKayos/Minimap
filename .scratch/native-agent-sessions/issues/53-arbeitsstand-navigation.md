---
stage: build
---

# 53: M15 · Ribbon, Projektliste und Editor verbinden

**What to build:** Arbeitsstände in den bestehenden Fensterrahmen und die Navigation einfügen.

**Type:** task

**Blocked by:** 51

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Ribbon in beiden Breiten, Suche, Befehl, Zurück und Vorwärts öffnen denselben Bereich auf Deutsch und Englisch. Bisherige Bereichskennungen bleiben gültig.
- [x] Liste zeigt Namen, Zustand als Wort, Verknüpfungen und letzte Änderung. Filter, Suche, leere Trefferliste und zwei parallele Projekte prüfen.
- [x] Bearbeitung im Hauptbereich bleibt beim Wechsel zwischen Ständen und Fenstern erhalten. Schmaler Modus verdeckt den Editor nicht mit zwei gleichzeitigen Schubladen.

- [ ] D50 · Zwischen zwei Projekten mit unterschiedlichen rechten Ansichten wechseln. Chat-, Studio- und Terminalentwürfe des vorigen Projekts sind weder sichtbar noch sendebereit. Direkte Auswahl, Zurück und Vorwärts stellen nur die Auswahl des Zielprojekts wieder her.
- [ ] D53 · Die Wiederherstellung berücksichtigt die aktuelle Breite. Bei geschlossenem Seitenbereich zeigt der Schalter einen vorhandenen Entwurf sichtbar und über seinen zugänglichen Namen an.

## Comments

Für D46 den gemeinsamen Einstieg vorbereiten. 74 übernimmt die bisherige Worktree-Navigation im selben Integrationsstand. Keine Zwischenveröffentlichung mit doppeltem Ribbon oder unerreichbaren Aktionen.

Welle 2 · [Plan und Prüfumfang](../specs/m15-plan.md) · [Produktregel](../spec.md#m15--dauerhaft-bearbeitbare-arbeitsstände) · [D01, D02, D06](../specs/m15-entscheidungen.md) · Dachkriterien 39.01

Für die Prüfung betroffene Regressionstests und Ergebnisse im Ticket festhalten. Es gelten die gemeinsamen Prüfschritte im Plan.

17.12.2026 · Vom Nutzer zur Umsetzung freigegeben (implement-feature, Branch `feature/m15-arbeitsstaende`). Ablauf und Wellen: [Lauf](../specs/m15-lauf.md).

17.12.2026 · Gebaut in Welle 4 (4e9f33d97 bis a43ffe2b1), Prüfung am Ende. Ein Fenster ist ein Projekt; D50 gilt über getrennte Zustände je Fenster, kein Projektumschalter im Fenster. Bereich steht vor `worktrees`, damit 74 die Positionen stabil hält. Verknüpfungen zeigen bis 75 „Ohne Verknüpfung“. D53 bezieht sich auf ungesendete Chat- und Studioentwürfe im rechten Bereich.

18.12.2026 · Gesamtprüfung: Nacharbeit: 9b19bf99f (Zurück und Vor erreichen archivierte Stände), 7edf7e853 (Editor je Stand neu, Test für den Standardreiter), 3f24f64d6 (Liste mit umbrechender Filterzeile, Anlegen als Dialog, Editor nach Clickdummy). Offen: D50 und D53, die rechte Ansicht wird nicht je Projekt gemerkt (S-28), zurück im Projekt ist sie weg; Terminal ohne Entwurf. Von Hand: Projektwechsel mit Chat-, Studio- und Terminalentwurf, Zurück/Vor, Breitenwechsel. Häkchen nach Spec-Review (fünf Teilprüfungen, 718bbb74e..438737fe3), Fallprüfung [S-01–S-80](../specs/m15-pruefung-ergebnis.md) und den Tests der Nacharbeit; geprüft bei 3f24f64d6 auf ausgelastetem Rechner: `quality:change` grün; `npm run check` 17.020 von 17.124 Tests grün, die übrigen einzeln wiederholt grün bis auf 7 Lint-Regeltests, die beim Start von ESLint an ihrer 30-s-Grenze scheitern; E2E einzeln wiederholt grün, nachdem `worktree-im-blick` dem neuen Rückweg folgt (3cf894f3f). Maßgeblich ist der CI-Lauf des Pull-Request-Commits. Die Nacharbeit hat kein unabhängiger Prüfer nachgeprüft. Bleibt in der Bauspalte, bis die offenen Kriterien erfüllt sind (Regel in `docs/agents/issue-tracker.md`).

19.12.2026 · S-28 zu 53.D50 und 53.D53, bleibt offen: Ein Fenster zeigt ein Projekt, der Ordnerwechsel öffnet ein zweites Fenster. Die rechte Ansicht je Projekt über das Schließen und Öffnen eines Fensters zu halten, braucht gespeicherten Zustand. Das ist eine Produktentscheidung, nicht gebaut. Nacharbeit G und H haben daran nichts geändert. Das Ticket bleibt in der Bauspalte. Lokal grün: Typprüfung, ESLint und die betroffenen Unit-Tests (Stand f01a09bbf, nach dem Merge von origin/main); einzelne Tests scheiterten unter Last und liefen mit längerem Timeout grün. Maßgeblich ist der CI-Lauf des Pull-Request-Commits.

19.12.2026 · S-28/S-75 gebaut (Nutzerentscheid „je Projekt merken“; fdaed2c93, b42f34282, f1a7ccb09, f598a971e, Merge 043d0710b): Die Wahl der rechten Seitenleiste (Session oder Shell) steht je Projekt in `right-sidebar.json`, Schlüssel ist der Pfad der Umgebung des Fensters aus dem Hauptprozess; beim Öffnen des Fensters kommt sie zurück, wenn die Session noch öffnbar und nicht schon in einem Feld ist bzw. die Shell noch läuft, sonst bleibt die Leiste leer. Studio-Folgen hat Vorrang. Tests: `right-sidebar-store.test.ts`, `app.test.ts`, `sidebar-memory.node.test.ts`, `right-sidebar-memory.test.ts`. Ungeprüft: echtes Schließen und Öffnen, Neustart (Shells kommen dann nicht zurück), E2E. Kriterien bleiben bis zum E2E- oder Live-Nachweis offen.
