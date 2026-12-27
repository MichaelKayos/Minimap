---
stage: verify
---

# 07: Commit-Nachricht von Claude

**What to build:** Ein Knopf am Commit-Feld lässt den normalen `claude` (`claude -p`) aus dem vorgemerkten Diff eine Nachricht vorschlagen, die im Feld landet und bearbeitbar bleibt.

**Type:** task

**Blocked by:** 05

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Der Knopf ist nur aktiv, wenn Dateien vorgemerkt sind und `claude` gefunden wird; sonst sagt er als Wort, warum nicht.
- [x] Der Vorschlag kommt von `claude -p` ohne eigene API und ohne eigenen Schlüssel; Minimap ändert keine Claude-Konfiguration.
- [x] Während der Vorschlag läuft, steht „Wird vorgeschlagen …“ mit Abbrechen; eine schon geschriebene Nachricht wird nicht ohne Rückfrage überschrieben.

Entscheidungen in [`../spec.md`](../spec.md).

## Comments
- 2026-12-13 (Orchestrator): gebaut in Welle 5 (`8912e4dc9`, `d49ef51ad`), Prüfung am Ende.
- 2026-12-13 (Orchestrator): Gesamtprüfung grün (`npm run check`, `npm run quality:change -- --base f73fc47f2`: 0 Befunde; Review-Fix `5ee57ba6d` für Abbruch bei Fenster-Schließen). Verschoben nach `verify`.
