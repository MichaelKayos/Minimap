---
stage: verify
---

# 77: Lokale Historie begrenzen und wiederherstellen

**What to build:** Automatische und benannte Stände außerhalb des Repositorys lassen sich vergleichen, löschen und wiederherstellen.

**Type:** task

**Blocked by:** 74

**Status:** ready-for-agent

M5 · Dokumentänderungen · [Spezifikation, Q60, Q87](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Grenzen aus Q87 sind einstellbar. Vor Wiederherstellung wird der aktuelle Stand gesichert. Abschalten ist möglich.
- [x] Grenzen mit kontrollierter Uhr und kleinem Budget prüfen. Alte automatische Stände weichen vor benannten Sicherungen und Entwürfen.

## Comments

- ed76be43e gebaut in Welle 7, Prüfung am Ende.
- 10 gezielte Tests nach dem Merge bestanden. Benannte Versionen und Rücknahmesicherungen zählen nicht zum automatischen Limit. Zwischenbefund in runAction mit kognitiver Komplexität 17.
- 819116bbf gibt bei nicht möglicher Versionslöschung einen geschlossenen Fehlergrund zurück. Der nächste Zugriff wiederholt die ausstehende Bereinigung. Test feste-texte und Gestaltungsprüfung sowie die beiden betroffenen Unit-Suiten bestanden.
- 13. Dezember 2026 · Aufbewahrung, geschützte Stände und Fehler bei Sicherungen in markdown-history.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
