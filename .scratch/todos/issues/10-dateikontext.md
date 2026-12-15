# 10: Projektdateien als Kontext referenzieren

**What to build:** Füge die Dateiauswahl für Haupt- und Unter-Todos zwischen Beschreibung und den übrigen Abschnitten ein.

**Type:** task

**Blocked by:** 09

**Status:** ready-for-agent

Plan: [Persönliche Todos](../specs/umsetzung.md), Q01, Q02, Q03, Q07, Q08, Q24.

Einstieg über src/main/ports/environment-files.ts, src/renderer/src/components/workflow/TicketReferences.vue, #detail=1. [Abgenommene Abläufe](../prototype/todos/README.md).

## Abnahmekriterien

- [ ] Der echte Explorer-Zugang liefert Dateien des aktuellen Checkouts. Suche nach Namen und Pfad, Mehrfachauswahl über mehrere Suchläufe und Deduplizierung sind getestet.
- [ ] Übernehmen und Entfernen ändern ausschließlich den Entwurf. Speichern erhält eindeutige relative Pfade. Abbrechen schreibt nichts.
- [ ] Tests prüfen fehlende Dateien, Verzeichnisse, absolute Pfade, Traversierung, ausbrechende Symlinks und einen Worktree mit abweichenden Dateien. Keine Dateiinhalte im Todo-Speicher.
- [ ] Die Auswahl zeigt Dateiname und relativen Ordner, Anzahl der Treffer und ausgewählten Pfade sowie einen Leerzustand. Zwei Dateien gleichen Namens aus unterschiedlichen Ordnern lassen sich getrennt auswählen. Mehrere Suchbegriffe filtern gemeinsam, beide Pfadtrenner funktionieren.
- [ ] Prüfe Suche, Auswahl per Tastatur, Abbruch der Auswahl sowie das Entfernen eines einzelnen Verweises mit anschließendem Abbruch des Formulars. Der Test verwendet echte temporäre Projektpfade statt des eingebetteten Prototyp-Index.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Freigabe durch den Nutzer.
