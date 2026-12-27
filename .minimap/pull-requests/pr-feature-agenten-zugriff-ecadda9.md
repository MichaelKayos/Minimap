---
schema_version: 3
id: "pr-feature-agenten-zugriff-ecadda9"
title: "Agenten-Zugriff: Ansicht sehen, Bildschirmfoto, Minimap steuern (Agenten-API)"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-22T20:12:47.256Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/agenten-zugriff"
base: "main"
worktree: null
created_at: "2026-12-20T09:55:35Z"
updated_at: "2026-12-22T20:12:47.256Z"
github:
  number: 280
  url: "https://github.com/MichaelKayos/Minimap/pull/280"
  node_id: "PR_kwDOWAAyNc8AAAABYbfCBA"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "alle-systeme"
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "ddc776d461b039522d062c34dce528ec3ecd3825"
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
    passing: 1
    failing: 3
    pending: 0
    skipped: 15
    failing_names:
      - "Schnellprüfung / Format, oxlint, fallow und Typprüfung"
      - "Schnellprüfung / Format, oxlint, fallow und Typprüfung"
      - "CI grün"
  additions: 22211
  deletions: 766
  changed_files: 435
  commits: 100
  comments: 0
  closing_issues: []
  created_at: "2026-12-20T09:55:35Z"
  updated_at: "2026-12-22T20:12:45Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-22T20:12:47.256Z"
---

# Agenten-Zugriff: Ansicht sehen, Bildschirmfoto, Minimap steuern (Agenten-API)

`pr-feature-agenten-zugriff-ecadda9` · [#280](https://github.com/MichaelKayos/Minimap/pull/280) · Stufe: in-review

## Worum es geht

Agenten können über einen gemeinsamen Katalog nach ausdrücklicher Freigabe Fenster, Ansicht und Bildschirmbild abrufen. Der Hauptprozess prüft den Aufrufer je Vorgang. Die Windows-CLI und die MCP-Werkzeuge verwenden dieselbe Agenten-API. Die öffentlichen ECS-Befehle aus #317 bleiben in der eigenständigen CLI verfügbar. Sie brauchen keine Verbindung zur App.

## Tickets

- `.scratch/agenten-zugriff/issues/05-ansicht-im-hauptprozess.md` · Nachprüfen
- `.scratch/agenten-zugriff/issues/06-bilder-und-annotationen-am-port.md` · Nachprüfen
- `.scratch/agenten-zugriff/issues/07-zugriff-je-identitaet.md` · Nachprüfen
- `.scratch/agenten-zugriff/issues/08-server-app-ansicht.md` · Nachprüfen
- `.scratch/agenten-zugriff/issues/09-werkzeug-blick.md` · Nachprüfen mit offener Plattformmessung
- `.scratch/agenten-zugriff/issues/11-native-sessions-blick-und-werkzeuge.md` · Nachprüfen, Einschränkung für Claude Code siehe unten
- `.scratch/agenten-zugriff/issues/14-katalog-und-mcp-gesicht.md` · Nachprüfen
- `.scratch/agenten-zugriff/issues/15-aufrufer-und-token-je-session.md` · Nachprüfen mit offenem Folgefall
- `.scratch/agenten-zugriff/issues/16-cli-gesicht-und-lokale-tuer.md` · Windows-Prüfung gesondert dokumentiert
- `.scratch/agenten-zugriff/issues/17-oberflaeche-des-zugriffs.md` · Nachprüfen

## Änderungen

- `src/shared/agent-api` enthält den Katalog und die Ableitung der Befehle und Werkzeuge. `src/main/agent-api` bindet Identität und Rechte.
- Die Zugriffseinstellungen und die Anzeige des aktiven Zugriffs liegen im Renderer. Der lokale Endpunkt bleibt bei fehlendem Berechtigungsnachweis geschlossen.
- Der Abgleich mit #317 erhält die ausgelagerte `RouteDependencies` und das Laufzeiteninventar sowie die vorhandene öffentliche ECS-Schnittstelle. Der Stand enthält keine neue globale Schreibfreigabe.

## Prüfung

- [Linux-Prüfung des Ausgangsstands](https://github.com/MichaelKayos/Minimap/actions/runs/51082065132) grün.
- Windows-Electron-Journey `05-agenten-kontext-geben/ansicht-an-einen-fremden-agenten-geben` bestanden. Auf der vereinten Basis 38 Tests für CLI, Named Pipe, Projektkarte und Ereigniszugang bestanden. Das eigenständige Windows-Programm wurde mit dem SEA-Bau erstellt und `minimap.exe ecs inspect` ausgeführt.
- [Windows-Vorlauf](https://github.com/MichaelKayos/Minimap/actions/runs/51141292623/job/157940411099) mit „Tür nicht offen“. Der Nachlauf protokolliert bei einem Fehler den geschlossenen Grund ohne Kontokennung. Die erste gemeinsame Typprüfung meldete TS2345 im CLI-Test. Der Test prüft nun vor dem Lesen der JSON-Antwort auf Textausgabe.
- [Prüfungen des aktuellen Commits](https://github.com/MichaelKayos/Minimap/pull/280/checks) einschließlich der zusätzlichen Plattformprüfungen.

## Von Hand prüfen

Zugriff eines Testclients erteilen, die aktuelle Ansicht und ein Bild abrufen, anschließend den Zugriff beenden und die Ablehnung prüfen.

## Offen

Steuernde Operationen, die vollständige Zusammenführung der MCP-Server nach ADR 0047 und die private ECS-Modellbearbeitung bleiben Folgearbeit. Die Darstellung in externen Agenten und die native Zustellung unter Claude Code brauchen eigene Nachweise.

## Bezug zu #115 (Epic Agent Harness)

So that no work is done twice, each topic has one owner. The details are in `.scratch/agenten-zugriff/spec.md` ("Bezug zu #115") and in the "Bezug"/"Abgrenzung" lines of the #115 tickets.

- **Tools in native Claude sessions:** owned by agentenwerkzeuge/04 in #115. Spike 01 there shows that `--safe-mode` drops servers from `--mcp-config`, and Minimap starts native Claude with `--safe-mode`. So criterion 2 of agenten-zugriff/11 is open until 04 decides. Codex is not affected.
- **Tool register:** Minimap's own tools are in this PR's catalog. agentenwerkzeuge/03 covers only tools that agents build and foreign tools.
- **Rights:** agentenwerkzeuge/02 uses the caller's level from this PR (Aus, Ansicht, Sehen, Steuern) as the caller's right.
- **Behaviour model:** H2 belongs to #115. M4 here proposes an extension, to be decided in aap/69.
- **Session environment:** owned by security/11. This PR adds `MINIMAP_AGENT_TOKEN`, `MINIMAP_CLIENT_TOKEN` and `MINIMAP_AGENT_DOOR` to `ENV_HANDOFFS`.
- **Identity:** owned by aap/68. `Caller` is a built consumer of it.
- **"Harness":** keeps the meaning from #115. The module here is called `agents/thought`.

<!-- minimap-pr: pr-feature-agenten-zugriff-ecadda9 -->

## Übergaben
