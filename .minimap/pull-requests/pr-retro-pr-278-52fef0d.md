---
schema_version: 3
id: "pr-retro-pr-278-52fef0d"
title: "Retro zu PR #278: Verbesserungen an Werkzeug, Prozess und Sandbox-Projekt"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-23T07:13:35.035Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "retro/pr-278"
base: "main"
worktree: ".claude/worktrees/retro-pr-278"
created_at: "2026-12-23T07:13:35.035Z"
updated_at: "2026-12-23T16:04:44.287Z"
github:
  number: 332
  url: "https://github.com/MichaelKayos/Minimap/pull/332"
  node_id: "PR_kwDOWAAyNc8AAAABZWY5mw"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-review"
  milestone: null
  head_sha: "d2abd307e514ec73cba77f140c45547d8c3d4c60"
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
    passing: 28
    failing: 0
    pending: 0
    skipped: 11
    failing_names: []
  additions: 3503
  deletions: 409
  changed_files: 132
  commits: 56
  comments: 0
  closing_issues: []
  created_at: "2026-12-23T07:14:21Z"
  updated_at: "2026-12-23T16:04:42Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-23T16:04:44.287Z"
---

# Retro zu PR #278: Verbesserungen an Werkzeug, Prozess und Sandbox-Projekt

`pr-retro-pr-278-52fef0d` · [#332](https://github.com/MichaelKayos/Minimap/pull/332) · Stufe: in-review

## Worum es geht

Die Retro zu [PR #278](https://github.com/MichaelKayos/Minimap/pull/278) (Sandbox-Projekt) und zehn ihrer elf Verbesserungen. In der App: Nach einem Absturz beim Löschen geht nichts Gespeichertes verloren, die Karte nennt den Grund, warum eine Sandbox nicht gelöscht wurde, und die Rückfrage beim Löschen steht sofort da. In der Entwicklung: `npm run check:push` meldet vor dem Push, was sonst erst die CI fand, und die E2E-Tests überstehen einen hängenden App-Start.

## Tickets

- `.scratch/infrastructure/issues/31-pruefung-vor-dem-push.md`: Nachprüfen
- `.scratch/infrastructure/issues/32-welle-erst-nach-gruen-pushen.md`: Nachprüfen
- `.scratch/infrastructure/issues/33-main-je-welle-holen.md`: Nachprüfen
- `.scratch/infrastructure/issues/34-adr-nummern-eindeutig.md`: Nachprüfen
- `.scratch/infrastructure/issues/35-grosse-tickets-schneiden.md`: Nachprüfen
- `.scratch/sandbox-projekt/issues/10-absturz-beim-loeschen.md`: Nachprüfen
- `.scratch/sandbox-projekt/issues/11-grund-an-der-karte.md`: Nachprüfen
- `.scratch/sandbox-projekt/issues/12-schneller-nachsehen.md`: Nachprüfen
- `.scratch/sandbox-projekt/issues/13-handproben.md`: offen, bewusst nicht in diesem Inkrement
- `.scratch/sandbox-projekt/issues/14-politur.md`: Nachprüfen
- `.scratch/testarchitektur/issues/96-app-start-einmal-wiederholen.md`: Nachprüfen

## Änderungen

- **Löschen nach einem Absturz:** `src/main/sandbox/settled.ts`, `remainders.ts`, `delete.ts`. Die Markierung hält fest, ob das Löschen schon feststand; sonst zählt der nächste Start neu und legt die Sandbox zurück. Beschrieben in `docs/sandbox-loeschen.md`.
- **Startseite und Dialoge:** Grund an der Karte „Nicht gelöscht“, Rückfrage sofort mit „Wird geprüft …“, gleiche Wörter in Karte, Löschdialog und Beenden, Fokus nach jedem Schließen (`use-start-focus.ts`).
- **`npm run check:push`:** `scripts/quality/check-push.mjs`; Unit-Tests fährt weiter `check:fast`.
- **ADR-Nummern:** `tests/lint/adr-nummern.test.ts`, läuft auch in der Schnellprüfung und damit bei reiner Doku. Regel in `docs/agents/domain.md`.
- **E2E-Gerüst:** `scripts/lib/e2e-start.mjs`, `e2e-profile.mjs`, `tests/e2e/support/`. Ein hängender Start wird einmal wiederholt und immer gemeldet.
- **E2E `workflow-einrichten`:** wartet nach dem Wiederöffnen auf den gemerkten Tab statt auf das Raster, das nur kurz zu sehen ist.
- **Nachtlauf:** `nachtlauf-melden.yml` liest jetzt auch grüne Läufe. Zwei gleiche Eingriffe je Lauf und System werden ein Issue.
- **Skill `implement-feature`:** `main` nach jeder Welle, Push nur mit grüner Prüfung, große Tickets vorher schneiden.
- **Retro:** `docs/retros/pr-claude-sandbox-projekt-9ca4c4-ef5e7c0.md`

## Prüfung

- [x] `npm run check:push`: grün
- [x] E2E lokal unter Windows (Absturz, Sandbox, `workflow-einrichten`): grün
- [x] `npm run quality:change`: kein blockierender Fund, nur Warnungen zur Komplexität
- [x] `CI grün` auf `d2abd307e`, als Entwurf; die volle E2E-Suite und das Paket laufen, sobald der PR bereit ist
- [x] Regeln aus `DEFINITION_OF_DONE.md` erfüllt

## Von Hand prüfen

- App während des Löschens hart beenden und neu starten: Die Sandbox kommt zurück oder ist ganz weg
- Sandbox-Abläufe unter macOS: dort bisher nicht geprüft
- Der erste Nachtlauf nach dem Merge: Die geänderten Workflows liefen auf GitHub noch nicht
- Handproben aus `sandbox-projekt/13`

## Offen

- Einen von Hand geleerten Rest mit Worktrees daneben zeigt die App nirgends an.
- `claude agents` braucht oft länger als die Frist von 4 Sekunden; dann steht „Sessions unbekannt“ da.
- „Stoppen und löschen“ hat nach dem Freigeben keine kurze Klicksperre.
- Einzelne Eingriffe des E2E-Gerüsts werden nicht über mehrere Nächte gezählt.
- Die Befragung aus `pr-retro` steht aus.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-retro-pr-278-52fef0d -->

## Kommentare

- 2026-12-23 · Luis85 · Fortgesetzt: in-development, alle Tickets außer den Handproben (sandbox-projekt/13)
