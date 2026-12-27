# Änderungen eines Worktrees im Zeilen-Diff prüfen

**Ausgangslage.** Die Worktree-Ansicht darf schon den Anfang eines langen Diffs zeigen ([ADR 0016](0016-git-nur-fuer-worktrees.md), Q49). Wer ein Ticket prüft, muss dagegen erkennen können, ob alle Änderungen einer Datei vorliegen. Im Hauptordner lassen sich die Änderungen eines einzelnen Tickets nicht zuverlässig abgrenzen.

**Entscheidung.** Minimap zeigt den Zeilen-Diff zum Prüfen nur für Tickets und Sessions mit eigenem Worktree. Die Ansicht fordert jede Datei einzeln an. Der Hauptprozess liest über benannte Befehle am Port [GitCli](../../src/main/ports/git-cli.ts). Es gibt keine regelmäßige Abfrage und keine freie Wahl von Commits oder Branches.

- **Committete Änderungen** vergleicht Minimap seit der Abzweigung des Worktree-Branches von seiner Basis. Im Hauptordner läuft `git --literal-pathspecs diff --no-color --no-ext-diff --no-textconv -M <basis>...<branch> -- <pfad> [<alter pfad>]`. Ist die Basis unbekannt, entfällt dieser Vergleich.
- **Offene Änderungen** vergleicht Minimap im Ordner des Worktrees mit dessen letztem Commit. `git --literal-pathspecs diff --no-color --no-ext-diff --no-textconv HEAD -- <pfad> [<alter pfad>]` erfasst vorgemerkte und nicht vorgemerkte Änderungen zusammen.
- **Nicht verfolgte Dateien** liest Minimap direkt im Worktree, ohne Git. Jede Zeile gilt als hinzugefügt.

Vor dem Aufruf prüft der Hauptprozess Basis und Branch nach den [Regeln für Git-Namen](../../src/shared/git/ref-name.ts) und die Pfade anhand der Änderungsliste des Worktrees. Bei einer Umbenennung übergibt er beide geprüften Pfade. Namen, die Git als Option lesen könnte, starten kein Git. Git behandelt Pfade wörtlich und verwendet weder externe Diff-Programme noch Textkonverter. Auch beim direkten Lesen darf kein Pfad über die freigegebene Worktree-Grenze hinausführen, selbst über symbolische Links.

**Folgen.** Für jeden Prüfdiff, auch für eine nicht verfolgte Datei, gelten höchstens 5 000 Patchzeilen und 1 000 000 Bytes ([`MAX_PATCH_BYTES`](../../src/shared/git/diff-lines.ts)). Überschreitet der Patch eine der Grenzen oder ist er abgeschnitten, meldet die Ansicht „Zu groß“. Sie zeigt keinen Teil als prüfbaren Diff.

Die Prüfung liest nur. Auch „Datei akzeptieren“ ändert weder Arbeitsdateien noch Index oder Branch. Vormerken (Stage), Commit, Verwerfen von Hunks, Merge und Push bleiben ausgeschlossen. Die Aktionen der [Git-Leiste](0022-git-leiste-liest-und-schreibt.md) bleiben auf den Hauptordner beschränkt.

Entschieden am 15. Dezember 2026 in [Prüfen und Abnehmen](../../.scratch/verified-delivery/spec.md) (Q2, Q11, Q21, Q75).
