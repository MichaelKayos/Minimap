# 36: Vom Wunsch in der Factory-Inbox bis zur lokalen Abnahme

**What to build:** Entwirf das erste Inkrement der Work Backlog Factory. Vergleiche [denselben Auftrag in beiden Betriebsarten](../specs/work-backlog-factory-uebergaben.md). Zeige lokal, wie ein Orchestrator mit einer Worker-Vorlage die priorisierte Arbeit verteilt, eine Blockade überbrückt und ein belegtes Ergebnis zur Abnahme vorlegt.

**Type:** grilling

**Status:** needs-triage

Plan: [Work Backlog Factory](../specs/work-backlog-factory.md)

[Einrichtung und Vorschau](../specs/work-backlog-factory-konfiguration.md) · [Ablauf](../specs/work-backlog-factory-ablauf.md) · [Software-Design](../specs/work-backlog-factory-architektur.md)

**Anforderungen:** A1, A2, A3, A4, A5, A6, A7, A8, A9, A10, A11

**Zuordnung:** [Delivery System](../spec.md) · [lokaler Draft-PR](../../../.minimap/pull-requests/pr-delivery-system-s-work-backlog-a62e594.md) · Stufe `design`

**Grenze:** Gegenstand des Tickets ist der Entwurf. Der Branch wird im Fork gesichert. Der Entwurf wird in [PR 30](https://github.com/Luis85/Minimap-Fork/pull/30) zusammengeführt. Implementierung, Betrieb und Übernahme nach `main` bleiben offen. Der mobile Clickdummy bleibt [Ticket 14](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/issues/14-clickdummy-factory.md).

## Abnahmekriterien

- [ ] Ein Standard gilt für alle ausgewählten Epics und Features. Die Factory schlägt passende Agenten und Vorlagen für die Rollen vor. Der Mensch kann sie ändern. Ohne Aktivierung läuft nichts.
  - Prüfung: review · Mia durch Noah ersetzen und zwei Features vergleichen. Eine nur lesende Worker-Vorlage muss das fehlende Recht beim Umsetzen zeigen · manual
- [ ] Ein eindeutig zugeordneter Wunsch erzeugt sofort ein lokales Paar. Der Orchestrator dokumentiert belegte Kriterien mit Quellen. Bei einer offenen Regel wartet die Umsetzung am selben Paar auf die Antwort. Eine GitHub-Freigabe gilt nur für das gewählte Ticket.
  - Prüfung: critical · J02 mit und ohne Regel für leere Werte durchspielen. Bis zur Antwort auf Q17 wartet das Ticket. Antwort und Eingang doppelt zustellen, Kriterien und Quelle prüfen. Ein Paar, kein vorbereitender Worker. Veröffentlichung nur am gewählten Ticket · manual
- [ ] Im Fall mit zwei Epics ist die nächste Auswahl vor, während und nach einer Blockade nachvollziehbar. Im selben Feature haben das Auflösen von Blockaden, begonnene Arbeit und der älteste Auftrag in dieser Reihenfolge Vorrang.
  - Prüfung: review · Die Reihenfolge vorhersagen und mit der Begründung im Journal vergleichen · manual
- [ ] Die Beteiligten finden Auftrag, Workspace, Ergebnis und Prüfung über Ticket und Draft-PR. Ein getrennter Prüfeinsatz aus derselben Worker-Vorlage liefert sein Urteil zum vorgelegten Stand. Der Mensch sieht beides zusammen und entscheidet.
  - Prüfung: review · Einen Befund bis E2 verfolgen. Beim zweiten Befund gehen E2 und beide Befunde an den Menschen. Es gibt keine zweite automatische Korrektur · manual
- [ ] Rückfragen, Pause, Übernahme, ein unbekannter Startausgang und die Wiederholung eines Ereignisses sind ohne zweite Beauftragung durchgespielt.
  - Prüfung: critical · Gegenproben aus dem Ablauf am Entwurf nachvollziehen · manual
- [ ] Lokal und im Verbund sind Übernahme, Rückfrage und Ergebnis zum selben Auftrag nachvollziehbar. Im Verbund braucht die Main-Factory keinen eigenen Worker.
  - Prüfung: review · Den [CSV-Auftrag](../specs/work-backlog-factory-uebergaben.md#derselbe-csv-auftrag-in-beiden-betriebsarten) lokal und mit zwei Subfactories vergleichen. Doppelte Antwort und verspätete Lieferung wie in [49](49-dieselben-uebergaben-lokal-und-zwischen-factories.md) durchspielen · manual
- [ ] Nutzerentscheidungen, Vorschläge und offene Grenzen für den späteren Bau sind erkennbar.
  - Prüfung: critical · Fachlichen Schnitt und offene Entscheidungen mit dem Nutzer besprechen · manual

## Comments

- 2027-01-01 · Designauftrag im Fork. Das Ticket ist offen. Die Kriterien beziehen sich auf die Prüfung des Entwurfs und belegen keine laufende Factory.
- 2027-01-01 · Erster lokaler Lauf von `npm run check:fast -- origin/delivery-system/v1` mit zwei Test-Workern. Zwei Tests liefen in ihre Zeitgrenze. Auszug aus der Ausgabe

  ```text
  FAIL |node-io| tests/unit/scripts/typecheck-parts.test.ts:251:3
  TestTimeoutError: Test timed out in 15000ms.
  FAIL |node-io| tests/unit/scripts/typecheck-vue.test.ts:97:3
  TestTimeoutError: Test timed out in 15000ms.
  Test Files  2 failed | 98 passed (100)
  Tests  2 failed | 2442 passed (2444)
  ```

- 2027-01-01 · Wiederholung mit `MINIMAP_SERIAL_IO=1` bei unveränderten Zeitgrenzen bestanden. `npm run check:fast -- origin/delivery-system/v1` meldet 2.444 bestandene Tests aus 100 Dateien und erfolgreiches oxlint. Die Typprüfung und die Codeanalyse aus `quality:change` entfielen bei der reinen Dokumentationsänderung.
- 2027-01-01 · `wertstrom:spur` ordnet alle zehn Anforderungen zu. Die strenge Prüfung weist die fünf offenen Designprüfungen G1 bis G5 aus. Die Simulation belegt das Verhalten des Beispiels, keine Implementierung und keine fachliche Freigabe.
- 2027-01-01 · Nach Ergänzung der Einrichtung und Rollenzuordnung lief `npm run check:fast -- origin/delivery-system/v1` erneut. Die Prüfung mit `oxlint` war erfolgreich. Drei Tests überschritten die Zeitgrenze.

  ```text
  FAIL |node-io| tests/unit/scripts/typecheck-vue.test.ts:97:3
  TestTimeoutError: Test timed out in 15000ms.
  FAIL |node-io| tests/unit/scripts/typecheck-vue.test.ts:125:3
  TestTimeoutError: Test timed out in 15000ms.
  FAIL |node| tests/unit/scripts/ueberblick.test.ts:305:1
  TestTimeoutError: Test timed out in 5000ms.
  Test Files  2 failed | 98 passed (100)
  Tests  3 failed | 2441 passed (2444)
  ```

- 2027-01-01 · Beide betroffenen Testdateien vollständig mit `vitest run --maxWorkers=1 tests/unit/scripts/typecheck-vue.test.ts tests/unit/scripts/ueberblick.test.ts` wiederholt. Alle 27 Tests bestanden mit unveränderten Zeitgrenzen. `quality:change` hat die Codeanalyse für die reine Dokumentationsänderung ausgelassen.
- 2027-01-01 · Der Nutzer hat beide Betriebsarten gleichgestellt. Die zusätzliche Anforderung A11 und ein weiteres Prüfkriterium verbinden das Beispiel mit den gemeinsamen Übergaben aus Ticket 49. Die fachliche Abnahme und der Nachweis der gemeinsamen Reservierung stehen aus.
