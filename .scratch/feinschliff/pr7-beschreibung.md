# Entwurf: neue Beschreibung für PR 7

Nicht gesendet. Das Repository gehört nicht diesem Agenten; Luis oder der Besitzer setzt den Text ein (etwa `gh pr edit 7 --body-file .scratch/feinschliff/pr7-beschreibung.md` ohne diese Kopfzeilen).

---

## Minimap unter Windows, Umbau und Feinschliff

> **CI läuft für diesen PR nicht** (GitHub Actions startet keine Läufe, siehe `.scratch/architektur/issues/02`). Stattdessen lief lokal unter Windows 11: `npm run check:full` (Lint, Typen, 919 Unit-Tests, E2E in vier Stufen, `build:win`, Rauchtest des Pakets), die E2E dreimal hintereinander grün und die paketierte App mit echtem `claude`. Auf macOS lief nichts davon.

102 Commits gegenüber `main`, 559 Dateien. Der Branch setzt vier Pläne um:

| Plan | Inhalt |
|---|---|
| [`docs/review/spec.md`](docs/review/spec.md), `.scratch/architektur/` | Architektur: Vertrag zwischen Haupt- und Renderer-Prozess (valibot), Fenster-Scope, Adapter je Plattform |
| [`.scratch/windows-terminal/spec.md`](.scratch/windows-terminal/spec.md) | Terminals unter Windows: ein ConPTY-Helfer (node-pty 1.2.0-beta.19) für alle Sessions, Bündeln der Ausgabe, Größe erst am Ende des Ziehens, WebGL |
| `.scratch/i18n/` | Deutsch und Englisch, Wechsel ohne Neuladen |
| [`.scratch/feinschliff/spec.md`](.scratch/feinschliff/spec.md) | 25 Tickets: Kaltstart, leere und Fehlerzustände, Tastatur, Menüs, Rückfragen, Paket, Messung |

Stand und offene Punkte: [`.scratch/feinschliff/abschluss.md`](.scratch/feinschliff/abschluss.md). Kurz:

- **Gemessen** (Paket, Windows, 8 GB): Klick bis Rahmen 21 ms, eine Größenänderung je Terminal beim Ziehen, ein Hilfsprozess, Paket 381 MB statt 423 MB. Verfehlt: erste Ausgabe 348–365 ms (Ziel 300), Hauptschleife mit zehn Sessions (Rechner ohne freien Speicher).
- **Braucht einen Mac:** alles unter macOS (`.scratch/windows-terminal/issues/10`, `.scratch/nachlauf/issues/03`).
- **Braucht einen Menschen unter Windows:** Start per Doppelklick, Ziehen aus dem Explorer, Snipping Tool, Kontrastmodus.
- **Folgearbeit:** `.scratch/nachlauf/` (IPC härten, kleine Fehler aus der Review).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
