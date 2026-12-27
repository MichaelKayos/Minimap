---
stage: verify
---

# 64: Text und Überschriften durchsuchen

**What to build:** Die Suche unterscheidet gerenderten Inhalt, Quelle und Überschriften.

**Type:** task

**Blocked by:** 46, 58, 60

**Status:** ready-for-agent

M3 · Navigation · [Spezifikation, Q30, Q31](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Strg/Cmd+F bietet Optionen, Zähler, Markierungen, Trefferwechsel und Öffnen gefalteter Blöcke. Überschriftensuche erlaubt unscharfe Vorschau.
- [x] Treffer in eingeklapptem Code, ungültigen Ausdruck und Rückkehr per Esc zur Ausgangsposition prüfen.

## Comments

- 1008bd28e gebaut in Welle 9, Prüfung am Ende.
- Ganzwortoption mit ungültigem Ausdruck nachgebessert. 3/3 im Nachtest, beide Browserprüfungen erfolgreich. Maximal 512 Zeichen, 2000 sichtbare Treffer und Zeitlimit 500 ms für die Suche im Worker.
- 13. Dezember 2026 · Suche, Zeitlimit und verschachtelte Treffer in document-search.test.ts und markdown-find.web.mjs geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
