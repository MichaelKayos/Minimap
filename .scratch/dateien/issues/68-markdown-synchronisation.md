---
stage: verify
---

# 68: Scrollposition an Textblöcken ausrichten

**What to build:** Editor und Vorschau folgen dem jeweils aktiv bedienten Block.

**Type:** task

**Blocked by:** 67

**Status:** ready-for-agent

M4 · Editor · [Spezifikation, Q50](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Absätze, Überschriften und Code dienen als Anker. Aktiver Absatz ist sichtbar. Kopplung lässt sich ausschalten.
- [x] Langsam ladendes Bild und ungleich hohe Blöcke testen. Kein Zurückspringen oder gegenseitiges Aufschaukeln.

## Comments

- e43c6de27 gebaut in Welle 8, Prüfung am Ende.
- 32 gezielte Tests nach dem Abgleich. Scrollkopplung in beiden Richtungen, Entkopplung und nachträgliche Größenänderung mit Chromium und WebKit geprüft.
- 9306b71c1 behebt die ESLint-Befunde no-undef für document und requestAnimationFrame in markdown-scroll.web.mjs, Zeilen 32 und 48.
- 13. Dezember 2026 · Kopplung in beiden Richtungen und nachträgliche Größenänderung in markdown-scroll.web.mjs geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
