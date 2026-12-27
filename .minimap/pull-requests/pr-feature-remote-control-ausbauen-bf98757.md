---
schema_version: 3
id: "pr-feature-remote-control-ausbauen-bf98757"
title: "Remote Control ausbauen: Sessions, Pull Requests und native Sessions vom Handy starten"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-24T10:10:18.528Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/remote-control-ausbauen"
base: "main"
worktree: ".claude/worktrees/feature-remote-control-ausbauen"
created_at: "2026-12-24T10:10:18.528Z"
updated_at: "2026-12-24T19:36:36.039Z"
github:
  number: 358
  url: "https://github.com/MichaelKayos/Minimap/pull/358"
  node_id: "PR_kwDOWAAyNc8AAAABZx2hhA"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "478ec26d7ca8ce15daaeb8158ee8e74342c58891"
  head_repository: "MichaelKayos/Minimap"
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
    skipped: 20
    failing_names: []
  additions: 23319
  deletions: 2506
  changed_files: 451
  commits: 100
  comments: 0
  closing_issues: []
  created_at: "2026-12-24T10:21:10Z"
  updated_at: "2026-12-24T19:36:35Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-24T19:36:36.039Z"
---

# Remote Control ausbauen: Sessions, Pull Requests und native Sessions vom Handy starten

`pr-feature-remote-control-ausbauen-bf98757` · [#358](https://github.com/MichaelKayos/Minimap/pull/358) · Stufe: in-review

## Worum es geht

**Was:** Das Handy wird zur zweiten Tür zu Minimap: laufende Sessions und offene Pull Requests ansehen, neue Sessions starten und bedienen. Eine Session, in die man nicht schreiben kann, zeigt ihren Verlauf und lässt sich in einem neuen Chat fortsetzen, auf dem Handy wie am Rechner.

**Nutzen:** Wer nicht am Rechner sitzt, sieht, was läuft und was auf ihn wartet, und kann gleich weitermachen. Bisher endete der Weg bei Sessions aus einem fremden Terminal in einer Sackgasse. Ein neues Gerät meldet sich mit sechs Ziffern oder dem QR-Code an.

**Outcome:** Annahme: Arbeit an Agenten geht auch abseits des Rechners weiter. Erkennbar daran, dass Sessions vom Handy gestartet und fortgesetzt werden. Ein gemessenes Ziel gibt es noch nicht.

```mermaid
flowchart LR
  A["Code oder QR-Code"] --> B["Handy gekoppelt"]
  B --> C["Laufende Sessions"]
  B --> D["Pull Requests"]
  C -->|"nur lesbar"| E["In neuem Chat fortsetzen"]
  B -->|"Recht am Rechner erteilt"| F["Neue Session"]
  D --> F
```

**Vorhaben:** Von unterwegs weiterarbeiten

## Tickets

Alle unter `.scratch/remote-control/issues/`.

- `01`, `02`: Clickdummies, angenommen
- `03` bis `13`: Nachprüfen, alle Kriterien belegt
- `15`: Nachprüfen, Rückmeldung vom iPhone (Chat statt Formular, Reiter oben, kurzer Code, Safari)
- `14`: offen, Clickdummy „Idee bis Backlog“, nicht Teil dieser Änderung

## Von Hand prüfen

- Vom Handy eine Session mit echtem Anbieter starten und unterbrechen
- Eine Session aus einem externen Terminal vom Handy in neuem Chat fortsetzen
- Eine Session im Worktree eines Pull Requests starten

## Offen

- „In Safari öffnen“ nutzt ein von Apple nicht dokumentiertes Schema. Der Ausweg sind „Hier verbinden“ und der Code zum Abtippen.
- E2E und Handyseite liefen in Chromium gegen einen Ersatz-Anbieter, nicht in WebKit und nicht mit Screenreader. Aus dem Paket wurde die Handyseite nur unter Linux aufgerufen.
- Abweichung vom Clickdummy: kein Wechsel zwischen Verlauf und Terminal, keine Einzelheiten zur Session, kein PR-Kennzeichen an der Session, keine PR-Wahl in „Neue Session“
- Eine Claude-Session im Terminal fehlt bis zu ihrer ersten Nachricht. Native Chats geschlossener Projekte zeigen keine Werkzeuge.
- ADR 0053 steht auf „vorgeschlagen“.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- `src/renderer/src/phone/`: Handyseite als eigenes Vue-Bündel mit Tokens, Texten und Komponenten der App
- `src/main/remote-control/`, `src/main/adapters/remote-control/`, `src/shared/remote/`: Logik, Server und Protokoll
- Rechte je Gerät: „Sessions starten“ ist neu, anfangs aus und wird am Rechner vergeben. Zur Wahl stehen nur „Nur lesen“ und „Mit Freigabe“.
- Kopplung: Code aus sechs Ziffern, einmal, 30 Minuten, Ende nach fünf falschen. iPhone und iPad fragen vor dem Einlösen, ob Safari oder dieser Browser.
- Pull Requests kommen über die Fähigkeit `src/shared/capabilities/pull-request-view.ts`; das Handy liest sie nur.
- Leseansicht am Rechner: Wege unten, Werkzeuge aufklappbar, offene Frage im Verlauf, „In neuem Chat fortsetzen“
- Entscheidungen: `.scratch/remote-control/specs/ausbau.md`, ADR 0053

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [ ] `CI grün` auf dem letzten Commit, mit E2E, Coverage und fallow
- [x] Format, ESLint und betroffene Tests lokal; `npm run quality:change` lief wegen Speicher nur als Teil der CI
- [x] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

<!-- minimap-pr: pr-feature-remote-control-ausbauen-bf98757 -->

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Kommentare
