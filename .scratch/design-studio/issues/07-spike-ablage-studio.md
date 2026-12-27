# 07: SP-05: `.minimap/studio/` bei Konflikten und Worktrees

**What to build:** Das Dateiformat aus Q14 gegen gleichzeitige Änderungen, zwei Fenster, externen Editor, Git-Merge und Worktrees prüfen.

**Type:** research

**Status:** resolved

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md); Konzept §9, §12 SP-05, ADR-B05; Q6, Q14.

## Abnahmekriterien

- [x] Beispieldateien für Prototyp, Rückmeldung und Auftrag mit Schema-Version.
- [ ] Zwei Fenster und ein externer Editor ändern dieselbe Rückmeldung: kein stiller Verlust.
- [x] Verhalten in einem Worktree festgelegt (welche `.minimap/studio/` gilt).
- [x] Unbekannte Schema-Version wird gelesen, nicht geschrieben.
- [x] Eingecheckte Dateien enthalten keine Session-, Lauf- oder Konto-IDs (N14).

## Comments

- 2026-12-12: Spike auf Branch `spike/design-studio-07`, Bericht [07-ablage-studio.md](../research/spikes/07-ablage-studio.md), Beispieldateien unter `fixtures/design-studio/` (`studio/`, `newer/`, `broken/`, `edge/`, `cases.json`). Ergebnisse: Layout und IDs (Spec S7), Worktree-Regel (S8), Zustellstand lokal (S5).
- Kriterium 2 bleibt offen: Zwei Fenster nie Verlust (200/200), externer Editor mit `update` nicht erfüllt (20 ungesehen überschriebene Stände bei 209 Schreibvorgängen unter Dauerlast, Fenster 2,2 ms Median, p95 4,4 ms, etwa 1 : 7.500 im menschlichen Takt). Nach Spec S2 vorerst angenommen; `claimReplace` ist [reliability/13](../../kern-und-ports/issues/09-claim-replace-im-datei-port.md). macOS und Linux nicht gemessen. Die Anzeige „Von außen geändert“ und das Sammelfenster des Wächters sind Entwurf, nicht gelaufen. Der Spike-Code bleibt auf dem Branch.
