---
stage: verify
---

# 08: Ein Inbox-Chat für alle Prüfnotizen eines Tickets

**What to build:** Den gemeinsamen Ticket-Chat in der rechten Seitenleiste öffnen, Rückfragen ausdrücklich senden und zur ursprünglichen Notiz zurückkehren.

Plan: [Prüfen und Abnehmen](../spec.md), Q30, Q31, Q32, Q45, Q51, Q57, Q76. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 20, aenderungen-pruefen/07, 05

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Der Chat öffnet rechts über „Chat“ am Ticket und bei der einzelnen Notiz. Die Inbox führt denselben Verlauf. Sprünge zwischen Notiz, Zeile und Chat erhalten die Zuordnung zu alter oder neuer Zeile.
- [x] Weder Anlegen noch Bearbeiten, Löschen, Öffnen oder Verknüpfen erzeugt eine Zustellung. Erst „Senden“ an einen ausgewählten Empfänger nutzt die reguläre Inbox-Zustellung. Entwurf, Wartezustand und Antworten bleiben erkennbar.
- [x] Bei fehlender Inbox oder einem Schreibfehler bleibt die Notiz erhalten. Ein fehlender Chat-Verweis wird nicht als erfolgreich gespeichert angezeigt.
- [x] UI-Texte in de und en. Tests prüfen Trennung nach Ticket, Zuordnung über Neustarts, die ausbleibende Aktivierung beim Speichern und den Rückweg zur Notiz. Ein E2E-Fall nutzt die Fake-Inbox.
- [x] Der Chat zeigt den Bearbeitungsstand je Prüfnotiz getrennt vom Zustellstatus. Antworten nach der Rückgabe bleiben vom damaligen Chatstand unterscheidbar. Sie ändern den bereits übergebenen Auftrag nicht nachträglich (Q43–Q45).
- [x] Ausstehende Rückfragen zeigen Empfänger und Wartezeit in der Inbox sowie vor Abnahme und Rückgabe. Später eingegangene Antworten bleiben der ursprünglichen Prüfung zugeordnet (Q51).
- [x] Notizen aus der geführten Prüfung und den Details gehören in denselben Chat je Ticket. Ein Sprung zum Ursprung berücksichtigt den Stand, an dem die Notiz entstanden ist (Q57).
- [x] Vor beiden Entscheidungen sind noch ausstehende Antworten sichtbar. Frage öffnen, abwarten oder bewusst fortfahren ist möglich. Der Entwurf der Rückgabe übersteht den Wechsel (Q51).
- [x] Die Prüfseite und die vorhandene Inbox verwenden denselben Thread. Ein E2E-Fall prüft Textauswahl, Fokus, Wartehinweis und den unveränderten Auftragsentwurf nach der Rückkehr aus dem Chat.
- [x] Ausstehende Rückfragen im Prüfmodell priorisieren. Ein Verweis öffnet die konkrete Frage und erhält den bisherigen Entwurf der Ticketentscheidung.

## Comments

- 2026-12-15 · Das lokale Journal ohne Zustellung gehört zu 20. Die Übergabe des Chatverweises an die Nacharbeit gehört zu 22.

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · 64609dd8e, 991d30b50, f16fc09d2 · gebaut in Welle 9, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-17 Review-Befund behoben: Offene Frage verwerfbar, Senden je Ticket nacheinander, kaputter Verweis sperrt nur sein Ticket (bbdc37f47)
