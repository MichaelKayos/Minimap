---
stage: verify
---

# 03: Diff-Ansicht im Feld

**What to build:** Den lesenden Worktree-Diff im Vorschaufeld mit der Git-Leiste teilen. Dateiwechsel und aufklappbare Abschnitte funktionieren ohne Ticket.

Plan: [Prüfen und Abnehmen](../../verified-delivery/spec.md), [Bereich](../spec.md), Q2, Q21, Q25. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Prüfung und die Git-Leiste verwenden denselben Feldkopf aus `GitDiffPane.vue` mit `pane-bar.css` und dieselbe `GitDiffTable.vue` (Q21). Gleiche Hunks zeigen dieselben Nummern, Zeichen, Farben und Bezeichnungen für Screenreader. Erweiterungspunkte für Zeilenaktionen bleiben in der Git-Leiste inaktiv.
- [x] Der Diff zeigt Zeilennummern alt und neu, `+` und `−` als Zeichen vor der Zeile (Farbe nur zusätzlich) und eingeklappte unveränderte Abschnitte mit „n Zeilen“ zum Aufklappen.
- [x] Im Kopf: Pfad, Art als Wort („geändert“, „neu“, „gelöscht“, „umbenannt: alt → neu“), Zeilen dazu und weg, „Datei n von m“ mit Vor und Zurück (auch per Tastatur), Umschalter „Diff | Datei“.
- [x] Gründe als Wort ohne erklärende Sätze („Zu groß“, „Binärdatei“, „Nicht lesbar“, „Basis unbekannt“), beim Lesen „Wird gelesen …“ mit Kreis.
- [x] Unit-Tests für die Komponente und die reine Aufbereitung; ein E2E-Fall in den Worktree-Fällen.
- [x] Auf schmalen Flächen startet die Dateiliste eingeklappt (Q25). „Dateien“ öffnet sie. Position und beide Navigationsknöpfe bleiben auch bei geschlossener Liste sichtbar.
- [x] Beim Wechsel zwischen zwei lesbaren Dateien bleibt die Ansicht Diff oder Datei erhalten. Alt+↑/↓ wechselt die Datei, der Fokus bleibt bei der Navigation. Für gelöschte Dateien die Dateiansicht sperren.
- [x] Komponententests prüfen zugängliche Namen für alte und neue Zeilen, Fokusfolge und Texte aus beiden Katalogen.

## Comments

- 2026-12-15 · Manuelle Gegenprobe mit Screenreader an einer gelöschten und einer hinzugefügten Zeile. Die Ticketakzeptanz folgt in 06.

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · c63de75aa, 9ca7e02a2 · gebaut in Welle 3, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
