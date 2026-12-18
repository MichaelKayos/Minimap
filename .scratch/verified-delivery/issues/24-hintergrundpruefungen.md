---
stage: verify
---

# 24: Freigegebene Prüfungen vor der Abnahme starten

**What to build:** Hintergrundprüfungen für den vereinbarten Plan koordinieren und ihren Stand auf der Prüfseite sichtbar halten.

Plan: [Prüfen und Abnehmen](../spec.md), Q40, Q41, Q48, Q63. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 10

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Vereinbarte und freigegebene Prüfungen laufen vor der menschlichen Abnahme im Hintergrund. Laufende und ausstehende Ergebnisse sind sichtbar. Eine fehlende Freigabe wird nicht umgangen (Q48).
- [x] Beim Eintritt in die Prüfspalte pro Fassung und Plan nur einmal automatisch ausführen. Abgelaufene oder entzogene Freigaben sperren den Start. Keine neue Shell-Ausführung aus Tickettext.
- [x] Während der Ausführung die Abnahme sperren. Nur zum aktuellen Stand gehörende Resultate zählen. Automatische Prüfungen lösen keine zusätzliche Review-Session aus.
- [x] Tests mit Fake-Workflow und kontrollierter Uhr für Neustart, parallele Meldungen, Widerruf, Abbruch und verspätete Ergebnisse.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · cdef8575b · gebaut in Welle 8, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-17 Review-Befund behoben: ein Ticketkommentar bricht die unabhängige Review nicht mehr ab; abgebrochene Läufe sperren dieselbe Fassung nicht (e15d38651)
- 2026-12-17 Review-Befund behoben: Minimaps eigene Prüfartefakte (Ticket-Markdown, issues/assets/, issues/runbooks/) sperren Schnellabnahme, Wiederholung und Rückgabe-Snapshot nicht mehr (1aaea332d, 533f0af11); laufende Prüfung sperrt die Abnahme auch nach Neustart aus dem Laufjournal, Tests für Neustart, Anhalten, Abbruch, Widerruf und parallele Läufe (f24ce29d5, 533f0af11)
- 2026-12-17 Review-Befund behoben: Fachlogik aus IPC-Routen und app/ in Funktionsordner verschoben (workflow/, independent-review/), Verhalten unverändert (2d7bc3655)
