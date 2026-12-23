# Vom Entwurf zur überprüfbaren Änderung

Architekturentwurf vom 21. Dezember 2026 · [ECS-Bibliothek und visueller Editor](ecs.md)

**Ziel.** Im Studio entwickeln Menschen mit Agenten ein digitales Produkt in kleinen, prüfbaren Schritten. Auch Wochen später kann jemand am sichtbaren Verhalten anfangen und die Entscheidung, den freigegebenen Entwurf, die Umsetzung und die noch offene Prüfung finden. Die gleichen Werkzeuge sollen beim Entwickeln von Minimap selbst helfen.

**Produktziel.** Das Studio bildet ein lebendes Produktmodell ab und dient als interaktive Dokumentation. Jede Aussage über das Produkt lässt sich auf ihre Quelle, ihren Geltungsbereich und den zuletzt geprüften Stand zurückführen.

**Vorschlag.** Das Studio öffnet mit „Was hat sich seit meiner letzten Prüfung geändert?“. Wer eine Idee ausarbeiten will, startet daneben mit einem gewünschten Ergebnis. Die ECS-Bibliothek bleibt ein eigener Bereich. Sie wird beim Arbeiten über „Wie funktioniert das?“ und „Als Vorlage verwenden“ erreichbar. Wer ein Feature entwirft, muss dafür keine ECS-Begriffe lernen.

## Ein konkreter Durchlauf

Mira entwickelt einen Editor. Beim Verlassen einer geänderten Datei sollen Nutzer ihre Arbeit behalten können. Jan prüft die Umsetzung später auf einem anderen Rechner. Die Namen, Kennungen und Ergebnisse im Beispiel sind erfunden.

| Schritt | Gemeinsame Arbeit | Sichtbares Ergebnis |
| --- | --- | --- |
| 1 · Ziel klären | Mira markiert am Whiteboard zwei Rückmeldungen. Der Agent schlägt als Deliverable den Ablauf „Geänderte Datei verlassen“ vor und zeigt seine Quellen. Mira wählt den Umfang. | Ziel, Ausschlüsse und die Frage „Was passiert, wenn Speichern scheitert?“ |
| 2 · Varianten erleben | Eine Studio-Methode führt durch Normalfall, Abbruch und Fehler. Ein Agent erstellt den klickbaren Entwurf. Ein zweiter prüft die Fehlerpfade am selben Stand. | Zwei Varianten am Board. Jeder Vorschlag nennt Autor, betroffenen Schritt und Ausgangsfassung. |
| 3 · Entscheiden | Mira wählt „Bei Schreibfehler im Editor bleiben“. Der Agent zeigt die Änderung am Flow und schlägt eine prüfbare Erwartung vor. | Entscheidung D1, Schritt S3 und Kriterium K2 haben stabile Kennungen. Das Board zeigt dieselben Objekte wie der Prototyp. |
| 4 · Abnehmen | Mira prüft die drei Pfade und nimmt die Fassung ab. Die Ableitung schlägt getrennte Umsetzungstickets für Navigation und Fehleranzeige vor. | Eine fixierte Grundlage je Ticket mit den relevanten Schritten, Kriterien und erwarteten Nachweisen. |
| 5 · Umsetzen | Der Autopilot übernimmt bereite Tickets nach den geltenden Regeln. Der Agent meldet den umgesetzten Stand und ordnet Prüfergebnisse zu. | Jan sieht, welches Verhalten sich geändert hat, und öffnet bei Bedarf PR, Diff oder Testlauf. |
| 6 · Prüfen | Jan spielt S3 nach. Der automatisierte Test bestätigt den erhaltenen Text. Die Fehlermeldung verdeckt aber den Fokus. Jan markiert die Stelle. | K2 bleibt zur Prüfung. Die Rückmeldung hängt an S3 und dem geprüften Stand. Die nächste Runde beginnt dort. |

Der Agent bündelt Fragen vor der Abnahme. Bereits entschiedene Punkte zeigt er mit Quelle. Bei einer offenen Produktentscheidung legt er Varianten mit sichtbaren Folgen vor. Ein technisches Detail innerhalb des vereinbarten Spielraums darf der Autopilot selbst entscheiden und im Ergebnis festhalten.

## Von der Übersicht bis zur Begründung

Jede Ebene hat einen Einstieg und einen Rückweg. Der Wechsel erhält Auswahl, Vergleichsstand und Filter. Eine Karte auf zwei Boards zählt einmal. Ein eingeblendeter Zusammenhang zeigt nur direkte Nachbarn. Weitere Beziehungen öffnet der Nutzer bei Bedarf.

| Ebene | Was sehe ich? | Wohin führt der nächste Klick? |
| --- | --- | --- |
| Projekt | Seit meiner letzten Prüfung stehen zwei Änderungen zur Prüfung und eine Entscheidung aus. | Zum betroffenen Produktbereich oder direkt zur ältesten offenen Frage |
| Produkt | Im Editor sind „Öffnen“ und „Speichern“ geprüft. „Verlassen“ hat einen offenen Fehlerpfad. | Zum Flow mit markiertem Pfad |
| Feature | Entwurf und umgesetzte Fassung nebeneinander, mit den Änderungen seit der letzten Prüfung | Zum betroffenen Schritt und seiner Entscheidung |
| Schritt | Erwartung, beobachtetes Verhalten, Rückmeldungen und fehlende Nachweise | Zum genauen Testfall, Bild, Diff oder zur erneuten Ausführung |
| Technik | Ticket, Lauf, Code-Stand, beteiligte Systeme und Paketversionen, soweit zugeordnet | Zur Quelle oder zur tatsächlich verwendeten Regel im Studio |

Für externe Produkte braucht der Weg vom Bildschirm in den Code eine belegte Zuordnung, etwa eine stabile Markierung am Prototyp und einen Test, der denselben Schritt referenziert. Fehlt sie, zeigt das Studio „Zuordnung fehlt“. Agentenvorschläge bleiben bis zur Bestätigung als Vorschläge erkennbar. Für Minimap selbst kann die Laufzeit zusätzlich die aktive ECS-Definition nennen.

### Was sehe ich nach zwei Wochen Abwesenheit?

Beispiel für die Startansicht. Die Zählung bezieht sich auf eindeutige Prüfpunkte, gruppiert nach Produktverhalten. Ein Ereignisprotokoll ist über die Details erreichbar.

| Seit meiner letzten Prüfung | Warum steht das hier? | Nächste Aktion |
| --- | --- | --- |
| Entscheidung offen · 1 | Beim gleichzeitigen Schließen mehrerer Dateien fehlt eine Regel. Zwei Tickets hängen davon ab. | Varianten vergleichen |
| Zur Prüfung · 2 | Beim Verlassen wurden Abbruch und Schreibfehler geändert. Ein Test bezieht sich noch auf den vorherigen Commit. | Geänderte Pfade abspielen |
| Grundlage geändert · 1 | Eine neue Designfassung ändert den Dialog. Die laufende Umsetzung folgt weiter der Abnahme vom Montag. | Fassungen vergleichen |

„Gesehen“ ist persönlich. „Geprüft“ gehört zu einer Person, einem Kriterium und einem konkreten Stand. „Abgenommen“ bezeichnet die bewusste Freigabe des Deliverables. „Gemergt“ ist ein Git-Befund. Keiner dieser Einträge erledigt automatisch die anderen. Der persönliche Vergleichspunkt rückt nur durch eine bewusste Aktion vor. Offene Punkte bleiben auch danach sichtbar.

## Welche Verbindungen müssen erhalten bleiben?

```mermaid
flowchart LR
  W[Whiteboard-Platzierung] -->|verweist auf| S[Flow-Schritt S3]
  D[Entscheidung D1] -->|begründet| S
  A[Abgenommene Fassung] -->|enthält| S
  T[Umsetzungsticket] -->|Grundlage| A
  T -->|erfüllt| K[Kriterium K2]
  K -->|prüft Verhalten an| S
  L[Autopilot-Lauf] -->|bearbeitet| T
  L -->|liefert| C[Code-Stand]
  N[Nachweis] -->|gilt für| C
  N -->|belegt| K
  R[Review] -->|bewertet| N
  R -->|Rückmeldung an| S
```

Diese Beziehungen sind der gemeinsame Kern der Ansichten. Ein ECS-System kann offene Prüfungen ableiten, ein anderes die betroffenen Pfade einfärben und beschriften. Das Fachmodul bleibt jeweils für die Gültigkeit seiner Daten zuständig.

| Daten | Führende Quelle im Vorschlag | Aufgabe der ECS-Sicht |
| --- | --- | --- |
| Deliverable, Ticket, Spalte, Grundlage | Tracker und Studio nach #163 | Vom Ergebnis zu allen abhängigen Arbeiten navigieren |
| Entwurf, Entscheidung, fixierte Fassung | Studio-Artefakte und Abnahmekopien | Aktuell, abgenommen und umgesetzt vergleichen |
| Layout und Auswahl | Whiteboard und lokales Profil | Mehrere Darstellungen derselben Quelle ermöglichen |
| Lauf, Änderung, Test | Laufprotokoll, Git und Prüfergebnis | Belege dem richtigen Stand zuordnen |
| Review und offene Frage | Dauerhafter Prüfvermerk bzw. Ticketkommentar | Persönlichen Überblick und gemeinsame Prüfliste ableiten |

**Die entscheidende Lücke bei wiederholter Abnahme.** Die Zeile „Grundlage“ aus #163 verweist auf das Deliverable. Wird es erneut abgenommen, muss das alte Ticket weiterhin die damalige Zusammenstellung öffnen. Vorschlag für die Abstimmung mit #163 ist eine zusätzliche unveränderliche Abnahmekennung. Sie bündelt Artefaktpfade, Inhaltsstände und Kriterien. Eine zweite Abnahme erzeugt eine weitere Fassung. Frühere Kopien bleiben erreichbar.

**Nachweise altern gezielt.** Für K2 hält der Prüfvermerk die Kriterienfassung, die Abnahmekennung, den geprüften Code-Stand, die Prüfumgebung, das Ergebnis und den Fundort fest. Ein neuer Commit lässt den alten Nachweis als historischen Befund stehen. Für den neuen Stand zeigt das Studio „Erneut prüfen“, bis ein aktueller Nachweis oder eine begründete Übernahme vorliegt. Eine bloß verschobene Whiteboard-Karte ändert keine fachliche Fassung. Bei unbekannter Auswirkung bleibt die Unsicherheit sichtbar.

## Wie das Produktmodell aktuell bleibt

Jan öffnet „Datei verlassen“ und wählt die ausgelieferte Version. Das Studio zeigt den dazugehörigen Ablauf, lässt ihn den Fehlerfall nachspielen und öffnet auf Wunsch die letzte Prüfung. Ein Wechsel zu „In Entwicklung“ blendet die Unterschiede ein. Der neue Entwurf ist bereits abgenommen, im ausgelieferten Produkt gilt noch die vorige Fassung. Beide Aussagen können gleichzeitig stimmen.

### Drei Fragen an jede Aussage

| Frage | Beispiel für „Beim Schreibfehler bleibt der Text erhalten“ | Maßgebliche Quelle |
| --- | --- | --- |
| Was soll gelten? | Mira hat diese Erwartung für S3 abgenommen. | Kriterium K2 und Entscheidung D1 der Abnahme A1 |
| Was ist enthalten? | Der gewählte Build enthält die Änderung aus dem Umsetzungsticket. | Zuordnung von Build zu Code-Stand und wirksamer Konfiguration einschließlich Paketvarianten |
| Was wurde beobachtet? | Der Fehlertest hat den unveränderten Text unter Windows bestätigt. Der Fokus wurde noch nicht geprüft. | Prüfergebnis mit Stand, Umgebung und konkreter Beobachtung |

Die Dokumentation setzt diese Angaben aus den Quellen zusammen. Ein erzeugter Erklärungstext nennt seine Bezüge und wird bei Änderungen als prüfbedürftig markiert. Der Agent kann eine überarbeitete Erklärung als Vergleich anbieten. Eine aus dem Code erschlossene Absicht darf keine abgenommene Entscheidung überschreiben. Ein Clickdummy zeigt den Entwurf. Nur ein Nachweis am tatsächlichen Produkt belegt dessen Verhalten.

### Abgleichen, auch wenn Minimap geschlossen war

1. **Stand wählen.** Die Ansicht nennt Projekt, Branch oder Release, Code-Stand, lokale Änderungen, wirksame Konfiguration und Zeitpunkt des letzten erfolgreichen Abgleichs. Ohne Zuordnung zum ausgelieferten Build bleibt dessen Stand unbekannt. Persönliche Varianten sind als solche sichtbar.
2. **Änderung erkennen.** Ereignisse aus #288 stoßen das erneute Lesen der betroffenen Quellen an. Beim Öffnen, nach Branchwechsel, Wiederverbindung oder einer Lücke vergleicht das Studio die verfügbaren Quellen mit dem letzten vollständig gelesenen Stand. Vor Abnahme und Übergabe wird der relevante Ausschnitt erneut geprüft. Bei fehlender Vergleichsbasis wird die Sicht aus den verfügbaren Quellen neu aufgebaut.
3. **Auswirkungen eingrenzen.** Stabile Verweise führen von geänderten Dateien, Entscheidungen, Komponenten und Tests zu abhängigen Schritten und Kriterien. Das Studio zeigt den Weg, etwa „Fehlerdialog geändert → S3 → Fokus erneut prüfen“. Ein Abgleich umfasst auch Änderungen außerhalb des Autopiloten. Unzugeordnete Änderungen erscheinen gesammelt mit „Auswirkung unbekannt“. Der Agent schlägt Verbindungen vor. Eine leere Trefferliste belegt keine Folgenlosigkeit.
4. **Prüfen und erklären.** Eindeutige Fakten wie der aktuelle Commit werden direkt aktualisiert. Für betroffene Kriterien werden die vereinbarten Prüfungen im freigegebenen Rahmen ausgeführt oder vorgemerkt. Ein unveränderter Nachweis darf nur mit dokumentierter Begründung übernommen werden. Widersprüche zwischen Erwartung und Beobachtung bleiben sichtbar, bis Verhalten oder Anforderung bewusst geändert und erneut geprüft wurden.
5. **Ergebnis zuordnen.** Jeder Lauf prüft einen festgehaltenen Stand. Ändert sich das Produkt währenddessen, bleibt das Ergebnis beim alten Stand. Erst ein vollständig erfolgreicher Abgleich verschiebt den Vergleichspunkt der betreffenden Quelle. Ein Ausfall lässt den letzten bekannten Stand mit Hinweis stehen. Der persönliche Lesestand bleibt davon unabhängig.

### Was das Studio anzeigen darf

Das Studio zeigt den Zustand der Quellen getrennt vom Ergebnis der Prüfung. Die Anzeige nennt jeweils Grund und nächsten Schritt.

| Abgleich | Bedeutung |
| --- | --- |
| Abgeglichen | Die benötigten Quellen stimmen mit dem angezeigten Stand überein. Das sagt noch nichts über die Erfüllung der Kriterien. |
| Änderung erkannt | Mindestens eine Grundlage hat sich geändert. Betroffene Stellen und Vergleich öffnen. |
| Stand unbekannt | Eine Quelle fehlt, ist offline oder lässt sich keinem Stand zuordnen. Letzten bekannten Stand und Lücke zeigen. |

Für jedes Kriterium steht daneben „Bestätigt“, „Erneut prüfen“, „Widerspruch“ oder „Nachweis fehlt“. Auf höheren Ebenen zählt die Ansicht eindeutige Kriterien und nennt offene Zuordnungen gesondert. Beispiel „8 von 10 bestätigt · 1 Widerspruch · 1 Nachweis fehlt · 2 Änderungen ohne Zuordnung“. Eine vollständig grüne Projektanzeige wäre hier falsch. Die Abdeckung bezieht sich immer auf die erfassten Kriterien. Noch unbekanntes Produktverhalten kann das Studio nicht ausschließen.

### Bestehende Projekte erschließen

Minimap soll ein vorhandenes Projekt agentisch erschließen können. Der [erste rekonstruierte Ausschnitt von Minimap](minimap-bestand.html) zeigt, wie das Studio Markierungen nach einer Seitenänderung wiederfindet. Die Seite ist eine lokale, interaktive Momentaufnahme. Sie illustriert die Detailansicht im Studio. Die tatsächliche Projektkarte bleibt der Einstieg.

**Anschluss an [PR #268](https://github.com/MichaelKayos/Minimap/pull/268) · 2058a44.** Der offene Entwurf enthält die Projektkarte als Clickdummy mit Spezifikation und Umsetzungstickets. Die Entscheidungen 2, 5, 9–11, 16, 17 und 25 bestimmen die Aufteilung für diesen Vorschlag.

| Ort | Vorhandener Entwurf | Ergänzung für das Produktmodell |
| --- | --- | --- |
| Projektkarte · Weit | Ideen und Features mit Zahlen | Am Feature auf offene Verhaltensprüfungen hinweisen. Ein Hinweis führt zu den betroffenen Schritten. |
| Projektkarte · Nah | Feature, Ticket, Session, Worktree und PR | In den Details des Tickets die zugeordneten Produktabläufe und ihre Herkunft anbieten. Keine zusätzlichen Spalten. |
| Liste | Dieselbe Auswahl wie auf der Karte | Dieselben Hinweise und Ziele per Tastatur erreichen. |
| Studio | Entwürfe unter der Produktidee | „Produktverhalten öffnen“ führt zum konkreten Schritt, seinen Quellen und Nachweisen. Zurück stellt Auswahl und Zoom wieder her. |

Die Karte bleibt lesend. Bestätigung, Korrektur und Freigabe erfolgen im Studio. Der erste Aufbau liest die vorhandenen Beziehungen der Projektkarte. Fachliche Bezüge ergänzen sie über die Kennungen von Feature und Ticket. Ableitbare Kanten bleiben ableitbar. Nur eigenständige Festlegungen wie eine bestätigte fachliche Zuordnung werden an der zuständigen Quelle gespeichert. Die Karte und das Studio reagieren über den bestehenden Ereigniskatalog. Das Diagramm oben beschreibt Beziehungen, keine zweite zu pflegende Karte.

**Ablauf der Erstanalyse**

1. **Bestand feststellen.** Der Agent erfasst für einen gewählten Stand die freigegebenen Projektquellen, Einstiegspunkte, Tests und Dokumentation. Er nennt ausgelassene Bereiche. Ein fremdes Projekt ohne Minimap-Tickets lässt sich über einen belegten Nutzerablauf öffnen. Erfundenen Ideen, Sessions oder PRs gibt er keinen Platz in der Projektkarte.
2. **Vom Verhalten aus lesen.** Ein Agent verbindet Nutzerhandlung, sichtbares Ergebnis und Sonderfälle mit konkreten Fundstellen. Ein zweiter Prüfschritt sucht Gegenbeispiele und Widersprüche. Aus Dateinamen allein entsteht keine fachliche Zusage.
3. **Herkunft trennen.** „Dokumentiert“, „im Code gefunden“, „im Test beobachtet“ und „vom Agenten vermutet“ beantworten verschiedene Fragen. Zu jeder Aussage gehören Stand und Fundstelle. Tests werden erst nach einem erfolgreichen Lauf als Nachweis geführt. Auch dann bleibt der Umfang benannt.
4. **Gezielt bestätigen.** Im Studio erscheinen zuerst widersprüchliche oder folgenreiche Annahmen. Der Nutzer kann Beziehungen bestätigen, korrigieren oder verwerfen. Ein verworfener Vorschlag kehrt nur mit neuer Grundlage zurück. Bestätigtes Ist-Verhalten wird erst durch eine eigene Entscheidung zum Soll.
5. **Weiterpflegen.** Der nächste Abgleich untersucht die geänderten Quellen und ihre Abhängigkeiten. Wird eine frühere Quelle verschoben oder entfernt, bleibt die alte Fundstelle für den damaligen Stand erhalten. Der neue Stand zeigt die Lücke. Ein vorbereitetes Umsetzungsticket verweist auf die abgenommene Fassung, niemals auf eine unbestätigte Rekonstruktion als verbindliche Vorgabe.

**Erkenntnis aus Minimap.** Die Funktion `decide` allein erklärt die Anzeige nicht. Eine bestätigte Zuordnung kann die Punktentscheidung umgehen. Zwei automatische Treffer derselben Rückmeldung auf dasselbe Element werden anschließend mehrdeutig. Ein verborgenes Ziel kann zugeordnet sein, ohne einen sichtbaren Marker zu erhalten. Eine brauchbare Rekonstruktion verfolgt deshalb den Weg bis zur Anzeige und benennt die Grenzen ihrer Belege.

### Pflege als Teil jeder Umsetzung

Beim Abschluss eines Umsetzungstickets liefert der Agent je betroffenem Schritt die Änderung, den Nachweis und gegebenenfalls einen Vorschlag für die Dokumentation. Bei rein technischer Arbeit begründet er, weshalb das dokumentierte Verhalten gleich bleibt. Die Review-Ansicht vergleicht diese Angaben mit dem tatsächlichen Diff. Fehlende Zuordnungen bleiben sichtbar. Die Projektprüfungen und die menschliche Abnahme behalten ihre eigene Bedeutung.

Für bestehende Produkte beginnt die Erfassung bei einem wichtigen Ablauf. Aus vorhandenen Tests, Dokumenten und Code entsteht ein erster Vorschlag mit Quellen. Unbestätigte Teile bleiben markiert. Mit jedem weiteren Feature wächst der abgedeckte Ausschnitt. Die Prüfliste bündelt gemeinsam verursachte Änderungen, damit eine geänderte Komponente mit vielen Verwendungen keine Flut identischer Rückfragen auslöst.

### Gegenproben für den ersten Versuch

- Während Minimap geschlossen ist, ändert jemand den Fehlerdialog außerhalb des Autopiloten. Beim nächsten Öffnen erscheint S3 zur Prüfung oder die Änderung als ungeklärt.
- Ein Test für Stand B trifft nach einem Wechsel zu C ein. Nur B erhält den Nachweis. Beim Zurückwechseln zu B bleibt er auffindbar.
- Der Nutzer ist offline. Die lokale Arbeitskopie ist abgeglichen, der letzte bekannte Remote-Stand bleibt als solcher gekennzeichnet.
- Eine Karte wird verschoben, danach eine aktive ECS-Regel ausgetauscht. Nur der Regelwechsel berührt die betroffenen Verhaltensprüfungen.
- Alle bekannten Tests bestehen, aber eine geänderte Datei hat keinen Bezug zum Modell. Die offene Zuordnung bleibt auf Projektebene sichtbar.

## Übergabe an den Autopiloten

„Umsetzung ableiten“ erzeugt zuerst einen prüfbaren Vorschlag. Das Studio zeigt je Ticket, was ein anderer Rechner allein aus dem freigegebenen Projektstand rekonstruieren kann. Eine lokale Session, ein privates Board oder ein offenes Studiofenster darf keine versteckte Voraussetzung sein.

| Prüfung vor Übergabe | Beispiel für S3 |
| --- | --- |
| Ziel, Grenzen und Grundlage | Datei bei Schreibfehler offen halten. Kein automatischer Wiederholungsversuch. Abnahme A1, Schritt S3, Entscheidung D1. |
| Beobachtbares Ergebnis | Bei fehlgeschlagenem Speichern bleiben Inhalt und Fokus erhalten. Eine verständliche Fehlermeldung ist sichtbar. |
| Nachweis je Kriterium | Test mit simuliertem Schreibfehler für den Inhalt. Interaktive Prüfung für Fokus und Lesbarkeit, zuständige Person Jan. |
| Arbeitsfähigkeit | Abhängigkeiten, benötigte Paketfassungen, Quelldateien und Prüfweg sind auf dem Zielrechner verfügbar. Lokale Berechtigungen prüft der ausführende Rechner. |
| Entscheidungsspielraum | Die Implementierung darf vorhandene Fehleranzeigen verwenden. Datenverlust oder eine Änderung des vereinbarten Verhaltens erfordern Rückfrage. |

Fehlt eine wesentliche Entscheidung, zeigt das Studio die betroffene Stelle vor der Übergabe. Unabhängige Tickets bleiben ausführbar. Eine erst im Lauf erkennbare Lücke führt zu „Frage offen“ mit Rückweg zum Schritt. Der Autopilot erhält nur Umsetzungstickets. Die Abnahme des Entwurfs bleibt beim Menschen. Die Prüfspalte und die Projektprüfungen gelten unverändert.

## Wie die offenen PRs zusammenspielen

Gelesener Stand vom 21. Dezember 2026. Die PRs beschreiben unterschiedliche Entwicklungsstände. Die rechte Spalte enthält Vorschläge für die Integration.

| Quelle | Stand im PR | Anschluss für das Studio |
| --- | --- | --- |
| [#163 Studio-Methoden](https://github.com/MichaelKayos/Minimap/pull/163) · d6d6048 | M6, M14 und M18–23 beschreiben Methode, Deliverable als Ticket, Abnahmekopie und Ableitung. | Methode führt durch die Arbeit. Das Studio liest dasselbe Backlog. Fassung und Kriterien bis zum Nachweis verfolgen. |
| [#280 Agenten-Zugriff](https://github.com/MichaelKayos/Minimap/pull/280) · 1049c9e | Katalog für CLI und MCP, Fenster, Ansicht und Bild. Weitere Steuerung und Teile der Verifikation sind offen. | Ausgewählten Schritt und Stand strukturiert zugänglich machen. Bilder nur mit bestehender Freigabe. Ohne Fenster aus dem freigegebenen Auftrag arbeiten. |
| [#115 Agent Harness](https://github.com/MichaelKayos/Minimap/pull/115) · 4e0dd46 | Entwurf unterscheidet Terminal, native Session, eigenen Aufruf und Host. Werkzeuge und Laufgrenzen hängen davon ab. | Je Agent die tatsächlich verfügbaren Fähigkeiten zeigen. Eigene Minimap-Operationen aus #280 beziehen. Fehlende Werkzeuge vor der Zuweisung erkennen. |
| [#276 Workflows als Skills](https://github.com/MichaelKayos/Minimap/pull/276) · 0facb26 | Veröffentlichte Workflow-Fassung wird nach Prüfung, Vergleich und Klick als Skill ausgegeben. | Wiederholbare Prüfwege als Workflow referenzieren. Ein optionaler Skill transportiert die Anleitung. Nachweise entstehen erst bei der Ausführung. |
| [#125 Autopilot über Rechner hinweg](https://github.com/MichaelKayos/Minimap/pull/125) · d41ea20 | Q94–99 planen Remote-Anspruch, Prüfbremse und Rückfragen ohne Fenster. Ein Rennen beim Anspruch bleibt möglich. | Vor Übergabe den Projektstand ohne lokale Hilfen prüfen. Fremde Übernahme, Rückfrage und Bremse in der Übersicht erklären. Die lokale Prüfbremse zählt weiterhin die dafür maßgeblichen Tickets. |
| [#288 Ereignisse](https://github.com/MichaelKayos/Minimap/pull/288) · 4c55041 | Erweiterungen deklarieren Ereignisse. Workflows können auf Tatsachen reagieren. Eingriffe vor Lauf oder Aufgabe sind gesonderte Aufrufe. | ECS-Systeme abonnieren den vorhandenen Katalog. Nach Neustart oder Lücken die Sicht aus dauerhaften Quellen aufbauen. Kein zweiter Ereignisbus. |

**Konflikt für die Paketgestaltung.** #288 koppelt das Lesen von Workflow-Ereignissen an die Möglichkeit, in Abläufe einzugreifen. Für eine aus dem Marktplatz installierte reine Prüfanzeige wäre das zu weitreichend. Vor dem Öffnen für fremde Pakete sollte eine reine Leseansicht ohne Eingriff möglich sein. Die Installation muss geplante Eingriffe ausdrücklich ausweisen.

**Zusammenarbeit.** Zwei Agenten dürfen denselben freigegebenen Stand prüfen und unterschiedliche Vorschläge liefern. Jeder Vorschlag benennt Ziel, Ausgangsfassung, Urheber und Änderung. Beim Anwenden prüft das zuständige Modul den Stand erneut. Ist er veraltet, werden die Alternativen nebeneinander gezeigt. Das gemeinsame Board ersetzt weder die exklusive Kontrolle einer Session noch die Koordination der Ticketübernahme.

## Eine Erweiterung vom eigenen Studio bis zum Marktplatz

Beispiel „Prüfpfade“ bündelt einen Hinweis an Flow-Schritten, eine Liste fehlender Nachweise und eine Methode für die Prüfung von Fehlerpfaden. Das Paket muss auch im leeren Beispielprojekt verständlich sein.

1. **Exportieren.** Eine veröffentlichte Fassung enthält Paketkennung, Version, Autor, Lizenz, kompatible Minimap-Versionen, Abhängigkeiten, Definitionen, angebotene Ansichten, angeforderte Fähigkeiten, Beispieldaten und Prüffälle. Die Vorschau zeigt alle enthaltenen Dateien und externen Bezüge. Persönliche Freigaben, echte Reviews, Sessionverläufe, lokale Pfade und Projektinhalte bleiben draußen. Unaufgelöste private Verweise blockieren die Veröffentlichung.
2. **Teilen.** Dieselbe Paketdatei lässt sich lokal importieren oder im Team weitergeben. Vor der Aktivierung zeigt das Studio Herkunft, erforderliche Versionen, Auswirkungen und Unterschiede. Der Empfänger testet mit den mitgelieferten Beispielen. Das Öffnen eines Projekts installiert keine Erweiterung.
3. **Im Team verwenden.** Das Projekt referenziert die vereinbarte Fassung. Lokale Rechte bleiben je Rechner getrennt. Fehlt sie, bleiben bestehende Daten erhalten. Nur betroffene Funktionen und davon abhängige Aufträge zeigen „Paket fehlt“. Eine persönliche Variante darf die gemeinsam vereinbarte Abnahme nicht still verändern.
4. **Aktualisieren.** Eigene Varianten behalten ihre Herkunft. Neue Rechte, Datenmigrationen und abweichende Regeln erscheinen im Vergleich. Vor der Umstellung lässt sich mit Beispieldaten prüfen, ob alte Ergebnisse weiter lesbar sind. Für eine Rückkehr braucht es eine kompatible Datenfassung oder eine Sicherung.
5. **Veröffentlichen.** Der spätere Marktplatz verteilt dasselbe Paketformat mit Vorschau, Versionshistorie, Herausgeber, Prüfstatus und Hinweisen auf zurückgezogene Fassungen. Als erster Umfang bieten sich deklarative Pakete an. Ausführbarer Fremdcode braucht ein eigenes Vertrauensmodell. Ein Workflow-Skill bleibt ein separat erzeugtes Ergebnis nach #276.

## Empfohlener erster Versuch

Den Ablauf „Geänderte Datei verlassen“ als durchgehenden Studio-Clickdummy prüfen. Die eingebaute Anzeige „Nachweis fehlt“ kommt aus der ECS-Bibliothek. Mira kopiert sie, ergänzt einen Filter für Fehlerpfade und exportiert die Variante. Jan öffnet sie in einer zweiten Umgebung. Der technische Versuch zum [Wiederfinden von Markierungen](ecs.md) prüft separat, ob die App tatsächlich dieselbe Definition ausführt.

Der Versuch ist erfolgreich, wenn Jan nach einer simulierten Pause ohne Chatverlauf diese Aufgaben lösen kann:

- Die offene Entscheidung finden und erklären, welche Tickets trotzdem starten können.
- Vom geänderten Verhalten zur ursprünglichen Begründung und zum geprüften Commit gelangen.
- Nach einer zweiten Abnahme die alte Ticketgrundlage öffnen und einen veralteten Test erkennen.
- Nach Neuaufbau der Sicht dieselben offenen Punkte finden. Ein doppelt empfangenes Ereignis erzeugt weder einen zweiten Review noch einen zweiten Auftrag.
- Die geteilte Variante ohne Miras Projektdaten ausprobieren und wieder zum Standard wechseln.

Beim Vergleich mit der heutigen Ticket- und PR-Ansicht zählen Zeit bis zur richtigen Stelle, übersehene Prüfpunkte, falsch als aktuell bewertete Belege und vermeidbare Rückfragen. Erst danach entscheiden, welche weiteren Fachmodule eine ECS-Umstellung brauchen.
