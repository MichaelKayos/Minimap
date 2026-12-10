# Minimap führt `git` aus, nur für Worktrees

Entscheidung aus dem Grilling zu [Worktree Management](../../.scratch/worktree-management/spec.md) (Q7, Q19), gestützt auf die [Recherche](../../.scratch/worktree-management/research/best-practices-2026-12-09.md). Verschiebt die Grenze „no Git interface“ aus [`PRODUCT.md`](../../PRODUCT.md) für einen eng umrissenen Zweck.

**Ausgangslage.** Bisher startet Minimap nie das Programm `git`. Den Branch liest sie direkt aus `.git` ([`src/shared/git/git-location.ts`](../../src/shared/git/git-location.ts), [`src/main/git/branch.ts`](../../src/main/git/branch.ts)), auch ohne installiertes Git.

**Entscheidung.**

- **Minimap startet `git` für Worktrees und nur dafür.** Erlaubt sind: anlegen (`worktree add --lock`), auflisten (`worktree list --porcelain`), Zustand (`status --porcelain`, `rev-list --count`, Zusammenführung prüfen), aufräumen (`worktree remove` ohne `--force`, `branch -d`), verwaiste Einträge entfernen (`worktree unlock`, `worktree prune`, nach Rückfrage) und die Basis bestimmen. Kein Commit, kein Merge, kein Push, kein Rebase: Zusammenführen tut der Nutzer oder eine Session, die er startet.
- **Minimap legt Worktrees selbst an**, nicht mit `claude --worktree`. Dieses zweigt ab Werk von `origin/<default>` ab, nicht vom lokalen `HEAD`, hat einen festen Branch-Namen (`worktree-<name>`) und keinen Schritt zur Vorbereitung. Danach startet Minimap `claude` wie bisher, mit dem Worktree als Startordner.
- **Keine Änderung an Konfigurationen.** Minimap schreibt weder Git- noch Claude-Konfiguration: Einstellungen wie `core.longpaths` gehen nur an den einzelnen Aufruf (`git -c …`), keine Hooks, keine `worktree.*`-Einstellungen von Claude Code. Die Vorbereitung liest `.worktreeinclude` und `.minimap/worktree.json`, beides Dateien des Projekts.
- **`git` aus dem PATH, mit Mindestversion.** Ohne Git oder ohne Repo bleibt die Worktree-Funktion aus und sagt das als Wort („Kein Git“). Alles andere an Minimap bleibt ohne Git nutzbar, auch die Anzeige des Branches.
- **Hinter einem Port.** Der Zugang zu `git` ist eine echte Grenze im Sinn von [ADR 0015](0015-hauptprozess-als-duenne-schicht.md): ein Port mit Adapter; die Entscheidungen (Branch-Namen, Zustand aus der Ausgabe, darf aufgeräumt werden) liegen als reine Funktionen in `src/shared`.

**Warum.** Worktrees selbst zu verwalten hieße, Git nachzubauen. Den Zustand eines Worktrees (voraus, zusammengeführt, ungespeichert) kann nur Git verlässlich sagen. Die enge Liste hält das Versprechen „zurückhaltend“: Minimap zeigt und bereitet vor, entscheidet aber nichts, was Arbeit kosten kann.

**Folgen.**

- `PRODUCT.md` nennt die Ausnahme bei „Not in version 1“.
- Neue Git-Befehle für einen neuen Zweck brauchen ein neues ADR. Befehle für einen der Zwecke oben (nur lesend oder der Gegenschritt eines erlaubten, etwa `worktree lock`, `for-each-ref`, `ls-files`) stehen mit Grund unter „Umsetzung“; sie verschieben die Grenze nicht.
- [ADR 0017](0017-git-status-in-der-statusleiste.md) erlaubt einen zweiten Zweck: `git status` für den Zustand des Checkouts in der Statusleiste, nur lesend. Der Titel „nur für Worktrees“ gilt seitdem mit dieser Ausnahme.
- Die Umsetzung ohne Git (Kopie) bekommt denselben Port mit eigener Umsetzung, damit Oberfläche und Modell Git nur als eine Umsetzung behandeln.
- Die Variante „Minimap legt an, `claude --worktree <name>` übernimmt“ für die Isolation, die Claude Code erzwingt, ist geprüft (`worktree-management/13`): Minimap bleibt bei dieser Entscheidung (Variante B), sie startet `claude` mit dem Worktree als Startordner. `--worktree` kostete den Ort neben dem Ordner (Q20) und brächte eine Rückfrage beim Beenden, die den Worktree löschen kann.

**Umsetzung** (`worktree-management/03`, keine neue Entscheidung). Die Liste oben als Befehle des Ports `GitCli` ([`src/main/ports/git-cli.ts`](../../src/main/ports/git-cli.ts)), dazu Befehle für dieselben Zwecke, je mit Grund (siehe „Folgen“). Alle starten im Hauptordner, der Worktree ist nur Argument; nur `status` und `ls-files` laufen im Ordner, über den sie etwas sagen, auch im Worktree. Namen von Branch, Basis und Commit, die Git als Option lesen könnte, starten kein `git` ([`src/shared/git/ref-name.ts`](../../src/shared/git/ref-name.ts)):

- anlegen `worktree add --no-track --lock -b <branch> -- <pfad> <basis>` (`--no-track`: kein Upstream in die Konfiguration); auflisten `worktree list --porcelain` (ohne `-z`, das es erst ab Git 2.36 gibt);
- Zustand `status` wie in ADR 0017, `rev-list --count <basis>..<branch> --`, zusammengeführt `merge-base --is-ancestor -- <branch> <basis>` (nur der Exit-Code zählt);
- aufräumen `worktree remove -- <pfad>` und `branch -d -- <branch>`; weil Minimap mit `--lock` anlegt, geht dem Entfernen `worktree unlock -- <pfad>` voraus, nur bei Worktrees, die Minimap angelegt hat (eine fremde Sperre löst sie nie, ein fremd gesperrter bleibt);
- verwaiste Einträge `worktree unlock -- <pfad>`, dann `worktree prune`;
- wieder sperren `worktree lock -- <pfad>` (`worktree-management/11`): Verweigert `worktree remove` nach dem Entsperren (ungespeicherte Arbeit, eine Datei in Gebrauch), sperrt Minimap den Worktree wieder, sodass alles bleibt, wie es war. Kein neuer Zweck, der Gegenschritt zum Entsperren beim Aufräumen. Vor dem Entsperren prüft Minimap frisch, ob er zusammengeführt und sauber ist; die ignorierten Dateien für die Rückfrage liest derselbe `ls-files` wie bei der Vorbereitung, im Ordner des Worktrees statt im Hauptordner;
- committete Tickets im Worktree eines Features (`worktree-management/12`, nur lesend): `--literal-pathspecs diff --name-only -z --no-renames <basis>...<branch> -- <root>/<feature>/issues/` im Hauptordner. Zustand wie `status` und `rev-list`, kein neuer Zweck: Das Board zeigt die Fassung eines Tickets aus dem Worktree, wenn der Agent sie dort geändert hat; `status` nennt eine Änderung nur, bis sie committet ist, danach galt bis zum Merge wieder die alte Fassung im Hauptordner. Drei Punkte vergleichen mit der Abzweigung, nicht mit dem heutigen Stand der Basis; `--literal-pathspecs`, weil der Name des Features aus einem fremden Branch kommen kann und nie als Muster gelten soll. Er läuft nur, wenn sich der Commit des Worktrees bewegt hat, wie `rev-list`;
- Basis `symbolic-ref --quiet --short HEAD` (der ausgecheckte Branch), dazu `rev-parse --verify --quiet HEAD`: Exit 1 heißt Repo ohne Commit, 128 kein Repo; zur Wahl einer anderen Basis die lokalen Branches mit `for-each-ref --format=%(refname) refs/heads` (`worktree-management/04`, nur lesend; Namen, die Git als Option läse, bietet Minimap nicht an).

- Vorbereitung (`worktree-management/06`, nur lesend): die ignorierten Dateien des Hauptordners für `.worktreeinclude` mit `ls-files --others --ignored --exclude-standard --directory --no-empty-directory -z`; ganz ignorierte Ordner nennt Git als Ganzes, so listet es nicht jede Datei in `node_modules`. Ein Befehl zum Lesen wie `for-each-ref` aus 04, kein neuer Zweck; die Befehle der Vorbereitung aus `.minimap/worktree.json` startet Minimap nicht über `git`, sondern über den Port `SetupShell`.

`-c core.longpaths=true` geht an jeden `worktree`-Befehl. Was die Ausgaben bedeuten, liegt in [`src/shared/git/worktree-output.ts`](../../src/shared/git/worktree-output.ts) und [`src/shared/git/git-availability.ts`](../../src/shared/git/git-availability.ts), mit Aufzeichnungen in `fixtures/git/worktree.json`.

Entschieden am 10. Dezember 2026.
