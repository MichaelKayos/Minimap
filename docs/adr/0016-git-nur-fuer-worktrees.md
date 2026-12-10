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
- Neue Git-Befehle außerhalb der Liste oben brauchen ein neues ADR.
- [ADR 0017](0017-git-status-in-der-statusleiste.md) erlaubt einen zweiten Zweck: `git status` für den Zustand des Checkouts in der Statusleiste, nur lesend. Der Titel „nur für Worktrees“ gilt seitdem mit dieser Ausnahme.
- Die Umsetzung ohne Git (Kopie) bekommt denselben Port mit eigener Umsetzung, damit Oberfläche und Modell Git nur als eine Umsetzung behandeln.
- Die Variante „Minimap legt an, `claude --worktree <name>` übernimmt“ für die Isolation, die Claude Code erzwingt, wird erst geprüft (`worktree-management/13`).

Entschieden am 10. Dezember 2026.
