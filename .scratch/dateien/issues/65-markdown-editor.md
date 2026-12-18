---
stage: verify
---

# 65: Markdown-Quelltext in CodeMirror bearbeiten

**What to build:** Den Dateieditor für Markdown mit CodeMirror 6 und den vorhandenen Speicherwegen verbinden.

**Type:** task

**Blocked by:** 35, 38

**Status:** ready-for-agent

M4 · Editor · [Spezifikation, Q5, Q52, Q90](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Die Editorfunktionen aus Q52 sind verfügbar. Andere Dateiformate behalten ihr Verhalten. Lizenz und Einstiegsbudget sind dokumentiert.
- [x] Mehrfachauswahl, Suchen und Ersetzen, Rückgängig, Faltung und schreibgeschützte Dateien testen.

## Comments

- 03a7d9ad1 gebaut in Welle 5, Prüfung am Ende.
- 78 gezielte Tests und vier Browserläufe bestanden. Zwischenstand quality:change meldet FilePreview.vue:299 und FilePreviewContent.vue:110 mit kognitiver Komplexität 16 und 20.
- 669f94ff4 verbessert Kontrast und Tastaturfokus der Quelle, lokalisiert die Suche und lässt die Split-Leiste bei wenig Platz umbrechen. 23 Unit-Tests und vier Browserprüfungen erfolgreich.
- npm run check brach bei tests/web/markdown-theme.web.mjs:176–180,191 mit TS2304 ab (getComputedStyle). 1fbd40db6 verwendet das Fenster des Dokuments. Nachtest von Skripten und Browser erfolgreich. 98800e622 ordnet die Werkzeuge kompakter an.
- 13. Dezember 2026 · Editor in MarkdownEditor.test.ts sowie Web- und Lizenzprüfungen geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
