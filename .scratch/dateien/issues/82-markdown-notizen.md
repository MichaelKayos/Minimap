---
stage: verify
---

# 82: Rückmeldungen separat im Projekt speichern

**What to build:** Jede Rückmeldung erhält eine eigene Markdown-Datei und einen nutzergesteuerten Status.

**Type:** task

**Blocked by:** 35

**Status:** ready-for-agent

M6 · Agenten-Review · [Spezifikation, Q35, Q36, Q37](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Vor erstem Speichern auf mögliche Git-Weitergabe hinweisen. Fünf Arten, drei Zustände und Wiederöffnen unterstützen. Nur Nutzer schließen ab.
- [x] Abbruch, ungültige Daten und konkurrierende Aktualisierung prüfen. Das Originaldokument bleibt unverändert.

## Comments

- 86cbcd194 gebaut in Welle 2, Prüfung am Ende.
- 22 gezielte Tests, Typprüfung und oxlint erfolgreich. Den breiten Vitest-Lauf wegen paralleler Systemlast abgebrochen. Die Eingabe am Dokument folgt mit Ticket 84.
- npm run check am 12. Dezember, Typprüfung fehlgeschlagen. tests/unit/main/ipc/routes/review-status.test.ts(26,17): error TS2352: Conversion to type PreviewParts may be a mistake. Missing imageNetwork, settings, host, system and 3 more. Keine Kriterien abgehakt. 418955c46 prüft die lokale Bestätigung für die jeweilige Version. Neun gezielte Tests bestanden vor der Typprüfung.
- 13. Dezember 2026 · Lokaler Abschlussnachweis, Konflikte und fremde Fassungen in review-status.test.ts und review-notes.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
