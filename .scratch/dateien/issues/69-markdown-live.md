---
stage: verify
---

# 69: Entwürfe unmittelbar darstellen

**What to build:** Die Vorschau zeigt lokale Eingaben ohne Speichern und verwirft veraltete Ergebnisse.

**Type:** task

**Blocked by:** 43, 66

**Status:** ready-for-agent

M4 · Editor · [Spezifikation, Q51, Q77, Q79](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Diagramme warten eine kurze Pause ab. Offene Abschnitte, Position und Auswahl bleiben stabil.
- [x] Schnelle Eingabefolge mit vertauschten Worker-Antworten testen und die Latenz am Referenzdokument messen.

## Comments

- 84472b041 gebaut in Welle 7, Prüfung am Ende.
- Die [Messreihe](../../../docs/markdown-editor.md) ergab nach erstem Öffnen 43 bzw. 94 ms im Median. 3/6 Eingaben im langen Dokument lagen unter 100 ms. Der freie Worker bleibt im Fenster für höchstens 15 Sekunden erhalten.
- 13. Dezember 2026 · Erhalt der Blöcke und Latenz in markdown-live.web.mjs und MarkdownView.draft.test.ts geprüft. Messwerte in docs/markdown-editor.md. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
