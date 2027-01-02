# Minimap als Hauptorchestrator

[Projektstart am Handy](../projektstart.md) · [Der Composer als Eingang](bildschirm.md#der-composer-als-eingang) · [Session-Modell](datenmodell.md#wer-führt-einen-auftrag)

**Entscheidung für den Entwurf.** Minimap ist der Hauptorchestrator der App und der Reporting Root für alle Kommunikation. Ich schreibe über den Default-Composer in **einen fortlaufenden Minimap-Chat je Projekt**. In diesem Verlauf können mehrere Aufträge gleichzeitig offen sein. Jeder behält seine eigenen Worker-Chats, Rückfragen und Ergebnisse.

## Ein Auftrag vom iPhone

Ich öffne Nordlicht und schreibe „Nimm die mobile Suche aus deinem Backlog. Bei langen Projektnamen soll nur die Lupe stehen. Denk auch an die Tastatur.“ Mein Auftrag zum CSV-Export läuft im selben Projektchat weiter. Die Empfehlung aus [Mias Rückfrage bei Noah](datenfluesse.md#bericht-an-einen-agenten) kann ich als Bezug freigeben. Mias Chat behält seinen Owner und läuft unabhängig weiter.

Im Beispiel darf der Projektchat die Arbeit als [Hauptsession](../../../sessions/issues/97-hauptsession-orchestriert-weitere-sessions.md) führen. Minimap wählt Noah als Orchestrator für die mobile Suche. Er erhält einen eigenen Chat für diesen Auftrag. Sein bisheriger Chat für Mias Rückfrage bleibt davon getrennt.

```mermaid
flowchart TB
    R["Minimap · Projektchat Nordlicht"]
    R -->|Auftrag Suche| H["Noah · führt die mobile Suche"]
    R -->|Auftrag CSV| X["CSV-Export · läuft getrennt"]
    H -->|Auftrag A| A["Frontend · Chat A<br/>Kopfzeile · Workspace A"]
    H -->|Auftrag B| B["Frontend · Chat B<br/>Tastatur · Workspace B"]
    H -->|Auftrag C| C["Worker · Chat C<br/>Integration und Prüfung · Workspace C"]
    A -. Stand A .-> C
    B -. Stand B .-> C
    C -->|Ergebnis und Belege| H
    H -->|Gemeinsamer Stand der Suche| R
```

1. **Zwei Einsätze, ein Worker.** „Frontend“ ist für zwei gleichzeitige Einsätze konfiguriert und fester Owner von A und B. Jeder Einsatz hat einen eigenen Auftrag, Verlauf und Workspace. Beide beginnen beim vereinbarten Projektstand. A passt die Kopfzeile an, B die Tastaturbedienung.
2. **Integration als eigener Auftrag.** Sobald A und B geliefert haben, beauftragt Noah einen Worker mit C. Die gestrichelten Pfeile zeigen die Stände, die Noah dafür übergibt. Der Worker führt sie in einem dritten Workspace zusammen, löst Konflikte innerhalb seines Auftrags und prüft das Zusammenspiel.
3. **Eine Entscheidung für mich.** Noah gibt das gemeinsame Ergebnis mit den Prüfbelegen an Minimap zurück. Im Projektchat sehe ich beim Auftrag „Mobile Suche“ zum Beispiel folgende Nachricht.

> **Minimap · Mobile Suche · Wartet auf dich**
>
> Bei langen Projektnamen bleibt die Lupe. Die Suche lässt sich per Tastatur öffnen und schließen. Beides wurde zusammen geprüft.
>
> **Ergebnis ansehen** · **Prüfungen ansehen** · **Änderung anfordern**

In der Detailansicht kann ich genau den gezeigten Stand freigeben. Bei Fehlern sehe ich den Grund und die ausstehende Arbeit. Veröffentlichen, Mergen und Aufräumen sind eigene Aktionen.

## Was Minimap als Reporting Root erhält

| Vorgang | Bei Minimap | In den beteiligten Chats |
| --- | --- | --- |
| Mia fragt Noah direkt, Noah antwortet. | Je Nachricht ein Verweis mit Projekt, Absender, Ziel und Status. Inhalte nur mit Leserecht. | Mias Nachricht erreicht Noah. Seine Antwort erscheint bei Mias Frage. Beide behalten ihre Chats. |
| Noah delegiert innerhalb von „Mobile Suche“ an A und B. | Die Verweise gehören zum Auftrag „Mobile Suche“. Der CSV-Auftrag bleibt unberührt. | Der jeweils beauftragende Chat erhält das Ergebnis seines Teilauftrags. |
| Worker B braucht eine fachliche Entscheidung. | Der Verweis zeigt, ob die [Frage bei Noah oder bei mir](ereignisse.md#eine-frage-über-nacht) liegt. Erst nach Weitergabe erscheint sie unter „Braucht dich“. | Noah ist direkter Auftraggeber. Er antwortet selbst oder gibt dieselbe Frage an mich weiter. In beiden Fällen erreicht die Antwort B. |
| Noah liefert den Auftrag von Minimap ab. | Das **vollständige beauftragte Ergebnis** einschließlich der vereinbarten Belege erreicht Minimap. Die allgemeine Meldung und die Lieferung werden als derselbe Vorgang erkannt. | Im Projektchat erscheint eine gemeinsame Vorlage zur Freigabe. Die Arbeitsverläufe der Worker bleiben bei ihren Sessions. |

**Vorschlag für den Datenfluss.** Die zuständige Post, Inbox oder Session meldet die Kennung der Kommunikation mit der aktuellen Fassung. Der Rechner führt je Projekt eine [Sicht auf die Verweise](datenmodell.md#projektchat-und-rückmeldungen). Eine Statusänderung aktualisiert denselben Verweis. Das Anlegen oder Lesen des Verweises löst weder einen Agentenlauf noch eine neue Meldung über die Meldung aus. Ein Inhalt wird erst beim erlaubten Abruf geladen. Die Ansicht am iPhone bleibt zusätzlich auf die Rechte des Geräts begrenzt.

## Wer wen beauftragen darf

- **Minimap** kann alle vorhandenen Agenten des jeweiligen Projekts als Worker berücksichtigen. Deaktivierte oder unzureichend berechtigte Agenten bleiben bis zur Freigabe als solche erkennbar. Ein neuer Auftrag aktiviert sie nicht.
- **Noah** ist gegenüber Minimap Worker und für die Ausführung seines Auftrags Orchestrator. Er darf an Worker oder an weitere Orchestratoren auf der nachgeordneten Ebene delegieren, soweit die Freigabe reicht. Auch dann erledigen Worker die fachliche Arbeit.
- **Die Organisation** kann über [`reports_to`](datenmodell.md#hierarchie-der-agenten) mehrere Leitungen pro Agent abbilden. Für jeden konkreten Teilauftrag gibt es genau einen unmittelbaren Auftraggeber. Nur an ihn geht das Ergebnis zurück. Die Verweise bei Minimap bleiben davon unabhängig.
- **Die Rollen wechseln je Auftrag.** Ein Agent kann viele Sessions führen. Das Klonen eines Workers erzeugt einen neuen Einsatz desselben Profils. Kennung und Konfiguration kommen vom Worker, Verlauf, laufende Prozesse, persönliche Freigaben und Workspace eines anderen Einsatzes werden nicht kopiert.

**Vorschlag für die Delegation.** Die freigegebene Hauptsession gibt je Teilauftrag eine begrenzte Befugnis zur Weitergabe mit. Jede Ebene prüft Projekt, zulässige Richtung in der Hierarchie, Auftrag, aktive Profilrevision, Resttiefe und gemeinsame Grenzen erneut. Kein Rückweg als Auftrag an einen Vorfahren. Mehrere Leitungen übernehmen denselben Einsatz nicht doppelt. Wer eine Kette auf zwei Ebenen erlauben will, muss diese Tiefe auch freigeben. Das heutige Zielbild sieht ab Werk eine Ebene und höchstens drei vor. Ob und wie ein Mensch die Befugnis zur Weitergabe für die gesamte Kette vorab erteilen kann, ist noch mit [sessions/97](../../../sessions/issues/97-hauptsession-orchestriert-weitere-sessions.md) abzustimmen.

**Daten je Auftrag.** Die übergeordnete Session, der ursprüngliche Auftrag im Projektchat, der direkte Elternauftrag, Ziel, Abnahmekriterien, Abhängigkeiten und Status bleiben nachvollziehbar. Je Versuch kommen Einsatzkennung, Worker mit Profilrevision, Ausführungsweg, zugeteilter Workspace und Ergebnisbeleg dazu. Eine Session-Kennung oder der Verweis des Anbieters identifiziert die tatsächliche Ausführung. Ein Einsatz kann mehrere Läufe brauchen.

Ein Ergebnis nennt Auftrag, Versuch, Ausgangsstand, gelieferten Stand und Prüfbelege. C verweist auf **genau die beiden verwendeten Ergebnisse**. Eine neue Lieferung von B erfordert eine neue Prüfung der Kombination. Eine verspätete Antwort aus einem früheren Versuch bleibt in dessen Verlauf und überschreibt keinen neueren Stand.

## Wie der Orchestrator den nächsten Schritt wählt

Das [Backlog](../../../agents-actors-and-personas/issues/79-das-backlog-eines-agenten-als-sicht.md) zeigt zugewiesene Tickets und angenommene Aufträge aus der Inbox. Im Vorschlag bleibt die Zuweisung am Ticket bestehen. Die Einsätze verweisen auf die Quelle. Zwei Orchestratoren können denselben Auftrag nicht unabhängig voneinander übernehmen.

Der **Behavior Tree des Mini-Brains** wertet bei einem Ereignis die folgenden Fragen der Reihe nach aus. Die [Regeln für Ereignisse und Inbox](ereignisse.md#was-einen-agentenlauf-auslösen-darf) legen fest, wann überhaupt ein Modell nötig ist. Die vorgeschlagene Reihenfolge schützt vor einem doppelten Start und verhindert, dass fertige Arbeit hinter neuer Arbeit verschwindet.

| Vorrang | Lage | Nächster Schritt |
| --- | --- | --- |
| 1 | Die Gruppe ist angehalten, die Freigabe wurde entzogen oder der Ausgang eines Starts ist unklar. | Keine neuen Starts. Anhalten und Entzug nach den [Regeln für Kinder](#unterbrechung-und-wiederaufnahme) behandeln. Unklare Vorgänge mit dem Dienst abgleichen. |
| 2 | Ein Ergebnis, eine Rückfrage oder ein Fehler liegt vor. | Dem konkreten Einsatz zuordnen. Bei einer [fachlichen Frage](ereignisse.md#was-noah-entscheiden-kann) selbst antworten oder die offene Frage an mich weitergeben. Bei einem Fehler den betroffenen Auftrag und davon abhängige Schritte neu planen. |
| 3 | Alle benötigten Lieferungen liegen vor. | C mit den genauen Eingangsständen beauftragen. Ist C bereits erfolgreich und aktuell, das gemeinsame Ergebnis einmal dem übergeordneten Auftrag übergeben. Minimap legt es mir zur Freigabe vor. |
| 4 | Ein weiterer Auftrag ist bereit und es gibt Kapazität. | Ausführungsweg wählen, Workspace zuteilen und den zulässigen Start anfordern. Bei unklarer Aufteilung kann der Orchestrator sein Modell für die Planung nutzen. |
| 5 | Nichts ist bereit. | Auf das nächste Ereignis warten, etwa eine Lieferung, meine Entscheidung oder einen freien Platz. |

**Ansprechen und Autopilot.** Ein direkter Auftrag gilt für den vereinbarten Umfang. Erst der vom Menschen aktivierte [Autopilot des Agenten](../../../agents-actors-and-personas/issues/81-ein-agent-auf-autopilot.md) erlaubt, eigenständig weitere Arbeit aus dem Backlog zu holen. Weder ein neuer Chat noch das Öffnen des Tagesüberblicks schaltet ihn ein.

### Sub-Agent oder Sub-Session

Der Orchestrator entscheidet je Einsatz. Er prüft die verfügbaren Werkzeuge und ob sich die für den Auftrag nötigen Grenzen durchsetzen lassen.

| Wahl | Geeignet für | Wie das Ergebnis zurückkommt |
| --- | --- | --- |
| **Sub-Agent des Anbieters** | Eine kurze, abgegrenzte Zuarbeit, etwa die Prüfung einer Liste von Tastaturfällen. Der Anbieter muss den Start als Werkzeug anbieten und die geforderten Rechte und den Arbeitsbereich einhalten können. | Über den Werkzeugaufruf des Orchestrators. Minimap meldet für diesen Austausch den Aufruf und sein Ergebnis. Anbieterinterne Kommunikation ohne beobachtbare Ereignisse bleibt eine Lücke. Ohne eigene Minimap-Session entstehen weder ein Chat mit eigenem Owner noch eine Zeile in „Letzte Sessions“. |
| **Native Sub-Session** | Eigenständige Aufträge mit eigenem Verlauf, Workspace, Rückfragen, Wiederaufnahme oder kontrolliertem Anhalten. Deshalb wählt der Orchestrator für A, B und C im Beispiel diesen Weg. | Über die verknüpfte Kind-Session und den Ereignisstrom. Der Orchestrator liest Stand und Ergebnis und kann Folgeaufträge erteilen. Der Worker bleibt der einzige ausführende Agent in diesem Chat. |

Fehlt das Sub-Agenten-Werkzeug oder fehlt ein belastbarer Nachweis der Grenzen, kommt nur eine zulässige Sub-Session infrage. Ist auch sie nicht möglich, bleibt der Auftrag sichtbar blockiert. Der Orchestrator erledigt die Aufgabe in keinem Fall selbst. Für [Aufträge und Berichte innerhalb der Gruppe](../../../sessions/issues/97-hauptsession-orchestriert-weitere-sessions.md) gilt E344. Die [einzelne Rückfrage von Mia an Noah](datenfluesse.md#bericht-an-einen-agenten) bleibt davon unabhängig.

## Werkzeuge und Workspace

**Grenze der Rollen.** Der Orchestrator darf im freigegebenen Rahmen Backlog und Ergebnisse lesen, Aufträge vergeben, Workspaces anfordern, Worker starten, fachliche Rückfragen entscheiden oder an mich weitergeben und die Gruppe steuern. Er schreibt keinen Produktcode, bearbeitet keine Konflikte und führt keine fachlichen Tests aus. Der Worker erhält nur die Mittel für seine Aufgabe. Er darf weder seine Zuteilung ändern noch einen Worktree anlegen, auch nicht über eine Shell oder ein Werkzeug des Anbieters.

1. **Reservieren.** Minimap prüft Hauptsession, Auftrag, aktive Profilrevision, Rechte, freie Plätze und gegebenenfalls das Kostenlimit. Die Kennung des Versuchs verbindet Reservierung, Arbeitsort und Start. Ein wiederholter Aufruf mit denselben Daten liefert den bekannten Stand. Bei anderen Daten ist ein neuer Auftrag oder Versuch nötig.
2. **Bereitstellen.** Der Orchestrator bestimmt den passenden Ausgangsstand. Minimap reserviert einen geeigneten freien Workspace oder legt auf seine Anforderung einen Worktree an. Die [Vorbereitung](../../../../src/main/git/prepare-worktree.ts) darf nur zugelassene Schritte ausführen. Scheitert sie, bleibt der Arbeitsort mit Grund sichtbar. Kein Start im Hauptordner als Ersatz.
3. **Zuteilen.** Der Worker erhält Aufgabe, Abnahmekriterien, erlaubte Bezüge und Werkzeuge sowie seinen vorbereiteten Arbeitsort. Zwei gleichzeitige schreibende Einsätze belegen verschiedene Workspaces. Die Arbeitskopien A und B bleiben getrennt, auch wenn beide Chats „Frontend“ gehören. Für C stellt der Orchestrator eine dritte bereit.
4. **Starten und zurückmelden.** Vor der Übergabe die Erlaubnis und die Reservierung erneut prüfen. Minimap bindet Auftrag, Worker und Kind-Session. Rückfragen und Ergebnisse tragen die Kennung des Einsatzes. Der Mensch entscheidet über zusätzliche Freigaben. Der Orchestrator kann sie nicht für ihn erteilen.
5. **Übergeben.** Erst das geprüfte gemeinsame Ergebnis geht zur Entscheidung an mich. Die Arbeitsorte bleiben bis zur gesicherten Übergabe nachvollziehbar. Beim Freigeben eines Arbeitsorts sind [laufende Sessions, Starts und offene Terminals](../../../../src/main/git/worktree-holds.ts) zu beachten. Ein abgelehnter Vorschlag löscht keine Arbeit.

**Rechte im Entwurf.** Die Freigabe der Hauptsession setzt die Obergrenze für delegierbare Arbeit. Die erlaubten Werkzeuge der Rolle schränken den direkten Zugriff zusätzlich ein. So kann der Orchestrator eine genehmigte Änderung delegieren, ohne selbst einen Dateieditor zu erhalten. Ist nur Lesen freigegeben, darf auch kein Worker schreiben. Der konkrete Einsatz kann diese Rechte nur weiter einschränken.

**Beliebig oft verwendbar.** Ein Profil kann beliebig viele Einsätze über die Zeit haben. Wie viele gleichzeitig laufen, begrenzen das [Profil](../../../../src/shared/agent-profiles/model.ts) mit `max_concurrent_runs`, die Gruppe und die verfügbaren Ressourcen. Für Hauptsessions sieht [E343](../../../sessions/issues/97-hauptsession-orchestriert-weitere-sessions.md) zunächst fünf gleichzeitige Sessions vor, einstellbar bis zehn. Eine Kostengrenze ist optional. Eine gerade laufende Unterleitung belegt ebenfalls einen Platz. Der Entwurf zählt die nativen Kinder über die gesamte Gruppe, damit jede weitere Ebene die Grenze einhält. Bei nur einem freien Platz für die beiden Worker wartet B. Die gleiche Agentenkennung schafft keinen weiteren Platz.

### Unterbrechung und Wiederaufnahme

- **Safari schließen.** Der Rechner führt die Arbeit. Beim Öffnen lese ich den aktuellen Stand. Ich sehe die Hauptsession und darunter die erlaubten Kinder mit Aufgaben und Status als Wort. Ein Blick in B erhält meinen Entwurf für den Projektchat.
- **Freigabe entziehen.** Wartende Aufträge verfallen. Laufende dürfen zu Ende arbeiten. Ohne neue Freigabe beginnt keine Integration.
- **Gruppe anhalten.** Wenn ich die Hauptsession anhalte, halten [ihre Kinder](../../../sessions/issues/121-kinder-halten-mit-an-nachfolger-leben-fuer-sich.md) mit an. Ein nicht bestätigter Stopp heißt „Unklar“. Das Unterbrechen eines einzelnen Laufs, ein reguläres Ende der Planung und ein Neustart beenden die Kinder nicht.
- **Neustart.** Journal, bestehende Aufträge, zugeteilte Workspaces und gestartete Sessions zuerst abgleichen. Ein unsicherer Start wird weder doppelt ausgeführt noch beim anderen Anbieter wiederholt. Eine alte Erfolgsmeldung kann eine inzwischen überholte Freigabe nicht wieder gültig machen.

## Anschluss an Minimap

| Baustein | Vorhandener Stand und offene Arbeit |
| --- | --- |
| Rollen | Das [Glossar](../../../../GLOSSARY.md) nennt die automatisch gestartete Session an einem Ticket „Orchestrator“. Hier geht es um einen gezielt ansprechbaren Agenten. Seine Rolle, ein Worker-Profil und die Freigabe zur Führung einer konkreten Session sind getrennte Entscheidungen. Der Standardagent bleibt `minimap`. |
| Mini-Brain | Der [Baum](../../../../src/shared/agents/model.ts) kennt heute `selector`, `sequence`, `fact`, `read`, `reply`, `think` und `wait`. Der [Takt](../../../../src/shared/agents/tick.ts) entscheidet, die [Laufzeit](../../../../src/main/agents/runtime.ts) protokolliert und führt aus. Die vorgeschlagenen Bedingungen für Aufträge und die wirksamen Operationen zur Zuteilung fehlen noch. Der Baum selbst führt keine Git-Befehle aus. |
| Sessions | Der [Session-Dienst](architektur.md#abgleich-mit-pr-30) bündelt Registerzugriff und Startwege. [Native Teamaufträge](https://github.com/Luis85/Minimap-Fork/blob/9975ee2655b602fae7a479da6be8eea4117c1e11/src/main/sessions/native-team.ts) verknüpfen Auftrag und Eltern-Session. Die Führung einer Gruppe, unveränderliche Owner und die Zuteilung eines Workspaces brauchen zusätzliche fachliche Regeln. |
| Workspaces | Die [Vorbereitung beim Chatstart](../../../../src/main/sessions/chat-worktree.ts) und die [bestehende Worktree-Verwaltung](../../../../docs/adr/0032-arbeitsstaende-und-worktrees.md) liefern Bausteine. Zu entwerfen ist die Bindung an einen Einsatz über Vorbereitung, Start, Wiederaufnahme und Freigabe hinweg. Die Reservierung einer Session allein genügt dafür nicht. |
| Anbietergrenze | Bei [anbieterinternen Sub-Agenten](../../../agents-actors-and-personas/issues/83-sub-sessions-eines-agenten.md) kennt Minimap weder jeden Unterauftrag noch dessen Kosten. [Werkzeuge mit Projektcode](../../../../docs/adr/0056-werkzeuge-von-agenten-mit-code-aus-dem-projekt.md) können mit Benutzerrechten laufen. Ein Hinweis im Prompt und eine ausgeblendete Schaltfläche reichen für das Worktree-Verbot nicht. Vor einer Umsetzung ist für jeden Ausführungsweg zu belegen, wie die erlaubten Zugriffe tatsächlich begrenzt werden. |

## Arbeit im Work Backlog

Der Projektchat bleibt die gemeinsame Anlaufstelle. Du kannst einen Auftrag an die [Work Backlog Factory](../../../delivery-system/spec.md#work-backlog-factory) richten. Deren Orchestrator führt den Faden zum Ticket und wählt den nächsten ausführbaren Schritt. Bei einer Rückfrage kann der Projektchat dieselbe offene Frage zeigen. Du musst dafür keinen zweiten Auftrag formulieren.

Lokal teilen sich Umsetzung und Prüfung im [CSV-Beispiel](../../../delivery-system/specs/work-backlog-factory-ablauf.md#was-im-ticket-steht) einen Platz und laufen in getrennten Chats. Im Verbund übernimmt eine Subfactory den Auftrag. Die Main-Factory führt das Backlog ohne eigene Worker. Für den Projektchat gelten [dieselben Übergaben](../../../delivery-system/specs/work-backlog-factory-uebergaben.md).

## Zum Durchspielen

| Fall | Erwartung an den Entwurf |
| --- | --- |
| Zwei Chats mit Owner „Frontend“ liefern in umgekehrter Reihenfolge. | Die Kennungen führen jeden Stand zum richtigen Auftrag. C startet erst, wenn beide Stände vorliegen, und nur einmal. |
| B scheitert. A ist bereits geliefert. | A bleibt verwendbar. Der Orchestrator kann die Korrektur von B separat beauftragen. Kein gemeinsames Ergebnis vor erfolgreicher Integration. |
| In C wurde die erste Fassung von B geprüft. Vor meiner Freigabe trifft eine neue ein. | Ich erkenne, welche Fassung geprüft wurde. Für die neue Kombination braucht es eine neue Prüfung. |
| Der Anbieter kann einen Sub-Agenten starten, aber dessen Workspace nicht begrenzen. | Der Orchestrator wählt eine geeignete native Session oder meldet den Grund, warum die Arbeit wartet. |
| Minimap startet nach der Workspace-Zuteilung neu. | Die Hauptsession findet die Zuteilung wieder. Weder ein zweiter Worktree noch ein zweiter Worker startet auf Verdacht. |

**Offen für das Designreview.** Wie lassen sich die Grenzen der Worker und die Berichte über alle Kommunikationswege je Anbieter belegen? Wie erteilt ein Mensch die Befugnis zur mehrstufigen Führung, und wie zählen die Ebenen bei den Gruppenlimits? Welche Belege braucht der Mensch zur Freigabe des gemeinsamen Stands?
