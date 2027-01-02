# Work Backlog Factory

[Überblick über die Entwürfe](../spec.md#work-backlog-factory) · [Einrichtung](work-backlog-factory-konfiguration.md) · [Beispiel](work-backlog-factory-ablauf.md) · [Software-Design](work-backlog-factory-architektur.md)

**Du priorisierst Epics und Features. Die Factory macht aus einem klaren Wunsch ein Ticket mit lokalem Draft-PR und führt es Schritt für Schritt bis zu deiner Abnahme.**

Designentwurf vom 01.01.2027 · Delivery System S · Profilvorschlag `komplex` wegen der Grenzen zwischen Backlog, Workflows, Sessions und Schreibrechten. [Designticket 36](../issues/36-work-backlog-factory-entwerfen.md) · [Lokaler Draft-PR](../../../.minimap/pull-requests/pr-delivery-system-s-work-backlog-a62e594.md)

[Zwei Betriebsarten, dieselben Übergaben](work-backlog-factory-uebergaben.md) · [Vom Konto bis zur laufenden Factory](work-backlog-factory-reise.md)

## Ein Auftrag

> Bitte ergänze den CSV-Export um eine Spalte für den Status.

Im Projekt Nordlicht ist der CSV-Export bereits priorisiert. Die Factory bestätigt den Eingang, verknüpft das neue Ticket mit seinem lokalen Draft-PR und zeigt, wann es an die Reihe kommt. Eine zweite Eingabe zum gleichen Ticket ergänzt den Auftrag. Die ausführende Factory setzt für die Prüfung eine frische Session derselben Worker-Vorlage ein. Du bekommst ein Ergebnis mit Prüfurteil und entscheidest über Abnahme und Veröffentlichung getrennt.

[Offene Regel am Ticket klären](work-backlog-factory-ablauf.md#wenn-bei-j02-eine-regel-fehlt) · [Entscheidungen für das erste Inkrement](#entscheidungen)

## Wie die Entwürfe zusammenhängen

Die [Produktvision](../../../VISION.md) beschreibt Minimap als lokalen Orchestrator von der Idee bis zum Produkt. Der [Projektstart mit Remote Control](../../remote-control/specs/projektstart.md) führt in den Projektchat. Dort laufen die Rückmeldungen der Agenten zusammen. Der [Session-Dienst](../../remote-control/specs/projektstart/architektur.md#abgleich-mit-pr-30) führt das Register. Die Factory übernimmt [gezielt an sie gerichtete Aufträge](work-backlog-factory-architektur.md#vom-projektchat-in-die-factory) und macht die Arbeit am Ticket nachvollziehbar.

## Problem

Ein Wunsch kann als Nachricht, Ticket und PR auftauchen. Heute muss jemand die drei Stellen zusammenhalten, den nächsten Bearbeiter bestimmen und nach einer Rückfrage wieder einsteigen. Eine sortierte Liste allein sagt nicht, welcher Schritt gerade ausführbar ist. Eine freie Session allein hat keinen Auftrag.

## Hypothese

Wenn die Factory Aufnahme, Auswahl und Übergaben nachvollziehbar verbindet, reicht bei einem klaren Wunsch eine Nachricht bis zum geprüften Vorschlag. Die Person, die das Projekt führt, behält die Kontrolle über Priorität, Eingriffe und Veröffentlichung.

## Ziel

Im Probelauf zum CSV-Export siehst du in beiden Betriebsarten ein Ticket und seinen lokalen Draft. Du kannst nachvollziehen, wer die Arbeit übernommen und wer sie getrennt davon geprüft hat. Ergebnis und Urteil kommen zusammen bei dir an. Über die Veröffentlichung entscheidest du am Ticket.

## Das erste Inkrement

**Lokal** arbeitet eine Factory mit einem Orchestrator und einer wiederverwendbaren Worker-Vorlage. Ein Platz reicht für die getrennten Einsätze. **Im Verbund** führt die Main-Factory das Backlog ohne eigene Worker. Eine verbundene Subfactory übernimmt jeweils die Ausführung. In beiden Fällen durchläuft der Auftrag [dieselben vier Übergaben](work-backlog-factory-uebergaben.md#vier-gemeinsame-übergaben).

```mermaid
flowchart TD
  U[Mensch ordnet Epics und Features] --> O[Factory-Orchestrator]
  I[Wunsch oder Feedback] --> J[Inbox und Journal]
  J --> O
  O -->|eindeutiger neuer Auftrag| P[Ticket und lokaler Draft-PR]
  P --> K{Kriterien belegt?}
  K -->|nein| F[Frage am Ticket]
  F -->|deine Antwort| K
  K -->|ja| Q[Ausführbare Schritte nach Priorität]
  Q -->|Erste Vergabe| Z[Eine Factory übernimmt]
  Z --> B[Worker setzt um]
  Q -->|Korrektur| B
  B -->|Stand und Belege| Q
  Q -->|Lieferung vorhanden| R[Getrennter Einsatz prüft]
  R -->|erster Befund| Q
  R -->|erneuter Befund| D[Stand und beide Befunde an den Menschen]
  R -->|geprüfter Stand| H[Abnahme durch den Menschen]
```

**Weitere Ausbaustufen.** Mehrere Hierarchieebenen, parallele Integration und ein Workflow-Editor bleiben gesonderte Themen. Die vorhandenen Pläne für [Einrichtung, Pause und Rechte](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/specs/factory-am-backlog.md) und den [Git-Kanal in der Inbox](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/specs/kanal-in-der-inbox.md) behalten ihren eigenen Umfang.

## So bedienst du die Factory

| Stelle im Work Backlog | Was du siehst und steuerst |
| --- | --- |
| **Factory einrichten** | Du wählst Betriebsart, Epics und Features sowie einen gemeinsamen Ticket-Workflow. Lokal prüfst du vorgeschlagene Agenten und Vorlagen. Im Verbund wählst du die Subfactories und siehst, welche Arbeit du mit ihnen teilen würdest. |
| **Aktivieren** | Der Einrichtungsworkflow prüft die Angaben. Ein laufender Autopilot beendet seinen Auftrag und ruht anschließend. Erst dann darf die Factory Arbeit abrufen. Eine Vorschau startet keinen Agenten. |
| **Inbox** | Du schreibst Wünsche und Feedback, beantwortest eine Frage oder änderst die Reihenfolge. Ist das Ziel unklar, klärt die Factory den Bezug im Faden. Fehlt bei einem klaren Auftrag eine Regel, siehst du die Frage neben den Links zu Ticket und Draft. |
| **Läuft / Als Nächstes** | Du siehst Ticket, lokalen Draft, zuständige Factory, Stand und Auswahlgrund. Lokal kannst du den Einsatz öffnen. Im Verbund siehst du die letzte bestätigte Meldung. Die Vorschau reserviert keine Arbeit. |
| **Braucht dich** | Eine Frage, eine geschützte Entscheidung oder ein Ergebnis zur Abnahme erscheint genau einmal. Eine Rückfrage, die der direkte Orchestrator selbst beantworten kann, bleibt bei ihm. |
| **Journal** | Vom Eingang zur Entscheidung, von dort zu Ticket, Draft-PR, Einsatz und Prüfbeleg. Du kannst einen Eintrag lesen, ohne dadurch einen neuen Agentenlauf auszulösen. |
| **Pausieren / Übernehmen** | Pause verhindert neue Einsätze. Die laufende Arbeit darf einen sicheren Stand erreichen. Übernehmen reserviert ein bestimmtes Ticket für dich und übergibt das Schreibrecht kontrolliert. |
| **Ergebnis** | Du siehst Änderung, Belege und Prüfurteil zum selben Stand. Du kannst lokal abnehmen oder Feedback geben. „Auf GitHub veröffentlichen“ ist eine eigene Entscheidung am jeweiligen Ticket. |

## Entscheidungen

**Vom Nutzer festgelegt am 01.01.2027**

- Lokale Factory und Verbund sind gleichwertig. Beide verwenden dieselben Übergaben. [Entscheidung R8](work-backlog-factory-reise.md#entscheidungen)
- Im ersten Inkrement gilt ein gemeinsamer Ticket-Workflow für alle ausgewählten Epics und Features. Die fachlichen Kriterien stammen aus dem jeweiligen Auftrag und Feature.
- Der Workflow verlangt Rollen. Die Factory schlägt passende Agenten und Worker-Vorlagen vor. Der Mensch kann die Besetzung ändern. [Einrichtung am Beispiel Nordlicht](work-backlog-factory-konfiguration.md#wie-aus-einer-rolle-ein-einsatz-wird)
- Der Mensch setzt die Reihenfolge der Epics und der Features. Der Factory-Orchestrator entscheidet über die Tickets innerhalb dieser Ordnung und delegiert die Arbeit gemäß Workflow und Ticketspalte.
- Stehen Auftrag und Feature fest, entstehen Ticket und lokaler Draft-PR sofort. Fehlt eine fachliche Regel, siehst du beide mit der offenen Frage. Erst wenn deine Antwort die Lücke schließt, kann die Factory das Ticket zur Umsetzung auswählen. Ist schon der Auftrag unklar, fragt die Factory zuerst im Faden nach.
- Der Orchestrator überträgt belegte Regeln mit ihren Quellen als prüfbare Kriterien ins Ticket. Sind die Regeln vollständig, kann der erste Worker direkt umsetzen. [Beispiel für die Übergabe](work-backlog-factory-ablauf.md#was-im-ticket-steht)
- Ist das wichtigste Epic blockiert, zählt das nächste ausführbare Ticket. Sobald das höhere Epic wieder frei ist, erhält es beim nächsten Start Vorrang. Ein laufender Einsatz wird dafür nicht abgebrochen.
- Innerhalb desselben Features zuerst Blockaden lösen, danach begonnene Arbeit abschließen und bei Gleichstand den ältesten Auftrag wählen. Die [Auswahlregel](work-backlog-factory-ablauf.md#welcher-einsatz-startet) gilt vor jedem Start.
- Jeder Draft entsteht lokal. Ob er auf GitHub erscheint, entscheidet der Mensch je Ticket.
- Nach der Umsetzung prüft ein getrennter Einsatz aus derselben Worker-Vorlage. Der Mensch bekommt Ergebnis und Urteil gemeinsam.
- Bei einem fachlichen Befund folgt genau eine automatische Korrektur mit neuer Prüfung. Bei einem weiteren Befund bekommt der Mensch den aktuellen Stand und beide Befunde zur Entscheidung. [Beispiel mit E1 und E2](work-backlog-factory-ablauf.md#wenn-p17-einen-fehler-findet)

**Vorschläge für das Designreview**

- Die Factory arbeitet nur im ausdrücklich aktivierten Umfang. Bestehende Tickets können bei der Einrichtung einbezogen werden. Ein klarer Wunsch außerhalb der Prioritäten bleibt sichtbar, bis der Mensch ihn zuordnet. Die Factory vergibt selbst keinen Epic- oder Feature-Rang.
- Das erste Inkrement führt in beiden Betriebsarten zur menschlichen Abnahme im Projekt. Merge und Schließen bleiben eigene, geschützte Schritte. Die späteren Optionen aus [F1 und F2](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/issues/19-mergen-und-schliessen-durch-das-team.md) sind beide aus.

## Anforderungen

- **A1** · muss · Ein gemeinsamer Ticket-Workflow gilt für alle ausgewählten Epics und Features. Für seine Rollen schlägt die Factory passende Agenten und Vorlagen vor. Vor der Aktivierung kann der Mensch die Besetzung ändern und Umfang, Kapazität sowie fehlende Rechte je Schritt ohne Außenwirkung prüfen. · Quelle: Nutzerentscheidungen zu Standard und Besetzung, [Einrichtung](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/issues/15-workflow-factory-einrichten.md)
- **A2** · muss · Wünsche, Feedback und Priorisierungen kommen über die Inbox an und bleiben mit Entscheidung und Wirkung im Journal nachvollziehbar. · Quelle: Nutzerauftrag
- **A3** · muss · Bei eindeutigem Auftrag und Feature entsteht sofort genau ein lokales Paar. Der Orchestrator hält prüfbare Kriterien mit Quellen im Ticket fest. Eine offene fachliche Regel sperrt die Umsetzung bis zur klärenden Antwort am selben Paar. Bei vollständigen Kriterien entfällt ein vorbereitender Worker-Einsatz. Rückfragen, Wiederholungen und Nacharbeit behalten die Identität des Auftrags. · Quelle: Nutzerentscheidungen zu Aufnahme und Kriterien
- **A4** · muss · Menschliche Epic- und Feature-Ränge haben Vorrang. Innerhalb des ersten ausführbaren Features zählt in dieser Reihenfolge, ob ein Ticket andere freigibt, ob es begonnen wurde und wie alt es ist. Die Auswahl gilt für den nächsten Start. · Quelle: Nutzerentscheidungen zur Auswahl
- **A5** · muss · Workflow-Schritt und Ticketspalte bestimmen den zulässigen Einsatz. Worker erhalten Workspace und Rechte zugeteilt und dokumentieren ihren Stand am Ticket. · Quelle: Nutzerauftrag und [Orchestrator und Worker](../../remote-control/specs/projektstart/orchestrator.md)
- **A6** · muss · Ein eigener Prüfeinsatz derselben Vorlage bewertet den gelieferten Stand. Bei Erfolg kommen Ergebnis und Urteil zusammen. Auf einen Befund folgt eine automatische Korrektur mit erneuter Prüfung. Bei erneutem Befund erhält der Mensch Stand und beide Befunde. · Quelle: Nutzerentscheidungen zur Prüfung und Nacharbeit
- **A7** · muss · Eine fachliche Frage geht zuerst an den direkten Auftraggeber. Weitergabe verwendet dieselbe Frage. Statusmeldungen und Wiederholungen starten keine Prompt-Kette. · Quelle: [Ereignisse und Inbox](../../remote-control/specs/projektstart/ereignisse.md)
- **A8** · muss · Veröffentlichungen brauchen je Ticket eine menschliche Entscheidung. Die lokale Factory startet, arbeitet und prüft ohne GitHub-Verbindung. Für geteilte Arbeit braucht der Verbund eine bestätigte Übernahme. · Quelle: Nutzerentscheidung zur lokalen Arbeit
- **A9** · muss · Pause, menschliche Übernahme, Abbruch und Wiederanlauf dürfen weder den Schreiber verdoppeln noch einen alten Stand freigeben. · Quelle: [Factory am Backlog](https://github.com/Luis85/Minimap-Fork/blob/f92b88967545893d023bfe72b1b71bb2c5cffc1e/.scratch/delivery-system/specs/factory-am-backlog.md), [Produktvision](../../../VISION.md)
- **A10** · muss · Das Ticket bleibt mit Feature, Epic, Draft-PR, Workflow-Lauf, Einsätzen und Belegen auffindbar. Geschützte Inhalte werden nur mit Leserecht angezeigt. · Quelle: Nutzerauftrag und [Projektchat](../../remote-control/specs/projektstart/datenmodell.md#projektchat-und-rückmeldungen)
- **A11** · muss · In beiden Betriebsarten kann der Mensch denselben Auftrag von der Übergabe über den bestätigten Anspruch und jede Frage bis zur geprüften Meldung verfolgen. · Quelle: [Nutzerentscheidung R8](work-backlog-factory-reise.md#entscheidungen)

## Gates

Der Auftrag umfasst das Design. Die folgenden Fragen sind offen für die gemeinsame Prüfung. Es wurde kein Gate freigegeben.

| Gate | Datum | Urteil | Wer | Nächste Prüfung |
| --- | --- | --- | --- | --- |
| G1 | – | offen | – | Problem am eigenen Backlog nachvollziehen. |
| G2 | – | offen | – | Ziel am Beispieldurchlauf auf seinen Nutzen prüfen. |
| G3 | – | offen | – | Umfang des ersten Inkrements und Übernahme bereits verknüpfter Tickets abstimmen. |
| G4 | – | offen | – | Auswahl, Rückfragen und Abnahme mit dem Nutzer durchspielen. |
| G5 | – | offen | – | Schreibrecht, Prüfertrennung und Wiederanlauf unabhängig prüfen. |

Erst nach der Freigabe von Konzept und Software-Design folgt der Zuschnitt für die Umsetzung. Das Designticket startet keinen Betrieb.
