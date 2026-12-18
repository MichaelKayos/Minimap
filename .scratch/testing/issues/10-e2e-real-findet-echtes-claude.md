---
stage: verify
---

# 10: E2E-Stufe „real“ findet das echte `claude` statt des nachgebauten

**Früher:** `technik/46`

**What to build:** Auf einem Rechner mit installiertem Claude Code scheitert die E2E-Stufe „real“ unter Linux (und vermutlich macOS), weil die Login-Shell der App das echte `claude` aus `~/.local/bin` vor das nachgebaute im PATH stellt.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

Auf einem Rechner mit installiertem Claude Code scheitert die E2E-Stufe „real“ unter Linux (und vermutlich macOS), weil die Login-Shell der App das echte `claude` aus `~/.local/bin` vor das nachgebaute im PATH stellt. Beide Fälle in `tests/e2e/real/start.e2e.mjs` scheitern: „prüft claude beim Start über das nachgebaute Programm“ mit „Die Prüfung beim Start lief nicht über das nachgebaute claude.“, „startet eine Session, hängt sich an und gibt Eingaben weiter“ ebenso, weil `fake-calls.jsonl` leer bleibt. Weil die Stufe scheitert, laufen die Stufen „sprache“ und „englisch“ in `npm run test:e2e` gar nicht mehr, und `check:full` wird auf solchen Rechnern nie grün.

Ursache: Minimap löst `claude` unter Linux und macOS über eine interaktive Login-Shell auf (`-l -i -c`, `src/main/adapters/platform/unix.ts`), damit die App denselben PATH sieht wie ein Terminal. `tests/e2e/run.mjs` legt das nachgebaute `claude` nur vorn in den PATH der App. Die Shell liest danach `~/.profile` und `~/.bashrc` (oder `~/.zprofile`, `~/.zshrc`) des Nutzers, und die stellen `~/.local/bin` wieder nach vorn:

```
$ PATH="<fake>/bin:$PATH" bash -l -i -c 'command -v claude'
~/.local/bin/claude
$ PATH="<fake>/bin:$PATH" bash -c 'command -v claude'
<fake>/bin/claude
```

Auf CI-Rechnern ohne Claude Code fällt das nicht auf. Es liegt nicht an einer Änderung der App: Auf dem Branch von PR #20 vor den Änderungen vom 2026-12-08 scheitert die Stufe hier genauso.

## Was passieren sollte

Die Stufe „real“ läuft mit einem eigenen `HOME` (und `ZDOTDIR` für zsh) im Testordner, mit leeren Startdateien (`.profile`, `.bash_profile`, `.bashrc`, `.zshenv`, `.zprofile`, `.zshrc`). So bleibt der PATH, den `run.mjs` setzt, auch in der Login-Shell, und die Profile des Nutzers spielen nicht mit. `scripts/smoke-linux-package.mjs` macht es seit infrastructure/10 so. Das nachgebaute `claude` startet schon heute mit festem node (`tests/fake-claude/install.mjs`), braucht also kein node im PATH der Shell.

## Schritte zum Nachstellen

1. Linux-Rechner mit Claude Code in `~/.local/bin` und einem Shell-Profil, das `~/.local/bin` in den PATH legt (Standard bei Ubuntu und Mint).
2. `npm run build:e2e && node tests/e2e/run.mjs --real-only`.
3. Beide Fälle scheitern; `fake-calls.jsonl` im Testordner bleibt leer.

## Abnahmekriterien

- [x] Ein Test stellt den Fehler nach und besteht nach der Behebung.
- [x] Die Schritte zeigen den Fehler nicht mehr: Die Stufe „real“ ist auf einem Rechner mit installiertem Claude Code grün.
- [x] Unter Windows ändert sich nichts (dort gibt es keine Login-Shell).
- [x] `docs/electron-testing.md` nennt das eigene `HOME` der Stufe „real“.

## Comments

- Gefunden beim Umsetzen von infrastructure/10 am 2026-12-08: Der Starttest des Linux-Pakets hatte dasselbe Problem und läuft mit eigenem HOME.
- Offen für die Triage: ob `run.mjs` HOME auch für die anderen Stufen setzen soll. Die Stufe „fake“ ersetzt die Plattform und startet keine Login-Shell.
- Triage 2026-12-08: bereit. Nur die Stufe „real“ bekommt ein eigenes HOME; „fake“, „sprache“ und „englisch“ ersetzen die Plattform und starten keine Login-Shell. Die leeren Startdateien legt eine gemeinsame Funktion an, die auch `smoke-linux-package.mjs` nutzt. Als Test, der den Fehler nachstellt, gilt der vorhandene Fall „prüft claude beim Start über das nachgebaute Programm“: Er scheitert auf einem Rechner mit Claude Code in `~/.local/bin` und besteht nach der Behebung; auf Rechnern ohne Claude Code zeigt er den Fehler nicht.
- Umgesetzt 2026-12-08: `tests/e2e/run.mjs` gibt der Stufe „real“ unter Linux und macOS ein eigenes HOME und ZDOTDIR (`<Testordner>/home`) mit leeren Startdateien; unter Windows bleibt alles wie vorher. Die Startdateien legt `emptyLoginHome` in `scripts/lib/login-home.mjs` an, das auch `smoke-linux-package.mjs` jetzt nutzt.
- Test: Der Fall „prüft claude beim Start über das nachgebaute Programm“ scheiterte hier (Claude Code in `~/.local/bin`) vor der Änderung und besteht danach, ebenso „startet eine Session, hängt sich an und gibt Eingaben weiter“. `npm run test:e2e` läuft hier jetzt ganz durch: fake 140, real 2 (1 übersprungen, nur Windows), sprache 1, englisch 2. Unter macOS und Windows nicht gelaufen.
- `docs/electron-testing.md` nennt das eigene HOME der zweiten Stufe.

