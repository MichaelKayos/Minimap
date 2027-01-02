---
schema_version: 3
id: "pr-feature-environment-service-f67d058"
title: "EnvironmentService je Profil für Fenster, Clients und laufende Arbeit einführen"
stage: "in-review"
claim:
  status: "claimed"
  since: "2027-01-01T15:26:23.542Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/environment-service"
base: "feature/plugin-service"
worktree: ".claude/worktrees/feature-environment-service"
created_at: "2027-01-01T15:26:23.542Z"
updated_at: "2027-01-01T18:25:12.296Z"
github:
  number: 34
  url: "https://github.com/Luis85/Minimap-Fork/pull/34"
  node_id: "PR_kwDOWhOD9c8AAAABcG504A"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "stage:in-review"
    - "claimed"
  milestone: null
  head_sha: "9f2d0344a70201520942ac81beedc1afd24e07f2"
  head_repository: "Luis85/Minimap-Fork"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "clean"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 10
    failing: 0
    pending: 0
    skipped: 11
    failing_names: []
  additions: 966
  deletions: 209
  changed_files: 52
  commits: 5
  comments: 3
  closing_issues: []
  created_at: "2027-01-01T15:26:58Z"
  updated_at: "2027-01-01T18:25:05Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-01T18:25:12.296Z"
---

# EnvironmentService je Profil für Fenster, Clients und laufende Arbeit einführen

`pr-feature-environment-service-f67d058` · [#34](https://github.com/Luis85/Minimap-Fork/pull/34) · Stufe: in-review

## Worum es geht

**Was:** Der EnvironmentService führt pro Profil alle Öffnungsgründe zusammen. Auf Basis von #33 bleiben Auflöser, SessionService und PluginService für ihre Fachdienste zuständig.

**Nutzen:** Fenster, CLI und Hintergrundarbeit erhalten eine gemeinsame Definition einer offenen Umgebung.

**Outcome:** Widerruf trennt genau einen Client. Die Dienste enden nach dem letzten Halter und bestätigtem Ende laufender Arbeit.

**Vorhaben:** Minimap rund machen

## Tickets

- [architecture/168](https://github.com/Luis85/Minimap-Fork/blob/feature/environment-service/.scratch/architecture/issues/168-environment-service.md) bündelt die Implementierung und ihre Abnahme.
- agenten-zugriff/47 und 54 sowie workflow-board/68, 75 und 77 liefern bestehende Nachweise.
- dateien/95 und 96 behalten ihre Voraussetzungen. sessions/105, erweiterungen/48 und 49, remote-control/369 und prozesse-und-zusammenbau/22 behalten ihre Zuständigkeiten.

## Von Hand prüfen

Zwei Fenster und zwei Clients verwenden denselben Ordner. Ein Client verliert den Zugriff, die letzte Ansicht schließt und eine Aufgabe läuft weiter. Die Abnahme muss für jeden Übergang getrennt zeigen, wer den Ordner sieht und welche Dienste noch leben.

## Bestätigte Entscheidungen

- **E418** Ein EnvironmentService je Profil führt Öffnungen und Sichtbarkeit. Der vorhandene Auflöser verwaltet die Fachdienste.
- **E419** Ausdrückliche Öffnungen ohne Fenster und laufende umgebungsgebundene Arbeit halten die Umgebung offen. Reine Lesezugriffe bleiben kurzlebig.
- **E420** Widerruf entzieht den Zugriff sofort und entfernt nur den Öffnungsgrund dieses Clients. Andere Öffnungen und laufende Arbeit bleiben geschützt.

[ADR 0073](https://github.com/Luis85/Minimap-Fork/blob/feature/environment-service/docs/adr/0073-environmentservice-je-profil.md)

## Offen

Die fünf Kriterien von architecture/168 stehen zur Nachprüfung. Dieser Entwurf bleibt separat von #30. Die fachlichen Arbeiten an Dateiwächtern und Index bleiben in dateien/95 und 96.

Lokal bleiben drei auch auf #33 reproduzierbare Abweichungen. Die Rastermessung überschreitet 500 ms, die mobile Fortschrittsliste kehrt nicht zu Schritt 60 zurück und der Pflicht-Check überschreitet die Wartezeit. Alle drei Fälle bestanden in der Linux-CI. Einzelheiten und Nachweise stehen in [Ticket 168](https://github.com/Luis85/Minimap-Fork/blob/feature/environment-service/.scratch/architecture/issues/168-environment-service.md).

## Änderungen

<details>
<summary>Für Reviewer</summary>

[Zielarchitektur](https://github.com/Luis85/Minimap-Fork/blob/feature/environment-service/docs/architecture.md#zielarchitektur) · [Vertrag mit Diagramm, Alternativen und Ticketfolge](https://github.com/Luis85/Minimap-Fork/blob/feature/environment-service/.scratch/architecture/specs/environment-service.md)

[EnvironmentService](https://github.com/Luis85/Minimap-Fork/blob/feature/environment-service/src/main/environment/environment-service.ts) · [Lebensdauertests](https://github.com/Luis85/Minimap-Fork/blob/feature/environment-service/tests/unit/main/environment/environment-service.test.ts) · [CLI mit zwei Clients](https://github.com/Luis85/Minimap-Fork/blob/feature/environment-service/tests/unit/main/app/serve-core.tokens.test.ts)

Nach Ende des letzten Halters prüft der Dienst sofort, ob Arbeit läuft. Bei einer positiven oder unklaren Antwort prüft er nach zwei Sekunden erneut. Eine neue Übernahme bricht die alte Prüfung ab. Reine Lesezugriffe bleiben kurzlebig.

</details>

## Prüfung

<details>
<summary>Prüfungen des Implementierungsstands 9f2d0344a7</summary>

- [ ] `npm run check:fast` lokal mit Abweichungen, siehe Ticket 168
- [ ] `node tests/e2e/run.mjs --affected` lokal 331/335, zwei weitere einzeln bestanden
- [x] `npm run quality:change -- --base feature/plugin-service`
- [x] [Entwurf grün](https://github.com/Luis85/Minimap-Fork/actions/runs/53168698958) auf `9f2d0344a7` mit Build, PTY, 335/335 E2E-Fällen und 12.182 bestandenen Unit-Tests (13 übersprungen).
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

<!-- minimap-pr: pr-feature-environment-service-f67d058 -->

## Kommentare

#30 enthält den PluginService aus #33. [Korrektur des Umfangs](https://github.com/Luis85/Minimap-Fork/commit/d8f2df0d0aea1548f895574492f360f30b2b4035) hat den dort vorzeitig aufgenommenen EnvironmentService-Entwurf zurückgenommen. Die Architekturentscheidungen und das neue Ticket liegen nur in diesem Draft.

## Kommentare auf GitHub

- 2027-01-01 · Luis85 · Abgleich mit #35 (sessions/108) auf Basis von #32. Der Session-Dienst bleibt pro Profil zuständig für den Schreiber und  ([Link](https://github.com/Luis85/Minimap-Fork/pull/34#issuecomment-8284358027))
- 2027-01-01 · Luis85 · Ich integriere die grünen #32 und #35 in #30 und setze sessions/109 darauf auf. Für interne Starter braucht der Session- ([Link](https://github.com/Luis85/Minimap-Fork/pull/34#issuecomment-8285923721))
- 2027-01-01 · Luis85 · Abgleich sessions/109 mit 9f2d0344a7 im Test-Merge ab 456b312106. Ein Codekonflikt in gate.ts stammt aus #35. Bitte beim ([Link](https://github.com/Luis85/Minimap-Fork/pull/34#issuecomment-8286266672))
