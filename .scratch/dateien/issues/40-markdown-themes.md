---
stage: verify
---

# 40: Minimap, Light und Paper für Dokumente

**What to build:** Das Lesetheme ändert nur den Dokumentbereich.

**Type:** task

**Blocked by:** 39

**Status:** ready-for-agent

M1 · Reader · [Spezifikation, Q64, Q65, Q66, Q75](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Text, Links, Auswahl, Code und Fokus bleiben in allen drei Themes unterscheidbar. Dialoge behalten das App-Theme.
- [x] Kontraste messen und Themewechsel bei 200 % Zoom ohne Verlust der Lesestelle prüfen.

## Comments

- d3805903f gebaut in Welle 6, Prüfung am Ende.
- Zwei Unit-Tests und drei Chromium-Läufe bestanden. Kontraste für die Farben der Beispielseite stehen in docs/markdown-lesethemes.md.
- 13. Dezember 2026 · Kontrastmessung, Zoom und Lesestelle in markdown-theme.web.mjs. Siehe docs/markdown-lesethemes.md. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
