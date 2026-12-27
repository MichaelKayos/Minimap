---
stage: verify
---

# 80: Änderungen prüfen oder gezielt zurücknehmen

**What to build:** Sichtung, Sammelprüfung und Rücknahme sind getrennte Aktionen.

**Type:** task

**Blocked by:** 76, 79

**Status:** ready-for-agent

M5 · Dokumentänderungen · [Spezifikation, Q45](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Prüfen schreibt nichts in die Datei. Rücknahme prüft die aktuelle Version, erhält andere Änderungen und ist umkehrbar.
- [x] Zwischenzeitlichen Schreibzugriff und Rückgängig testen. Nur die ausgewählte Änderung darf zurückgesetzt werden.

## Comments

- 6d16b39fc gebaut in Welle 10, Prüfung am Ende.
- 51 ausgeführte Tests bestanden, vier Windows-Skips. Rücknahme und Rückgängig arbeiten auf dem geprüften Stand im Entwurf. Prüfung erzeugt einen lokalen Prüfstand.
- 13. Dezember 2026 · Prüfen, Rücknahme und Rückgängig in FilePreview.review.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
