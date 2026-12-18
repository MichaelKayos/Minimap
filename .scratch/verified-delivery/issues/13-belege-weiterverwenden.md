---
stage: verify
---

# 13: Gültigkeit je Beleg bestimmen

**What to build:** Unveränderte Grundlagen erlauben die Weiterverwendung früherer Prüfungen. Bei unklarer Abhängigkeit bleibt die bisherige Veraltungsregel wirksam (Q46).

Plan: [Prüfen und Abnehmen](../spec.md), Q12, Q33, Q46. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 27, 15

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Nach einem neuen Commit oder bei offenen Änderungen wird jeder Beleg getrennt beurteilt. Nur zuverlässig unveränderte Grundlagen erlauben die Übernahme.
- [x] Bei betroffenen oder unklaren Abhängigkeiten wird der Beleg nach Q12 als veraltet ausgewiesen. Fehlende Quellen bleiben erkennbar.
- [x] Ein übernommener Beleg behält Herkunft, Ergebnis und ursprünglichen Prüfstand. Eine frühere Erfolgsmeldung wird durch Übernahme nicht aufgewertet.
- [x] Tests vergleichen eine nachweislich unabhängige Änderung mit einer betroffenen und einer unklaren Abhängigkeit.
- [x] Nur mit vollständig bekannter Menge relevanter Eingaben einschließlich Prüfumgebung und identischen Fingerabdrücken darf ein Ergebnis übernommen werden. Ohne belegte Vollständigkeit bleibt es veraltet. Kein Rückschluss aus Dateinamen oder dem Urteil des Agenten.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · a02d89eba · gebaut in Welle 3, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
