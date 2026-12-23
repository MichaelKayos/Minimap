# Die Git-Leiste liest und schreibt Git

**Ausnahme nach [ADR 0029](0029-der-autopilot-holt-und-spult-vor.md).** Der eingeschaltete Autopilot holt vor dem Abholen eines Tickets und auf Wunsch in einem festen Intervall. Er spult nur einen sauberen Ordner vor.

Erweitert [ADR 0016](0016-git-nur-fuer-worktrees.md) und [ADR 0017](0017-git-status-in-der-statusleiste.md) um die Befehle der Git-Leiste. Tickets: [git/06](../../.scratch/git/issues/06-git-leiste-mit-verlauf.md) (lesend), [git-integration/02](../../.scratch/git-integration/issues/02-adr-schreibende-git-befehle.md) (schreibend). Entscheidungen: G1–G5 in [`.scratch/git/spec.md`](../../.scratch/git/spec.md), I1–I26 in [`.scratch/git-integration/spec.md`](../../.scratch/git-integration/spec.md).

**Aktualisierung zur Oberfläche vom 15.12.2026.** Die Git-Ansicht ist ein Inhalt von `RightSidebarContent.vue`. Es gibt genau eine rechte Spalte, dieselbe Schublade und dieselbe Breite für die verschiedenen Inhalte. Die Git-spezifische frühere Breitenangabe bleibt für alte Einstellungen lesbar, beeinflusst die Darstellung aber nicht. Über das Schließen von Git kehrt der Nutzer zur vorherigen Ansicht zurück. Der Hauptprozess führt begonnene Aufträge unabhängig vom sichtbaren Inhalt weiter.

**Ausgangslage.** Minimap startet `git` bisher nur für Worktrees (ADR 0016) und für `git status` in der Statusleiste (ADR 0017). Außer dem Anlegen und Aufräumen von Worktrees ist das reine Beobachtung. `PRODUCT.md` schließt ein „Git interface“ aus. Die Git-Leiste (Verlauf, Änderungen, Diff) und die Aktionen des Features Git Integration brauchen mehr: Sie lesen Verlauf, Branches, Diffs und Stashes und führen die üblichen Git-Schritte selbst aus (I2). Damit schreibt Minimap zum ersten Mal in das Repo des Nutzers.

**Entscheidung.** Minimap startet `git` zusätzlich für die Git-Leiste, im Hauptordner der Umgebung, mit den Befehlen unten und nur mit ihnen.

*Lesen* (mit `--no-optional-locks`, wo der Befehl es kennt; kein Fetch):

- `log` mit festem `--format` (Hash, Eltern, Autor, Zeit, Betreff, Refs) und `--no-color --no-show-signature`: der Verlauf als Graph. Ein fester Aufbau ist maschinell lesbar; `log.showSignature` und Farben in der Konfiguration stören nicht.
- `show` und `diff --raw --numstat` mit `--no-ext-diff --no-textconv`: die Dateien eines Commits und der Diff einer Datei darin. Kein Programm aus der Konfiguration startet.
- `diff` und `diff --cached` im Arbeitsordner, mit denselben Optionen: der Diff einer geänderten oder vorgemerkten Datei unter „Änderungen“.
- `for-each-ref` mit `--format` über `refs/heads` und `refs/remotes`: lokale Branches mit Upstream und Zeit, Remote-Branches mit letztem Commit (I18). Es liest den Stand des letzten Fetch.
- `stash list` und `stash show -p`: die Liste der Stashes und ihr Diff (I15).

*Schreiben*, je auf Klick des Nutzers, nie von selbst:

- **Vormerken und zurücknehmen** ganzer Dateien: `add -- <datei>` und `restore --staged -- <datei>`. Teile einer Datei nicht (I10). `add` merkt auch eine Konfliktdatei als gelöst vor (I23).
- **Commit** führt in der Leiste den nativen Git-Weg aus. Der letzte vorgemerkte Stand, die Arbeitskopie und der Branch werden geprüft. Bei „Commit & Push“ bleiben beide Ergebnisse getrennt nachvollziehbar. Siehe [ADR 0025](0025-manuell-committen-und-pushen.md).
- **Amend** mit expliziter Nachricht oder mit `--no-edit`. Vor dem Umschreiben einer veröffentlichten oder unklaren Spitze fragt Minimap nach.
- **Fetch:** `fetch`. Grund: den Stand des Remotes sehen (I7).
- **Pull:** erst `pull --ff-only`. Geht das nicht, wählt der Nutzer `pull --no-rebase` (Merge) oder `pull --rebase`, nur mit dem Upstream des aktuellen Branches (I8). Bei Konflikten: `merge --abort` oder `merge --continue` bzw. `rebase --abort` oder `rebase --continue` (I9). Grund: Ein Pull auseinandergelaufener Branches ist ohne Merge oder Rebase nicht zu Ende zu bringen.
- **Push** veröffentlicht eine konkrete Commit-ID an einer einzelnen Zielreferenz. Für den ersten Push folgt die Upstream-Verknüpfung nach bestätigtem Erfolg. Ein abgelehnter Push kann nach Prüfung und Bestätigung mit einer expliziten Lease wiederholt werden. Dazu liest Minimap die Regeln mit `config`, `remote` und `for-each-ref`, prüft Vorfahren mit `merge-base --is-ancestor` und liest bei Ablehnung die Spitze mit `ls-remote`. Eine Remote-Löschung ist ausschließlich am verifizierten lokalen Bare-Ziel unter HEAD-Sperre mit Lease möglich. Für bekannte Hosting-Adressen ist die Branchverwaltung im Browser erreichbar (I19).
- **Branch wechseln:** `switch <branch>`. `switch -c <name>` legt einen neuen an. `switch --track <remote>/<branch>` checkt einen Remote-Branch aus (I25). Ein Branch, der in einem Worktree ausgecheckt ist, bleibt gesperrt (I12).
- **Branch löschen:** `branch -d` für zusammengeführte Branches, `branch -D` für Branches mit nicht zusammengeführten Commits, jeweils nach Rückfrage, die bei `-D` nennt, was verloren geht (I5, I19).
- **Verwerfen** stellt verfolgte Dateien aus dem Index wieder her. In gemischten Auswahlen verschiebt Minimap vorab jede neue reguläre Datei einzeln in eine wiederherstellbare Sicherung. [ADR 0026](0026-manuell-entfernen.md).
- **Stash** mit `stash push` und nicht verfolgten Dateien. Die Anzeige und Apply verwenden das bestätigte Objekt ohne Ersetzungen. Vor Apply müssen Listenplatz und Objekt noch passen. Bei manuellem Pop folgt nach erfolgreicher Anwendung eine erneute Prüfung wie bei Drop vor der positionsgebundenen Entfernung. Die Rückkehr zum Branch bietet Pop an (I11, I15).

*Grenzen:*

- **Nur der Hauptordner** der Umgebung. Keine Aktionen in Worktrees; sie bleiben im Tab „Worktrees“ (I12).
- **Kein Fetch im Hintergrund.** Minimap holt nur auf Klick (Fetch, Pull). Die Leiste zeigt, wie alt der Stand ist (I7).
- **Fetch, Pull und Push laufen sichtbar in node-pty,** auch `push --delete`. Was Git fragt (Anmeldung, Passphrase, Host-Schlüssel), fragt es in diesem Terminal. Credential-Helper und ssh-agent des Systems gelten wie im Terminal; Minimap speichert kein Geheimnis und fängt keine Abfrage ab (I6).
- **Nur zwei Änderungen an der Git-Konfiguration:** `branch --set-upstream-to` nach erfolgreichem Push (I14) und `switch --track` (I25) tragen den Upstream eines Branches in `.git/config` ein. Sonst schreibt Minimap weder Git- noch Claude-Konfiguration; Einstellungen gehen nur an den einzelnen Aufruf (`git -c …`).
- **Kein blankes `--force`.** Nur nach Rückfrage (I5).
- **Rückfrage bei laufenden Sessions.** Ändert eine Aktion Dateien im Arbeitsordner (Wechseln, Pull, Verwerfen, Stash) und arbeiten Sessions in diesem Ordner, fragt Minimap vorher nach und nennt sie; der Nutzer kann fortfahren (I4). Vormerken, Commit, Fetch und Push fragen dafür nicht.
- **Riskante Aktionen** (`--force-with-lease`, `branch -D`, Verwerfen, `merge --abort`, `rebase --abort`) nur nach einer deutlichen Rückfrage, die sagt, was verloren geht (I5).
- **Nicht erlaubt:** freies Merge, Rebase, Cherry-Pick, Reset, Tags, Teile einer Datei vormerken (I3, I10).
- **Hinter dem Port aus ADR 0016.** Jeder Befehl ist ein benannter Befehl von `GitCli` ([`src/main/ports/git-cli.ts`](../../src/main/ports/git-cli.ts)); `HostPlatform.runGit` startet ihn. Namen von Branch, Datei und Commit, die Git als Option lesen könnte, starten kein `git` (`--` und [`ref-name.ts`](../../src/shared/git/ref-name.ts)). Ohne Git oder ohne Repo fehlen alle Aktionen; die Leiste zeigt, was sie ohne Git zeigen kann.

**Warum.** Wer mit Claude-Sessions arbeitet, will die üblichen Git-Schritte neben ihnen sehen und tun, ohne das Terminal zu wechseln (I2, I13). Lesen allein reicht dafür nicht. Die Grenzen halten das Versprechen „zurückhaltend“ und „sorgfältig mit laufender Arbeit“: nichts geschieht im Hintergrund, nichts Unumkehrbares ohne Rückfrage, keine Geheimnisse bei Minimap, kein stiller Eingriff in die Konfiguration, und Sessions im selben Ordner werden genannt, bevor Dateien sich ändern. Sichtbar in node-pty heißt: Git fragt, wie es im Terminal fragt, und Minimap muss nichts über Anmeldungen wissen.

Vor schreibenden Aktionen muss `rev-parse --show-toplevel` dieselbe physische Wurzel liefern. Die Git-Unterprozesse erben keine Verzeichnisumleitung durch eine andere Arbeitskopie. Unklare Ausgänge bleiben als solche sichtbar. Nach dem Verlust des Prozessnachweises bleibt die Ressource bis zum App-Ende gesperrt.

**Folgen.**

- `PRODUCT.md` nennt die Git-Leiste bei „Built“ und die Grenze bei „Not in version 1“; „no Git interface“ entfällt.
- Neue Git-Befehle außerhalb der Listen von ADR 0016, ADR 0017 und diesem ADR brauchen ein neues ADR.
- Mindestversion und Gründe zu `GitCli` aus ADR 0016 und 0017 gelten für alle Zwecke.
- Bei Arbeitsordneränderungen reserviert der Hauptprozess die aufgelöste Arbeitskopie im gemeinsamen Schreiberdienst. Nur bekannte, teilbare Belegung erlaubt eine einmalige Ausnahme. Die Sperre für konkurrierende Git-Aktionen an derselben Arbeitskopie oder demselben Git-Verzeichnis bleibt bestehen. Sie umfasst Vorbereitung bis zum gesicherten Ende der Wirkung. Fremde Git-Prozesse werden dadurch nicht gesperrt.

Entschieden am 13. Dezember 2026. Grenzen nach unabhängiger Freigabeprüfung am 15. Dezember 2026 aktualisiert.
