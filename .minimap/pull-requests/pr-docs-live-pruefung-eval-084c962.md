---
schema_version: 3
id: "pr-docs-live-pruefung-eval-084c962"
title: "Live-Prüfung: Was der Befehl eval annimmt"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-24T03:31:42.961Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "docs/live-pruefung-eval"
base: "main"
worktree: null
created_at: "2026-12-24T03:31:42.961Z"
updated_at: "2026-12-24T10:26:26.667Z"
github:
  number: 349
  url: "https://github.com/MichaelKayos/Minimap/pull/349"
  node_id: "PR_kwDOWAAyNc8AAAABZrzC6A"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "4f52de56f942eaca303d0ac95a97962fb05e0d1e"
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
    passing: 12
    failing: 0
    pending: 0
    skipped: 20
    failing_names: []
  additions: 101
  deletions: 0
  changed_files: 2
  commits: 4
  comments: 1
  closing_issues: []
  created_at: "2026-12-24T03:32:02Z"
  updated_at: "2026-12-24T10:26:24Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-24T10:26:26.667Z"
---

# Live-Prüfung: Was der Befehl eval annimmt

`pr-docs-live-pruefung-eval-084c962` · [#349](https://github.com/MichaelKayos/Minimap/pull/349) · Stufe: in-review

## Worum es geht

`docs/howto/live-pruefung.md` zeigt `npm run live -- eval "…"`, sagt aber nicht, was der Befehl annimmt. Wer dort `await` oder mehrere Anweisungen schreibt, bekommt einen Fehler oder ein leeres Ergebnis. Die Anleitung soll es in höchstens drei Sätzen nennen. Zugleich dient dieser Pull Request als Probelauf der Autopiloten aus [Pull Request 333](https://github.com/MichaelKayos/Minimap/pull/333).

Zu tun:

- In `docs/howto/live-pruefung.md` beim Absatz zu `click`, `fill` und `text` ergänzen, was `eval` annimmt: ob nur ein Ausdruck oder auch mehrere Anweisungen gehen, ob ein Promise abgewartet wird und wie `await` geht. Dazu ein kurzes Beispiel im Fließtext.
- Jede Aussage an `scripts/dev/live.mjs` und am Verhalten von `page.evaluate` mit einem Text belegen, nicht raten.
- Sonst nichts ändern, vor allem nicht `scripts/dev/live.mjs`.

## Tickets

- keine

## Änderungen

- `docs/howto/live-pruefung.md`: ein Absatz zu `eval` mit Beispiel

Belege: `scripts/dev/live.mjs` reicht den Text unverändert an `page.evaluate` und gibt das Ergebnis mit `JSON.stringify` aus. Aufrufe von `live.mjs` gegen ein Chromium mit DevTools-Port (nicht gegen die Dev-App):

| Text | Ausgabe |
| --- | --- |
| `const a = 1; a + 1` | `2` |
| `() => 4` | `undefined` |
| `Promise.resolve(7)` | `7` |
| `await Promise.resolve(7)` | `SyntaxError` |
| Beispiel der Anleitung, über npm in Bash und PowerShell | `0` |

## Prüfung

Geändert sind nur die Anleitung und der Datensatz des Pull Requests; der übrige Code ist gleich `main`. Lokal (Windows) geprüft auf früheren Merges von `main`, der letzte Stand über die CI.

- [x] `npm run check:fast`: im Gesamtlauf unter Last 4 von 566 Tests rot (3 Timeouts, 1 Erwartung in `studio-design-systems.test.ts`); die vier Dateien allein wiederholt sind grün (45 Tests)
- [x] `npm run check:push`: bestanden
- [ ] `node tests/e2e/run.mjs --affected=origin/main` (Kern, da keine Spec-Datei betroffen ist): 32 von 34 bestanden, siehe „Offen“
- [x] `npm run quality:change`: ausgelassen, weder Code noch Konfiguration geändert
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unten begründet

## Von Hand prüfen

- nichts

## Offen

- Lokaler E2E-Kern unter Windows: `ordner-oeffnen` scheiterte einmal (`spawn claude ENOENT` im Protokoll) und ist allein grün. `datei-ansehen` („Ganze Vorschau kopieren“) bleibt auch allein rot, die Zwischenablage ist leer. Beides lief auf Code, der bis auf diese Anleitung und den Datensatz mit `main` (`a559c8c25`) identisch ist, kommt also nicht aus diesem Pull Request. Die Ursache ist nicht untersucht.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-docs-live-pruefung-eval-084c962 -->

## Kommentare

## Kommentare auf GitHub

- 2026-12-24 · Luis85 · **Unabhängige Prüfung von `a6e233abf`: zurück in den Entwurf.** Der Text der Anleitung stimmt. Offen sind zwei verletzte ([Link](https://github.com/MichaelKayos/Minimap/pull/349#issuecomment-8024202832))
