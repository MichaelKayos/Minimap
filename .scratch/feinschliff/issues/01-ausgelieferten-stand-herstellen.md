# 01: Ausgelieferten Stand herstellen und prüfbar machen

**What to build:** Was im Arbeitsordner läuft, ist das, was `package.json` festlegt, und ein Befehl prüft alles, was CI prüfen würde. Befunde Q1, Q3, Q9, Q15, Q16 in der [Review](../review.md).

1. `npm ci`. Danach zeigt `npm ls node-pty` die festgelegte Beta ohne „invalid“.
2. Skripte in `package.json`:
   - `check`: `npm ls --depth=0`, Typprüfung, ESLint, Unit-Tests.
   - `check:full`: `check`, dann `test:e2e`, dann `build:win`.
3. `scripts/check-win-package.mjs` vergleicht die Version von `node-pty` im Paket mit `package.json` und prüft, dass `conpty.node` da ist.
4. Der PTY-Helfer schreibt beim Start eine Zeile ins Protokoll: Version von `node-pty`, ob das mitgelieferte ConPTY benutzt wird.
5. `.gitattributes`: Text mit LF, `src/main/adapters/claude-cli/samples/**` mit `-text`. Dateien mit gemischten Zeilenenden einmal bereinigen.
6. `electron`, `@xterm/*` und `@anthropic-ai/claude-agent-sdk` genau festlegen, ohne Zirkumflex.
7. Mit der Beta neu laufen lassen: `check:full`, dazu E2E dreimal hintereinander. Die Notiz „E2E nach node-pty 1.2.0-beta.19“ in `architektur/10` berichtigen.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `npm ls node-pty` zeigt die festgelegte Version ohne Fehler
- [ ] `npm run check` und `npm run check:full` gibt es und sie sind grün
- [ ] E2E dreimal hintereinander grün auf der Beta, Ergebnis unter „Comments“. Ist ein Fall rot, steht er mit Fehlerbild dort
- [ ] `check-win-package.mjs` scheitert, wenn das Paket eine andere `node-pty`-Version enthält (einmal mit Absicht ausgelöst)
- [ ] `main.log` enthält die Zeile mit Version und ConPTY
- [ ] `git ls-files --eol` zeigt keine Datei mit gemischten Zeilenenden außer den Aufzeichnungen
- [ ] Notiz in `architektur/10` beschreibt, auf welcher Version welche Läufe waren

## Comments

- Der Live-Test der Review lief mit 1.1.0 und einem Helfer: zwei Sessions, Teilen, Größe ändern, kein Absturz. ADR 0006 nennt den Absturz als Grund für die Beta. Tritt er mit 1.1.0 nicht mehr auf, hier notieren (Entscheidung F-1).
