---
schema_version: 3
id: "pr-feature-cli-aufrufe-1f0d8b0"
title: "cli-aufrufe: Ein Weg für jeden Start von Claude, Codex und Antigravity"
stage: "in-review"
claim:
  status: "claimed"
  since: null
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/cli-aufrufe-entscheidungen"
base: "main"
worktree: null
created_at: "2026-12-23T07:49:47Z"
updated_at: "2026-12-23T20:09:57.706Z"
github:
  number: 334
  url: "https://github.com/MichaelKayos/Minimap/pull/334"
  node_id: "PR_kwDOWAAyNc8AAAABZW8xCQ"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "c66e76ed8abe8a4e2af06da6b80a5abd06790c8e"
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
    passing: 24
    failing: 0
    pending: 2
    skipped: 9
    failing_names: []
  additions: 8150
  deletions: 3667
  changed_files: 391
  commits: 80
  comments: 0
  closing_issues: []
  created_at: "2026-12-23T07:49:47Z"
  updated_at: "2026-12-23T20:09:56Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-23T20:09:57.706Z"
---

# cli-aufrufe: Ein Weg für jeden Start von Claude, Codex und Antigravity

`pr-feature-cli-aufrufe-1f0d8b0` · [#334](https://github.com/MichaelKayos/Minimap/pull/334) · Stufe: in-review

## Worum es geht

Alle Aufrufe von Claude, Codex und Antigravity gehen jetzt durch einen vorbereiteten Weg. Was die Vorschau in Einstellungen › Anbieter › Aufruf zeigt, startet auch: gleiche Programmsuche, gleiche Abweichungen, gleiche Umgebung, gleiche Prüfung unbekannter Flags. Scheitert ein Start, steht der Grund als Wort in der Oberfläche statt „fehlgeschlagen“. Dabei sind sieben Fehler aus der Architekturprüfung vom 2026-12-23 behoben. Der PR enthält außerdem die Nutzerentscheidungen zu den Abweichungen aus #315.

## Tickets

Unter `.scratch/cli-aufrufe/issues/`:

- 45 bis 56: gebaut, Nachprüfen (53 mit einem Kriterium, dessen Rest in 57 steht)
- 57 bis 64: neu für später, nicht Teil dieses PRs
- 10, 13, 16, 17, 19, 26, 32, 35: Entscheidungen eingetragen, Nachprüfen
- 18, 34: Kriterien in Folgetickets verschoben
- 43, 44: neu, offen, nicht Teil dieses PRs

Dazu `.scratch/agenten-zugriff/issues/30-antworten-mit-einzelheit-und-abbruch.md` neu und 24, 26 berichtigt: Vorarbeit für den einen Server `minimap` (ADR 0047), nicht gebaut.

## Änderungen

- `src/main/cli-calls/prepare.ts`: die eine Vorbereitung eines Aufrufs; Adapter starten nur noch den fertigen Plan. `tests/lint/ein-startdienst.test.ts` hält das fest.
- `src/main/cli-calls/programs.ts`: eine Quelle für gewähltes Programm, Version und Hilfe. Antworten gelten höchstens 5 Minuten.
- `src/shared/cli-calls/providers.ts`: eine Tabelle der Anbieter, aus der Listen und Typen entstehen. Rezept: `docs/howto/agent-provider.md`.
- `src/main/stored-file/`: ein Baustein zum Lesen, Merken und Schreiben gespeicherter Dateien; `cli-calls.json` hat einen Stand.
- `src/main/adapters/platform/claude-print-process.ts`: ein Läufer für Claude und Antigravity, der beim Abbruch den ganzen Prozessbaum beendet.
- Einstellungen: gescheitertes Speichern steht als Wort an seiner Stelle, und der abgesicherte Modus wird in einem Schritt geschrieben. Das Feld Zusatzargumente verfälscht Wörter mit Anführungszeichen nicht mehr.
- Workflows kennen das Profil `workspace` überall.
- Doku: `docs/architecture.md`, `.scratch/cli-aufrufe/spec.md`.

Geändertes Verhalten:

- Im Terminal von Claude gehen Zusatzvariablen des Nutzers jetzt vor denen des Worktrees.
- Unter Windows gelten Variablennamen ohne Rücksicht auf Groß- und Kleinschreibung.
- Ein gewähltes Programm, das auf seine Probe nicht antwortet, wird trotzdem gestartet und nie durch ein anderes ersetzt. Es auszuwählen wird mit „Antwortet nicht“ abgelehnt.
- `--restricted` und `--no-chrome` zu entfernen zeigt ein Wort für die Folge.
- Eine freigegebene Autopilot-Entscheidung, die nicht hinausging, nennt ihren Grund neben „braucht dich“ und unter „Hängengeblieben“.

## Prüfung

- [x] `npm run check:push` auf 8937986f4: alles bestanden
- [x] Unit-Tests lokal: 21 446 bestanden, 3 gescheitert (ein echter Fehler, behoben; zwei Zeitüberschreitungen unter Last, allein grün). Danach die betroffenen Ordner noch einmal: 7 285 bestanden
- [x] Lint-Regeln: 1 160 bestanden
- [x] `npm run quality:change -- --base 0a9df5e24`: kein neuer Befund
- [x] `CI grün` auf 8937986f4: [Lauf 51422134875](https://github.com/MichaelKayos/Minimap/actions/runs/51422134875)
- [ ] `node tests/e2e/run.mjs --affected`: nicht lokal gelaufen; die betroffenen Specs liefen in der CI unter Linux
- [x] `DEFINITION_OF_DONE.md` erfüllt; das nicht abgehakte Kriterium von 53 ist nach Entscheidung des Nutzers in 57
- [x] Drei unabhängige Reviews (Korrektheit, Kriterien, Entwurf); ihre Befunde sind behoben oder stehen unter Offen
- [x] In der echten App unter Windows: Claude 2.1.355 und Codex 0.175.0 werden gefunden. Ein unbekanntes Flag im Terminal von Claude endet mit „Flag unbekannt“, ohne dass Claude startet. Zusatzargumente mit Anführungszeichen überstehen zweimaliges Speichern.

## Von Hand prüfen

In Ticket 64 gesammelt:

- Je ein Chat und ein Terminal mit Claude und Codex, mit echter Antwort
- Terminal von Codex unter Windows: Farben und Links (die Umgebung hat sich geändert)
- Antigravity mit echtem `agy`: Turn, Abbruch, `agy.cmd`
- macOS: Start aus Finder, Claude nach der App installiert, Claude als Alias
- Autopilot: der Grund neben „braucht dich“
- Aus #315: Vergleich mit den Clickdummys (10, 25, 31, 38), Impeccable-Kritik (40, 41)

## Offen

Unter `.scratch/cli-aufrufe/issues/`:

- 57: Grund einer nicht gesendeten Autopilot-Rückfrage zeigen (hängt an `erweiterungen/40`)
- 58: leerer Codex-Chat nach dem Wiederöffnen, vermuteter Fehler
- 59: ein Ablauf für die Bestätigung von „Ohne Rückfragen“
- 60: `cli-calls.json` bei gleichzeitigem Schreiben zweier Prozesse
- 61: Zusatzvariablen neben einem Alias der Login-Shell
- 62: Reste der Anbietertabelle
- 63: Entscheidung zu eigenen Servern in der Quota-Abfrage
- 64: echte CLIs und macOS von Hand prüfen

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Kommentare
