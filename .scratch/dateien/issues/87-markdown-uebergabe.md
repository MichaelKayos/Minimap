---
stage: verify
---

# 87: Rückmeldungen bewusst an Claude übergeben

**What to build:** Die Übergabe unterstützt bestehende oder neue Session, Prompt-Kopie und direkte Frage zum Absatz.

**Type:** task

**Blocked by:** 78, 86

**Status:** ready-for-agent

M6 · Agenten-Review · [Spezifikation, Q26, Q40, Q46, Q85](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Ziel und Auftrag vor der Aktion prüfen. Nur bestätigte Übergabe merkt den Vergleichsstand. Kontext aus Überschrift oder Auswahl übernehmen.
- [x] Abbruch, blockierte Session und Doppelklick testen. Keine konkurrierenden Schreibprozesse, keine Nachricht bei reiner Kopie.

## Comments

- b8c5c5af0 gebaut in Welle 13, Prüfung am Ende.
- 54 gezielte Tests und weitere neun nach dem Abgleich erfolgreich. Nur simulierte Sessions. Bei bestehenden Sessions wird der Text eingefügt und das Senden bleibt manuell. Eine Kopie allein erzeugt keinen Prüfstand. Keine echte Nachricht versendet.
- bf9e36760 prüft ausgewählte IDs und Fassungen erneut vor der Übergabe. Nach einem externen Wechsel bleibt die Frage erhalten und gesperrt. Einzelne Fragen ersetzen keine Übergabe mit Rückmeldungsbezug. 25 Tests grün.
- 13. Dezember 2026 · Zielprüfung, Abbruch, Doppelklick und Kopie in ReviewHandoff.test.ts mit simulierten Sessions geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
