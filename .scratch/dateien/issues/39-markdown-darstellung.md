---
stage: verify
---

# 39: Schrift und Lesebreite einstellen

**What to build:** Über Aa lassen sich Schriftfamilie, Größe, Breite und Zeilenhöhe lokal einstellen.

**Type:** task

**Blocked by:** 38

**Status:** ready-for-agent

M1 · Reader · [Spezifikation, Q7, Q8, Q12, Q67, Q84](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Alle drei Breiten, Schriften und Zeilenabstände sowie 13–22 px sind wählbar. Zurücksetzen stellt B wieder her.
- [x] Neustart, ungültige Einstellungen und Offlinebetrieb testen. Lizenz und Paketgröße lokaler Fonts dokumentieren. Chat bleibt unverändert.

## Comments

- 75d1a8d45 gebaut in Welle 5, Prüfung am Ende.
- Offline-Fonts einschließlich kursiver Varianten 285928 Bytes. FilePreviewContent.test.ts sortiert die Klassennamen. Alle sechs Fälle in dieser Datei bestanden beim Wiederholen.
- f61bce397 wählt das Kontrollkästchen für die Lesezeit anhand der Beschriftung. Die Browserprüfung bestand bei der Wiederholung zusammen mit dem simulierten Review-Ablauf.
- 13. Dezember 2026 · Gespeicherte Einstellungen, lokale Schriften und Reset in FilePreview.reader.test.ts und markdown.web.mjs geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
