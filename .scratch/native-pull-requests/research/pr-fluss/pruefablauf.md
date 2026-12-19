Method: dual-agent (A: review_c · B: audit_c)

# Prüfablauf C vor dem Redesign

**19/40**. Die dreispaltige Ansicht suggeriert eine Reihenfolge, erlaubt aber die sofortige Freigabe parallel zum Start eines Agenten oder der Checks. Der Nutzer muss selbst erkennen, was er prüfen soll. Das erschwert besonders den Wiedereinstieg nach einem Sessionwechsel. Die Verknüpfungen, sichtbare Branchrichtung, abbrechbare Merge-Vorschau und der Abschluss mit Verlauf passen zu Minimap.

| Heuristik | Wert | Nächster Punkt |
|---|---|---|
| Systemstatus | 2/4 | F1, F4 |
| Nutzersprache | 2/4 | F2 |
| Kontrolle | 2/4 | F3 |
| Konsistenz | 2/4 | F4 |
| Fehlervermeidung | 2/4 | F2, F3 |
| Wiedererkennen | 1/4 | F1, F5 |
| Effizienz | 2/4 | F6, F7 |
| Reduktion | 2/4 | F1, F5 |
| Fehlerbehebung | 3/4 | F4 |
| Hilfe | 1/4 | F2 |

## Priority Issues

- F1 · Beim Einstieg konkurrieren zwei Arten von Kommentaren, Freigabe, Agent und Checks. Wie in der geführten Prüfung den aktuellen Auftrag mit passender Aktion zeigen.
- F2 · Die Verantwortung für die Entscheidung klar dem Menschen zuweisen. Agenten können Befunde liefern.
- F3 · Vor dem simulierten Commit die konkrete Korrektur vergleichen und bestätigen lassen.
- F4 · Nach der Umstellung auf quoteCell darf der Agent denselben Fehler nicht erneut melden. Prüfergebnis an den Stand binden.
- F5 · Bei 840 × 720 beginnt das Review bei y=1007 und die Integration bei y=1631. Metadaten nachordnen.

Erstnutzer Jordan fehlt der Auftrag. Sam erreicht nach dem Agentenergebnis erst nach fünf Tab-Schritten die offene Diskussion. Wer zwischen parallelen Sessions wechselt, sieht im selben PR einen zugleich behobenen und offenen Befund. Zwei Detektorhinweise zum Markentext waren durch den berechneten Farbwert widerlegt.

## Leitfragen

Soll der Nutzer eine geführte Entscheidung oder eine aufklappbare Übersicht sehen? Was folgt nach der menschlichen Freigabe?

## All Findings

| ID | P | H | Where | What | Fix |
|---|---|---|---|---|---|
| F1 | P1 | 1 | Einstieg | Prüfauftrag fehlt | Konkrete Aufgabe und Fortschritt |
| F2 | P1 | 2 | Review | Rollen unklar | Entscheidung und Unterstützung trennen |
| F3 | P1 | 3 | Befund | Commit ohne Vergleich | Korrektur vorab zeigen |
| F4 | P1 | 4 | Nachprüfung | Behobener Befund erscheint erneut | Prüfstand beachten |
| F5 | P1 | 6 | Schmale Fenster | Metadaten vor der Aufgabe | Aufgabe zuerst |
| F6 | P2 | 7 | Blockade | Überflüssiger Sprung | Direkt am Befund handeln |
| F7 | P2 | 7 | Fokus | Rücksprung zum Titel | Ergebnis fokussieren |

## Redesign und Nachprüfung

Der Nutzer wünscht eine Mischung aus Führung und aufklappbarer Übersicht. A bleibt der Einstieg. Im [Clickdummy](../../prototype/pr-fluss/clickdummy.html) führt „Geführt prüfen“ aus der Liste direkt zum Beispiel. Im Menü „Prototyp“ bleibt C separat wählbar.

Die drei Prüfschritte heißen „Änderung“, „Lokale Checks“ und „Freigabe“. Der aktuelle Schritt zeigt die Aufgabe und die nächste Aktion. Die übrigen Schritte können unabhängig vom Fortschritt eingesehen werden. Der Merge folgt nach der Freigabe mit einer eigenen Vorschau und Bestätigung.

- **F1, F2, F5** · Der Aufbau folgt dem [geführten Prüffluss](../../../verified-delivery/prototype/prueffluss/clickdummy.html). Im Beispiel werden zwei erwartete und drei tatsächlich exportierte Spalten als Tabellenzellen verglichen. Code, Diskussion und Verknüpfungen sind bei Bedarf zugänglich.
- **F3, F4, F6** · Der Nutzer kann die Korrektur selbst anfordern oder einen Agenten hinzuziehen. Die Vorschau zeigt vorher und nachher. Abbrechen erhält den Befund. Ein neuer Commit entwertet die bisherigen Checks. Eine Wiederprüfung meldet die korrigierte Kommatrennung nicht erneut.
- **F7** · Nach dem Agentenergebnis erhält die aktuelle Prüffrage den Fokus. Die Vorschau eines anderen Schritts lässt die Auswahl bestehen.

Die zweite Sichtprüfung deckte drei weitere Probleme auf. Die Detailseite darf die offene CSV-Korrektur nicht umgehen. Neutrale Kommentare blockieren standardmäßig keinen Merge. Eine ausdrücklich angeforderte Änderung blockiert ihn dagegen. Der Status der erneuten Prüfung steht konsistent in Kopf und Schritt.

In Chromium wurden die drei Varianten bei sieben Breiten von 320 bis 1440 Pixeln geprüft. Durchgespielt wurden die manuelle Korrektur, Agentenprüfung und erneute Prüfung, weitere Nacharbeit, Abbruch des Merge-Dialogs, ein Draft nach simuliertem Speicherfehler und der Folge-PR mit Rebase. Der Prototyp nutzt Beispieldaten im Arbeitsspeicher. Checks, Agenten und Git-Aktionen sind simuliert. Die Bewertung 19/40 gilt für C vor dem Redesign. Die frühere Gesamtwertung 22/40 hatte einen anderen Umfang.
