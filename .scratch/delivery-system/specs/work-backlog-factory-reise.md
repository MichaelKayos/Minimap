# Vom Konto bis zur laufenden Factory

Auftrag des Nutzers vom 1. Januar 2027, Ergänzung zum Entwurf [Work Backlog Factory](work-backlog-factory.md) · Tickets 37 bis 47 und 49 · Entwurf

**Deine Wahl im Work Backlog** · Eine lokale Factory mit eigenen Workern oder eine Main-Factory mit Subfactories. Beide Wege führen durch [dieselben vier Übergaben](work-backlog-factory-uebergaben.md#vier-gemeinsame-übergaben). Die Beispiele mit Tablet und zwei Cloud-Konten beschreiben den Verbund.

## Auftrag im Wortlaut

> Unser nächstes Ziel ist, dass ich im Work Backlog eine Factory konfigurieren kann. Eine Factory hat local worker und remote-worker, sie hat lokale Agents, eine Factory hat eine Inbox, eine Factory hat einen Orchestrator der Agents und Worker spawnen kann.

> Ich will meine vorhandenen LLM Provider Accounts konfigurieren, mein Projekt aufsetzen, meine Factory aufsetzen (kann auch subfactories haben), und anfangen in einer Haupt-Orchestrator-Session meine Ideen einzukippen die dann immer weiter refined werden bis Tickets für die Factory entstehen. Eine Factory und allgemein Minimap sind dafür da Tickets in Ready for Dev zu bekommen, die Factory am Laufen zu halten, die Review, Abnahme und Merge in Main zu gewährleisten. Ich will ganz einfach einen neuen Chat öffnen, meine Idee eingeben und bis zum Factory Einfang geführt werden. Auf dieser Reise entstehen dabei Dokumente, Epics, Features, Tickets, Artefakte, Designs, Konzepte die in einem PR gebündelt an die Factory übergeben werden. Die Factory meldet sich wenn der PR implementiert und Ready for Review ist.

„Factory Einfang“ lesen wir als Factory-Eingang.

### Das wichtigste Produktziel

Zweiter Auftrag vom selben Abend. Ergänzt durch die [Entscheidung zu beiden Betriebsarten](#entscheidungen).

> Das wichtigste Produktziel ist, dass ich ein Multifactory-Multiagent System mit lokalen und mit cloud sessions steuern kann. Ich will auf meinem Tablet die Main-Factory für das Backlog aufbauen und konfigurieren. Ich habe 2 weitere Accounts in der Cloud zur Verfügung die auch jeweils eine eigene Factory betreiben. Auf der Tablet Factor laufen keine Worker, hier geschieht nur Produkt-Design und das befüllen und priorisieren des Work Backlogs. Die Sub-Factories setzen das Work Backlpg um, sie melden sich wenn Entscheidungem getroffen werdem müssen. Jede Factory führt ihr eigenes Journal und ist für ihre eigenen Tickets verantwortlich, wie die factory die Tickets umsetzt ist den anderen Factories und dem User egal. Die Factories müssen alle Tools und Mittel zur Verfügung gestellt bekommen, damit wir Minimap in Minimap am Handy umsetzen können. Das ist auch Akzeptanzkriterium für den 1. Release

## Das Zielbild

```mermaid
flowchart TD
  N[Mensch im Projektchat] --> I[Inbox und priorisierte Tickets]
  I --> U[Geklärten Auftrag mit Draft-Verweis übergeben]
  U -->|Lokal| L[Eigene Factory übernimmt]
  U -->|Verbund| S[Eine Subfactory übernimmt]
  L --> W[Umsetzung und getrennte Prüfung]
  S --> W
  W -->|Frage offen| Q[Im selben Faden klären]
  Q -->|Antwort zum Auftrag| W
  W -->|Geprüfter Stand| E[Ergebnis und Prüfurteil]
  E --> A[Review und Abnahme]
```

- **Lokal** übernimmt die eingerichtete Factory auch die Ausführung. Ein Worker-Platz reicht. Umsetzung und Prüfung sind getrennte Einsätze.
- **Im Verbund** führt die Main-Factory das Backlog. Sie startet selbst keine Worker. Jede Subfactory arbeitet in eigener Verantwortung und meldet das Ergebnis zum vereinbarten Stand. Das Tablet ist im Beispiel der Ort der Main-Factory. Das Handy bedient sie über Remote Control.
- **Für beide** führt jede Factory ihr eigenes Journal. Ihre internen Chats bleiben bei ihr. Externe Sessions können den vorgesehenen Git-Kanal benutzen. [ADR 0066](../../../docs/adr/0066-zielbild-der-session.md) sieht keine Abfrage von Cloud-Sessions vor.

## Problem

Bisher beginnt der Entwurf bei einer eingerichteten Factory. [Von der Idee zum Backlog](../../remote-control/specs/idee-bis-pr.md) endet dagegen beim Autopiloten. Es fehlt ein durchgehender Weg von den eigenen Konten bis zur bestätigten Übernahme durch eine Factory.

## Hypothese

Wenn der Chat die erarbeiteten Kriterien und Unterlagen mit dem Auftrag verbindet, muss niemand Arbeit von Hand weiterreichen. Die Annahme scheitert, wenn jemand zwischen Auftrag und Review Texte kopieren oder jeden Worker einzeln starten muss.

## Ziel

Du kannst eine Idee vom ersten Chat bis zur geprüften Lieferung verfolgen. Im lokalen Betrieb brauchst du dafür kein zweites Konto. Im Verbund wählst du die Subfactories, ohne ihre internen Worker zu verwalten.

## Der Weg und was dafür fehlt

| Station | Was du entscheidest oder siehst | Tickets |
| --- | --- | --- |
| 1 · Projekt vorbereiten | Vorhandene Konten und Projekt übernehmen. Nur noch fehlende Angaben ergänzen. | [43](../issues/43-vom-konto-zur-ersten-factory.md) |
| 2 · Factory einrichten | In der [Vorschau](work-backlog-factory-konfiguration.md) zwischen eigenem Worker und verbundenen Factories wählen. | [37](../issues/37-factory-im-work-backlog-konfigurieren.md) |
| 3 · Ausführung vorbereiten | Lokal Vorlage und Rechte prüfen. Im Verbund Subfactories verbinden und für die Lieferung ausstatten. | [38](../issues/38-orchestrator-startet-agents-und-worker.md) · [40](../issues/40-subfactories.md) · [45](../issues/45-subfactory-ausstatten.md) |
| 4 · Idee klären | Im [Projektchat](../../remote-control/specs/projektstart.md) beginnen. [Von der Idee zum Backlog](../../remote-control/specs/idee-bis-pr.md) führt zu Tickets, Draft und Unterlagen. | [41](../issues/41-idee-gebuendelt-an-die-factory.md) |
| 5 · Arbeit übergeben | Ticketreihenfolge, vereinbarte Pakete und erlaubten Umfang sehen. Am Auftrag steht, wer ihn übernommen hat. | [44 · Vertrag](../issues/44-uebergaben-zwischen-factories.md) · [49 · Beide Betriebsarten](../issues/49-dieselben-uebergaben-lokal-und-zwischen-factories.md) · [Ablauf am Handy](https://github.com/Luis85/Minimap-Fork/blob/fe52c16a1bee00bd8a5d07f5892477077e4739f6/.scratch/remote-control/specs/factory-am-handy.md) |
| 6 · Entscheiden | Eine Frage in der Inbox beantworten, den geprüften Stand ansehen, abnehmen oder zurückgeben. | [42](../issues/42-factory-meldet-ready-for-review.md) |
| 7 · An Minimap erproben | Den CSV-Fall in beiden Betriebsarten vergleichen. Für den Verbund folgt die eigene Abnahme mit zwei echten Cloud-Konten. | [36](../issues/36-work-backlog-factory-entwerfen.md) · [46](../issues/46-minimap-in-minimap.md) |

Ein [einzelner entfernter Worker](../issues/39-entfernte-worker-nehmen-vom-stapel.md) gehört zu seiner Factory. Er ist eine zusätzliche Möglichkeit zur Besetzung und keine dritte Betriebsart.

## Anforderungen

- **A1** · muss · Im Work Backlog lassen sich Orchestrator und Inbox einrichten. Für die Ausführung stehen eigene Worker oder verbundene Subfactories zur Wahl. · Quelle: Nutzeraufträge und R8, 01.01.2027
- **A2** · muss · Der Orchestrator der ausführenden Factory startet Agents und Worker im bestätigten Umfang. · Quelle: Auftrag des Nutzers, 01.01.2027
- **A3** · muss · Eine freie Factory übernimmt die nächste passende Arbeit in der bestätigten Reihenfolge. Im Verbund gilt das auch bei geschlossener Main-Factory, solange der gemeinsame Kanal erreichbar ist. Auf eine offene Entscheidung wartet der betroffene Schritt. · Quelle: Nutzerauftrag, 01.01.2027, [R7](#entscheidungen)
- **A4** · muss · Eine Main-Factory ohne Worker führt mehrere Subfactories, jede mit eigenem Konto, lokal oder in der Cloud. · Quelle: Zweiter Auftrag des Nutzers, 01.01.2027
- **A5** · muss · Aus dem Chat entstehen Tickets mit lokalem Draft. Der Draft bündelt Dokumente, Epics, Features, Tickets, Artefakte, Designs und Konzepte für die Lieferung. · Quelle: Nutzerauftrag, 01.01.2027
- **A6** · muss · Die Factory meldet den geprüften PR zur Review und begleitet die menschlichen Entscheidungen bis zum Merge in `main`. · Quelle: Auftrag des Nutzers, 01.01.2027
- **A7** · soll · Konten, Projekt und Factory richtet man in einem durchgehenden Weg ein. · Quelle: Auftrag des Nutzers, 01.01.2027
- **A8** · muss · Jedes Ticket gehört ab dem Anspruch genau einer Factory. Jede Factory führt ihr eigenes Journal und organisiert ihre Einsätze selbst. · Quelle: Zweiter Auftrag des Nutzers, 01.01.2027
- **A9** · muss · Braucht eine Subfactory eine Entscheidung, erreicht die Frage den Nutzer am Handy und seine Antwort die Subfactory. · Quelle: Zweiter Auftrag des Nutzers, 01.01.2027
- **A10** · muss · Eine Subfactory bekommt alles, was sie zum Liefern braucht, ohne Handarbeit je Session. · Quelle: Zweiter Auftrag des Nutzers, 01.01.2027
- **A11** · muss · Minimap selbst wird so weiterentwickelt, bedient am Handy. Das ist Abnahmekriterium des 1. Releases. · Quelle: Zweiter Auftrag des Nutzers, 01.01.2027
- **A12** · muss · Eine Factory kennt mehrere Repositorys des Projekts, jedes mit Zweck und eigenem Recht, anfangs nur lesen. · Quelle: Nutzer, 01.01.2027, gemeldet vom Orchestrator
- **A13** · muss · Das heutige System lässt sich vollständig in Minimap bedienen, steuern und verwalten, ohne andere Apps oder Webseiten. · Quelle: Nutzer, 01.01.2027, gemeldet vom Orchestrator
- **A14** · muss · Lokal und im Verbund gelten dieselben Übergaben, Rückfragen und Nachweise. Beide Wege sind gleichwertig. · Quelle: Nutzerentscheidung R8, 01.01.2027

## Gemeinsames erstes Inkrement

**Vor der Oberfläche** steht der [manuelle Durchlauf mit zwei Cloud-Factories](../issues/47-durchlauf-zwei-factories.md) nach R5. Er nutzt den [bestehenden Vertrag](../issues/44-uebergaben-zwischen-factories.md). Der Nutzer gibt Start und Kontingent für beide Konten frei, wie im [Ablauf des Durchlaufs](durchlauf-zwei-factories.md#voraussetzungen) beschrieben.

Danach prüfen wir den gemeinsamen Entwurf für beide Betriebsarten.

1. [Übergaben](../issues/49-dieselben-uebergaben-lokal-und-zwischen-factories.md) und [Einrichtung](../issues/37-factory-im-work-backlog-konfigurieren.md) an demselben Ticket entwerfen. [Ticket 25](../issues/25-kanalformat-als-vertrag.md) beschreibt den Kanal für die Übertragung.
2. Den [CSV-Auftrag](work-backlog-factory-uebergaben.md#derselbe-csv-auftrag-in-beiden-betriebsarten) in beiden Betriebsarten durchspielen. Die lokale Factory verwendet den Session-Dienst. Die Main-Factory im Verbund braucht nur eine bestätigte Übergabe samt Rückweg.
3. Beide Ergebnisse gegen dieselben Kriterien prüfen. Danach den Weg von der ersten Einrichtung und die Abnahme an Minimap selbst untersuchen. Dies ist ein Vorschlag für die Designprüfung. Welche Betriebsart zuerst gebaut wird, bleibt offen. Nach dem Durchlauf entscheidet der Nutzer anhand der Ergebnisse.

## Abgrenzung

- [Factories in Remote Control](https://github.com/Luis85/Minimap-Fork/blob/fe52c16a1bee00bd8a5d07f5892477077e4739f6/.scratch/remote-control/specs/factory-am-handy.md) behandelt Erfassung und Reihenfolge am Handy. Bezugspunkte sind `remote-control/560` und `workflow-board/101–102`. Dieser Entwurf regelt, wer das nächste ausführbare Ticket übernehmen darf.
- Am Rechner und am Handy gilt dieselbe Konfiguration. Den Clickdummy am Handy führt [Ticket 14](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/issues/14-clickdummy-factory.md).
- [Ticket 46](../issues/46-minimap-in-minimap.md) hält den vereinbarten Versuch im Verbund fest. Die Zuordnung zu einer konkreten Version bleibt bei R4 offen.
- Vor Arbeiten am Session-Dienst mit [PR 30](https://github.com/Luis85/Minimap-Fork/pull/30) abstimmen. Der Entwurf ändert keine Startrechte und führt keine Cloud-Sessions aus.

## Entscheidungen

- **R1 · Verbund** · Subfactories gehören von Beginn an zum Entwurf.
- **R2 · Einsatz im Verbund** · Zwei Cloud-Sessions in zwei weiteren Konten führen je eine Factory.

Der Orchestrator hat die Nutzerentscheidungen R3, R5 und R6 vom 01.01.2027 gemeldet.

- **R3 · Wer mergt in `main`:** die Main-Factory, mit seinem Ja zu jedem Merge in ihrer Session. Subfactories liefern bis zur Meldung und mergen nicht.
- **R5 · Durchlauf:** Der erste Durchlauf mit zwei Cloud-Factories kommt direkt nach dem Merge von #472 ([47](../issues/47-durchlauf-zwei-factories.md)).
- **R6 · Kontonamen:** Die Regel in der Anleitung genügt.

- **R7 · Tablet geschlossen** · „Selbstständig das nächste freigegebene Ticket übernehmen. Bei offenen Entscheidungen warten sie.“ Nutzerentscheidung vom 02.01.2027. [Der Ablauf](work-backlog-factory-anspruch.md) setzt einen erreichbaren gemeinsamen Kanal voraus.
- **R8 · Gleichwertige Betriebsarten** · „Beide Betriebsarten sind gleichwertig und sollen dieselben Übergaben verwenden.“ Nutzerentscheidung vom 01.01.2027. [Der gemeinsame Ablauf](work-backlog-factory-uebergaben.md) gilt für beide. Der lokale Weg ist eigenständig.

## Offene Entscheidungen

| Nr. | Frage | Empfehlung | Was dagegen spricht | Hält auf |
| --- | --- | --- | --- | --- |
| R4 | Heißt der 1. Release weiter 0.1.0 und wartet auf dieses Ziel? | 0.1.0 wie geplant als Vorabversion fertigstellen, den 1. Release mit diesem Ziel abnehmen | Zwei Veröffentlichungen machen mehr Arbeit als eine | 46, Umfang von 0.1.0 |

## Gates

| Gate | Datum | Urteil | Wer | Nächste Prüfung |
| --- | --- | --- | --- | --- |
| G1 | – | offen | – | Den Weg vom Konto bis zur Abnahme in beiden Betriebsarten bestätigen. |
| G2 | – | offen | – | Ziel an einer echten Idee durchspielen. |
| G3 | – | offen | – | R4 klären und den Umfang beider Betriebsarten abstimmen. |
| G4 | – | offen | – | Clickdummy der Konfiguration. |
| G5 | – | offen | – | [Wiederanlauf, Paketbindung und Schreibrechte](work-backlog-factory-anspruch-pruefung.md#was-noch-zu-belegen-ist) unabhängig prüfen. |
