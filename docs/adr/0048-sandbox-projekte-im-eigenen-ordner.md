# Sandbox-Projekte liegen im eigenen Ordner von Minimap und nur Minimap löscht sie

20. Dezember 2026 · Entschieden im Grilling des Bereichs [Sandbox-Projekt](../../.scratch/sandbox-projekt/specs/sandbox-projekt.md) (Entscheidungen 4, 7, 8, 11, 12, 13). Umgesetzt sind das Anlegen (sandbox-projekt/02), das Anzeigen mit den Änderungen (sandbox-projekt/03), die Bausteine zum Löschen (sandbox-projekt/04) und zum Behalten (sandbox-projekt/05), das Aufräumen beim Start mit den verwaisten auf der Startseite (sandbox-projekt/06), beides beim Beenden mit Rückfrage (sandbox-projekt/09) und „Sandbox löschen …“ jederzeit (sandbox-projekt/08). Offen ist nur das Beispielprojekt als Inhalt (sandbox-projekt/07).

## Anlass

Ein Sandbox-Projekt ist ein Wegwerf-Projekt, das Minimap anlegt und beim Beenden der App löscht. Löschen ist nicht umkehrbar, und Minimap verspricht, nie die Arbeit eines anderen zu verlieren und nie zwei Prozesse in eine Session schreiben zu lassen. Der naheliegende Ort, der Temp-Ordner des Systems, wird vom System selbst geräumt (macOS nach etwa drei Tagen ohne Zugriff, Windows mit der Speicheroptimierung, Linux beim Neustart), auch unter einer laufenden Session. Und die Agenten führen Daten je Pfad außerhalb des Ordners.

## Entscheidung

- **Eigener Ort.** Sandboxes liegen im Sandbox-Ordner von Minimap, lokal und je Profil (Windows `%LOCALAPPDATA%\Minimap\Sandboxes\`, macOS `~/Library/Application Support/Minimap/Sandboxes/`, Linux `~/.local/share/minimap/sandboxes/`), nie im Temp-Ordner des Systems. Ihre Worktrees liegen daneben, im selben Ordner.
- **Markierung.** Eine Sandbox trägt `.minimap/sandbox.json` (gelesen mit Valibot). Minimap löscht nur, was im Sandbox-Ordner des eigenen Profils liegt und eine gültige Markierung trägt.
- **Löschen ohne Verfolgen.** Das Löschen entfernt Verknüpfungen und Junctions, folgt ihnen aber nie aus dem Ordner heraus.
- **Nur ohne fremden Schreiber.** Minimap stoppt vor dem Löschen nur Sessions, die es selbst gestartet hat. Schreibt ein Prozess außerhalb von Minimap im Ordner, löscht es nicht; das vermerkt die Markierung, auch beim Beenden.
- **Nicht ohne Frage, was Änderungen hat.** Ohne Änderungen löscht Minimap beim Beenden still; mit Änderungen oder laufender Session fragt es je Sandbox nach Löschen oder Behalten. Nach einem Absturz gilt dasselbe beim nächsten Start: unveränderte still, geänderte nur auf Klick. „Sandbox löschen …“ geht jederzeit und fragt immer, auch ohne Änderungen. Als Änderung zählt auch Text, den der Nutzer schrieb und den nur Minimap hält, etwa ungespeicherter Text im Editor. Das stille Löschen zählt nach dem Umbenennen noch einmal und nimmt es zurück, wenn etwas dazukam.
- **Eigene Daten mit, fremde nicht.** Mit der Sandbox gehen Minimaps eigene Daten zu ihrem Pfad im Benutzerdatenordner. Beim Behalten überlebt, was als Änderung zählt: Diese Texte stehen danach unter dem neuen Pfad ([was mitzieht](../sandbox-behalten.md#was-umzieht)); der Rest geht auch dann. Die Daten der Anbieter (Transkripte und Vertrauen bei Claude Code, Sitzungen und Vertrauen bei Codex) bleiben unberührt ([ADR 0028](0028-eigene-eintraege-in-projektdateien-von-agenten.md)).

## Git

Beim Anlegen braucht Minimap Befehle, die `src/main/ports/git-cli.ts` nicht hat ([ADR 0016](0016-git-nur-fuer-worktrees.md), [ADR 0022](0022-git-leiste-liest-und-schreibt.md)). Sie stehen in einem eigenen kleinen Port `src/main/ports/sandbox-git.ts` (Adapter `src/main/adapters/git-cli/sandbox.ts`) und laufen nur im Ordner, den Minimap eben selbst angelegt hat:

- `git --version`: Fehlt Git, legt Minimap gar nichts an.
- `git init --initial-branch=main --template=`: Der Branch heißt immer `main`, und keine Vorlage des Nutzers bringt Hooks mit.
- `git add --all` und ein `git commit --no-verify`: Der erste Commit ist der Stand, an dem Minimap später „Ohne Änderungen“ misst.
- `git rev-parse --verify HEAD`: Sein Hash steht in der Markierung.

Jeder Aufruf außer `--version` bekommt seine Einstellungen mit `-c`: Name und Adresse „Minimap“, keine Signatur, keine Hooks, keine Ignorier- und Attributdatei des Nutzers, keine Umwandlung der Zeilenenden, kein Hintergrundprozess (er hielte unter Windows den Ordner fest). So gelingt der Commit auch ohne Git-Identität, und die Konfiguration des Nutzers bleibt unberührt. Die Markierung entsteht nach dem Commit, weil sie seinen Hash trägt; `.git/info/exclude` nimmt sie aus, damit eine neue Sandbox keine Änderungen zeigt.

Ob eine Sandbox Änderungen hat, liest Minimap mit eigenen Befehlen (`src/main/adapters/git-cli/sandbox-state.ts`, bewertet in `src/main/sandbox/changes.ts`). Sie bekommen dieselben Einstellungen, dazu `--no-optional-locks`, `--no-replace-objects` und ein festes Repository (`--git-dir=.git --work-tree=.`): Fehlt `.git`, fände Git sonst eines weiter oben.

- `git status --porcelain=v2 -z --untracked-files=no --ignore-submodules=none --no-renames`: geänderte Dateien.
- `git ls-files -z --others --exclude-per-directory=.gitignore --exclude=/.minimap/sandbox.json`: neue Dateien. Nur die `.gitignore` der Sandbox nimmt etwas aus, nicht die Ignorierdatei des Nutzers und nicht `.git/info/exclude`.
- `git ls-files -z --others --exclude-per-directory=.gitignore --ignored --directory`: neue `.gitignore`, die sich selbst ausblenden (`*`) und mit sich alles Neue. Jede zählt als Änderung, auch die eines Werkzeugs in seinem Ordner (`.venv`, Caches): Lieber einmal zu oft fragen als still löschen. Einen Ordner, den eine Regel weiter oben ausnimmt (`node_modules/`), nennt Git nur und durchsucht ihn nicht; eine `.gitignore` darin zählt nicht.
- `git ls-files -z -v`: Dateien, deren Änderungen Git nicht mehr zeigen soll (`assume-unchanged`, `skip-worktree`).
- `git cat-file -e <erster Commit>` und `git rev-list --count --exclude=refs/stash --all --not <erster Commit>`: Commits auf jedem Ref und jedem HEAD. Fehlt der erste Commit, ist die Geschichte umgeschrieben und das eine Änderung.
- `git stash list --format=%H` und `git worktree list --porcelain -z`: Stashes und Worktrees. Dazu zählt, was in `<sandbox>.worktrees/` liegt, ohne dass Git es kennt.

Die Dateien liest Minimap vor den Commits, damit ein Commit dazwischen nicht durchfällt. Scheitert ein Befehl, läuft er in das Zeitlimit oder warnt er nur, ist das Ergebnis `unknown`, nie „Unverändert“; eine verborgene Datei ebenso.

Zieht eine Sandbox beim Behalten um ([Ablauf](../sandbox-behalten.md)), läuft danach im neuen Hauptordner `git worktree repair -- <Worktrees>` mit denselben Einstellungen: Repository und Worktrees verweisen mit vollen Pfaden aufeinander.

## Folgen

- Eine Sandbox überlebt Tage und Neustarts, bis Minimap sie löscht oder der Nutzer sie behält.
- Jede neue Sandbox fragt beim Agenten nach Vertrauen und hinterlässt bei den Anbietern einen Eintrag; die [Doku](../sandbox-loeschen.md) nennt das, die Oberfläche nicht.
- Ausgeschlossen: Sandboxes im Temp-Ordner; Löschen außerhalb des Sandbox-Ordners oder ohne Markierung; Löschen, während ein fremder Prozess schreibt; Aufräumen in `~/.claude`, `~/.claude.json` oder `~/.codex`; Löschen mit Änderungen ohne Rückfrage.
- Offen: ob eine spätere Fassung eine Kopie eines echten Projekts als Inhalt erlaubt (Geheimnisse, `.env`).
