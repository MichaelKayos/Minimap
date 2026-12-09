# 111: Explorer liest und löscht über den Datei-Port

**What to build:** Acht Dateien unter `src/main/explorer/` und `folders.ts` lesen mit `node:fs` am Port vorbei, und `explorer/delete.ts` benennt um und löscht direkt. Sie gehen über den Datei-Port; danach gibt es für Dateien der Umgebung einen Weg.

**Type:** task

**Blocked by:** 109, dateien/25

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.1. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- Betroffen: `explorer/entries.ts`, `file-list.ts`, `preview.ts`, `preview-watch.ts`, `canvas-file.ts`, `open-entry.ts`, `delete.ts`, `watch.ts`, dazu `folders.ts`. Nicht betroffen: `logger.ts`, `diagnostics*.ts`, `menu.ts`, `open-environment.ts` (Dateien der App, nicht der Umgebung).
- Port: `list(environment, folder)`, `stat`, `readBytes(environment, entry, limit)` und `removeEntry(environment, entry)` (mit dem Verhalten von `delete.ts:29-54`: Papierkorb bleibt beim Shell-Host).
- Reste der sieben Auflöse-Varianten entfernen: `entries.ts:23-25`, `preview-watch.ts:27`, `delete.ts:95`, `canvas-file.ts:139`. Es bleiben `resolve` und `checkReference`; ihre verschiedenen Basisregeln (`resolve.ts:29` gegen `:85`) begründen oder angleichen.
- `workflow/write.ts:172,467,550` liest `spec.md` über `join` ohne Auflösen: über den Port.
- Die Unterdrückungen aus „Grenze für `main`“ für diese Dateien entfallen.

## Abnahmekriterien

- [ ] Unter `src/main/explorer/` und in `folders.ts` gibt es keinen Import von `node:fs` oder `node:fs/promises` mehr.
- [ ] Es gibt zwei Auflöse-Funktionen, und ihr Unterschied steht am Port.
- [ ] Die Tests des Explorers und die E2E-Stufe `fake` sind grün.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.1.
- 2026-12-09, aus dem Review von technik/109: Dessen Kriterium „Kein Vergleich auf `.code` und kein errno-Text außerhalb von `src/main/adapters/`“ ist für Board, Einrichtung und Canvas erfüllt; der Rest im Explorer kommt hierher. Betroffen: `explorer/save.ts` (`describe` vergleicht `.code` der Ausnahme aus `writeTextAt`; das Schreiben sollte wie `writeText` Gründe liefern), `explorer/file-list.ts` (`GONE`, `ENOENT`/`ENOTDIR`) und `explorer/delete.ts:24,66` (errno-Texte im Muster für gesperrte Dateien; gehört mit `removeEntry` in den Adapter). `save.ts` steht noch nicht unter „Betroffen“.
