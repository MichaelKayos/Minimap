# Gegenproben zur Auftragsübernahme

[Vergaberegel](work-backlog-factory-anspruch.md#welcher-versuch-zählt) · [Ticket 49](../issues/49-dieselben-uebergaben-lokal-und-zwischen-factories.md) · [Kanal aus PR 50](https://github.com/Luis85/Minimap-Fork/blob/543a9e01b4a6c073b055a103fc4c0b3f91611e23/.claude/skills/session-channel/channel.mjs)

**Technische Vorprüfung vom 2. Januar 2027.** Drei lokale Klone mit erfundenen Aufträgen, ausschließlich lokale Git-Remotes, Git 2.56.1, Node 24.22.3 und Kanalformat 1 aus [`543a9e01b4`](https://github.com/Luis85/Minimap-Fork/commit/543a9e01b4a6c073b055a103fc4c0b3f91611e23). Die Versuche trennen das beobachtete Git-Verhalten von den vorgeschlagenen Produktregeln. Es gab keinen Lauf in echten Cloud-Konten.

## Was Git allein entscheidet

| Versuch | Beobachtung |
| --- | --- |
| A und B senden nacheinander dieselbe Basis an denselben neuen Branch. | Beide sehen Erfolg. Die Basis identifiziert keinen Bewerber. |
| A und B erzeugen verschiedene Anspruchscommits mit demselben Vorgänger und senden gleichzeitig an denselben Branch. | In 24 von 24 Durchläufen gewinnt genau einer. Mit zwei Versuchen derselben Factory ebenfalls 8 von 8. |
| A sendet den Anspruch, die Leitung gleichzeitig eine Rücknahme als anderen Nachfolger desselben Stands an denselben Branch. | Jeweils ein Nachfolger in 12 von 12 Durchläufen. |
| A belegt das Paket `17 + 18` nur über den Branch von `17`. B belegt `18` einzeln. | Beide Pushes gelingen. Dasselbe passiert mit gleich benannten Branches in zwei Repositorys. |
| A sendet beide Referenzen mit `git push --atomic` an dasselbe lokale Remote, B gleichzeitig nur `18`. | In 24 von 24 Durchläufen gewinnt entweder das ganze Paket oder das Einzelticket. Kein Teilpaket. Diese Variante setzt Unterstützung durch das Ziel und alle Referenzen im selben Repository voraus. |
| Der erste Push kommt an. Die Bestätigung wird verworfen. Ein weiterer Commit folgt. | Am aktuellen Branchkopf ist der erste Versuch nicht mehr direkt abzulesen. Im Verlauf bleibt er erhalten. Ein weiterer Fast-Forward kann ebenfalls erfolgreich sein. |

**Schluss für das Design.** Ein Paket muss auch sein zweites Ticket binden. Eine gemeinsame Folge von Vergaben hält diese Entscheidung für alle Arbeits- und Lieferziele an einem Ort. Ein erfolgreiches Schreiben bedeutet zunächst nur, dass der Eintrag angekommen ist.

## Probe mit dem vorhandenen Kanal

1. In einem leeren lokalen Git-Repository drei Klone für `main-factory`, `factory-a` und `factory-b` anlegen. Den Kanal mit der [Rollendatei aus PR 50](https://github.com/Luis85/Minimap-Fork/blob/543a9e01b4a6c073b055a103fc4c0b3f91611e23/.claude/skills/session-channel/references/factories.md#einrichten) vorbereiten. Für den Versuch ein gemeinsames Dokument `VERGABEN.md` mit Besitzer `alle` und Zweck „Versuchsprotokoll der Übernahmen“ ergänzen. Den geprüften Kanalbefehl als `kanal.mjs` im Git-Verzeichnis jedes Klons ablegen und alle drei Rollen anmelden. Die Beispielzeilen prüfen den Transport. Sie enthalten keine echte Berechtigung.
2. In `AUFTRAGSLISTE.md` das Paket `export/17 + export/18` vor `druck/9` setzen. Die Leitung hängt die beiden Freigaben F7 und F8 an `VERGABEN.md` an. Den Klon der Leitung bis zur Rückkehr beiseitelegen.
3. A und B lesen denselben Stand. Beide hängen gleichzeitig je einen Versuch für F7 mit eigener Kennung an. Beispiel für A im angemeldeten Testklon, für B entsprechend mit `factory-b` und `V-B`.

```sh
node "$(git rev-parse --absolute-git-dir)/kanal.mjs" dokument \
  --rolle factory-a --name VERGABEN.md --anhaengen \
  --text "V-A · Übernehmen F7 · factory-a"
```

4. Die erste Bestätigung verwerfen. Nach beiden Einträgen den Versuch für F8 und noch einmal den ersten Versuch für F7 anhängen. Eine Frage Q18 mit Empfehlung übermitteln, während die Leitung offline ist.
5. Die Leitung wieder verbinden. Zu derselben Frage zweimal dieselbe Antwort mit `--zu` schicken. Die Lieferung E1 melden. In der Pause einen weiteren Versuch anhängen. Nach Fortsetzung Rückgabe und Neuvergabe festhalten, dann den alten Versuch erneut zustellen.
6. In allen drei Klonen die Einträge mit `dokument --name VERGABEN.md --roh` und den Änderungen in der ersten Elternlinie des Kanal-Branches vergleichen. Anschließend das Test-Remote vorübergehend unerreichbar machen und erneut lesen.

**Beobachtet.** Der Kanal bestätigte beide Versuche. In allen drei Klonen standen dieselben elf Einträge in derselben Reihenfolge, jeder in einem eigenen Commit. Die Frage blieb bis zur Rückkehr lesbar. Die doppelte Antwort erzeugte zwei Nachrichten zur selben Frage. Das Anhängen gelang auch in der Pause. Beim Ausfall des Remotes schlug der Abruf fehl.

**Bedeutung.** Der bestehende Befehl transportiert Einträge. Wer gewonnen hat, ob gerade ein Start zulässig ist und welche Antwort bereits wirkte, muss die Vergaberegel gesondert bestimmen. Auch eine Wiederholung nach verlorener Bestätigung braucht dieselbe fachliche Kennung.

## Was der Entwurf daraus machen soll

Für die Modellprobe war F7 bereits freigegeben. A und B bewerben sich um beide Tickets. T verlangt nur `18`. X zieht das Angebot zurück. Eine zweite Zustellung von A hat dieselbe Kennung. Leerzeichen trennen die Einträge in bestätigter Reihenfolge.

| Folge | Gültige Übernahme | Wirkung |
| --- | --- | --- |
| `A B X` | A | Rückgabe anfordern. Die zweite Bewerbung bleibt unwirksam. |
| `B X A` | B | Die Rücknahme gibt das Paket nicht sofort frei. |
| `X B A` | keine | Die Freigabe ist geschlossen. |
| `T B A X` | B | T kann kein einzelnes Mitglied aus dem Paket lösen. |
| `A A X T B` | A | Die Wiederholung löst keinen zweiten Einsatz aus. |

**Modellprüfung.** Alle 60 unterschiedlichen Reihenfolgen von `A A B T X` und alle sechs Zwischenstände je Folge wurden durchgerechnet. Erwartet ist das erste Vorkommen von A, B oder X. In 30 Folgen gewann A, in 15 B und in 15 kam die Rücknahme zuerst. Beide Tickets blieben in jedem Zwischenstand zusammen. A steht zweimal in den Testfolgen. Die Verteilung sagt nichts über die Geschwindigkeit der Factories aus.

## Was noch zu belegen ist

Alle 37 ausgeführten Tests zu [Factories](https://github.com/Luis85/Minimap-Fork/blob/543a9e01b4a6c073b055a103fc4c0b3f91611e23/tests/unit/scripts/session-channel-factories.platform.test.ts), Format, Pause und [Verbindungsabbruch](https://github.com/Luis85/Minimap-Fork/blob/543a9e01b4a6c073b055a103fc4c0b3f91611e23/tests/unit/scripts/session-channel-verbindung.platform.test.ts) bestanden unter Linux auf dem genannten Stand von PR 50. Sie prüfen den vorhandenen Kanal. Für die spätere Integration bleiben diese Gegenproben offen.

- Einen alten Autopiloten, einen lokalen Start und zwei Cloud-Factories auf dasselbe Ticket ansetzen. Bei ungeklärtem Altanspruch darf niemand neu starten.
- Den Ausführer nach gespeicherter Startabsicht und direkt nach dem tatsächlichen Start unterbrechen. Ein zweiter Klon derselben Factory muss in beiden Fällen auf den Nachweis warten.
- Herkunft unbestätigt, Kanalhistorie unvollständig, Rechte entzogen oder Pause aktiv. Jeder Fall muss vor dem Start anhalten.
- Einen belegten Auftrag an einen Menschen zurückgeben. Eine späte Antwort und eine Lieferung der alten Vergabe müssen sichtbar bleiben, ohne den neuen Stand zu ändern.
- Die gleiche Folge ohne Netz in der lokalen Factory durchgehen. Ticket, Frage und Prüfstand müssen dieselben bleiben. Für den Verbund den getrennten [Versuch mit echten Konten](../issues/47-durchlauf-zwei-factories.md) auswerten.
