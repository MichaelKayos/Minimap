# Git-Kontrollzentrum · Funktionsvergleich

**Stand 22. Dezember 2026.** Die erste Ansicht ist als nachgeladene [Hauptseite](../../../../src/renderer/src/components/git-review/GitControlCenter.vue) eingebaut. Einstieg über die Git-Leiste. Links stehen Arbeitskopie, Worktrees und Branches, in der Mitte der Verlauf aller Referenzen oder der gewählten Revision, rechts die gewählte Änderung. Der Knopf „Git-Leiste“ öffnet die bestehenden Aktionen daneben. [Nutzerberichte und Bedienproben](vergleich.md).

## Integrationsgrenzen

Das [GitHub-Kontrollzentrum](../../../github/specs/kontrollzentrum.md) bündelt die gemeinsamen PR-Abläufe. Die Git-Hauptseite erweitert die feste Git-Erweiterung über die bestehenden Verträge `gitBar` und `gitActions`. Die Leiste und das Kontrollzentrum teilen sich Arbeitskopie, Branches, Stashes, Commitdetails und das Aktualisieren. Der Graph braucht eine eigene Auswahl. Der Hauptprozess prüft lokale Schreibaufträge über die bestehende Reservierung und Rückfrage ([ADR 0045](../../../../docs/adr/0045-kontrollzentrum-git.md)).

Pull Requests kommen aus dem vorhandenen PR-Store. Die Liste zeigt lokale und mit GitHub verbundene offene PRs, auf einem gewählten Branch nur passende Einträge. „GitHub abgleichen“ verwendet die bestehende Sync-Aktion. Der Wechsel zur PR-Seite übergibt die ID, Freigabe und Integration bleiben dort ([ADR 0039](../../../../docs/adr/0039-pr-freigabe-und-merge.md)). Ohne die PR-Erweiterung bleibt Git lokal bedienbar.

## Zustand und Herkunft

Der Überblick zeigt Konflikte, geänderte und fehlende Worktrees, lokale Branches mit abweichender Historie oder fehlendem Upstream und den letzten bekannten Review-Stand. Bei der Commit-Auswahl belegt nur ein bestätigtes Minimap-Ereignis mit vollständigem Hash die Zuordnung zu einer Session. PR-Bezüge und Worktree-Spitzen stehen getrennt davon.

## Wiederherstellung

Die jüngsten 100 lokalen HEAD-Wechsel lassen sich über das Reflog öffnen. Bei einem versehentlichen Reset die alte Spitze prüfen und auf einem neuen Branch sichern. Der aktuelle Branch, Index und Arbeitsordner bleiben dabei unverändert. Abgelaufene Einträge sind nicht wiederherstellbar.

## Was als Parität zählt

[Rebased im untersuchten Stand](https://github.com/DetachHead/rebased/blob/c43209530e16fd6c9ae6084610fd2b03e1e0b0d7/README.md) nennt die Git-Funktionen der IntelliJ Community Edition als Grundlage. Der Quellstand ist ein Bezugspunkt, keine Prüfung einer installierten Version. Das Aktionsregister unten erfasst statische Deklarationen. Ein Eintrag kann intern oder im Produkt deaktiviert sein. Gemeinsame Plattformfunktionen wie Dateihistorie, Annotationen und Suche können außerhalb dieses Registers liegen. Für die Abnahme dieselbe Aufgabe mit denselben Testdaten in einem benannten Rebased-Build und in Minimap prüfen. Ergebnis, sichtbare Zwischenstände, Abbruch und Wiederherstellung festhalten. Keine Prozentzahl aus Menüeinträgen ableiten.

| Aufgabe | Heute in Minimap | Noch zu prüfen oder zu bauen |
| --- | --- | --- |
| [Verlauf erkunden](https://www.jetbrains.com/help/idea/log-tab.html) | Topologischer Graph aller Refs einschließlich getrennter Linien. Filter vor der Seitengrenze nach Ref, Datei, Autor, Nachricht und Datum. Sprung zu Hash, Vergleich zweier festgehaltener Stände mit Dateiliste und Einzeldiff, gemeinsame Basis, Baum und Text einer Revision. Nach 2.000 Treffern folgt ein neues Fenster | Rebased-Abnahme, sehr große Bäume über das Ausgabelimit hinaus |
| Änderungen verstehen | HEAD, Index und Arbeitskopie, einzelne Abschnitte und Zeilen vor- und zurücknehmen, ignorierte Pfade, Blame, Dateiverlauf mit Umbenennungen auf einer Linie | Teilvormerkung für neue, umbenannte oder gelöschte Dateien, Sonderfälle ohne Schlussumbruch und Dateien über 128 Ki Zeichen |
| Commit und Veröffentlichung | [Leiste](../../spec.md) mit Vormerken, Commit, Amend, Fetch, Pull, Push und expliziter Lease. Bis zum gewählten Vorfahren über die vorhandene Zielprüfung pushen, ohne Force bei Ablehnung | Nicht zusammenhängende Commits veröffentlichen, Signaturzustand anzeigen, Änderungen zwischen Vorschau und Bestätigung prüfen |
| Branches und Remotes | Lokale Branches und lokal bekannte Branches auf origin, Worktree-Pfade, Upstream-Abstand. Wechsel über Leiste. Alle lokal bekannten Remote-Branches und Tags durchsehen, gezielt von einem konfigurierten Remote holen. Lokale Branches und Tags ab Commit anlegen, aktiven Branch umbenennen, getrennte Ziele für Betrachtung und Checkout, Vergleich über alle Remotes. Remotes hinzufügen, umbenennen, Adresse ändern und entfernen. Lokale Tags löschen und einzeln ohne Force veröffentlichen | Getrennte Push-URLs, mehrere Ziele und Löschen entfernter Tags |
| [Worktrees](https://git-scm.com/docs/git-worktree) | Status, Pfad, Besitzer, Sessionvorschau und Einstieg in die vorhandene Verwaltung und Anlegen aus dem Graphen mit Vorschau. Zwei Worktree-Spitzen vergleichen und offene Änderungen je Arbeitskopie getrennt prüfen | Sperren und verwaiste Einträge mit Vorschau prüfen |
| Stashes | Liste und Aktionen der Leiste einschließlich Apply, Pop und Drop. Dateiauswahl für neue Stashes und Vorschau neben dem Graphen | Als Branch wiederherstellen, Sammelaktionen gesondert bewerten |
| [Historie ändern](https://www.jetbrains.com/help/idea/edit-project-history.html) | Amend in der Leiste, Cherry-pick, Revert, Merge, Rebase, Soft und Mixed Reset mit Rückfrage. Interaktiver Rebase mit Sortieren, Reword, Drop, Fixup, Squash und Aufteilen. Nur lokale lineare Bereiche mit bis zu 50 Commits | Weitere Reset-Modi, mehrere neue Nachrichten in einem Durchgang und Vergleich der umgeschriebenen Serie |
| [Konflikte lösen](https://www.jetbrains.com/help/idea/resolve-conflicts.html) | Gemeinsame Basis, Indexstufen 2 und 3, Arbeitsdatei im bestehenden Editor, gemeinsames Vormerken und Fortsetzen oder Abbrechen je Git-Vorgang. Überspringen außer bei Merge. Ergebnisse pro Textblock auswählen und bearbeiten. Index und Arbeitsdatei vor dem Schreiben erneut prüfen | Konkrete Ref-Namen beider Seiten, Abnahme nach Neustart |
| Repository einrichten | Die Seite setzt ein geöffnetes Repository voraus. Die fehlende Historie flacher Klone lässt sich über Fetch laden | Init, Clone, Submodule und mehrere Wurzeln gegen Referenz prüfen |
| [Eigenheiten von Rebased](https://github.com/DetachHead/rebased/blob/c43209530e16fd6c9ae6084610fd2b03e1e0b0d7/README.md#exclusive-features) | Verlauf in Hauptbereich und Leiste, Filter, Pin, Scrollposition und Commit pro Umgebung im Fenster, kein neuer Projektordner oder Suchindex | Wiederherstellung nach App-Neustart, Kosten von Dateisuche separat ausweisen, Vue-Hervorhebung im Diff prüfen. JetBrains-Marktplatz und TextMate-Kompatibilität als eigene Produktentscheidung behandeln |

## Reihenfolge und Abnahme

1. **Orientierung.** Fixture mit main, nicht gemergtem feature, Tag, zweitem Remote, Linked Worktree und losgelöstem HEAD. Ref auswählen, Merge-Basis und beide Seiten zeigen. HEAD, Index, Arbeitsdateien und Sessions bleiben gleich. Alte Antworten nach Wechsel verwerfen. Ein [Worktree](https://git-scm.com/docs/git-worktree) hat einen eigenen HEAD und Index. Lokale Remote-Refs brauchen einen sichtbaren Aktualitätsstand.
2. **Prüfen.** Eine Datei teils vormerken und weiterbearbeiten. In der Vorschau müssen exakt die später geschriebenen Zeilen stehen. Zwischen Leiste und Zentrum Auswahl, Filter und Scrollposition erhalten. Bei mehreren Vergleichen die Endpunkte nennen. Große Historien seitenweise lesen, gekürzte Ergebnisse benennen. [Aktuelle Grenzen](../../../../src/shared/git/history.ts) sind 100 Commits je Schritt, 2.000 je Fenster im Kontrollzentrum. Für den älteren Verlauf der Git-Leiste gelten 2.000 auf der Hauptlinie und 30 je Merge.
3. **Ändern und zurückfinden.** Zuerst lokale, isolierte Test-Repositories. Bei laufender Session keine stillen Wechsel. Vor Änderungen Identität und Ausgangsstand neu prüfen. Bei Konflikt anhalten. Nach Umschreiben alte und neue Serie vergleichen. [git range-diff](https://git-scm.com/docs/git-range-diff) dient der menschlichen Prüfung und liefert kein stabiles Maschinenformat.
4. **Veröffentlichen.** Test mit zwei Klonen und einem konkurrierenden Push. Bei abweichendem Remote-Stand verweigern. [Git dokumentiert](https://git-scm.com/docs/git-push) die explizite Lease mit erwartetem Objekt. Die [lokalen Freigaberegeln](../../../../docs/adr/0025-manuell-committen-und-pushen.md) und [Löschgrenzen](../../../../docs/adr/0026-manuell-entfernen.md) bleiben verbindlich. Neue Befehle erfordern eine Erweiterung von [ADR 0022](../../../../docs/adr/0022-git-leiste-liest-und-schreibt.md).

## Inventar zum Nachprüfen

Aus den drei XML-Dateien mit XPath `//action[@id]` gelesen. 122 Einträge einschließlich Hilfsaktionen. Für eine neue Referenzversion zuerst die Differenz der IDs prüfen.

### [backend · 113](https://github.com/DetachHead/rebased/blob/c43209530e16fd6c9ae6084610fd2b03e1e0b0d7/plugins/git4idea/backend/resources/intellij.vcs.git.backend.xml)

- `Git.Init`
- `Git.Log`
- `Git.BrowseRepoAtRevision`
- `Git.CheckoutRevision`
- `Git.CreateNewBranch`
- `Git.CreateNewTag`
- `Git.PushUpToCommit`
- `Git.Reset.In.Log`
- `Git.Revert.In.Log`
- `Git.Uncommit`
- `Git.Reword.Commit`
- `Git.Squash.Commits`
- `Git.Drop.Commits`
- `Git.Show.WorkingTrees`
- `Git.CreateNewWorkingTree`
- `Git.Drop.Selected.Changes`
- `Git.InMemory.Extract.Selected.Changes`
- `Git.New.Branch.In.Log`
- `Git.Log.Branches.Change.Branch.Filter`
- `Git.Log.Branches.Navigate.Log.To.Selected.Branch`
- `Git.Log.Hide.Branches`
- `Git.Log.Branches.Change.Branch.Filter.On.Selection`
- `Git.Log.Branches.Navigate.Log.To.Branch.On.Selection`
- `Git.Fixup.To.Commit`
- `Git.Squash.Into.Commit`
- `Git.Interactive.Rebase`
- `Git.Commit.And.Push.Executor`
- `Git.Add`
- `Git.CompareWithBranch`
- `Git.Cleanup.Branches`
- `Git.Rebase.Abort`
- `Git.Rebase.Continue`
- `Git.Rebase.Skip`
- `Git.Merge.Commit`
- `Git.Merge.Abort`
- `Git.Stash`
- `Git.Unstash`
- `Git.Pull`
- `Git.Fetch`
- `Git.Unshallow`
- `Git.Merge`
- `Git.Rebase`
- `Git.ResolveConflicts`
- `Git.RevertResolved`
- `Git.Branches`
- `Git.Tag`
- `Git.Reset`
- `Git.Configure.Remotes`
- `Git.Clone`
- `Git.Revert.Abort`
- `Git.CherryPick.Continue`
- `Git.CherryPick.Abort`
- `git.update.force.pushed.branch`
- `Git.FindMergedLocalBranches`
- `Git.PrefillRecentPushTargets`
- `Git.Ref.Compare.With`
- `Git.Ref.Diff.With.Local`
- `Git.Rename.Local.Branch`
- `Git.Tag.Push`
- `Git.ShowBranches`
- `Git.Toolbar.ShowMoreActions`
- `Git.Log.Show.Command`
- `Git.AddCommitToRemoteBranch`
- `Git.PushSelectedCommits`
- `Git.CreateNewBranch.FromCommit`
- `Git.Log.HighlightCherryPickedCommits`
- `Git.OpenExcludeFile`
- `git4idea.commands.TestGitHttpLoginDialogAction`
- `CopyPathFromRepositoryRootProvider`
- `Git.Show.Stage`
- `Git.Commit.Stage`
- `Git.Stage.Enable`
- `Git.Stage.Disable`
- `Git.Stage.Add`
- `Git.Stage.Add.No.Content`
- `Git.Stage.Reset`
- `Git.Stage.Revert`
- `Git.Stage.AcceptTheirs`
- `Git.Stage.AcceptYours`
- `Git.Stage.Merge`
- `Git.Stage.ThreeSideDiff`
- `Git.Stage.ToggleIgnored`
- `Git.Stage.ToggleCommitAll`
- `Git.Stage.Add.All`
- `Git.Stage.Add.Tracked`
- `Git.Stage.Show.Staged`
- `Git.Stage.Show.Local`
- `Git.Stage.Compare.Local.Staged`
- `Git.Stage.Compare.Staged.Local`
- `Git.Stage.Compare.Staged.Head`
- `Git.Stage.Compare.Three.Versions`
- `Git.Stage.Stash.Files`
- `Git.ChangesView.Merge`
- `Git.ChangesView.AcceptTheirs`
- `Git.ChangesView.AcceptYours`
- `Git.Stash.Silently`
- `Git.Stash.Pop`
- `Git.Stash.Apply`
- `Git.Stash.UnstashAs`
- `Git.Stash.Drop`
- `Git.Stash.Clear`
- `Git.Show.Stash`
- `Git.Stash.Refresh`
- `Git.Stash.Toggle.Split.Preview`
- `main.toolbar.git.MergeRebase`
- `gpg.agent.configuration`
- `Git.Branches.Popup.Fetch`
- `Git.WorkingTrees.Remove`
- `Git.WorkingTrees.Open`
- `Git.WorkingTrees.Refresh`
- `Git.WorkingTrees.Prune`
- `Git.WorkingTrees.ToggleLock`
- `Git.WorkingTrees.OpenReview`

### [shared · 8](https://github.com/DetachHead/rebased/blob/c43209530e16fd6c9ae6084610fd2b03e1e0b0d7/plugins/git4idea/shared/resources/intellij.vcs.git.shared.xml)

- `git.branches.show.tags`
- `git.branches.popup.filter.by.action`
- `git.branches.popup.filter.by.repository`
- `git.branches.group.by.directory`
- `git.branches.group.by.repository`
- `git.branches.show.recent`
- `git.branches.popup.resize`
- `Git.Checkout.Update`

### [frontend · 1](https://github.com/DetachHead/rebased/blob/c43209530e16fd6c9ae6084610fd2b03e1e0b0d7/plugins/git4idea/frontend/resources/intellij.vcs.git.frontend.xml)

- `main.toolbar.git.Branches`
