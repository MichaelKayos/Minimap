---
stage: verify
---

# 35: Markdown-Blöcke den Quellzeilen zuordnen

**What to build:** Ein gemeinsames Dokumentmodell verbindet Überschriften, Absätze und Code im Worker mit der Quelle.

**Type:** task

**Blocked by:** None

**Status:** ready-for-agent

M1 · Reader · [Spezifikation, Q88, Q90](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Die Zuordnung enthält Anfang und Ende einschließlich des Versatzes durch YAML.
- [x] Tests mit CRLF, Umlauten, doppelten Überschriften und verschachtelten Listen treffen jeweils den richtigen Text.

## Comments

- 62b4f5a9 gebaut in Welle 1, Prüfung am Ende.
- Im Schnellcheck unter Last meldete MainPages.test.ts:44 „Test timed out in 5000ms“. Beim isolierten Wiederholen bestanden beide Tests ohne Änderungen. Die gezielten 71 Tests waren grün.
- 13. Dezember 2026 · Quellbereiche mit Zeilenenden, Kopf und verschachtelten Listen in markdown-blocks.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
