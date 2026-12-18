---
stage: verify
---

# 19: Verknüpften Bug aus einem Prüfpunkt erstellen

**What to build:** Aus der Führung ein separates Bug-Ticket mit reproduzierbarem Bezug zum Original anlegen.

Plan: [Prüfen und Abnehmen](../spec.md), Q61, Q62, Q66, Q73. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 18

**Status:** ready-for-agent

## Abnahmekriterien

- [x] „Bug melden“ übernimmt Punkt, Prüfstand, erwartetes Verhalten und Anhänge. Titel und Beobachtung sind nach Trimmen erforderlich. Schritte sind optional. Fehler direkt am Feld benennen.
- [x] Über die vorhandene Bug-Erstellung eine neue Nummer im Feature des Ursprungstickets vergeben. Den neuen Bug als needs-triage unter „Gemeldete Bugs“ zeigen und beide Seiten navigierbar verknüpfen.
- [x] Das neue Ticket referenziert bestehende Assets ohne Duplikate. Bei Erfolg den Prüfpunkt wie angekündigt beanstanden. Zurücknehmen erhält Ticket und Notiz. Kein automatischer Start und keine Rückgabe.
- [x] Tests für Doppelklick, Schreibkonflikt, Quellbezug nach Neustart und Rücksprung zum richtigen Punkt. Bei Fehler bleibt der Entwurf erhalten.
- [x] Ein Bug hält die Verknüpfung zu Ticket und Prüfpunkt, auch wenn die Beanstandung zurückgenommen wird. Die Rücknahme hebt die Vorauswahl für den Nacharbeitsauftrag auf.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · 925191523, 034713c88, fac134082 · gebaut in Welle 11, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-17 Review-Befund behoben: Minimaps eigene Prüfartefakte (Ticket-Markdown, issues/assets/, issues/runbooks/) sperren Schnellabnahme, Wiederholung und Rückgabe-Snapshot nicht mehr (1aaea332d, 533f0af11)
