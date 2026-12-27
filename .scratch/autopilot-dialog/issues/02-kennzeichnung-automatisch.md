---
stage: verify
---

# 02: Kennzeichnung „automatisch“

**Früher:** `always-on-agents/06`

**What to build:** Sessions, die der Wächter gestartet hat, tragen auf Karte, Kopfzeile und im Session-Baum den Zusatz „automatisch“ an der Herkunft.

**Type:** task

**Blocked by:** 01, always-on-agents/03

**Status:** ready-for-agent

Plan: [spec.md](../../always-on-agents/spec.md), Q17, Q18.

## Abnahmekriterien

- [x] Minimap merkt sich lokal die IDs der Sessions, die der Wächter gestartet hat.
- [x] Herkunft als „CLI · Hintergrund · automatisch“ in Deutsch und Englisch, Text aus dem Katalog (Q17); in der Kopfzeile im Worktree nur „automatisch“ (Q40).
- [x] Sonst verhalten sich diese Sessions wie jede andere; keine neue Benachrichtigung (Q18).
- [x] Unit-Tests für die Zuordnung; e2e für eine automatisch gestartete Session im Raster.

## Comments

**2026-12-11:** gebaut in Welle 2 auf `feature/always-on-agents` (Commits `5547a1b1`, `d88a6dab`, `b206e352`), Prüfung am Ende.

**2026-12-11, Prüfung am Ende (implement-feature):** auf `feature/always-on-agents` `npm run check` grün (668 Dateien, 8079 Tests, Coverage, Build, Budget, quality); `npm run quality:change -- --base 3a6a769d` ohne neue Befunde; Fake-E2E 182 bestanden, die zwei roten Fälle (14 Anordnung, 15 Tastatur) zählten den neuen Knopf „Autopilot“ nicht mit, angepasst und einzeln grün. Reviews (Spec, Integration, Standards) ohne P0, alle P1 behoben; Verbesserungs- und Polierdurchgang gemacht. Von Hand prüfen: Autopilot in der echten App einschalten, ein Ticket aus Ready bis in die Prüfspalte laufen lassen, Vertrauensabfrage von Claude im neuen Worktree-Ordner beobachten. Offen: In der Kopfzeile steht im Worktree nur „automatisch“, weil die Kopfzeile dort die Herkunft ausblendet (Entscheidung beim Nutzer).

**2026-12-11:** Q40 entschieden: Kopfzeile im Worktree zeigt nur „automatisch“; Kriterium angepasst und erfüllt.
