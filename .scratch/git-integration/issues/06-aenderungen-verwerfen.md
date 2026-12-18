---
stage: verify
---

# 06: Änderungen verwerfen

**What to build:** Änderungen an einer oder allen Dateien im Arbeitsordner lassen sich nach einer Rückfrage verwerfen, die die Dateien nennt.

**Type:** task

**Blocked by:** 05

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Verwerfen erscheint beim Überfahren einer Datei unter „Geändert“ und am Kopf der Gruppe (I17).
- [x] „Verwerfen“ an einer Datei und „Alle verwerfen“ fragen vorher nach und nennen die Dateien (I5); neue, nicht verfolgte Dateien sind in der Rückfrage eigens genannt.
- [x] Arbeiten Sessions im Ordner, nennt die Rückfrage sie zusätzlich (I4).
- [x] Nach dem Verwerfen zeigt „Änderungen“ den neuen Stand.

Entscheidungen in [`../spec.md`](../spec.md).

## Comments
- 2026-12-13 (Orchestrator): gebaut in Welle 4 (`62abe6115`, `ccb09dfb6`), Prüfung am Ende.
- 2026-12-13 (Orchestrator): Gesamtprüfung grün (`npm run check`, `npm run quality:change -- --base f73fc47f2`: 0 Befunde; Review-Fix `5ee57ba6d` für neue Ordner). Verschoben nach `verify`.
