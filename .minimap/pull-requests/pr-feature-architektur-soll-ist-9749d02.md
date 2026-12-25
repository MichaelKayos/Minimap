---
schema_version: 3
id: "pr-feature-architektur-soll-ist-9749d02"
title: "Architektur: Soll und Ist mit Hotzones"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-23T18:18:11.257Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/architektur-soll-ist"
base: "main"
worktree: ".claude/worktrees/feature-architektur-soll-ist"
created_at: "2026-12-23T18:18:11.257Z"
updated_at: "2026-12-24T17:12:16.972Z"
github:
  number: 344
  url: "https://github.com/MichaelKayos/Minimap/pull/344"
  node_id: "PR_kwDOWAAyNc8AAAABZiyzcw"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "2ab513aa34fe1ed3072be293594ee7262df287dd"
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
    passing: 18
    failing: 0
    pending: 0
    skipped: 15
    failing_names: []
  additions: 6666
  deletions: 4133
  changed_files: 420
  commits: 38
  comments: 1
  closing_issues: []
  created_at: "2026-12-23T18:18:59Z"
  updated_at: "2026-12-24T17:12:15Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-24T17:12:16.972Z"
---

# Architektur: Soll und Ist mit Hotzones

`pr-feature-architektur-soll-ist-9749d02` · [#344](https://github.com/MichaelKayos/Minimap/pull/344) · Stufe: in-review

## Worum es geht

Vergleich der Zielarchitektur mit dem Code auf `914837243` und elf Hotzones mit Verbesserungsbedarf. Die Schichten halten; der Bedarf liegt dort, wo kein Werkzeug prüft, und in wenigen Dateien, durch die viele Änderungen laufen. Der PR hält die Befunde fest und baut die drei vorgeschlagenen Schritte: App-Daten schreiben sicher und melden Ergebnisse, `compose.ts` baut in Phasen, der Store `view` ist nach Aufgabe geteilt. Für den Nutzer ändert sich nichts, außer dass Einstellungen einen Stromausfall und eine Datei mit BOM überstehen.

Dazu seit dem 24. Dezember die weiterentwickelte Zielarchitektur: Minimap ist ein Kern, der auch ohne Fenster läuft und sich über seine API bedienen lässt; Fenster, CLI, Agenten und Erweiterungen sind Clients. Neu sind der Operationskatalog für jede Tür, die Harness-Laufzeit mit Agent- und Modell-Backends, der Session-Kern, die Einstellungen als eigene Schicht und das Projekt-Kit. Davon ist nichts gebaut.

## Tickets

Gebaut, mit Belegen in der Prüfspalte:

- `.scratch/daten-und-persistenz/issues/02-app-daten-mit-flush-und-bom.md` und `03-app-data-meldet-ergebnisse.md`
- `.scratch/prozesse-und-zusammenbau/issues/02-routen-abhaengigkeiten-aus-compose.md` und `03-reihenfolge-im-zusammenbau.md`
- `.scratch/prozesse-und-zusammenbau/issues/04-fachlogik-aus-dem-zusammenbau.md`: Entscheidung und Einordnung; der Umzug steht in den neuen Tickets 16 bis 27
- `.scratch/oberflaechen-architektur/issues/02-view-store-nach-aufgabe-teilen.md`

Die Tickets der übrigen Hotzones stehen im Dokument.

Erstes Inkrement der Zielarchitektur, „Kern ohne Fenster mit lokaler Tür“ (Grilling vom 24. Dezember, Q1 bis Q17, E11 bis E24 im Plan). Die Tickets liegen hier nur als Dateien; gebaut wird in einem eigenen PR, der nach dem Merge von #351 von `main` startet:

- `.scratch/agenten-zugriff/issues/31-adr-kern-ohne-fenster-mit-lokaler-tuer.md` (`needs-triage`, frei)
- `32-minimap-serve-startet-den-kern-ohne-fenster.md` (`needs-triage`, wartet auf agenten-zugriff/24)
- `33-ein-kern-je-profil.md` (`needs-triage`, nach 32)
- `34-core-status-ohne-fenster.md` (`needs-triage`, nach 24 und 32)
- `35-client-tokens-an-der-cli.md` (`needs-triage`, nach 25, 32 und 34)
- `36-linux-ohne-anzeige.md` (`needs-triage`, Art `research`, nach 34)
- `37-sicherungen-fuer-den-node-kern.md` (`needs-triage`, frei)

## Änderungen

- **App-Daten** (`src/main/ports/app-data.ts`, `src/main/adapters/app-data/`): ein Leseweg `read` statt drei, Lesen und Schreiben melden einen Grund statt zu werfen, Schreiben mit `flush`, Lesen mit BOM.
- **Zusammenbau** (`src/main/app/compose.ts`, `src/main/app/phases/`, `request-routes.ts`): 32 statt 399 Codezeilen, fünf Phasen mit Übergabe. ESLint verbietet Vorwärtsverweise; 15 echte Kreise stehen mit Grund in `phases/late-parts.ts` und werfen bei zu frühem Aufruf.
- **Hauptbereich** (`src/renderer/src/stores/`): `view`, `view-tabs`, `view-panes`, `view-open` statt eines Stores mit 94 Gliedern. Den Stand hält `view-frame`, den nur diese vier importieren dürfen (ESLint, mit Test).
- **Doku:** `docs/architecture.md` (Phasen, Stores, Regel für Logik zwischen zwei Funktionen), vier Rezepte unter `docs/howto/`, `docs/ereignisse.md`, Stand der Hotzones.
- `docs/review/architektur-soll-ist-2026-12-23.md`: Schichtenbild, elf Hotzones mit Soll, Ist und Ticket, meistgeänderte Dateien.
- `docs/architecture.md`, Abschnitt „Zielarchitektur“: Leitsätze, neue Regeln auf den Ebenen 1, 2 und 4 (Aufrufe an Modelle, Einstellungen, Sessions), „Weg dorthin“, „Offen“ und „Verlauf“. Jede Regel nennt ihre Quelle; was nur Vorschlag ist, heißt so.
- `.scratch/architecture/specs/zielarchitektur.md`: der Plan hinter dem Abschnitt mit Leitsätzen L1 bis L8, Anforderungen A1 bis A22, Entscheidungen E1 bis E61 mit Stand (E11 bis E24 aus dem Grilling zum ersten Inkrement, E25 bis E61 aus den Runden zu Harness und Agent-Runtime), den Abschnitten „Erstes Inkrement“ und „Agent-Runtime und Harness“ (zwei Ebenen, Leitbild des Nutzers, Eingriffspunkte je Backend, Begriffe und Ist-Stand zu ECS, Agents und Akteuren), Abgleich mit Obsidian (Einstellungen), dem App-Server von Codex und ACP, den betroffenen Pull Requests und der Reihenfolge in acht Schritten.
- `.scratch/architecture/research/spikes/kern-unter-node/`: Spike mit Bericht und Skripten. Der Kern ohne Fenster läuft im unveränderten Build unter reinem Node bis „bereit“, samt lokaler Tür; an Electron hängt der Weg mit Fenster. Unter Linux ohne Anzeige ist nichts geprüft.

## Prüfung

[„CI grün“](https://github.com/MichaelKayos/Minimap/actions/runs/51629476979) auf `2ab513aa3`: alle Unit-Tests mit Coverage, ESLint, fallow, Build, ganze E2E-Suite und Paket unter Linux, Plattform-Tests unter macOS und Windows. Danach kamen Tickets, Datensatz und der Merge von `main` (#359) dazu; die CI läuft dafür erneut.

- `check:push` und E2E liefen lokal nicht, sondern in der CI.
- `compose-konten.test.ts` ist ohne die Kontenprüfung an den Routen rot.
- `npm run quality:change` vor den letzten Merges von `main`: kein neuer sicherer Befund.

Früher, für Plan und Doku der Zielarchitektur:

- `node .claude/skills/target-architecture/drift.mjs` auf `fb4eb6d76`: „Links im Abschnitt: ok“.
- `npm run wertstrom:spur -- .scratch/architecture/specs/zielarchitektur.md` auf `c4b1fa1f2`: 14 Lücken. 5 von 22 Anforderungen haben ein Ticket (A1, A3, A4, A5, A11; A5 und A11 nur zum Teil), die übrigen gehören zu späteren Schritten (Tabelle im Plan; A16 bis A22 zu Schritt 4, Tickets erst nach einem eigenen Grilling); Hypothese und Ziel fehlen dem Plan; kein Gate eingetragen.
- `npm run check:fast -- origin/main` auf `3235ae4f0` (danach nur Markdown geändert): Exit 1. Typen und oxlint grün. Rot wie zuvor die 17 DOM-Testdateien; neu zwei Zeitüberschreitungen (5000 ms) in `tests/unit/main/ipc/plugins/design-studio/studio-design-systems.test.ts`, Rechner unter Last. Die Tests, die Tickets und Doku lesen, liefen sonst durch.
- `npm run wertstrom:spur -- .scratch/architecture/specs/zielarchitektur.md` auf `be69ac97b`: 14 Lücken (kein Ziel, keine Tickets für A1 bis A11 und A13, keine Gates).
- `npm run check:fast -- origin/main` auf `be69ac97b`: Exit 1. Typecheck übersprungen (nur Doku), oxlint grün. Rot: `tests/unit/main/studio/token-blocks.test.ts` (Zeitüberschreitung 5229 ms bei 5000 ms, Rechner unter Last) und 17 DOM-Testdateien mit `TypeError: Cannot read properties of undefined (reading 'scoped')` in `vite:vue` an `src/renderer/src/components/ui/item-names.css`. Ursache nicht untersucht; die Änderung berührt nur Markdown.

- [ ] `npm run check:fast`
- [ ] `node tests/e2e/run.mjs --affected`
- [ ] `npm run quality:change`
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unten begründet

## Von Hand prüfen

- Hauptbereich in der App: Tabs verschieben, Feld teilen und vergrößern, Datei mit Sprung zur Zeile öffnen, Workspace wechseln.
- Einordnung der 92 Dateien aus `src/main/app/` im Ticket prozesse-und-zusammenbau/04.
- Reihenfolge der Hotzones und die Einordnung als Abweichung oder Druckstelle.
- Die Tabelle „Entscheidungen“ im Plan: Was dort „Nutzer, 24.12.“ trägt, soll stimmen; was „Vorschlag“ heißt, ist nicht entschieden.

## Offen

- Harness und Agent-Runtime (E25 bis E61) haben kein Gate und keine Tickets. E52 hebt für Werkzeuge von Agenten „aus Projektdateien wird kein Code ausgeführt“ (H3) auf; der Code wirkt erst nach Aktivierung je Inhalt (E55). Nachträge dazu stehen in `.scratch/agent-harness/spec.md`, `.scratch/agents-actors-and-personas/specs/minimap-agenten.md` und `.scratch/agentenwerkzeuge/issues/02-rechte-eines-werkzeugs-grillen.md`; E27 ersetzt M1 und „kein gemeinsamer Laufzeitkern“, E26 hebt für native Sessions „greift nie in einen Turn ein“ aus H2 auf.

- Der Umzug der Fachlogik aus `src/main/app/` (prozesse-und-zusammenbau/16 bis 27) kommt in eigenen PRs.
- `vertrag-und-ipc/05` mit dem Code abgleichen.
- Kein Ticket haben drei der vier Dateien aus Hotzone 5 und die Dateien an der Grenze außerhalb von Git (Hotzone 11).
- Zielarchitektur: G5 ist nicht eingetragen; für den Umfang des ersten Inkrements gelten die Antworten des Grillings (E16), die Prüfung des ganzen Plans steht aus. Offen sind unter anderem, wie ein Aufrufer ohne interaktives Terminal zu einem Token kommt, wer eine offene Anfrage ohne Fenster beantwortet und ob Sessions das Beenden der App überdauern (Liste im Plan, Abschnitt „Offen“).
- E13 (Client-Tokens aus der CLI) hebt für den Kern ohne Fenster die Regel aus agenten-zugriff/15, Kriterium 4 („nie still aus der CLI“) auf; der Nutzer hat das am 24. Dezember bestätigt (Q14), der ADR dazu ist agenten-zugriff/31.
- Die ADRs 0024, 0030, 0034, 0019 und 0029 tragen noch keinen Vermerk und kein ablösendes ADR; `GLOSSARY.md` kennt die neuen Begriffe noch nicht. Für das erste Inkrement ist das agenten-zugriff/31.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-architektur-soll-ist-9749d02 -->

## Kommentare

- 2026-12-24, Entscheidungen zur Umsetzung:
  1. Umfang: alle sechs Tickets in diesem Pull Request, nacheinander (daten-und-persistenz/02, 03; prozesse-und-zusammenbau/02, 03, 04; oberflaechen-architektur/02).
  2. Vorwärtsverweise in `compose.ts`: Phasen mit Übergabe. Echte Kreise bleiben begründet und mit einem Test des frühen Aufrufs.
  3. Fachlogik aus `src/main/app/`: in die passende Funktion, Session-Logik zu den Sessions und Anbietern, die Zustellung der Workflows in eine eigene Funktion. Hier entstehen Entscheidung, Einordnung aller Dateien und Folgetickets; verschoben wird später.

## Kommentare auf GitHub

- 2026-12-24 · Luis85 · **Zielarchitektur, Entwurf (G5 offen).** Plan: [zielarchitektur.md](https://github.com/MichaelKayos/Minimap/blob/be69ac9 ([Link](https://github.com/MichaelKayos/Minimap/pull/344#issuecomment-8028413781))
