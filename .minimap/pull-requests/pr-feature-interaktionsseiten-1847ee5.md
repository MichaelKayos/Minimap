---
schema_version: 3
id: "pr-feature-interaktionsseiten-1847ee5"
title: "Interaktionsseiten: Antworten erreichen die Session auch ohne offenes Warten"
stage: "ideation"
assignees:
  - "Luis85"
collaborators: []
claim:
  status: "claimed"
  since: "2026-12-23T17:36:49.396Z"
blocked_by: []
arbeitsstand: null
branch: "feature/interaktionsseiten-antworten-zustellen"
base: "main"
worktree: ".claude/worktrees/feature-interaktionsseiten-antworten-zustellen"
created_at: "2026-12-23T17:36:49.396Z"
updated_at: "2026-12-23T17:36:49.396Z"
github: null
---

# Interaktionsseiten: Antworten erreichen die Session auch ohne offenes Warten

`pr-feature-interaktionsseiten-1847ee5` · noch nicht auf GitHub · Stufe: ideation

## Worum es geht

Wer auf einer Interaktionsseite antwortet, erreicht den Agenten heute nur, solange dieser mit `wait_for_response` wartet oder die Antwort später selbst abholt. Sonst bleibt die Zustellung ausstehend. Der Port `InteractionReach` für aktive Zustellung und erlaubte neue Läufe ist vorgesehen, die App verdrahtet ihn aber mit `NO_REACH`.

Dieses Inkrement soll den Port anschließen: Eine Antwort startet einen neuen Lauf der Session, wenn die Erlaubnis dafür vorliegt und kein anderer Lauf schreibt. Ohne Erlaubnis bleibt sie wie bisher sichtbar ausstehend (Q28).

## Tickets

Noch keine eigenen Tickets, sie entstehen nach dem Entwurf. Grundlage:

- `.scratch/agent-driven-interactions/issues/08-zustellung.md` (Nachprüfen)
- `.scratch/agent-driven-interactions/issues/10-rechte.md` (Nachprüfen)

## Änderungen

Noch kein Code. Voraussichtlich betroffen:

- `src/main/ports/interaction-reach.ts`: der Port und `NO_REACH`
- `src/main/ipc/plugins/interactions/parts.ts`: die Verdrahtung
- `src/main/interaction-mcp/delivery-resume.ts`: nimmt ausstehende Zustellungen wieder auf

## Prüfung

- [ ] `npm run check:fast`
- [ ] `node tests/e2e/run.mjs --affected`
- [ ] `npm run quality:change`
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unten begründet

## Von Hand prüfen

-

## Offen

- Wie wird die Erlaubnis für einen neuen Lauf erteilt, wie lange gilt sie, und wie wird sie widerrufen?
- Gilt das nur für native Sessions oder auch für Sessions im Terminal?
- Kann ein Anbieter eine Antwort in einen laufenden Auftrag geben (`push`)?

## Kommentare
