---
title: "Pull Requests im Arbeitsstand"
description: "Mehrere Vorhaben verfolgen, aus ihrem Arbeitsstand PRs anlegen und jedes Inkrement einzeln prüfen."
epic: "feature-backlog"
---

# Pull Requests im Arbeitsstand

[Inkrement planen](specs/inkrement-planen.md) · [Artefakte an PRs und Tickets](specs/artefakte.md) · [Gesamtablauf und Domänenmodell](specs/ablauf.md) · [110 Entscheidungen](specs/entscheidungen.md) · [Interaktiver Entwurf](prototype/arbeitsstand/README.md)

Ich verfolge „Rechnungen exportieren“ und „Anmeldung vereinfachen“ parallel. Im ersten Arbeitsstand plane ich den Export, liefere das CSV-Format aus und arbeite während des Reviews schon an der Vorschau. Die beiden PRs teilen Ziel und Kontext. Jeder hat seinen eigenen Branch, seine eigene Prüfung und seinen eigenen Abschluss. Nach dem ersten Merge bleibt der Arbeitsstand offen.

## Was gehört wohin?

- **Projekt → Arbeitsstände.** In der Liste sehe ich pro Arbeitsstand Ziel, Status in Worten und die offenen PRs. „Export · aktiv · 2 offen, 1 blockiert“ führt zum Vorhaben. Bestehende Arbeitsstände ohne PR bleiben nutzbar.
- **Arbeitsstand → Umfang.** Ich kann ganze Epics, einzelne Features und einzelne Tickets aufnehmen und kombinieren. Die Verweise zeigen auf das Board. Dort bleiben Hierarchie, Status und Abnahme erhalten. Ein Ticket, das über mehrere Wege dazugehört, erscheint in der Summe einmal.
- **Arbeitsstand → Arbeitskopien.** Ein Haupt-Worktree bleibt mein Einstieg. Ein erster PR kann ihn mit passendem Branch nutzen. Für parallele PRs kommen eigene Worktrees dazu. Die Auswahl eines anderen PRs wechselt keine Branches.
- **Arbeitsstand → 0 bis n PRs.** Ein PR beschreibt ein Inkrement. Er kann mehrere Tickets betreffen oder zunächst nur eine Idee enthalten. Im Arbeitsstand angelegte PRs gehören jeweils zu diesem Stand. Importierte PRs ohne Zuordnung bleiben auffindbar.

## Einen Arbeitsstand starten

Ich wähle **Neuer Arbeitsstand** in der Liste oder per Kürzel. Der leere Composer kann bereits Kontext aus einem Epic, Feature, Ticket oder einer Session enthalten. Die Basis ist der Default-Branch. Alternativ wähle ich einen anderen Branch oder PR.

Ich schreibe „Ich möchte Rechnungen als CSV exportieren“. Erst **Senden** erzeugt Arbeitsstand, Haupt-Worktree, Branch, unveröffentlichten Draft und Session. Der Prompt liefert editierbare Vorschläge für Titel, Branch und Beschreibung. Auch mit GitHub-Verbindung bleibt der Draft lokal. Ein Abbruch vor dem Senden hinterlässt nichts.

Die neue Session öffnet sich direkt. Über die Navigation kehre ich zur Startseite zurück. Senden beginnt dort eine weitere Session. Die Historie setzt eine bestehende Session fort. Ein Zielwechsel lässt laufende Sessions und ihre Arbeitskopien unverändert. Jeder PR behält seinen eigenen Nachrichtenentwurf.

## Startseite eines Arbeitsstands

Die Reihenfolge bleibt bei jedem Öffnen gleich, auch bei leerem Verlauf oder vielen PRs.

1. **Chat-Composer** – die erste sichtbare Arbeitsfläche. Ich kann direkt eine Nachricht im Kontext dieses Arbeitsstands schreiben. Das Öffnen allein startet keine Session.
2. **Historie** – die bisherige Arbeit mit Zeit und Herkunft. Ich kann eine Unterhaltung wieder öffnen. Ein neuer Stand zeigt einen kurzen Leerzustand.
3. **Zugehörige Pull Requests** – zuerst der lokale Draft, später alle zugehörigen PRs mit Status, Favoritenaktion, „PR erstellen“ und „Alle anzeigen“.
4. **Änderungen** – der Haupt-Worktree mit Branch und lokalen Änderungen. Bei paralleler Arbeit kann ich die angezeigte Arbeitskopie wechseln. Der ausgewählte Ort bleibt sichtbar.

## Aus dem Arbeitsstand einen PR erstellen

1. Im Arbeitsstand „Rechnungen exportieren“ öffne ich **Pull Requests**. Ich öffne den ersten Draft und benenne ihn in „CSV-Format“ um. Für ein weiteres Inkrement oder einen bisherigen Stand ohne PR wähle ich **PR erstellen**.
2. Ich wähle aus dem Umfang zwei Tickets und prüfe Quelle, Ziel und Arbeitskopie. Der Arbeitsstand ist vorausgewählt. Der Draft bleibt bis zur ausdrücklichen Veröffentlichung lokal.
3. Für ein neues Inkrement sende ich die Nachricht im Composer ab. Die neue Session öffnet sich. Von dort erreiche ich die Detailseite. Bei einem Fehler bleiben angelegte Teile sichtbar und ich kann am fehlenden Schritt fortsetzen.
4. Ich lege „Exportvorschau“ parallel an. Der erste PR läuft im Haupt-Worktree. Minimap schlägt einen neuen Branch mit eigenem Worktree vor und zeigt die Basis. Beide PRs erscheinen im Arbeitsstand. Ich kann die Vorschau unabhängig entwickeln oder ausdrücklich auf dem CSV-Branch aufbauen.

## PR-Übersicht im Projekt

**Pull Requests** zeigt zunächst alle lokalen PRs des Projekts und bei verbundenem GitHub alle zugänglichen PRs des verbundenen Repositories, auch fremde, geschlossene und gemergte PRs ohne lokale Arbeitskopie. Verknüpfte PRs erscheinen einmal. Abgeschlossene PRs sind zunächst eingeklappt. „Unveröffentlicht“, „GitHub-Draft“, „Offen“, „Geschlossen“ und „Gemergt“ machen den Unterschied sichtbar. Ich kann die Liste auf offene PRs beschränken, nach Titel oder Nummer suchen und nach Arbeitsstand, Stufe, Verantwortung und Blockierung filtern.

| Pull Request | Arbeitsstand | Stufe | Verantwortung | Stand |
| --- | --- | --- | --- | --- |
| #41 CSV-Format | Rechnungen exportieren | In Prüfung | Kim | Checks bestanden |
| Exportvorschau · unveröffentlicht | Rechnungen exportieren | Entwicklung | Alex | Blockiert durch #41 |
| #52 Anmeldung per Link | Anmeldung vereinfachen | Entwurf | Offen | Feedback erwünscht |
| #53 Import korrigieren | Ohne Zuordnung | Unbekannt | Offen | GitHub-Draft |

Der Titel öffnet den PR, der Arbeitsstand das Vorhaben. „Ohne Zuordnung“ bietet eine bewusste Zuordnung an. Beim Zurückgehen bleiben Filter, Scrollposition und Auswahl erhalten. „Alle anzeigen“ aus dem Arbeitsstand setzt dessen Filter. Ich kann ihn lösen.

### Q113 · PRs priorisieren

In der PR-Übersicht ziehe ich einen offenen PR am Griff neben seiner Rangzahl vor oder hinter einen anderen PR. Eine Linie zeigt den Einfügeort. Rang 1 hat die höchste Priorität. Ein Klick auf den Griff bietet „An den Anfang“, „Höher“ und „Tiefer“. Mit Alt und Pfeil hoch oder runter verschiebe ich den fokussierten PR.

**Festlegung für den Entwurf.** Pro Projekt gibt es eine gemeinsame Reihenfolge für offene lokale und GitHub-PRs. Eingeschränkte Ansichten zeigen die echten Ränge. Sehe ich im Filter nur 1 und 4, tausche ich die beiden Plätze, während 2 und 3 unverändert bleiben. Im Board gilt dieselbe Regel innerhalb einer Stufe. Die freie Sortierung über Stufen hinweg erfolgt in der Liste.

Neue PRs kommen ans Ende. Veröffentlichen erhält den Rang. Abgeschlossene PRs haben keinen Rang, die übrigen rücken auf. Die Produktversion soll die Reihenfolge über Neustarts behalten. Ein Rangwechsel ändert weder Favoriten noch Stufe, Branch-Basis, Abhängigkeiten oder laufende Aufträge.

## Favoriten im Sidepanel

Über den Stern mit „Zu Favoriten hinzufügen“ in Übersicht, Arbeitsstand oder Detail merke ich mir einen PR. Unter **Favorisierte PRs** im Sidepanel sehe ich projektweit meine Auswahl mit Titel, Arbeitsstand und Status. Ein Klick öffnet direkt die Detailseite. „Aus Favoriten entfernen“ entfernt nur den persönlichen Eintrag.

Der Stern bleibt nach Neustart, Veröffentlichen und Merge erhalten. Ohne Verbindung zeigen GitHub-Favoriten den letzten bekannten Stand mit Hinweis. Eine leere Favoritenliste führt zur Übersicht.

## PR-Detailseite

**Kopf.** Titel, lokale ID oder GitHub-Nummer, Link zum Arbeitsstand, Stufe, Zuständigkeit und Blocker beantworten, worum es geht und wer weiterarbeiten kann. „Arbeitskopie öffnen“ zeigt vorher Branch und Ort. „Fortsetzen“ benennt vorab Änderungen an der Arbeitskopie.

**Überblick.** Ziel und Beschreibung, ausgewählte Tickets, beteiligte Sessions, Übergaben und Verlauf erklären, wie das Inkrement entstanden ist. Über den Arbeitsstand erreiche ich die übrigen PRs. Ein neues Ticket im Epic erweitert den Kontext, aber niemals still den Prüfumfang eines laufenden PRs.

**Änderungen und Prüfung.** Quelle, Ziel, Commit, Diff, Checks und offene Rückmeldungen gehören zum gewählten PR. „Geführt prüfen“ verbindet erwartetes Verhalten, beobachtetes Ergebnis und Nachweis. Nach einer Korrektur sehe ich, was sich seit der letzten Prüfung geändert hat. Ticketabnahme, PR-Freigabe, Merge und Abschluss des Arbeitsstands sind getrennte Entscheidungen.

**Nach dem Merge.** #41 bleibt mit seinem Verlauf lesbar. Die Vorschau zeigt den erledigten Bezug und bietet an, den Blocker zu prüfen. Das Aufräumen eines zusätzlichen Worktrees betrifft nur diesen PR. Der Haupt-Worktree und die laufende Arbeit bleiben erhalten.

## Entscheidungen aus der Bedienprüfung

- **Q111** · Eine kompakte Auswahl „Stufe“ im PR-Kopf ändert die Entwicklungsstufe. Die sechs Reiter wechseln ausschließlich die Ansicht. Damit präzisieren wir die Darstellung aus Q47.
- **Q112** · Auch bei schmalen Fenstern stehen Prüfschritt, Ergebnis und nächste Aktion vor dem direkt sichtbaren Composer. Der Composer ist ohne Aufklappen nutzbar.

[Impeccable-Review und Nachprüfung](research/arbeitsstand/review.md)

## Geltungsbereich

Der [Vertrag](specs/vertrag.md) beschreibt die Anbindung an die PR-Skills von main. Der [Plan](specs/umsetzung.md) ordnet die Tickets. Der [bisherige Clickdummy](prototype/pr-fluss/clickdummy.html) dokumentiert den früheren Feature-Einstieg. Sein geführter Review bleibt eine Vorlage für die Detailseite. Die neuen Seiten sind noch nicht umgesetzt.
