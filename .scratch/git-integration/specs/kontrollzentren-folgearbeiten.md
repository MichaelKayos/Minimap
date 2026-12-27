# Folgearbeiten für die Kontrollzentren und Harness-Details

Stand der [Paritätsliste](../research/git-control-center/paritaet.md), der [GitHub-Ansicht](../../github/specs/kontrollzentrum.md) und der [Harness-Details](../../../docs/harness-details.md) aus [Entwurf 324](https://github.com/MichaelKayos/Minimap/pull/324).

Die Prioritäten sind Vorschläge für die Triage. Die vorhandenen Dienste für Git, GitHub und native Sessions bleiben die Grundlage. Die Tickets entscheiden weder über die Aktivierung des Autopiloten noch über eine Veröffentlichung.

## Empfohlener Einstieg

Zuerst die Dateizeitachse mit zwei parallelen Sessions und einer umbenannten Datei prüfen. Die Suche soll dieselben Belege öffnen. Parallel die Aufbewahrung und Dateiausschlüsse klären, damit der Nutzer gespeicherte Quelltextzeilen gezielt schützen und entfernen kann.

## P0 · Dateien finden und gespeicherte Daten kontrollieren

- [native-agent-sessions/94 · Änderungen einer Datei über mehrere Sessions verfolgen](../../native-agent-sessions/issues/94-datei-zeitachse.md)
- [native-agent-sessions/95 · Speicherverbrauch und Aufbewahrung von Laufprotokollen steuern](../../native-agent-sessions/issues/95-protokolle-verwalten.md)
- [suche/11 · Prompts, Antworten und geprüfte Diffs gemeinsam durchsuchen](../../suche/issues/11-auftraege-antworten-diffs.md)
- [native-agent-sessions/98 · Vertrauliche Dateien von der Diff-Aufbewahrung ausnehmen](../../native-agent-sessions/issues/98-protokoll-ausschluesse.md)

## P1 · Läufe auswerten und offene Integrationsaufgaben bearbeiten

- [kosten/19 · Kosten- und Laufzeitanstiege bei vergleichbaren Aufträgen erkennen](../../kosten/issues/19-lauf-regressionen.md)
- [native-agent-sessions/96 · Eine Session mit einer verschiebbaren Zeitmarke nachverfolgen](../../native-agent-sessions/issues/96-session-wiedergabe.md)
- [native-agent-sessions/97 · Mehrere Läufe als bereinigten Bericht weitergeben](../../native-agent-sessions/issues/97-bericht-teilen.md)
- [native-agent-sessions/99 · Fehlende oder gekürzte Diff-Belege erklären](../../native-agent-sessions/issues/99-pruefstaende-vollstaendigkeit.md)
- [native-agent-sessions/100 · Messabdeckung je Anbieter und Sessionart ausweisen](../../native-agent-sessions/issues/100-anbieter-messluecken.md)
- [github/02 · Große Review-Eingänge vollständig nachladen](../../github/issues/02-review-vollstaendigkeit.md)
- [github/03 · Ältere Actions-Läufe und vollständige Fehlerstellen untersuchen](../../github/issues/03-actions-verlauf.md)
- [github/04 · PR-Stapel nach dem Merge eines Vorgängers neu ausrichten](../../github/issues/04-stapel-aktualisieren.md)
- [worktree-management/35 · Worktree-Sperren und verwaiste Einträge vorab prüfen](../../worktree-management/issues/35-sperren-und-verwaiste-eintraege.md)
- [git-integration/21 · Teilvormerkung für neue, gelöschte und umbenannte Dateien](../../git-integration/issues/21-teilvormerkung-sonderfaelle.md)
- [git-integration/22 · Große Diffs und Revisionsbäume abschnittsweise laden](../../git-integration/issues/22-grosse-diffs-und-baeume.md)
- [git-integration/23 · Signaturstatus von Commits anzeigen](../../git-integration/issues/23-signaturstatus.md)
- [git-integration/24 · Nicht zusammenhängende Commits zur Veröffentlichung auswählen](../../git-integration/issues/24-auswahl-veroeffentlichen.md)
- [git-integration/25 · Getrennte Abruf- und Push-Adressen sowie mehrere Ziele verwalten](../../git-integration/issues/25-push-ziele.md)
- [git-integration/26 · Entferntes Tag mit geprüftem Ziel löschen](../../git-integration/issues/26-remote-tag-entfernen.md)
- [git-integration/27 · Einen Stash auf einem neuen Branch wiederherstellen](../../git-integration/issues/27-stash-als-branch.md)
- [git-integration/29 · Mehrere Commit-Nachrichten ändern und Rebase-Ergebnis vergleichen](../../git-integration/issues/29-rebase-serienvergleich.md)
- [git-integration/31 · Konfliktseiten benennen und Wiederaufnahme nach Neustart prüfen](../../git-integration/issues/31-konfliktseiten-neustart.md)
- [git-integration/32 · Repository initialisieren und vorhandenen Klonablauf anbinden](../../git-integration/issues/32-repository-einstieg.md)
- [git-integration/34 · Auswahl und Suche nach dem App-Neustart wiederherstellen](../../git-integration/issues/34-navigation-wiederherstellen.md)
- [git-integration/35 · Parität mit einem benannten Rebased-Build praktisch prüfen](../../git-integration/issues/35-rebased-abnahme.md)
- [git-integration/37 · Veröffentlichungsplan bei Änderungen nach der Vorschau erneut prüfen](../../git-integration/issues/37-vorschau-erneut-pruefen.md)

## P2 · Weitere Git-Funktionen bewerten

- [git-integration/28 · Nutzen und Risiken von Stash-Sammelaktionen bewerten](../../git-integration/issues/28-stash-sammelaktionen.md)
- [git-integration/30 · Weitere Reset-Modi und Wiederherstellung prüfen](../../git-integration/issues/30-reset-modi.md)
- [git-integration/33 · Submodule und mehrere Repository-Wurzeln einordnen](../../git-integration/issues/33-submodule-mehrere-wurzeln.md)
- [git-integration/36 · Vue-Diffs und Kompatibilität mit externen Syntaxdefinitionen bewerten](../../git-integration/issues/36-diff-hervorhebung.md)
