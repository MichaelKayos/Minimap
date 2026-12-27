---
stage: verify
---

# 46: Codeblöcke bedienen und kopieren

**What to build:** Leser können Code lokalisieren, aufklappen und unverfälscht kopieren.

**Type:** task

**Blocked by:** 45

**Status:** ready-for-agent

M2 · Markdown-Elemente · [Spezifikation, Q13, Q14, Q71, Q72](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Sprache, Dateiname, Nummern, Umbruch und Großansicht sind bedienbar. Ab 30 Zeilen bleiben zunächst 15 sichtbar, sofern aktiviert.
- [x] 29, 30 und 31 Zeilen prüfen. Kopie enthält den gesamten Code ohne Nummern. Tastaturzugang verschiebt keine Zeile.

## Comments

- 379d1a20b gebaut in Welle 8, Prüfung am Ende.
- Codeblöcke mit 29, 30 und 31 Zeilen in Unit-Tests, 15 sichtbare Zeilen und die Großansicht mit Chromium und WebKit geprüft.
- ESLint meldete vue/no-v-html in CodeBlockTools.vue:94. 2cb0dbf70 kopiert den geprüften DOM-Knoten für die Großansicht. Die fünf Tests inklusive DOM-Identität bestanden.
- 13. Dezember 2026 · Code, Kopie und Faltung in MarkdownView.code.test.ts und markdown-code.web.mjs geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
