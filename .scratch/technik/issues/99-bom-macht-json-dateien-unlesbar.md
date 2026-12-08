# 99: Eine JSON-Datei mit BOM gilt als ungültig

**What to build:** `readText` lässt ein BOM am Anfang im Text. `.minimap/workflow.json`, `.minimap/setup.json` und Canvas-Dateien gehen danach ohne Entfernen an `JSON.parse` und gelten als ungültig, wenn ein Editor sie mit BOM gespeichert hat.

**Type:** bug

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.6. Plan: [Fundament](../specs/fundament.md), Welle 0.

## Was passiert

`readText` lässt ein BOM am Anfang im Text. `.minimap/workflow.json`, `.minimap/setup.json` und Canvas-Dateien gehen danach ohne Entfernen an `JSON.parse` und gelten als ungültig, wenn ein Editor sie mit BOM gespeichert hat.

## Was passieren sollte

Eine JSON-Datei mit BOM wird wie eine ohne gelesen. Beim Zurückschreiben bleibt das BOM erhalten, wo die Datei eines hatte.

## Schritte zum Nachstellen

1. `.minimap/workflow.json` mit UTF-8-BOM speichern.
2. Das Board öffnen: Es nutzt die lokale Konfiguration und meldet die Datei als unlesbar.

## Entwurf

- `src/main/adapters/node-files/read.ts:59` dekodiert mit `ignoreBOM: true`, das BOM bleibt also im Text. `JSON.parse` folgt ohne Entfernen in `src/main/workflow/repo-config.ts:32`, `src/main/setup/setup.ts:81` und `src/shared/canvas/parse.ts:73`.
- `stripBom` aus `src/shared/text-shape.ts` vor jedem `JSON.parse` von Dateitext; die Fixtures in `text-shape.json` um je einen Fall mit BOM ergänzen.

## Abnahmekriterien

- [ ] Ein Test je Stelle stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.6.
