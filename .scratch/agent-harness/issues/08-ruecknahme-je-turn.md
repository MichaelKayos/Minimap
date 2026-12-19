# 08: Rücknahme je Turn

**What to build:** Lässt sich ein Turn einer nativen Session samt seinen Dateiänderungen zurücknehmen (B6), und wer ist dafür zuständig: der Composer in native-agent-sessions oder die Prüfung der Änderungen?

**Type:** research

**Status:** needs-triage

[Spec](../spec.md) (H6, Lücke „Steuerung durch den Menschen“) · [B6 der Recherche](../research/freehand/uebernahme.md#übernahme-je-baustein) · [native-agent-sessions](../../native-agent-sessions/spec.md)

## Abnahmekriterien

- [ ] Je Anbieter (Claude, Codex) ist festgehalten, ob der Vertrag Zurückspulen oder Rücknahme eines Turns kennt, mit Quelle.
  - Prüfung: standard · Quellen mit Datum · manual
- [ ] Ein Vorschlag nennt den zuständigen Bereich und ob Dateiänderungen über den Worktree-Diff (ADR 0023) zurückgenommen werden.
  - Prüfung: review · Vorschlag ohne Eingriff in die Schleife (H1) · manual

## Comments
