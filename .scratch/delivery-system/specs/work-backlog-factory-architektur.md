# Software-Design der Work Backlog Factory

[Vom Wunsch zur Abnahme](work-backlog-factory.md) · [Einrichtung und Vorschau](work-backlog-factory-konfiguration.md) · [Beispieldurchlauf und Gegenproben](work-backlog-factory-ablauf.md)

Entwurf für das erste Inkrement. Die folgenden Verantwortlichkeiten und Schlüssel sind Vorschläge. Der Plan ändert weder ein Datenformat noch einen ausführbaren Workflow.

**Einordnung im Projekt.** Die [bestehende Factory](../../../GLOSSARY.md) ist ein Skill, mit dem ein Delivery Manager einen großen PR in Pakete zerlegt. Die hier beschriebene Work Backlog Factory ist eine Produktfunktion für viele Aufträge. Sie hält je Ticket den passenden PR zusammen. Das Einrichten aktiviert weder den Skill noch das gleichnamige GitHub-Label. Der Factory-Orchestrator führt den Backlog dauerhaft, der bisherige Autopilot startet einen Orchestrator für ein einzelnes Ticket.

**Gemeinsame Grenze.** [Vier Übergaben](work-backlog-factory-uebergaben.md#vier-gemeinsame-übergaben) verbinden Auftrag und Ausführung. Lokal erfüllt dieselbe Factory beide Rollen. Im Verbund führt die Main-Factory das Backlog und die zuständige Subfactory die Ausführung. Die folgenden Beispiele für Worker, Session-Dienst und Workspaces beschreiben die eigene Ausführung einer Factory.

## Drei getrennte Aufgaben

1. **Einrichten.** Ein wiederholbarer [Einrichtungsworkflow](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/issues/15-workflow-factory-einrichten.md) prüft Projekt, freigegebene Workflow-Fassung, Rollenbindungen, Rechte, Kapazität und konkurrierende Arbeit. Er pausiert für fehlende Freigaben. Gleiche Konfiguration ergibt dieselben Bindungen. Vor dem ersten Auftrag ist kein Modell nötig.
2. **Auswählen.** Der Factory-Orchestrator führt die fachliche Inbox, entscheidet über die Ticketreihenfolge und begründet die Auswahl. Sein Mini-Brain prüft die [festen Vorrangregeln](work-backlog-factory-ablauf.md#welcher-einsatz-startet) als Behavior Tree. Die Prioritäten des Menschen begrenzen seine Wahl. Die auftraggebende Factory ordnet ausführbare Arbeit. Die ausführende Factory bestätigt die Übernahme und hält genau eine Vergabe je freiem Platz fest.
3. **Ausführen.** Jeder neue Auftrag bindet die für alle ausgewählten Epics und Features aktive Fassung des Ticket-Workflows. Sie legt erlaubte Übergänge, Eingaben, benötigte Rollen und Fähigkeiten, Nachweise, Rechte und Rückwege fest. Die bestätigte Factory-Konfiguration besetzt die Rollen. Das System stellt den Workspace bereit. Der Worker erledigt die Arbeit und hält das Ergebnis im Ticket fest.

Die Einrichtung ist beendet, wenn die Factory betriebsbereit ist. Anschließend kann sie viele Tickets mit eigenen Läufen führen. Ein wartender Lauf blockiert keine anderen Tickets, sobald der bisherige Einsatz sicher ruht.

### Was der Workflow konfiguriert

Der gemeinsame Workflow legt die erforderlichen Schritte und Nachweise fest. Pro ausführender Factory werden die Rollen an geeignete Vorlagen und Rechte gebunden. Im Verbund sieht die Main-Factory die zugesagten Fähigkeiten und die Nachweise. Die interne Zuordnung der Worker braucht sie dafür nicht.

„Vom Wunsch zur Abnahme · 1“ verlangt die Rollen Orchestrator, Worker und menschliche Abnahme. Für Nordlicht schlägt die Factory Mia und die Worker-Vorlage „Produktarbeit“ vor. Beides kann der Mensch bei der Einrichtung ändern. Die gewählte Vorlage muss Umsetzung, Nacharbeit und getrennte Prüfung abdecken. Diese Schritte teilen sich die Kapazität und haben unterschiedliche Rechte.

| Workflow-Schritt | Empfänger | Eingabe | Erlaubte Wirkung und erwartete Rückgabe |
| --- | --- | --- | --- |
| Aufnehmen und einordnen | Orchestrator · hier Mia | Berechtigter Eingang, Prioritäten, Feature-Regeln und Bezug | Auftrag zuordnen, Kriterien mit Quellen festhalten, fehlende Entscheidung anfordern und Auswahl begründen. Keine Produktänderung. |
| Umsetzen oder nachbessern | Einsatz der Vorlage „Produktarbeit“ | Ticket, Kriterien, Basisstand, bei Nacharbeit der Befund | Nur im zugeteilten Workspace schreiben, Stand und Belege am Ticket melden. Keine eigenen Worktrees, keine Weitervergabe und kein Push. |
| Prüfen | Neuer Einsatz derselben Vorlage | Eingefrorene Lieferung und Kriterienfassung | Produkt nur lesen, freigegebene Prüfungen in isolierter Kopie ausführen, Urteil und Belege zum Stand melden. |
| Abnehmen oder zurückgeben | Mensch | Zusammengeführtes Ergebnis und Urteil | Lokal entscheiden oder begründete Änderung am selben Auftrag anfordern. |

Die Factory prüft die Anforderungen aller Schritte einer Rolle gemeinsam. Eine Vorlage, die nur für die Umsetzung passt, scheidet als Vorschlag aus. Eine ungeeignete eigene Wahl zeigt den konkreten Hinderungsgrund. Die Aktivierung wartet auf eine passende Besetzung und die benötigten lokalen Rechte.

### Vom Workflow zur ausführbaren Konfiguration

| Ebene | Bestehende Grundlage | Vorschlag für die Factory |
| --- | --- | --- |
| Prozess | [Veröffentlichte Workflow-Fassung](../../../docs/workflows.md), [Knoten und Bahnen](../../../src/shared/workflows/model.ts) | Pro Arbeitsschritt eine stabile Knoten-ID mit Rolle, erlaubter Spalte, geforderten Eingaben, Abschluss und Rückweg. Der Ablauf bleibt im Workflow. Die Factory hält Verweise. |
| Besetzung | `agentId` eines Agentenknotens, `suggestedAgentId` einer Bahn und [Agentenprofile](../../../.minimap/agents/) | Die Rolle verbindet die Schritte mit einer bestätigten Zuordnung zu Agent oder Vorlage. Ein Vorschlag ist austauschbar. Die menschliche Abnahme ist geschützt. |
| Ausführungsplan | [Ziele](../../../src/shared/workflows/effects.ts) und [lokale Rechte](../../../src/main/workflows/policy/plan.ts) je Aufgabe | Workflow-ID und Fassung, Knoten-ID, Rollenbindung, Profil- und Vorlagenrevision, Anbieter, Rechte je Schritt und Projektumfang zusammen prüfen. Das Ergebnis hat eine eigene Konfigurationsrevision. |
| Ticket-Lauf | [Laufjournal und Ereignisse](../../../docs/workflows.md#ereignisse-der-läufe) | Der Auftrag bindet diese Revision. Je Ausführung entstehen eigene Einsatz-ID, Session und Workspace. Die Priorität und laufende Sperren liest der Koordinator vor jeder Vergabe neu. |

**Anschluss an heutige Workflows.** Die [Modellprüfung](../../../src/shared/workflows/validation.ts) verlangt an einem Agentenknoten eine konkrete `agentId`. Die [Ermittlung der Rechte](../../../src/shared/workflows/effects.ts) liest diese Adresse. Der Vorschlag einer Bahn ersetzt sie nicht. Für die Factory soll die Einrichtung vor der Rechteprüfung jede Rollenkennung in ein konkretes Ziel je Schritt auflösen. Der lokale Ausführungsplan bindet die bestätigte Zuordnung an die Fassung. Eine Änderung der Auswahl erfordert eine neue Prüfung. Ein fest adressierter Fremdworkflow darf dabei weder heimlich umgeschrieben noch unter anderer Identität ausgeführt werden.

Eingaben aus der [Teamdatei](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/issues/13-teamdatei-mit-ort-und-rechten.md) können Vorschläge liefern. Die [Board-Konfiguration](../../../.minimap/workflow.json) liefert die Spalten. Sie enthält keinen ausführbaren Ticket-Prozess. Ein übereinstimmender Titel von Spalte und Knoten ist kein stabiler Verweis.

**Beispiel für einen gespeicherten Bezug.** Auftrag `export/17` verwendet die Konfigurationsrevision 4. Diese wählt die Fassung 1 des Ticket-Workflows und ordnet der Rolle „Worker“ die Vorlage „Produktarbeit“ in Revision 3 zu. Der Schritt „Prüfen“ verlangt eine neue Session und Leserechte an der Lieferung. U17 liefert E1. Erst bei der Vergabe entsteht der Prüfeinsatz P17 für E1. Eine neue Epic-Reihenfolge ändert, wann P17 starten darf. Auftrag und gewählte Fassungen bleiben erhalten.

**Vor der Aktivierung.** Der Kern prüft dieselben Regeln für Vorschau und Ausführung, wie in [ADR 0041](../../../docs/adr/0041-deklarative-entscheidungen.md) beschrieben. Jede ausführbare Verzweigung braucht ein Ziel, zulässige Rechte und einen Abschluss. Zu jedem Rückweg gehört eine Grenze oder eine konkrete Entscheidung. Profil, Vorlageninhalt und Anbieter müssen zur lokalen Freigabe passen. Für Fassung 1 muss dieselbe Vorlage mit eingeschränkten Rechten in einer frischen Session prüfen können. Andernfalls nennt der Plan den betroffenen Schritt und startet keinen Auftrag.

**Beim Aktivieren.** Ein Vergleich mit der gelesenen Konfigurationsrevision verhindert, dass zwei Fenster einander überschreiben. Ein identischer Auftrag liefert den bestehenden Stand zurück. Bei geänderten Rechten, Rollen oder Umfang verlangt die Factory eine aktuelle Vorschau. Die Umschaltung vom Autopiloten erfolgt erst nach bestätigtem Stillstand. Scheitert der Wechsel, bleibt die neue Vergabe gesperrt. Die Anzeige nennt, welcher Teil bereits ruht.

## Datenmodell und Zuständigkeit

| Gegenstand | Führender Stand und wichtigste Beziehungen |
| --- | --- |
| Projekt und Factory | Projektkennung, Factory-Kennung, aktive Fassung, Betriebsart, erlaubter Umfang. Eine Stelle führt den Rang je Backlog. Eine lokale Factory hat eigene Plätze. Eine Main-Factory im Verbund hat keine und kennt die freigegebenen Subfactories. |
| Konfiguration | Verweis auf den veröffentlichten [Workflow](../../../docs/workflows.md) mit Version und geprüfter Fassung, Orchestrator-Profil, Rollen und Vorlagen samt Revisionen, Grenzen je Schritt. Lokale Erteilungen bleiben beim Rechner. Die Datei selbst erteilt keine Rechte. |
| Prioritäten | Eine vom Menschen gepflegte Rangfolge der Epic-IDs und je Epic der Feature-Schlüssel, mit Revision. `spec.md` des Features liefert seine Epic-Zuordnung. Die Reihenfolge für die Factory wird ausdrücklich übernommen, eine Sortierung auf einem Gerät hat keine Wirkung. |
| Eingang und Auftrag | Factory, ursprüngliche Eingangskennung, Quelle, Nachrichten-ID der Zustellung, Faden, Absender, Art, Bezug, Auftrags-ID und Anforderungsrevision. Ein neuer Wunsch kann erst eine Klärung haben. Mehrere Eingänge können danach denselben Auftrag ergänzen. |
| Ticket und Draft | Das Ticket im Feature führt Kriterien, Spalte, Blockaden und Belege. Die lokale PR-Akte im eigenen Branch führt ID, Basis, Arbeitskopie und den Ticketpfad. Ein neuer Einzelauftrag bindet einen Ticketpfad an eine lokale PR-ID. Ein ausdrücklich gebildetes Paket referenziert die vorhandenen Paare und die gemeinsame Lieferung. Eine externe Nummer ist optional. |
| Übergabe | Stabile Auftrags-ID, auftraggebende Factory, freigegebene Empfänger, beteiligte Ticket- und Draft-IDs, Übergabefassung, Basis, Workflow- und Kriterienfassung. Eine Neuvergabe ersetzt die alte Fassung und behält die Auftrags-ID. |
| Anspruch | Projekt, Auftrag, Übergabefassung, zuständige Factory, Koordinator, gültiger Übernahmeversuch, Beleg und Zustand. Höchstens ein aktiver Anspruch je Ticket, auch im Paket. Lokal kann dieselbe Factory beide Rollen ausüben. |
| Rückfrage | Auftrag, Frage-ID, wartender Schritt, zuständiger Empfänger und bestätigte Antwort. Transport und Gerät ändern diese Kennungen nicht. |
| Kriterium und Quelle | Kriterium mit lokaler Kennung, erwartetem Verhalten und prüfbarem Beispiel. Herkunft über Dokument, Abschnitt und Fassung oder die bestätigte Antwort auf eine Frage. Die Kriterienfassung gilt gemeinsam für Umsetzung, Prüfung und Abnahme. |
| Lauf und Einsatz | Auftrag, Workflow-Fassung, Lauf-ID, Schritt, Versuch, Agentenprofil mit Revision, Session-ID, Workspace, erwarteter Arbeitsstand, zulässige Aktionen und Schreibgeneration. Ein Lauf hat viele Einsätze, ein Platz höchstens einen aktiven Einsatz. |
| Prüfauftrag | Auftrags-ID, Lieferstand, zugrunde liegende Basis, Kriterienfassung, Umsetzungseinsatz und separater Prüfeinsatz. Die Zahl der begonnenen Korrekturen und die Grenze aus der Workflow-Fassung gelten über alle Sessions dieses Auftrags hinweg. |
| Lieferung und Urteil | Stand der produktrelevanten Dateien, Kriterienfassung, Belegverweise, Umsetzungs- und Prüfeinsatz, Urteil und Grund. Reine Journal- und Prüfvermerke dürfen den geprüften Stand nicht selbst entwerten. |
| Veröffentlichung | Gesonderte Entscheidung mit Mensch, lokaler PR-ID, Ticket, Ziel-Repository, Basis, Branch, geprüftem Dateiumfang und Stand. Ein bestätigter externer PR ergänzt die lokale Akte. Die Entscheidung eines anderen Tickets wird nie übernommen. |

**Daten bleiben an ihrem Ort.** Das Feature Backlog zeigt fachlichen Zuschnitt und Ticketstand. Das Work Backlog zeigt die ausführbare Arbeit mit ihren PRs und dem nächsten Schritt. Beide lesen dieselben Verknüpfungen. Der Rückweg vom Ticket zur PR-Akte ergibt sich aus deren `tickets`-Liste. Es gibt keine erfundene GitHub-Nummer im Ticket. Die Factory kopiert weder Epics noch Ticketstatus in ein zweites Board.

**Lokaler Betrieb.** Der Desktop koordiniert Vergaben für alle Fenster und gekoppelten Geräte des Projekts. Das lokale Projektprofil hält die Aktivierung, Rangfassung, Reservierungen und das Factory-Journal. Gerät und CLI lesen denselben Stand. Nur der Desktop löst automatische Starts aus. Ist er offline, zeigt die Ansicht den letzten bekannten Stand mit Zeitpunkt. Eine Wiederverbindung gleicht offene Arbeit ab.

**Verbund.** Die Main-Factory kennt den Stand der Übergabe und den letzten bestätigten Bericht. Jede Subfactory verwaltet eigene Plätze, Sessions und Schreibrechte. Das Projekt führt einen Verweis auf die Lieferung. Die aktuelle Verbindung zu einem Konto bleibt im jeweiligen Profil. Es gibt keine Abfrage der internen Cloud-Sessions.

### Anspruch und Einsatz

Der **Anspruch** gibt einer Factory die Verantwortung für ein Ticket oder Paket. Ein **Einsatz** reserviert einen Platz für einen bestimmten Schritt. Ein beendeter Einsatz gibt den Platz frei. Der Anspruch bleibt zum Beispiel beim Wechsel von Umsetzung zu Prüfung oder während einer Frage bestehen.

1. **Anbieten.** Der Orchestrator prüft die aktuelle Reihenfolge, die Freigabe und jedes Mitglied des Auftrags. Er sichert genau eine Übergabefassung. Rücknahme und Übernahme beziehen sich auf dieselbe Fassung.
2. **Übernehmen.** Eine freie ausführende Factory ruft die nächste passende Arbeit ab. Am verbindlichen Speicherort kann genau eine Factory den Anspruch erhalten. Die Übernahme prüft Angebot, aktive Ansprüche und die Mitgliedschaft im Paket gemeinsam. Ist die Antwort unklar, den vorhandenen Anspruch abgleichen. Ein lokaler Eintrag allein kann keine verteilte Übernahme bestätigen.
3. **Ausführen.** Nur die zuständige Factory reserviert einen Platz. Sie prüft Anspruch, Eingaben, Rolle und Rechte vor jedem Start. Eine neue Antwort kann die Kriterien ändern. Sie ändert weder den Auftrag noch von sich aus die zuständige Factory.
4. **Rückmelden.** Nur eine Lieferung zur gültigen Vergabe, Basis und Kriterienfassung darf zur Review angeboten werden. Für denselben Lieferstand wird dieses Angebot einmal gespeichert. Die Antwort auf eine frühere Fassung bleibt als Verlauf erhalten.
5. **Neu vergeben.** Bei Wechsel oder Übernahme durch einen Menschen erst den Zwischenstand und das Ende des Schreibrechts bestätigen. Die bisherige Vergabe abschließen, bei einer Neuvergabe die Übergabefassung erhöhen. Ein verspäteter Bericht darf die neue Vergabe weder abschließen noch entsperren.

**Wiederholung erkennen.** Pro Projekt bezeichnet `Auftrag + Übergabefassung` genau eine Vergabe. Die empfangende Factory ist Teil des bestätigten Ergebnisses. Sie darf nicht Teil des Schlüssels sein, unter dem zwei Bewerber den gleichen Anspruch anfordern. Eine zweite Anfrage derselben Factory liefert den vorhandenen Beleg zurück. Eine andere sieht „Bereits übernommen“.

- Eine Antwort bezieht sich auf Auftrag und Frage-ID. Sie schließt nur die offene Frage beim aktuellen Empfänger. Eine alte Vergabe kann die Frage nach einer Übergabe nicht eigenmächtig schließen.
- Die Meldung zur Review bezieht sich zusätzlich auf Basis, Lieferstand und Kriterienfassung. Eine zweite Zustellung zeigt dieselbe Meldung. Ändert sich einer dieser Bezüge, braucht der Mensch ein aktuelles Urteil.
- Unbekannte Vertragsfassungen oder widersprüchliche Daten unter derselben Kennung bleiben sichtbar und lösen keine Übernahme aus. Der Abgleich bewahrt den letzten bestätigten Stand.

**Vergabe bei geschlossenem Tablet.** Die [Vergaberegel für Ticket 49](work-backlog-factory-anspruch.md#welcher-versuch-zählt) bindet das ganze Paket mit einem Übergang. Der lokale Koordinator speichert ihn im Projekt. Im Verbund nutzen die Subfactories die bestätigte Reihenfolge im gemeinsamen Kanal. Der [Vergleich mit der Branch-Regel](work-backlog-factory-anspruch-pruefung.md#was-git-allein-entscheidet) zeigt, weshalb die Bestätigung eines einzelnen Pushs nicht genügt. Die technische Durchsetzung an allen Startwegen ist offen.

**Versionswechsel.** Neue Aufträge erhalten die neu aktivierte Fassung. Laufende behalten ihre geprüfte Fassung. Gegen aktuelle Rechte wird vor jedem Schritt erneut geprüft. Bei Entzug hält der betroffene Schritt an. Umstellen eines laufenden Auftrags erfordert eine sichtbare Übergabe mit Zuordnung der alten und neuen Schritte.

## Vom Projektchat in die Factory

**Vorschlag für die Integration.** Der [Projektchat](../../remote-control/specs/projektstart/orchestrator.md) bleibt bei Minimap. Die aktive Factory hat mit Mia einen eigenen Orchestrator. Beide zeigen denselben Auftrag mit den für die jeweilige Person erlaubten Angaben. Der Weg der Nachricht bestimmt, wer antworten soll.

| Wo du schreibst | Wer den Auftrag führt | Was im anderen Eingang erscheint |
| --- | --- | --- |
| In der Factory-Inbox | Mia nimmt den Wunsch direkt auf. | Minimap erhält einen Reporting-Verweis mit Absender, Ziel und Status. Inhalte erfordern Leserecht. |
| Im Projektchat mit Ziel „Factory“ | Minimap beauftragt Mia und merkt sich die Auftragskennung. Mia führt das zugehörige Ticket. | Der Factory-Faden zeigt den Auftrag. Ergebnis und Belege gehen an Minimap als direkten Auftraggeber zurück. |
| Im Projektchat ohne eindeutiges Ziel | Minimap klärt bei Bedarf, ob es um eine neue Aufgabe, Feedback oder eine Auskunft geht. | Erst die tatsächliche Beauftragung erreicht Mia. Das Lesen des Tagesüberblicks löst keine Arbeit aus. |

**Gegenprobe.** Du sendest den CSV-Wunsch an die Factory und beantwortest Q17 später im Projektchat. Die Antwort gilt für dieselbe Frage und dasselbe Ticket. Sie ist kein zweiter Wunsch. Ein Statusverweis kann die Anzeige aktualisieren, aber weder einen Auftrag noch eine automatische Antwort auslösen.

Der erste Empfänger vergibt eine stabile Kennung für den Eingang. Bei einer Weitergabe bleibt sie erhalten, auch wenn der Transport eine neue Nachrichten-ID erzeugt. Die Factory sichert je Projekt, Factory und ursprünglichem Eingang höchstens eine Aufnahme. Identische Texte aus zwei bewussten Eingaben haben verschiedene Kennungen. Bei unklarem Bezug fragt der Empfänger nach. So bleibt die [asynchrone Inbox](../../remote-control/specs/projektstart/ereignisse.md) auch bei Wiederholung und Gerätewechsel eindeutig.

## Vom Eingang zum lokalen Paar

```mermaid
sequenceDiagram
  actor M as Mensch
  participant I as Inbox
  participant F as Factory
  participant B as Ticket und PR
  participant W as Workflow
  participant S as Session-Dienst
  M->>I: Wunsch im Factory-Faden
  I-->>F: Eingang mit Nachrichten-ID
  F->>F: Absender, Bezug und Umfang prüfen
  opt Auftrag oder Feature noch unklar
    F->>I: Bezug im Faden klären
    I-->>F: Antwort auf dieselbe Frage
  end
  F->>B: Lokales Paar unter Auftrags-ID sichern
  B-->>F: Ticketpfad, PR-ID und Arbeitsstand
  F->>I: Ticket und Draft verlinken
  F->>B: Kriterien mit Quellen erfassen
  opt Fachliche Regel fehlt
    F->>I: Frage Q17 am vorhandenen Ticket
    I-->>F: Klärende Antwort auf Q17
    F->>B: Kriterien am selben Ticket ergänzen
  end
  F->>F: Lokale Übernahme für den gewählten Auftrag bestätigen
  F->>W: Umsetzung mit gültigem Anspruch reservieren
  W->>S: Umsetzung mit zugeteiltem Workspace
  S-->>B: Ergebnis und Belege zu Stand E1
  B-->>F: Änderung am Ticket
  F->>W: Nach neuer Auswahl Prüfung von E1
  W->>S: Frischer Prüfeinsatz
  S-->>B: Urteil zu E1
  B-->>F: Urteil und Stand abgleichen
  F->>I: Ein Ergebnis zur Abnahme
```

Der Ablauf zeigt den lokalen Erfolgsfall. Im Verbund tritt an die Stelle der lokalen Übernahme der bestätigte Anspruch einer Subfactory. Die Main-Factory erhält das Ergebnis über denselben Auftrag. Jede erneute Vergabe durchläuft dieselbe Auswahl. Die Antwort muss die Frage tatsächlich klären. Feedback zu bestehender Arbeit durchläuft keine Neuanlage.

**Übergabe zwischen Workflow und Orchestrator.** Sobald der nächste Knoten einen Worker braucht, hält der Ticket-Lauf seinen Bedarf fest und wartet. Die Factory vergleicht alle offenen Bedarfe, reserviert höchstens einen und erlaubt nur diesem Schritt den Start. Damit kann ein anderer Lauf vor der Prüfung an die Reihe kommen. Eine Rückgabe wird erst nach gesichertem Stand und abgegebenem Schreibrecht wirksam. Die Freigabe des Platzes und das Vormerken des nächsten Bedarfs gehören zum selben lokalen Übergang. Bei einem Abbruch zwischen beiden rekonstruiert der Abgleich die fehlende Seite aus dem gespeicherten Übergang.

### Anlage mit Wiederanlauf

- **Eingang sichern.** Der lokale Koordinator prüft Berechtigung, ursprünglichen Absender, Weitergabe und Faden. `(Factory, Quelle, Nachrichten-ID)` erkennt eine erneute Zustellung. Die ursprüngliche Eingangskennung verbindet die Wege durch Projektchat und Factory. Eine widersprüchliche Herkunft oder ein geänderter Inhalt unter derselben Kennung führt zur Klärung.
- **Vorbereiten.** Für einen klaren neuen Auftrag werden lokale Auftrags-ID, Ticketpfad, PR-ID, Basis, Branch und Worktree gemeinsam reserviert. Die Nummer wird gegen vorhandene Tickets und offene Reservierungen aller beteiligten Arbeitskopien geprüft. Bei Kollision keine Datei überschreiben. Der Zustand „Wird angelegt“ ist noch nicht ausführbar.
- **Zusammenführen.** Ein einziger Schreiber legt Branch und Worktree an, schreibt dort Ticket und PR-Akte, prüft die Verknüpfung und bestätigt das Paar im lokalen Journal. Dateien und Git bilden keine gemeinsame Transaktion. Nach einem Abbruch werden bereits bestätigte Schritte anhand derselben IDs wiedererkannt und nur fehlende Schritte ergänzt. Ein fremder oder widersprüchlicher Stand stoppt die Anlage.
- **Bestand übernehmen.** Bei einem ausdrücklich einbezogenen Ticket ohne Draft legt die Factory nur den fehlenden Draft an. Für ein bereits passendes lokales Paar übernimmt sie die vorhandene Identität. Gemeinsame Alt-PRs mit mehreren Tickets, doppelte Bindungen oder eine laufende fremde Bearbeitung bleiben zur Klärung stehen. Es gibt keine automatische Aufteilung oder Migration.
- **Lokal bleiben.** Es gibt beim Anlegen keinen Push, keinen GitHub-Anspruch und keinen öffentlichen Kanalbeitrag. Bei fehlender lokaler Git-Basis zeigt die Einrichtung die fehlende Voraussetzung. Ohne KI bleiben manuelle Zuordnung, Ticketführung und Übernahme möglich.

### Wann ein Auftrag ausführbar wird

**Aufnahme.** Sind neuer Auftrag und Feature eindeutig und im aktiven Umfang, sichert die Factory das lokale Paar. Beide Links erscheinen unmittelbar im Faden. Die Anlage allein belegt keinen Worker-Platz. Ist der Bezug selbst unklar, bleibt der Eingang zunächst im Faden.

**Kriterien.** Der Orchestrator stellt aus den zugänglichen Quellen prüfbare Kriterien zusammen. Im [Beispiel mit Q17](work-backlog-factory-ablauf.md#wenn-bei-j02-eine-regel-fehlt) fehlt eine fachliche Regel. Eine Frage mit Bezug zu Auftrag und offenem Punkt hält das Ticket in Klärung. Der Entwurf enthält die belegten Kriterien. Geschützte Inhalte aus einem Chat dürfen dabei nicht ins Repository gelangen. Das Ticket enthält nur die für diesen Empfängerkreis freigegebene Regel und einen berechtigungsgeprüften Verweis.

**Auswahl.** Die Factory kann einen Auftrag zur Umsetzung auswählen, wenn das Paar vollständig ist, die Kriterien belegt sind und keine Pflichtfrage offen ist. Die Antwort aktualisiert die Kriterienfassung und schließt die passende Frage einmal ab. Der Koordinator prüft den aktuellen Stand erneut. Nach einem Neustart zwischen Antwort und Ticketänderung wird die fehlende Aktualisierung nachgeholt. Meldungen über eine Antwort allein reichen für den Start nicht aus.

**Anschluss ans Board.** Ein neues Ticket beginnt laut [Ticketformat](../../../docs/agents/issue-tracker.md#fields-the-board-manages) mit `needs-triage`. Der Vorschlag für die Factory nutzt `needs-info` bei fehlenden Regeln und `ready-for-agent` für einen vollständigen Auftrag. Die [Spaltenzuordnung](../../../.minimap/workflow.json) liefert hier `clarify` und `ready`. `needs-info` hat in der [Spaltenauswahl](../../../src/shared/workflow/board.ts) Vorrang vor einem alten `stage`-Wert. Beim Wechsel zu `ready-for-agent` muss der Dienst einen veralteten Spaltenwert entfernen oder passend setzen. Die Auswahl prüft stets auch den Auftrag.

## Ticket-Workflow der ersten Fassung

Die Spalte `stage` eines Tickets, sein Triage-Status, die Stufe des PRs und der ausführbare Workflow-Schritt sind verschiedene Größen. Die [Board-Konfiguration](../../../.minimap/workflow.json) liefert die Spalten. Der Workflow validiert ihre Zuordnung bei der Einrichtung. Eine Bewegung der Karte allein ist kein Startrecht.

| Situation | Schritt und zuständige Rolle | Erlaubter Übergang |
| --- | --- | --- |
| Auftrag oder Feature unklar | Orchestrator klärt den Bezug im Faden | Kein neues Paar bis zur Zuordnung. Feedback bleibt am bestehenden Auftrag. |
| Neuer Auftrag eindeutig zugeordnet | Orchestrator legt das lokale Paar an und dokumentiert Kriterien mit Quellen | Bei offener Regel nach `clarify`, sonst nach `ready`. Kein vorbereitender Worker. |
| `clarify` · Regel fehlt | Orchestrator stellt die Frage am Ticket | Das Paar bleibt erhalten. Erst wenn die Antwort die Lücke schließt, Kriterien aktualisieren und erneut bewerten. |
| `ready` · Paar und Kriterien vollständig | Orchestrator prüft Rang, Blockaden und Rechte. Genau eine Factory bestätigt die Übernahme. | Erst die zuständige Factory reserviert einen freien Platz für die Umsetzung. PR im Beispiel in `in-development`. |
| `build` · Umsetzung | Worker erhält eigenen Einsatz mit begrenztem Schreibrecht und zugeteiltem Workspace | Belege und Lieferstand sichern, Schreibrecht abgeben, dann `verify`. |
| Fachliche Rückfrage | Direkt beauftragender Orchestrator entscheidet im eigenen Rahmen oder reicht dieselbe Frage weiter | Schritt, Einsatzbezug und Rückkehrpunkt erhalten. Nach Antwort erneut einplanen, nicht sofort losschreiben. |
| `verify` · Prüfung offen | Frischer Einsatz aus derselben Vorlage, getrennte Session und frische Arbeitskopie des Lieferstands | Urteil mit Kriterienbezug. Der Prüfer darf weder Produktänderungen vornehmen noch seine eigene Freigabe erteilen. |
| `verify` · erster fachlicher Befund | Orchestrator plant genau eine Korrektur ein | Dasselbe Ticket und derselbe Draft gehen erneut über die Auswahl in die Umsetzung. Neuer Stand, frische Prüfung. |
| `verify` · erneuter Befund | Orchestrator legt den aktuellen Stand und beide Befunde im selben Faden vor | Auf menschliche Entscheidung warten. Keine weitere automatische Korrektur. Der frei gewordene Platz steht anderen Tickets zur Verfügung. |
| `verify` · Urteil positiv | Orchestrator bündelt Ergebnis und Urteil, PR zur Durchsicht in `in-review` | Warten auf menschliche Abnahme. Ein positives Urteil schließt nichts. |
| Abgenommen oder zurückgegeben | Mensch bestätigt den Stand oder gibt Feedback | Abnahmebeleg lokal sichern oder neue Kriterienfassung einplanen. `closed` erst bei gesondertem gültigem Abschluss. |

**Trennung der Prüfung.** Der konfigurierte Worker bleibt derselbe Agent. Der Umsetzungseinsatz und der Prüfeinsatz haben eigene Kennungen, Aufträge, Verläufe und Workspaces. Der Prüfer erhält Kriterien, Ausgangsbasis, unveränderte Lieferung und Belege, keinen privaten Chat der Umsetzung. Ein separater Ergebniskanal nimmt sein Urteil entgegen. Reicht die Trennung für eine projektspezifische Prüfregel nicht aus, bleibt die Prüfung offen. Ein neues Fenster allein ist kein unabhängiger Prüfer.

### Welches Urteil gilt?

Das Abnahmeangebot verbindet den aktuellen Auftrag mit **Basis, Lieferstand und Kriterienfassung**. Der Prüfeinsatz gibt genau diese Werte mit seinem Urteil zurück. Vor Anzeige und Bestätigung gleicht die Factory die Werte erneut ab.

| Rückgabe oder Ereignis | Wirkung am Ticket |
| --- | --- |
| Passendes positives Urteil mit allen geforderten Belegen | Genau ein Angebot zur Abnahme in der Inbox. Die Entscheidung gilt nur für diesen Stand. |
| Fachlicher Befund | Dasselbe Ticket mit Gegenbeleg erneut einplanen, solange die Grenze es erlaubt. Ein bestätigter Korrekturstart zählt einmal. Danach braucht es eine frische Prüfung. [Beispiel mit E1 und E2](work-backlog-factory-ablauf.md#wenn-p17-einen-fehler-findet) |
| Prüfumgebung fehlt oder Prüfung bricht ab | Prüfung offen mit Grund. Kein fachlicher Befund, keine automatische Änderung am Produkt. Erst nach Klärung erneut prüfen. |
| Kriterien, Basis oder Produktdateien ändern sich während der Prüfung | Altes Urteil im Verlauf erhalten. Offenes Angebot zurückziehen, geänderten Umfang neu bewerten und vor Abnahme erneut prüfen. |
| Doppelte Rückgabe oder verspätete Meldung eines abgelösten Einsatzes | Den vorhandenen Beleg zuordnen oder die Abweichung im Journal vermerken. Keine neue Vergabe, kein weiterer Verbrauch eines Korrekturversuchs. |

Ein Fehler im Prüflauf ist kein Beleg für einen Fehler im Produkt. Der Orchestrator darf weder ein fehlendes Urteil ersetzen noch durch Umbenennen des Auftrags eine weitere Korrekturschleife eröffnen.

### Wie die Factory lokal prüfen kann

1. **Lieferung sichern.** U17 meldet, was erledigt ist. Minimap liest die tatsächliche Änderung gegen die bekannte Basis und bindet sie an die Kriterien. Zum Stand E1 gehören auch neu angelegte oder gelöschte Dateien im Auftrag. Kann die Lieferung nicht vollständig und isoliert bereitgestellt werden, bleibt sie offen. Ein Satz wie „alle Tests grün“ genügt nicht.
2. **Prüfauftrag vergeben.** Genau eine Stelle darf die Prüfung für denselben Auftrag, Stand und dieselben Kriterien starten. Die [automatische unabhängige Prüfung](../../../src/main/independent-review/automatic-review.ts) kann auf die Prüfspalte reagieren. Für ein Factory-Ticket muss sie dieselbe Reservierung beachten. Ein bereits laufender fremder Prüfeinsatz führt zum Abgleich. Der globale Schalter bleibt unverändert.
3. **Belege unterscheiden.** P17 bewertet die fachlichen Kriterien an der isolierten Lieferung. Der [Projektstand](../../../docs/workflows.md#lokale-checks) kennt zusätzlich lokale Checks. Ein [PR-Check](../../../src/shared/checks/standing.ts) zählt nur für seinen passenden Commit und seine Fassung ohne weitere Änderungen. Eine lokale Lieferung vor dem Commit kann ein Urteil zu E1 tragen. Sie hat damit noch keinen bestandenen PR-Check. Ein erforderlicher fehlender Nachweis bleibt sichtbar.
4. **Entscheidung vorlegen.** Der Koordinator prüft den Rückgabebezug. Ein vollständiges Urteil ist eine Empfehlung. Abnahme, Rückgabe und Übernahme eines unabhängigen Urteils bleiben beim [Menschen](../../../src/main/ports/board-decisions.ts). Eine Korrektur im laufenden Ticket-Workflow trifft keine dieser Board-Entscheidungen.

**Integrationslücke.** Die [geprüften Bedingungen](../../../src/shared/workflows/facts.ts) eines Promptschritts lesen derzeit GitHub. Eine freie Modellausgabe ist ebenfalls keine bestätigte Workflow-Eingabe. Für die Factory braucht es einen lokal prüfbaren Abschluss mit Bezug zu Auftrag, Einsatz, Lieferung und Belegen. Fehlt er, wartet der Schritt. Auch die [Autopilot-Vorlage](../../../.minimap/templates/automatisch-umsetzen.md) fordert ausdrücklich zum Push auf. Eine eigene Worker-Anweisung muss auf den zugeteilten Workspace und die lokale Rückgabe beschränkt sein. Ausschlaggebend sind die technisch durchsetzbaren Rechte.

## Journal, Ereignisse und Inbox

Die Inbox hält fest, wer wem antworten soll. Das **Factory-Journal** erklärt dauerhaft den Zusammenhang zwischen Absicht, Entscheidung, Auftrag und Wirkung. Das **Laufjournal** führt die Schritte des Workflows. Der [Ereignisstrom](../../../docs/adr/0027-ereignisse-als-typisierter-strom-mit-journal.md) meldet Änderungen. Seine begrenzte Historie eignet sich nicht als einzige Ablage für Entscheidungen.

Ein Factory-Journaleintrag trägt eine laufende Nummer, Zeitpunkt, Akteur, Eingangs- oder Ursachenkennung, Auftragsbezug, Entscheidung, Begründung, Revisionen und Verweise auf betroffene Objekte. Der Originaltext bleibt im berechtigten Faden. Eine spätere Korrektur ergänzt den Verlauf. Ein entfallenes Leserecht verbirgt auch geschützte Inhalte in abgeleiteten Ansichten. Das Projekt erhält über Minimap als Reporting Root Verweise mit Absender, Ziel und Status. Vollständige Ergebnisse gehen an den jeweiligen Auftraggeber.

| Bestehender Anlass im [Katalog](../../../docs/ereignisse.md) | Was die Factory nachliest | Was einen Einsatz rechtfertigt |
| --- | --- | --- |
| `inbox.message-received` | Herkunft, Berechtigung, Adressat, Faden, bereits bearbeitete Nachrichten-ID | Nur ein neuer, an diese Factory gerichteter Auftrag oder Klärungsbedarf. Reine Information braucht keine Antwort. |
| `inbox.message-answered` | Ursprüngliche Frage und die bestätigte Antwort | Nur der Wechsel von offen zu beantwortet darf den wartenden Schritt wieder einplanen. Ein zweites Eingangssignal bewirkt nichts. |
| `ticket.created`, `ticket.changed`, `ticket.moved`, `ticket.review-changed` | Aktueller Ticketstand, Auftrag, Kriterienfassung und belegtes Urteil | Nur ein zulässiger neuer Übergang. Der eigene Journal- oder Ticketvermerk allein löst keinen Folgeprompt aus. |
| `workflow.run-started`, `workflow.run-waiting`, `workflow.run-resumed`, `workflow.run-ended` | Laufjournal, bestätigter Schritt, Ergebnis und Schreiber | Platz nur nach eindeutigem Übergang freigeben. Ein beendeter Prozess ist kein positives Prüfurteil. |
| `workflow.task-ended` | Knoten, letzter Prüfpunkt, aktiver Einsatz und belegte Wirkung | `completed` erlaubt den Abgleich. `unknown` hält den Platz bis zur Klärung. Ein späterer eindeutiger Ausgang wird demselben Versuch zugeordnet. |
| `workflow.activation-changed` und `access.ended` | Wirksame Aktivierung und aktuelle lokale Rechte für die gebundene Fassung | Betroffene Vergaben sperren oder nach bestätigter Aktivierung neu bewerten. Eine erneute Aktivierung erteilt kein fehlendes Einzelrecht. |

Rangänderungen, Pause und Übernahme sind autorisierte Befehle. Nach dem Speichern stoßen sie eine Neubewertung an. Ereignisse melden Fakten. Sie übertragen keine Rechte. Lokal ergänzt ein Abgleich beim Start und nach Lücken den Ereignisstrom. Im Verbund prüft der Koordinator zusätzlich den bestätigten Anspruch und die freigegebenen Meldungen. Der Kanal bleibt eine eigene Quelle. Ein Signal kann den Abgleich anstoßen. Nur ein geprüfter Zustandswechsel darf die nächste Aktion auslösen.

### Schutz vor Prompt-Pingpong und Doppelstarts

1. Der Koordinator bündelt gleichzeitige Änderungen je Projekt. Das Mini-Brain vergleicht den letzten bestätigten Stand mit offenen Handlungen. Ein Lesebeleg, ein Reporting-Verweis oder ein unveränderter Wartezustand beendet den Durchlauf ohne Modell.
2. Eine Frage hat eine ID, einen offenen Empfänger und genau einen bestätigten Abschluss. Weitergabe ersetzt den Empfänger. Eine fachliche Antwort und eine geschützte Freigabe sind unterschiedliche Handlungen. Keine Kette automatischer Empfangsbestätigungen.
3. Vor dem Start werden Platz, Ticket und Schritt gemeinsam reserviert. Der Schlüssel besteht aus Auftrag, Übergabefassung, Workflow-Fassung, Schritt, Eingangsrevision und Versuch. Ein neuer Versuch braucht einen dokumentierten Grund. Erneute Zustellung verwendet den vorhandenen Versuch.
4. Eine unbestätigte Startanfrage wird mit Laufjournal und Session-Dienst abgeglichen. Der vorhandene Startbefehl ist nicht idempotent. Bleibt der Ausgang unklar, hält die Factory den Platz und zeigt „Start klären“. Ein Timeout allein startet keinen zweiten Lauf.
5. Bei Pause bleiben Eingänge erhalten. Vor einer Übernahme müssen die bisherige Session und ihr Schreibrecht sicher ruhen. Eine neue Schreibgeneration verhindert die Übernahme verspäteter Ergebnisse. Entzug am Dateisystem oder beim Anbieter muss nachweisbar sein. Andernfalls wartet die Übergabe auf manuelle Bestätigung des Stillstands.
6. Nach einem abgelaufenen Ereigniscursor gleicht die Factory offene Fragen, lokale Paare, Rangfassung, Übergaben, Ansprüche, Platzreservierungen und Läufe ab. Sie aktualisiert die Sicht aus den führenden Daten. Das Abspielen des Journals darf keine Schreibaktion wiederholen.

## Anschluss an Minimap

| Anknüpfung | Grenze des Entwurfs |
| --- | --- |
| [Ein Schreiber je Inbox](../../../docs/adr/0020-ein-koordinator-je-agent-inbox.md) und [Kanal der Factory](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/specs/kanal-in-der-inbox.md) | Projektchat und Factory-Inbox verwenden dieselbe ursprüngliche Eingangskennung. Ein optionaler Git-Kanal bleibt eine eigene Quelle. Abgleich allein führt zu keiner Zustellung an Agenten. Ein Name im Kanal bestätigt weder eine menschliche Priorisierung noch eine Freigabe. |
| [Board-Befehle](../../../src/shared/agent-api/operations/work-with-the-board.ts) und [Workflows](../../../src/shared/agent-api/operations/start-a-workflow.ts) | `board.create-ticket` und `workflows.start` sind beide als nicht idempotent markiert. Erneutes Senden kann weitere Objekte erzeugen. Die koordinierte Aufnahme, die Vergabesicherung und der Wiederanlauf brauchen eigene Prüfungen. CLI und MCP benutzen dieselben Regeln wie die Oberfläche. |
| [Lokaler PR und Ticketbezug](../../../docs/adr/0036-ideen-und-pull-requests-in-markdown.md) und [Verknüpfungsoperation](../../../src/shared/plugins/pull-requests/operations.ts) | Das vorhandene Modell erlaubt mehrere Tickets je PR. Die 1:1-Regel gilt für neue Einzelaufträge. Ein Paket erfordert eine ausdrückliche Zuordnung. `pull-requests.link-tickets` verknüpft bestehende Datensätze. Es ist kein Befehl für eine vollständige Neuanlage. |
| [Session-Zielbild](../../../docs/adr/0066-zielbild-der-session.md), [PR 30](https://github.com/Luis85/Minimap-Fork/pull/30) und [Projektstart](../../remote-control/specs/projektstart.md) | Minimap bleibt projektweiter Ansprechpartner. Der Factory-Orchestrator beauftragt, der Ticket-Workflow startet über den Session-Dienst. Dieser führt das Register. Der Worker bleibt Owner seines Chats. Hat der Mensch im Worker-Chat geschrieben, darf der Workflow ihn nicht mehr selbst anhalten. Die Vergabe wartet auf eine sichere Übergabe. |
| [Arbeitsstände](../../../docs/adr/0032-arbeitsstaende-und-worktrees.md), [bestätigter Git-Baum](../../../docs/adr/0023-bestaetigter-commit.md) und [PR-Plattform](../../../docs/adr/0058-pull-requests-ueber-eine-plattform.md) | Eine Lieferung ist ein prüfbarer lokaler Stand. Das Einrichten erteilt keine pauschale Commit- oder Push-Freigabe. Veröffentlichung nutzt den vorhandenen Weg mit bestätigtem Konto, Ziel und Inhalt. Auch spätere Änderungen an einem veröffentlichten Draft bleiben bis zur jeweiligen Übertragung lokal. |
| [Ein Rechner je PR](../../../docs/adr/0052-ein-rechner-beansprucht-einen-pull-request.md) und [F4 zur Pause des Autopiloten](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/specs/factory-am-backlog.md) | Die Rechnerreservierung des PR-Autopiloten bleibt bestehen. Ein fremder oder ungeklärter Anspruch sperrt das Ticket auch für die Factory. Ein veröffentlichter Draft startet keinen zweiten Bearbeitungsweg. |

## Vor dem Bau nachweisen

- **Bestand und Rechte.** Wie reserviert der lokale Koordinator Ticketpfade über Worktrees hinweg? Wie erkennt er ein vorhandenes Paar und sperrt unvollständige Anlagen für andere Starter?
- **Vergabe.** Alle [Startwege und Altansprüche](work-backlog-factory-anspruch.md#wer-tatsächlich-schreiben-darf) abgleichen. Herkunft der Einträge, ununterbrochene Reihenfolge und Ausschluss eines zweiten Koordinators bei ungewissem Start nachweisen.
- **Übergabe.** Wie wird ein Schreibrecht je unterstütztem Anbieter tatsächlich beendet? Bis zum Nachweis startet keine zweite schreibende Session.
- **Prüfstand.** Wie bleiben Produktänderung und Kriterien unter demselben Prüfbezug überprüfbar, auch wenn Belege anschließend ins Ticket geschrieben werden?
- **Veröffentlichung.** Die Vorschau muss die tatsächlich übertragenen Commits und Dateien zeigen. Private Journalinhalte und fremde Aufträge dürfen nicht mitgehen. Nach unklarer Netzantwort erst den vorhandenen Draft suchen, bevor ein weiterer Versuch zugelassen wird.

Der [Probelauf eines echten Teams](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/issues/05-probelauf-mit-echten-sessions.md) bleibt ein eigener Auftrag. Die Beispiele hier beschreiben erwartetes Verhalten.
