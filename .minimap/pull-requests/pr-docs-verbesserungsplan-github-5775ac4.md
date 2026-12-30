---
schema_version: 3
id: "pr-docs-verbesserungsplan-github-5775ac4"
title: "Verbesserungsplan aus den GitHub-Issues"
stage: "refinement"
assignees:
  - "Luis85"
collaborators: []
claim:
  status: "claimed"
  since: "2026-12-30T21:42:30.745Z"
blocked_by: []
arbeitsstand: null
branch: "docs/verbesserungsplan-github-issues"
base: "main"
worktree: ".claude/worktrees/docs-verbesserungsplan-github-issues"
created_at: "2026-12-30T21:42:30.745Z"
updated_at: "2026-12-30T21:42:30.745Z"
github: null
---

# Verbesserungsplan aus den GitHub-Issues

`pr-docs-verbesserungsplan-github-5775ac4` · noch nicht auf GitHub · Stufe: refinement

## Worum es geht

**Was:** Ein Plan, welche gemeldeten Fehler wir in welcher Reihenfolge angehen. Er entstand aus einer Durchsicht aller 30 offenen Issues; 20 davon waren erledigt und sind geschlossen.

**Nutzen:** Wer in die Issues schaut, sieht nur noch, was wirklich zu tun ist. Die Fälle, die Nutzer treffen können, stehen vorn.

**Outcome:** Annahme: Drei geplante Nachtläufe hintereinander sind grün, und kein Issue bleibt ohne laufende Arbeit offen.

**Vorhaben:** neben der Roadmap

## Tickets

Plan: `.scratch/testarchitektur/specs/verbesserungsplan-github-issues.md`

Dieser Pull Request sammelt die Arbeit. Erst mergen, wenn die Pakete gebaut sind: Der Merge schließt die Issues in dieser Liste. Fällt eines heraus, vorher seine Zeile entfernen.

1. Kern ohne Fenster endet unter macOS nicht wie erwartet · Ticket fehlt noch
   - Closes #420
   - Closes #421
   - Closes #422
2. Datei-Explorer zeigt ein leeres Panel · Ticket fehlt noch
   - Closes #104
3. Rauchtest im Browser reißt seine Zeitgrenze · Ticket fehlt noch
   - Closes #316
4. Socket-Fehler des ConPTY-Helfers · `.scratch/testarchitektur/issues/90-conpty-helfer-verschluckt-socket-fehler.md` · offen, zum Bau frei
   - Closes #299
5. „Ticket prüfen“ wackelt unter macOS · `.scratch/testarchitektur/issues/87-ticket-pruefen-wackelt-unter-macos.md` · offen
   - Closes #382
6. Mutationstests scheitern an einem Größentest · Ticket fehlt noch
   - Closes #411
7. Handyseite unter Windows: behoben, Nachweis im Wochenlauf vom 3.1.2027
   - Closes #397

## Von Hand prüfen

- Stimmt die Reihenfolge der Pakete?

## Offen

- #374 „Bugfix Session template“ hat keinen Text; MichaelKayos müsste sagen, welcher Fehler gemeint ist. Noch nicht eingeplant.
- Zwei Vorschläge brauchen eine Entscheidung: grüne Fälle schließen ihr Issue selbst (A8), und Clickdummys lösen die Probe „Entfernen“ im Pull Request aus (A9).
- Für die Pakete 1, 2, 3 und 6 fehlen noch Tickets.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Neuer Plan im Bereich `testarchitektur`, verlinkt in dessen `spec.md`; kein Code.
- Der Plan trennt je Paket, was belegt und was nur vermutet ist.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] `npm run check:push`: bestanden, oxlint lokal übersprungen
- [ ] `Entwurf grün` auf dem letzten Commit

</details>

## Kommentare
