---
stage: verify
---

# 48: Projektbilder innerhalb der Umgebung laden

**What to build:** Die Vorschau löst relative Bilder gegen die Dokumentdatei auf.

**Type:** task

**Blocked by:** 45

**Status:** ready-for-agent

M2 · Markdown-Elemente · [Spezifikation, Q16, Q81, Q83](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Lokale und größenbegrenzte eingebettete Bilder zeigen Alternativtext bei Fehlern. Die tatsächliche Datei bleibt innerhalb der Umgebung.
- [x] Fehlende, übergroße und falsch typisierte Bilder sowie Verweise über symbolische Links außerhalb der Umgebung testen.

## Comments

- 0586baf7c gebaut in Welle 8, Prüfung am Ende.
- 138 gezielte Tests bestanden, vier bestehende Windows-Skips. Ein zusätzlicher Test für verspätete Antworten ist grün. Neue Aufnahmen und Laufzeiten mit lokaler Grafik im [Prüfbericht](../specs/markdown-experience-reader.md).
- 13. Dezember 2026 · Lokale Bilder, Fehlertypen und Umgebungsgrenzen in document-image.test.ts und MarkdownView.images.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
