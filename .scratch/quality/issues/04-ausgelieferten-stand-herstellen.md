# 04: Ausgelieferten Stand herstellen und prüfbar machen

**Früher:** `technik/24`, davor `feinschliff/01`

**What to build:** Was im Arbeitsordner läuft, ist das, was `package.json` festlegt, und ein Befehl prüft alles, was CI prüfen würde. Befunde Q1, Q3, Q9, Q15, Q16 in der [Review](../specs/feinschliff-review.md).

1. `npm ci`. Danach zeigt `npm ls node-pty` die festgelegte Beta ohne „invalid“.
2. Skripte in `package.json`:
   - `check`: `npm ls --depth=0`, Typprüfung, ESLint, Unit-Tests.
   - `check:full`: `check`, dann `test:e2e`, dann `build:win`.
3. `scripts/check-win-package.mjs` vergleicht die Version von `node-pty` im Paket mit `package.json` und prüft, dass `conpty.node` da ist.
4. Der PTY-Helfer schreibt beim Start eine Zeile ins Protokoll: Version von `node-pty`, ob das mitgelieferte ConPTY benutzt wird.
5. `.gitattributes`: Text mit LF, `src/main/adapters/claude-cli/samples/**` mit `-text`. Dateien mit gemischten Zeilenenden einmal bereinigen.
6. `electron`, `@xterm/*` und `@anthropic-ai/claude-agent-sdk` genau festlegen, ohne Zirkumflex.
7. Mit der Beta neu laufen lassen: `check:full`, dazu E2E dreimal hintereinander. Die Notiz „E2E nach node-pty 1.2.0-beta.19“ in `architecture/05` berichtigen.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] `npm ls node-pty` zeigt die festgelegte Version ohne Fehler
- [x] `npm run check` und `npm run check:full` gibt es und sie sind grün
- [x] E2E dreimal hintereinander grün auf der Beta, Ergebnis unter „Comments“. Ist ein Fall rot, steht er mit Fehlerbild dort
- [x] `check-win-package.mjs` scheitert, wenn das Paket eine andere `node-pty`-Version enthält (einmal mit Absicht ausgelöst)
- [x] `main.log` enthält die Zeile mit Version und ConPTY
- [x] `git ls-files --eol` zeigt keine Datei mit gemischten Zeilenenden außer den Aufzeichnungen
- [x] Notiz in `architecture/05` beschreibt, auf welcher Version welche Läufe waren

## Comments

- Der Live-Test der Review lief mit 1.1.0 und einem Helfer: zwei Sessions, Teilen, Größe ändern, kein Absturz. ADR 0006 nennt den Absturz als Grund für die Beta. Tritt er mit 1.1.0 nicht mehr auf, hier notieren (Entscheidung F-1).
- 2026-12-04, umgesetzt: `npm ci` installierte 1.2.0-beta.19, `npm ls node-pty` ohne Fehler. `electron` 45.5.0, `@xterm/*` und das Agent SDK 0.3.332 stehen ohne Zirkumflex, Lock-Datei angepasst. `.gitattributes` (LF, Aufzeichnungen `-text`); bereinigt wurden neun Dateien, übrig sind nur die vier Aufzeichnungen in `claude-cli/samples`.
- `npm run check`: 73 Dateien, 668 Tests grün. `check:full` lief in seinen Teilen nacheinander: `check`, dreimal `test:e2e`, `build:win` mit Paketprüfung, alles grün.
- E2E dreimal hintereinander auf der Beta: je erste Stufe 59/59 und zweite Stufe 2/2 (2:25, 2:12, 2:14 min). Nur die zweite Stufe nutzt node-pty wirklich (echte Plattform); die erste läuft mit Ersatz-Plattform.
- Paketprüfung absichtlich ausgelöst: Kopie des Pakets mit `node-pty` 1.1.0 ergab `node-pty im Paket ist 1.1.0, package.json legt 1.2.0-beta.19 fest`, Exit 1.
- Paketierte App gestartet: `main.log` enthält `{"level":"info","operation":"ConPTY-Helfer gestartet","nodePty":"1.2.0-beta.19","conpty":"mitgeliefert"}`. Nach dem Schließen des Fensters lief kein `Minimap.exe` mehr.
- F-1: 1.1.0 mit einem Helfer wurde hier nicht erneut auf Stabilität geprüft; die Beta bleibt wie ADR 0006. Keine Frage an den Nutzer nötig.
