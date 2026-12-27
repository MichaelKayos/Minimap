---
schema_version: 3
id: "pr-claude-mehrere-konten-b9ebbe-d0c161f"
title: "Mehrere Konten: Claude-Konten nebeneinander, Codex-Konto und Limits"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-23T09:50:38.068Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "claude/mehrere-konten-b9ebbe"
base: "main"
worktree: ".claude/worktrees/claude-mehrere-konten-b9ebbe"
created_at: "2026-12-20T06:22:10Z"
updated_at: "2026-12-24T07:15:08.818Z"
github:
  number: 267
  url: "https://github.com/MichaelKayos/Minimap/pull/267"
  node_id: "PR_kwDOWAAyNc8AAAABYZ8Meg"
  state: "open"
  draft: false
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "9f9dceb291c30ca88d4fa45ad36923f058f5a6bd"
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
    passing: 33
    failing: 0
    pending: 1
    skipped: 8
    failing_names: []
  additions: 18794
  deletions: 1328
  changed_files: 541
  commits: 100
  comments: 0
  closing_issues: []
  created_at: "2026-12-20T06:22:10Z"
  updated_at: "2026-12-24T07:15:08Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-24T07:15:08.818Z"
---

# Mehrere Konten: Claude-Konten nebeneinander, Codex-Konto und Limits

`pr-claude-mehrere-konten-b9ebbe-d0c161f` · [#267](https://github.com/MichaelKayos/Minimap/pull/267) · Stufe: in-review

## Worum es geht

Minimap arbeitet mit mehreren Konten, etwa drei Claude-Konten und einem Codex-Konto: einmal hinterlegen, im Terminal der App anmelden, dann je Session oder je Ordner das Konto wählen, auch mehrere gleichzeitig im selben Ordner. Jedes Claude-Konto ist ein eigener Konfigurationsordner. Minimap wechselt nie selbst das Konto, rechnet Kontingente nicht zusammen und lässt die Anmeldedaten beim Anbieter ([ADR 0037](docs/adr/0037-konten-als-eigene-konfigurationsordner.md)). Mit einem einzigen Konto bleibt die Oberfläche wie bisher.

## Tickets

Alle unter `.scratch/mehrere-konten/issues/`.

- 01 Sessions je Konfigurationsordner lesen (Recherche), 05 Clickdummy: erledigt
- 02 Kontenregister, 03 Sessions aller Konten, 04 Start im gewählten Konto, 06 Einstellungen › Konten, 07 An- und Abmelden im Terminal, 08 Kontowahl und Standardkonto, 09 Kontingent je Konto, 11 Codex in der Kontenliste, 14 Kontoname an der Session, 15 Codex-Terminal auf allen Systemen: gebaut, in der Prüfspalte
- 10 Limit erreicht: gebaut, in der Prüfspalte; Kriterium 1 nur für Chats, der Rest ist 17
- 12 Mehrere Codex-Konten: offen, Grilling mit dem Nutzer
- 13 Abnahme mit echten Konten: offen, durch den Nutzer
- 16 Codex-Chat mit der Anmeldung der CLI: offen, wartet auf einen Schalter der Codex-CLI
- 17 Limit an Sessions im Terminal und im Hintergrund: offen, wartet auf eine echte Transkriptzeile

## Änderungen

- Kontenregister `src/main/providers/accounts.ts` und `src/shared/accounts/`, Datei `accounts.json`, Vertrag `api.accounts`; je weiterem Konto eine eigene Instanz (`src/main/app/account-instances.ts`)
- Sessions aller Konten in einer Liste (`src/main/app/account-sessions.ts`); ein nicht lesbares Konto hält die übrigen nicht auf und wird genannt
- Einstellungen › Konten, Kontowahl im Startdialog, Standardkonto für alle Ordner und je Ordner, Kontoname an Kacheln, Chats und im Filter
- Autopilot, Inbox und Workflows starten nur im Standardkonto und warten mit Grund, wenn es abgemeldet, am Limit oder nicht erreichbar ist
- Codex-Terminal unter Windows x64, macOS und Linux ohne Schalter; der Codex-Chat behält seine eigene Anmeldung (D18)
- Geänderte Dateien und Verträge: `docs/breaking-changes.md`. Entscheidungen Q1 bis Q20 und D1 bis D18: `.scratch/mehrere-konten/specs/konten.md`
- Einstiegsbudget um 0,24 % angehoben (Texte in zwei Sprachen, Kontenliste)

## Prüfung

- [ ] `npm run check:fast`: nicht als Ganzes gelaufen (Speicher dieses Rechners); die Teile einzeln, die Typprüfung der Oberfläche auch lokal grün
- [x] `node tests/e2e/run.mjs --affected`: in der CI; die Journey `konto-waehlen` auch lokal
- [x] `npm run quality:change`: lokal auf den Teilen, gemessen in der CI
- [x] `CI grün` auf dem letzten Commit
- [x] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unten begründet: 12, 13, 16 und 17 stehen nicht in der Prüfspalte, sie warten auf den Nutzer oder auf Dritte

Drei unabhängige Prüfungen (Kriterien, Zusammenspiel, Regeln) fanden keinen Datenverlust und kein falsches Konto; ihre schweren Befunde sind behoben, bis auf 17.

## Von Hand prüfen

- Ticket 13: Anmelden im Browser, mehrere echte Konten zugleich, echtes Limit, Codex-Terminal je System, Schlüsselbund unter macOS. Tests bilden das nur nach.

## Offen

- Hängt ein Netzlaufwerk erst nach der Ordnerprüfung, wartet die Sessionliste bis zu 30 s.
- Eine Session, die genau während des Abmeldens startet, verliert ihre Anmeldung.
- Antwortet der Nutzer einer angehaltenen Hintergrund-Session eines abgemeldeten Kontos, bleibt die Antwort liegen, ohne dass Minimap „abgemeldet“ nennt.
- Ältere Versionen der App lesen ein Inbox-Journal mit den neuen Gründen als beschädigt (`docs/breaking-changes.md`).
- Beim Anbieter: Sind mehrere private Claude-Abos derselben Person nur für mehr Kontingent zulässig? Fällt die Anzeige des Abo-Kontingents unter die Klausel zum Agent SDK? Minimap bleibt neutral.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Kommentare

- 2026-12-23 · Luis85 · Fortgesetzt: in-development, Ticket 03 fertig bauen (Sessions aller Konten), Blocker: keine, Rückmeldung: noch nicht
- 2026-12-23 · Luis85 · `check:fast` nach dem Merge von main (`cbf089ad8`) rot: 31.599 Tests bestanden, einer lief unter Last in die Zeitgrenze und besteht allein; `code-doku.test.ts` und die Typprüfung von `scripts/` scheiterten, weil `typedoc` lokal fehlte; oxlint abgebrochen, allein ohne Befund. Die Typprüfungen von Hauptprozess und Oberfläche brachen lokal wegen des Speichers ab, ihr Ergebnis kommt aus der CI.
- 2026-12-23 · Luis85 · Auftrag: alle offenen Tickets bauen, CI grün, danach mergen. CI auf `3abd3101d` (mit main) grün, auch die beiden Typprüfungen.
- 2026-12-24 · Luis85 · Alle baubaren Tickets gebaut und geprüft, `CI grün` auf `9f9dceb29`; offen bleiben 12, 13, 16 und 17. Merge wie beauftragt.
