# Minimap fragt `git status` für die Statusleiste

**Ausnahme nach [ADR 0029](0029-der-autopilot-holt-und-spult-vor.md).** Der eingeschaltete Autopilot holt vor dem Abholen eines Tickets und auf Wunsch in einem festen Intervall. Er spult nur einen sauberen Ordner vor.

Erweitert [ADR 0016](0016-git-nur-fuer-worktrees.md) um einen zweiten, eng umrissenen Zweck. Ticket: [app-rahmen/48](../../.scratch/app-rahmen/issues/48-git-zustand-in-der-statusleiste.md).

**Ausgangslage.** Die Statusleiste zeigt den Branch, aus `.git/HEAD` gelesen, ohne `git` ([`src/main/git/branch.ts`](../../src/main/git/branch.ts)). Ob der Checkout sauber ist, wie viele Dateien geändert sind, ob Konflikte offen sind und wie er zum Upstream steht, sagt verlässlich nur Git. ADR 0016 erlaubt `git` bisher nur für Worktrees.

**Entscheidung.**

- **Minimap startet für den Zustand des Checkouts genau einen Befehl:** `git --no-optional-locks status --porcelain=v2 --branch -z`, im Ordner der Umgebung. Er liest nur. Daraus entstehen die Zahl der Änderungen (je Eintrag der Ausgabe: vorgemerkt, geändert, neu zusammen; ein neuer Ordner zählt einmal), die Zahl der Konflikte und Commits voraus und zurück zum Upstream. Dazu kommt einmal `git --version` für die Mindestversion.
- **Kein Sperren des Index.** `--no-optional-locks` verhindert, dass die Abfrage `index.lock` nimmt. So scheitert kein `git add`, `commit` oder `rebase` des Nutzers oder einer Session an Minimap.
- **Kein Fetch.** Voraus und zurück gelten gegenüber dem Stand des letzten Fetch, den der Nutzer oder eine Session gemacht hat. Minimap holt nichts aus dem Netz.
- **Eine laufende Operation liest Minimap aus Dateien,** nicht über `git`: `rebase-merge/`, `rebase-apply/`, `MERGE_HEAD`, `CHERRY_PICK_HEAD`, `REVERT_HEAD`, `BISECT_LOG` im Git-Ordner (über den Port `GitFiles`).
- **Takt.** Je Fenster eine Abfrage, die nächste erst zwei Sekunden nach dem Ende der vorigen; solange sich nichts ändert, seltener, bis acht Sekunden (`poll` in `src/shared/util/follow.ts`). Wechselt der Branch, sofort. Jeder Aufruf hat ein hartes Zeitlimit (zehn Sekunden). Die Oberfläche bekommt nur Änderungen. Die Mindestversion prüft Minimap einmal je Fenster, nicht bei jeder Abfrage.
- **Ohne Git bleibt alles wie bisher.** Fehlt `git`, ist es zu alt, scheitert der Aufruf (etwa `safe.directory`) oder ist die Ausgabe nicht lesbar, zeigt die Statusleiste nur den Branch. Ein Fehler wird nie als „sauber“ gezeigt.
- **macOS:** `/usr/bin/git` gilt nur, wenn die Command Line Tools installiert sind (`xcode-select -p`). Sonst öffnete jeder Aufruf den Dialog des Systems zur Installation.
- **Hinter dem Port aus ADR 0016.** `GitCli` in [`src/main/ports/git-cli.ts`](../../src/main/ports/git-cli.ts) bietet nur benannte Befehle. Darunter startet `HostPlatform.runGit` jeden Aufruf; nur der Adapter [`adapters/git-cli/git-cli.ts`](../../src/main/adapters/git-cli/git-cli.ts) ruft es, nach Absprache, nicht durch ein Werkzeug geprüft. Das Lesen der Ausgabe ist eine reine Funktion in [`src/shared/git/checkout-status.ts`](../../src/shared/git/checkout-status.ts).

**Warum.** Auf einen Blick zu sehen, wie es um den Checkout steht, gehört zum Bild des Projekts, das Minimap gibt; besonders wenn Sessions im selben Ordner arbeiten. Der eine Befehl liest nur, sperrt nichts und ändert nichts. Das Versprechen „zurückhaltend“ aus ADR 0016 bleibt.

**Folgen.**

- `PRODUCT.md` nennt die Ausnahme bei „Not in version 1“.
- Neue Git-Befehle außerhalb der Listen von ADR 0016 und diesem ADR brauchen weiter ein neues ADR.
- Wer den Port für Worktrees ausbaut (`worktree-management/03`), ergänzt ihn um seine Befehle; Mindestversion und Gründe gelten für beide Zwecke.
- [ADR 0022](0022-git-leiste-liest-und-schreibt.md) erlaubt für die Git-Leiste weitere lesende und die schreibenden Befehle; `status` bleibt der eine Befehl der Statusleiste.

Entschieden am 10. Dezember 2026.
