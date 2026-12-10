---
references:
  - .scratch/technik/issues/152-zeitlimits-unter-last.md
---

# 174: E2E „sucht Sessions … Esc“ hängt von der Reihenfolge ab

**What to build:** Den E2E-Fall „sucht Sessions … Esc“ in `tests/e2e/fake/22-session-baum.e2e.mjs` so machen, dass er unabhängig davon besteht, welche Datei vorher lief.

**Type:** task

**Status:** needs-triage

## Ausgangslage

- Mit `MINIMAP_E2E_GREP="Esc"` schlägt der Fall fehl, wenn er nach `fake/18-datei-suchen` läuft. Einzeln und im kompletten Lauf ist er grün. Beobachtet in app-rahmen/41; dort auch auf dem Stand vor 41 nachgeprüft, also nicht von 41 verursacht.
- Dasselbe Muster gab es bei app-rahmen/34 („Esc schließt nur die Rückfrage zum Beenden“): Der Fall wartete auf einen Zustand, den es nur in einem kurzen Zeitfenster gab; im kompletten Lauf traf er es zufällig. Behoben mit der Bedingung, die auch die App nutzt (Commit `1eae9314`).

## Kriterien

- [ ] Ursache gefunden und im Ticket beschrieben (Test oder App).
- [ ] Der Fall besteht einzeln, mit `MINIMAP_E2E_GREP="Esc"` und im kompletten Lauf, je dreimal.
- [ ] `npm run check` grün.
