# 01: Branch in der Statusleiste anzeigen

**Früher:** `git-branch/01`

**What to build:** Gehört der geöffnete Ordner (im Code: die Umgebung) zu einem Git-Repository, zeigt die Statusleiste unten im Fenster neben dem Pfad den aktuellen Branch mit einem Branch-Symbol. Gelesen wird er beim Öffnen des Ordners.

Entscheidungen des Nutzers:
- Auch ein Unterordner eines Repos zählt. Minimap sucht vom Ordner aus nach oben nach dem Repo, wie VS Code.
- Ohne ausgecheckten Branch (detached HEAD) steht dort der kurze Commit-Hash (7 Zeichen).
- Ist der Ordner kein Repo, steht dort nichts, auch kein Hinweis.

Minimap liest den Branch selbst aus den Dateien des Repos und ruft dafür kein `git` auf: kein zusätzlicher Prozess, und es funktioniert auch ohne installiertes Git. Ein Worktree oder Submodul, bei dem `.git` eine Datei mit einem Verweis ist, muss richtig aufgelöst werden. Wie bei den übrigen Zugriffen auf Dateien außerhalb der App liegt das Lesen hinter einem Port mit Adapter. Fehler beim Lesen führen zu keiner Anzeige und zu keiner Meldung mit Dateiinhalt.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Ordner ist Wurzel eines Repos auf Branch `main`: Die Statusleiste zeigt „main“ mit Branch-Symbol neben dem Pfad
- [x] Ordner ist ein Unterordner eines Repos: Der Branch des Repos wird angezeigt
- [x] Ordner liegt in einem Git-Worktree (`.git` ist eine Datei): Der Branch dieses Worktrees wird angezeigt
- [x] Detached HEAD: Der kurze Commit-Hash wird angezeigt
- [x] Kein Repo, oder `.git` ist unlesbar oder kaputt: keine Branch-Anzeige, kein Fehler in der Oberfläche
- [x] Branch-Namen mit `/` (z. B. `codex/windows-diagnostics`) erscheinen vollständig. Lange Namen werden gekürzt, ohne die Leiste zu sprengen, und der Tooltip zeigt den ganzen Namen
- [x] Minimap startet dafür keinen `git`-Prozess
- [x] Unit-Tests für das Lesen (Branch, Unterordner, Worktree, detached, kein Repo, kaputt) unter macOS- und Windows-Pfaden
- [x] Texte (Tooltip) auf Deutsch und Englisch
- [x] In der laufenden App geprüft

## Comments

- „In der laufenden App geprüft“ ist mit Ticket 02 per E2E-Test belegt (siehe dort); ein manueller Blick in die App gehörte nicht dazu.
- Abweichung: „Texte auf Deutsch und Englisch“ ist nicht abgehakt. Die App hat keine Übersetzung, alle Texte sind deutsch. Der Tooltip lautet „Branch: <Name>“ und ist in beiden Sprachen gleich.
- Der Hash wird für SHA-1 (40) und SHA-256 (64 Zeichen) erkannt und auf 7 Zeichen gekürzt. Andere Refs als `refs/heads/…` (selten in `HEAD`) erscheinen mit vollem Ref-Namen.
- Offen gehalten (2026-12-04): Der Punkt „Deutsch und Englisch“ wartet auf die Übersetzung, die gerade über einen anderen Pull-Request kommt. Danach den Tooltip übersetzen und abhaken.
- Übersetzt (2026-12-05, Merge von `main` in `codex/windows-diagnostics`): Der Tooltip steht im Katalog (`environment.view.branch`, DE und EN). Der Branch kommt jetzt über den IPC-Vertrag (`git.watchBranch`, Ereignis `git.branch`, `src/shared/contract/git.ts`). Der englische Tooltip ist nur über den Katalog geprüft (Typprüfung), nicht in der laufenden App.
