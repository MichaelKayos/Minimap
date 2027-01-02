---
schema_version: 3
id: "pr-feature-eventkatalog-und-29354e9"
title: "Agenten finden sich zurecht"
stage: "in-development"
claim:
  status: "claimed"
  since: "2027-01-01T20:08:41.332Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/eventkatalog-und-katalogsuche"
base: "main"
worktree: ".claude/worktrees/feature-eventkatalog-und-katalogsuche"
created_at: "2027-01-01T20:08:41.332Z"
updated_at: "2027-01-01T20:17:04.204Z"
github:
  number: 45
  url: "https://github.com/Luis85/Minimap-Fork/pull/45"
  node_id: "PR_kwDOWhOD9c8AAAABcKOW-A"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "stage:in-development"
    - "claimed"
  milestone: null
  head_sha: "70b80739ae33b9bca83ab9e1445f647fb9a150a7"
  head_repository: "Luis85/Minimap-Fork"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "unknown"
  merge_state: "dirty"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 0
    failing: 0
    pending: 0
    skipped: 0
    failing_names: []
  additions: 1932
  deletions: 760
  changed_files: 80
  commits: 5
  comments: 0
  closing_issues: []
  created_at: "2027-01-01T20:09:16Z"
  updated_at: "2027-01-01T20:09:22Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-01T20:17:04.204Z"
---

# Agenten finden sich zurecht

`pr-feature-eventkatalog-und-29354e9` · [#45](https://github.com/Luis85/Minimap-Fork/pull/45) · Stufe: in-development

## Worum es geht

**Was:** Agenten schlagen jedes Ereignis von Minimap in einem geordneten Katalog nach, und die Suche nach Funktionen antwortet mit dem Nötigsten.

**Nutzen:** Bisher standen Ereignisse an drei Stellen, und keine nannte alles. Eine Suche nach einer Funktion schickte im Mittel 27.000 Zeichen zurück, auch wenn der Agent nur eine davon brauchte. Jetzt sind es rund 1.800.

**Outcome:** Annahme: Agenten finden eine Funktion oder ein Ereignis mit einem Bruchteil der Tokens. Zu erkennen an der Länge der Antworten von `search-catalog` in echten Verläufen (bisher im Mittel 15.300 Zeichen).

```mermaid
flowchart LR
  S["Suchen: Kennung, Satz, Recht"] --> D["Nachschlagen: Eingabe und Gründe"] --> R["Aufrufen"]
  L["events.list: Gruppe, Bereich, Name"] --> E["events.describe: Schema, Beispiel, Filter"] --> A["Abonnieren, Wecken, Autopilot"]
```

**Vorhaben:** Minimap gibt Agenten ihre Rechte

## Tickets

- `.scratch/agenten-zugriff/issues/79-eventkatalog-events-list-und-events-describe.md` · gebaut, Nachprüfen
- agent-experience/03 „Die Suche im Katalog antwortet knapp“ (auf `main` noch `.scratch/remote-control/issues/460-katalogsuche-antwortet-knapp.md`) · gebaut; Häkchen nach dem Merge von #15, die Belege stehen unter „Prüfung“
- `.scratch/agenten-zugriff/issues/84-session-ended-kommt-bei-abonnenten-nie-an.md` · neu angelegter Fehler, offen

## Von Hand prüfen

- Einen Agenten in Minimap eine Funktion suchen und aufrufen lassen, die kein eigenes Werkzeug hat: Er geht ohne Hilfe über `catalog.describe`.

## Offen

- `AGENT_API_VERSION` steigt hier auf 1.26, denn `main` trägt seit remote-control/536 schon 1.25. #30, #34, #39 und #40 tragen ebenfalls 1.25; wer später zusammenführt, zählt weiter.
- **Zwei Brüche**, beide in `docs/breaking-changes.md`: Treffer der Suche tragen keine Schemas mehr, und `catalog.describe` nennt das Schema der Antwort nur mit `output: true`. Beide Antworten sagen, wie man es bekommt.
- Ein fremder Client ohne jede Erteilung fand Schemas bisher schon in der Suche. `catalog.describe` verlangt „Ansicht“ und fragt den Nutzer nicht danach (E184). Die Suche nennt ihm darum den Aufruf, der fragt: `events.list`.
- `session.ended` lässt sich abonnieren, kommt aber nie an: Seine Nutzlast nennt kein Projekt. Der Katalog sagt das; behoben wird es mit Ticket 84.
- Eigene Ereignisse der Nutzer-Erweiterungen fehlen in einem Ordner, den kein Fenster zeigt: Minimap hat sie dort noch nicht gelesen.
- `kernel-operations.ts` steht jetzt genau an der Grenze von 400 Zeilen; der nächste Merge mit neuen Operationen muss Listen zusammenfassen.
- Nicht geprüft: Windows und macOS.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- `src/shared/contract/events/define.ts`: `inGroup` gibt jeder Liste ihre Gruppe; ohne sie scheitert der Typ. Die Diffs der Ereignisdateien sind sonst nur Einrückung.
- `src/shared/agent-api/event-catalog.ts` (neu): der Katalog aus den Definitionen; `docs/ereignisse.md` entsteht mit derselben Folge.
- `src/shared/agent-api/operations/look-up-events.ts` (neu): `events.list` und `events.describe`, Stufe „Ansicht“, ohne eigenes MCP-Werkzeug.
- `connectExtensions` reicht zusätzlich die laufenden Nutzer-Erweiterungen je Umgebung herein, mit derselben Regel, nach der sie Ereignisse senden dürfen. Ein Aufrufer sieht keine fremder Projekte.
- `src/shared/agent-api/catalog-search.ts` (neu): die Suche mit `total`, `next`, `near` und `skip`.
- `catalog.describe`: `output: true` holt das Schema der Antwort. Es macht im Mittel über alle 291 Operationen 61 % aus (2.925 statt 1.128 Zeichen), bei `sessions.read` 43.000 Zeichen.
- Die Verwendung richtet sich nach dem Aufrufer: Sie fehlt, wenn es die Operation dahinter für ihn nicht gibt (`wake` nur für eigene Läufe). `requires` nennt Pflichtfilter aus derselben Regel, die dort prüft.
- Plan: `routine.completed` steht in der Gruppe `workflows`.

</details>

## Prüfung

**Suche vorher und nachher**, dieselben 26 Suchen über alles, was ein Agent sieht, in Zeichen:

| | vorher | nachher | Anteil |
| --- | --- | --- | --- |
| Antwort der Suche, Mittel | 27.207 | 1.780 | 7 % |
| dazu `catalog.describe` zum besten Treffer | 27.207 | 2.913 | 11 % |
| dasselbe mit Schema der Antwort | 27.207 | 5.711 | 21 % |
| schlechtester Fall („screenshot“, 2 Treffer) | 2.765 | 544, mit Beschreibung 1.368 | 20 %, 49 % |

Die Suchen sind gewählt (je Bereich das Wort, dazu übliche Paare wie „create ticket“); die Verläufe mit den wirklich häufigsten lagen hier nicht vor. `events.list` ohne Filter: 10.379 Zeichen, `autopilots.events`: 12.359.

**Unabhängige Durchsicht** von `70b80739ae` durch einen Agenten, der nicht gebaut hat: nichts Kritisches, kein Aufrufer sieht Ereignisse fremder Projekte oder Operationen ohne Recht. Vier Befunde, alle behoben:

- Sackgasse für einen Client ohne Erteilung: Suche und Werkzeug nennen jetzt den Weg; ein Test geht ihn bis zur Anfrage beim Nutzer.
- Ungetestete Verdrahtung: `serve-core.own-events.test.ts` geht mit zwei Projekten durch den echten Zusammenbau und wird rot, sobald man alle Projekte oder keines hereinreicht.
- `wake` stand auch bei Aufrufern, die es nicht dürfen: Die Verwendung folgt jetzt dem Aufrufer.
- Pflichtfilter fehlten in `events.describe`: `requires` nennt sie, geprüft ohne Filter gegen die echten Prüfungen.

<details>
<summary>agent-experience/03: Belege je Kriterium</summary>

- **Ohne Schemas, mit Kennung, Satz und Recht, die besten zuerst:** `fixed-tools.test.ts` („Durchsuchen“), über HTTP und stdio `tests/unit/main/app/fixed-tools.test.ts`.
- **Schema nur über `catalog.describe`, die Antwort nennt den Schritt; Ausgabe auf Verlangen:** `fixed-tools.test.ts`, `catalog-handlers.test.ts`; Messung oben.
- **Höchstens ein Fünftel, mit Schema unter heute:** `fixed-tools.test.ts` rechnet beides je Suche nach.
- **Zahl weiterer Treffer und wie man sie bekommt, ohne Treffer nahe Begriffe:** `fixed-tools.test.ts` (`total`, `skip`, `near`).
- **Sichtbarkeit wie bisher:** `search-catalog.test.ts`, `search-catalog-unanswered.test.ts`; nahe Begriffe nur aus dem, was der Aufrufer sieht.
- **Niemand scheitert still:** Beschreibung des Werkzeugs und `next` geprüft in `fixed-tools.test.ts`; falsche Eingabe nennt das Feld; `docs/breaking-changes.md`.
- **Beschreibung und Recht gleich über MCP und CLI:** `fixed-tools.test.ts` vergleicht jeden Treffer mit `catalog.list`, `face-parity.test.ts` beide Gesichter.

</details>

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] `npm run check:push`, `npm run quality:static`, `npm run quality:change`, `npm run typecheck`, `npm run build:e2e`: Exit 0, nach dem Merge von `main`
- [ ] `npm run check:fast -- --changed origin/main`: nicht Exit 0. 42.516 Fälle bestanden, 83 rot: 79 davon genauso auf unverändertem `main` auf diesem Rechner (Git 2.43, kein `ssh-keygen`, Nutzer root, darunter drei in `serve-core.checks.test.ts`), 4 der Oberfläche nur unter Last, einzeln grün. `oxlint` brach dort mangels Speicher ab, in `check:push` ist es grün; zwei Typfehler in Tests sind behoben
- [ ] `node tests/e2e/run.mjs --affected` (die ganze erste Stufe, vor dem Merge): 278 bestanden, 6 rot. Nach dem Merge ohne Rootrechte sind 4 davon grün; `eigene-komponente-beantworten` und `dev-browser-fassung` sind auf unverändertem `main` hier genauso rot
- [ ] `Entwurf grün`
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_012v81oZnGNaxZEmZKoKNP8z

<!-- minimap-pr: pr-feature-eventkatalog-und-29354e9 -->

## Kommentare
