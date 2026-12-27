---
stage: verify
---

# 06: Dateien filtern und einzeln akzeptieren

**What to build:** Im Ticket-Diff eine Fassung akzeptieren, die Entscheidung zurücknehmen und gezielt zur nächsten offenen Datei wechseln.

Plan: [Prüfen und Abnehmen](../../verified-delivery/spec.md), [Bereich](../spec.md), Q25, Q28, Q65, Q69, Q70. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 04

**Status:** ready-for-agent

## Abnahmekriterien

- [x] „Datei akzeptieren“ ist so hoch wie der Umschalter „Diff | Datei“. Die Liste zeigt „n von m akzeptiert“. Die Akzeptanz kann zurückgenommen werden und erlischt bei geändertem Diff. Sie gilt nur für die Dateiversion im jeweiligen Ticket.
- [x] „Datei akzeptieren“ erhält Datei, Leseposition und Tastaturfokus. „Akzeptiert“ nimmt die Bestätigung zurück. „Nächste offene Datei“ erscheint nur bei weiteren offenen Treffern und folgt der gefilterten Reihenfolge, am Listenende wieder von vorn (Q70).
- [x] „Dateien filtern …“ durchsucht Dateinamen und Pfade einschließlich alter Namen bei Umbenennung. Die Suche ignoriert Großschreibung. Die Liste zeigt Trefferzahl und Leerzustand, die Navigation durchläuft nur Treffer. Esc leert die Suche (Q28).
- [x] Nur ein ausdrücklicher Klick markiert die konkrete Dateiversion. „Noch nicht akzeptiert“ und „Erneut geändert“ verwenden denselben Stand wie der Zähler. Die letzte Akzeptanz lässt den Diff geöffnet und entfernt die Weiter-Aktion.
- [x] Datei, Filter, Gruppierung nach Datei oder Anforderung, Modus und Scrollposition pro Ticket lokal wiederherstellen, sofern der Inhalt gleich ist. Filter, die die gewählte Datei verbergen, beim Fortsetzen zurücksetzen.
- [x] Komponententests prüfen die Reihenfolge 2 → 3 → 1, geänderte Inhalte, Filter ohne Treffer, Tastatur und zwei Tickets mit gleichnamigen Dateien. Die Ticketabnahme bleibt unberührt.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · 92948547b · gebaut in Welle 5, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-17 Review-Befund behoben: Lesefehler der Datei-Abnahmen meldet 'nicht lesbar' und überschreibt nichts (3446cb06e)
