# Überblick behalten

Stand 24.12.2026 · Profil: Feature · Skill `keep-overview`, Kommando `npm run ueberblick`

## Problem

Wer mit vielen Agenten zugleich baut, verliert den Faden. Nutzerwunsch vom 24.12.2026: Das Gefühl „Ich habe so ein bisschen das Gefühl, dass du mich da etwas abgehängt hast und ich eigentlich gerade komplett den Überblick verloren habe“ soll nicht aufkommen oder leicht zu beantworten sein. An dem Tag gab es 2.007 Tickets, 174 Pläne und 25 offene Pull Requests, in sieben Tagen wurden 80 gemergt, und nirgends stand eine Roadmap.

## Hypothese

Wir glauben, dass eine kurze, vom Nutzer entschiedene Roadmap und ein berechneter Stand die Frage „Wo stehen wir, was kommt?“ in wenigen Minuten beantworten. Widerlegt ist das, wenn der Nutzer nach dem Lesen weiter in Tickets nachsehen muss.

## Ziel

Ein Agent ohne Vorwissen beantwortet die Frage des Nutzers allein aus Roadmap und Kommando, höchstens mit den wenigen Tickets, die das Kommando nennt. Ausgangswert: nicht möglich.

## Umfang

Kommando, Roadmap, Themen, Wochenrückblick, Skill. Nicht enthalten: neue Ansichten in der App; was dort fehlt, wird ein Ticket.

## Anforderungen

- **A1** · muss · Ein Kommando beantwortet, wo das Projekt steht, was seit einem Zeitpunkt neu ist, was auf den Nutzer wartet und wie weit die Roadmap ist · Quelle: Nutzer, 24.12.2026
- **A2** · muss · Gleicher Git-Stand und gleicher Stand von GitHub ergeben dieselbe Ausgabe; fehlt GitHub, sagt sie das · Quelle: Nutzer („so deterministisch wie möglich“)
- **A3** · muss · Die Roadmap entscheidet der Nutzer; was er nicht entschieden hat, heißt Vorschlag · Quelle: Nutzer, Zusage im Vorschlag
- **A4** · muss · Eingecheckt wird nur, was nicht aus dem Repo berechnet werden kann oder abgeschlossen ist, damit parallele Pull Requests sich nicht in die Quere kommen · Quelle: 25 offene Pull Requests
- **A5** · muss · Ein veraltetes Dokument fällt auf · Quelle: Nutzer („aktuell hält“)
- **A6** · muss · Der Skill legt Dokumente an, pflegt sie und beantwortet „Ich habe den Überblick verloren“ · Quelle: Nutzer
- **A7** · soll · Bilder stehen im Dokument und erscheinen in Minimap und auf GitHub · Quelle: Nutzer („Features von Minimap voll nutzen“)
- **A8** · soll · Was Minimap dabei schwer macht, steht als Ticket da · Quelle: Nutzer

## Entscheidungen

1. Stand, Neues und Entscheidungen werden auf Zuruf berechnet und nicht eingecheckt: Jede Änderung an einem Ticket würde sie sonst neu schreiben, in jedem offenen Pull Request anders · betrifft A4
2. Eingecheckt sind `docs/ueberblick/roadmap.md`, `themen/<slug>.md` und je abgeschlossener Woche `wochen/<Jahr>-W<Woche>.md` · betrifft A4
3. Die Einheit ist das Vorhaben und der Pull Request, nicht das Ticket; Zahlen zu Tickets stehen nur daneben · betrifft A1
4. Gemergt ist, was auf `origin/main` gemergt ist. Die Datensätze unter `.minimap/pull-requests/` hinken nach und sagen darüber nichts · betrifft A2
5. Epics, Bereiche und ihre Reihenfolge kommen aus `.minimap/workflow.json` und den `spec.md`, gelesen mit dem Code der App · betrifft A2
6. Themen tragen `revision` und `sources` wie Diagramme; geändert heißt: seit `revision` hat sich eine Quelle geändert · betrifft A5
7. Ein Unit-Test prüft nur, was allein vom Arbeitsordner abhängt: Verweise gibt es, Pflichtangaben sind da. „Veraltet“ meldet das Kommando, es macht keine fremde CI rot · betrifft A5
8. Bilder sind Mermaid im Markdown: Minimap und GitHub zeigen beide sie ohne Zutun · betrifft A7
9. Bei den Epics zählt ein Pull Request nur in seinem ersten Bereich, dem mit den meisten geänderten Dateien. Sonst zählte ein Aufräumen überall mit · betrifft A1
10. Die Zeile „Stand“ nennt getrennt, woher Merges und woher Tickets kommen, und wie weit der ausgecheckte Branch zurückliegt · betrifft A2
11. Die Ausgabe nennt Spalten in Worten („gebaut, nicht abgenommen“) und je Vorhaben, was davon beim Nutzer liegt · betrifft A1
12. In der Roadmap stehen keine Zahlen über den Stand: Sie wären am nächsten Tag falsch · betrifft A4

Vom Nutzer entschieden im Gespräch am 24.12.2026:

13. Minimap wird zuerst für Luis85 und MichaelKayos rund, danach kommt der Release · betrifft A3
14. Ein Pull Request nennt sein Vorhaben in der Zeile „Vorhaben“ seiner Beschreibung. Ohne sie zählt er als neben der Roadmap; blockiert wird nichts · betrifft A1
15. Neben dem Tag einer Entscheidung steht das GitHub-Konto. Nur eine ausdrückliche Antwort entscheidet · betrifft A3
16. Die Dokumente sind auch für neue Mitwirkende und sprechen niemanden mit „du“ an · betrifft A6
17. Der Überblick erscheint auch von selbst: als Wochenrückblick, sobald `pruefen` ihn vermisst, und als Zeile in `continue-pr` · betrifft A6
18. Für eine Antwort darf der Skill die wenigen Tickets öffnen, die das Kommando nennt · betrifft A6
19. Altbestand wird je Bereich gesammelt abgenommen, wenn alle Kriterien abgehakt sind und der Code auf `main` liegt, auch ohne Belegzeile. Neue Tickets brauchen eine · Ticket 14
20. Die Roadmap in der App (Ticket 13) wartet, bis Kommando und Skill einige Wochen genutzt wurden · betrifft A8

## Erprobung

24.12.2026, ein Agent ohne Vorwissen mit dem Satz des Nutzers. Er fand allein aus Kommando und Roadmap: Nichts ist entschieden, 990 Tickets warten, mehr als die Hälfte der Merges gehört zu keinem Epic. Seine Mängel führten zu den Entscheidungen 9 bis 12 und zu klareren Regeln für die drei Fragen. Für den Wortlaut zweier Rückfragen öffnete er Tickets; das erlaubt der Skill jetzt.

24.12.2026, zweiter Agent ohne Vorwissen, überarbeitete Fassung, gespielte Antworten statt echter. Ein Thema war absichtlich veraltet und hatte zwei falsche Sätze, ein Wochenrückblick fehlte. Er fand und berichtigte beide Sätze, schrieb den Rückblick und trug die Antworten mit Tag und Konto ein; was unbeantwortet blieb, ließ er Vorschlag. Danach geändert: „0 gemergt“ nennt jetzt Merges ohne Angabe in den Bereichen des Vorhabens, `neu` holt die Beschreibungen von GitHub und kennzeichnet reine Doku, `pruefen` sagt, wenn `main` weiter ist, und die Regeln für Fragen, Verschieben und Wochen sind genauer. Rest: Ticket 15. Am selben Tag eine dritte Erprobung mit einer frischen Session: Der Satz löste den Skill von selbst aus, sie öffnete kein Ticket und las 7 Beschreibungen.

## Gates

Noch nicht entschieden.
