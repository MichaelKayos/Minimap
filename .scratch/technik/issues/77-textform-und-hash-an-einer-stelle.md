# 77: Textform und Hash an einer Stelle; `setup/plan` nach `src/shared`

**What to build:** Zeilenenden, BOM und Hash sind dreimal verschieden gebaut. Ein Modul `src/shared/text-shape.ts` enthält die drei Regeln als benannte Varianten, ohne das Verhalten zu ändern. `setup/plan.ts` bekommt den Hash hineingereicht und zieht danach nach `src/shared`.

**Type:** task

**Blocked by:** 55

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt D1, neu. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Heute: `explorer/save.ts:17-31` (erstes Zeilenende zählt, auch ein einzelnes CR; BOM bleibt), `shared/workflow/markdown.ts:19-28` (irgendein CRLF heißt CRLF; BOM bleibt), `setup/plan.ts:63-65` (nur CRLF, kein BOM; `setup.ts:92` entfernt das BOM).
- Drei Hash-Schemata: sha1 über die ersten Bytes (`explorer/preview.ts:25`), sha256 über den Text (`canvas-file.ts:14`), `sha256:` mit Präfix (`setup/plan.ts:60`). Sie bleiben, bekommen aber Namen an einer Stelle.
- `setup/plan.ts`: `createHash` wird ein Parameter. Der Wert steht in `setup.json` und muss Byte für Byte gleich bleiben.

## Dateien

- `src/shared/text-shape.ts` (neu, + Test, + Fixtures)
- `src/main/explorer/save.ts`, `src/shared/workflow/markdown.ts`
- `src/main/setup/plan.ts` → `src/shared/setup/plan.ts`, `src/main/setup/setup.ts`

## Abnahmekriterien

- [ ] Fixtures mit gemischten Zeilenenden, einzelnem CR und BOM; je Variante das erwartete Ergebnis. Verhalten unverändert.
- [ ] Test: Der Hash einer bekannten Datei in `setup.json` ist derselbe wie vor der Änderung.
- [ ] `plan.ts` liegt unter `src/shared` und importiert keinen Node-Kern.
- [ ] `npm run check` grün.

## Comments
