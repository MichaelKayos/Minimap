---
schema_version: 3
id: "pr-codex-studio-ecs-projektkarte-140d1ea"
title: "Projektkarte, Produktmodell und Systemmonitor im Studio"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-22T09:52:49.209Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "codex/studio-ecs-projektkarte"
base: "main"
worktree: null
created_at: "2026-12-21T07:36:20Z"
updated_at: "2026-12-22T09:52:49.209Z"
github:
  number: 292
  url: "https://github.com/MichaelKayos/Minimap/pull/292"
  node_id: "PR_kwDOWAAyNc8AAAABYn2png"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "96fc148858d8b2fd507c4aee9b9c36c296bad7a9"
  head_repository: "MichaelKayos/Minimap"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "unstable"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 23
    failing: 0
    pending: 2
    skipped: 16
    failing_names: []
  additions: 39242
  deletions: 1534
  changed_files: 746
  commits: 100
  comments: 0
  closing_issues: []
  created_at: "2026-12-21T07:36:20Z"
  updated_at: "2026-12-22T09:52:48Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-22T09:52:49.209Z"
---

# Projektkarte, Produktmodell und Systemmonitor im Studio

`pr-codex-studio-ecs-projektkarte-140d1ea` · [#292](https://github.com/MichaelKayos/Minimap/pull/292) · Stufe: in-review

## Worum es geht

Die Projektkarte führt erstmals von einem Feature oder Ticket direkt zur verknüpften Funktion im Studio. Dort lassen sich Regeln erklären, mit eigenen Testwerten vergleichen und als Entwurf speichern. Die Regelerklärung und der Tabellenentwurf teilen die Testwerte innerhalb des geöffneten Modells. Die Werte werden beim Schließen verworfen, die gespeicherte Regel bleibt erhalten.

## Tickets

Das Inkrement umfasst 49 Implementierungsaufträge in der Prüfspalte, darunter 29 der 65 Studio-Tickets. Die weiteren Planungs- und Teilaufträge bleiben im Backlog. Der Merge schließt sie nicht.

<details>
<summary>Umgesetzte Aufträge mit Prüfnachweisen</summary>

- [erweiterungen/42](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/erweiterungen/issues/42-nachlesen-ohne-verlust.md) · Live-Ereignisse beim Nachlesen einmal zustellen · Nachprüfen
- [erweiterungen/43](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/erweiterungen/issues/43-abonnement-neuversuch.md) · Abonnement nach einem Transportfehler erneut anmelden · Nachprüfen
- [erweiterungen/44](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/erweiterungen/issues/44-pflichtpruefung-hostwechsel.md) · Pflichtprüfungen beim Hostwechsel erhalten · Nachprüfen
- [erweiterungen/45](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/erweiterungen/issues/45-aktivierung-in-eingangsfolge.md) · Gepufferte Ereignisse geordnet an aktive Empfänger liefern · Nachprüfen
- [erweiterungen/46](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/erweiterungen/issues/46-anbieter-je-umgebung.md) · Anbieter nach Zielumgebung auswählen · Nachprüfen
- [erweiterungen/47](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/erweiterungen/issues/47-gemeinsamer-beschreiber.md) · Beschreiber, Verträge und Schalter zusammenführen · Nachprüfen
- [erweiterungen/50](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/erweiterungen/issues/50-leserecht-und-eingriff.md) · Lesen und Eingreifen für Erweiterungen verbindlich abgrenzen · Nachprüfen
- [kern-und-ports/10](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/kern-und-ports/issues/10-git-verdrahtung.md) · Git hinter einem öffentlichen Port verdrahten · Nachprüfen
- [projektkarte/02](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/projektkarte/issues/02-ideen-lesen.md) · Ideen lesen · Nachprüfen
- [projektkarte/03](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/projektkarte/issues/03-modell-der-karte.md) · Modell der Karte · Nachprüfen
- [projektkarte/04](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/projektkarte/issues/04-seite-projektkarte.md) · Seite Projektkarte · Nachprüfen
- [projektkarte/05](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/projektkarte/issues/05-liste-der-karte.md) · Liste der Karte · Nachprüfen
- [prozesse-und-zusammenbau/15](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/prozesse-und-zusammenbau/issues/15-plugin-kontext.md) · Kern-Plugins nur benötigte Ports übergeben · Nachprüfen
- [studio-ecs/01](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/01-identitaet.md) · Identität und Verweise je Umgebung · Nachprüfen
- [studio-ecs/02](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/02-register.md) · Komponenten und Systeme registrieren · Nachprüfen
- [studio-ecs/03](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/03-projektion.md) · Sicht aus Fachquellen aufbauen · Nachprüfen
- [studio-ecs/04](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/04-revisionen.md) · Änderungen und Varianten speichern · Nachprüfen
- [studio-ecs/06](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/06-runtimes.md) · Laufzeiten erfassen und abgleichen · Nachprüfen
- [studio-ecs/08](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/08-simulation.md) · Simulation und Ereignisspur · Nachprüfen
- [studio-ecs/09](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/09-bibliothek.md) · Studio-Bibliothek und Inspektor · Nachprüfen
- [studio-ecs/10](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/10-editor.md) · Regelgraph visuell bearbeiten · Nachprüfen
- [studio-ecs/11](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/11-markierungen.md) · Eingebaute Entscheidung über Markierungen ausführen · Nachprüfen
- [studio-ecs/12](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/12-varianten.md) · Kopien vergleichen und lokal aktivieren · Nachprüfen
- [studio-ecs/13](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/13-visualisierung.md) · Visualisierungen und Animationen ableiten · Nachprüfen
- [studio-ecs/14](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/14-projektkarte.md) · Projektkarte mit Studio verbinden · Nachprüfen
- [studio-ecs/16](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/16-workflow-modell.md) · BPMN und ECS zusammenführen · Nachprüfen
- [studio-ecs/17](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/17-workflow-version.md) · Workflow-Varianten und Veröffentlichung · Nachprüfen
- [studio-ecs/24](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/24-ideen.md) · Visualisierung aus der Produktidee vorschlagen · Nachprüfen
- [studio-ecs/36](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/36-objekttypen.md) · Objekttypen und Eigenschaften ohne Code definieren · Nachprüfen
- [studio-ecs/37](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/37-objektindex.md) · Index und Detailseite automatisch erzeugen · Nachprüfen
- [studio-ecs/39](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/39-bausteindetails.md) · Eigenschaften und Aktionen im Detail untersuchen · Nachprüfen
- [studio-ecs/49](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/49-entscheidungstabelle.md) · Geordnete Entscheidungstabellen prüfen und ausführen · Nachprüfen
- [studio-ecs/50](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/50-markierungsdefinition.md) · Zielzuordnung aus einer einzigen Definition ausführen · Nachprüfen
- [studio-ecs/51](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/51-entscheidung-erklaeren.md) · Die entscheidende Zeile im Studio zeigen · Nachprüfen
- [studio-ecs/52](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/52-regelbindung.md) · Lokale Aktivierung an die geprüfte Fassung binden · Nachprüfen
- [studio-ecs/53](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/53-regel-nachweise.md) · Quellen und Entscheidungswege gemeinsam prüfen · Nachprüfen
- [studio-ecs/54](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/54-typisierte-definitionen.md) · Produktdefinitionen als typisierte Revisionen lesen · Nachprüfen
- [studio-ecs/55](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/55-operatoren.md) · Eingaben und Operatoren aus dem Vertrag ableiten · Nachprüfen
- [studio-ecs/56](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/56-regelentwurf.md) · Tabellenkopien als bearbeitbaren Graphen speichern · Nachprüfen
- [studio-ecs/58](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/58-wirkungsgraph.md) · Betroffene Regeln und Nachweise bestimmen · Nachprüfen
- [studio-ecs/60](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/60-deterministische-wiedergabe.md) · Entscheidungen mit aufgezeichneten Eingaben wiederholen · Nachprüfen
- [studio-ecs/64](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/64-aenderungskosten.md) · Änderungskosten mit einer zweiten Entscheidung prüfen · Nachprüfen
- [systemmonitor/05](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/systemmonitor/issues/05-erste-messspur.md) · Erste Messspur vom Kern bis zur Anzeige · Nachprüfen
- [systemmonitor/06](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/systemmonitor/issues/06-diagnosezugang.md) · Strukturierte Diagnose an den Besitzer binden · Nachprüfen
- [systemmonitor/09](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/systemmonitor/issues/09-monitor-details.md) · Protokoll, Messwerte und Ablauf im Monitor verbinden · Nachprüfen
- [testarchitektur/94](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/testarchitektur/issues/94-modulgrenzen-absichern.md) · Modulgrenzen durch Architekturtests absichern · Nachprüfen
- [workflows/59](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/workflows/issues/59-ereignisherkunft.md) · Workflow-Ereignisse auf ihre Herkunft begrenzen · Nachprüfen
- [workflows/60](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/workflows/issues/60-laufkennung-nach-schema.md) · Laufkennungen nach Ereignistyp auswerten · Nachprüfen
- [workflows/61](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/workflows/issues/61-wartepunkt-journal.md) · Live-Auswahl und Journal am Wartepunkt angleichen · Nachprüfen

</details>

<details>
<summary>Verknüpfte Ausgangsaufgabe und Folgeaufträge</summary>

- [design-studio/19](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/design-studio/issues/19-reanchoring.md) · Markierungen nach Änderungen wiederfinden · nur Modellverweis ergänzt, bestehende Abnahme unverändert
- [erweiterungen/48](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/erweiterungen/issues/48-host-lebenszyklus.md) · Aktivierung, Filter und Pflichtprüfungen im Host verbinden · Vorarbeit vorhanden, offen
- [erweiterungen/49](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/erweiterungen/issues/49-renderer-und-anbieter.md) · Anbieter und Aktivierungsstatus im Fenster angleichen · offen
- [erweiterungen/51](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/erweiterungen/issues/51-lesende-projektion.md) · Reine Anzeigen ohne Eingriffsmöglichkeit anbinden · Vorarbeit vorhanden, offen
- [projektkarte/01](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/projektkarte/issues/01-clickdummy-projektkarte.md) · Clickdummy der Projektkarte · Vorarbeit vorhanden, offen
- [projektkarte/06](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/projektkarte/issues/06-eintrag-in-der-statusleiste.md) · Eintrag in der Statusleiste · offen
- [projektkarte/07](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/projektkarte/issues/07-ideen-im-feature-backlog.md) · Ideen im Feature Backlog · offen
- [projektkarte/08](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/projektkarte/issues/08-pull-requests-auf-der-karte.md) · Pull Requests auf der Karte · offen
- [prozesse-und-zusammenbau/13](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/prozesse-und-zusammenbau/issues/13-ereignisstand.md) · Ausgangsstand der Ereignisintegration prüfen · offen
- [prozesse-und-zusammenbau/14](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/prozesse-und-zusammenbau/issues/14-integrationsbasis.md) · Korrigierte Stände für die Zusammenführung festlegen · offen
- [studio-ecs/05](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/05-ereignisse.md) · Ereignisse mit dem Kern verbinden · Vorarbeit vorhanden, offen
- [studio-ecs/07](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/07-watcher.md) · Watcher und Abonnements bilanzieren · Vorarbeit vorhanden, offen
- [studio-ecs/15](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/15-inventar.md) · Inventar im Studio untersuchen · offen
- [studio-ecs/18](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/18-workflow-ausloeser.md) · Workflow-Auslöser und Wartepunkte · offen
- [studio-ecs/19](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/19-workflow-akteure.md) · Menschen, Prompts und Agenten binden · offen
- [studio-ecs/20](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/20-workflow-dienste.md) · Dienste, Git und Kompensation absichern · offen
- [studio-ecs/21](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/21-workflow-steuerung.md) · Kontrollfluss und Laufgrenzen abbilden · offen
- [studio-ecs/22](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/22-workflow-monitor.md) · Monitor, Journal und Wiederanlauf · offen
- [studio-ecs/23](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/23-workflow-austausch.md) · Workflow-Austausch und Skill-Ausgabe · offen
- [studio-ecs/25](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/25-whiteboard.md) · Whiteboard-Platzierungen anbinden · offen
- [studio-ecs/26](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/26-team.md) · Parallele Beiträge und Teamübergaben · offen
- [studio-ecs/27](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/27-rekonstruktion.md) · Bestehende Projekte erschließen · offen
- [studio-ecs/28](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/28-dokumentation.md) · Lebende Dokumentation mit Standvergleich · offen
- [studio-ecs/29](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/29-abnahme.md) · Methoden und Abnahmen versionieren · offen
- [studio-ecs/30](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/30-autopilot.md) · Aufträge für den Autopiloten ableiten · offen
- [studio-ecs/31](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/31-nachweise.md) · Prüfnachweise an Verhalten binden · offen
- [studio-ecs/32](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/32-review-uebersicht.md) · Review nach längerer Abwesenheit · offen
- [studio-ecs/33](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/33-operationskatalog.md) · Gemeinsamer Operationskatalog für ECS · offen
- [studio-ecs/34](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/34-extensions.md) · Nutzererweiterungen mit ECS verbinden · offen
- [studio-ecs/35](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/35-cli-mcp.md) · CLI und MCP aus dem Katalog ableiten · offen
- [studio-ecs/38](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/38-eintraege.md) · Einträge anlegen, bearbeiten und löschen · Vorarbeit vorhanden, offen
- [studio-ecs/40](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/40-einstieg.md) · Geführter Einstieg für Design und Technik · offen
- [studio-ecs/41](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/41-auftrag.md) · Maschinenlesbarer Auftrag ohne stille Annahmen · offen
- [studio-ecs/42](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/42-paritaet.md) · Vollständigkeit der vier Zugänge sichern · offen
- [studio-ecs/43](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/43-pakete.md) · Pakete exportieren und isoliert erproben · offen
- [studio-ecs/44](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/44-updates.md) · Paketupdates und Rückkehr verwalten · offen
- [studio-ecs/45](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/45-vertrauen.md) · Veröffentlichung und Vertrauen für den Marktplatz klären · offen
- [studio-ecs/46](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/46-marktplatz.md) · Marktplatz für deklarative Pakete · offen
- [studio-ecs/47](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/47-migration.md) · Umstellung eingebauter Funktionen planen und prüfen · offen
- [studio-ecs/48](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/48-gesamtabnahme.md) · Gesamtabnahme von der Idee zum Nachweis · offen
- [studio-ecs/57](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/57-freigabeplan.md) · Ausführbare Pläne und erlaubte Wirkungen trennen · offen
- [studio-ecs/59](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/59-beleg-gueltigkeit.md) · Nachweise bei fachlichen Änderungen gezielt entwerten · offen
- [studio-ecs/61](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/61-pruefauftrag.md) · Orchestrator-Aufträge aus verifizierten Beispielen erzeugen · offen
- [studio-ecs/62](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/62-entscheidungszugang.md) · Entscheidungen über denselben Katalog erklären · offen
- [studio-ecs/63](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/63-paketvertrag.md) · Deklarative Systeme samt Prüfbeispielen transportieren · offen
- [studio-ecs/65](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/issues/65-deklarative-abnahme.md) · Abnahme des deklarativen Produktwegs · offen
- [systemmonitor/07](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/systemmonitor/issues/07-plugin-host.md) · Diagnose für Erweiterungen an den Host anschließen · offen
- [systemmonitor/08](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/systemmonitor/issues/08-workflow-ecs.md) · Workflow- und Systemschritte zusammenhängend verfolgen · offen
- [systemmonitor/10](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/systemmonitor/issues/10-diagnose-vertrag.md) · Diagnosegrenzen unter Last und bei Hostwechsel prüfen · offen
- [testarchitektur/95](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/testarchitektur/issues/95-gemeinsamer-vertrag.md) · Zusammenspiel von Host, Ereignissen und Workflows absichern · Vorarbeit vorhanden, offen

</details>

## Änderungen

- **Projektkarte und Produktmodell.** [Projektgraph](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/src/shared/project-graph.ts), Liste, Detailansichten und Rückkehr zur Auswahl. Die Karte liest die lokalen PR-Daten und markiert unklare Verknüpfungen.
- **Regeln ausprobieren.** [Eine geordnete Tabelle](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/src/shared/studio/marking-definition.ts) liefert die Entscheidung für Produkt und Erklärung. [Gemeinsame Probe](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/src/renderer/src/components/studio/model/MarkingInputs.vue), verschiebbare Zeilen, Wirkungsanalyse und lokale JSON-Wiedergabe. Die Zuordnung mit Mindestabstand 30 und den Werten 90,1 und 60,1 trifft die Grenze exakt.
- **Modellpflege.** Typisierte Revisionen, lokale Kopien und Versionsvergleich beim Speichern. Die vorhandene Workflow-Engine bleibt für Ablauf und Veröffentlichung zuständig. Die Vorschau zeigt auch benannte Entscheidungen aus #75.
- **Erweiterungen und Diagnose.** Kernteile bekommen ihre deklarierten Dienste. Laufzeiten, Dateiwächter und Diagnoseverlauf sind unterscheidbar. Entzug, Anbieterwahl und Ereignisreihenfolge sind durch Gegenproben abgesichert.

[Architektur](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/docs/adr/0041-deklarative-entscheidungen.md) · [Prüfbilder und Bedienung](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/research/revisionen-und-regeln.md) · [Implementierungsplan](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/studio-ecs/specs/autopilot.md) · [Systemmonitor](https://github.com/MichaelKayos/Minimap/blob/96fc148858d8b2fd507c4aee9b9c36c296bad7a9/.scratch/systemmonitor/specs/diagnostik.md)

## Prüfung

- [x] `npm run check:fast -- a34f3e9a9` · 4.039 Tests bestanden.
- [x] `npm run build:e2e` und betroffene Electron-Tests unter Windows. `--affected` wählte wegen der Kataloge die ganze erste Stufe. In zwei Teilen mit `--stage=fake --shard=1/2` und `2/2` bestanden 218 von 220 auf Anhieb. MCP-Endpunkt (45 s Zeitlimit) und Shell-Neuladen (Terminal-Start, Code -1073741510) bestanden jeweils einzeln. Der Regeltest greift nach einem anfänglich geschlossenen Startfenster jetzt auf das Projektfenster zu und bestand einzeln sowie im Gesamtlauf.
- [x] `npm run check` unter Windows bestanden. 28.348 Tests bestanden, 60 übersprungen. Typen, Lint, Build, Einstiegsbudget und Qualitätsprüfung bestanden.
- [x] `npm run quality:change -- --base origin/main` ohne neuen Befund.
- [x] [CI grün für den Produktcode 96fc14885](https://github.com/MichaelKayos/Minimap/actions/runs/51019531177). Für den abschließenden Dokumentationscommit gelten die [aktuellen Checks](https://github.com/MichaelKayos/Minimap/pull/292/checks).
- [x] `DEFINITION_OF_DONE.md` für die 49 umgesetzten Aufträge geprüft. Die verlinkten Folgeaufträge dienen der Planung und bleiben offen.

## Von Hand prüfen

1. **Projektkarte → Design Studio → Nah → Ticket 19 → Im Studio öffnen.** Zurück führt wieder zur ausgewählten Karte.
2. **Produktmodell → Regeln → Reihenfolge und Bedingungen erproben.** Tabellenkopie anlegen und den ersten Vergleich von < auf ≥ ändern. Bei 95 und 64 Punkten treffen Ausgangsregel und Entwurf unterschiedliche Entscheidungen. „Nur ein Treffer“ wählen und 40 eingeben. Die Erklärung übernimmt dieselbe Probe. Speichern und neu öffnen. Der Vergleich bleibt geändert, die Probe startet wieder mit 95 und 64.
3. **Bibliothek → Was wäre betroffen?** Die zusätzlichen Nachweise erscheinen nach „Quellen prüfen“. Unter **Laufzeiten** zwei Verbraucher desselben Wächters vergleichen.
4. Eine neue Markierung in einer eigenen Testumgebung ausprobieren. Nur die Abstandskopie ausdrücklich aktivieren und danach zurücksetzen. Die bearbeitete Tabelle bleibt eine Vorschau.

## Offen

- Produktiv aktivierbar ist ausschließlich der Mindestabstand der eingebauten Regel. Für freie Tabellen fehlen die Rechte je Lauf und die gemeinsame Prüfung der Eigentümer. Die Wiedergabe bestätigt die Konsistenz der gelieferten Daten, keine externe Echtheit.
- Projektweite Rekonstruktion, dauerhafte Gültigkeitsprüfung von Nachweisen, gemeinsamer Katalog für CLI und MCP, Teamübergabe und Paketveröffentlichung bleiben Folgearbeit. Die Quellenprüfung ist auf drei bekannte Dateien begrenzt.
- Die persönlichen Abnahmen prozesse-und-zusammenbau/13 und /14 bleiben offen. Eine manuelle Screenreader-Prüfung sowie die vollständige Paketprüfung auf Windows und macOS sind nicht Bestandteil dieses Inkrements.

<!-- minimap-pr: pr-codex-studio-ecs-projektkarte-140d1ea -->

## Kommentare
