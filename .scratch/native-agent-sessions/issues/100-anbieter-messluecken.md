---
references: ["docs/harness-details.md","src/shared/harness/turns.ts"]
---

# 100: Messabdeckung je Anbieter und Sessionart ausweisen

**What to build:** Ermittle, welche Modellaufrufe, Tokenzahlen, Kosten und Zeitpunkte die vorhandenen Adapter zuverlässig melden können.

**Type:** research

**Status:** needs-triage

**Priorität:** P1

## Abnahmekriterien

- [ ] Eine Matrix dokumentiert je Adapter gemeldete, abgeleitete und fehlende Werte einschließlich Terminalverläufen.
- [ ] Anonymisierte Beispiele belegen die Unterscheidung von Zug-, Session- und Kontextzählern sowie das Verhalten bei Abbruch und Wiederanbindung.
- [ ] Die Empfehlung nennt nutzbare Ereignisse und Grenzen ohne neue Hooks oder Änderungen an der Konfiguration der Anbieter.

## Comments
