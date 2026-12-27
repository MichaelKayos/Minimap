---
stage: verify
---

# 09: Pull bei Divergenz und Konflikte

**What to build:** Lässt sich beim Pull nicht vorspulen, wählt der Nutzer „Mergen“, „Rebasen“ oder „Abbrechen“; entstehen Konflikte, zeigt die Leiste sie und bietet Abbrechen, „Mit Claude lösen“ und Fortsetzen.

**Type:** task

**Blocked by:** 08

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Bei auseinandergelaufenen Branches fragt Minimap „Mergen“, „Rebasen“ oder „Abbrechen“, nur gegen den Upstream des aktuellen Branches (I8).
- [x] Bei Konflikten steht „Merge läuft – n Konflikte“ bzw. „Rebase läuft – n Konflikte“ mit den Dateien (I9).
- [x] „Abbrechen“ führt nach Rückfrage `merge --abort` bzw. `rebase --abort` aus.
- [x] „Mit Claude lösen“ startet eine Session im Hauptordner mit Auftrag und den Dateien mit Konflikt.
- [x] „Fortsetzen“ ist erst aktiv, wenn keine Konflikte mehr offen sind.
- [x] Anordnung nach I23: Gruppe „Konflikte“ unter „Änderungen“, ＋ an einer Datei merkt sie als gelöst vor; „Abbrechen“, „Mit Claude lösen“ und „Fortsetzen“ stehen statt des Commit-Felds unten in der Leiste, beim Merge mit der Nachricht des Merge-Commits.

Entscheidungen in [`../spec.md`](../spec.md).

## Comments
- 2026-12-13 (Orchestrator): gebaut in Welle 5 (`73da02eb4`, `3a0098bf5`), Prüfung am Ende.
- 2026-12-13 (Orchestrator): Gesamtprüfung grün (`npm run check`, `npm run quality:change -- --base f73fc47f2`: 0 Befunde; Review-Fix `5ee57ba6d`: reaktive `ahead`/`behind`-Zahlen, Stage-Fehler im Dock). Hinweis: Beim Merge zeigt das Dock die vorbereitete Merge-Nachricht lesend (Git `merge --continue` nutzt `MERGE_MSG`). Verschoben nach `verify`.
