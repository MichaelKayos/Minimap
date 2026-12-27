# 05: Ort und Vorbereitung des Starts als eigenes Modul mit Ergebnis

**What to build:** `placeOf`, `prepare` und `placeWithWorktree` aus `new-session.ts` in ein eigenes Modul ziehen und erwartete Ausgänge als Ergebnis mit `failure` und den Nebenwerten liefern statt `Failed` zu werfen und `StartNotes` zu verändern.

**Type:** task

**Status:** needs-triage

## Befund

- `src/main/sessions/new-session.ts` hat 399 von 400 erlaubten Codezeilen; die Datei ist eine der meistgeänderten des Bausteins (39 Commits seit 2026-11-01).
- Ort und Vorbereitung (`placeOf` Zeile 198, `prepare` 252, `placeWithWorktree` 309) werfen `Failed` für erwartete Ausgänge: Abbruch, halb angelegter Worktree, Zustimmung nötig, Vorbereitung gescheitert (Zeilen 211, 223, 228, 230, 274, 278, 280, 325, 329, 333). Nebenwerte (angelegter Worktree, Befehle, Git-Meldung) gehen über das veränderliche `StartNotes` (Zeile 171, angelegt in 475 und 529); `startNewSession` fängt und baut daraus das Ergebnis (Zeile 494, `startFailure` 502).
- Warum es stört: Das Muster „Ergebnisse statt Ausnahmen“ (`docs/architecture.md`, Abschnitt Ergebnisse) gilt hier nicht; der Weg eines Fehlschlags ist nur über Ausnahme und Seitenkanal zu lesen, und der nächste Zusatz am Start sprengt `max-lines`.

## Abnahmekriterien

- [ ] Ort und Vorbereitung stehen in einem eigenen Modul unter `src/main/sessions/`; `new-session.ts` hat deutlich Luft unter 400 Codezeilen.
  - Prüfung: standard · ESLint `max-lines` ohne Befund, Codezeilen der Datei unter 330 · manual
- [ ] Erwartete Ausgänge kommen als Ergebnis zurück; `Failed` bleibt nur für Unmögliches.
  - Prüfung: standard · kein `throw new Failed` mehr in den gezogenen Funktionen · manual
- [ ] Die Nebenwerte (`worktree`, `setup`, `setupOrigins`, `incomplete`, `gitMessage`) erreichen die Oberfläche unverändert.
  - Prüfung: standard · Tests `new-session.worktrees.test.ts`, `new-session.cancel.test.ts` grün und um je einen Fall pro Ausgang ergänzt · manual

## Comments
