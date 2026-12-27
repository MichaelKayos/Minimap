---
stage: verify
---

# 13: Session mit Epic verknüpfen

**What to build:** Eine Session, die „Neue Session in diesem Epic“ startet, wird mit ihrem Epic verknüpft, damit ihre Kosten im Epic zählen statt unter „Ohne Ticket“.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Verknüpfung bleibt lokal beim Nutzer: eine Datei `epic-sessions.json` im Benutzerdatenordner, wie `started-from.json` und `automatic-sessions.json` (über den Port `AppData`), versioniert und atomar geschrieben. Sie hält je Umgebung (Pfad des Ordners) und Epic-ID die Session-IDs. Nichts davon landet im Repo: weder in `.minimap/workflow.json` noch in einer `spec.md`.
- [x] Das Format ist in `docs/agents/issue-tracker.md` beschrieben, als Datei des Benutzerdatenordners, nicht als Teil von `workflow.json`.
- [x] „Neue Session in diesem Epic“ schreibt die ID der neuen Session dorthin, sobald sie bekannt ist. Andere Wege, eine Session mit einem Epic zu verknüpfen, gibt es vorerst nicht.
- [x] Der Sessions-Reiter bleibt ohne Epics (workflow-board, Entscheidung 14); die Verknüpfung dient nur den Kosten und dem Board.
- [x] Ein Epic, das gelöscht wird, gibt seine Sessions an „Ohne Ticket“ zurück. Unbekannte Session-IDs schaden nicht.
- [x] Gelesen wird mit einem Valibot-Schema; eine ungültige Liste fällt auf leer zurück. Unit-Tests für Lesen, Schreiben und den Start aus dem Epic.

## Comments

- 2026-12-19: Gebaut in Welle 1 (implement-feature), Commits `50ec33360`, `f2c2f5c0d`, `40e4c03cc` auf `worktree-kosten-felder`. Prüfung am Ende.

- 2026-12-19: Triage für den Bau (implement-feature, PR #118): bereit. Anknüpfung: `SessionLink` (`src/renderer/src/sessions/dialog-preset.ts`) bekommt eine Art für Epics, geschrieben in `completeStart` (`src/renderer/src/stores/new-session.ts`), wie der Ticket-Link.

- 2026-12-18: Entschieden vom Nutzer: Kosten sollen auch je Epic zählen, einschließlich der Sessions, die aus einem Epic starten. Bisher hängen diese an nichts (workflow-board/57).
- 2026-12-18: Entschieden vom Nutzer: Die Liste bleibt lokal beim Nutzer, nicht in `.minimap/workflow.json` (geteilte Datei, Konflikte in Git, persönliche Session-IDs im Repo). Ablage im Benutzerdatenordner nach dem Muster von `started-from.json`. Folge: Andere sehen die Verknüpfung erst über die Momentaufnahme (Ticket 09).

- 2026-12-19: Fertig gebaut (implement-feature). CI grün: Lauf [50486303561](https://github.com/MichaelKayos/Minimap/actions/runs/50486303561) auf `0017f429c`. Nach dem Review: `epic-sessions.json` wird über `readChecked` gelesen statt mit Wurf und catch (`e72611e8c`); Ordner unter Windows ohne Groß und Klein verglichen (`853163f59`, `bd696b56f`); das Ticket heißt 13 statt doppelt 11 (`cb359cfd3`). Von Hand prüfen: „Neue Session in diesem Epic“ starten und die Session unter dem Epic auf der Kostenseite sehen; Windows-Pfad mit anderer Schreibweise.
- 2026-12-19, Review: abnehmen — `epic-sessions.json` liegt versioniert im Benutzerdatenordner, nur „Neue Session in diesem Epic“ schreibt nach gelungenem Start hinein, gelöschte Epics und ungültige Einträge fallen beim Lesen weg, Windows-Schreibweisen werden zusammengeführt, und Lesen, Schreiben und Start aus dem Epic sind durch Unit-Tests belegt (alle grün).
