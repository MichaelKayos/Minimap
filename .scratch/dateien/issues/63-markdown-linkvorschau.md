---
stage: verify
---

# 63: Linkvorschau und Rückverweise anbieten

**What to build:** Leser sehen Zielkontext und eingehende sowie ausgehende Links ohne Wechsel.

**Type:** task

**Blocked by:** 48, 62

**Status:** ready-for-agent

M3 · Navigation · [Spezifikation, Q25, Q28](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Nach etwa 350 ms oder per Tastatur erscheint die abschaltbare Vorschau. Extern erscheint nur die echte Adresse. Rückverweise sind klappbar.
- [x] Schnellen Zielwechsel, verspätete Ergebnisse und fehlende Dateien testen. Kein externer Abruf beim Überfahren.

## Comments

- 10127875c gebaut in Welle 9, Prüfung am Ende.
- 49 gezielte Tests, nach dem Aufteilen acht zusätzliche erfolgreiche Prüfungen. Rückverweise sind auf je 500 Ein- und Ausgänge des gespeicherten Standes begrenzt. Vorschautexte zeigen höchstens acht Zeilen bzw. 1200 Zeichen.
- 13. Dezember 2026 · Vorschau, Zielwechsel und Rückverweise in MarkdownView.links.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
