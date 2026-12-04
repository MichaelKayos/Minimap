# 01: Branch in der Statusleiste anzeigen

**What to build:** Gehört der geöffnete Ordner (im Code: die Umgebung) zu einem Git-Repository, zeigt die Statusleiste unten im Fenster neben dem Pfad den aktuellen Branch mit einem Branch-Symbol. Gelesen wird er beim Öffnen des Ordners.

Entscheidungen des Nutzers:
- Auch ein Unterordner eines Repos zählt. Minimap sucht vom Ordner aus nach oben nach dem Repo, wie VS Code.
- Ohne ausgecheckten Branch (detached HEAD) steht dort der kurze Commit-Hash (7 Zeichen).
- Ist der Ordner kein Repo, steht dort nichts, auch kein Hinweis.

Minimap liest den Branch selbst aus den Dateien des Repos und ruft dafür kein `git` auf: kein zusätzlicher Prozess, und es funktioniert auch ohne installiertes Git. Ein Worktree oder Submodul, bei dem `.git` eine Datei mit einem Verweis ist, muss richtig aufgelöst werden. Wie bei den übrigen Zugriffen auf Dateien außerhalb der App liegt das Lesen hinter einem Port mit Adapter. Fehler beim Lesen führen zu keiner Anzeige und zu keiner Meldung mit Dateiinhalt.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Ordner ist Wurzel eines Repos auf Branch `main`: Die Statusleiste zeigt „main“ mit Branch-Symbol neben dem Pfad
- [ ] Ordner ist ein Unterordner eines Repos: Der Branch des Repos wird angezeigt
- [ ] Ordner liegt in einem Git-Worktree (`.git` ist eine Datei): Der Branch dieses Worktrees wird angezeigt
- [ ] Detached HEAD: Der kurze Commit-Hash wird angezeigt
- [ ] Kein Repo, oder `.git` ist unlesbar oder kaputt: keine Branch-Anzeige, kein Fehler in der Oberfläche
- [ ] Branch-Namen mit `/` (z. B. `codex/windows-diagnostics`) erscheinen vollständig. Lange Namen werden gekürzt, ohne die Leiste zu sprengen, und der Tooltip zeigt den ganzen Namen
- [ ] Minimap startet dafür keinen `git`-Prozess
- [ ] Unit-Tests für das Lesen (Branch, Unterordner, Worktree, detached, kein Repo, kaputt) unter macOS- und Windows-Pfaden
- [ ] Texte (Tooltip) auf Deutsch und Englisch
- [ ] In der laufenden App geprüft
