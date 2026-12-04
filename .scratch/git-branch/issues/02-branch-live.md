# 02: Branch-Anzeige folgt einem Wechsel live

**What to build:** Wechselt der Branch, während der Ordner offen ist, zieht die Anzeige in der Statusleiste innerhalb von etwa einer Sekunde nach, ohne dass man den Ordner neu öffnen muss. Das gilt, wenn man den Branch im Terminal, über Claude oder über ein anderes Programm wechselt. Ebenso gilt es, wenn im offenen Ordner ein Repo entsteht (`git init`, `git clone`) oder verschwindet (Löschen von `.git`).

Der Wächter gehört zum Bereich des Fensters wie die übrigen Datei-Wächter. Schließt das Fenster, lädt es neu oder stürzt die Seite ab, endet der Wächter mit. Er beobachtet nur, was er für den Branch braucht, also nicht das ganze Repo.

**Blocked by:** 01 (Branch in der Statusleiste anzeigen)

**Status:** ready-for-agent

- [ ] `git switch anderer-branch` im offenen Ordner: Die Anzeige wechselt innerhalb von etwa 1 s
- [ ] `git checkout <commit>`: Die Anzeige wechselt auf den kurzen Hash und nach `git switch -` wieder zurück
- [ ] `git init` im offenen Ordner: Die Anzeige erscheint. `.git` löschen: Sie verschwindet
- [ ] Wechsel in einem Worktree wird ebenso erkannt
- [ ] Viele schnelle Änderungen (z. B. Rebase) führen zu keinem Flackern und keiner Last. Die Anzeige endet beim richtigen Stand
- [ ] Der Wächter endet mit dem Bereich des Fensters. Ein Test belegt, dass nach dem Schließen nichts weiterläuft
- [ ] Unter macOS und Windows geprüft (unter Windows mindestens per CI-Test)
