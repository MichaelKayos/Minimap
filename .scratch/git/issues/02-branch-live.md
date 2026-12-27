# 02: Branch-Anzeige folgt einem Wechsel live

**Früher:** `git-branch/02`

**What to build:** Wechselt der Branch, während der Ordner offen ist, zieht die Anzeige in der Statusleiste innerhalb von etwa einer Sekunde nach, ohne dass man den Ordner neu öffnen muss. Das gilt, wenn man den Branch im Terminal, über Claude oder über ein anderes Programm wechselt. Ebenso gilt es, wenn im offenen Ordner ein Repo entsteht (`git init`, `git clone`) oder verschwindet (Löschen von `.git`).

Der Wächter gehört zum Bereich des Fensters wie die übrigen Datei-Wächter. Schließt das Fenster, lädt es neu oder stürzt die Seite ab, endet der Wächter mit. Er beobachtet nur, was er für den Branch braucht, also nicht das ganze Repo.

**Blocked by:** 01 (Branch in der Statusleiste anzeigen)

**Status:** ready-for-agent

- [x] `git switch anderer-branch` im offenen Ordner: Die Anzeige wechselt innerhalb von etwa 1 s
- [x] `git checkout <commit>`: Die Anzeige wechselt auf den kurzen Hash und nach `git switch -` wieder zurück
- [x] `git init` im offenen Ordner: Die Anzeige erscheint. `.git` löschen: Sie verschwindet
- [x] Wechsel in einem Worktree wird ebenso erkannt
- [x] Viele schnelle Änderungen (z. B. Rebase) führen zu keinem Flackern und keiner Last. Die Anzeige endet beim richtigen Stand
- [x] Der Wächter endet mit dem Bereich des Fensters. Ein Test belegt, dass nach dem Schließen nichts weiterläuft
- [ ] Unter macOS und Windows geprüft (unter Windows mindestens per CI-Test)

## Comments

- Umsetzung: Der Wächter sieht alle 500 ms nach `.git` (vom Ordner aufwärts) und `HEAD`, wie die Vorschau-Datei. Das ist kein Dateisystem-Wächter, erkennt dafür auch Neuanlegen und Löschen von `.git` sowie Ersetzen von `HEAD` über `HEAD.lock` ohne Sonderfälle. Es wird nur gemeldet, wenn sich der Stand ändert; bei einem Rebase erscheint also nicht jeder Zwischenschritt.
- Nicht abgehakt: „Unter macOS und Windows geprüft“. Geprüft ist macOS (Vitest und E2E, `npm run test:e2e`). Unter Windows laufen die Tests des Lesens mit Windows-Pfaden (`path.win32`), der Wächter selbst und der E2E-Test wurden dort nicht ausgeführt; sie laufen in der CI (`electron-e2e.yml`), die ich hier nicht beobachten konnte.
- Mit Ticket 02 ersetzt die Anzeige den einmaligen Aufruf aus Ticket 01. „In der laufenden App geprüft“ aus Ticket 01 ist durch den E2E-Test „zeigt den Git-Branch in der Statusleiste und folgt einem Wechsel“ belegt (Branch mit `/`, detached HEAD, Verschwinden von `.git`); er schreibt `.git/HEAD` von Hand und startet kein echtes `git`.
- Das Schließen des Wächters mit dem Fenster ist über `closeGitBranchOf` an `destroyed`, `render-process-gone` und `did-navigate` gehängt. Getestet ist, dass nach dem Beenden nichts mehr gelesen wird; die Verdrahtung im Hauptprozess selbst hat keinen eigenen Test.
- Gebündelt (6. Dezember 2026): Die Prüfung unter Windows ist Teil der [Windows-Abnahme in einer Sitzung](../../testarchitektur/issues/09-windows-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
