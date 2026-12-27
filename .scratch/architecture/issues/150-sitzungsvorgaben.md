---
stage: verify
---

# 150: Startauswahl und Automationen isolieren

**What to build:** Auswahl je Umgebung, automatisch gestartete IDs und native Automationen aus Sessions und IPC herauslösen.

**Type:** task

**Blocked by:** 147

**Status:** ready-for-agent

[Plan und gemeinsame Abnahme](../specs/persistenz.md) · [Zugriffe und Sonderfälle](../specs/persistenz-inventar.md)

## Abnahmekriterien

- [x] Speichern und Zurücksetzen ändern nur die gewählte Umgebung. Die bisherige Startauswahl ist nach Neustart verfügbar.
- [x] Automatische IDs und Automationsdefinitionen behalten getrennte Lebenszyklen. Unlesbare Bestände führen zu keinem zusätzlichen Start.
- [x] Tests belegen die Kompatibilität der Startauswahl mit der Migrationsprobe.

## Comments

[Prüfmatrix](../specs/persistenz-pruefung.md) und [Ausgabe der gemeinsamen Prüfungen](165-abschluss.md#comments).

21.12.2026 · Die Tests zu new-session-choices, automatic-sessions und native-automations prüfen die drei Lebenszyklen. Zusätzlich wurde die gespeicherte Ordnerauswahl durch readSources gelesen und eine neuere Fassung verweigert.

Integration in PR #300 auf main dafd60385. 2ba175369 enthält den vollständigen Portumbau und bestand npm run quality:change. Die GitHub-Prüfung auf fb8905a6d bestand die drei Linux-Unit-Testgruppen, die beiden Windows-Testgruppen und ESLint. Der E2E-Befund zur Testattrappe und die offenen Grenzen stehen in [der Prüfmatrix](../specs/persistenz-pruefung.md).
