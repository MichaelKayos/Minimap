---
stage: verify
---

# 07: Ticket- und Zeilennotizen auf der Prüfseite

**What to build:** Den Reiter Prüfnotizen und den Editor am Rand des Diffs mit der lokalen Ablage verbinden. Für weitere Bezüge eine gemeinsame Eingabe anbieten.

Plan: [Prüfen und Abnehmen](../../verified-delivery/spec.md), [Bereich](../spec.md), Q19, Q24, Q29, Q45, Q57, Q71. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 05, verified-delivery/04

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Eine Zeilennotiz entsteht über einen Knopf am Zeilenrand oder eine Auswahl von Zeilen und eine Tastenkombination; sie trägt Datei, Zeilen, Seite (alt oder neu), Text und den Inhalt der Zeilen, an denen sie hängt.
- [x] Entwürfe je Datei, Zeile und Seite erhalten. Eine entfernte und eine hinzugefügte Zeile mit gleicher Nummer sind im zugänglichen Namen und in der Liste durch alt/neu unterscheidbar.
- [x] Ticketnotizen ohne Datei oder Worktree anlegen, bearbeiten und löschen.
- [x] Ticketnotizen stehen vor den nach Datei gruppierten Zeilennotizen. Pfade und Texte brechen um, Absätze bleiben erhalten. Die letzte Notiz ist auch in kleinen Fenstern ganz erreichbar.
- [x] Die Liste der Prüfnotizen zeigt ihren Bearbeitungsstand und den Bezug zum Ticket oder zur Diff-Zeile (Q29, Q45).
- [x] Ticket- und Zeilennotizen in der Prüfseite ohne Zustellung erstellen, bearbeiten und löschen. Für den Rückgabedialog die Auswahl samt Entwürfen und den Bezug bereitstellen. Die Übernahme in den Kommentar erfolgt in verified-delivery/05.
- [x] Ein Tabstopp erreicht die Zeilenaktionen, Pfeile wählen die Zeile. Tests prüfen Wechsel zwischen Datei und Reiter, zusammengesetzte Zeilenschlüssel, Textumbruch und Tastaturfokus.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · 15a3b5b72, 5128dd866, 687113107 · gebaut in Welle 7, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
