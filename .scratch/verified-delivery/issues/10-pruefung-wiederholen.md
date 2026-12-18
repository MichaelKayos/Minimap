---
stage: verify
---

# 10: Prüfung direkt am Kriterium wiederholen

**What to build:** Vereinbarte Prüfungen am Kriterium wiederholen und veraltete Nachweise gemeinsam für den aktuellen Stand prüfen. Die automatische Ausführung folgt in 24, die visuelle Gegenüberstellung in 23.

Plan: [Prüfen und Abnehmen](../spec.md), Q37, Q41, Q63. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 16, 04

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Für ein Kriterium einen freigegebenen Workflow oder den Studio-Prüftab aus dem Plan öffnen. Workflow-ID und Stand gebunden aus dem Plan lesen, keinen Freitextbefehl aus dem Ticket ausführen. Die Freigabegrenzen beider Dienste gelten auch bei Wiederholung.
- [x] Das Ergebnis ist dem Kriterium und der geprüften Fassung zugeordnet. Ein abgebrochener, fehlender oder veralteter Nachweis führt nicht zu „Nachgewiesen“.
- [x] Der Standvergleich benennt betroffene Kriterien und zeigt laufende und abgeschlossene Wiederholungen getrennt vom Gesamtfortschritt (Q63).
- [x] Tests mit kontrollierten Ergebnissen für zwei veraltete von sechs Kriterien. Der Standvergleich benennt vorherige und aktuelle Fassung. Zwei Erfolge lassen die übrigen vier unverändert. Fehlende Freigabe, Fehlschlag, Abbruch und Fassungswechsel getrennt prüfen.
- [x] Ein wiederholbarer Beleg führt aus der Übersicht direkt zum zugehörigen Workflow oder Prüftab. Die Ausführung verwendet die beim Start freigegebene Fassung.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · ede735204 · gebaut in Welle 7, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
