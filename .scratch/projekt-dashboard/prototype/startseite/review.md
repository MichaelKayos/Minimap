# Review · Startseite

Verglichen mit Main `e51445ced` und dem ersten Entwurf in PR 60 (`33ca8e96d`). Die [Recherche](../../research/projekt-dashboard/iterations/ITER-02/research.md) beschreibt die noch ausstehenden Nutzertests.

## Standards

- Der HTML-Entwurf der ersten Runde bleibt gemäß [Rezept](../../../../docs/howto/clickdummy.md) erhalten. Runde 2 nutzt die Werkbank mit Lastdaten und Randfällen. Das Panel verlinkt die Zustände über den Hash.
- Der Composer hat gemäß [Designregeln](../../../../DESIGN.md) einen Rahmen ohne Schatten. Statusfarben stehen neben Wörtern. Bei unbekanntem Status entfallen die Farben. Die Prüfspalte bleibt neutral.
- Das Review fand einen überschreibbaren Entwurf bei der ersten Ordnerwahl und doppelt gepflegte Prüfzahlen. Die Projektwahl erhält vorhandene Entwürfe. Beide Anzeigen beziehen ihre Zahl aus derselben Liste. Workspace und Board hängen nicht mehr von der Reihenfolge der Sprungmarken ab.

## Spec

- [Entscheidungen 1 bis 6](../../spec.md#entscheidungen) bleiben für Runde 1 erhalten. Runde 2 testet eine gemeinsame Oberfläche für Projektwahl und Ordnerüberblick. Ob sie auch beim Öffnen eines Ordnerfensters die erste Ansicht werden soll, bleibt zu prüfen.
- Vor der Korrektur zeigten Projektauswahl und Übersicht bei Last 3 bzw. 23 Prüfungen. Jetzt sind es an beiden Stellen 23. Sessions und Tickets sind aus den Listen heraus anwählbar. Die Projektwahl zeigt zusätzlich laufende Arbeit und Board-Fortschritt.
- Der Klick auf ein Ziel endet in einer Vorschau. Die echte Rückkehr zum Workspace, der Vergleichszeitpunkt über Neustarts und die Datenkosten bei vielen Ordnern lassen sich damit nicht beurteilen. Der Abstand zum produktiven Schnellstart ist erst nach den drei Vergleichsaufgaben messbar.
