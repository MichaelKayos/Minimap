# Fixtures für eine neue Version von Claude Code aufzeichnen

Die Tests lesen die Ausgabe von `claude` aus `fixtures/claude-cli/<version>/` (je Version ein Ordner, die erwarteten Werte unter `fixtures/claude-cli/expected/`). Kommt eine neue Version, zeichnet ein Skript die Ausgaben neu auf, die ohne Modell auskommen.

## Ablauf

1. Die neue Version installieren; `claude --version` nennt sie, etwa `2.1.341`.
2. Aufzeichnen: `node scripts/fixtures/record-claude-cli.mjs fixtures/claude-cli/2.1.341`. Der Ordnername muss die gemeldete Version sein, und der Ordner muss leer sein oder fehlen; das Skript überschreibt nichts.
3. Die Aufnahmen lesen und anonymisieren. Sie enthalten Pfade, Namen und IDs der eigenen Sessions (Beispiel: `D:\Projects\test`, `Probe`).
4. Eine Datei unter `fixtures/claude-cli/expected/<version>.json` mit den erwarteten Werten schreiben, wie bei `2.1.336.json`, und den Test in `tests/unit/shared/claude/claude-cli.test.ts` laufen lassen: `npx vitest run --project node tests/unit/shared/claude tests/unit/main/adapters/claude-cli`.
5. Weicht die neue Ausgabe ab, steht es im Protokoll der App: die Version einmal je Start (`Claude Code`), unbekannte Arten, Status und Zeilen als `Abweichung von Claude Code`, je Art einmal und ohne Inhalt.

## Was das Skript aufruft

Nur Befehle, die kein Modell anfragen, nichts kosten und nichts in Claude Code ändern:

| Datei | Befehl |
|---|---|
| `agents.json` | `claude agents --json` |
| `agents-all.json` | `claude agents --json --all` |
| `attach-help.stdout.txt` | `claude attach --help` |

Von Hand bleiben die Aufnahmen mit `claude --bg` (`bg*.txt`, `bg-resume-copy*.txt`) und Listen mit besonderen Zuständen (`agents-states.json`, `agents-all-stopped.json`). Sie entstehen aus echten Sessions, die ein Modell anfragen oder erst in den Zustand `blocked`, `stopped` oder `failed` geraten müssen.
