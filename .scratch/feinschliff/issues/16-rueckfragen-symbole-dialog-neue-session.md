# 16: Rückfragen, Symbole und der Dialog „Neue Session“

**What to build:** Dieselbe Sache sieht überall gleich aus: ein Symbol für „Beenden“, ein Muster für Rückfragen und Fehler, und der Dialog erklärt seine Auswahl. Befunde U8 bis U13.

1. **Symbole** (U9): „Session beenden“ ist überall das Quadrat, auch auf der Kachel. „Aus der Liste entfernen“ auf der Startseite ist ein ×. Der Papierkorb kommt nicht mehr vor.
2. **Ein Muster für Meldungen** (U8): Fehler des Hauptprozesses, die zu einem Fenster gehören (Beenden gescheitert, Ordner nicht lesbar, Fehler aus dem Explorer-Menü), gehen als Hinweis in dieses Fenster. System-Dialoge bleiben nur, wo es kein Fenster gibt, und für die Rückfrage beim Beenden der App.
3. **Rückgängig:** Der Hinweis „Session beendet“ hat einen Knopf „Fortsetzen“. Hinweise bleiben stehen, solange die Maus darauf liegt.
4. **Dialog „Beenden“:** Der Knopf ist als gefährlich gestaltet, der Fokus liegt auf „Abbrechen“. Alle Dialoge zeigen ihre Tasten wie der Dialog „Neue Session“ (Esc, Enter).
5. **Dialog „Neue Session“** (U11): Jede Berechtigung hat eine Zeile Erklärung, der rohe Wert bleibt daneben in Schreibmaschinenschrift. „Standard“ sagt, was der Standard gerade ist, statt „Standard (auto)“ neben „auto“. Modelle mit ihrem Namen. Feld „Aufwand (Effort)“.
6. **Schnellstart zeigt seine Wahl** (U10): Weicht die gemerkte Wahl vom Standard ab, steht sie blass auf der Karte („opus · plan · src/api“), mit „zurücksetzen“ im Dialog.
7. **Listen** (U13): „Archiv“ zeigt seine Zahl und ist bei 0 aus. Ein Eintrag öffnet die Leseansicht. „Beendet“ zeigt je Eintrag die letzte Aktivität und eine Zeile der letzten Nachricht, neueste zuerst.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Suche im Quelltext: Das Papierkorb-Symbol kommt nicht mehr vor
- [ ] E2E: Beenden einer Session scheitert. Die Meldung erscheint im Fenster, kein System-Dialog
- [ ] E2E: „Fortsetzen“ im Hinweis nach dem Beenden setzt die Session fort
- [ ] E2E: Dialog „Beenden“ öffnet mit Fokus auf „Abbrechen“, Enter beendet nicht
- [ ] Dialog „Neue Session“: jede Berechtigung mit Erklärung in beiden Sprachen, Screenshot unter `assets/`
- [ ] E2E: nach einer Wahl im Dialog zeigt die Karte sie, „zurücksetzen“ entfernt sie
- [ ] E2E: Eintrag im Archiv öffnet die Leseansicht, „Beendet“ zeigt Datum und letzte Nachricht

## Comments

- Der E2E-Fall „beendet eine Session über den Papierkorb auf der Kachel“ ist zeitweise rot (`architektur/10`). Beim Umbau des Symbols die Ursache suchen, nicht nur den Namen des Falls ändern.
