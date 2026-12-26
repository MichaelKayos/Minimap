# Vom Chat zum PR-Stack

Entwurf vom 26.12.2026 für [Remote Control #372](https://github.com/MichaelKayos/Minimap/pull/372). Wer im Chat eine Idee festhält, kann daraus direkt einen Draft-PR anlegen. Der PR wird selbst zum Ausgangspunkt für weitere Änderungen.

## Auf dem Handy

**A1 · Im Chat.** Neben „Abzweigen“ steht „PR erstellen“. Am Eingabefeld gilt der aktuelle Stand des Gesprächs, an einer Antwort der Stand bis zu dieser Antwort. Der bisherige Chat bleibt offen und unverändert. „Abzweigen“ erzeugt weiterhin nur einen Chat.

**A2 · Vor dem Anlegen.** Ein Blatt zeigt Titel, bearbeitbare Kurzbeschreibung, Repository samt Sichtbarkeit, Basis und neuen Branch. Ein Vorschlag lässt sich vor der Veröffentlichung prüfen. Nur die bestätigte Beschreibung wird als erster Entwurf im neuen Arbeitsstand abgelegt. Kein automatischer Upload von Gespräch, Anhängen oder ungespeicherten Dateien. Abbrechen hinterlässt weder Branch noch PR. „Draft-PR anlegen“ erzeugt einen eigenen Branch mit einem ersten Commit für den Entwurf und PR-Eintrag, damit ein echter Unterschied zur Basis besteht. Ein bereits veröffentlichter Entwurf führt zu seinem PR.

**A3 · Im Baum.** Nach Erfolg den PR als eigenen Knoten am gewählten Gesprächspunkt einfügen. Nummer, Titel und Status sind lesbar. Antippen öffnet die Details mit „Zum Chat“, „Auf GitHub öffnen“ und „Von PR abzweigen“. Diese letzte Aktion ist auch direkt am Eintrag im Backlog verfügbar, selbst für einen PR ohne ursprünglichen Chat.

~~~text
Chat · Suche verbessern
├─ Chat · Alternativen
└─ #41 Suchindex                 → main
   ├─ #42 Filter                 → feature/index
   │  └─ #44 Zeitraum            → feature/filter
   └─ #43 Tastaturbedienung      → feature/index
~~~

**A4 · Vom PR abzweigen.** Am Beispiel von #42 zeigt die Vorschau „Basis #42 · feature/filter“. Einen Folgeauftrag eingeben, Titel und Beschreibung prüfen und „Draft-PR anlegen“ tippen. Der neue Arbeitsstand beginnt am bestätigten Stand von #42. #44 zeigt nur die Änderung für den Zeitraum. Ein eigener Chat am neuen PR führt die Arbeit fort. Die Session des Eltern-PRs bleibt unberührt. Jeder Kind-PR bietet wieder dieselbe Aktion. Mehrere Kinder desselben PRs sind unabhängig.

**A5 · Auf schmalen Displays.** Bei 360 px die aktuelle Ebene mit dem Pfad „Suche › #41 › #42“ und den direkten Kindern zeigen. Über den Pfad zurückgehen, Geschwister sehen und zur vorhandenen Mindmap wechseln. Kein horizontales Scrollen für die Hauptaktion. Nach erneutem Öffnen bleiben Position, Herkunft und PR-Verknüpfungen erhalten.

## Vertrag und Git-Verhalten

**A6 · Vorschau und Bestätigung.** Den [Gesprächsbaum](../../../src/main/remote-control/branches.ts), die [Verknüpfung von Sessions und PRs](../../../src/main/remote-control/pull-links.ts) und die [Veröffentlichung](../../../src/main/remote-control/idea-publisher.ts) erweitern. Zuerst gemeinsame Schemas und Vertragstests für diese Vorschläge erstellen.

| Operation | Auftrag | Ergebnis |
| --- | --- | --- |
| preview | Projekt und Quelle, entweder Chat mit Nachricht oder PR-ID | Titelvorschlag, Beschreibung, Repository, Sichtbarkeit, Basisbranch, Basis-Commit und Vorschaukennung |
| create | Vorschaukennung, bestätigte Inhalte, Branch und eindeutige Auftrags-ID | PR-ID und URL, Herkunft, Basis, neuer Branch und zugeordneter Chat |
| tree | Projekt und Einstiegsknoten | Chats und PRs mit stabilen Kennungen, Herkunft, aktuellem Ziel und Status |

Der Rechner bestimmt die Basis. Ein freier Chat beginnt am Standardbranch. Bei einem eindeutig mit einem PR verbundenen Chat ist dessen Head die vorgeschlagene Basis. Bei Mehrdeutigkeit die Auswahl verlangen. Für den Einstieg aus einem PR dessen aktuellen Remote-Head verwenden. Heute liefert [idea-pulls](../../../src/main/adapters/github-cli/idea-pulls.ts) den Standardbranch. [Diff-Prüfung und GitHub-Anlage](../../../src/main/adapters/git-cli/idea-publish.ts) müssen dieselbe bestätigte Basis nutzen.

Geräte- und Projektrechte, Schreibrecht, Repository, Sichtbarkeit, offenen Zustand und Head vor dem Schreiben erneut prüfen. Bei verändertem Stand Vorschau erneuern. Fremde Forks ohne unterstützte Basis, gelöschte Branches oder fehlende Rechte mit Grund ablehnen. Nie still auf den Standardbranch wechseln. Bei einem belegten Branch einen anderen Namen anbieten. Nur im neuen Worktree schreiben.

**A7 · Wiederaufnahme.** Den Auftrag mit seiner ID und den erreichten Schritten speichern. Doppeltippen, Abbruch nach dem Push oder verlorene GitHub-Antwort dürfen keinen zweiten PR erzeugen. Vor erneutem Anlegen den existierenden PR anhand Repository, Head und Ziel abgleichen. Bei einem Fehler den erreichten Stand und „Erneut versuchen“ zeigen. Scheitert nur der Chatstart, bleibt der PR erreichbar.

**A8 · Stack pflegen.** Herkunft mit stabiler Projekt- und PR-Kennung speichern. GitHub liefert die aktuelle Basis. Im Baum jeden PR einmal zeigen, zusätzliche Verweise als Links. Zyklen beim Einlesen abbrechen. Nach Merge, Schließen oder Änderung der Basis die Herkunft behalten und das aktuelle Ziel anzeigen. Bei fehlender Basis „Basis prüfen“ mit Link zum PR anbieten. Keine automatische Änderung fremder Branches, kein automatischer Rebase oder Merge.

## Abnahme und Gates

- A1–A3 · An einer älteren Antwort starten und abbrechen. Dann bestätigen. Genau ein neuer PR hängt an dieser Antwort. Spätere Nachrichten und lokale Änderungen fehlen im veröffentlichten Entwurf.
- A4–A5 · Den Beispielbaum vom Handy aufbauen, dabei einmal aus dem Backlog starten. Nach Neuladen die Ziele aller vier PRs und die isolierten Diffs prüfen. Von #44 über #42 und #41 zu #43 wechseln.
- A6–A7 · Während der Vorschau den Elternbranch ändern. Erneute Bestätigung verlangen. Nach dem Push die Verbindung unterbrechen und wiederholen. Genau ein Kind bleibt bestehen.
- A8 · #41 mergen und #42 separat schließen. Herkunft bleibt sichtbar, ein fehlendes Ziel wird benannt, kein Branch wird automatisch umgeschrieben.

Vor der Umsetzung den Ablauf auf 360 px prüfen und das Verhalten bei bestehenden PRs ohne Minimap-Eintrag festlegen. Der Entwurf setzt weder Watcher noch den CLI-Server voraus.
