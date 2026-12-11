# 07: SP-05: `.minimap/studio/` bei Konflikten und Worktrees

**What to build:** Das Dateiformat aus Q14 gegen gleichzeitige Änderungen, zwei Fenster, externen Editor, Git-Merge und Worktrees prüfen.

**Type:** research

**Status:** needs-triage

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md); Konzept §9, §12 SP-05, ADR-B05; Q6, Q14.

## Abnahmekriterien

- [ ] Beispieldateien für Prototyp, Rückmeldung und Auftrag mit Schema-Version.
- [ ] Zwei Fenster und ein externer Editor ändern dieselbe Rückmeldung: kein stiller Verlust.
- [ ] Verhalten in einem Worktree festgelegt (welche `.minimap/studio/` gilt).
- [ ] Unbekannte Schema-Version wird gelesen, nicht geschrieben.
- [ ] Eingecheckte Dateien enthalten keine Session-, Lauf- oder Konto-IDs (N14).

## Comments
