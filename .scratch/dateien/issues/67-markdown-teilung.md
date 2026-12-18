---
stage: verify
---

# 67: Geteilte Ansicht anpassen

**What to build:** Editor und Reader teilen ein Feld in frei einstellbarem Verhältnis.

**Type:** task

**Blocked by:** 66

**Status:** ready-for-agent

M4 · Editor · [Spezifikation, Q49, Q73](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Seiten tauschen, stapeln, temporär maximieren und per Doppelklick halbieren. Verhältnis merken.
- [x] Bei Größenwechsel und 200 % Zoom bleiben beide Seiten erreichbar. Trenner mit Tastatur bedienen.

## Comments

- 058c464d2 gebaut in Welle 7, Prüfung am Ende.
- 67 gezielte Tests nach dem Abgleich. Chromium und WebKit mit 200 % CSS-Zoom, Maus, Tastatur, Tausch und Maximierung geprüft. Strg/Cmd+Umschalt+P wechselt den Modus. Strg/Cmd+E formatiert Inline-Code.
- 13. Dezember 2026 · Teilung, Zoom, Drag und Tastatur in MarkdownSplit.test.ts und markdown-split.web.mjs geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
