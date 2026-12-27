---
title: "Git Integration"
description: "Eine erweiterte Git Integration auf der rechten Seite"
epic: "early-access-release"
---

# Git Integration

## Kontrollzentren und Harness-Details

Die [Folgearbeiten nach Priorität](specs/kontrollzentren-folgearbeiten.md) verknüpfen die offenen Aufgaben aus der [Paritätsliste](research/git-control-center/paritaet.md) mit den Tickets für GitHub, Worktrees und die Laufanalyse.

## Welle 4 · Bedienung und unabhängige Abnahme

[Abnahmebericht](specs/welle-4.md), [Prüfauftrag](issues/20-bedienung-und-abnahme.md) und [Entscheidungen D30–D36](specs/korrekturen-2-3.md). Manuelle Aufträge behalten bei ungewissem Ausgang ihre Sicherung. Pushes sind an eine ausgewählte Referenz und die zur Veröffentlichung gehörenden geänderten Commits gebunden. Gehostete Projekte erhalten eine Browseraktion. Die Ausnahmen der Git-Leiste gelten ausschließlich für manuelle Bedienung.

## Welle 3 · Manuell entfernen

[Verwerfen](issues/17-verwerfen.md), [Stash Pop und Drop](issues/18-stash-entfernen.md) und [Remote-Branch löschen](issues/19-remote-branch.md) setzen D27–D29 um. [Gegenproben](specs/welle-3.md) und [ADR 0026](../../docs/adr/0026-manuell-entfernen.md). Direkte Löschung ist nach D34 nur an nachweislich geschützten lokalen Bare-Zielen zulässig.

## Welle 2 · Manuelle Commits und Veröffentlichung

[Commit und Amend](issues/14-commit-amend.md), [Push-Ziele](issues/15-push-ziel.md) und [Commit & Push sowie Force Push](issues/16-publizieren.md) setzen D24–D26 um. [Gegenproben und Ergebnisse](specs/welle-2.md) und [ADR 0025](../../docs/adr/0025-manuell-committen-und-pushen.md).

## Wiederherstellung nach PR #56 · 15. Dezember 2026

Die Bedienung von PR #56 bleibt das Produktziel. [Welle 1](specs/welle-1.md) betrifft die [Git-Voraussetzung](issues/12-git-voraussetzung.md) und [manuelle Freigaben](issues/13-manuelle-freigaben.md). Die Freigabe weiterer Funktionen erfolgt separat.

- **Rechter Seitenbereich, 15.12.2026** · Git wird in `RightSidebarContent` angezeigt. Es gibt rechts nur einen Platz und einen Breitenregler. Der Knopf in der Statusleiste und das Kürzel bleiben. Die frühere separate Git-Spalte aus PR #56 ist durch diese Produktentscheidung abgelöst.
- **D23** · Git ab 2.45 ist vorläufig Voraussetzung für neue Entwicklungsarbeit. Normale Ordner und Wiederherstellung bleiben möglich.
- **D24–D26** · Für manuelle Commits sind native Hooks und Signatur vorgesehen. Unerwartete Inhalte vor dem Push erneut bestätigen. Commit & Push und Force Push mit expliziter Lease gehören in Welle 2. Die strengeren Vorgaben für die Automatik bleiben erhalten.
- **D27** · Neue Dateien einzeln und wiederherstellbar verwerfen. Ein ausgetauschter Ordner darf keine weiteren Dateien verlieren.
- **D28** · Für manuelles Stash Pop und Drop ist das verbleibende Risiko des nativen Git-Befehls ausdrücklich akzeptiert. Die endgültige Identitätsprüfung unmittelbar vor der Wirkung ist Pflicht. Stimmen Repository, Listenplatz und bestätigtes Objekt nicht mehr überein, abbrechen und neu wählen lassen. Bei einem Konflikt den Eintrag erhalten. Die Zustimmung gilt weder für die Automatik noch für andere Löschvorgänge. Umgesetzt in Welle 3.
- **D29** · Der Standardbranch des Remotes bleibt geschützt. Die Lease allein sichert nur den Stand der Referenz.

M15–M17 bleiben angehalten.

Erweitert die Git-Leiste aus [git/06](../git/issues/06-git-leiste-mit-verlauf.md) (eigene Leiste ganz rechts, nur lesend; Entscheidungen G1–G5 in [`../git/spec.md`](../git/spec.md)). Grilling in Ticket [01](issues/01-initial-concept.md).

## Entscheidungen

- **I1** (2026-12-13): Git Integration baut auf der Leiste aus git/06 auf. Was diese liest (Änderungen, Verlauf, Commit-Details, Diff), bleibt dort; dieses Feature umfasst, was darüber hinausgeht. git/06 bleibt im Bereich `git` und blockiert die Tickets hier.
- **I2** (2026-12-13), Ziel: Git-Alltag in der App. Wer mit Minimap arbeitet, erledigt die üblichen Git-Schritte direkt in der Leiste, ohne Terminal oder zweites Git-Programm. Damit schreibt Minimap selbst in Git; das verschiebt die Grenze „no Git interface“ in `PRODUCT.md` und die Befehlslisten in [ADR 0016](../../docs/adr/0016-git-nur-fuer-worktrees.md) und [ADR 0017](../../docs/adr/0017-git-status-in-der-statusleiste.md) und braucht ein neues ADR.
- **I3** (2026-12-13), Umfang der ersten Ausbaustufe: vormerken und zurücknehmen, committen; Fetch, Pull, Push; Branches wechseln, anlegen, löschen; Änderungen verwerfen und Stash. Nicht in der ersten Stufe: Merge, Rebase, Cherry-Pick, Konfliktlösung, Tags.
- **I4** (2026-12-13), laufende Sessions: Ändert eine Aktion Dateien im Arbeitsordner (Branch wechseln, Pull, Verwerfen, Stash) und arbeiten Sessions in diesem Checkout, fragt Minimap vorher nach und nennt die Sessions („2 Sessions arbeiten in diesem Ordner“); der Nutzer kann trotzdem fortfahren. Vormerken, Commit, Fetch und Push fragen dafür nicht nach.
- **I5** (2026-12-13), Aktionen, die Arbeit kosten können: erlaubt, jeweils nach einer deutlichen Rückfrage, die nennt, was verloren geht. Dazu gehören `push --force-with-lease` (kein blankes `--force`), `branch -D` für einen Branch mit nicht zusammengeführten Commits und das Verwerfen von Änderungen (die Rückfrage nennt die Dateien).
- **I6** (2026-12-13), Anmeldung: Fetch, Pull und Push laufen wie das Klonen ([git/05](../git/issues/05-ordner-aus-git-klonen.md)) sichtbar in einem Terminal (node-pty), das unter der Aktion aufklappt, wenn Git etwas fragt. Credential-Helper und ssh-agent des Systems gelten wie im Terminal; Minimap speichert keine Geheimnisse und fängt keine Abfrage ab.
- **I7** (2026-12-13), kein Fetch im Hintergrund: Minimap holt nur auf Klick (Fetch, Pull). Die Leiste zeigt, wann zuletzt geholt wurde („Stand: vor 2 Std.“), damit „zurück“ nicht frischer wirkt, als es ist.
- **I8** (2026-12-13), Pull bei auseinandergelaufenen Branches: Minimap versucht zuerst nur vorzuspulen. Geht das nicht, fragt sie „Mergen“, „Rebasen“ oder „Abbrechen“. Damit kommen Merge und Rebase als Teil von Pull doch in die erste Stufe (nur mit dem Upstream des aktuellen Branches, nicht frei wählbar).
- **I9** (2026-12-13), Konflikte nach Merge oder Rebase beim Pull: Die Leiste zeigt den Zustand als Wort mit Zahl („Merge läuft – 3 Konflikte“) und die Dateien. Knöpfe: „Abbrechen“ (`merge --abort` bzw. `rebase --abort`, nach Rückfrage), „Mit Claude lösen“ (startet eine Session mit Auftrag und den Dateien) und, sobald keine Konflikte mehr offen sind, „Fortsetzen“. Einen eigenen Editor zum Lösen gibt es nicht.
- **I10** (2026-12-13), Commit: ganze Dateien vormerken und zurücknehmen (keine Teile einer Datei), Nachricht schreiben, committen. Dazu „Amend“ (mit Rückfrage, wenn der Commit schon gepusht ist), „Commit & Push“ als ein Knopf und ein Knopf, der eine Nachricht aus dem vorgemerkten Diff vorschlägt; den Vorschlag macht der normale `claude` (`claude -p`), keine eigene API und kein eigener Schlüssel.
- **I11** (2026-12-13), Branch wechseln mit störenden Änderungen: Minimap fragt „Änderungen in einen Stash legen und wechseln“ oder „Abbrechen“. Der Stash trägt den Namen des Branches; beim Zurückwechseln bietet Minimap an, ihn wieder anzuwenden. Stört nichts, wechselt sie mit `switch` und die Änderungen wandern mit.
- **I12** (2026-12-13), Ziel der Aktionen: nur der geöffnete Ordner (Hauptordner). Worktrees bleiben im Tab „Worktrees“. Ein Branch, der in einem Worktree ausgecheckt ist, steht in der Branch-Liste mit „in Worktree <name>“ und lässt sich nicht wählen.
- **I13** (2026-12-13), Nutzer: Entwickler, die Git kennen und nur nicht ins Terminal wechseln wollen. Git-Begriffe (Stash, Upstream, Fast-Forward) bleiben in der Oberfläche, Rückfragen sind kurz.
- **I14** (2026-12-13), erster Push eines Branches: `push -u` setzt den Upstream auf `<remote>/<branch>`; bei mehreren Remotes wählt der Nutzer, sonst `origin`. Das ist die einzige Änderung an der Git-Konfiguration, die Minimap macht; das neue ADR nennt sie ausdrücklich.
- **I15** (2026-12-13), Stash: eigener zuklappbarer Abschnitt „Stashes“ in der Leiste mit Nachricht, Branch und Zeit je Eintrag; Diff im Feld; „Anwenden“, „Anwenden und entfernen“, „Löschen“ (nach Rückfrage). Ein Stash lässt sich mit optionaler Nachricht anlegen.
- **I16** (2026-12-13), Vorgehen: Der Clickdummy aus git/06 wird um die Aktionen erweitert (Commit-Feld, Branch-Liste, Fetch/Pull/Push, Stashes, Rückfragen, Konflikt). Das Clickdummy-Ticket hier blockiert alle Bau-Tickets mit Oberfläche.
- **I17** (2026-12-13, Clickdummy Runde 1, Anordnung C): Der Branch-Name im Kopf der Leiste ist ein Knopf für die Liste der Branches; Fetch, Pull und Push stehen als Zeichen rechts im Kopf neben voraus/zurück; das Commit-Feld (Nachricht, Vorschlag, „Commit (n)“ mit Pfeil für „Commit & Push“ und Amend) steht fest am unteren Rand der Leiste und bleibt bei vielen Änderungen sichtbar. Unter „Änderungen“ stehen „Vorgemerkt“ und „Geändert“ getrennt; ＋, − und Verwerfen erscheinen beim Überfahren einer Datei. „Stash anlegen“ sitzt am Kopf von „Änderungen“, „Stashes“ ist ein eigener Abschnitt zwischen „Änderungen“ und „Verlauf“. Keine Knopfzeile.
- **I18** (2026-12-13, Clickdummy Runde 3): Übersicht der Branches als Mischung. Das Menü unter dem Branch-Namen im Kopf zeigt die lokalen Branches direkt: ✓ am aktuellen, ↑↓ zum Upstream, Zeit; ein Branch in einem Worktree ist gesperrt und nennt ihn. Ganz oben steht „Remote-Branches“ mit der Zahl; es öffnet im Feld eine Tabelle der Branches auf origin (Stand des letzten Fetch) mit dem lokalen Branch, der ihm folgt, dem letzten Commit mit Autor, „Auschecken“ (wenn es keinen lokalen gibt) und „Fetch“. Kein eigener Abschnitt „Branches“ in der Leiste.
- **I19** (2026-12-13, Clickdummy Runde 3): Löschen. Lokal: ein Knopf mit Mülleimer links vor dem Namen im Menü; gesperrt für den ausgecheckten Branch und für Branches in einem Worktree. Ein zusammengeführter Branch wird nach Rückfrage mit `branch -d` gelöscht, sonst nach deutlicher Rückfrage mit `-D` (I5). Remote: „Löschen“ neben „Auschecken“ in der Tabelle, nach Rückfrage `git push origin --delete` (sichtbar wie jeder Push, I6); gesperrt für den Standard-Branch von origin. Ein lokaler Branch, der ihm folgte, bleibt ohne Upstream. Damit kommt das Löschen auf dem Remote zum Umfang (I3) und in das ADR (02).
- **I20** (2026-12-13, Clickdummy Runde 3d): Diff-Farben Grün/Rot, weil das bei Diffs Standard ist: hinzugefügte Zeilen mit grünem Hintergrund und grünem ＋, entfernte mit rotem. Im Diff gilt das als bekannte Konvention neben „Farbe ist Zustand“ (DESIGN.md), wo Grün sonst „bereit“ meint. Betrifft die Diff-Ansicht aus git/06.
- **I21** (2026-12-13, Clickdummy Runde 3d): Branch-Linien im Verlauf bleiben wie in git/06: die Linie des aktuellen Branches grau, jede Seitenlinie in einem eigenen Stufenton der Board-Spalten.
- **I22** (2026-12-13, Clickdummy Runde 3d): Der Knopf im Dialog „Push abgewiesen“ heißt nur „Force Push“; er führt `git push --force-with-lease` aus (I5). Auch die Rückfrage vor Amend nennt „Force Push“ statt der Option.
- **I23** (2026-12-13, Clickdummy Runde 3d): Konflikte nach einem Pull wie im Clickdummy: unter „Änderungen“ steht „Merge läuft – n Konflikte“ bzw. „Rebase läuft – n Konflikte“ mit der Gruppe „Konflikte“; ＋ an einer Datei merkt sie als gelöst vor (`git add`). Statt des Commit-Felds stehen unten „Abbrechen“, „Mit Claude lösen“ und „Fortsetzen“, beim Merge dazu die Nachricht des Merge-Commits.
- **I24** (2026-12-13, Clickdummy Runde 3d): Der Knopf beim Wechsel mit Änderungen (I11) heißt „Stashen & wechseln“.
- **I25** (2026-12-13, vor dem Bau): „Auschecken“ eines Remote-Branches nutzt `git switch --track` und trägt damit den Upstream in `.git/config` ein, dieselbe Art Eintrag wie `push -u` (I14). Das ist die zweite erlaubte Änderung an der Git-Konfiguration; das ADR (02) nennt beide.
- **I26** (2026-12-13, vor dem Bau): git/06 (nur lesende Git-Leiste) wird im selben Lauf wie dieses Feature gebaut, in der ersten Welle; Ergebnis auf `feature/gitintegration`.

## Ziel

Wer mit Minimap arbeitet, erledigt die üblichen Git-Schritte im Hauptordner direkt in der Git-Leiste rechts, ohne Terminal oder zweites Git-Programm (I2). Die Leiste aus git/06 zeigt, was ist; dieses Feature fügt hinzu, was man damit tut.

## Nutzer

Entwickler, die Git kennen (I13). Sie arbeiten oft mit Claude-Sessions im selben Ordner; die Leiste nimmt darauf Rücksicht (I4).

## Umfang

- Vormerken und zurücknehmen ganzer Dateien, Commit, Amend, „Commit & Push“, Vorschlag der Nachricht durch `claude -p` (I10).
- Fetch, Pull, Push, nur auf Klick (I7), sichtbar im Terminal bei Abfragen (I6); erster Push mit `-u` (I14); `push --force-with-lease` nach Rückfrage (I5).
- Pull: erst vorspulen, sonst Wahl „Mergen“, „Rebasen“, „Abbrechen“ (I8); Konflikte zeigen, abbrechen, mit Claude lösen, fortsetzen (I9).
- Branches wechseln (mit Stash-Angebot, I11), anlegen, löschen (`-d`, `-D` nach Rückfrage, I5); Remote-Branches ansehen, auschecken und auf origin löschen (I18, I19).
- Änderungen verwerfen nach Rückfrage mit den Dateien (I5).
- Stashes: anlegen, Liste, Diff, anwenden, anwenden und entfernen, löschen (I15).

## Grenzen

- Nur der Hauptordner, keine Aktionen in Worktrees (I12).
- Kein Fetch im Hintergrund (I7). Kein blankes `--force`. Keine Teile einer Datei vormerken (I10).
- Kein freies Merge, Rebase, Cherry-Pick, keine Tags, kein eigener Editor zum Lösen von Konflikten (I3, I9).
- Minimap speichert keine Geheimnisse und fängt keine Anmeldung ab (I6). Änderungen an der Git-Konfiguration nur für den Upstream: beim ersten Push (I14) und beim Auschecken eines Remote-Branches (I25).
- Ohne Git oder ohne Repo bleibt die Leiste, wie git/06 sie zeigt; alle Aktionen fehlen.
- Schreibende Git-Befehle brauchen ein neues ADR und eine Änderung von „no Git interface“ in `PRODUCT.md` (I2).

## Offene Fragen

- Keine. Der Clickdummy ist abgenommen (Ticket 03), die Rückfragen bleiben wie dort gebaut.

## Tickets

- [01: Initial concept](issues/01-initial-concept.md)
- [02: ADR: Minimap führt schreibende Git-Befehle aus](issues/02-adr-schreibende-git-befehle.md)
- [03: Clickdummy: Aktionen in der Git-Leiste](issues/03-clickdummy-git-aktionen.md)
- [04: Git-Aktionen ausführen](issues/04-git-aktionen-ausfuehren.md)
- [05: Vormerken, Commit, Amend](issues/05-vormerken-und-commit.md)
- [06: Änderungen verwerfen](issues/06-aenderungen-verwerfen.md)
- [07: Commit-Nachricht von Claude](issues/07-commit-nachricht-von-claude.md)
- [08: Fetch, Pull, Push](issues/08-fetch-pull-push.md)
- [09: Pull bei Divergenz und Konflikte](issues/09-pull-divergenz-und-konflikte.md)
- [10: Stashes](issues/10-stashes.md)
- [11: Branches wechseln, anlegen, löschen](issues/11-branches.md)
