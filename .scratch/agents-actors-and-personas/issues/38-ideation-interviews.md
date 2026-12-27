---
stage: verify
---

# 38: Direkt im Ideation-Chat beginnen und ein Interview lokal fortsetzen

**What to build:** Mit der ersten gesendeten Nachricht startet das Interview. Die Person kann den Feature-Entwurf parallel bearbeiten und ihr Gespräch im selben Projekt nach einem Neustart fortsetzen.

**Type:** task

**Status:** ready-for-agent

Plan: [I1, I2, I3, I6, I7, I10–I14](../spec.md) · [Grenze zum Feature](../specs/ideation-interview.md) · [Startseite](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#ideas)

Dieser erste Schnitt endet bei der prüfbaren Definition vor dem Research-Start. App-Daten pro Fensterumgebung verwenden. Für Antworten den bestehenden schreibgeschützten Modellzugang mit expliziter Freigabe und eindeutiger Reservierung nutzen. Kein Schreibzugriff auf bestehende Sessions. Die bestehende Studio-Aktion aus Ticket 28 bleibt verfügbar.

**Früher:** `design-studio/38`

## Abnahmekriterien

- [x] Die erste Nachricht liegt vor dem Modellaufruf lokal vor. Nach einer Freigabe sendet dieses Interview Folgeantworten direkt an denselben Anbieter. Ablehnen verhindert den Aufruf, ein anderes Interview oder ein anderer Anbieter übernimmt die Freigabe nicht.
- [x] Die Auswahl enthält Alex, Robin und Sam. Die Eigeninitiative wird je Actor gespeichert. Eigene Vorlagen gehören zu einer späteren Runde.
- [x] Die Ideation-Seite öffnet den Chat mit Eingabefokus. Die Aktion „Idee ausarbeiten“ im Feature Backlog und die globale Aktion öffnen denselben Einstieg. Ein leerer Aufruf und Leerzeichen hinterlassen keine Session.
- [x] Der Chat übernimmt das Projekt ohne Projektwahl, Zusatzbeschriftung oder Trennlinie unter der Eingabe. Über den Chevron am Namen lässt sich der Actor per Maus und Tastatur wechseln. Der Projektstandard bleibt nach Neustart erhalten. Fortgesetzte Gespräche behalten ihren bisherigen Actor.
- [x] Das erste Senden erzeugt genau eine lokale Unterhaltung mit bearbeitbarem Entwurf. Der Actor stellt je Antwort eine Frage. Der Verlauf und die bearbeitbare Definition mit Problem, Zielgruppe, gewünschtem Ergebnis, Annahmen und offenen Fragen sind gleichzeitig zugänglich.
- [x] Die erste Nachricht steht am Anfang des Gesprächs. Die Hypothese bleibt im Chat. Mehrere Richtungen lassen sich kombinieren, abwählen, frei ändern und gemeinsam senden. Eine eigene Antwort ohne Auswahl ist möglich. Die Rückfrage nimmt die Antwort auf.
- [x] Der parallele Entwurf zeigt nur bearbeitete Abschnitte und hebt die letzte Ergänzung kurz hervor. Die Person kann einen Abschnitt selbst hinzufügen. Bereits ausgefüllte Themen werden übersprungen.
- [x] Nach einer inhaltlichen Änderung bietet der Actor am Abschnitt eine optionale Vertiefung an. Eine laufende Frage bleibt wortgetreu erhalten. Bei begonnener Antwort startet die gewählte Vertiefung erst nach dem Senden. Die Vormerkung ist aufhebbar.
- [x] Die Antwort auf die Vertiefung führt zu einem bearbeitbaren Vorschlag am passenden Abschnitt. Nur die ausdrückliche Übernahme ergänzt die Definition. Verwerfen erhält das Gespräch. Auch nach dem Neustart bleiben offene Vorschläge und zwischenzeitliche eigene Änderungen erhalten.
- [x] Die Eigeninitiative ist pro Actor unabhängig vom Whiteboard einstellbar. Auf Nachfrage, automatische Hinweise und Hinweise mit ausgearbeiteten Alternativen bleiben auch nach Neustart unterscheidbar. Keine Stufe wechselt ungefragt das Gesprächsthema oder ändert die Definition.
- [x] Ein möglicher Zielkonflikt, eine fehlende Perspektive und eine alternative Lösung lassen sich am Entwurf prüfen, ausblenden oder bewusst im Interview vertiefen. Die höchste Stufe benennt Vor- und Nachteile.
- [x] Anmerkungen und Vorschläge im Entwurf sind zunächst eingeklappt. Ausgeblendete Anmerkungen sind pro Interview mit Anzahl und Inhalt auch nach Neustart auffindbar und wieder einblendbar. „Abschnitt ergänzen“ bietet fehlende Abschnitte per Tastatur und Maus an und öffnet einen Dialog. Titel und Abschnittsüberschriften öffnen denselben Editor. Nur bestätigte Änderungen gelangen in die Leseansicht. Die angefangene Chatantwort bleibt erhalten.
- [x] Manuelle Korrekturen verändern den Chatverlauf nicht. Ein verspäteter Vorschlag überschreibt kein inzwischen manuell geändertes Feld. Bei abgewiesenem oder fehlgeschlagenem Modellaufruf bleibt die Nachricht für einen erneuten Versuch erhalten.
- [x] „Interview fortsetzen“ stellt nach dem Neustart Verlauf, bearbeiteten Entwurf und noch nicht gesendete Antwort wieder her. Mehrere Gespräche und Projektordner bleiben getrennt. Auch ein verspätetes Ergebnis wechselt nicht das Ziel.
- [x] Vor dem ausdrücklichen Research-Start gibt es keine neue Feature-Datei, keinen Research-Auftrag und keinen Clickdummy. Eine nicht gesendete Antwort fehlt in der Definition und in Modellaufrufen.
- [x] Hover, Fokus und Mausklick verändern die Chat-Eingabe optisch nicht. Der Textcursor bleibt sichtbar. Senden per Tastatur, Zeilenumbruch und Tastaturbedienung der Aktionen sind möglich.
- [x] Deutsche und englische Katalogtexte, Tests der lokalen Ablage und Komponententests sowie ein Electron-Test mit Ersatzanbieter belegen den Einstieg und das Wiederaufnehmen nach Neustart.

## Comments

15.12.2026 · Übergabe an den Autopilot nach der Ideation-Runde. Technische Basis ist der bestehende Projektstand mit Ticket 28. Übernahme in die Feature Research und Ausführung von `ui-clickdummy` sind eigene Arbeitsschritte.

15.12.2026 · Ideation bis zur geprüften Definition im gemeinsamen Clickdummy bei `26a385c82` freigegeben. Die Modalbearbeitung, die zweizeiligen Anmerkungen und I11–I14 sind Teil der Umsetzung. Der eigentliche Research-Start bleibt eine eigene Übergabe.

15.12.2026 · `188bcc6cc`, `ea7c923ab`, `cb2b732cd`, `a82907471`, `e53b9bd9a`, `8f29012ca`, `d9102e721`, `b5a34919e`, `eead9109d`. Der erste Schnellcheck meldete `StudioInterview.test.ts(78,28): error TS2550: Property withResolvers does not exist on type PromiseConstructor`. Nach der Korrektur bestand der integrierte Schnellcheck ohne offene Änderungen. · gebaut in Welle 1, Prüfung am Ende.

15.12.2026 · `ebbc60160`, `e005460b7` und `ac6e74fba` ergänzen die Interviewliste, die Korrektur abgewiesener Beiträge und den Schutz bereits bearbeiteter Felder. `3c4d4b0f4` integriert das Ribbon aus PR #65. `10892f05e` verhindert horizontalen Überlauf am Einstieg. In Electron bei 1030 und 1280 Pixeln geprüft, inklusive Dialog und Interview nach Neustart. `7f3efc147` teilt die Antwortlogik des Ersatzanbieters nach dem CI-Befund `tests/fakes/studio-idea.ts:4 studioDecision`. 512 Eingabekombinationen verhielten sich identisch. Nur mit Ersatzanbieter geprüft.

Gesamtprüfung nach der Integration von PR #65. `npm run quality:change -- --base 6c1711875` bestand mit geschätzten CRAP-Werten. `npm run check` scheiterte lokal im Testschritt.

```text
MainPages.test.ts:44:3 TestTimeoutError: Test timed out in 5000ms.
SidePanel.heading.test.ts:84 AssertionError: expected [ DOMWrapper… ] to have a length of 1 but got 2
Tests  2 failed | 13800 passed | 40 skipped
```

`621f3e2b6` korrigiert die Überschriftenhierarchie. Beide Panel-Suiten bestanden mit 37 Tests. Die [Windows-CI](https://github.com/MichaelKayos/Minimap/actions/runs/49490372920/job/152355531844) bestand mit 13 825 Tests und scheiterte bei `npm run quality` an `studioDecision` (anschließend vereinfacht) und der bestehenden Duplizierung `dup:83adb8af` in GitDiffPane.vue:35–39 und GitRemoteBranchesPane.vue:36–41. Die Git-Ansichten bleiben unverändert. Ohne grünen Gesamtcheck bleiben die Kriterien offen und das Ticket in Umsetzung.

15.12.2026 · Nachprüfung auf `c680dfdef` bestanden. `npm run check` mit 13 802 bestandenen und 40 übersprungenen Tests, Build, Einstiegslimit und Qualität grün. `npm run quality:change -- --base 6c1711875` mit gemessener Abdeckung ohne blockierenden Befund. Die bekannte Duplizierung der Git-Ansichten ist ein Hinweis. Der frühere Timeout in MainPages.test.ts:44 war auch auf der Basis reproduzierbar und blieb im letzten Gesamtcheck aus.

Alle zehn Studio-Fälle 71–79 mit Ersatzanbieter bestanden. Die lokale Electron-Gesamtstufe hatte 256 bestandene Fälle, einen übersprungenen und zwei Fehler außerhalb des Studios. 32b und 40 fanden „Projektübergabe“ nach vorherigen Suchtests nicht. Beide Fehler traten auch auf unverändertem `main` bei `6c1711875` auf. Im gezielten Durchlauf bestanden alle 14 Fälle einschließlich Suche und Inbox. Prüfweg 74 mit Anbieterfreigabe, Neustart und Dialog. Bitte die Gesprächsqualität mit einem selbst gewählten Anbieter gesondert beurteilen. Die Anbindung der Feature Research folgt separat.
