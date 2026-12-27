# 0041 · Deklarative Entscheidungen als Teil des Produktmodells

22. Dezember 2026 · Entscheidung für den ersten Durchstich in #292 · [Untersuchung](../../.scratch/studio-ecs/research/deklarative-systeme.md) · [Aufträge](../../.scratch/studio-ecs/specs/autopilot.md#deklarative-systeme)

## Entscheidung

Bei einer reinen Fachentscheidung beschreibt eine versionierte Definition die zulässigen Bedingungen, deren Reihenfolge und die Ergebnisse. Das Produkt und die Vorschau nutzen denselben Auswerter. Das Studio erklärt den gewählten Weg aus dem tatsächlichen Durchlauf. Die Definition enthält Daten. Eine Bedingung darf weder Code laden noch eine Ressource öffnen. Der jeweilige Fachbereich behält die Verantwortung für seine Eingaben und jede Außenwirkung.

Die erste Entscheidung ist **Ziel zuordnen** mit der stabilen Kennung `studio:assignTarget`. Wer eine Schwelle oder die Rangfolge der Bedingungen ändern will, beginnt in [marking-definition.ts](../../src/shared/studio/marking-definition.ts). Wer die Berechnung einer Punktzahl ändern will, beginnt in [reanchor.ts](../../src/shared/studio/reanchor.ts). Ein neuer Vergleichsoperator erfordert eine Änderung des Vertrags und Tests im [Tabellenauswerter](../../src/shared/studio/decision-table.ts).

## Zielarchitektur

```mermaid
flowchart TD
  User[Idee oder Agentenvorschlag] --> Draft[Produktmodell mit Revision]
  Package[Geprüfte Bibliothek oder Paket] --> Draft
  Draft --> Check[Schema, Verweise, Einheiten und Versionen]
  Check --> Plan[Gebundener Ausführungsplan]
  Facts[Explizite Fakten und Zustand] --> Eval[Reine Entscheidung]
  Plan --> Eval
  Eval --> Trace[Ergebnis und Prüfspur]
  Trace --> Views[Studio, Projektkarte, Whiteboard, Dokumentation]
  Eval --> Intent[Wirkungsabsicht]
  Intent --> Gate{Fassung, Eigentümer und Freigabe gültig?}
  Gate -->|Ja, nur im echten Lauf| Adapter[Zuständiger Adapter]
  Gate -->|Nein| Hold[Grund anzeigen und anhalten]
  Adapter --> Events[Bestehender Ereigniskatalog und Journal]
  Events --> Read[Gefilterte Lesesichten]
  Read --> Facts
  Read --> Views
```

Der Pfeil zur Wirkungsabsicht gilt für spätere aktive Systeme. Die Markierungsentscheidung liefert ausschließlich einen Ergebniswert. Simulation und Wiedergabe erhalten grundsätzlich keinen ausführenden Adapter.

| Modul | Besitzt | Darf nicht |
| --- | --- | --- |
| Fachlicher Eigentümer | Bewertete Kandidaten, eindeutige Schlüssel, bestätigte Ziele, Route und Kollisionen | Eine Entscheidung aus einem UI-Text ableiten |
| ECS-Bibliothek | Fachliche Identität, Bausteintypen, Versionen und Anschlüsse | Aus einer Registrierung Berechtigungen ableiten |
| Definition und Auswerter | Daten, Operatoren, Reihenfolge, Ablehnungsgründe und Spur | Dateisystem, Uhr, Zufall, Netzwerk oder Agenten aufrufen |
| Produktmodell | Entwurf, Herkunft, Revision, Konfliktprüfung und Kopien | Beim Lesen aktivieren oder migrieren |
| Hauptprozess und Profil | Geltungsbereich und ausdrücklich aktivierte Fassung | Rechte eines fremden Projekts übernehmen |
| Workflow und Ereignisse | Laufzustand, Zustellung, Wartepunkte und Wiederaufnahme | Eine Erklärung als produktiven Befehl behandeln |
| Studio und weitere Zugänge | Gefilterte Darstellung, Eingaben, Handlungsvorschläge | Eigene Entscheidungslogik für denselben Sachverhalt pflegen |

## Ausführungsvertrag der ersten Fassung

1. Die Eingabe besteht aus den Punktwerten des ersten und optional des zweiten Kandidaten und einem bereits fachlich geprüften Schlüssel. Die Bewertung liefert Zehntelpunkte. Der Adapter subtrahiert die ganzzahligen Zehntel und wandelt die Differenz zurück, damit die sichtbare Grenze auch bei Dezimalwerten gilt. Ohne zweiten Kandidaten wird nur für die Differenz null eingesetzt. Vergleiche mit dem fehlenden zweiten Wert treffen nie zu.
2. Der Auswerter prüft mit Valibot die exakte Identität und Version, eine abgeschlossene Menge von Fakten und Operatoren, die Parameter und die Ergebnisnamen. Eine Tabelle umfasst 1 bis 64 Zeilen mit je 1 bis 16 Bedingungen, eindeutige Zeilenkennungen und einen expliziten Rückfall. Fehler liefern `invalid-definition`. Es gibt keine freie Ausdruckssprache.
3. Alle Bedingungen einer Zeile müssen zutreffen. Die erste passende Zeile beendet die Auswertung. Die Erklärung enthält ausschließlich die geprüften Zeilen einschließlich des Treffers. Die Oberfläche kennzeichnet spätere Zeilen als übersprungen. Reihenfolge ist fachlich relevant. Position und Zoom sind es nicht.
4. Eine Aufrufgruppe bindet die Parameter einmal. Die schnelle Ausführung erzeugt keine Spur. Die erklärende Ausführung verwendet dieselbe Suche und gibt die Spur mit zurück. Die Werte hängen ausschließlich von Definition, Parametern, Eingabe und Auswerterfassung ab.
5. Die Originaldefinition bleibt unveränderlich. Wie bisher ist der Mindestabstand die einzige produktiv freigegebene Änderung einer Kopie. Bestehende Projektdateien bleiben lesbar. Das Profil speichert nach expliziter Aktivierung die Modellrevision, den Abstand und einen Fingerabdruck der ausgelieferten Tabelle mit dem Abstand. Das ist ein Gleichheitsvergleich, kein Vertrauensnachweis. Ein geänderter Tabelleninhalt führt zur Vorgabe. Einträge aus dem bisherigen Profilformat gelten nur für Fassung 1.0.
6. Das Studio kann keine Projektdatei als Programm laden. Frei bearbeitete Graphen sind weiterhin Vorschauen. Der Fachadapter lässt bestätigte Zuordnungen bestehen und löst Kollisionen innerhalb einer Rückmeldung auf. Kein Treffer, verdeckte Inhalte und eine fremde Route bleiben Verantwortung des Adapters.

## Lebenszyklus und Nachweise

### Zweiter Umsetzungsschritt in #292

Der [Projektspeicher](../../src/shared/studio/product-definitions.ts) schreibt nach ausdrücklichem Speichern eine geordnete Liste typisierter Definitionen. Der bestehende Revisionsvergleich schützt den Schreibvorgang. Die Ansichten erhalten nur gültige Definitionen. Unbekannte Zeilen und abhängige, nicht verwendbare Einträge bleiben im Dokument erhalten. Bei mehrdeutiger Identität der äußeren Hülle ist keine sichere Speicherung möglich.

Die Markierungsregel hat zwei getrennte Wege. Die Abstandskopie kann lokal freigegeben werden. Ein [freier Entwurf](../../src/shared/studio/marking-draft.ts) besitzt die eigene Kennung `local:decisionDraft` und wird nur zur Vorschau gebunden. Der Graph leitet seine Kanten aus der geordneten Tabelle ab. Die Knöpfe zum Verschieben ändern die Priorität. Ein Ziehen ändert nur die Darstellung. Eine [Prüfspur](../../src/shared/studio/marking-replay.ts) hält die Werte der angezeigten Markierungsprobe und ihre wirksame Definition fest. Sie ersetzt weder eine Freigabe noch einen vertrauenswürdigen Ausführungsnachweis.

Der [Wirkungsindex](../../src/shared/studio/impact-index.ts) verfolgt die tatsächlich verwendeten Definitionen aus der Bibliothek. Ein beidseitiger Navigationslink allein begründet keine fachliche Abhängigkeit. Die Sicht ergänzt die Ergebnisse der Quellenprüfung erst nach deren ausdrücklichem Abruf. [Prüfweg, Grenzen und Messung der Änderungskosten](../../.scratch/studio-ecs/research/revisionen-und-regeln.md).

Die Zielreihenfolge ist Entwurf → validierte Fassung → Simulation → Vergleich → ausdrückliche Aktivierung → Beobachtung → Rücknahme. Bei inkompatiblen Änderungen bleiben alte Fassungen lesbar und die Aktivierung gesperrt. Die heutige lokale Rücknahme entfernt nur die Auswahl. Änderungen von außerhalb werden beim erneuten Lesen geprüft.

Für reproduzierbare Läufe sollen weitere Systeme die Definition, Operatorversionen, Eingaben, fachliche Revision und erlaubte Wirkungen gemeinsam festhalten. Externe Antworten und Zeitpunkte sind gespeicherte Fakten. Wiedergabe liest sie ohne erneute Anfragen. Ein Ereignis ist eine festgestellte Tatsache, ein Befehl ein Auftrag an genau einen Eigentümer. Ausgaben aus Simulation und Wiedergabe gehen niemals an den produktiven Eingang. Für Lesesichten gilt [ADR 0040](0040-gefilterte-ereignissicht.md).

Die Zielprojektion verbindet Anforderung, Definition, Verwendung, Szenario und ausgeführten Nachweis über stabile Verweise. Ein anderer fachlicher Stand entwertet nur abhängige Nachweise. Eine veränderte Darstellung entwertet keinen. Eine Fundstelle im Testcode belegt weiterhin keinen Testlauf. Die erste Implementierung liest die Definition, den Test und Ticket 19 auf ausdrückliche Anforderung. Die allgemeine Abhängigkeitsanalyse und dauerhafte Wiedergabe folgen separat.

## Folgen und Grenzen

Eine zusätzliche Zeile mit vorhandenen Operatoren soll sich mit einer Änderung der Daten und einem Prüffall einführen lassen. Ein neuer Operator bleibt eine bewusst geprüfte Codeänderung. Bei Änderungen der Auswertungssemantik muss die Version steigen. Die Fingerabdruckbildung über die fest geordnete integrierte Definition kann bei einer Umordnung von Objektschlüsseln vorsorglich eine neue Freigabe verlangen. Für den Paketaustausch ist vorab eine kanonische Darstellung erforderlich.

Einen universellen Interpreter, einen zweiten Ereignisbus und eine generelle Umstellung aller Speicher auf Event Sourcing schließen wir aus. Eine Tabellenregel ist sinnvoll, wenn Nutzer ihre Entscheidung nachvollziehen und variieren können. Geometrie, Textähnlichkeit, Prozesssteuerung und I/O verbleiben in den fachlichen Implementierungen.
