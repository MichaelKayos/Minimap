---
stage: verify
---

# 21: Prüfstand bei Rückgabe sichern

**What to build:** Den ursprünglichen Auftrag und jede Rückgabe separat und unveränderlich für die Wiederprüfung festhalten.

Plan: [Prüfen und Abnehmen](../spec.md), Q33, Q43, Q45, Q76. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 05, 15, 20

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Jede Rückgabe hält den geprüften Code einschließlich geprüfter offener Änderungen, die Kriterien, Belege, Prüfnotizen und den damaligen Chatstand fest. Fehlende Quellen werden als solche kenntlich gemacht.
- [x] Bei erfolgreicher Rückgabe bleiben der Prüfstand und die übergebenen Notizen für die Wiederprüfung erhalten. Nur ausgewählte Notizen wechseln auf „Übergeben“. Abbrechen oder ein gescheiterter Schreibvorgang erzeugt keine erfolgreiche Rückgabe (Q43, Q45).
- [x] Das Ergebnis je erfolgreicher Rückgabe atomar zuordnen. Den Ticketstand und die gesonderte Auswahl für den Auftrag speichern. Bei Konflikt, Abbruch oder wiederholter Anfrage keine falsche oder doppelte Historie.
- [x] Wo ein Commit nicht ausreicht, den geprüften offenen Patch samt Inhalt der neuen Dateien lokal sichern. Unvollständige Quellen explizit als fehlend kennzeichnen. Tests für zwei Fassungen, verschwundene Worktrees und spätere Chatantworten.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · 44dc4d155, c7bdc380a, 9d0611873 · gebaut in Welle 9, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-17 Review-Befund behoben: Minimaps eigene Prüfartefakte (Ticket-Markdown, issues/assets/, issues/runbooks/) sperren Schnellabnahme, Wiederholung und Rückgabe-Snapshot nicht mehr (1aaea332d, 533f0af11); Rückgabe wird bei Abbruch oder Notizfehler am Kommentar wiederhergestellt und sperrt keine neue Rückgabe (ef885b468)
- 2026-12-17 Review-Befund behoben: Fachlogik aus IPC-Routen und app/ in Funktionsordner verschoben (workflow/, independent-review/), Verhalten unverändert (2d7bc3655)
