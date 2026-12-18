---
stage: verify
---

# 49: Externe Bilder bewusst freigeben

**What to build:** Externe Bilder warten auf eine widerrufbare Entscheidung.

**Type:** task

**Blocked by:** 48

**Status:** ready-for-agent

M2 · Markdown-Elemente · [Spezifikation, Q16, Q82, Q84](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Einmalige Freigabe endet mit der Ansicht. Domainfreigabe und Blockierung gelten nur in der aktuellen Umgebung.
- [x] Mit simuliertem Netz prüfen, dass vor Zustimmung kein Abruf stattfindet und Weiterleitungen zu fremden Zielen neu bewertet werden. Keine Anmeldedaten senden.

## Comments

- a52870b78 gebaut in Welle 9, Prüfung am Ende.
- 68 Node-, acht UI- und fünf Adapterfälle mit simuliertem Netz bestanden. HTTPS auf Port 443 mit öffentlichen Zielen, Rasterbildern bis 20 MiB und maximal fünf Schritten. Der Zwischenaudit meldet loadExternalImage mit kognitiver Komplexität 22.
- 13. Dezember 2026 · Zustimmung, Domänen, Weiterleitung und Grenzen in external-image.test.ts sowie Adaptern mit simuliertem Netz geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
