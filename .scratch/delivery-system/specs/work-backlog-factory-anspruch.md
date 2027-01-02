# Wer übernimmt bei geschlossenem Tablet?

[Ticket 49](../issues/49-dieselben-uebergaben-lokal-und-zwischen-factories.md) · [Vier Übergaben](work-backlog-factory-uebergaben.md#vier-gemeinsame-übergaben) · [Software-Design](work-backlog-factory-architektur.md#anspruch-und-einsatz) · [Gegenproben](work-backlog-factory-anspruch-pruefung.md)

**Das Tablet darf offline sein.** Solange der gemeinsame Git-Kanal erreichbar ist, übernehmen die Cloud-Factories die nächste freigegebene Arbeit selbstständig. Fehlt eine Entscheidung, wartet der betroffene Schritt. So ist der [Ablauf entschieden](work-backlog-factory-reise.md#entscheidungen). Die technische Lösung steht zur Diskussion.

## Nordlicht am Abend

Du gibst zwei Aufträge frei. An erster Stelle steht der **CSV-Export** mit `export/17` und `export/18` als Paket. Danach folgt die Druckansicht `druck/9`. Du schließt das Tablet. Beide Subfactories erreichen weiterhin das gemeinsame Git-Repository.

| Was passiert | Was am Auftrag steht |
| --- | --- |
| A und B greifen gleichzeitig nach dem Export. Im Kanal steht der Versuch von A vor dem von B. | **CSV-Export · übernommen von A**. Das gilt für beide Tickets. B liest die Reihenfolge neu und übernimmt die Druckansicht. |
| A braucht die Regel für pausierte Projekte. Ihr Orchestrator kann sie nicht aus den Quellen klären. | **CSV-Export · wartet auf Q18**. A hinterlegt die Rückfrage mit der Empfehlung „Pausiert“. Die Statusspalte wartet. B arbeitet weiter. |
| B liefert vor deiner Rückkehr. | **Druckansicht · Ergebnis eingegangen**. Die Prüfung der Belege durch die Main-Factory steht aus. |
| Du öffnest Minimap wieder. | Im Projektchat erscheint Q18 einmal. Zur Druckansicht siehst du nach dem Abgleich Ergebnis und Prüfurteil. Deine Antwort auf Q18 ergänzt das bestehende Ticket. A bleibt zuständig. |

Solange dein iPhone die Main-Factory nicht erreicht, zeigt es den letzten bestätigten Stand mit Uhrzeit. Bereits freigegebene Aufträge brauchen keinen weiteren Agentenlauf auf dem Tablet. Bei einer **fehlenden Pflichtangabe vor der Freigabe** bleibt das Ticket mit lokalem Draft sichtbar und wartet wie bei [Q17](work-backlog-factory-ablauf.md#wenn-bei-j02-eine-regel-fehlt).

## Eine Stelle entscheidet über das ganze Paket

Jedes Ticket hat **höchstens eine ausführende Factory**. Wer ein Paket übernimmt, ist für alle seine Tickets zuständig. Eine zweite Session derselben Factory bekommt dadurch kein zweites Schreibrecht.

| Aufgabe | Lokal | Im Verbund |
| --- | --- | --- |
| Freigabe und Reihenfolge | Der Projektkoordinator hält fest, was ausführbar ist. | Die Main-Factory gibt einen bestimmten Stand frei. `AUFTRAGSLISTE.md` führt die Reihenfolge. |
| Vergabe entscheiden | Der Koordinator prüft und speichert den Übergang für alle Mitglieder in einem unteilbaren Schritt im Projekt. | Alle Beteiligten werten dieselbe Folge von Einträgen auf **einem** vereinbarten Kanal-Branch aus. Jeder Eintrag betrifft genau eine vollständige Übergabe. |
| Einsatz starten | Der Koordinator prüft den Anspruch und reserviert den Einsatz. | Nur die erfolgreiche Subfactory darf den Einsatz in ihrer Umgebung reservieren. Die Main-Factory startet keinen Worker. |
| Nachweise ansehen | Ticket, lokaler Draft und Journal genügen. | Im Kanal stehen nur freigegebene Bezüge. Die privaten Journale, Chats und Zugangsdaten bleiben bei der jeweiligen Factory. |

**Vorschlag für Git.** Alle Beteiligten hängen ihre Einträge mit `dokument --anhaengen` an das gemeinsame Dokument `VERGABEN.md` im [Kanalformat 1](https://github.com/Luis85/Minimap-Fork/blob/543a9e01b4a6c073b055a103fc4c0b3f91611e23/.claude/skills/session-channel/references/format.md) an. Git hält die Reihenfolge fest. Welche Übernahme gilt, ergibt sich aus der folgenden Regel. Der heutige Kanalbefehl prüft sie noch nicht.

Pro Projekt gibt es **einen Vergabeort**, auch bei mehreren Arbeits- und Lieferzielen. Ein Ticket behält beim Wechsel des Repositorys seine Identität. Die Freigabe erteilt keine zusätzlichen Schreibrechte. Das Veröffentlichen des lokalen Drafts auf GitHub bleibt eine eigene Entscheidung je Ticket.

## Welcher Versuch zählt?

**F7** steht für das freigegebene CSV-Paket, **F8** für die Druckansicht. Jede Freigabe bindet Auftrag und Übergabefassung an die vollständige Ticketmenge, Drafts, Basis, Workflow, Kriterien, Empfänger und erlaubten Ziele. Für die Priorität gilt die [Auswahl im Backlog](work-backlog-factory-ablauf.md#welcher-einsatz-startet).

| Eintrag | Bedingung und Wirkung |
| --- | --- |
| **Freigeben** | Die auftraggebende Factory bindet alle Tickets gemeinsam an ein Angebot. Gehört ein Ticket zu einer anderen offenen Vergabe oder ist es blockiert, bleibt das ganze neue Angebot gesperrt. |
| **Übernehmen** | Der erste gültige Versuch eines berechtigten Empfängers gewinnt. Er muss das aktuelle Angebot vollständig annehmen. Teilansprüche, alte Fassungen und Versuche während einer Pause bleiben unwirksam, auch nach dem Fortsetzen. |
| **Zurückziehen** | Vor der Übernahme erlischt das Angebot. Danach sperrt eine Rücknahme weitere Starts und fordert die Rückgabe an. Der bisherige Anspruch bleibt bestehen. |
| **Zurückgeben oder abschließen** | Die ausführende Factory belegt den gesicherten Stand und das Ende ihres Schreibrechts. Erst die Bestätigung der auftraggebenden Factory schließt diese Vergabe. Eine Neuvergabe braucht eine höhere Fassung. |

### Vom Versuch zum Start

1. **Versuch sichern.** Der Koordinator speichert Projekt, Auftrag, Fassung, Factory, eigene Kennung und eine eindeutige Versuchskennung vor dem Senden. Wiederholungen tragen dieselbe Kennung und denselben Inhalt. Zwei Bewerber derselben Factory haben eigene Kennungen.
2. **Verlauf lesen.** Vom vereinbarten Ausgangsstand aus gelten die Commit-Reihenfolge und die belegten Regeln zum Zeitpunkt jedes Eintrags. Eine lokale Uhr oder eine Nachricht im Chat kann diese Reihenfolge nicht ändern. Ein Eintrag betrifft genau eine Vergabe. Auch die Pause wird an ihrer Stelle im Verlauf ausgewertet.
3. **Ergebnis feststellen.** Der Beleg nennt den gültigen Versuch und seine Position im Verlauf. Wiederholungen verweisen auf das alte Ergebnis. Bei gleicher Kennung mit anderem Inhalt, unbekannter Vertragsfassung oder einer Lücke stoppt der Abgleich.
4. **Start prüfen.** Nur der im gültigen Beleg gebundene Koordinator darf einen Einsatz reservieren. Unmittelbar davor prüft er den aktuellen Stand, Pause, offene Entscheidungen und Rechte erneut. Verliert er ein Recht, wartet die Arbeit. Eine zuvor unterlegene Bewerbung rückt nicht nach.

Damit bleiben beide Tickets auch bei widersprüchlichen Nachrichten zusammen. Ein Anspruch endet nur durch bestätigte Rückgabe oder Abschluss. Für eine neue Freigabe zählen die Versuche der alten Fassung nicht.

## Wenn die Bestätigung fehlt

Nur B erhält eine Speicherbestätigung. Beim Nachlesen erkennen beide, dass A das Paket übernommen hat.

```mermaid
sequenceDiagram
    participant A as Factory A
    participant K as Git-Kanal
    participant B as Factory B
    Note over A,B: F7 ist freigegeben. Das Tablet ist zu.
    par
        A->>K: Versuch V-A für F7
    and
        B->>K: Versuch V-B für F7
    end
    Note over K: Erst V-A, dann V-B
    K--xA: Bestätigung verloren
    K-->>B: V-B gespeichert
    B->>K: Stand lesen
    K-->>B: F7, V-A, V-B
    Note over B: Weiter zur Druckansicht
    A->>K: Nach Wiederverbindung lesen
    K-->>A: F7, V-A, V-B
    Note over A: Start für F7 prüfen
```

| Beobachtung | Anzeige und nächste Handlung |
| --- | --- |
| Nur die Main-Factory ist offline | **Freigegeben**. Beide Subfactories können der bestätigten Reihenfolge folgen. Der direkte Orchestrator klärt Fragen oder reicht sie unter derselben Kennung an die Main-Factory weiter. |
| Der Kanal ist nicht erreichbar | **Abgleich ausstehend**. Kein neuer Einsatz für geteilte Arbeit aus einem alten Stand. Ein laufender Einsatz sichert seinen Zwischenstand am nächsten sicheren Haltepunkt. Unabhängige lokale Arbeit bleibt möglich. |
| Die Antwort auf die Übernahme fehlt | **Übernahme klären**. Den gespeicherten Versuch im aktuellen Verlauf suchen, auch nach späteren Einträgen. Bei weiterhin gültigem Angebot nur denselben Versuch wiederholen. Bis zur Klärung bleibt der dafür vorgemerkte Platz gesperrt. |
| Zwei Antworten zu Q18 treffen ein | Die erste gültige Antwort auf die offene Frage wirkt einmal. Ein Widerspruch bleibt zur Klärung sichtbar. Der Bezug ist Auftrag und Frage, auch wenn zwei Nachrichtenkennungen vorliegen. |
| Die zuständige Factory schweigt | **Rückgabe ausstehend**. Nachfragen und bei Bedarf den Menschen einschalten. Eine Frist oder ein Klick auf „Übernehmen“ belegt kein Prozessende. |
| Du willst selbst übernehmen | Neue Starts sperren, Arbeit sichern und bisherige Schreibrechte nachweislich beenden. Erst dann den Stand an dich übergeben. Alte Lieferungen bleiben als Verlauf sichtbar. |

**Wiederanlauf.** Die Factory gleicht erst Vergaben und Einsätze ab. Nur eine Lieferung zum aktuellen Auftrag, Anspruch, Basisstand und Kriterienstand kommt zur Review. Das Nachlesen des Kanals löst keinen Agentenlauf aus. Bei erneuter Zustellung bleibt es bei einer Meldung pro geprüftem Stand.

## Wer tatsächlich schreiben darf

Der Anspruch bindet eine Factory, der [Einsatz](work-backlog-factory-architektur.md#anspruch-und-einsatz) einen Schritt. Ein zweiter Klon oder Prozess mit derselben Rolle erbt das Startrecht nicht.

| Zeitpunkt | Zusätzliche Bedingung |
| --- | --- |
| Vor der Freigabe | Alle bisherigen Startwege haben das Ticket nachweislich abgegeben oder prüfen dieselbe Vergabe. Ein ungeklärter Anspruch sperrt das Angebot. |
| Vor dem Start | Der im Beleg genannte Koordinator reserviert dauerhaft und unteilbar den Platz und genau einen Start für Vergabe, Schritt und Ausführungsversuch. Er teilt den Workspace zu und ruft den [Session-Dienst](../../../docs/adr/0066-zielbild-der-session.md) auf. Ein externer Ausführer muss denselben Ausschluss und einen prüfbaren Startbeleg bieten. |
| Nach einem Absturz | Den ursprünglichen Lauf suchen. Ist ungewiss, ob der Start erfolgt ist, bleibt der Einsatz gesperrt. Erst ein nachgewiesener Nichtstart oder ein gesichertes Ende erlaubt einen neuen Versuch. |
| Bei einer Rückfrage | Nach gesichertem Zwischenstand und bestätigtem Ende des Schreibrechts wird der Platz frei. Der Anspruch auf das Paket bleibt. Die Antwort macht den wartenden Schritt wieder auswählbar. |
| Bei Wechsel von Koordinator oder Betriebsart | Die bisherige Vergabe sperren, Rückgabe samt Ende des Schreibrechts belegen und bestätigen. Erst danach die neue Fassung freigeben. |

**Anschluss an Minimap.** [TicketClaims](../../../src/main/ports/ticket-claims.ts) reserviert ein Ticket innerhalb einer Umgebung. Der [Ticket-Autopilot](../../../docs/adr/0029-der-autopilot-holt-und-spult-vor.md) erkennt seine eigenen Remote-Branches. Der [PR-Autopilot](../../../docs/adr/0052-ein-rechner-beansprucht-einen-pull-request.md) reserviert einen veröffentlichten PR für einen Rechner. Keine dieser Sperren umfasst allein ein Paket über mehrere Rechner.

## Was vor der Umsetzung zu klären ist

**Geltungsbereich.** Der [Vertrag aus PR 50](https://github.com/Luis85/Minimap-Fork/blob/543a9e01b4a6c073b055a103fc4c0b3f91611e23/.claude/skills/session-channel/references/factories.md#2-anspruch) wertet den ersten Push auf den Arbeitsbranch aus. Im Vorschlag für Ticket 49 entscheidet die geordnete Vergabe im Kanal. Beide Verfahren dürfen nie für dieselben Tickets gleichzeitig aktiv sein. Vor einer Umstellung bisherige Starts anhalten, alte Ansprüche abgleichen, die Teilnehmer auf denselben Stand bringen und den Wechsel bestätigen. Der [manuelle Durchlauf](../issues/47-durchlauf-zwei-factories.md) nutzt den [bestehenden Vertrag](../issues/44-uebergaben-zwischen-factories.md).

**Vertrauen.** Jeder Stand muss den zuletzt bestätigten Stand enthalten. Auf dem Kanal-Branch sind ab dem vereinbarten Ausgangspunkt nur lineare Ergänzungen zulässig. Bei Umschreiben, Lücken oder unklarer Herkunft bleiben Starts gesperrt. Alle Teilnehmer müssen Kanal, Rolle und Absender prüfen können. Ein Rollenname im Text genügt dafür im heutigen Format nicht. Eine automatische Git-Schreiboperation der App bedarf einer eigenen Architekturentscheidung.

**Grenze des Nachweises.** Die [Gegenproben](work-backlog-factory-anspruch-pruefung.md) untersuchen Reihenfolge, Wiederholung und Paketbindung. Vor einem Betrieb müssen auch der Ausschluss konkurrierender Starter, die Bindung an einen ausführenden Koordinator, der Umgang mit einem ungewissen Prozessstart sowie das Ende der Schreibrechte je Anbieter belegt sein. Aus einem Git-Eintrag lässt sich keine genau einmal ausgeführte externe Aktion ableiten.
