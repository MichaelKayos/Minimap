---
stage: verify
---

# 55: Ausgewählte HTML-Elemente zulassen

**What to build:** Details, Summary und Tastenkappen funktionieren in fremden Dokumenten.

**Type:** task

**Blocked by:** 45

**Status:** ready-for-agent

M2 · Markdown-Elemente · [Spezifikation, Q21, Q81, Q90](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Eine enge Freigabeliste erlaubt nur die vorgesehenen Elemente und Attribute. Skripte, Frames und beliebige Stile bleiben ausgeschlossen.
- [x] Gemischte HTML- und Markdown-Beispiele in allen Profilen testen. Bei unklarer Struktur bleibt lesbarer Text.

## Comments

- 3f46ce77a gebaut in Welle 8, Prüfung am Ende.
- 20 neue und 75 angrenzende Tests bestanden. Freigabe auf details, summary, kbd und boolesches open begrenzt. Die reduzierte Inbox maskiert weiterhin alle Tags.
- 13. Dezember 2026 · Freigabeliste für HTML-Elemente in markdown-safe-elements.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
