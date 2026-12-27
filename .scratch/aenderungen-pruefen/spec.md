---
title: "Änderungen prüfen"
description: "Die Änderungen eines Tickets oder Worktrees Datei für Datei als Zeilen-Diff lesen, Prüfnotizen zum Ticket oder zu Zeilen schreiben und sie an die Session zurückgeben, nur lesend und ohne Git-Bedienung."
epic: "pruefen-und-abnehmen"
---

# Änderungen prüfen

Ein Feature des Epics **Prüfen und Abnehmen**; Konzept und Invarianten des Epics stehen in [Verified Delivery](../verified-delivery/spec.md), dort auch Grilling (01) und Clickdummy (02).

Heute zeigt die Worktree-Ansicht (`worktree-management/16`) Commits und geänderte Dateien mit Zeilenzahlen; die Git-Leiste zeigt bereits Zeilen-Diffs für den Hauptordner ([ADR 0022](../../docs/adr/0022-git-leiste-liest-und-schreibt.md)). Im Prüffluss fehlt der Vergleich des Ticket-Worktrees seit seiner Abzweigung. Nutzer weichen genau dafür auf externe Diff-Werkzeuge aus (Research UP-0003, vier Quellen) und wünschen eine gemeinsame Diff-Prüfung aller Änderungen (FR-0008, 59 Reaktionen); alle sechs geprüften Wettbewerber haben eine Diff-Ansicht (GAP-0002). Dieser Bereich schließt die Lücke so klein wie möglich: lesen und anmerken, nicht bedienen.

Stand: Grilling vom 2026-12-14 abgeschlossen ([verified-delivery/01](../verified-delivery/issues/01-umfang-klaeren.md)); Entscheidungen unten. Der Nutzer hat den [Clickdummy](../verified-delivery/issues/02-clickdummy-prueffluss.md) am 15.12.2026 abgenommen. Die [Aufteilung](../verified-delivery/specs/uebergabe.md) gilt für die Übergabe auf PR #68.

## Lösung

1. **Grenze zuerst** (01). Ein neues ADR erlaubt `git diff` für einen neuen Zweck: Änderungen eines Worktrees zum Prüfen zeigen, nur lesend. Kein Stage, kein Commit, kein Verwerfen von Hunks, kein Merge. `PRODUCT.md` nennt die Ausnahme.
2. **Diff einer Datei** (02). Ein Befehl am Port `GitCli` liefert den Diff einer Datei seit der Abzweigung (`<basis>...<branch>`) und den der offenen Änderungen; der vorhandene Leser `diffLinesOf` in `src/shared/git/diff-lines.ts` liefert die Hunks. Die Route meldet Fehler mit geschlossenen Gründen („zu groß“, „binär“, „nicht lesbar“).
3. **Diff-Ansicht im Feld** (03). Ein Klick auf eine Datei in „Geänderte Dateien“ oder „Offene Änderungen“ öffnet den Diff im Feld der Vorschau, mit Umschalter „Diff | Datei“, Zeilennummern, `+`/`−` als Zeichen (nicht nur Farbe), „Datei n von m“ mit Vor und Zurück und „Datei akzeptieren“ je Datei.
4. **Änderungen eines Tickets** (04). Auf der Prüfseite eines Tickets (`verified-delivery/04`) öffnet sich dieselbe Liste für den Worktree des Tickets. Nur Tickets mit Worktree; ohne Worktree oder bekannte Basis sagt die Ansicht „Kein Worktree“ bzw. „Basis unbekannt“ und täuscht keine Vollständigkeit vor.
5. **Prüfnotizen** (05). Eine Prüfnotiz bezieht sich auf ein Ticket, eine Zeile oder einen Bereich. Gespeicherte Notizen erscheinen im gemeinsamen Chat des Tickets (Q30). Ändert sich die zugehörige Zeile im Diff, steht die Notiz auf „veraltet“.

6. **[Dateiprüfung](issues/06-dateien-akzeptieren.md)** trennt die Entscheidung zur Datei von der Navigation (Q69, Q70).
7. **[Notizen im Diff](issues/07-notizen-im-diff.md)** verbindet den Editor und die Übersicht mit der lokalen Ablage aus 05.

## Nicht im ersten Schritt

Seite-an-Seite-Ansicht, Syntaxhervorhebung über die der Vorschau hinaus, Diff zwischen beliebigen Commits, Hunks annehmen oder verwerfen, Kommentare auf GitHub. Der Absprung in ein externes Diff-Werkzeug bleibt möglich (Datei mit dem Programm des Systems öffnen).

## Entscheidungen (Grilling 2026-12-14)

- **Q2** Den Zeilen-Diff zeigt Minimap selbst, nur lesend, mit neuem ADR (01). Der Absprung nach außen bleibt „Mit dem Programm des Systems öffnen“.
- **Q11** Nur Tickets und Sessions mit Worktree. Im Hauptordner gibt es keine Basis, gegen die sich die Änderungen eines Tickets abgrenzen ließen.
- **Q19** Erst „Zurückgeben …“ schreibt die ausgewählten Notizen ins Ticket. Q30–Q32 erweitern die bisher rein lokale Ablage um den Inbox-Chat, ohne selbständige Zustellung.
- **Q10** **Prüfnotiz** ist ein eigener Begriff, getrennt von der **Rückmeldung** im Studio, die einen eigenen Review-Status hat.

- **Q21** Git-Leiste und Prüffluss teilen sich Kopfzeile, Diff-Tabelle und Parser. Die Herkunft nennt den Stand des Worktrees oder „Arbeitsordner“. Navigation, „Datei akzeptieren“ und Prüfnotizen ergänzen die Ansicht für Tickets.

- **Q24** Notizentwürfe bleiben beim Wechsel der Datei oder Ansicht erhalten. „Zurückgeben“ kennzeichnet sie und wählt sie vor.
- **Q25** Der Diff beginnt auf schmalen Flächen mit eingeklappter Dateiliste und sichtbarer Navigation.

- **Q28–Q32** Dateisuche, Prüfnotizen zum ganzen Ticket und ein gemeinsamer Inbox-Chat pro Ticket mit expliziter Zustellung und Verweis bei Rückgabe. Siehe [Verified Delivery](../verified-delivery/spec.md#clickdummy-runde-7).

- **Q43–Q47** Prüfnotizen behalten nach der Rückgabe ihren Bezug und durchlaufen die Zustände „Offen“, „Übergeben“, „In Bearbeitung“, „Bereit zur Prüfung“ und „Erledigt“. Die Wiederprüfung vergleicht mit dem damaligen Stand und zeigt Änderungen ohne Zuordnung. Siehe [Verified Delivery](../verified-delivery/spec.md#grilling-runde-10--wiederprüfung-2026-12-15).

## Verwandt

- [Nutzerforschung zur Abnahme](../verified-delivery/research/nutzerabnahme/bericht.md): Die persönliche Sichtung kann mitten in der Prüfung enden. Der Clickdummy erprobt den Wiedereinstieg bei ungelesenen und erneut geänderten Dateien sowie eine zweite Sortierung nach Anforderungen. Der vollständige Diff bleibt zugänglich.
- [Verified Delivery](../verified-delivery/spec.md): Abnahme, Belege, Zurückgeben.
- [Worktree Management](../worktree-management/spec.md): Worktree-Ansicht (16), ADR 0016.
- [Dateien](../dateien/spec.md): Vorschau im Feld.

## Tickets

[issues/](issues/)
