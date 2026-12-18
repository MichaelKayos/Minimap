# Vertrauensabfrage bei `claude --bg` im neuen Worktree

Recherche zu Ticket [11](../issues/11-vertrauensabfrage-im-neuen-worktree.md), Plan Q42 in [spec.md](../spec.md). Stand 2026-12-11, geprüft gegen Claude Code 2.1.346 (lokale `claude --help`). Es wurde keine Session gestartet und keine Claude-Konfiguration verändert.

## Frage

Zeigt Claude Code beim Start von `claude --bg` in einem neuen Git-Worktree-Ordner die Vertrauensabfrage (Workspace Trust) und scheitert ohne Terminal? Erbt ein Worktree das Vertrauen eines schon vertrauten Ordners, überspringt `--bg` die Abfrage, und werden Worktrees besonders behandelt?

## Antwort

1. **`--bg` fragt, überspringt nicht.** Vor dem Start oder Neustart einer Hintergrund-Session prüft Claude Code das Vertrauen für das Arbeitsverzeichnis. Mit Terminal erscheint der Dialog, ohne Terminal endet der Befehl mit Exit-Code ungleich 0 und der Meldung `Workspace not trusted.`. Er hängt also nicht, er scheitert sofort. Anders als `-p`, das die Abfrage still überspringt.
2. **Worktrees sind besonders behandelt, zu Gunsten von Minimap.** In einem Repository schlüsselt Claude das Vertrauen auf die Git-Wurzel; "in a worktree, it uses the main checkout's root". Ein Worktree eines schon vertrauten Repositorys gilt damit als vertraut, egal wo der Worktree-Ordner liegt (unter `.claude/worktrees/` oder daneben). Der Ort ist für das Vertrauen unerheblich, solange er ein echter verknüpfter Worktree ist.
3. **Gefragt wird, wenn das Hauptrepository selbst nie vertraut wurde** (nur ein Elternordner vertraut, Repository nie in Claude geöffnet, frisch geklont). Vertrauen eines Elternordners zählt für ein Repository nicht (Tabelle in `permissions.md`, Spalte "only a parent folder"; verschachtelte Repositories erben nicht).
4. **Vertrauen eines Elternordners außerhalb eines Repositorys** deckt Unterordner ab, aber nicht darin liegende Git-Repositories (Klone, Submodule).

Vertrauen: mittel bis hoch. Aussagen 1 bis 3 stehen wörtlich in der offiziellen Dokumentation; ein Versuch ist ausgeschlossen (keine Sessions, keine Änderung an `~/.claude.json`). Offen: ob ein Worktree auf anderem Laufwerk oder per Junction (Windows) auf dieselbe Wurzel aufgelöst wird; das klärt ein Handversuch.

## Belege

- Permissions, "Project allow rules and workspace trust" (https://code.claude.com/docs/en/permissions.md, abgerufen 2026-12-11):
  - "In a repository, Claude Code keys the trust on the git repository root, so the trust covers the whole repository apart from any git repository nested inside it, such as a submodule. In a worktree, it uses the main checkout's root."
  - "Before it starts or restarts a background session, Claude Code also checks workspace trust for the directory the session runs in. If you run `claude --bg` from a terminal in a directory you haven't trusted, the trust dialog appears first and the session starts once you accept it. Where no dialog can appear, such as in a script, the command exits with a `Workspace not trusted` error instead."
  - Tabelle "What runs before you trust a folder": bei nur vertrautem Elternordner erscheint der Dialog erneut; die Spalte gilt nicht in verschachtelten Repositories. Für den Eintrag von Hand nennt die Seite `projects["<path>"].hasTrustDialogAccepted` in `~/.claude.json` (das tun wir nicht).
- Security, "Trust verification" (https://code.claude.com/docs/en/security.md): Dialog nur in interaktiven Sitzungen; "A `-p` session shows neither prompt."
- Fehlerreferenz (https://code.claude.com/docs/en/errors.md): Zeile `Workspace not trusted.` beim Start oder Neustart einer Hintergrund-Session; den Abschnitt selbst habe ich wegen der Seitengröße nicht wörtlich gelesen.
- `claude --help` (2.1.346): `-p` überspringt den Dialog ausdrücklich; bei `--bg` steht das nicht.
- Struktur von `~/.claude.json`: `projects.<Pfad>.hasTrustDialogAccepted` (nur Schlüsselnamen gelesen).
- GitHub-Issues (anthropics/claude-code; Seiten teils über Suchtreffer):
  - [#21448](https://github.com/anthropics/claude-code/issues/21448), 2026-01-28, 2.1.22: jeder neue Worktree-Ordner musste bestätigt werden, Wunsch nach Vertrauen über den Elternordner. Als Duplikat geschlossen, ohne Maintainer-Beitrag; liegt vor der heutigen Regel "Wurzel des Hauptcheckouts".
  - [#58013](https://github.com/anthropics/claude-code/issues/58013), 2026-05-11, 2.1.138: `--worktree` mit `--dangerously-skip-permissions` legt keinen Trust-Eintrag für den neuen Pfad an. Nicht geplant, gesperrt.
  - [#72896](https://github.com/anthropics/claude-code/issues/72896), 2026-07-01, 2.1.193 bis 2.1.198: Dialog wurde durch Vertrauen eines Vorfahren unterdrückt, Berechtigungsregeln nicht geerbt. Behoben in 2.1.200: der Dialog erscheint, wenn ein Vorfahr vertraut, der Ordner selbst aber keinen Eintrag hat und Regeln mitbringt.
  - [#86824](https://github.com/anthropics/claude-code/issues/86824): laut Suchtreffer erben verschachtelte Repositories seit 2.1.232 kein Vertrauen mehr vom Elternordner (nur Treffertext, Seite nicht abrufbar).
  - CVE-2026-40068 (Trust-Bypass über `commondir` im Worktree, 2.1.63 bis 2.1.83, behoben in 2.1.84): Claude liest `commondir`, um die Hauptwurzel zu finden, und prüft es seither. Der Ordner muss ein echter, von `git worktree add` angelegter Worktree sein.
- Minimap heute: Neue Worktrees liegen standardmäßig in `<Umgebung>.worktrees/<Name>`, einstellbar (`worktreeLocation` in `src/shared/git/new-worktree.ts`). `backgroundFailure` in `src/shared/claude/claude-cli.ts` erkennt `Workspace not trusted.` bereits und liefert `Failed('workspace-trust', …)`.

## Vorschlag (ohne Änderung an Claudes Konfiguration)

1. **Kein Eingriff am Ort nötig.** Der Standardort neben dem Repository ist unschädlich, weil Claude das Vertrauen über die Wurzel des Hauptcheckouts auflöst. Weder Verlegen unter `.claude/worktrees/` noch die Annahme "Unterordner erbt" ist nötig.
2. **Fehler erkennen und benennen (besteht).** Scheitert `--bg` mit `Workspace not trusted.`, zeigt Minimap den Grund `workspace-trust` unter "Hängengeblieben" mit "Erneut starten". Der Text sollte sagen, wo zu vertrauen ist: das Hauptrepository, nicht der Worktree. Das ist zu prüfen.
3. **Optional Vorab-Hinweis.** Minimap kann nur lesend prüfen, ob für die Git-Wurzel ein Eintrag `hasTrustDialogAccepted` besteht (wie es schon Claude-Dateien liest). Fehlt er, im Dialog "Autopilot" "Einmal in Claude öffnen und vertrauen" anzeigen. Nur Hinweis, nie Sperre: Vertrauen kann auch über Verwaltungseinstellungen gelten.
4. **Weg für den Nutzer:** einmal `claude` interaktiv im Hauptordner starten und bestätigen; danach gelten alle Worktrees. Nicht tun: `~/.claude.json` schreiben oder `--dangerously-skip-permissions` zum Umgehen verwenden.
5. **Einmaliger Handversuch (offen):** `claude --bg` in einem frischen Worktree eines vertrauten und eines nie geöffneten Repositorys, auch mit Windows-Junctions.
