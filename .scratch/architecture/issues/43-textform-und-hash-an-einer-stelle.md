---
stage: verify
---
# 43: Textform und Hash an einer Stelle; `setup/plan` nach `src/shared`

**Früher:** `technik/77`

**What to build:** Zeilenenden, BOM und Hash sind dreimal verschieden gebaut. Ein Modul `src/shared/text-shape.ts` enthält die drei Regeln als benannte Varianten, ohne das Verhalten zu ändern. `setup/plan.ts` bekommt den Hash hineingereicht und zieht danach nach `src/shared`.

**Type:** task

**Blocked by:** 23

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

- [x] Fixtures mit gemischten Zeilenenden, einzelnem CR und BOM; je Variante das erwartete Ergebnis. Verhalten unverändert.
- [x] Test: Der Hash einer bekannten Datei in `setup.json` ist derselbe wie vor der Änderung.
- [x] `plan.ts` liegt unter `src/shared` und importiert keinen Node-Kern.
- [x] `npm run check` grün.

## Comments

2026-12-08, umgesetzt:

- `src/shared/text-shape.ts`: drei Regeln als `editorShape`, `markdownShape`, `setupShape` (je `shapeOf` und `reshape`), dazu `toLf`, `stripBom`, die Typen `Sha1OfBytes` und `Sha256OfText` und `setupHash` für das Format `sha256:<hex>`. Die Hashes selbst rechnet weiter der Hauptprozess (`sha1OfBytes` in `explorer/preview.ts`, `sha256OfText` im Datei-Adapter); beide tragen jetzt den Typ aus `text-shape`.
- Fixtures `src/shared/fixtures/text-shape.json` (12 Fälle: LF, CRLF, gemischt in beiden Reihenfolgen, einzelnes CR, CR vor CRLF, ohne Zeilenende, leer, BOM mit LF und CRLF, Bearbeitung mit CRLF und einzelnem CR). Die erwarteten Werte sind aus den Regeln vor der Änderung nachgerechnet, nicht aus dem neuen Modul.
- `setup/plan.ts` liegt unter `src/shared/setup/plan.ts`, importiert nur `../i18n`, `../text-shape` und `./model`; `planContent` bekommt `hash` als Parameter, `setup.ts` reicht `setupHash(sha256OfText)` hinein. `hashText` gibt es nicht mehr; der Test in `plan.test.ts` (mit umgezogen) nutzt ein Test-Kennzeichen.
- Hash in `setup.json`: `setup.test.ts` vergleicht das Kennzeichen von `CLAUDE.md` (`@AGENTS.md\n`) und eines Textes mit CRLF und Umlauten mit festen Werten, die vor der Änderung mit `createHash` gerechnet wurden.
- `explorer/save.ts`: `encodeLike` erkennt das BOM jetzt am dekodierten Text (`TextDecoder` mit `ignoreBOM`) statt an den drei Bytes; das ist dieselbe Bedingung. `lineEndingOf` bleibt als Export für die vorhandenen Tests.
- Dateien außerhalb der Liste: `src/main/explorer/preview.ts` und `src/main/adapters/node-files/text-files.ts` (nur der Typ an `sha1OfBytes` und `sha256OfText`), `src/main/setup/setup.test.ts`.

