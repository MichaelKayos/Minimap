# 78: `session-list` nach `src/shared`

**What to build:** Die Zuordnung der Sessions zu einer Umgebung wird rein und zieht nach `src/shared`. Dafür werden der Zwischenspeicher mit seiner Zeitmessung und der Abgleich „gestartet von“ herausgelöst.

**Type:** task

**Blocked by:** 54, 55

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt D1. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `cacheSessionList` (`session-list.ts:33-60`, mit `performance.now`) bleibt im Hauptprozess.
- `matchStarts` und `withStartedFrom` (`sessions/started-from.ts:31-100`, etwa 75 Zeilen) werden rein und ziehen mit; das Lesen und Schreiben über `json-file` bleibt.
- Der Abgleich des Ordners nutzt `cwdMatches` aus Ticket 54 mit der Plattform als Parameter.

## Dateien

- `src/main/sessions/session-list.ts`, `started-from.ts` und ihre Tests
- neue Module unter `src/shared/sessions/`

## Abnahmekriterien

- [ ] Der reine Teil liegt unter `src/shared/sessions/` mit seinen Tests.
- [ ] `npm run quality` meldet keine neuen ungenutzten Exporte.
- [ ] `npm run check` grün.

## Comments
