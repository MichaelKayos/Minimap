# 21: Verfehlte Zielwerte und die Bremse: entscheiden

**What to build:** Mit den Werten aus 19 entscheidet der Nutzer, welche verfehlten Zielwerte aus `specs/windows-terminal.md` Abschnitt 6 er annimmt und ob die Bremse für die PTY gebaut wird.

**Type:** grilling

**Blocked by:** 19

**Status:** ready-for-human — Luis entscheidet

## Fragen

1. **Erste Ausgabe nach dem Start der PTY:** Ziel unter 300 ms, gemessen im Median 348 bis 365 ms (`terminal/17`). Der Rest liegt in `claude attach`, nicht in Minimap. Ziel anpassen oder als verfehlt stehen lassen?
2. **Erster ConPTY-Start:** In einer Aufzeichnung war das erste Terminal 18 ms langsamer als der Median der folgenden, obwohl der Helfer schon stand (`terminal/10`). Gilt das als „nicht langsamer“?
3. **Bremse (Schritt 3 aus `terminal/10`):** nicht gebaut, weil keine Aufgabe über 50 ms und keine wachsende Schlange gemessen wurde. Bauen, falls 19 etwas anderes zeigt, sonst endgültig lassen?

## Abnahmekriterien

- [ ] Die Entscheidungen zu 1 bis 3 stehen unter „Comments“ von `terminal/10` und `terminal/12`; ein angepasstes Ziel steht in `../specs/windows-terminal.md` Abschnitt 6
- [ ] Soll die Bremse kommen, gibt es dafür ein Ticket in diesem Bereich

## Comments
