---
stage: verify
---

# 59: Lokale Links und Zeilenbereiche öffnen

**What to build:** Dokumentlinks öffnen Dateien, Ordner, Überschriften oder Codebereiche am richtigen Ziel.

**Type:** task

**Blocked by:** 35, 36

**Status:** ready-for-agent

M3 · Navigation · [Spezifikation, Q23, Q24, Q83](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Klick, Strg/Cmd-Klick, Mittelklick und Kontextmenü behandeln Feld und Fokus nach Q24. Bereits geöffnete Dateien berücksichtigen.
- [x] Relative Ziele, Leerzeichen, #L42-L60 und Ordner testen. Ungespeicherte Eingaben und Umgebungsgrenzen bleiben geschützt.

## Comments

- 0d4e23619 gebaut in Welle 3, Prüfung am Ende.
- Zwischenprüfung bis 24fd08087 mit Vitest über die Vorschau, Links und Speicherwege. 414 bestanden, 4 Windows-Skips. FilePreviewContent.test.ts:65 meldet die vertauschte Reihenfolge der Klassen markdown und markdown-view. Der Test wird in Ticket 39 auf beide Klassen geprüft.
- Zwischenstand quality:change am 5a90d908b meldet FilePreview.vue:206 jumpToLine mit kognitiver Komplexität 16 sowie eine Doppelung in use-document-links.ts:14–21 und inbox-chat-writes.ts:31–38.
- e388e010f ergänzt Sprünge in den großen Lesemodus und den Rückweg aus einer Quellzeile. Vier neue Regressionstests und insgesamt 30 gezielte Tests grün. Die große Ansicht erkennt Überschriften zeilenweise. Komplex verschachtelte Syntax kann von der vollständigen Darstellung abweichen.
- f6c6d8e4f behebt eine wiederholte Link- und Bildprüfung im Produktionsbuild. Im zweiten Electron-Lauf überschritt 10-vorschau-code.e2e.mjs:107 die Grenze von 45 s. Danach lief der unveränderte Fall einzeln in 7,6 s und in der vollständigen Stufe in 2,8 s durch.
- 13. Dezember 2026 · Navigation in document-link.test.ts, use-open-file.test.ts und Electron geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
