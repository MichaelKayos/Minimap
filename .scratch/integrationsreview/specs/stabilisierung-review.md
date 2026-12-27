# Unabhängige Freigabeprüfung nach A–C

**Prüfauftrag für eine spätere, eigenständige Sitzung. Noch nicht ausgeführt.** Erst nach der Umsetzung und der gemeinsamen Abnahme der drei Wellen beginnen. Die Prüfung erstellt ein neues Urteil zu einem bestimmten Kandidaten. Das [ursprüngliche NO-GO](release-readiness.md) bleibt als historischer Beleg erhalten.

## Übergabe und Unabhängigkeit

1. **Integrationsverantwortliche Person.** Aktuellen Stand von main und PR auflösen, tatsächlich integrierten Kandidaten mit vollständiger SHA und Eltern dokumentieren. Geänderte Dateien, Konfliktauflösungen, Builds, Betriebssysteme, Node-, Electron- und Anbieterversionen, Testbefehle, Erstläufe, Wiederholungen und bekannte Einschränkungen bereitstellen. Keine Zugangsdaten, echten Projektinhalte oder privaten Protokolle übernehmen.
2. **Prüfleitung ohne Beteiligung an der Umsetzung.** Mit frischem Kontext die ursprünglichen [Proben](pruefprotokoll.md), [Tickets](befunde.md), [Risiken](zuverlaessigkeit-und-sicherheit.md) und vereinbarten [Verhaltensregeln](stabilisierung-plan.md) lesen. Zuerst eigene erwartete Ergebnisse und Gegenfälle festhalten. Danach Änderungen, Implementierungsbericht und CI bewerten. Niemand nimmt die eigene Korrektur abschließend ab.
3. **Unabhängige Fachprüfung.** Lebenszyklus und Git, Daten und Oberflächen sowie CI und Plattformen getrennt untersuchen. Bei knappen Ressourcen nacheinander arbeiten. Vor dem Austausch jeweils Befund, Beleg, Gegenbeleg und verbleibende Unsicherheit festhalten. Echte App-Zusammenstellung mit kontrollierbaren Ports, temporären Ordnern und isolierten Profilen verwenden.
4. **Prüfleitung.** Übergänge über mehrere Änderungen hinweg erneut testen, Widersprüche anhand reproduzierbarer Fälle klären und ein gesondertes Protokoll im Reviewbereich ablegen. Keine stillen Korrekturen am geprüften Stand. Behebbare Fehler gehen mit Reproduktion an die Umsetzung zurück.

## Kandidat und Prüfumfang

- [ ] Kandidat, PR-Kopf und aktuelles main sind eindeutig belegt. Bei abweichendem Stand den Unterschied und die betroffenen Nachweise erklären. Die alte Merge-Referenz ist kein Ersatz für einen neuen Kandidaten.
- [ ] Gemeinsamen Diff und Konfliktauflösungen prüfen. Insbesondere Files-Kopf, Sidebar, Suche mit / und Ctrl/Cmd+P bzw. K, Markdown-Link mit Ctrl/Cmd+Alt+K, deutsche und englische Texte sowie Vorrang von resolved im Board.
- [ ] `npm run check` und `npm run quality:change -- --base <aktuelles-main>` auf dem gemeinsamen Stand dokumentieren. Für den Änderungsvergleich die festgehaltene tatsächliche Zielbasis verwenden. Beide Webbrowser, vollständige relevante Electron-Stufen und Pakete separat nachweisen. Nur gezielt ausgewählte grüne Tests genügen nicht.
- [ ] Je Pflichtfall den ersten Ausgang mit dem Endergebnis vergleichen. Teständerungen auf schwächere Zusicherungen, ausgelassene Wege und künstlich verbesserte Grenzwerte prüfen. Reale Auswirkungen zählen, etwa Starts, Schreibvorgänge, Wiederanbindungen und entstandene Commits.

## Fünf Freigabekriterien

| Prüfung | Unabhängig nachzustellen | Erforderlicher Beleg |
|---|---|---|
| 1 · Datenerhalt | IR-02/04/05. Letztes und verzögertes Speichern ablehnen, Studio-Ursprungstab schließen, Markdown-Quelle extern ändern. Nach Neustart eine ungewisse Übermittlung vorfinden. | Nutzereingaben bleiben rettbar, bestätigte Daten lesbar, keine alte Freigabe und kein erneuter Versand. Migration und Rücksicherung auf Kopien belegt. |
| 2 · Eigentum und Ausführung | IR-01/03/06/07/10 und R-01–03. Zweites Fenster, verzögertes Ende, neue Verknüpfung während Vorbereitung, Ordneralias, Parallelzugriff und externer Indexwechsel. | Kein verfrühter Neustart, keine überholte Ticketfassung oder Doppelvergabe. Manuelle Ausnahme nur für getrennte Aufträge im selben Checkout. Genau der bestätigte Git-Baum oder Abbruch. |
| 3 · Produktwege | IR-08/09/16. Erlaubtes und nach Vorschau widerrufenes Ziel, Prototyp mit gescheiterter Zuordnung, Rückkehr und Feldwechsel. Die [acht Nutzerwege](integration.md) mit Ersatzdaten durchgehen und tatsächliche Abbruchpunkte nennen. | Eindeutige Zuordnung, kein zweiter Prozess bei Reparatur, keine stille Umleitung. Studio 23 bleibt getrennt. Eingabe und Fokus bleiben erreichbar. |
| 4 · Engineering | IR-15, Windows-Migration, WebKit und CI-Laufzeiten. Erstfehler, Messreihen und vollständige Läufe vergleichen. | Alle erforderlichen Jobs abgeschlossen, ursprüngliche Prüftiefe und Budgets erhalten. Jeder Skip hat eine begründete Plattform- oder Umfangsgrenze. Ausgefallene Runner liefern keinen positiven Nachweis. |
| 5 · Plattformen | Gebaute Pakete starten, Projekt öffnen, Auftrag und Rückkehr mit Ersatzanbieter prüfen. Fähigkeiten, die nicht belegt sind, je Plattform abgrenzen. | Windows x64 einschließlich PTY-Helfer. macOS arm64 einschließlich Retina, Cmd-Kürzeln und Gastfokus. Linux x64 mit den vorhandenen experimentellen Wegen. Jeweils Paket, Betriebssystem und belegte Einschränkungen angeben. |

### Drei bewusst kombinierte Gegenproben

- **Autopilot während manueller Arbeit.** Ein Ticket wird ausgewählt. Während der Vorbereitung ändert sich die Fassung und eine native Session wird verknüpft. Einen manuellen Ordnerkonflikt bewusst zulassen. Der Wächter übernimmt diese Wahl nie. Nach Auflösen nur eines Hindernisses bleibt das andere wirksam.
- **Übergabe bei Prozessverlust.** Einen erlaubten Terminalwechsel vorbereiten, vor Bestätigung die Verbindung verlieren und im zweiten Fenster erneut anfordern. Bei ungeklärtem Zustand kein neuer Schreiber. Nach gesicherter Klärung genau eine Übernahme ohne doppelte Ordnerreservierung oder wiederverwendete Freigabe.
- **Wiederherstellung nach Teilerfolg.** Agent gestartet, aber Zuordnung fehlgeschlagen. Den Verknüpfungsversuch nach Rückkehr wiederholen. Gleichzeitig einen ungesendeten Reviewtext und einen Studio-Entwurf erhalten. Nur die fehlende Zuordnung wird nachgeholt. Kein erneuter Start und keine automatische Zustellung.

## Protokoll und Entscheidung

Für jeden Fall eine Zeile im späteren Bericht verwenden.

| Fall / Plattform | Kandidat und Umgebung | Soll | Ist und Anzahl der Wirkungen | Beleg / Erstlauf | Gegenprobe | Urteil und Restarbeit |
|---|---|---|---|---|---|---|
| Noch offen | — | — | — | — | — | ungeprüft |

Ergebnisse als bestanden, fehlgeschlagen, blockiert oder begründet nicht anwendbar kennzeichnen. Zu jedem offenen Punkt Schwere, verantwortlichen Bereich und konkrete Nachprüfung angeben. Frühere Befund-IDs wiederverwenden. Bei Änderungen neue SHA festhalten, betroffene Fälle einschließlich Übergängen erneut prüfen und die vollständige Abschlussprüfung auf diesem Stand belegen.

- **NO-GO** bei ungelöstem Blocker, ungeklärter Integrität, nicht sicher begrenztem Weg oder fehlendem zwingendem Nachweis.
- **CONDITIONAL GO** nur für klar abgrenzbare Restbedingungen mit Verantwortlichem, Nachweis und Zeitpunkt. Kein Verzicht auf Sicherheits- oder Datenerhaltskriterien. Bedingungen vor der jeweils betroffenen Freigabe prüfen.
- **GO** für den belegten Umfang, wenn alle fünf Kriterien erfüllt sind und das unabhängige Urteil den genauen Kandidaten nennt.

Merge und öffentliche Veröffentlichung getrennt bewerten. Vor Auslieferung gelten zusätzlich die [Paket- und Kontoprüfungen](release-readiness.md) einschließlich Upgrade, Zugänglichkeit und Studio-Plattformgrenzen. Live-Konten erfordern eine gesondert autorisierte Qualifikation. Die Prüfung löst weder Merge noch Veröffentlichung, Autopilot oder M15–M17 aus.
