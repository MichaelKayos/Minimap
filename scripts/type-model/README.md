# Projektinspektor für Minimap

Der Inspector bündelt Dashboard, Typen, Tests und Architektur in einer lokalen HTML-Datei. Die aktuelle Oberfläche öffnet das Dashboard. Für eine neue Messung im eingerichteten Checkout zuerst den passenden Befehl wählen.

| Befehl | Wirkung |
| --- | --- |
| `npm run inspector` | Liest den Arbeitsstand, vorhandene Snapshots und die letzte Messung. Erzeugt einen neuen Snapshot und die HTML-Datei. |
| `npm run inspector:history` | Ergänzt Stichproben der Git-Historie im Standardarchiv. Danach läuft der normale Generator. |
| `npm run inspector:measure` | Erneuert die Werkzeugmessung in `Inspector/Messung.json` und erzeugt danach den Inspector. Der gezielte Vitest-Lauf führt Projektcode aus. |

## Entwicklung im Dashboard

Das Diagramm zeigt die gewählte Kennzahl über die Zeit. Für den Vergleich mit dem Arbeitsstand einen Commit in der Tabelle wählen. Der Rückblick folgt der ersten Elternlinie von HEAD bis zu 183 Tage rückwärts, gewöhnlich mit mindestens drei Tagen Abstand, ergänzt um den ersten Projekttag. Die Stichproben sind keine vollständige Commitliste. Der Generator extrahiert die benötigten Verzeichnisse mit `git archive` und `tar` in ein temporäres Verzeichnis. Er führt keine alten Skripte oder Testfälle aus. Er benutzt den heutigen Parser und die Konfiguration des jeweiligen Stands, bei frühen Versionen `tsconfig.node.json`. Externe Pakete historischer Stände werden nicht installiert. Änderungen der Modulauflösung können daher die Messung beeinflussen.

Der Zeitstempel im Namen eines Git-Snapshots ist der Commitzeitpunkt in UTC. Unter `git.commit` steht die vollständige Revision, unter `git.generated` der tatsächliche Zeitpunkt der Auswertung. Bestehende Stände werden wiederverwendet. Für einen abweichenden Ordner im Projekt nacheinander `node scripts/type-model/backfill.mjs Auswertungen`, `node scripts/type-model/evidence.mjs Auswertungen` und `npm run inspector -- Auswertungen` ausführen.

## Tests und Architektur

Das Inventar zählt statisch erkannte Testdeklarationen aus Dateien unter tests, packages und src mit den Endungen test, spec, web oder e2e vor der JS- oder TS-Endung. Parametrisierte Fälle werden einmal gezählt. Testhelfer, bedingte Registrierung und dynamische Gruppen können die real ausgeführte Anzahl verändern. Skip, Todo und Only sind syntaktische Hinweise. Das Diagramm vergleicht diese statische Erhebung auch für Git-Stände. Die E2E-Zeitwerte kommen aus der Projektdatei `tests/e2e/timings.json`. Wenn `coverage/coverage-final.json` vorliegt, wertet der Generator Anweisungen und Verzweigungen mit dem vorhandenen Coverage-Helfer aus. Der Messbefehl erzeugt selbst keine Coverage.

Die Werkzeugmessung verwendet die Vitest-Dateiliste gemäß Konfiguration und die Chromium-Webtestliste von Playwright. Nur die Vitest-Stichprobe für `tests/lint/grenzen.test.ts`, Whiteboard und Canvas wird ausgeführt. Ergebnisse gelten für die angezeigte Messung. Der Commit allein erfasst keine lokalen Änderungen. Nach Änderungen den Messbefehl erneut ausführen. Für fehlende Werkzeuge erscheinen fehlende Messwerte.

Die Architekturansicht kombiniert die beiden Fallow-Grenzprüfungen, die Importzyklen und den dokumentierten Soll-Ist-Bericht in `docs/review/architektur-soll-ist-2026-12-23.md`. Die Nachprüfung vom 24. Dezember sowie die Änderungshäufigkeiten beziehen sich auf diesen Bericht. Die heutigen Fallow-Ergebnisse bewerten keine historischen Tickets. Der Hauptprozess verlangt für die generierten HTML-Ausgaben keine Zonenzuordnung. Bei anderen Ausgabeordnern kann eine Meldung zu nicht zugeordneten Dateien entstehen.

## Typen


Nach der Projekteinrichtung im Projektstamm `npm run inspector` starten. Das Terminal zeigt den Pfad zur fertigen Datei im Ordner `Inspector/`. Mit `npm run inspector -- Auswertungen` einen eigenen Zielordner wählen. Vorhandene Stände bleiben erhalten, neue Dateien bekommen bei Bedarf eine Nummer.

Die HTML-Datei lokal in einem aktuellen Browser öffnen. Sie funktioniert offline und enthält die Typdaten, Signaturen und relativen Quellpfade des Projekts. Beim Weitergeben der Datei werden diese Daten mitgegeben. Für einen neuen Stand den Befehl erneut ausführen.

- **Suchen** mit Strg+K oder Cmd+K. Name und Pfad lassen sich kombinieren. Mit Eingabe den ersten Treffer öffnen. Die Pfeiltasten bewegen den Fokus durch die Liste.
- **Filtern und gruppieren** nach Typart und Bereich, zusätzlich nach Ordner oder Datei gruppieren. Weitere Treffer lassen sich in Blöcken von 75 einblenden. Der ausgewählte Typ bleibt beim Filtern geöffnet.
- **Erkunden** über den Graphen oder die Liste aller Beziehungen der gewählten Richtung. Die Ansicht Mitglieder zeigt die erfassten Felder und Methoden. Der Zurück-Pfeil stellt den vorherigen Typ samt Ansicht wieder her.
- **Exportieren** als JSON für einen Typ mit beiden Richtungen oder für alle Treffer mit ausgehenden Beziehungen inklusive Zielinformationen. Die CSV enthält eine Zeile je Treffer mit Gruppe, Fundstelle und Anzahl der Beziehungen. Alle Treffer zählen, auch in geschlossenen Gruppen.

In der Graphansicht speichert der Whiteboard-Export die aktuelle Seite mit bis zu sechs Beziehungen als `.canvas`. Die Datei im Whiteboard-Ordner des Projekts ablegen. Auf dem Whiteboard sind Pfeile gezeichnet und bleiben beim Verschieben einer Notiz stehen. Für verbundene Kanten die Datei in der Canvas-Ansicht öffnen.

Der bisherige Befehl `npm run typenmodell` erzeugt den Inspector als `Typenmodell.html` und die zwei Einstiegs-Whiteboards für WorkflowSnapshot und ConnectionScope im Ordner `Whiteboards/`.

## Grenzen des Modells

Der Stand enthält Klassen, Interfaces, Typaliase und Enums auf Dateiebene unter `src/` in TypeScript und TSX, ohne Deklarationsdateien. Nur explizite, auf erfasste Deklarationen aufgelöste Typbezüge zählen. Gleiche Bezüge mit derselben Beschriftung werden je Quelle und Ziel zusammengefasst. Auch isolierte Deklarationen bleiben suchbar. Vue-Dateien, Laufzeitdaten und implizite Beziehungen über IDs sind nicht erfasst.

Die Mengenangaben gelten vom Feld zum Zieltyp. Ein direkt typisiertes Feld verweist auf einen Wert, ein optionales oder nullfähiges auf höchstens einen, eine Liste auf beliebig viele. Für komplexere Ausdrücke bleibt die Anzahl offen. Rückrichtungen ergeben sich aus der Suche nach referenzierenden Typen. Datenbankschlüssel und Eindeutigkeit werden nicht abgeleitet.

## Strukturprüfung und Auswertung

Der Inspector öffnet die Systemansicht. Die Regeln in `analysis.mjs` werden bei der Generierung einmal auf den vollständigen Graphen angewendet. Die gleiche Eingabe und Regelversion liefern dieselben Messwerte. Zeitstempel und Dateiname können abweichen.

| Regel in Version 1 | Einschließlich dieser Schwelle |
| --- | --- |
| Zyklische Kopplung | 2 verschiedene Typen in einer stark zusammenhängenden Komponente |
| Viele Abhängigkeiten | 10 verschiedene direkte Zieltypen |
| Große Deklaration | 20 direkt deklarierte benannte Mitglieder, ohne Enums |
| Breite Kopplung | 5 verschiedene fremde Zielordner |
| Hohe Reichweite | 20 verschiedene direkte Quelltypen |

Die Schwellen sind gewählte Startwerte. Die Anzahl der Hinweise steuert die erste Sortierung und ist kein Qualitätsscore. Überladungen zählen als einzelne benannte Deklarationen. Selbstverweise bleiben im Graphen sichtbar, zählen aber nicht zur Kopplung. Ein Zyklus ist ein statischer Typzusammenhang und belegt keinen Laufzeitzyklus.

- Eine Prüfregel wählen, um betroffene Typen nach ihrem Messwert zu sortieren. Mehrere Regeln können denselben Typ markieren. Der Gruppenanteil bezieht sich auf die aktuelle Treffermenge. Für einen Vergleich der Anteile zwischen Gruppen zuerst den Regelfilter entfernen.
- Die Matrix gruppiert die ausgewählten Quellen und alle ihre Ziele. Sie zählt jedes gerichtete Typpaar einmal. Je Achse erscheinen bis zu sechs Gruppen nach der Anzahl gruppenübergreifender Paare. Die Gesamtsumme umfasst auch ausgeblendete Gruppen. Eine Zahl öffnet die einzelnen Paare mit einem beispielhaften Bezug. Zum Eingrenzen die Gruppierung ändern oder die Quellen filtern.
- Einen Typ unter „Typen zur Prüfung“ wählen. „Prüfung“ erklärt Messwert und Schwelle, zeigt bei einem Zyklus einen kürzesten geschlossenen Pfad und bietet konkrete Prüffragen. Bei Mehrfachbezügen zeigt der Pfad die erste Kantenbeschriftung.
- JSON enthält das Regelwerk, Messwerte, ausgelöste Regelkennungen und Zykluspfade. CSV enthält die Kennzahlen und Regelkennungen. Numerische IDs sind nur innerhalb eines Stands gültig. Für Vergleiche zwischen Ständen die Quelldatei und den Typnamen heranziehen.

Mit `npx vitest run --project node tests/type-model/analysis.test.mjs` die Grenzwerte und Graphauswertung prüfen.

## Zeitverlauf

Jeder Aufruf von `npm run inspector` archiviert einen vollständigen JSON-Stand unter `Inspector/Snapshots/Typen-<UTC-Zeitstempel>.json`. Bei einem eigenen Ausgabeordner liegt der Unterordner `Snapshots/` dort. Für jedes Projekt einen eigenen Ordner verwenden. Die Speicherung erfolgt bei der Generierung. Es gibt keinen Hintergrunddienst und keine automatische Löschung.

Unter **System → Zeitverlauf** zeigt der neue Inspector die Messreihe und vergleicht den aktuellen Stand mit einem auswählbaren früheren Stand. Der Vergleich gilt für das gesamte Projekt, unabhängig von Suchbegriffen und Filtern. Der frühere Inspector bleibt unverändert. **Exportieren → Vollständiger Snapshot** speichert eine Kopie des zugrunde liegenden Stands mit dessen ursprünglichem Messzeitpunkt. Für eine neue Messung den Generator erneut ausführen.

Für einen Rechnerwechsel die JSON-Dateien mitsamt ihrem Namen in den neuen Snapshot-Ordner kopieren und den Inspector generieren. Die Dateien enthalten relative Quellpfade, Typinformationen, Beziehungen, Regelwerk und Prüfergebnisse. Sie können vertrauliche Projektdaten enthalten. Nur ältere Stände mit passendem Format und identischem Regelwerk werden einbezogen. Übersprungene Dateien nennt der Inspector.

Der Schlüssel eines Typs besteht aus relativem Pfad und Namen. Änderungen an Zeilennummern, internen IDs und Reihenfolge allein zählen nicht. Umbenennungen oder Verschiebungen erscheinen als Entfernung und Neuzugang. Verglichen werden Typart, erfasste Mitglieder, beschriftete ausgehende Beziehungen und Kennzahlen einschließlich der Regelhinweise. Die Historie zeigt Änderungen am Modell. Der Vergleich ist kein vollständiger Quelltextvergleich.

Tests für Archiv und Analyse laufen mit `npx vitest run --project node tests/type-model`.

## Berichte und Messbasis

Die Dashboard-Verweise öffnen unter **Berichte** die zugehörigen Ansichten. Der JSON-Export dieser Seite enthält die zugrunde liegenden Projektdaten. Alle vorhandenen Berichte werden bei der nächsten Generierung auch im Snapshot eingebettet. Für Arbeitsstand, Commit, Build, CI und Messlauf gelten jeweils eigene Zeitpunkte.

| Bereich | Quelle und Aktualisierung | Interpretation |
| --- | --- | --- |
| Ablauf und CI | `npm run metriken -- --repo=Luis85/Minimap-Fork --wochen=2`, danach `npm run inspector:jobs` | GitHub-CLI mit Lesezugriff. Wenn die Coverage-Artefakte nicht erreichbar sind, beim ersten Befehl `--ohne-coverage` ergänzen. Der zweite Befehl holt für bis zu 60 rote PR-Läufe je einen Bericht der fehlgeschlagenen Jobs und generiert die Oberfläche. Nur dasselbe Repository und derselbe Messzeitpunkt werden zusammengeführt. |
| Abnahmen und Wartung | `npm run inspector:reports` | Liest lokal den Projektüberblick und Fallow Health über 30 Tage bis HEAD und generiert die Oberfläche. Das Ergebnis in `Inspector/Projektlage.json` enthält aggregierte Abnahmen und keine Tickettexte. Die Wartezeit lässt sich aus einem Bestand nicht ableiten. |
| Build und E2E | `npm run build`, dann `npm run inspector` | Der Einstieg wird gegen den konfigurierten Grenzwert einschließlich Toleranz geprüft. Die E2E-Planung nutzt vorhandene Dateizeiten und den projektspezifischen Ersatzwert für fehlende Zeiten. Sie ist keine Laufzeitmessung. |
| ESLint | `eslint-suppressions.json` | Dokumentierte Ausnahmen, keine neuen Lintfehler. |

Die GitHub-Auswertung betrachtet den benannten Fork und dessen Workflow checks.yml. Sie enthält auch Läufe nach dem lokalen HEAD. Mehrere fehlerhafte Jobs können demselben Lauf angehören. Sammeljobs „Entwurf grün“ und „CI grün“ werden in der Jobtabelle weggelassen. Für die Ursache dem Beispiellauf folgen. Die Offline-Datei lädt von sich aus keine GitHub-Daten.

Die Wartungsansicht verknüpft Fallow-Dateipfade mit dem aktuellen Modell. Filtern nach Typhinweisen zeigt Dateien mit mindestens einem markierten Typ. Der Klick auf eine Datei sucht im Typenbestand. Fehlt dort eine benannte Deklaration, bleibt die Suche leer. Die Kopplungstabelle zeigt gemeinsame Änderungen unter src ohne i18n. Geschätzte Testabdeckung fließt nicht als gemessener Fehler in die Komplexitätsliste ein. Die aktuellen Auswertungen enthalten keine Flake- oder Mutationstestquote.

## Briefing und Prüfreihenfolge

`npm run inspector:briefing` erstellt den Offline-Inspector, den UTC-Snapshot, bei vorhandener Wartungsmessung die Prüfaufträge als JSON und mit Chromium die Ansicht **Briefing** als PDF. Falls der Browser fehlt, `INSPECTOR_CHROMIUM` auf die ausführbare Datei setzen oder im Inspector drucken. `npm run inspector:briefing:refresh` aktualisiert vorher die lokalen Wartungs- und Testmessungen. Die übrigen Quellen behalten ihre eigenen Messzeiten. Der Skill `minimap-briefing` und das Minimap-Profil `solution-architect` verwenden dieselben Befehle. Das Profil bleibt lesend und übergibt den Schreibauftrag bei Bedarf an die Umsetzung.

Der Vergleich verwendet den jüngsten verfügbaren Git-Stand mindestens sieben Tage vor der Generierung mit einem anderen Commit als HEAD. Ersatzweise dient der letzte Snapshot. Die Prioritätenansicht erlaubt freie Auswahl. „Neu“ gilt pro Regel, Pfad und Typname. Umbenennungen oder Verschiebungen können dabei als neue Hinweise erscheinen. Die historischen Typstände enthalten keine rückgerechneten Fallow-Werte.

Version 1 gibt je einen Punkt ab 10 und 30 Datei-Commits in 30 Tagen sowie je einen für Größe, Kopplung, Zyklus und Reichweite pro Typ. Zielordner und Zieltypen zählen gemeinsam. Der höchste Typwert der Datei plus Commitpunkte ergibt ab vier P1, bei drei P2, sonst P3. Die Schwellen sind Heuristiken. Auf gleiche Punkte folgen mehr Commits, dann der Pfad. Die Quellmessung und das Regelwerk stehen im Export. Die konkreten Prüfideen für bekannte Deklarationen sind an Pfad, Name und Mitglieder gebunden. Bei Änderungen fachlich nachprüfen.

## Agentenbetrieb

1. In Minimap **Inbox → Aufträge → Messpunkt exportieren** wählen. Der Export erfasst alle Zustellungen der Umgebung unabhängig von der Tabellenfilterung. Eine fehlende Journalverbindung sperrt den Export. Es gibt keine automatische Hintergrundaufzeichnung.
2. Die Datei `Minimap-Delivery-<UTC>.json` enthält nur den Aufnahmezeitpunkt, die Revision, Statuszählungen, Versuchs- und Dauerstatistiken. Keine Einzelereignisse, Nachrichten, Kennungen oder Empfänger. Für Vergleiche pro Umgebung ein eigenes Verzeichnis verwenden.
3. Unter **Berichte → Agentenbetrieb** mehrere Dateien öffnen oder für die dauerhafte Übernahme in `Inspector/Agentenbetrieb/` ablegen und `npm run inspector:briefing` ausführen. Der Generator berücksichtigt dort nur `Minimap-Delivery-*.json` im Format `minimap-delivery/1`. Das Briefing zeigt den jüngsten eingelesenen Stand. Das Zeitdiagramm berücksichtigt auch archivierte Messpunkte.
4. Zum Beispiel nach jeder Iteration zur gleichen Tageszeit erfassen. Der Zeitstempel entscheidet über die Reihenfolge. Identische Kopien zählen einmal. Die Revision kann nach einem Neustart zurückgehen. Eine Zustellung kann in mehreren Beständen erscheinen. Fehlende Messzeiten lassen sich aus Git nicht rekonstruieren.

Für einen einzelnen expliziten Import `INSPECTOR_DELIVERY=/pfad/zum/snapshot.json npm run inspector:briefing` verwenden. Die Eingabe ist ein DeliverySnapshot gemäß `src/shared/agent-inbox/delivery.ts` mit revision und deliveries. Benötigt werden pro Zustellung id, status, attempt und updatedAt, optional startedAt und stuck. Zeitwerte sind Millisekunden. Nur aggregierte Werte werden gespeichert. Die lokale Dateiauswahl im Browser verändert weder Archiv noch Briefing. Keine Rohdaten in den Ausgabeordner legen.

Die technische Abschlussquote teilt abgeschlossene durch abgeschlossene und fehlgeschlagene Zustellungen. Offene, unklare und abgebrochene Zustellungen stehen separat. Die Wiederholungsquote zählt ab dem zweiten Versuch unter allen gestarteten Zustellungen. Dauerwerte umfassen bei abgeschlossenen Zustellungen die Zeit vom ersten Start bis zum letzten Statuswechsel. Bestände mehrerer Zeitpunkte können dieselben Aufträge enthalten. Keine Summierung über Snapshots und keine Ableitung fachlicher Qualität oder Kosten aus diesen Zahlen.

## Typnetz und Dubletten

Unter **Typen → System** verdichtet das Typnetz die Treffer nach Bereichen, Ordnern und Dateien. Gruppen mit vielen Kindern werden alphabetisch gebündelt. Die Pfadleiste führt zurück. Ein Pfeil öffnet die einzelnen Bezüge, die Liste rechts auch die Verbindungen innerhalb einer Gruppe. Ein einzelner Suchtreffer zeigt seine direkten Nachbarn. Über **Graph ↓** die aktuelle Auswahl mit Knoten, Bezügen, Dateipfaden und Zeilen als JSON sichern.

Die Einstellung **Ähnlichkeit** zeigt ungerichtete Beziehungen. Ein Klick auf eine Verbindung und dann ein Paar öffnet die Abweichungen. **Dubletten prüfen** bietet zusätzlich Filter für identische Signaturen, denselben Ordner oder verschiedene Bereiche. Mindestens ein Partner muss zur Typauswahl passen. Eine Übereinstimmung ist ein Prüfauftrag. An Schichtgrenzen können getrennte Verträge fachlich nötig sein.

Verglichen werden direkt deklarierte Interfaces und Objekt-Typaliase mit mindestens drei unterschiedlichen benannten, explizit typisierten Mitgliedern. Keine Vererbung, generischen Deklarationen, Klassen, Indexsignaturen oder Überladungen. TypeScript normalisiert die Darstellung der Signaturen. Namen, Parameter, optionale Felder, readonly und die Herkunft expliziter Typreferenzen zählen mit. Kommentare und Reihenfolge der Mitglieder entfallen. Jaccard-Anteil = gemeinsame Signaturen geteilt durch alle unterschiedlichen Signaturen beider Typen. Erst ab drei gemeinsamen Signaturen und 65 % Übereinstimmung entsteht ein Paar. Die Prüfung misst keine semantische Typgleichheit. Überschneidungen verändern die bestehenden Prioritätsstufen nicht.

## Rückblick aus dem Zustellungsjournal

Auf dem Rechner mit dem Minimap-Profil im Projektordner `npm run inspector:journal` ausführen. Der Befehl sucht genau das Journal für den aktuellen absoluten Ordner im üblichen Minimap-Benutzerdatenordner unter `agent-inbox/<SHA-256 des Umgebungspfads>.jsonl`. Für abweichende Profile oder eine lokale Kopie den Dateipfad angeben, zum Beispiel `npm run inspector:journal -- "/pfad/zur/umgebung.jsonl" Inspector`. Pro Umgebung einen eigenen Ausgabeordner verwenden. Rohjournale können private Inhalte enthalten. Sie bleiben außerhalb des Projekts und werden ausschließlich gelesen.

Minimaps Leser prüft abgeschlossene Zeilen und die Migration. Eine unvollständige letzte Zeile bleibt unberührt. Bei ungültigen abgeschlossenen Zeilen wird der Import verworfen. Je Zustellungs-ID ersetzt der letzte Eintrag den vorherigen. Eine Sammelzeile zählt zum spätesten Änderungszeitpunkt ihrer Zustellungen. Die Reihenfolge im Journal bleibt maßgeblich, auch bei rückläufiger Uhr. Je UTC-Tag mit Änderungen wird der letzte bekannte Bestand archiviert. Tage ohne Änderungen erhalten keinen künstlichen Messpunkt. Die Dauer verwendet firstStartedAt wie die Live-Ansicht. Die Zahl festgefahrener Aufträge und die Live-Revision fehlen im Journal. Temporäre Freigabeanzeigen können vom protokollierten Status abweichen. Die Rekonstruktion erfasst nur den erhaltenen Teil der Historie.

Unter **Berichte → Agentenbetrieb** kennzeichnet „Journal“ die rekonstruierten Werte. Bei mehreren Rekonstruktionen zählt der späteste Änderungszeitpunkt je UTC-Tag. Live-Messungen bleiben erhalten und haben bei genau gleichem Zeitstempel Vorrang. Alte Snapshot-Dateien bleiben unverändert.

### Typfamilien und Entscheidungen

Unter **Typnetz → Ähnlichkeit** die Empfehlung und die Familie wählen. Beim ersten Öffnen erscheint die höchstpriorisierte Familie der Auswahl. **Alle Familien** zeigt wieder die Ordnerübersicht. Eine Familie ist eine Zusammenhangskomponente vor der Filterung. A ↔ B und B ↔ C bedeuten keine Übereinstimmung von A und C. Eine gebündelte Linie zeigt die höchste Priorität. Die Paarliste hat eigene Filter und öffnet die Familie im Graphen. Eingehende Bezüge zählen andere Deklarationen im Typnetz, keine Aufrufe im Programm.

Die Messung verwendet die gemeinsamen Signaturen geteilt durch ihre Vereinigung. Die fachliche Einschätzung stammt aus `reviews.json`. Beide Pfade, Namen und Fingerabdrücke müssen zum selben Eintrag passen. Der Fingerabdruck sind die ersten 16 Hexzeichen von SHA-256 über die JSON-Liste der sortierten gedruckten Signaturen. Er erkennt keine Bedeutungsänderung bei gleicher Schreibweise. Bei Änderungen der Verantwortlichkeit die Bewertung erneut prüfen. Keine Dateien werden automatisch zusammengeführt.

| Rang | Regel | Auftrag |
| --- | --- | --- |
| P1 | Identisch und ausdrücklich als merge bewertet | Verantwortlichen Vertrag benennen, beide Verbraucher testen |
| P2 | core oder unbewertet (review) | Gemeinsamen Kern eingrenzen oder neue Kombination fachlich bewerten |
| P3 | keep oder abweichende Signaturen einer merge-Familie | Trennung erhalten und Übergang testen |

Innerhalb eines Rangs zählen zuerst gemeinsame Signaturen, dann der Anteil und schließlich die Fundstellen. Maßgeblich ist das Paar. Die Gruppennummer ist nur bei gleicher Mitgliedschaft stabil.

```sh
npm run --silent inspector:advice -- --priority P1
npm run --silent inspector:advice -- --decision core --query Git --json
npm run --silent inspector:advice -- --file neu.json --compare alt.json --json
```

Ohne Pfad wird der jüngste lokale Typen-Snapshot gelesen. Mit `--file` und `--compare` vollständige Typen-JSON mit Regelstand 1 verwenden. Filter sind kombinierbar, auch `--group` mit der ausgegebenen Gruppenkennung. Der Vergleich ordnet Paare über Pfad und Typname zu. Geändert meint Empfehlung oder Ähnlichkeitswert. Eine Umbenennung kann als Abgang und Zugang erscheinen. Vorherige Stände ohne Entscheidungsdaten bleiben im allgemeinen Verlauf nutzbar.

### CI-Bericht

Der Workflow [System-Inspector](../../.github/workflows/inspector.yml) startet beim Einbringen der Workflow-Datei in main von MichaelKayos/Minimap und montags 06:41 UTC. Auf main ist ein manueller Lauf auch im Fork möglich. Das Artefakt `system-inspector` enthält Offline-HTML, PDF, Messungen, Snapshot und Typentscheidungen für bis zu 90 Tage. Jeder Lauf misst seinen Checkout. Für Vergleiche zwei Läufe getrennt herunterladen. Die CI liest kein persönliches Zustellungsjournal. Fehlende Messungen gelten als unbekannt.

```sh
gh run list -R MichaelKayos/Minimap --workflow inspector.yml --branch main --status success --limit 2 --json databaseId,headSha,createdAt,url
gh run download "$RUN_ID" -R MichaelKayos/Minimap -n system-inspector -D "Inspector/CI/$RUN_ID"
npm run --silent inspector:advice -- --file Inspector/CI/"$RUN_ID"/Snapshots/Typen-*.json --priority P1
```

RUN_ID ist die databaseId des gewählten Laufs. Zum Vergleich den zweiten Lauf in ein eigenes Verzeichnis laden und dessen Snapshot per `--compare` angeben.
