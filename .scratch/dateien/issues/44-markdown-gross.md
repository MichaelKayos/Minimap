---
stage: verify
---

# 44: Große Markdown-Dateien abgestuft lesen

**What to build:** Große Dokumente bleiben im Lesemodus zugänglich und kennzeichnen gekürzten Inhalt.

**Type:** task

**Blocked by:** 35, 43

**Status:** ready-for-agent

M1 · Reader · [Spezifikation, Q76, Q77, Q78, Q79](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Die Schwellen 1, 5 und 20 MiB aus Q78 greifen nur für Markdown. Die Schreibgrenze bleibt zunächst bei 1 MiB.
- [x] Jeweils unter, auf und über der Schwelle testen. UTF-8-Grenzen, Suche und Abbruch beim Dateiwechsel prüfen.

## Comments

- 013f2da0d gebaut in Welle 2, Prüfung am Ende.
- 83d88ec10 und 3916ee035. Die Vorschau trennt nach 65.536 UTF-16-Einheiten, ohne Paare oder CRLF zu spalten. Ein Markdown-Block über die Abschnittsgrenze kann in der optionalen Darstellung unvollständig wirken. Ab mehr als 5 MiB bleibt die Ansicht beim Quelltext. Vier bestehende Tests liefen unter Windows nicht.
- Zwischenstand quality:change am 5a90d908b meldet src/main/explorer/preview.ts:50 readPreview, kognitive Komplexität 17.
- 13. Dezember 2026 · Größen- und UTF-8-Grenzen, Abschnitte und Suche in preview.test.ts und FilePreview.large.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
