# 19: Blick als Bild: zeigt Claude Code das Bild aus der Antwort?

**What to build:** Messen und festhalten, ob Claude Code das Bild aus dem Ergebnis von `view_capture` zeigt (Codex ist gemessen); abgespalten aus Ticket 09 (Kriterium 7).

**Type:** task

**Status:** ready-for-human

## Abnahmekriterien

- [ ] Gemessen und festgehalten: Zeigen Claude Code und Codex das Bild aus der Antwort, und wie zählt Codex es gegen `output_token_limit`?
  - Prüfung: critical · Live mit beiden Clients, Bestätigung des Nutzers · manual

## Comments

- 2026-12-22 (Aufteilung, Orchestrator): Abgespalten aus [09](09-werkzeug-blick.md), Kriterium 7. Codex 0.175.0 ist gemessen (`.scratch/agenten-zugriff/research/codex-messung/ergebnis.md`, Treiber `drive.mjs` und `server.mjs` daneben): Das Bild aus dem Ergebnis kommt beim Modell an und wird richtig beschrieben; 64×64 kostet etwa +225, 1568×980 etwa +2100 Eingabe-Tokens, nichts abgeschnitten. Offen: Claude Code (ob es das Bild aus dem Ergebnis zeigt, ob und wie es gegen sein Limit zählt) und die Bestätigung des Nutzers. Von Hand: Blick mit Claude Code abrufen (`view_capture`), prüfen, ob das Bild ankommt, und das Ergebnis in `research/codex-messung/ergebnis.md` oder einer Datei daneben festhalten.
