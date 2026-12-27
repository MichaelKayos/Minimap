---
stage: verify
---

# 18: Belege und Dateien an Prüfpunkten

**What to build:** Alle angehängten Dateien unmittelbar unter issues/assets/ ablegen. Die Prüfung verwaltet Bezug, Vorschau und Auswahl.

Plan: [Prüfen und Abnehmen](../spec.md), Q3, Q19, Q57, Q61, Q73. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 17

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Über Dateiauswahl, Drag-and-drop und Einfügen einen Beleg an Prüfpunkt oder Beanstandung hängen. Textbelege separat bearbeiten. Binäre Anhänge sofort nach Q73 speichern und nach erneutem Öffnen wiederfinden.
- [x] Nur validierte Bilder als Vorschau zeigen. Andere Dateien als inerte Anhänge anbieten. Einzeln entfernen löst die Zuordnung, ohne bereits referenzierte Projektdateien zu löschen.
- [x] Ein Anhang allein ändert kein Urteil. Entwürfe und Belege zweier Tickets und zweier Stände bleiben getrennt. Bei Schreibfehlern keine Erfolgsmeldung.
- [x] Port- und Komponententests für gleiche Dateinamen, Überschreitung der Limits, Bild und Logdatei, Traversal, Symlinks, Neustart und Abbruch der Rückgabe.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · f0bf4680e, bb7066cd6, b683982a4 · gebaut in Welle 10, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-17 Review-Befund behoben: Test bricht eine Rückgabe ab, der Anhang bleibt (ed7dcaa72)
- 2026-12-17 Review-Befund behoben: Minimaps eigene Prüfartefakte (Ticket-Markdown, issues/assets/, issues/runbooks/) sperren Schnellabnahme, Wiederholung und Rückgabe-Snapshot nicht mehr (1aaea332d, 533f0af11)
