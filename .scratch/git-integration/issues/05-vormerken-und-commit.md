---
stage: verify
---

# 05: Vormerken, Commit, Amend

**What to build:** Im Abschnitt „Änderungen“ lassen sich ganze Dateien vormerken und zurücknehmen; darunter ein Feld für die Nachricht mit „Commit“ und „Amend“.

**Type:** task

**Blocked by:** 03, 04, git/06

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Jede Datei unter „Änderungen“ lässt sich vormerken und zurücknehmen, dazu „Alle vormerken“ und „Alle zurücknehmen“; vorgemerkte und nicht vorgemerkte Dateien stehen getrennt.
- [x] „Commit“ ist nur mit Nachricht und vorgemerkten Dateien möglich; danach ist das Feld leer und der Verlauf zeigt den neuen Commit.
- [x] „Amend“ ändert den letzten Commit (Nachricht und vorgemerkte Dateien); ist er schon gepusht, fragt Minimap vorher nach (I10).
- [x] Keine Teile einer Datei vormerken (I10).
- [x] Anordnung nach I17: „Vorgemerkt“ und „Geändert“ getrennt, ＋/− beim Überfahren einer Datei; das Commit-Feld steht fest am unteren Rand der Leiste, „Commit & Push“ und Amend im Pfeil daneben.

Entscheidungen in [`../spec.md`](../spec.md).

## Comments
- 2026-12-13 (Orchestrator): Bau in Welle 3 angefangen und auf Wunsch des Nutzers abgebrochen; ungeprüfter Teilstand auf `wave/gi-05` (47752e78e). Siehe [Übergabe](../handover.md).
- 2026-12-13 (Orchestrator): gebaut in Welle 3 (`47752e78e`, `877b67c55`, `5a5a7f286`), Prüfung am Ende.
- 2026-12-13 (Orchestrator): Gesamtprüfung grün (`npm run check`, `npm run quality:change -- --base f73fc47f2`: 0 Befunde; Review-Fix `5ee57ba6d` für neue Ordner). Verschoben nach `verify`.
