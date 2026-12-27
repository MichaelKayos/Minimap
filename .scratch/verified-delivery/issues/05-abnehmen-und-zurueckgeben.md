---
stage: verify
---

# 05: Abnehmen und Zurückgeben

**What to build:** Ticketentscheidung und Rückgabe für explizit gewählte Prüfnotizen umsetzen. Eine neue Session mit der Vorlage Nacharbeit kann nach erfolgreichem Schreiben starten.

Plan: [Prüfen und Abnehmen](../spec.md), Q4, Q16, Q19, Q22, Q24, Q64, Q68, Q69. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 04, aenderungen-pruefen/07

**Status:** ready-for-agent

## Abnahmekriterien

- [x] „Abnehmen“ setzt `**Status:** resolved` und `resolved_from` wie das Schließen im Board; bei offenen Kriterien, fehlenden oder veralteten Belegen fragt Minimap einmal nach und nennt die Zahl („2 Kriterien ohne Beleg. Trotzdem abnehmen?“).
- [x] „Zurückgeben …“ öffnet einen Dialog mit Pflichtfeld „Nacharbeitsauftrag“ und den offenen Prüfnotizen des Tickets (an- und abwählbar); bestätigt schreibt Minimap einen datierten Eintrag unter `## Comments` (Grund, Prüfnotizen als `Datei:Zeile (alt/neu) — Text` oder `Gesamtes Ticket — Text`; erst hier gelangen Prüfnotizen ins Ticket, Q19), setzt `stage` auf die Bauspalte und behält den Status.
- [x] Der Dialog „Zurückgeben“ bietet „Danach Session starten“ mit der Vorlage „Nacharbeit“ an (Q16, Q22). Mit Haken startet erst nach erfolgreicher Rückgabe eine neue Session, ohne weiteren Dialog. Ohne Haken, bei Abbruch oder Schreibfehler startet keine Session. Minimap schreibt nie in eine laufende Session.
- [x] Die eingebaute Vorlage „Nacharbeit“ (Einstieg `ticket`, de und en) bittet, den letzten Rückgabe-Kommentar abzuarbeiten, die Belege zu erneuern und das Ticket wieder in die Prüfspalte zu schieben.
- [x] Ohne Prüfspalte in der Konfiguration erscheinen beide Knöpfe nicht. Minimap schreibt dabei nur ins Ticket, nie in Git.
- [x] Unit-Tests für das Schreiben ins Ticket (reine Funktion in `src/shared/workflow/`), Route und Dialog; ein E2E-Fall für Zurückgeben mit neuer Session gegen den Fake-`claude`.
- [x] Der Rückgabedialog zeigt nicht leere Entwürfe als „Entwurf“ und wählt sie vor (Q24). Beim Bearbeiten einer Notiz erscheint nur die neue Fassung. Abgewählte Entwürfe bleiben lokal.
- [x] Fehlen alle Kriterien, nennt die Bestätigung das ausdrücklich. Sie zählt offene Prüfnotizen und Entwürfe. Die Bestätigung nennt den Commit und die Zahl offener Änderungen, sofern bekannt. Bei Warnungen liegt der erste Fokus auf „Abbrechen“.
- [x] Nach der Rückgabe zeigt das Ergebnis, ob die Nacharbeit gestartet wurde.
- [x] Zeilennotizen mit gleicher Nummer auf beiden Seiten des Diffs im Dialog und im Rückgabekommentar durch alt/neu unterscheiden. Für ausgewählte Kontextnotizen Bezug und Stand angeben.
- [x] Im Reiter „Abnahme“ folgt die Entscheidungszeile auf die offenen Punkte. Danach kommen die aufklappbaren Abschnitte. Änderungen, Prüfnotizen und Runbook zeigen die Ticketaktionen in einer eigenen Zeile unter dem Inhalt. Kein Aktionsknopf in der Titelleiste, auch nach der Entscheidung. Komponententests prüfen alle vier Reiter. „Ticket abnehmen“ und „Datei akzeptieren“ im Diff wirken unabhängig voneinander (Q68, Q69).
- [x] Das Ergebnis nennt geschlossenen Status, Zeit, Stand und beim Schließen offene Punkte. Der Eintrag verschwindet aus der Prüfliste. Ein Fehler oder eine veraltete Dateifassung lässt die Eingaben bestehen.
- [x] E2E mit Fake-Session prüft Abbruch, Konflikt, Rückgabe mit und ohne Start sowie Fehler nach erfolgreichem Schreiben. Kein doppelter Start bei wiederholtem Klick.

## Comments

- 2026-12-15 · Erweiterungen folgen in 21 (historischer Stand), 22 (Auftrag), 28 (Schnellabnahme) und 08 (Chat).

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · 91f2ce442, adb475120 · gebaut in Welle 8, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md). Bei paralleler Session bleibt die Sicherheitsabfrage erhalten.
- 2026-12-17 Review-Befund behoben: Rückgabe nicht mehr blockiert durch liegengebliebene Vormerkung, Notizübergabe atomar mit Verlauf; offene Chatfrage mit eigenem Grund (ef885b468)
