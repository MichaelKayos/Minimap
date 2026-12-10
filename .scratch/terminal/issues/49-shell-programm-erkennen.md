# 49: Erkennen, ob in der Shell ein Programm läuft

**What to build:** Minimap weiß je Shell, ob in ihr gerade ein Programm läuft (ein Kindprozess der Shell). Das steuert nur die Rückfragen beim Schließen und Beenden; angezeigt wird es nicht.

**Type:** task

**Blocked by:** 42

**Status:** needs-triage

Plan: [Shell](../specs/shell.md), Entscheidung 8 und 9. Research: [Terminals einbetten](../research/terminal-einbettung-best-practices.md), Abschnitt 7, Nr. 13 (VS Code `terminal.integrated.confirmOnKill`, Prozessliste je System).

## Abnahmekriterien

- [ ] Je Shell gibt es die Frage „läuft ein Programm?“: Windows über die Prozessliste unter der Shell (oder das Job-Objekt aus Entscheidung 15), macOS und Linux über die Kinder der Shell-PID.
- [ ] Die Antwort kostet bei 20 Shells keine spürbare Zeit; sie wird erst beim Schließen oder Beenden geholt, nicht laufend.
- [ ] Kann Minimap es nicht feststellen, gilt „läuft“ (lieber einmal zu viel fragen).
- [ ] Tests mit Fake-Prozessliste je System.
- [ ] `npm run check` und `npm run quality:change` grün.

## Comments
