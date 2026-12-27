# 10: Eine JSON-Datei mit BOM gilt als ungültig

**Früher:** `reliability/07`, davor `technik/99`

**What to build:** `readText` lässt ein BOM am Anfang im Text. `.minimap/workflow.json`, `.minimap/setup.json` und Canvas-Dateien gehen danach ohne Entfernen an `JSON.parse` und gelten als ungültig, wenn ein Editor sie mit BOM gespeichert hat.

**Type:** bug

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 3.6. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 0.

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

- [x] Ein Test je Stelle stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 3.6.
- 2026-12-08, 07 (Umsetzung auf `fund/technik-99`):
  - Tests zuerst, vor der Behebung rot: `tests/unit/main/workflow/workflow.test.ts` (`.minimap/workflow.json` mit BOM wird gelesen), `tests/unit/main/setup/setup.test.ts` (`setup.json` mit BOM und `version: 2` gilt als neuer), `tests/unit/shared/canvas/parse.test.ts` (Canvas mit BOM). Die BOM-Fixture in `src/shared/fixtures/text-shape.json` (`BOM vor JSON`) prüft `stripBom` direkt; sie war schon vor der Behebung grün, weil das Hilfsmittel stimmte und nur die Aufrufer es nicht nutzten.
  - Behebung: `stripBom` vor `JSON.parse` in `src/main/workflow/repo-config.ts`, `src/main/setup/setup.ts` (`setupState`) und `src/shared/canvas/parse.ts`. `readText` bleibt unverändert, das BOM bleibt im Text (wie `editorShape` und `markdownShape` es verlangen).
  - Abweichung vom Soll: "Beim Zurückschreiben bleibt das BOM erhalten, wo die Datei eines hatte" ist nicht umgesetzt. Der Entwurf nennt es nicht, und die Abnahmekriterien auch nicht. Die Schreibwege (`repoConfigText` in `writeRepoConfig`, die Canvas-Serialisierung und das Schreiben der Einrichtung) erzeugen weiterhin Text ohne BOM. Ein Zurückschreiben einer Datei mit BOM entfernt die Marke also. Vorher war das gleiche Zurückschreiben nicht möglich, weil die Datei als ungültig galt. Das braucht eine eigene Entscheidung (Schreibwege, `canvas/serialize`, `setupShape`).
  - Nicht verifiziert: Schritt 2 der Schritte zum Nachstellen (das Board öffnen und die Meldung "unlesbar" nicht mehr sehen) braucht die gestartete App. Hier nicht gelaufen, deshalb unangehakt.
  - Gefunden, nicht geändert (außerhalb des Entwurfs): `JSON.parse` ohne `stripBom` liest weiterhin `src/main/adapters/claude-data/settings.ts:25` (Claude-Code-Einstellungen, von Hand oder von Claude Code mit BOM gespeichert möglich), `src/main/adapters/app-data/json-file.ts:27` (App-Einstellungen; die App schreibt ohne BOM) und `src/shared/workflow/markdown.ts` (Werte, kein Dateitext).
  - `npm run check` (Linux): grün, Exit 0, 413 Testdateien, 4371 Tests bestanden. Der Lauf meldet bei fallow eine Zeile "Failed: health (69 above threshold)"; laut Skript ist dieser Schritt nur berichtend und lässt den Lauf nicht scheitern. Nicht geprüft: Windows, macOS, E2E und die gestartete App.
- 2026-12-08, Review: Die Tests je Stelle (Workflow, Einrichtung, Canvas) und `npm run check` stimmen, der Diff bleibt im Rahmen (keine gelockerten Tests, keine neuen Unterdrückungen). Offen bleibt das Kriterium "Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf": Es braucht die gestartete App (Board mit `.minimap/workflow.json` mit BOM öffnen, keine Meldung "unlesbar"). Status bleibt, Stufe bleibt. Hinweis: Das Erhalten des BOM beim Zurückschreiben ("Was passieren sollte") ist nicht umgesetzt und steht in keinem Kriterium; dafür ein eigenes Ticket anlegen.
