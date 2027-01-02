# Ereignisse und asynchrone Kommunikation

[Projektstart](../projektstart.md) · [Minimap als Hauptorchestrator](orchestrator.md) · [Projektchat und Rückmeldungen](datenmodell.md#projektchat-und-rückmeldungen)

**Ziel für das Design.** Ein Ereignis sagt, was passiert ist. Die Inbox bewahrt auf, wer wem noch eine Antwort oder Entscheidung schuldet. Der Auftrag bestimmt, wer anschließend weiterarbeiten darf. Der Projektchat kann so den gesamten Stand zeigen, ohne dass Agenten einander Statusmeldungen als Prompts schicken.

## Eine Frage, zwei Ansichten

Die [Factory fragt nach dem fehlenden Statuswert](../../../delivery-system/specs/work-backlog-factory-ablauf.md#wenn-bei-j02-eine-regel-fehlt), bevor ein Worker beginnt. Q17 kann in der Factory-Inbox und im Projektchat sichtbar sein. Beide Ansichten lesen dieselbe offene Frage. Nach deiner Antwort aktualisiert der Orchestrator das vorhandene Ticket. Ein zweites Gerät zeigt die bereits eingegangene Antwort, sofern es sie lesen darf.

Bei einer Frage aus einem laufenden Einsatz ist zuerst dessen direkter Auftraggeber zuständig. Der folgende Fall zeigt, wie er sie selbst beantworten oder an dich weitergeben kann.

## Eine Frage über Nacht

**Entschieden.** Eine fachliche Rückfrage geht zuerst an den Orchestrator, der den Einsatz direkt beauftragt hat. Er kann sie selbst beantworten oder dieselbe Frage an mich weitergeben. Minimap erhält als [Reporting Root](orchestrator.md#was-minimap-als-reporting-root-erhält) den Verweis. Eine geschützte Freigabe bleibt dem Menschen vorbehalten.

Worker B arbeitet an der Tastaturbedienung der mobilen Suche. Ich habe Safari bereits geschlossen. Weder der Auftrag noch die Projektdaten legen das Verhalten der Escape-Taste fest.

> **Frontend · Tastaturbedienung an Noah**
>
> Soll Escape erst den Suchtext löschen oder die Suche sofort schließen?

Noah hat B beauftragt. Die Inbox zeigt ihm die Frage. B wartet ohne laufenden Modellaufruf. Worker A arbeitet an der Kopfzeile weiter. Im Projektchat ist noch keine Entscheidung von mir angefordert.

- **Noah entscheidet selbst.** Er antwortet „Erst den Text löschen. Ein zweites Escape schließt die Suche.“ Die Entscheidung trägt Noahs Namen. B kann sie verwenden. Ich erhalte keine Aufforderung, dieselbe Wahl noch einmal zu bestätigen.
- **Noah gibt die Frage an mich weiter.** Er möchte die Bedienung mit mir abstimmen und kann eine Empfehlung ergänzen. Im [Projektchat](bildschirm.md#eine-frage-von-noah) sehe ich die ursprüngliche Frage einmal unter „Mobile Suche“. Ich antworte später vom iPhone „Sofort schließen.“ Meine Antwort geht zum wartenden Einsatz B. Noah und Minimap sehen den aktualisierten Stand.

```mermaid
sequenceDiagram
    participant B as Worker B
    participant I as Inbox
    participant N as Noah
    participant U as Ich im Projektchat
    B->>I: Frage zur Escape-Taste
    I-->>N: Entscheidung für Auftrag B
    alt Noah entscheidet
        N->>I: Seine Antwort auf die Frage
    else Noah gibt weiter
        N->>I: Dieselbe Frage an mich geben
        I-->>U: Mobile Suche · Wartet auf dich
        U->>I: Meine Antwort auf die Frage
    end
    I-->>B: Einmal mit der bestätigten Antwort fortsetzen
    I-->>N: Stand aktualisieren
```

Die Pfeile zeigen den fachlichen Ablauf. Die Agentenlaufzeit liest den bestätigten Stand und fordert eine erlaubte Fortsetzung über das Tor beim Session-Dienst an. Ein belegter Chat merkt den Schritt vor. Noah und Minimap brauchen für die Rückgabe meiner Antwort keinen weiteren Prompt.

### Was Noah entscheiden kann

| Situation | Verhalten im Entwurf |
| --- | --- |
| Der Auftrag nennt eine bereits getroffene Wahl. | Noah beantwortet die Frage mit dem belegten Stand. Gibt es eine eindeutige, maschinenlesbare Vorgabe, kann das Mini-Brain sie ohne Modell weitergeben. |
| Die Wahl ist offen und gehört zu Noahs Auftrag. | Noah darf selbst abwägen und seine Entscheidung begründen, auch ohne bestehende Vorgabe. Er kann dieselbe Frage an mich weitergeben, wenn er meine Einschätzung braucht. |
| Ich habe die Wahl ausdrücklich vorbehalten oder sie würde den vereinbarten Umfang erweitern. | Noah gibt die Frage an mich weiter. Seine Empfehlung bleibt als solche erkennbar. Sie setzt B nicht fort. |
| Ein Arbeitsschritt erfordert eine persönliche Freigabe, etwa für zusätzliche Rechte. | Die Freigabe geht über den geschützten Weg direkt an mich. Weder eine fachliche Antwort noch eine Empfehlung von Noah erteilt Rechte. |

Die Zuständigkeit folgt dem **unmittelbaren Auftrag**. Beauftragt Minimap B selbst, entscheidet Minimap als direkter Orchestrator. Beauftragt Noah eine weitere Orchestratorin, die ihrerseits B startet, ist sie zuerst zuständig. Gibt sie die Frage an mich weiter, müssen Noah und Minimap sie nicht nacheinander bearbeiten.

## Was einen Agentenlauf auslösen darf

Der Vorschlag trennt vier Schritte. Die Quelle sichert den fachlichen Stand. Ein Ereignis meldet die Änderung. Das Mini-Brain liest den gültigen Stand und entscheidet über den nächsten zulässigen Schritt. Nur die Ausführung eines konkreten Auftrags kann ein Modell benötigen. Das Aktualisieren von Anzeigen, das Verteilen von Verweisen und das Abgleichen eines Ergebnisses erledigt Minimap ohne Modell.

| Auslöser | Entscheidung ohne Modell | Mögliche Arbeit |
| --- | --- | --- |
| Status, Empfang, Lesebestätigung, Reporting-Verweis oder bloßer Hinweis | Den jeweiligen Stand aktualisieren. Keine Antwort erwarten. | Keine. |
| Neue adressierte Frage oder Aufgabe | Identität, Empfänger, Auftrag, Fassung, Antworterwartung, Rechte und offene Zustellung prüfen. | Nur der bestimmte Empfänger kann diese Zustellung einmal übernehmen. Eine Frage an einen Menschen bleibt in der Inbox. |
| Zuständigkeit wechselt zu mir | Dieselbe [Frage](datenmodell.md#wer-gerade-antworten-darf) in den beteiligten Sichten aktualisieren. | Keine Fortsetzung, keine neue Frage an Minimap und keine Bestätigung an Noah. |
| Antwort auf eine offene Frage | Die Frage schließen und genau das Warten auf diese Frage auflösen. | Eine erlaubte Fortsetzung des bereits beauftragten Einsatzes. Keine Rückantwort an den Absender und kein neuer Auftrag an die Leitung. |
| Abschluss eines Worker-Laufs | Den zugehörigen Auftrag neu lesen. Ein Laufende allein beweist weder eine Lieferung noch eine bestandene Prüfung. | Erst wenn beide erwarteten Ergebnisse für A und B vorliegen, darf Noahs Mini-Brain den bereits geplanten Integrationsauftrag C im freigegebenen Rahmen einmal anfordern. |
| Freigegebenes Abo | Nur passende neue Treffer mit gültigem Filter und hinterlegtem Auftrag berücksichtigen. Gleiche Treffer bündeln. | Ein explizit [aktiviertes Abo](../../../minimap-agenten/issues/01-dauerhafte-abos-eines-agenten.md) kann auch bei ausgeschaltetem Autopilot eine Ansprache sein. Das reine Reporting ist kein solches Abo. |

**Beispiel für die Grenze.** A liefert. Noahs Anzeige wechselt auf „1 von 2“. B liefert. Für die Kombination der beiden Ergebnisstände ist C jetzt bereit. Kommen dieselben Meldungen erneut oder in umgekehrter Reihenfolge an, bleibt es bei diesem einen Integrationsauftrag. Weder Noah noch Minimap müssen einander „A fertig“, „B fertig“ oder „Danke“ schreiben.

## Wie Minimap Rückkopplungen verhindert

1. **Eine Ursache behalten.** Eine zusammengehörige Kette hat einen Ursprung, jeder Schritt einen unmittelbaren Auslöser. Die Bindung umfasst Projekt, Auftrag, Einsatz und Versuch. Bei einer Frage kommen ihre Kennung, der erwartete Antwortende und der wartende Schritt hinzu. Die Laufzeit setzt diese Bezüge. Ein Agententext kann weder eine neue menschliche Ursache noch eine Freigabe behaupten.
2. **Nur ein offener Schritt kann weitergehen.** Die zuständige Stelle vergleicht den erwarteten mit dem aktuellen Stand. Eigene Meldungen, verspätete Versuche und bereits beantwortete Fragen führen zu keiner weiteren Aktion. Ein erwartetes Ergebnis eines Kindes darf dagegen seinen blockierten Elternauftrag voranbringen.
3. **Eine Wirkung reservieren.** Vor einem Start beansprucht genau ein Schreiber die Kombination aus Auftrag, Schritt, Versuch und maßgeblichem Eingangsstand. Zwei Ereigniskennungen für dieselbe Antwort führen zur selben Reservierung. Ein zweiter Zusteller, ein Abo und ein zweites Gerät können sie nicht ein weiteres Mal ausführen. Die Reservierung und ihre Quittung überstehen einen Neustart.
4. **Eine Kette begrenzen.** Das Austauschen von Nachrichtenkennungen, der Wechsel des Kanals oder eine neue Delegation setzt die Grenzen nicht zurück. Eine doppelt zugestellte Meldung wird verworfen. Versuchen Agenten dagegen, ohne neuen fachlichen Stand erneut denselben abgearbeiteten Schritt auszulösen, hält Minimap die betroffene Kette an. Bei wechselnden Ständen greifen zusätzlich Grenzen für Schritte, Laufzeit, Tiefe, Parallelität und gegebenenfalls Kosten. Sichtbar bleiben Grund und letzter gültiger Schritt. Unabhängige Aufträge laufen weiter.

Für eine gleichrangige [Rückfrage per Post](datenfluesse.md#bericht-an-einen-agenten) gilt höchstens eine Antwort, für einen [längeren Agentenfaden](../../../agents-actors-and-personas/issues/84-direkte-session-zwischen-zwei-agenten-als-faden-in-der-inbox.md) höchstens sechs Züge. Für die Führung einer Gruppe gilt [E344](../../../sessions/issues/97-hauptsession-orchestriert-weitere-sessions.md). Die Gruppe verbraucht für Aufträge und Ergebnisse keine Gesprächszüge. Sie braucht deshalb eigene Grenzen und einen überprüfbaren Arbeitsfortschritt.

## Anschluss an das Ereignissystem

**Bestehender Weg.** Nach [ADR 0027](../../../../docs/adr/0027-ereignisse-als-typisierter-strom-mit-journal.md) und [ADR 0033](../../../../docs/adr/0033-ereignisse-gehoeren-ihrer-erweiterung.md) veröffentlicht die zuständige Quelle eine typisierte Tatsache im gemeinsamen Strom. Im Hauptprozess können [lokale Abonnenten](../../../../src/main/page/local-events.ts) nach Ereignis und Gegenstand filtern. Die [gefilterte Sicht](../../../../docs/adr/0040-gefilterte-ereignissicht.md) und das Tor begrenzen, was beim Aufrufer ankommt. Nutzlasten transportieren Kennungen und Zustände. Nachrichten, Prompts und vollständige Berichte bleiben bei den zuständigen Quellen.

| Heute im [Katalog](../../../../docs/ereignisse.md) | Was der Entwurf daraus ableitet |
| --- | --- |
| `inbox.message-received` | Die [Inbox](../../../../src/main/ipc/plugins/inbox/events.ts) meldet die neue Nachricht und die Art des Absenders. Empfänger, konkreter Absender, Berechtigung und Antworterwartung sind aus der zuständigen Quelle zu bestimmen. |
| `inbox.message-answered` | Die Kennung bezieht sich auf die ursprüngliche Frage. Dieselbe Antwort kann auch einen Nachrichteneingang melden. Beide führen zur Prüfung derselben offenen Frage. Nur die bestätigte Antwort darf das Warten beenden. Das Weitergeben ist kein `inbox.message-answered`. |
| `session.status-changed` und `session.run-finished` | Betroffene Session und Auftrag nachlesen. Ein freier Chat oder ein erfolgreicher Lauf ist kein Beleg für das vollständige Ergebnis einer konkreten Aufgabe. |
| `worktrees.added` und `worktrees.removed` | Zuteilung neu prüfen. Ein hinzugekommener Worktree ist noch kein vorbereiteter und erlaubter Workspace. |

**Einmalige Fortsetzung über alle Wege.** Die native [Postwarteschlange](../../../../src/main/sessions/mail-queue.ts) kann für einen beantworteten Auftrag bereits eine Auswertung in der Quelle beginnen. Wenn Post, Inbox und ein aktiviertes Abo dasselbe Ergebnis erkennen, muss ein gemeinsamer Beleg festhalten, welcher Weg die Fortsetzung übernommen hat. Der Projektchat kann das Ergebnis auch ohne Auswertung anzeigen. Für die Weiterarbeit von B ist keine zusätzliche Auswertung in der Hauptsession nötig.

**Was noch fehlt.** Die Ereignisse allein decken weder jede direkte Session-Nachricht noch jeden Arbeitsauftrag ab. Für Zustellung, Annahme eines Ergebnisses und geänderte Auftragsstände muss das Design den zuständigen Schreiber, eine auflösbare Kennung und eine prüfbare Fassung vorsehen. [Eigene Meldungen einer Session](../../issues/298-agent-meldet-eigene-ereignisse.md) sind Teil des Zielbilds. Eine Selbstauskunft wie „fertig“ ersetzt keine Prüfung. Nur Kommunikation, für die der Ausführungsweg die geforderten Verweise liefern kann, erfüllt den Anspruch an den Reporting Root.

### Inbox und Wiederaufnahme

- **Eine Inbox.** Der [Koordinator](../../../../docs/adr/0020-ein-koordinator-je-agent-inbox.md) verwaltet die Zustellung je bestätigtem Stamm. Projektchat und [Adresssichten](../../../agent-inbox/issues/68-adressen-in-der-inbox-nutzer-und-agenten.md) zeigen dieselbe Frage. Ein späterer Blick auf die Frage beansprucht sie nicht. Die [heutige Zustellregel](../../../../src/main/agent-inbox/delivery-policy.ts) unterscheidet bereits Status, erwartete Antwort und Empfänger. Der Entwurf braucht diese Unterscheidung auch über die Grenzen von Inbox, Post und Agentenlaufzeit hinweg.
- **Nach einer Lücke.** Offene Aufträge und Fragen aus dem bestätigten Bestand lesen und Änderungen ab dem zugehörigen Cursor einarbeiten. Bei abgelaufenem Cursor einmal neu abgleichen. Bereits übernommene Arbeit bleibt übernommen. Eine beim Start gefundene alte Nachricht wird nicht als frisch eingegangener Auftrag behandelt. Offene Schritte ohne gesicherten Ausgang bleiben „Unklar“.
- **Wiederholungen.** Der Ereigniscursor sagt, bis wohin gelesen wurde. Das [Journal des Mini-Brains](../../../../src/main/agents/runtime.ts) und die [Zustellbelege](../../../../src/main/agent-inbox/delivery-journal.ts) zeigen, was veranlasst wurde. Der Session-Dienst muss bestätigen, was tatsächlich startete. Ein Absturz zwischen Reservierung und Bestätigung ist kein Beleg für einen fehlgeschlagenen Start.
- **Schutz bei Abos.** Vorhandene [Erkennung eigener Ereignisse](../../../../src/main/device-sessions/wake-own.ts) und [Grenzen für Weckungen](../../../../src/main/device-sessions/wake-limits.ts) bleiben relevant. Zusätzlich braucht es die Prüfung des offenen Schritts über alle beteiligten Agenten hinweg. Vor einem Start zählen die aktuellen Rechte. Ein widerrufenes Abo darf durch einen alten Treffer nicht wieder aktiv werden.

**Offene Nachweise.** Vor einer Umsetzung müssen die beteiligten Dienste für jeden Ausführungsweg belegen, wer die Fortsetzung einmalig beansprucht, wie die Ursache beim Wechsel zwischen Post und Inbox erhalten bleibt und wie eine angehaltene Kette ohne Wiederholung alter Schritte fortgesetzt werden kann.
