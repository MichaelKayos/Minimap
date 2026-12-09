# Eigene Arbeitskopien für Agenten: Best Practices (Stand 2026-12-09)

Recherche für `worktree-management`: Eine Session (aus Ticket, Feature oder ohne) soll auf Wunsch in einer eigenen, fertig vorbereiteten Arbeitskopie starten. Git wird empfohlen, aber nicht vorausgesetzt.

**Lesart:** „Befund“ ist mit Quelle belegt. „Einschätzung“ ist unsere eigene Folgerung. „Nicht belegt“ heißt, dass die geprüften Quellen dazu nichts sagen. Abschnitte mit dünner Quellenlage sind als **dünn** markiert. claudeissues.com ist ein Spiegel von GitHub-Issues, keine Doku. Wo es auftaucht, ist es nur ein Hinweis.

---

## 1. Claude Code: eingebaute Worktree-Unterstützung

### 1.1 Start, Ort, Branch

- `claude --worktree <name>` oder `-w` legt den Worktree unter `.claude/worktrees/<name>/` an der Repo-Wurzel an, auf einem neuen Branch `worktree-<name>`. Ohne Namen erzeugt Claude einen wie `bright-running-fox`. [worktrees](https://code.claude.com/docs/en/worktrees.md)
- Das Repo braucht mindestens einen Commit. [common-workflows](https://code.claude.com/docs/en/common-workflows)
- Interaktive Läufe verlangen **Workspace-Trust**. Wurde `claude` im Ordner noch nie gestartet, bricht `--worktree` mit Fehler ab. `-p` überspringt die Prüfung. [worktrees](https://code.claude.com/docs/en/worktrees.md)
- **Woran der Trust hängt:**
  - Im Repo hängt er an der Repo-Wurzel; in einem Worktree an der Wurzel des **Haupt-Checkouts**. Ein Git-Worktree braucht also keinen neuen Trust-Dialog, egal wo er liegt.
  - Außerhalb eines Repos hängt er am Startordner und deckt dessen Unterordner ab. „Trusting a parent folder doesn't count“ gilt dabei für bestimmte Regeln.
  - Quelle: [permissions](https://code.claude.com/docs/en/permissions.md#project-allow-rules-and-workspace-trust)
  - **Einschätzung:** Eine Ordnerkopie ohne Git an einem neuen Ort löst beim ersten interaktiven Start den Trust-Dialog aus.
- Die Doku empfiehlt, `.claude/worktrees/` in `.gitignore` aufzunehmen. [worktrees](https://code.claude.com/docs/en/worktrees.md)
- Außerhalb von Git und ohne `WorktreeCreate`-Hook endet `--worktree` mit `Can only use --worktree in a git repository`. [worktrees](https://code.claude.com/docs/en/worktrees.md#can-only-use---worktree-in-a-git-repository)
- Mit `--worktree "#1234"` oder einer PR/MR-URL holt Claude Code den Head des PR von `origin` und legt `.claude/worktrees/pr-<number>` an. [worktrees](https://code.claude.com/docs/en/worktrees.md#branch-from-a-pull-request)
- Gibt es den Namen schon, öffnet Claude Code den vorhandenen Worktree. Unter engen Bedingungen setzt es ihn auf den Default-Branch zurück: sauber, eigener Branch, nichts Eigenes oder schon gemergt. [worktrees](https://code.claude.com/docs/en/worktrees.md#reuse-a-worktree-name)

### 1.2 Basis-Branch: `worktree.baseRef`

- Standard ist `"fresh"`: Der Worktree zweigt von `origin/<default-branch>` ab, **nicht** vom lokalen HEAD. Ungepushte Commits fehlen also.
- Mit `"head"` zweigt er vom aktuellen lokalen HEAD ab. Ein Branchname als Wert ist nicht möglich.
- Bei `"fresh"` holt Claude Code den Default-Branch nach, wenn der letzte Fetch älter als 24 h ist. Der Fetch ist auf 5 s begrenzt und wartet nie auf Eingaben.
- Ohne Remote fällt Claude Code auf den lokalen HEAD zurück.

Quellen: [worktrees](https://code.claude.com/docs/en/worktrees.md#choose-the-base-branch), [settings-reference](https://code.claude.com/docs/en/settings-reference.md#worktree-baseref)

### 1.3 `.worktreeinclude`

- Liegt im Projekt-Root und nutzt `.gitignore`-Syntax.
- Kopiert werden nur Dateien, die ein Muster treffen **und** gitignored sind. Getrackte Dateien werden nie doppelt kopiert.
- Für Muster mit `**/` in ganz ignorierten Ordnern gelten Sonderregeln, seit v2.1.239.
- Gilt für `--worktree`, Subagent-Worktrees und Desktop-Parallelsessions.
- Mit einem `WorktreeCreate`-Hook wird die Datei **nicht** verarbeitet.

Quelle: [worktrees](https://code.claude.com/docs/en/worktrees.md#copy-gitignored-files-into-worktrees)

**Befund: andere Werkzeuge lesen dieselbe Datei.** Codex [git-worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees), Conductor („Commit `.worktreeinclude`“) [scripts](https://www.conductor.build/docs/reference/scripts) und worktrunk [step](https://worktrunk.dev/step/) verwenden dasselbe Format und dieselbe Regel „ignoriert und gematcht“. Die Datei ist damit ein De-facto-Standard.

### 1.4 Weitere `worktree.*`-Einstellungen

Quelle: [settings-reference](https://code.claude.com/docs/en/settings-reference.md#worktree)

- `worktree.symlinkDirectories` verlinkt Ordner wie `node_modules` per Symlink aus dem Haupt-Checkout in jeden Worktree.
- `worktree.sparsePaths` nutzt Sparse-Checkout. Dafür schaltet Git `extensions.worktreeConfig` in der gemeinsamen `.git/config` ein. Claude Code entfernt den Eintrag nur, wenn es ihn selbst gesetzt hat. [large-codebases](https://code.claude.com/docs/en/large-codebases.md)
- `worktree.bgIsolation` ist `"worktree"` (Standard) oder `"none"`.
- `worktree.location` wirkt nur für Desktop-SSH-Sessions.
- Die Desktop-App ignoriert für den Worktree des Code-Tabs `baseRef`, `sparsePaths` und `symlinkDirectories`. [desktop](https://code.claude.com/docs/en/desktop.md)

### 1.5 Hooks `WorktreeCreate` und `WorktreeRemove`

Quelle: [hooks](https://code.claude.com/docs/en/hooks.md#worktreecreate)

**Wann sie feuern:**

- `WorktreeCreate` feuert bei `--worktree`, `EnterWorktree`, Subagents mit `isolation: worktree`, Workflows, Background-Sessions und `remote-control`.
- Nicht bei `git worktree add` über Bash.
- Matcher werden ignoriert.

**Verhalten:**

- Der Hook **ersetzt** die Git-Logik vollständig. `.worktreeinclude` entfällt dann.
- Eingabe: Die allgemeinen Felder plus `name`.
- Ausgabe eines Command-Hooks: Der Pfad steht in der letzten nicht leeren Zeile von stdout. Ein HTTP-Hook liefert `hookSpecificOutput.worktreePath`.
- Exit ≠ 0 lässt die Anlage scheitern.
- Absolute Pfade mit `.`/`..` und Pfade über Symlinks unter dem Repo-Root werden abgelehnt.

**`WorktreeRemove`:**

- Bekommt `worktree_path`.
- Ohne diesen Hook fällt Claude Code auf `git worktree remove --force` zurück. Einen Ordner, den Git nicht kennt, lässt es liegen.
- Den Branch eines Hook-Worktrees löscht Claude Code **nie**.
- Für Subagent- und Workflow-Worktrees aus Hooks läuft `WorktreeRemove` nicht.

**Ohne Git:**

- Ein Hook-Ordner besteht die Prüfung nur, wenn **kein** Git-Repo ihn enthält. Der Hook soll ihn also außerhalb jedes Repos anlegen. [worktrees](https://code.claude.com/docs/en/worktrees.md#claude-code-refuses-to-use-a-worktree)
- Claude Code findet Änderungen per Git und sieht deshalb in Nicht-Git-Ordnern keine. Der Remove-Hook muss selbst auf Arbeit prüfen. [hooks](https://code.claude.com/docs/en/hooks.md#worktreeremove)

### 1.6 Aufräumen

Quelle: [worktrees](https://code.claude.com/docs/en/worktrees.md#clean-up-worktrees)

**Beim Beenden einer interaktiven Session** prüft Claude Code auf geänderte oder untracked Dateien, Submodule und neue Commits.

- **Gitignorte Dateien (`.env`) zählen nicht und können verloren gehen.**
- Unbenannte, saubere Sessions löschen Worktree und Branch automatisch. Benannte fragen nach.
- Mit Änderungen fragt Claude Code: behalten oder löschen.
- `-p`-Läufe räumen nicht auf. Der Lock bleibt, bis ein späterer Sweep ihn löst.

**Periodischer Sweep:**

- Er entfernt Worktrees von Subagents und Background-Sessions, die älter als `cleanupPeriodDays` sind (Standard 30).
- Worktrees mit Arbeit lässt er liegen.
- Worktrees, die **mit `git worktree add` außerhalb `.claude/worktrees/` angelegt wurden**, rührt er nicht an. [worktrees](https://code.claude.com/docs/en/worktrees.md#clean-up-subagent-and-background-session-worktrees), [settings-reference](https://code.claude.com/docs/en/settings-reference.md#cleanupperioddays)

**Locks und Windows:**

- Claude Code setzt `git worktree lock` auf Agent-Worktrees und löst Locks toter Prozesse. Eigene Locks des Nutzers löst es nie.
- Unter Windows löscht es bei Junctions/Symlinks im Worktree nur den Link, nicht das Ziel.

### 1.7 Isolation, die Claude Code erzwingt

- Nur in Sessions, die mit `--worktree` (ohne `--tmux`) gestartet oder per `EnterWorktree` verschoben wurden, blockiert Claude Code bestimmte Zugriffe auf den Haupt-Checkout:
  - Edit/Write dorthin
  - Bash/PowerShell mit cwd dort
  - Git-Umleitungen (`-C`, `GIT_DIR`, …)
- Das gilt auch für alle Subagents dieser Session.
- `cp` oder Shell-Redirects in den Haupt-Checkout erkennt es nicht.

Quelle: [worktrees](https://code.claude.com/docs/en/worktrees.md#how-claude-code-enforces-isolation)

Für PowerShell-Befehle gilt nur die Prüfung des Arbeitsordners. Unter Windows ist die Durchsetzung damit schwächer. [worktrees](https://code.claude.com/docs/en/worktrees.md#how-claude-code-enforces-isolation)

**Einschätzung:** Startet Minimap `claude` einfach mit einem selbst angelegten Ordner als cwd, gibt es diese Durchsetzung **nicht**. Die Session ist dann nur durch den cwd isoliert.

### 1.8 Was Worktrees mit dem Haupt-Checkout teilen

Quelle: [worktrees](https://code.claude.com/docs/en/worktrees.md#what-worktrees-share-with-the-main-checkout), [settings](https://code.claude.com/docs/en/settings.md)

- **`.git`:** Alle Git-Befehle schreiben in das gemeinsame `.git`.
- **Plugins:** Projekt-Plugins laden auch im Worktree.
- **Freigaben:** „Yes, don't ask again“ landet in der `.claude/settings.local.json` des **Haupt-Checkouts**. **Unter Windows** und in einigen anderen Fällen bleibt die Regel dagegen beim Worktree.
- **Gitignorte `.claude/skills|agents|commands`:** Fehlen sie im Worktree, liest Claude Code sie aus dem Haupt-Checkout.
- **Desktop-Worktree-Sessions:** Settings, Hooks, Skills und `.mcp.json` kommen aus dem Root des Haupt-Checkouts. `CLAUDE.md` und `.claude/rules/` kommen aus dem Worktree.
- **Hook-Pfade:** `${CLAUDE_PROJECT_DIR}` bleibt beim Projekt-Root, `cwd` im Hook-Input folgt dem Worktree.

### 1.9 Transkripte und Memory: nach Pfad verschlüsselt

- Transkripte liegen unter `~/.claude/projects/<project>/<session-id>.jsonl`. `<project>` ist der **Arbeitsordner-Pfad**, nicht-alphanumerische Zeichen werden zu `-`. Ab 200 Zeichen wird gekürzt und ein Hash angehängt. [sessions](https://code.claude.com/docs/en/sessions.md)
- Betritt oder verlässt Claude einen von Claude Code per Git angelegten Worktree, wandert das Transkript in den Ordner des neuen cwd.
- Bei Hook-Worktrees bleibt es beim Startordner. [worktrees](https://code.claude.com/docs/en/worktrees.md#transcript-location)
- Auto-Memory ist pro **Repo** gemeinsam für alle Worktrees. Außerhalb von Git gilt der Projektordner. [memory](https://code.claude.com/docs/en/memory.md)
- `/resume` zeigt mit `Ctrl+W` Sessions aller Worktrees des Repos. [sessions](https://code.claude.com/docs/en/sessions.md)

**Einschätzung:** Das beantwortet die offene Frage in `kosten/01`: Sessions aus Worktrees liegen unter dem kodierten Worktree-Pfad. Minimap muss Sessions also über alle Worktree-Pfade eines Repos einsammeln.

### 1.10 Subagents mit `isolation: worktree`

- Das Frontmatter-Feld `isolation: worktree` gibt dem Subagent eine temporäre Kopie vom Default-Branch, außer `baseRef` steht auf `"head"`.
- Ohne Änderungen kann Claude Code den Worktree sofort entfernen.
- Der Subagent lädt `CLAUDE.md` und `.claude/rules/` aus der Hauptunterhaltung, nicht aus dem Worktree.

Quellen: [sub-agents](https://code.claude.com/docs/en/sub-agents.md), [worktrees](https://code.claude.com/docs/en/worktrees.md#isolate-subagents-with-worktrees)

### 1.11 Desktop-App (Claude Code im Code-Tab)

Quelle: [desktop](https://code.claude.com/docs/en/desktop.md#run-a-session-in-its-own-worktree)

- **Einschalten:** Schalter „Worktree“ pro Session oder als Standard einer gespeicherten Umgebung.
- **Ort:** Standard ist `<project-root>/.claude/worktrees/`. „Worktree location“ ist in den Einstellungen änderbar.
- **Branchnamen:** „Branch prefix“ wird jedem Worktree-Branch vorangestellt.
- **Voraussetzung:** Git ist Pflicht.
- **Archivieren:** Gitignorte Dateien zählen nicht als Änderungen und werden gelöscht. Andere ungesicherte Änderungen bleiben etwa 30 Tage nach dem Archivieren auf der Platte. Optional archiviert die App nach Merge oder Schließen des PR automatisch.

---

## 2. Wie andere Werkzeuge es machen

| Werkzeug | Ort | Branch | Vorbereitung | Env-Dateien | Ports | Aufräumen / Rückweg |
|---|---|---|---|---|---|---|
| **Claude Code CLI** | `.claude/worktrees/<name>` | `worktree-<name>` | keine Skripte (nur Hooks, `symlinkDirectories`) | `.worktreeinclude` | – | Abfrage beim Beenden, Sweep, `git worktree remove` |
| **Codex App** (OpenAI) | `$CODEX_HOME/worktrees`, änderbar unter „Worktree root“ | **detached HEAD**; „Create branch here“ → Präfix `codex/` | „Local environments“: Setup-Skripte pro OS in `.codex/` (committbar), laufen bei neuer Worktree | `.worktreeinclude`; ignoriertes `AGENTS.override.md` automatisch | nicht belegt | behält 15 neueste; vor Löschen Snapshot mit Restore; „Handoff“ verschiebt Thread zwischen Local und Worktree |
| **Grok Build Agents Window** (ex Cursor) | Agents Window nicht belegt; TUI: `~/.grok/worktrees/<repo>/<name>` | nicht belegt | `.cursor/worktrees.json`: `setup-worktree[-unix\|-windows]`, Befehle oder Skriptpfad | per Skript, `$ROOT_WORKTREE_PATH` | nicht belegt | max. 25 Worktrees maschinenweit; Cleanup **prüft Git-Status nicht**; `/apply-worktree` |
| **Conductor** (macOS) | `~/conductor/workspaces/<repo>/<workspace>` (früher `.conductor/` im Repo) | eigener Branch; Agent benennt ihn im ersten Chat um; Ordner = Stadtname (`warsaw-v2`) | Setup-, Run- und Archive-Skripte; teilbar via eingechecktem Skript | „Files to copy“ (`.worktreeinclude`) | `CONDUCTOR_PORT` … +9 (10 Ports); Run-Modus „nonconcurrent“ für feste Ports/DB | Archive-Skript; Archivieren und Wiederherstellen inkl. Chat |
| **VS Code Agents Window / Copilot CLI** | nicht belegt | eigener Branch pro Worktree | Setup oder „ignored files to copy“ (Einstellungsname nicht belegt); Symlinks großer Ordner experimentell | ja (Name offen) | – | „Open Worktree Cleanup“: committet nicht ignorierte Änderungen in den Branch, löscht den Ordner, behält Branch und Historie; Restore baut den Worktree neu |
| **Vibe Kanban** | `.vibe-kanban-workspaces`, änderbar | `vk/<id>-<slug>` | Setup-, Cleanup- und Dev-Server-Skript; Multi-Repo-Workspaces | Copy-Files nicht belegt | Dev-Server gibt seine URL auf stdout aus, keine Zuteilung | Archiv; PR/Merge |
| **Superset → Paradev** | eigener Ordner (Pfad nicht belegt) | eigener Branch | `.paradev/config.json` (setup/teardown/run) | per Setup-Skript | **widersprüchlich**: zeigt Ports nur an, keine Zuteilung | löschen nach Merge |
| **worktrunk** (`wt`) | Vorlage, Standard **Geschwisterordner** `{{repo_path}}/../{{repo}}.{{branch\|sanitize}}` | Branchname | Hooks `pre-start`/`post-start`/`pre-merge`/`post-merge` … | `wt step copy-ignored` (mit Reflink) + `.worktreeinclude` | Filter `hash_port` | `wt merge`: commit → rebase → ff-merge → Worktree und Branch weg |
| **git-worktree-runner** (`git gtr`) | `gtr.worktrees.dir`; Ordner = Branch mit `/`→`-` | Branch | `postCreate`-Hooks, `.gtrconfig` (erst nach `git gtr trust`) | `[copy] include/exclude`, `includeDirs` (z. B. `node_modules`) | – | `gtr rm [--delete-branch]`, `gtr clean --merged` |
| **uzi** | `~/.local/share/uzi/worktrees/` | eigener Branch | tmux-Session pro Agent | – | eigener Port pro Dev-Server | `uzi kill` |
| **container-use** (Dagger) | Container + Git-Branch | eigener Branch | Container | – | – | Review per `git checkout`; **Projekt archiviert** |
| **Sculptor** (Imbue) | aktuell: Worktree pro Agent (früher: Docker-Container) | eigener Branch | nicht belegt | – | – | Agenten pushen in ein lokales Git-Remote, man holt per `git fetch && git checkout`; früher „Pairing Mode“ |
| **Crystal → Nimbalyst** | Geschwisterordner `../{project_name}_worktrees/{name}/` | `worktree/<name>` (z. B. `worktree/swift-falcon`), `--no-track` | nicht beschrieben | nicht beschrieben | – | Löschen entfernt Ordner, Registrierung und Branch; Sessions bleiben. Crystal seit Februar 2026 abgekündigt |
| **jj workspaces** | frei wählbar | Change statt Branch | – | – | – | `workspace forget` behält Dateien; `workspace remove` löscht auch ignorierte; `update-stale` |

### Quellen zur Tabelle

- **Codex App:** [git-worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees) (Weiterleitung von developers.openai.com/codex/app/worktrees), [local-environment](https://learn.chatgpt.com/docs/environments/local-environment.md)
- **Grok Build / Cursor:** [worktrees](https://docs.grok.com/build/agents-window/configuration/worktrees.md). cursor.com/docs/configuration/worktrees leitet per 308 dorthin weiter. Die Übernahme durch SpaceX/xAI und die Umbenennung kennen wir nur aus Suchtreffern: [The New Stack](https://thenewstack.io/spacex-cursor-grok-build/), [MacObserver](https://www.macobserver.com/news/spacex-renames-cursor-to-grok-build-with-a-faster-interface-and-new-ai-coding-tools/).
- **Conductor:** [git-worktrees](https://conductor.build/docs/concepts/git-worktrees), [Changelog 0.25.0](https://www.conductor.build/changelog/0.25.0-workspace-storage-improvements-ai-response-metadata-and-slash-commands), [scripts](https://www.conductor.build/docs/reference/scripts), [environment-variables](https://www.conductor.build/docs/reference/environment-variables), [workspaces-and-branches](https://conductor.build/docs/concepts/workspaces-and-branches)
- **VS Code:** [worktrees](https://code.visualstudio.com/docs/agents/run/worktrees), [copilot-cli](https://code.visualstudio.com/docs/agents/agent-types/copilot-cli)
- **Vibe Kanban:** [creating-workspaces](https://www.vibekanban.com/docs/workspaces/creating-workspaces.md), [projects-repositories](https://vibekanban.com/docs/settings/projects-repositories)
- **Superset/Paradev:** docs.superset.sh leitet per 308 auf [docs.paradev.com](https://docs.paradev.com/) weiter, [superset-model](https://docs.paradev.com/superset-model). Eine Umbenennung bestätigt keine der Seiten. Das alte [README](https://raw.githubusercontent.com/superset-sh/superset/main/README.md) zeigt inzwischen Paradev. Laut Suchtreffern gab es früher 10 Ports pro Workspace, die aktuelle Seite sagt „shares the machine's ports“.
- **worktrunk:** [config](https://worktrunk.dev/config/), [step](https://worktrunk.dev/step/), [README](https://cdn.jsdelivr.net/gh/max-sixty/worktrunk@main/README.md)
- **gtr:** [README](https://github.com/coderabbitai/git-worktree-runner)
- **uzi:** nur Such-Snippets aus den Mintlify-Docs, [Übersicht](https://www.mintlify.com/devflowinc/uzi/introduction). **dünn**
- **container-use:** [README](https://cdn.jsdelivr.net/gh/dagger/container-use@main/README.md): „This project is archived and no longer maintained“.
- **Sculptor:** Die aktuelle [Produktseite](https://imbue.com/product/sculptor) sagt: „Each workspace is an isolated worktree with its own branch“ und „Your agents push to a local git remote“. Die ältere Container-Architektur und „Pairing Mode“ stammen aus [Imbue-Blog](https://imbue.com/blog/containers) und Suchtreffern zu docs.imbue.com. Die Docs-Domain war beim Abruf nicht erreichbar (DNS-Fehler).
- **Crystal/Nimbalyst:** [Crystal README](https://raw.githubusercontent.com/stravu/crystal/main/README.md), [Nimbalyst WORKTREES.md](https://github.com/Nimbalyst/nimbalyst/blob/main/docs/WORKTREES.md)
- **jj:** [working-copy](https://docs.jj-vcs.dev/latest/working-copy/). Ob Nebenworkspaces in einem colocated Repo für Git sichtbar sind: nicht belegt.

### Muster, die sich durchgesetzt haben (Einschätzung, gestützt auf die Tabelle)

1. **Ort außerhalb des Repos** gewinnt an Boden:
   - Conductor zog von `.conductor/` nach `~/conductor/workspaces/`. Begründung: kein Ignorieren in VCS und Build-Tools mehr nötig, und es „will help prevent the agents from getting confused about where to edit files“ ([Changelog](https://www.conductor.build/changelog/0.25.0-workspace-storage-improvements-ai-response-metadata-and-slash-commands)).
   - Codex nutzt `$CODEX_HOME/worktrees`, uzi `~/.local/share`, Nimbalyst und worktrunk Geschwisterordner.
   - Claude Code legt die Kopien standardmäßig ins Repo. Bei Vibe Kanban ist offen, wo `.vibe-kanban-workspaces` liegt.
2. **`.worktreeinclude` als gemeinsames Format** für gitignorte Dateien.
3. **Setup-Skript pro OS, eingecheckt im Repo**: Codex `.codex/`, Cursor/Grok `.cursor/worktrees.json` mit `-unix`/`-windows`, Paradev `.paradev/config.json`.
4. **Variablen für Root und Workspace** stehen den Skripten zur Verfügung (`CONDUCTOR_ROOT_PATH`, `ROOT_WORKTREE_PATH`).
5. **Port-Block pro Workspace**: Conductor 10 Ports, worktrunk `hash_port`. Dazu ein Modus „nicht parallel“ für Ressourcen, die sich nicht teilen lassen.
6. **Begrenzte Anzahl und Snapshots vor dem Löschen**: Codex 15 mit Snapshot. Gegenbeispiel: Grok Build löscht ohne Git-Prüfung.
7. **Archivieren statt Löschen**:
   - VS Code baut beim Wiederherstellen einer Session den Worktree neu auf.
   - Codex stellt aus einem Snapshot wieder her.
   - Claude Desktop behält Worktrees mit Änderungen etwa 30 Tage, „Unarchive“ holt sie zurück.
   - Conductor (Wiederherstellen samt Chat) nur laut Suchtreffern.

---

## 3. Isolation ohne Git

### 3.1 Copy-on-Write-Klone (Befund)

**macOS (APFS):**

- `clonefile(2)` und `cp -c` erzeugen CoW-Klone. [clonefile(2)](https://keith.github.io/xcode-man-pages/clonefile.2.html), [alexwlchan](https://alexwlchan.net/2025/cloning-with-python/)
- Die Manpage rät davon ab, ganze Verzeichnisbäume mit `clonefile` zu klonen, und empfiehlt dafür `copyfile(3)`.

**Linux:**

- `ioctl FICLONE` auf btrfs und XFS, ext4 kann keine Reflinks. [worktrunk step](https://worktrunk.dev/step/)
- Die Manpage [FICLONE(2const)](https://man.archlinux.org/man/core/man-pages/FICLONE.2const.en) ist nur als Suchtreffer gesehen, nicht geöffnet.

**Windows:**

- ReFS und **Dev Drive** unterstützen Block Cloning ab Windows 11 24H2 und Server 2025. `CopyFile` klont dann automatisch. [Dev Drive](https://learn.microsoft.com/en-us/windows/dev-drive/), [Engineering@Microsoft](https://devblogs.microsoft.com/engineering-at-microsoft/copy-on-write-performance-and-debugging/)
- Der Engineering-Blog sagt: „Server 2025 and Windows 11 24H2 ship with an enhancement to automatically use copy-on-write linking“. Für Dev Drive ist es standardmäßig an, laut Autorenkommentar auch für ReFS. Limit: „only 8176 clones of a data block“.
- „NTFS unterstützt kein CoW“ stützt sich nur auf einen Suchtreffer zum README von [microsoft/CopyOnWrite](https://github.com/microsoft/CopyOnWrite) und auf [worktrunk step](https://worktrunk.dev/step/) („ext4 and NTFS: … full copy“).
- Dev Drive erfordert:
  - Windows 11 ab Build 22621.2338
  - mindestens 50 GB
  - Admin-Rechte
  - nicht auf `C:`; ein Volume wird **nur beim Formatieren** zum Dev Drive
- Microsoft Defender läuft auf einem Dev Drive im „performance mode“. [Dev Drive](https://learn.microsoft.com/en-us/windows/dev-drive/)

**Node.js/Electron (wichtig für Minimap):**

- Dokumentiert ist: `fs.copyFile`/`fs.cp` mit `COPYFILE_FICLONE` versucht einen Reflink und fällt sonst auf eine normale Kopie zurück. `COPYFILE_FICLONE_FORCE` schlägt fehl, wenn das nicht geht. [Node fs](https://github.com/nodejs/node/blob/main/doc/api/fs.md), [libuv fs](https://docs.libuv.org/en/v1.x/fs.html)
- Quelltext von libuv `v1.x` (letzter Commit an `src/unix/fs.c` am 2026-11-13):
  - Unix klont nur über `ioctl(FICLONE)` und nur dort, wo `FICLONE` definiert ist (Linux).
  - **Für macOS gibt es keinen `clonefile`-Pfad.**
  - Windows ruft `CopyFileW` auf und gibt bei `FICLONE_FORCE` `ENOSYS` zurück.
  - Quellen: [unix/fs.c](https://github.com/libuv/libuv/blob/v1.x/src/unix/fs.c), [win/fs.c](https://github.com/libuv/libuv/blob/v1.x/src/win/fs.c), [nodejs/node#24521](https://github.com/nodejs/node/issues/24521)
- **Einschätzung:**
  - Unter macOS klont `fs.cp` aus Electron heraus wahrscheinlich **nicht**.
  - Unter Windows klont es auf Dev Drive/ReFS „gratis“ über `CopyFileW`.
  - Das in Electron gebündelte libuv kann abweichen. Vor einer Festlegung **empirisch messen**, zum Beispiel per Platzverbrauch nach dem Kopieren.
  - Alternativen: `cp -c` auf macOS oder `@reflink/reflink` (NAPI-RS, Linux/macOS/Windows inkl. Dev Drive) [pnpm/reflink](https://github.com/pnpm/reflink).

### 3.2 Andere Wege

- **Einfache Ordnerkopie:** geht überall. Kosten: Zeit und Platz. Auf NTFS und ext4 ist das immer eine volle Kopie ([worktrunk step](https://worktrunk.dev/step/)).
- **Overlay-Dateisysteme:**
  - Linux-overlayfs braucht ein beschreibbares Upper-Layer mit xattr-Unterstützung (NFS ungeeignet). [kernel overlayfs](https://www.kernel.org/doc/Documentation/filesystems/overlayfs.rst)
  - Ohne Root geht `fuse-overlayfs` ab Linux 4.18 in User-Namespaces. [fuse-overlayfs(1)](https://man.archlinux.org/man/fuse-overlayfs.1.en)
  - Ein gleichwertiges Werkzeug für macOS und Windows ohne Zusatzsoftware wurde nicht gefunden. **dünn**
- **jj workspaces:** mehrere Arbeitskopien an einem Repo. Ein Workspace wird „stale“, wenn ein anderer seinen Commit umschreibt; Abhilfe ist `jj workspace update-stale`. [working-copy](https://docs.jj-vcs.dev/latest/working-copy/)
- **Container:** Sculptor und container-use (inzwischen archiviert) isolieren per Docker. Die VS-Code-Doku betont: „A Git worktree … isn't a security boundary“. [VS Code copilot-cli](https://code.visualstudio.com/docs/agents/agent-types/copilot-cli)

### 3.3 Ergebnisse ohne Git zurückführen

**Befund:**

- `git diff --no-index` vergleicht zwei Pfade auch außerhalb eines Repos. [git-diff](https://git-scm.com/docs/git-diff); nur Suchtreffer-Auszug, Seite nicht geöffnet.
- `git apply` ohne `--index` „does not require them to be in a Git repository“. [git-apply](https://github.com/git/git/blob/master/Documentation/git-apply.adoc)
- Beides braucht aber das **Git-Programm**.

**Einschätzung für den Fall „ganz ohne Git“:**

1. Beim Anlegen einen **Baseline-Stand** festhalten: Hash oder `mtime`/Größe je Datei, oder eine schreibgeschützte Klon-Kopie.
2. Beim Zurückführen Dreiwege-Vergleich je Datei:
   - nur im Arbeitsordner geändert → übernehmen
   - nur im Original geändert → behalten
   - beide geändert → Konflikt anzeigen
3. Für den Textmerge eignet sich eine JS-Bibliothek wie `node-diff3`: `Diff3.merge(a, o, b)`, MIT, letzte Version 3.2.0 aus 2025. [node-diff3](https://github.com/bhousel/node-diff3)
4. Binärdateien: nur „ersetzen“ oder „behalten“.
5. Löschungen und Umbenennungen sind ohne VCS nicht eindeutig. Minimap kann sie nur als „gelöscht“ und „neu“ zeigen.

---

## 4. Vorbereitung: Best Practices

### 4.1 Abhängigkeiten (`node_modules`)

- **pnpm:**
  - Hardlinks aus dem Content-Store. Mit `virtualStoreType: global` (globaler virtueller Store) enthält `node_modules` pro Worktree nur Symlinks, und weitere Installs sind „nearly instant“.
  - Warnung: Der Store ist gemeinsamer, beschreibbarer Zustand. Nur für Projekte und Agenten einsetzen, die einander vertrauen. Laut Doku experimentell; `enableGlobalVirtualStore: true` ist gleichwertig.
  - Minimap selbst nutzt npm. pnpm ist hier nur Kontext für Nutzerprojekte.
  - Quellen: [pnpm git-worktrees](https://pnpm.io/git-worktrees), [global virtual store](https://pnpm.io/global-virtual-store)
- **Symlink oder Junction auf das `node_modules` des Haupt-Checkouts:**
  - Claude Code `worktree.symlinkDirectories` [settings-reference](https://code.claude.com/docs/en/settings-reference.md#worktree-symlinkdirectories), gtr `includeDirs` [gtr](https://github.com/coderabbitai/git-worktree-runner).
  - Risiko: Änderungen über den Link treffen das Original. VS Code nennt das ausdrücklich [VS Code worktrees](https://code.visualstudio.com/docs/agents/run/worktrees).
  - **Lokaler Befund:** In Minimap-Worktrees zeigt `node_modules` per Junction auf den Haupt-Checkout, und `npm ls` meldet „extraneous“ (`.scratch/app-rahmen/issues/29-…md`, `31-…md`).
- **Reflink-Kopie** von `node_modules`: worktrunk `wt step copy-ignored` klont auf APFS, btrfs, XFS und ReFS und kopiert sonst voll. `reflink-only` verhindert volle Kopien. [worktrunk step](https://worktrunk.dev/step/)
- **Neu installieren:** Codex, Conductor und Vibe Kanban führen im Setup-Skript `npm install`/`npm ci` aus. [local-environment](https://learn.chatgpt.com/docs/environments/local-environment.md), [scripts](https://www.conductor.build/docs/reference/scripts)
- **Einschätzung:**
  - Für Minimap-Nutzer mit npm ist „neu installieren“ am robustesten, aber am langsamsten.
  - Eine Junction ist am schnellsten, teilt aber den Zustand. Ein `npm install` im Worktree mit geändertem Lockfile verändert dann das Original.
  - Ein Reflink ist der beste Kompromiss, wenn das Dateisystem ihn kann.

### 4.2 Gitignorte Dateien und Geheimnisse

- `.worktreeinclude` gilt nur für Dateien, die ignoriert sind **und** gematcht werden ([worktrees](https://code.claude.com/docs/en/worktrees.md#copy-gitignored-files-into-worktrees)).
- Codex überspringt Symlinks in der Quelle und vorhandene Zieldateien ([git-worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees)). worktrunk überschreibt nichts ohne `--force` ([step](https://worktrunk.dev/step/)).
- gtr kennt `include`/`exclude`-Muster, etwa `**/.env.example` einschließen und `**/.env` ausschließen ([gtr](https://github.com/coderabbitai/git-worktree-runner)). Die Empfehlung, Produktionsgeheimnisse wie `**/.env.production` auszuschließen, stammt nur aus einem Suchtreffer.
- Hooks und Kommandos aus der Repo-Datei `.gtrconfig` laufen erst nach `git gtr trust` ([gtr](https://github.com/coderabbitai/git-worktree-runner)).
- **Achtung:** Transkripte sind unverschlüsselt. Liest ein Agent `.env`, steht der Wert im JSONL. [claude-directory](https://code.claude.com/docs/en/claude-directory.md)

### 4.3 Ports, Datenbanken, Docker

- **Ports:** Conductor vergibt einen 10er-Block pro Workspace (`CONDUCTOR_PORT`). Für unteilbare Ressourcen wie feste Ports, eine lokale DB oder einen Docker-Stack gibt es den Modus „nonconcurrent“, der passende Aktionen in anderen Workspaces stoppt. [scripts](https://www.conductor.build/docs/reference/scripts)
- **Docker Compose:** „Compose uses a project name to isolate environments from each other.“ Reihenfolge: `-p` vor `COMPOSE_PROJECT_NAME` vor `name:` vor dem Ordnernamen. Weil der Ordnername eingeht, bekommt jede Arbeitskopie mit eigenem Ordnernamen schon einen eigenen Projektnamen. [Compose project name](https://docs.docker.com/compose/how-tos/project-name/)
- **Datenbanken und Build-Caches:** außer den Conductor-Hinweisen nur Blogbeiträge gefunden. **dünn**

### 4.4 Lange Pfade und Symlinks unter Windows

- **MAX_PATH:**
  - Die Grenze liegt bei 260 Zeichen.
  - Aufheben lässt sie sich nur, wenn **beides** zutrifft: `LongPathsEnabled=1` in der Registry (oder per Gruppenrichtlinie) **und** `longPathAware` im Manifest der Anwendung. [MS Learn](https://learn.microsoft.com/en-us/windows/win32/fileio/maximum-file-path-limitation)
  - Git für Windows schaltet lange Pfade standardmäßig aus („Windows does not properly support files and directories longer than 260 characters“). Opt-in per `core.longpaths=true`, und auch dann können Skript-Befehle scheitern. [Git for Windows](https://gitforwindows.org/git-cannot-create-a-file-or-directory-with-a-long-path.html)
- **Einschätzung:** `<repo>\.claude\worktrees\<name>\…` verlängert jeden Pfad um etwa 20 bis 40 Zeichen. Kurze Wurzeln wie `%LOCALAPPDATA%\Minimap\wt\<kurz-id>` helfen.
- **Symlinks:**
  - Sie brauchen `SeCreateSymbolicLinkPrivilege`. Das haben standardmäßig nur Admins hinter UAC; der Entwicklermodus hebt die Einschränkung auf.
  - Git für Windows unterstützt Symlinks nur per Opt-in `core.symlinks=true`. [Git for Windows: symbolic links](https://gitforwindows.org/symbolic-links)
  - Dass `clone`/`init` den Wert nach einem Test automatisch setzt, stammt nur aus einem Suchtreffer.
  - Ob Junctions dasselbe Recht brauchen: nicht belegt. Einschätzung: nein. Minimaps eigene Worktrees nutzen bereits eine Junction für `node_modules` (lokaler Befund).

### 4.5 Speicherplatz

- **Platzbedarf:** pnpm nennt `node_modules` mit „hundreds of megabytes each“ als Hauptkostenpunkt. [pnpm git-worktrees](https://pnpm.io/git-worktrees)
- **Geteiltes Git-Objektlager:** Worktrees teilen sich das `.git`, kosten also nur die Arbeitsdateien. [git-worktree](https://git-scm.com/docs/git-worktree)
- **Obergrenzen:** Codex behält höchstens 15 Worktrees, Grok Build 25. Beides sind Platzgrenzen. [git-worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees), [Grok worktrees](https://docs.grok.com/build/agents-window/configuration/worktrees.md)

---

## 5. Lebenszyklus

### 5.1 Wo die Kopien liegen

| Ort | Pro | Contra | Belege |
|---|---|---|---|
| Im Repo (`.claude/worktrees/`) | Claude Code findet, sweept und schützt die Kopien; Vorgabe von CLI und Desktop | muss in `.gitignore` sowie in Test-, Lint- und Bundle-Konfiguration ausgeschlossen werden; IDE- und Watcher-Last; doppelte Regeln | [worktrees](https://code.claude.com/docs/en/worktrees.md); Minimap schließt `.claude/worktrees/**` schon in `vitest.config.ts`, `eslint.config.js`, `.fallowrc.jsonc` und `.gitignore` aus (lokaler Befund) |
| Geschwisterordner (`../repo.branch`) | keine Verschachtelung | verstreut im Elternordner | Standard von worktrunk [config](https://worktrunk.dev/config/) |
| App-Daten (`~/conductor/...`, `$CODEX_HOME`) | sauber getrennt; kurze Pfade möglich | Claude-Sweep greift nicht; Startordner liegt außerhalb des Repo-Baums | [Conductor](https://www.conductor.build/changelog/0.25.0-workspace-storage-improvements-ai-response-metadata-and-slash-commands), [Codex](https://learn.chatgpt.com/docs/environments/git-worktrees) |

### 5.2 Git-Mechanik

Quelle: [git-worktree](https://git-scm.com/docs/git-worktree)

- **`.git` ist eine Datei:** In einem verlinkten Worktree ist `.git` eine **Datei** mit `gitdir:`. Pfade sollte man mit `git rev-parse --git-path` auflösen. Die Metadaten liegen in `$GIT_DIR/worktrees/<id>`.
- **Ein Branch, ein Worktree:** Ein Branch lässt sich nur in einem Worktree auschecken. Codex umgeht das mit detached HEAD ([git-worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees)).
- **Entfernen:**
  - `git worktree remove` entfernt nur saubere Worktrees. Mit Änderungen oder Submodulen braucht es `--force`, bei einem Lock `--force --force`.
  - Den Haupt-Worktree kann man nicht entfernen.
- **Sperren:**
  - `git worktree lock --reason` schützt vor prune, move und remove.
  - `add --lock` sperrt ohne Race.
- **Aufräumen und Reparieren:**
  - `git worktree prune` mit `--dry-run` und `--expire` räumt Metadaten verschwundener Ordner ab. Automatisch geschieht das nach `gc.worktreePruneExpire`.
  - `repair` repariert nach manuellem Verschieben.
- **Relative Pfade:** `worktree.useRelativePaths` setzt `extensions.relativeWorktrees`, und ältere Git-Versionen können das Repo dann nicht mehr lesen.
- **Submodule und Mehrfach-Checkout:** Laut Git-Doku ist der Mehrfach-Checkout experimentell und die Unterstützung für Submodule unvollständig.

### 5.3 Ungesicherte Arbeit und Branches

- **Was als Änderung gilt:** Claude Code, Desktop und VS Code zählen gitignorte Dateien **nicht** als Änderung. Wer sie nicht wegkopiert, verliert sie. [worktrees](https://code.claude.com/docs/en/worktrees.md#clean-up-worktrees), [desktop](https://code.claude.com/docs/en/desktop.md), [VS Code](https://code.visualstudio.com/docs/agents/run/worktrees)
- **Sicherung vor dem Aufräumen:**
  - VS Code committet beim Cleanup nicht ignorierte Änderungen in den Branch und behält ihn.
  - Codex legt vor dem Löschen einen Snapshot an.
- **Branches löschen:**
  - worktrunk löscht sie nach `wt merge`.
  - gtr löscht nur mit `--delete-branch`.
  - Claude Code löscht den eigenen Branch, wenn ein sauberer, unbenannter Worktree entfernt wird, sonst nach Rückfrage.
  - Quellen: [worktrunk](https://cdn.jsdelivr.net/gh/max-sixty/worktrunk@main/README.md), [gtr](https://github.com/coderabbitai/git-worktree-runner)

### 5.4 Merge-Weg und Konflikte zwischen parallelen Agenten

- **Rückwege, wie sie dokumentiert sind:**
  - Branch und PR: Conductor, Paradev, Vibe Kanban, VS Code
  - lokaler Merge: worktrunk mit `wt merge`
  - Übernahme in den Haupt-Checkout: Codex „Handoff“, Grok `/apply-worktree`, Sculptor „Pairing Mode“
- **Prüfen nach dem Zusammenführen:** VS Code rät, nach dem Zusammenführen die Checks auf dem Zielbranch neu laufen zu lassen. [VS Code](https://code.visualstudio.com/docs/agents/run/worktrees)
- **Konflikte zwischen parallelen Agenten:** Keines der geprüften Werkzeuge erkennt sie vorab. **dünn**
- **Einschätzung:** Für Minimap bietet sich eine Anzeige „berührt dieselben Dateien wie Session X“ an. Grundlage wäre `git diff --name-only` gegen die Basis je Worktree.

---

## 6. Bekannte Fallstricke

1. **Verschachtelte Worktrees im Repo werden von Werkzeugen mitgelesen:**
   - Vite kann Module doppelt bündeln, laut Issue-Spiegel [#41075](https://claudeissues.com/issue/41075-bug-worktrees-in-javascripts-defaulting-to-claude-worktree-clash-with-nodes-reso).
   - `CLAUDE.md` und `.claude/rules` werden doppelt geladen [#29595](https://claudeissues.com/issue/29595-worktree-rules-loaded-twice-when-worktree-is-inside-claude-worktrees). Beide Belege sind nur Hinweise.
   - Lokal belegt: Minimap musste `.claude/worktrees/**` in Vitest, ESLint und fallow ausschließen.
   - Conductor zog genau deshalb aus dem Repo aus (Changelog oben).
2. **IDE und File-Watcher:**
   - VS Code erkennt Worktrees, die außerhalb des Editors angelegt wurden, nicht immer (`git.detectWorktrees`).
   - Watcher-Last lässt sich mit `files.watcherExclude` senken.
   - Nur Forum- und Issue-Belege, **dünn**. Für Minimap selbst gilt: Der eigene Datei-Explorer und `branch-watch` dürfen `.claude/worktrees/` nicht rekursiv beobachten.
3. **Konfiguration aus dem Haupt-Checkout statt aus dem Worktree:**
   - Desktop-Worktree-Sessions lesen Settings, Hooks, Skills und MCP aus dem Haupt-Root.
   - Subagents laden ihre Instruktionen aus der Hauptunterhaltung.
   - `${CLAUDE_PROJECT_DIR}` bleibt beim Projekt-Root.
   - Freigaben landen in der `settings.local.json` des Haupt-Checkouts, unter Windows dagegen im Worktree.
   - Quellen: [worktrees](https://code.claude.com/docs/en/worktrees.md#what-worktrees-share-with-the-main-checkout), [settings](https://code.claude.com/docs/en/settings.md)
4. **`.git` ist eine Datei:** Werkzeuge, die `.git/hooks` oder `.git/config` hart verdrahten, scheitern. Pfade über `git rev-parse --git-path` auflösen. Minimap löst das in `integrationen/01` bereits ohne Git-Prozess.
5. **Git-Hooks:**
   - `post-checkout` läuft auch bei `git worktree add` (außer mit `--no-checkout`). [githooks](https://github.com/git/git/blob/master/Documentation/githooks.adoc)
   - Hooks liegen im gemeinsamen Git-Verzeichnis oder unter `core.hooksPath` und gelten damit für alle Worktrees.
   - Zu Husky im Besonderen: **dünn**
6. **Git LFS und Filter:**
   - Claude Code führt beim Anlegen **keine** Filtertreiber aus der Repo-Config aus. Mit `git lfs install --local` liegen im Worktree nur Pointer-Dateien, also `git lfs pull` nachholen.
   - Ein `includeIf` in `.git/config` blockiert die Anlage.
   - Quelle: [worktrees](https://code.claude.com/docs/en/worktrees.md)
7. **Submodule:** Git verlangt zum Entfernen `--force`, und `move` geht nicht. Claude Code prüft Submodule auf Arbeit und behält den Worktree im Zweifel. [git-worktree](https://git-scm.com/docs/git-worktree), [worktrees](https://code.claude.com/docs/en/worktrees.md)
8. **Symlinks im Pfad:** Claude Code verweigert die Anlage, wenn `.claude`, `.claude/worktrees` oder der Zielordner ein Symlink ist. [worktrees](https://code.claude.com/docs/en/worktrees.md#worktree-creation-fails-on-a-symlinked-path)
9. **Resume nur aus dem Haupt-Checkout:** Fortsetzen von innen ist für manche Worktree-Arten gesperrt („launch from the parent checkout“). Netzwerkpfade werden nicht wieder betreten. [worktrees](https://code.claude.com/docs/en/worktrees.md#claude-code-refuses-to-use-a-worktree)
10. **Projekt verschoben oder kopiert:** Es kommt zu `belongs to a different repository` oder `is a leftover worktree`. Abhilfe ist `git worktree repair` ([git-worktree](https://git-scm.com/docs/git-worktree), [worktrees](https://code.claude.com/docs/en/worktrees.md)).
11. **Tickets im Repo (Minimap-spezifisch, Einschätzung):**
    - Das Board liest Markdown-Tickets unter `.scratch/`, und die sind eingecheckt. Laut Git-Status ist `.scratch/dreaming-and-agentic-improvement/` gerade untracked.
    - Ein Git-Worktree enthält **nur committete** Tickets, bei Basis `fresh` sogar nur gepushte. Ein frisch angelegtes, nicht committetes Ticket fehlt im Worktree.
    - Ticket-Änderungen des Agenten landen auf dem Worktree-Branch: Kriterien abhaken, in die Prüfspalte verschieben. Im Board des Haupt-Checkouts sind sie erst nach dem Merge sichtbar.
    - Das betrifft unmittelbar die Regel in `CLAUDE.md`, Tickets nach der Umsetzung in die Prüfspalte zu verschieben.
12. **Cleanup ohne Git-Prüfung:** Grok Build löscht über dem Limit auch Worktrees mit ungesicherter Arbeit. Das ist das Gegenbeispiel zu „careful with running work“. [Grok worktrees](https://docs.grok.com/build/agents-window/configuration/worktrees.md)

---

## 7. Empfehlungen für Minimap

Leitplanken aus `CLAUDE.md` (Abschnitt „Project“):

- keine Hooks und keine Änderungen an der Claude-Code-Konfiguration
- nie zwei Prozesse, die in dieselbe Session schreiben
- ruhig statt aufdringlich; Status immer auch als Wort

**Daraus folgt:** `WorktreeCreate`/`WorktreeRemove`-Hooks und `worktree.*`-Settings scheiden als Hauptweg aus. Sie würden die Konfiguration des Nutzers ändern.

**Konflikt mit `integrationen/06`:** Das Ticket sagt: „Wenn der Nutzer kein Git einsetzt, wird die option nicht angeboten“. Der Auftrag hier verlangt: „must NOT require git“. Das ist vor der Umsetzung zu klären. Varianten B und C unten erlauben beides: ohne Git mit Ordnerkopie, oder die Option ohne Git ausgrauen.

**„Ohne Git“ umfasst drei Zustände:**

1. **Git-Repo und Git-Programm vorhanden:** Worktree ist möglich.
2. **Git-Repo, aber kein Git-Programm:** Minimap liest den Branch heute ohne Git-Prozess (`integrationen/01`). Variante B wäre der **erste Git-Aufruf** in Minimap. Ohne Programm bleibt nur die Ordnerkopie.
3. **Kein Repo:** nur Ordnerkopie.

**Ordnerkopie im Repo-Fall, Einschätzung:**

- `.git` darf nicht mitkopiert werden. Sonst ist es ein zweiter Klon mit eigenem Objektlager: Platz, und Verwirrung bei Push und Branch.
- `node_modules` wird kopiert, verlinkt oder neu installiert, wie in Abschnitt 4.1.

### Variante A: `claude --worktree <name>` starten (Claude Code macht alles)

**Pro:**

- Erzwungene Isolation (Abschnitt 1.7)
- Transkript folgt dem Worktree, Resume-Logik inklusive
- `.worktreeinclude`, Abfrage beim Beenden, Sweep und Locks
- Minimap muss fast nichts bauen

**Contra:**

- Nur mit Git und mindestens einem Commit, plus Workspace-Trust.
- Basis ist standardmäßig `origin/<default>`, nicht der lokale Stand. Ungepushte Ticket-Arbeit fehlt, solange der Nutzer `baseRef` nicht auf `"head"` stellt, und Minimap darf es nicht für ihn umstellen.
- Branchname fest `worktree-<name>`.
- Kein Setup-Skript. Abhängigkeiten installiert der Agent selbst, das widerspricht „sofort startklar“.
- Der Worktree verschwindet beim Beenden womöglich automatisch (unbenannt und sauber). Benannte Sessions fragen im Terminal nach; diese Abfrage muss Minimaps Terminal zeigen können.

**Passt für:** Den schnellsten Einstieg, Git-Nutzer, und Fälle, in denen Branch- und Basis-Vorgaben egal sind.

### Variante B: Minimap legt die Kopie selbst an und startet `claude` mit diesem Ordner als cwd (empfohlen)

**Ablauf mit Git:**

1. `git worktree add --lock <pfad> -b <prefix>/<ticket-slug> <basis>`. Die Basis ist wählbar: aktueller HEAD, Default-Branch oder Feature-Branch.
2. `.worktreeinclude` selbst auswerten, da sie ein De-facto-Standard ist.
3. Ein optionales, eingechecktes Setup-Skript ausführen, Plattform je OS. Vorschlag: eine Datei im Repo im Stil von `.codex/`, `.cursor/worktrees.json` oder `.paradev/config.json`. Umgebungsvariablen wie `MINIMAP_ROOT_PATH`, `MINIMAP_WORKSPACE_PATH`, `MINIMAP_PORT`.
4. Danach `claude` starten.

**Ablauf ohne Git:**

1. Ordnerkopie, auf CoW-fähigen Dateisystemen per Reflink.
2. Baseline-Manifest speichern.
3. Später Dreiwege-Rückführung je Datei (Abschnitt 3.3).

**Pro:**

- Volle Kontrolle über Ort, Branch, Basis, Vorbereitung und Ports.
- Ohne Git machbar.
- Keine Eingriffe in die Claude-Konfiguration.
- Status in Wörtern, zum Beispiel „wird vorbereitet“, „bereit“, „Setup fehlgeschlagen“.

**Contra:**

- **Keine erzwungene Isolation** durch Claude Code. Die Session schützt nur ihr cwd, ein Agent kann per absolutem Pfad in den Haupt-Checkout schreiben.
- Ob Claude Code eine von Minimap unter `.claude/worktrees/` angelegte Kopie wie eine eigene behandelt (Resume, Sweep), ist **nicht belegt**. Außerhalb dieses Ordners sweept Claude Code sie nie ([worktrees](https://code.claude.com/docs/en/worktrees.md#clean-up-subagent-and-background-session-worktrees)). Minimap muss selbst aufräumen.
- Ordnerkopie ohne Git: einmaliger Trust-Dialog beim ersten Start (Abschnitt 1.1).
- Transkripte liegen unter dem Worktree-Pfad (Abschnitt 1.9). Minimap muss sie dem Repo zuordnen.

**Ort, Einschätzung:**

- **Außerhalb des Repos.** Das vermeidet Watcher-Last, doppeltes Laden und Ausschlüsse in Werkzeugen. Conductor ist diesen Weg gegangen.
- **Wurzel wählbar machen.** Electrons `userData` liegt unter Windows in `%APPDATA%\<App>` und ist oft **länger** als ein Repo-Pfad wie `C:\Projects\x`. Das MAX_PATH-Argument trägt also nur bei einer kurzen, vom Nutzer gewählten Wurzel, etwa `C:\wt` oder `D:\wt` auf dem Dev Drive.
- **Reflinks wirken nur auf demselben Volume.** worktrunk überspringt mit `reflink-only` Dateien „on other devices“ ([step](https://worktrunk.dev/step/)). Liegt das Repo auf einem Dev Drive und die Kopien auf `C:`, wird voll kopiert.
- **Alternative:** `.claude/worktrees/` für die Nähe zu Claude Code. Minimap schließt das Verzeichnis lokal schon aus.

### Variante C: Hybrid

- **Mit Git:** Variante B, aber unter `.claude/worktrees/<name>` mit Branch nach Minimap-Schema.
  - Begründung: `/resume` zeigt mit `Ctrl+W` Sessions aller Worktrees des Repos ([sessions](https://code.claude.com/docs/en/sessions.md)), und der Ort ist schon in Minimaps Konfiguration ausgeschlossen.
  - Die Doku sagt, Claude Code betrete „a worktree it created with git under `.claude/worktrees/`“ auch beim Start von innen ([worktrees](https://code.claude.com/docs/en/worktrees.md#resume-without---worktree)). Ob das für von Minimap angelegte Worktrees an diesem Ort ebenso gilt, und ob der Sweep sie anfasst, ist **nicht belegt** und vorab zu testen.
- **Ohne Git:** Variante B mit Ordnerkopie.

**Variante C′ (ungetestet): Minimap legt vor, Claude Code übernimmt.**

- **Ablauf:**
  1. Minimap legt den Worktree unter `.claude/worktrees/<name>` an, mit eigener Basis, eigenem Branch und Setup.
  2. Dann startet Minimap `claude --worktree <name>`.
- **Grundlage:** Laut Doku öffnet Claude Code einen vorhandenen Worktree dieses Namens, statt ihn neu anzulegen ([Reuse a worktree name](https://code.claude.com/docs/en/worktrees.md#reuse-a-worktree-name)).
- **Gewinn, falls das trägt:** Minimaps Basis, Branchname und Vorbereitung, dazu Claude Codes erzwungene Isolation, Transkript-Logik und Abfrage beim Beenden.
- **Vorab testen:**
  1. Akzeptiert Claude Code einen fremd angelegten Worktree, oder kommt `is a leftover worktree` bzw. `Refusing to use`?
  2. Greift der Reset auf den Default-Branch? Er setzt unter anderem voraus, dass der Worktree „still on the branch Claude Code created for it“ ist. Ein Minimap-Branch sollte den Reset also verhindern.
  3. Wie verhält sich die Abfrage beim Beenden in Minimaps Terminal?
  4. Löscht Claude Code beim Beenden den Minimap-Branch?

### Querschnitts-Empfehlungen (gelten für jede Variante)

1. **Basis wählbar machen**, Standard „aktueller Stand“. Das entspricht Ticket- und Feature-Arbeit, und die Vorgabe `fresh` von Claude Code überrascht hier.
2. **Branchname aus Ticket und Feature ableiten.** Codex und Desktop nutzen ein Präfix (`codex/`, „Branch prefix“), Vibe Kanban `vk/<id>-<slug>`. Vorschlag: `minimap/<bereich>-<nr>-<slug>`, Präfix in den Einstellungen.
3. **Vorbereitung als sichtbare Phase vor dem Agentenstart:**
   1. gitignorte Dateien per `.worktreeinclude` kopieren
   2. Abhängigkeiten in drei wählbaren Strategien: neu installieren (Standard), Reflink-Kopie, Junction/Symlink (Warnung: teilt Zustand, `npm ls` meldet „extraneous“)
   3. Setup-Skript
4. **Ports:** einen Block je Arbeitskopie vergeben und als Variable übergeben, wie Conductor mit 10 Ports.
5. **Aufräumen vorsichtig:**
   - Nie automatisch löschen, wenn Git Änderungen, untracked Dateien oder ungepushte Commits meldet.
   - Gitignorte Dateien vor dem Löschen **nennen**: „.env wird mitgelöscht“.
   - Archivieren mit Wiederherstellung statt Löschen. Vor dem Entfernen einen Snapshot-Commit oder ein Patch, wie bei VS Code und Codex.
   - Laufende Session ⇒ Ordner gesperrt (`git worktree lock`).
   - Gelegentlich `git worktree prune --dry-run`.
6. **Branches:** Nach einem Merge vorschlagen, Branch und Arbeitskopie zu löschen (worktrunk-Muster). Nicht gemergte Branches nie still löschen.
7. **Rückweg:** PR oder lokaler Merge mit Git. Ohne Git: Diff-Ansicht gegen die Baseline mit Dateiauswahl, Konflikte als Wort („Konflikt“). Nach der Übernahme die Checks auf dem Ziel laufen lassen.
8. **Überschneidungen anzeigen:** „berührt dieselben Dateien wie Session X“, statt parallele Arbeit zu verhindern.
9. **Reflink-Technik:**
   - Nicht auf `fs.cp` mit `COPYFILE_FICLONE` verlassen. Laut libuv-Quelltext klont es auf macOS nicht.
   - Unter Windows klont `CopyFileW` auf Dev Drive/ReFS automatisch.
   - Für macOS `cp -c` oder `@reflink/reflink` prüfen und messen.
10. **Windows:**
    - Kurze Wurzelpfade wählen.
    - `core.longpaths` nicht still setzen, weil das die Nutzer-Config ändert. Stattdessen einen Hinweis mit Grund geben, wenn die Anlage an `Filename too long` scheitert.
    - Junctions statt Symlinks.
11. **Kosten/Sessions:** Den Transkript-Ordner des Worktree-Pfads dem Repo zuordnen, damit Kosten und Sessions vollständig sind (`kosten/01`).
12. **Tickets und Board:** Vor dem Anlegen prüfen, ob das Ticket der Session committet ist, und es sonst ansagen („Ticket ist nicht committet“). Ticket-Änderungen aus Worktrees im Board kennzeichnen (Fallstrick 11). Ob das Board Worktree-Branches mitliest, ist eine Produktentscheidung.

### Offene Punkte, die vor der Umsetzung zu testen sind

- Variante C′: siehe die Prüfliste oben.
- Klont `fs.cp` mit `COPYFILE_FICLONE` in Minimaps Electron unter macOS und Windows (Dev Drive) wirklich bzw. nicht? Messen.
- Trust-Dialog bei einer Ordnerkopie ohne Git an einem neuen Ort.
- Pfad und Branchschema der Worktrees in VS Code Agents Window und Grok Build sind nicht belegt; nicht entscheidend für Minimap.
