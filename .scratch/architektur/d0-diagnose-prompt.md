# Prompt: Terminal-Farben unter Windows auf einer zweiten Maschine eingrenzen (D0)

Diesen Text als Auftrag an Claude Code auf der Windows-Maschine geben, auf der Minimap die Terminals nur schwarz-weiß zeigt. Branch: `codex/windows-diagnostics`.

---

Du arbeitest in `Minimap` auf dem Branch `codex/windows-diagnostics` (vorher `git pull`). Lies `.scratch/architektur/issues/01-terminal-farben-unter-windows.md` ganz, dazu Abschnitt D0 in `docs/review/review.md` und Arbeitspaket 0.0 in `docs/review/spec.md`.

Ausgangslage: Auf einer anderen Windows-11-Maschine zeigt Minimap die Farben richtig, im Dev-Build wie in der gepackten App (`npm run build:win`), genau wie Windows Terminal. Dort kamen in der rohen PTY-Ausgabe von `claude attach` Truecolor-Folgen (`ESC[38;2;…m`) an, auch ohne `TERM`, auch bei kaltem Start der Session über Pipes, und auch mit `TERM=dumb`, `NO_COLOR=1` oder `FORCE_COLOR=0`. Auf **dieser** Maschine hat der Nutzer nur Schwarz-Weiß gesehen. Finde heraus, warum. Ändere keinen Produktcode, nur Diagnose.

Schritte:

1. `node --version` muss 24 sein. `npm ci`. Prüfe danach, dass `node_modules/electron/dist/electron.exe` existiert, sonst `node node_modules/electron/install.js`.
2. Wähle einen Ordner, dem Claude Code schon vertraut (sonst scheitert `claude --bg` mit „Workspace not trusted“). Frag den Nutzer, wenn keiner bekannt ist. Dann:
   `node scripts/diagnose-terminal-colors.mjs <Ordner>`
   Das startet zwei kurze Sessions ohne Nachricht, hängt sich an, zählt Farbfolgen und beendet sie wieder. Lies `bericht.json` und schau in die `.raw`-Dateien: Gibt es `ESC[38;2;…m` oder `ESC[3xm`?
3. Öffne eine Session in Windows Terminal: `wt.exe -w new claude attach <kurze ID>` (eine neue mit `claude --bg` im selben Ordner). Hat sie dort Farben? Screenshot.
4. Dieselbe Session in Minimap öffnen, in der Form, in der der Nutzer das Problem gesehen hat (gepackte App aus `dist\win-unpacked\Minimap.exe` nach `npm run build:win`, sonst `npm run dev`). Für die rohe Ausgabe vorübergehend in `src/main/terminals.ts` direkt in `pty.onData((data) => {` als erste Zeile einfügen und **nicht committen**:
   ```ts
   if (process.env['MINIMAP_PTY_LOG']) process.getBuiltinModule('node:fs').appendFileSync(`${process.env['MINIMAP_PTY_LOG']}/${session.attachId}.raw`, data)
   ```
   App mit gesetztem `MINIMAP_PTY_LOG=<Ordner>` starten, Session im Vollbild öffnen, eine kurze Nachricht schicken, Screenshot. Enthält die mitgeschriebene Datei Farbfolgen? Zeigt xterm.js sie? Prüfe in den DevTools der App (Strg+Umschalt+I, falls verfügbar) die Konsole auf „Terminal ohne WebGL“ oder andere Fehler.
5. Ordne das Ergebnis der Tabelle in Arbeitspaket 0.0 zu:
   - Farbfolgen kommen an, xterm.js zeigt sie nicht → Darstellung (WebGL, Grafiktreiber, Theme).
   - Keine Farbfolgen in Minimap, aber Farben in Windows Terminal → Umgebung von `claude attach`.
   - Keine Farben in beiden → Session/Claude Code selbst (Version, Einstellung `theme`, Umgebung beim Start).
   Wenn es keiner Zeile passt, beschreibe genau, was du siehst.
6. Nimm die temporäre Zeile wieder heraus (`git checkout src/main/terminals.ts`). Schreibe die Befunde unter `## Comments` in Ticket 01: Windows-Version (`bericht.json`), `claude --version`, die farbrelevanten Variablen aus dem Bericht, Zahl der Farbfolgen je Fall, Ergebnis von Schritt 3 und 4, deine Zuordnung zur Tabelle. Keine Zugangsdaten, keine Inhalte aus Transkripten. Screenshots nicht committen, nur beschreiben.
7. Committe nur die Änderung am Ticket („Ticket 01: Befund D0 auf zweiter Maschine“) und pushe auf `codex/windows-diagnostics`.
