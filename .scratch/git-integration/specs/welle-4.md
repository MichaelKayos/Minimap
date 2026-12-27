# Welle 4 · Abnahme der Git-Integration

Stand vom 15.12.2026 auf Windows x64. Basis der Korrekturen ist `b937ce161` nach Abnahme von 17 und 18. Geprüfter Quellstand `3fa55f658860a26938154919d834ca0267b49a82`. Die nachträgliche Ergänzung der Tickets und dieses Berichts ändert keine Programmdatei.

## Auftrag und unabhängige Prüfung

Die Referenz aus PR #56 ist `ee304aa1d`. Die Vorgabe, Git in den gemeinsamen rechten Seitenbereich zu integrieren, ersetzt G1 aus der ursprünglichen Referenz. Die Git-Ansicht belegt `RightSidebarContent.vue`. Es gibt rechts nur einen Container, eine gespeicherte Breite und eine Schublade. Session und Terminal behalten ihren Zustand. Beim Schließen von Git erscheint der vorherige Inhalt wieder. Die numerische Git-Breite älterer Einstellungen bleibt nur zur Lesekompatibilität im Schema.

Zwei getrennte Prüfer formulierten vor Codelektüre jeweils Sollfälle. Die Git-Prüfung betraf die konkrete Quell- und Zielreferenz, Erhalt von HEAD und Index, Hook-Auswirkungen und gleichzeitige Schreiber. Die Bedienprüfung betraf Sichtbarkeit, Rückmeldung, Fokus und Auswahl. Beide prüften statisch. Die Testläufe und Bildschirmkontrollen erfolgten separat.

- Die zweite Prüfung fand neben den [Korrekturen der Wellen 2 und 3](korrekturen-2-3.md) den Fall eines verlorenen Windows-Terminalhelfers mit bereits beendeter Prozesswurzel, das Sonderziel HEAD, die Zielwahl vor dem ersten Push, eingebundene Remotes, konkurrierendes Tracking, eine ausgetauschte Sperre und die fehlende Browseraktion vor dem ersten Fetch. Die Korrekturen stehen in `2cb8d52ef`. Eine indirekte Standardreferenz wird abgewiesen.
- `40c1f2868` behebt den bereits in PR #56 sichtbaren Überlauf der Verlaufszeile. Die Auswahl der Stash-Rückkehr nennt das Entfernen ausdrücklich. Bei extern gestartetem Merge liest die Leiste den vorhandenen Betreff aus MERGE_MSG. Bei auseinanderlaufenden Aktualisierungen von Konfliktzahl und Dateiliste bleiben Überschrift und Fortsetzen konsistent (`70931dc9a`, `4c30a618d`).
- Der erneute Abgleich nach der geänderten Produktvorgabe prüfte zusätzlich Wechsel zu Diff und Remote-Tabelle im schmalen Fenster, Ausblenden im Dokumentfokus, Andocken aus Studio, Wechsel der Fenstergröße und Mindestbreite. Änderungen in `8b4b0c140`. Beim anschließenden Live-Test wurden Fokus nach dem Einblenden und Zeilenumbruch der deutschen Stash-Aktion nachgebessert (`b54dfdf74`, `ee031927c`).

## Bedienung und tatsächliche Git-Wirkungen

| Ausgangslage und Bedienweg | Beobachtung | Gegenprobe oder Grenze |
| --- | --- | --- |
| Statusleiste und Kürzel | Ein gemeinsamer rechter Bereich. 216 px nach Tastaturschritt vor dem Öffnen, während Git und nach der Rückkehr. Scrollposition blieb beim Öffnen und Schließen des Commit-Menüs erhalten. | Im schmalen Fenster mit 720 px geht der Fokus an Schließen, Esc zurück zur rechten Titelaktion. Diff und Remote-Tabelle geben den Arbeitsbereich frei. Der Test für Dokumentfokus prüft die unsichtbare Schublade. |
| Session, Terminal und Studio | Komponententests bestätigen den Erhalt desselben Terminal-Elements und des Studio-Entwurfs. Beim bewussten Andocken wechselt die Ansicht auf Chat. | Keine Benutzer-Session geöffnet oder verändert. Die Warnung mit laufender Session wurde zusätzlich mit simulierten Anzeigedaten geprüft. |
| Commit und Amend | Erster Commit, Signatur, Hook-Änderung, Amend und Ablehnungen mit echten Git-Prozessen. Im leeren Repository bleibt Amend deaktiviert. | Signal nach Refwechsel während blockiertem Post-Commit-Hook. Zusätzliche Prüfung des Verlusts bei bestätigtem Wurzelende. Sperre und neuer Stand bleiben erkennbar. |
| Push, Commit & Push und Force Push | Unter push.default=nothing wartet der Dialog auf die Wahl. Der Pre-Receive-Hook lehnte ab. Lokal zwei, entfernt ein Commit. Nach erneutem Push auf beiden Seiten zwei Commits. | Ein lokaler Hook simulierte eine Passwortabfrage. Ausblenden und erneutes Öffnen erhielten den laufenden Auftrag. Abbruch zeigte den ungewissen Ausgang, der Remote blieb unverändert. Keine echten Zugangsdaten. Die explizite Lease sowie Zweigwechsel und neue Spitze sind mit lokalen Test-Remotes geprüft. |
| Branchwechsel und Konflikt | Wechsel zu topic aus der Leiste. Ein externer Merge von main erzeugte einen Konflikt in selected.txt. Angezeigt wurden der tatsächliche Merge-Betreff und ein Konflikt. Fortsetzen war gesperrt. Der bestätigte Abbruch erhielt die beiden übrigen Änderungen. | Die Claude-Aktion wurde im Live-Test nicht gestartet. Tests prüfen Übergabe, Pull-Auswahl und Abbruch. |
| Verwerfen und Stash | [Abgenommene Wirkung und Wiederherstellung](welle-3.md). Die gemeinsame Leiste zeigt alle drei Stash-Aktionen und den bestätigbaren gemischten Dialog. Die deutsche Beschriftung bricht bei 200 px um. | Positionsrisiko D28 nur bei manueller Entfernung. Keine rekursive Bereinigung. |
| Remote-Löschung und Hosting | Lokales Bare-Ziel schützt main und erlaubt topic. Auf GitHub blieb direkte Löschung gesperrt. Die Browseraktion wurde angezeigt. | GitHub, GitLab und Bitbucket nur über geprüfte Projektadressen. Kein Netzaufruf im Live-Test. Der Verlust bei noch aktivem Pre-Receive-Hook lässt HEAD.lock bestehen. Eine fremde Sperre bleibt erhalten. |

Die Vergleichsserie umfasst 40 Ansichten in Electron. Je fünf Zustände (Übersicht, Commit-Menü, Stash, Verwerfen, Remote-Branches) in DE und EN bei 1024 × 684 und 1280 × 800. Jeweils Systempräferenz dunkel mit 252 px und hell mit 200 px. Die App hat dabei dieselbe dunkle Oberfläche. Die Messung betrifft beide Präferenzen, kein eigenständiges helles App-Design. Nach Korrektur des deutschen Stash-Textes blieb kein horizontaler Überlauf der geprüften Bereiche. Die Bilder stammen aus isolierten Profilen und enthalten Testdaten. Die englische Serie entstand unmittelbar vor der letzten Korrektur des Tastaturfokus beim Wechsel in die schmale Ansicht. Die deutsche Serie und die Prüfung des Größenwechsels bei aktiver Eingabe verwendeten den endgültigen Stand.

## Rückvergleich mit unveränderten Tests

Die 31 ursprünglichen Testdateien der Git-Oberfläche aus PR #56 wurden in einer isolierten Kopie auf dem Stand `3fa55f658` ausgeführt. 131 von 160 Fällen bestanden, 29 schlugen fehl. Keine Umdeutung dieser Vergleichssuite als bestandener Testlauf. Die Unterschiede wurden gegen aktuelle Tests und die Live-Prüfung abgeglichen.

| Ursprüngliche Testdateien | Abweichungen | Prüfung im heutigen Vertrag |
| --- | ---: | --- |
| commit-rules, git-commit, GitCommitField | 12 | Alte Amend- und Commit-Methoden oder fehlender bestätigter Stand. Neue Fälle mit IPC-Nachweis, Erstcommit, Tastatur, Signatur und Hook-Auswirkung. |
| git-actions, git-conflicts, git-sync | 5 | Verlagerte Belegungs- und Force-Push-Fragen, ungewisser Ausgang bei Verbindungsverlust. Aktuelle Tests der Hauptprozessfreigaben und der tatsächlichen Lease. |
| git-branches, GitRemoteBranchesPane | 4 | Bestätigungen, Stash-ID und nachgewiesene Remote-Spitze. Die überarbeitete Rückkehrfrage nennt die Entfernung wieder ausdrücklich. Ungesicherte Löschung bleibt gesperrt. |
| git-stashes, GitStashes | 4 | Die früheren positionsbasierten Aufträge werden durch Objekt- und Listenprüfung ersetzt. |
| git-discard, GitChanges, GitDiscardDialog | 3 | Alte Anfragen ohne Vorschau und früherer Löschhinweis. Die Sicherung und Rückholung sind Teil der Abnahme. |
| git-bar | 1 | Frühere eigene Git-Breite durch gemeinsame rechte Breite abgelöst. |

## Nachprüfungen und Ergebnisse

- Ein konfigurierter Löschauftrag für einen fremden Branch darf den ausdrücklich angeforderten Push an den gleichnamigen Upstream nicht blockieren. Der Nachweis in `git-commit-protection.test.ts` führt auch die erzeugten Argumente mit echtem Git aus. Der zuvor fehlerhafte Testadapter meldet den fehlenden Konfigurationswert als Git-Exitcode. `6305542d8` begrenzt die Ausnahme auf den übereinstimmenden Upstream am selben Remote. Die Prüfung umfasst `nothing` und schließt die Löschung des aktiven Branches aus.
- `e8f01b15d` verlagert die Wahl des Inhalts und der Studio-Reiter vollständig nach RightSidebarContent. `3fa55f658` erhält den Fokus im Eingabefeld beim Verkleinern. Beim frischen Öffnen erhält der Schließen-Knopf den Fokus. Die unabhängige Nachprüfung hat keine offenen Blocker im geprüften Umfang.
- `npm run check` und `npm run quality:change -- --base b937ce161` bestanden. 13.432 bestandene Tests, 40 übersprungen. 1.330 Testdateien bestanden, zwei übersprungen. Darunter 30 Fälle der drei realen Git-Leisten-Suiten und zehn Fälle der bisherigen Commit-Schutzsuite. Build und Einstiegsbudget bestanden. Der Audit der 91 geänderten Dateien meldete null blockierende Funde. Zwei neue unverbindliche CSS-Hinweise betreffen gleichartige Deklarationsblöcke in RightSidebarContent und GitBar.
- `npm run test:e2e` bestand mit 231 Fällen der Ersatzplattform, 32 Fällen der realen Plattform und beiden Sprachläufen. Der Linux-Test für zwanzig PTYs entfiel unter Windows. Der Git-Test fordert die Einbettung in den vorhandenen rechten Bereich mit nur einem Regler. Der frühere Timeout beim simulierten Absturz in der Agent-Inbox trat im Nachlauf nicht auf.
- `npm run test:web -- --workers=2` erreichte im letzten Durchgang 167 bestandene Fälle und einen WebKit-Timeout nach 30 Sekunden in `native-chat.web.mjs:151`. Der vollständige Wiederholungslauf mit einem Worker und unveränderten Zeitgrenzen bestand alle 168 Fälle in Chromium und WebKit.

Der abschließende Gesamtlauf startete vor der letzten Fokuskorrektur. Die Korrektur lag vor Start von Lint, Tests, Build und Qualität vor. Format, Oxlint, ESLint der betroffenen Ansichten und Typprüfung wurden zusätzlich auf dem endgültigen Stand wiederholt. Browser, Electron und die unveränderte Referenzsuite liefen auf dem endgültigen Stand.

## Urteil

1. **Lokale technische Abnahme:** Auf Windows für die gemeinsame Prüfung empfohlen. Die beiden unabhängigen Nachprüfungen meldeten für ihren jeweiligen Umfang keine offenen Blocker.
2. **Bedienung gegenüber PR #56:** Die manuellen Wege sind mit den vereinbarten Schutzbedingungen erreichbar. Bewusste Abweichungen sind die gemeinsame rechte Seitenleiste, die bestätigte Einzelveröffentlichung, der Sicherungsordner und die Verwaltung beim Git-Anbieter. Keine vollständige Gleichheit mit den früheren internen Testverträgen.
3. **Öffentliche Freigabe:** Zurückstellen, bis die Zusammenführung, plattformübergreifende CI, Paket-, Upgrade- und Geräteprüfung sowie die Anmeldung mit autorisierten Testkonten nachgewiesen sind.

## Freigabegrenzen

Eine Testzusammenführung ohne Änderung des Arbeitsbaums gegen den lokal bekannten Stand von origin/main (`87c238eef`) ergibt Konflikte in compose.ts, provider-registry.ts, providers/policy.ts, App.vue, EnvironmentView.vue und drawer.ts. Die Auflösung und Prüfung des kombinierten Baums stehen aus. Die Abfrage der GitHub-Actions-Läufe für den lokalen Prüfstand ergab weder Push- noch PR-Läufe. Keine Veröffentlichung, keine automatische Zusammenführung. M15–M17 bleiben zurückgestellt.
