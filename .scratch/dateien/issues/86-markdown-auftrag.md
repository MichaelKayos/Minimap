---
stage: verify
---

# 86: Prüfbaren Auftrag aus Rückmeldungen erstellen

**What to build:** Aus der aktuellen Auswahl entsteht ein editierbarer Prompt mit Pfad, Abschnitt, Zeilen und zitiertem Kontext.

**Type:** task

**Blocked by:** 85

**Status:** ready-for-agent

M6 · Agenten-Review · [Spezifikation, Q41, Q85](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Fragen und Änderungswünsche erhalten unterschiedliche Aufträge. Ergänzungen bleiben sichtbar. Zitate sind vom Nutzerauftrag getrennt.
- [x] Mehrzeilige Zitate mit Anweisungen und fehlende Anker prüfen. Die Vorschau löst keine Agentenaktion aus.

## Comments

- 39af5d614 gebaut in Welle 12, Prüfung am Ende.
- 14 gezielte Tests bestanden. 10a7e968f verschiebt die Texte des Auftrags nach einem Befund in feste-texte.test.ts aus review-prompt.ts in die Sprachkataloge. Gezielte Nachprüfung erfolgreich.
- 13. Dezember 2026 · Trennung von Zitaten und Auftrag, veraltete Auswahl und Bearbeitung in review-prompt.test.ts und FilePreview.prompt.test.ts geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
