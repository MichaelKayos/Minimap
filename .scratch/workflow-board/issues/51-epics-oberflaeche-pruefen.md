# 51: Epics in der Oberfläche auf macOS und Windows prüfen

**What to build:** Ein Mensch prüft Epic-Karten, Navigation, Suche und die Dialoge zum Anlegen und Zuordnen auf macOS und Windows.

**Type:** review

**Blocked by:** 49, 50

**Status:** ready-for-human

Entscheidungen 5–15 in [`../spec.md`](../spec.md), „Epics (Ticket 48)“.

## Abnahmekriterien

- [ ] In einem Repo mit mehreren Epics (eines leer, eines mit nur eingestellten Features, ein unbekanntes) stimmen Reihenfolge, Zähler und Hinweise auf beiden Systemen.
- [ ] Epic öffnen, Feature öffnen, zurück ins Epic und nach oben funktioniert mit Maus und Tastatur.
- [ ] Eine Suche nach einem Epic-Titel zeigt das Epic und seine Features mit „in <Epic>“.
- [ ] Epic anlegen, umbenennen, löschen und Features zuordnen ändern laut `git diff` nur `epics` in `workflow.json` und die Zeilen `epic:`.
- [ ] Hell, dunkel, schmales Fenster: nichts läuft über, der Status ist auch als Wort lesbar.

## Comments
