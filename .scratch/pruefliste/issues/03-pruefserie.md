---
stage: verify
---

# 03: Geführte Prüfserie über mehrere Tickets

**What to build:** Eine gefilterte Serie starten, pausieren und fortsetzen. Die Ergebnisliste verlinkt auf jedes einzeln entschiedene Ticket.

Plan: [Prüfen und Abnehmen](../../verified-delivery/spec.md), [Bereich](../spec.md), Q52, Q56, Q58, Q59. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 01, verified-delivery/28, verified-delivery/12

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Prüfserie lässt sich nach Prüfbedarf, eingetroffener Nacharbeit, vollständig nachgewiesenen Tickets, Feature und Epic filtern. Die Auswahl zeigt die Anzahl vor dem Start (Q56).
- [x] Pausieren und Fortsetzen erhält den aktuellen Punkt. Erst nach individueller Entscheidung folgt das nächste Ticket. Die Übersicht am Ende trennt abgenommene und zurückgegebene Tickets. Keine Sammelabnahme.
- [x] Die Reihenfolge bleibt über den Wechsel zur Detailansicht und zum Diff erhalten. Zurückstellen verschiebt nur das betreffende Ticket. Nach dem letzten Ticket zeigt die Bilanz die getroffenen Entscheidungen.
- [x] Ein Fake-E2E-Test prüft zwei Features, keine Treffer, Pause, Rücknahme der Schnellabnahme und zwischenzeitlich geschlossene Tickets. Ein fehlgeschlagener Schreibvorgang führt nicht weiter.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · aaef03cda, e71072caa, 22767b1c8 · gebaut in Welle 15, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-17 Review-Befund behoben: Bilanz bleibt bis „Serie schließen“ erreichbar („Ergebnisse ansehen“), auch wenn das letzte Ticket fremd verschoben wird; nach Ergebnis getrennt; E2E ergänzt (nicht ausgeführt) (c6c718c01, c2b764c23)
