# 36: Shell übersteht das Neuladen des Fensters

**What to build:** Lädt das Fenster neu, laufen seine Shells weiter: Der Hauptprozess hält sie und einen Puffer der letzten Ausgabe, der Renderer verbindet sich danach wieder und zeigt Kachel, Feld und Ausgabe wie zuvor.

**Type:** task

**Blocked by:** 29

**Status:** needs-triage

Plan: [Shell](../specs/shell.md), Entscheidung 3. Research: [Terminals einbetten](../research/terminal-einbettung-best-practices.md), Abschnitt 6, Nr. 14 (VS Code: wiederverbinden mit Frist, Serialize-Addon).

## Abnahmekriterien

- [ ] Nach dem Neuladen des Fensters stehen alle Shells wieder da, mit Titel, Zustand, Ordner und der letzten Ausgabe (Puffer im Hauptprozess, Größe begrenzt und im Ticket begründet).
- [ ] Ein Programm, das in der Shell läuft (`npm run dev`), läuft durch das Neuladen weiter; seine Ausgabe während des Neuladens geht nicht verloren, soweit der Puffer reicht.
- [ ] Verbindet sich der Renderer nicht binnen 60 s wieder, endet die Shell wie beim Schließen des Fensters (Entscheidung 15).
- [ ] Ein Neustart der App beendet die Shells weiterhin; es gibt kein Fortsetzen.
- [ ] Felder und Anordnung zeigen die Shells nach dem Neuladen wie vorher.
- [ ] Tests mit Fake-PTY für Wiederverbinden und Frist; E2E für Neuladen mit laufender Shell.
- [ ] `npm run check` und `npm run quality:change` grün.

## Comments
