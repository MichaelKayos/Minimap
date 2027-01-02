---
schema_version: 3
id: "pr-work-5d59ba7"
title: "Inspector für Systemqualität und Agentenbetrieb"
stage: "in-development"
claim:
  status: "claimed"
  since: "2027-01-01T16:06:21.239Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "work"
base: "feature/session-dienst"
worktree: "."
created_at: "2027-01-01T16:06:21.239Z"
updated_at: "2027-01-01T16:10:59.652Z"
github:
  number: 38
  url: "https://github.com/Luis85/Minimap-Fork/pull/38"
  node_id: "PR_kwDOWhOD9c8AAAABcHafLw"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "stage:in-development"
    - "claimed"
  milestone: null
  head_sha: "b894ce7824e57d8add3724eac6586d3e9a40c3b3"
  head_repository: "Luis85/Minimap-Fork"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "unstable"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 1
    failing: 0
    pending: 2
    skipped: 30
    failing_names: []
  additions: 5552
  deletions: 3
  changed_files: 33
  commits: 1
  comments: 0
  closing_issues: []
  created_at: "2027-01-01T16:10:14Z"
  updated_at: "2027-01-01T16:10:26Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-01T16:10:59.652Z"
---

# Inspector für Systemqualität und Agentenbetrieb

`pr-work-5d59ba7` · [#38](https://github.com/Luis85/Minimap-Fork/pull/38) · Stufe: in-development

## Ziel

Den Systemzustand im Offline-Inspector beurteilen, Prüfaufträge auf Messwerte zurückführen und ein druckbares Stakeholder-Briefing erstellen.

- Typgraph, Strukturregeln, Snapshots und Git-Vergleich
- Tests, Architektur, CI und priorisierte Änderungsschwerpunkte
- Agentenbetrieb mit lokalem Import und aggregierten Kennzahlen
- Reporting-Skill und Erweiterung des bestehenden Solution-Architect-Profils

## Prüfen

`npm run inspector:briefing:refresh` ausführen und die erzeugte HTML-Datei öffnen. Die lokalen Snapshots und Messdaten sind von Git ausgenommen.

[Anleitung](https://github.com/Luis85/Minimap-Fork/blob/work/scripts/type-model/README.md) · [Skill](https://github.com/Luis85/Minimap-Fork/blob/work/.claude/skills/minimap-briefing/SKILL.md)

## Screenshots

Lokale Auswertung vom 01.01.2027 auf Basis von main (5f8ed821fb). Die Werte hängen vom Checkout und von den verfügbaren Messungen ab.

![Dashboard](https://raw.githubusercontent.com/Luis85/Minimap-Fork/work/docs/inspector/home.png)

![Prioritäten](https://raw.githubusercontent.com/Luis85/Minimap-Fork/work/docs/inspector/priority.png)

![Briefing](https://raw.githubusercontent.com/Luis85/Minimap-Fork/work/docs/inspector/briefing.png)

## Typnetz und Dubletten

Unter **Typen → System** von Bereichen bis zu Typen navigieren. Eine Kante öffnet die zugrunde liegenden Bezüge. Auf **Ähnlichkeit** umschalten und nach `TreePress` suchen. Übereinstimmungen sind Prüfaufträge. Die Auswertung vergleicht explizite Signaturen und trifft keine Aussage über fachliche Gleichheit.

Im untersuchten Stand bilden 88 identische und 78 ähnliche Paare 55 Familien. Die Architekturprüfung empfiehlt vier Zusammenführungen, 31 Prüfungen eines gemeinsamen Kerns und 131 getrennte Verträge. Neue Signaturen erhalten eine eigene Prüfung. Mit `npm run --silent inspector:advice -- --priority P1` die ersten Kandidaten am Snapshot prüfen.

![Typfamilien nach Priorität](https://raw.githubusercontent.com/Luis85/Minimap-Fork/work/docs/inspector/families.png)

Der [Workflow System-Inspector](https://github.com/Luis85/Minimap-Fork/blob/work/.github/workflows/inspector.yml) läuft nach Übernahme der Workflow-Datei auf main von MichaelKayos/Minimap sowie montags um 06:41 UTC. Der Fork unterstützt manuelle Läufe auf main. Die Artefakte enthalten keine lokalen Journale.

![Gesamtgraph](https://raw.githubusercontent.com/Luis85/Minimap-Fork/work/docs/inspector/graph.png)

![Ähnlichkeitsgraph](https://raw.githubusercontent.com/Luis85/Minimap-Fork/work/docs/inspector/pairs.png)

[Signaturvergleich](https://github.com/Luis85/Minimap-Fork/blob/work/docs/inspector/duplicates.png)

## Zustellungsstände

Für den Rückblick lokal `npm run inspector:journal` ausführen. Optional den Pfad zur JSONL-Datei übergeben. Pro aktivem UTC-Tag entsteht der letzte beobachtete Bestand. Live-Revision und festgefahrene Zustellungen bleiben unbekannt. Das Journal wird nur gelesen. Keine Rohdaten hochladen.


1. In Minimap unter **Inbox → Aufträge → Messpunkt exportieren** einen Messpunkt speichern. Der Export bleibt ohne Journal gesperrt.
2. Unter **Berichte → Agentenbetrieb** mehrere Dateien derselben Umgebung laden. Für dauerhafte Übernahme in `Inspector/Agentenbetrieb/` ablegen und `npm run inspector:briefing` ausführen.
3. Abschlussquote, Wiederholungen, P95 und Rückstau vergleichen. Die Zustellungsbestände überlappen sich. Das Diagramm zeigt synthetische Beispiele, keine produktiven Messwerte.

![Agentenbetrieb mit Beispieldaten](https://raw.githubusercontent.com/Luis85/Minimap-Fork/work/docs/inspector/agents.png)

<!-- minimap-pr: pr-work-5d59ba7 -->

## Kommentare
