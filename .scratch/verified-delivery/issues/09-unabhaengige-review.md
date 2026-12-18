---
stage: verify
---

# 09: Unabhängige Review nach der Umsetzung

**What to build:** Eine eigene Session prüft den gelieferten Stand anhand des ursprünglichen Auftrags und gibt dem Menschen ein Urteil (Q39).

Plan: [Prüfen und Abnehmen](../spec.md), Q4, Q14, Q33, Q35, Q39, Q74. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 26, 15, 04

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Der automatische Start nach der Umsetzung lässt sich konfigurieren. Ist er ausgeschaltet, entsteht keine automatische Review-Session.
- [x] Eine neue Session erhält den vereinbarten Auftrag, die Kriterien, den Prüfstand und die tatsächlichen Änderungen. Die Bewertung der umsetzenden Session wird ihr vor der eigenen Einschätzung nicht vorgelegt.
- [x] Die Session nutzt die vereinbarten Werkzeuge innerhalb der Freigaben. Sie ändert weder Code noch Ticket und startet keine Nacharbeit.
- [x] Das Ergebnis nennt die geprüfte Fassung, die eigenen Beobachtungen und die ungeprüften Punkte. Ein fehlender oder abgebrochener Check gilt nie als Bestätigung.
- [x] Die Prüfseite zeigt die Herkunft des Urteils. Nur der Mensch nimmt ab (Q4).
- [x] Nur beim Übergang einer Umsetzung in die Prüfspalte und bei aktivierter Option höchstens einmal je Ticket und Fassung starten. Keine Kaskade nach eigenem Urteil.
- [x] Test mit Fake-Runner für aus, ein, Entzug der Freigabe, doppelte Beobachtermeldung, Abbruch und zwischenzeitlich geänderten Stand. Beim bloßen Anzeigen des Urteils weder Status noch Ticket ändern.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · 6cc7c03cd · gebaut in Welle 7, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md). Schreibschutz mit einem echten Anbieter separat prüfen.
- 2026-12-17 Review-Befund behoben: Bericht und Abbruch hängen an der Code-Fassung statt am Ticket-Hash; nur ein fertiger Bericht sperrt dieselbe Fassung, abgebrochene Läufe wiederholen sich beim nächsten Übergang; alte Ansprüche werden beim Schreiben entfernt; Schalter liefert Ergebnis mit Grund und wird im Ausgabestrom höchstens alle 500 ms gelesen (e15d38651)
- 2026-12-17 Review-Befund behoben: Prüfmaterial einmal kodiert und samt Auftrag im Budget, `issues/assets/` ausgelassen, binäre Dateien als `binary` gelistet; Auftrag je Sprache aus `shared/workflow/independent-review.ts` (742dd8df3, e15d38651)
- 2026-12-17 Review-Befund behoben: die Review liest Liste und Diffs aus eigenem Stand, ein Neuladen der Ansicht stört sie nicht (ac1914f75)
- 2026-12-17 Review-Befund behoben: nicht gezeigte binäre Dateien stehen im Bericht immer unter ungeprüft; eine schon übernommene Empfehlung wird nicht noch einmal ins Ticket geschrieben (746b7061c)
- 2026-12-17 Review-Befund behoben: Fachlogik aus IPC-Routen und app/ in Funktionsordner verschoben (workflow/, independent-review/), Verhalten unverändert (2d7bc3655)
- 2026-12-17 Review-Befund behoben: Auftrag der Review als Text für claude im Lint zugelassen; Prompt-Bau aus `material` gelöst (bc7d8106c, 206d644ef)
