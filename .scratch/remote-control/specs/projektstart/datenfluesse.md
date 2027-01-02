# Datenflüsse vom Projekt zum Chat

[Projektstart](../projektstart.md) · [Datenmodell](datenmodell.md) · [Architektur](architektur.md) · [Anwendungsfälle](anwendungsfaelle.md)

Die folgenden Abläufe beschreiben das Ziel. Nachrichtennamen in den Diagrammen stehen für fachliche Schritte. Sie sind keine neuen API-Methoden.

## Öffnen und lesen

```mermaid
sequenceDiagram
    participant U as Safari
    participant G as Gerätetor
    participant P as Projektsicht
    participant Q as Quellen
    U->>U: Entwurf zeigen
    U->>G: Projekt und Zeitzone
    G->>G: Zugang prüfen
    G->>P: Projekt abfragen
    P-->>G: Projektchat und Startoptionen
    G-->>U: Erlaubte Aktionen
    par Tagesstand
        P->>Q: Heute fällig?
    and Gespräche
        P->>Q: Letzte Aktivität
    and Pull Requests
        P->>Q: Offene PRs
    end
    Q-->>P: Daten je Teil
    P-->>G: Zeilen und Bezüge
    G-->>U: Erlaubte Teile
    opt Überblick sichtbar
        U-->>G: Anzeige bestätigen
        G->>P: Tagesstand merken
    end
```

1. **Ziel zuerst.** Ein vorgegebenes Detailziel hat Vorrang. Beim freien Projektstart erhält die Ansicht eine eigene Kennung für diesen Aufruf. Der lokale Entwurf gehört zu diesem Zugang und diesem Projekt. Tippen darf beginnen, während Daten nachladen. Über die Zustellung entscheidet der Rechner.
2. **Getrennt lesen.** Minimap löst die [Bindung des Projektchats](datenmodell.md#projektchat-und-rückmeldungen) auf. Bei einem vorhandenen Chat lädt es die erlaubten Ausschnitte und die offenen Fragen der Inbox. Die Projektsicht kann schon vor dem ersten Auftrag Verweise enthalten. Kein Abruf von PR-Details oder Gesprächsverläufen hält die Eingabe auf. Der Rechner filtert vor dem Zählen und Sortieren. Die Liste und der Überblick verwenden dieselbe freigegebene Projektsicht. Die gestrige Arbeit darf auch außerhalb der ersten sichtbaren Zeilen liegen.
3. **Antwort prüfen.** Vor dem Ausliefern werden Rechte und Ziel erneut geprüft. Bei jedem Teil müssen Zugang, Projekt und aktueller Aufruf noch stimmen, auch nach A → B → A. Veraltete Antworten verwerfen. Ein neuer Stand derselben Quelle darf nicht von einem älteren überschrieben werden.
4. **Fokus behalten.** Eine späte Antwort ergänzt die passende Stelle. Ist inzwischen ein Auftrag unterwegs oder ein Chat offen, wird der Einstieg nicht wieder vorgeschoben. Ein ungesehener Überblick bleibt fällig.

## Einmal am Tag je Projekt und Gerät

**Festgelegt** ist die Trennung nach Projekt und Gerät. **Vorgeschlagen** ist der folgende Ablauf.

- Der Rechner nutzt seine aktuelle Zeit und die geprüfte Zeitzone des Geräts. „Gestern“ liegt zwischen dem Beginn des vorigen lokalen Kalendertags einschließlich und dem heutigen Tagesbeginn ausschließlich. Das gilt auch bei 23 oder 25 Stunden. Ein Wert wie `quietMs` allein belegt kein Kalenderdatum. Bei unbekannter Zone die Zeitzone des Rechners verwenden und den Zeitbezug kenntlich machen.
- Eine automatische Anzeige reserviert kurz den fälligen Stand der erkannten Kopplung für dieses Projekt und Datum. Ein zweiter Tab zeigt die freie Eingabe sofort. Manuelles Lesen bleibt möglich. Andere Geräte und Projekte teilen keine Reservierung.
- Erst wenn die Tagesnachricht tatsächlich in der aktiven Ansicht angezeigt wurde, wird der Vermerk „gezeigt“ bestätigt. Ein bestätigter Leerstand oder eine nützliche Teilantwort mit kenntlich gemachter Lücke genügt. Die Begrüßung allein, ein Ladeplatzhalter und ein Gesamtausfall genügen nicht.
- Schließt sich die Ansicht vorher, wird die Reservierung frei oder läuft ab. Bestätigungen sind wiederholbar und gelten nur für die zugehörige Anzeige. Bei Verlust der Bestätigung und anschließendem Absturz kann die Nachricht noch einmal erscheinen. Ein Auftrag entsteht dadurch nie.
- Eine Rückkehr in einen bestehenden Chat, eine Benachrichtigung, ein Hintergrundabruf oder ein Agentenaufruf verbraucht den Überblick nicht. Der nächste Kalendertag zählt ab dem nächsten freien Projektstart. Mitternacht löst keinen laufenden Dialog ab.

### Wie aus Daten ein kurzer Überblick wird

**Festgelegt.** Minimap zeigt sofort die verfügbaren, freigegebenen Projektdaten im Chat. Es wartet auf keinen Agenten und benötigt keinen Modellaufruf. Dazu gehören die sichtbare Aktivität, bestätigte Fakten eines [Arbeitsstands](../../../../docs/adr/0027-arbeitsstand-und-projekt.md) und die PR-Übersicht. So lässt sich zu jedem Satz der zugrunde liegende Chat, Arbeitsstand oder PR öffnen. Ein erneuter Abruf aktualisiert nur diese Lesesicht.

**Ausführliche Zusammenfassung auf Anfrage.** Erst eine ausdrücklich gesendete Nachricht im Composer beauftragt einen Agenten. Sie folgt dem normalen Weg für einen ersten Auftrag oder für eine Antwort im geöffneten Chat. Der Agent liest nur die für ihn zugänglichen Quellen. Er bekommt keinen zusätzlichen Zugriff aus der Sicht des gekoppelten Geräts. Fehlen ihm Daten, benennt er die Lücke. Der Tagesvermerk bleibt davon unberührt.

| Frage | Zugelassene Grundlage | Bei fehlendem Beleg |
| --- | --- | --- |
| Wo haben wir gestern aufgehört? | Letzte sichtbare inhaltliche Aktivität im Zeitfenster, mit Chatverweis. Eine erlaubte Ergebnisnotiz kann den Titel ergänzen. | Nur den belegten Titel nennen. Liegt die letzte Aktivität früher, ihr Datum nennen. Fehlende Zeit oder Leserechte nicht als „nichts passiert“ ausgeben. |
| Welche PRs sind offen? | Sichtbare offene PRs des Projekts einschließlich gekennzeichneter Entwürfe. Doppelte Arbeitskopien zusammenführen. Status der Prüfungen und des Reviews nur für den passenden Stand. | Bei veraltetem Abruf den Stand kennzeichnen. Keine exakte Gesamtzahl aus einer unvollständigen Seite ableiten. Ohne Quelle gibt es keine Aussage über offene PRs. |
| Was ist der nächste Schritt? | Vorschlag für die Reihenfolge ist eine belegte Blockade, dann ein prüfbereiter PR mit ausstehendem Review, dann die letzte offene Arbeit. Ein Ziel und ein kurzer Grund. | Ohne belastbares Ziel bleibt die offene Frage. Keine erfundene Priorität. Ein Tippen auf den Vorschlag öffnet zunächst das Ziel. |

Im Beispiel sind die sechs erfolgreichen Prüfungen und das fehlende Review der Grund für **PR 42**. Ein grüner Prüfstand allein ist keine Freigabe. Die Frage im CSV-Chat ist eine normale Rückfrage, keine belegte Blockade des Projekts.

## Erster Auftrag

**Ziel vor dem Start klären.** Der Default-Composer adressiert den Projektchat. Die erste Nachricht an Minimap legt ihn bei Bedarf an. Spätere Nachrichten gehen in dieselbe Session. Die Wahl eines anderen Agenten eröffnet einen eigenen Chat. Wer auf eine Rückfrage antwortet, übergibt die konkreten [Kennungen von Auftrag und Frage](ereignisse.md#eine-frage-über-nacht). Ein Eingang aus der Inbox oder eine neue Worker-Meldung kann dieses Ziel nicht wechseln. Die [Weitergabe an den Menschen](architektur.md#weitergabe-einer-fachlichen-frage) ändert, wer entscheiden darf. Der Rückweg bleibt beim fragenden Einsatz.

```mermaid
sequenceDiagram
    participant U as Composer
    participant G as Gerätetor
    participant S as Session-Dienst
    participant L as Anbieter
    U->>U: Fassung sichern
    U->>G: Sendeauftrag
    G->>G: Rechte prüfen
    G->>S: Geprüfter Auftrag
    alt Anfrage bekannt
        S-->>G: Stand oder Konflikt
    else Neue Nachricht
        S->>S: Ziel im Projekt eindeutig auflösen
        opt Erster Start
            S->>S: Owner und Session binden
        end
        S->>S: Nachricht mit Auftrag sichern
        S->>S: Recht erneut prüfen
        alt Ziel belegt
            S->>S: Auftrag einmal vormerken
        else Lauf erforderlich und zulässig
            S->>S: Übergabe vermerken
            S->>L: Lauf beginnen
            L-->>S: Übernahme bestätigen
        end
        S-->>G: Chat und PR-Bezug
    end
    G-->>U: Ziel oder Grund
```

Das Diagramm zeigt die Eingabe eines neuen Auftrags. Beim ausdrücklichen Senden sichert der Composer die Revision und eine Anfragekennung. Mit der Anfrage gehen Projekt, Text, Agentenwahl und gegebenenfalls der PR-Bezug ans Gerätetor. Der Dienst reserviert das Schreibrecht. Er sichert zuerst den Eintrag im Register, dann die Nachricht im Chat. Beide Bestätigungen müssen vor dem Übergabevermerk vorliegen.

**Gleichzeitige erste Aufträge.** Der Rechner reserviert die Bindung an den Projektchat unabhängig von der Anfragekennung. Starten iPhone und Rechner zugleich, erzeugt nur der erste angenommene Auftrag die Session. Der zweite löst die Bindung nach dem ersten Start neu auf und schreibt im selben Chat mit eigener Auftragskennung. Er wird bei Bedarf vorgemerkt. Ist der erste Start unklar, wartet auch der zweite auf die Klärung. Ein doppelter Versand derselben Anfrage erzeugt keinen weiteren Auftrag.

Ein neuer Chat entsteht fachlich zusammen mit dem ersten Auftrag. Erst jetzt wird der Agent fest. Ohne Auswahl gilt `minimap`. Eine ausdrücklich gewählte, nicht mehr gültige Identität wird abgewiesen. Den Arbeitsort und gültige Vorgaben bestimmt der Rechner im Projekt. Fehlen notwendige Werte, ist eine gezielte Korrektur möglich. Weder der Tagesüberblick noch andere Chatverläufe werden ungefragt angehängt.

Die Reihenfolge folgt dem [Entwurf des Session-Dienstes](../../../architecture/specs/session-dienst.md). Die erste Nachricht und der Chat müssen als fachliche Einheit wiederherstellbar sein. Eine PR-Verknüpfung kann getrennt scheitern.

### Was nach einem Abbruch gilt

| Letzter belegter Stand | Reaktion des Systems | Was der Mensch sieht |
| --- | --- | --- |
| Sicher abgelehnt oder Speicherung vor Übergabe gescheitert | Keine Zustellung. Unvollständigen Start nach den Regeln des Dienstes zurücknehmen. | Text und Grund bleiben. Korrigieren und bewusst senden. |
| Selbe Anfrage, selber Auftrag, Bestätigung fehlt | Zuerst über [Start und Wiederaufnahme](../../../../src/renderer/src/phone/api/starts.ts) den Stand derselben Anfrage klären. Keine neue Startkennung für einen Doppeltipp. | „Start wird geprüft“ oder der schon bestehende Chat. |
| Selbe Anfrage mit geändertem Inhalt oder Agenten | Konflikt. Weder bestehenden Auftrag verändern noch einen zweiten beginnen. | Ursprünglichen Stand klären. Neu geschriebener Text bleibt getrennt. |
| Übergabe vermerkt, Ausgang nach Absturz nicht belegbar | Als „unklar“ sperren. Der Dienst gleicht den tatsächlichen Lauf ab. Keine automatische Wiederholung. | Nur der Mensch entscheidet nach Klärung über einen weiteren Versuch. |
| Start bestätigt, PR-Verknüpfung fehlt (`unlinked`) | Bereits gestarteten Chat übernehmen. Nur den Bezug nach erneuter Prüfung reparieren. | „Chat gestartet · Verknüpfung fehlt“. Kein zweiter Start. |
| Erfolg, aber inzwischen weitergeschrieben oder Projekt gewechselt | Nur die gesendete Revision quittieren. Kein Ansichtswechsel im neuen Projekt. | Folgeentwurf und aktuelles Ziel bleiben erhalten. |

## Teilnehmer anzeigen

1. **Einladung.** Der gewählte Chat hat eine eindeutige Session-Kennung. Eine Einladung, eine Erwähnung oder die Mitgliedschaft in einem Inbox-Faden fügt der Teilnehmerliste dieses Chats niemanden hinzu.
2. **Bestätigung.** Der Rechner ordnet den [bestätigten Beitritt](datenmodell.md#ab-wann-zählt-ein-agent-als-teilnehmer) der richtigen Session und dem richtigen Akteur zu. Berechtigte Ansichten zeigen Noah ab diesem Stand an, auch ohne Beitrag. Die Anzeige benötigt weder einen offenen Lauf noch einen vollständigen Verlauf. Owner, Ablage und Schreibrecht bleiben unberührt.
3. **Austritt und Wiederverbindung.** Nach dem Austritt verschwindet Noah aus der aktuellen Liste. Vorschlag für die Wiederaufnahme ist, je Session den letzten bestätigten Stand erneut zu lesen. Doppelte oder überholte Meldungen dürfen ihn nicht zurücksetzen. Nur ein neuer bestätigter Beitritt macht Noah wieder zum Teilnehmer.
4. **Beiträge.** Eine Antwort aus Noahs Session bleibt ihm als Urheber zugeordnet. Die Teilnahme allein löst keine Nachricht und keinen Agentenlauf aus. Sie erzeugt keinen weiteren Eintrag unter „Letzte Sessions“.

## Bericht an einen Agenten

**Zwei Chats, eine Rückfrage.** Mia arbeitet in **„Mobile Suche“** (A). Sie wählt Noah als fachlichen Ansprechpartner und bittet um eine Empfehlung. Die [Hierarchie](datenmodell.md#hierarchie-der-agenten) hilft bei der Wahl. Weder das Öffnen des Projekts noch eine Blockade oder eine neue Leitung versenden einen Bericht. Noah hat mehrere Chats. Für diese Frage ist noch keiner als Ziel festgelegt.

1. **Vorschlagen.** In A sehe ich den Vorschlag, mit Noah **„Rückfrage zu Mobile Suche“** (B) zu starten, und den genauen Text von Mia. „Die Suche passt neben den Projektnamen. Bei langen Namen wird es eng. Was empfiehlst du?“ Bis zur Freigabe gibt es weder B noch eine vorgemerkte Nachricht. Bei Ablehnung bleibt es dabei.
2. **Freigeben.** Ich bestätige Ziel und Text. Minimap prüft die gewählte [Berichtslinie](datenmodell.md#hierarchie-der-agenten), das Projekt, die Erlaubnis für diese Post und das Recht zum Start. Erst dann startet B mit Mias Bericht als erster Nachricht und Noah als festem Owner. Noah sieht Mia als Absenderin. Er erhält weder den gesamten Verlauf von A noch ein Leserecht darauf. Lea erhält keine Kopie.
3. **Antworten.** Noah arbeitet in B. Er antwortet „Bei wenig Platz würde ich nur die Lupe zeigen.“ Minimap ordnet die Antwort der [ursprünglichen Nachricht](datenmodell.md#rückweg-einer-antwort) in A zu. Ich sehe sie [direkt unter Mias Frage](bildschirm.md#eine-rückfrage-an-noah) mit Noahs Namen. Meine nächste Eingabe in A geht weiterhin an Mia.

```mermaid
sequenceDiagram
    participant A as Mia · Mobile Suche
    participant P as Minimap · Post
    A->>P: Bericht mit Frage an Noah vorschlagen
    Note over A,P: Ich prüfe Ziel und Text und gebe beides frei
    create participant B as Noah · Rückfrage zu Mobile Suche
    P->>B: Chat mit Mias Bericht starten
    B-->>P: Antwort auf diesen Bericht
    P-->>A: Noahs Antwort bei Mias Frage anzeigen
```

**Was beim Reporting Root ankommt.** Minimap erhält für Frage und Antwort jeweils [einen Verweis](orchestrator.md#was-minimap-als-reporting-root-erhält). Beide verweisen auf den Austausch zwischen A und B. Die entsprechende Statusänderung [weckt keinen Agenten](ereignisse.md#was-einen-agentenlauf-auslösen-darf). Der Projektchat wird weder zum dritten Gesprächspartner noch zum Umweg für Noahs Antwort.

**Was die Freigabe abdeckt.** Ist ein bestimmter Chat mit Noah für diese Rückfrage bereits als Ziel festgelegt, prüft Minimap die Freigabe für diese Session. Minimap wählt keinen Chat nach Titel, letzter Aktivität oder Teilnahme aus. Die [Erlaubnis](../../issues/253-agent-schreibt-gezielt-einer-session.md) gilt für die konkrete Quelle und das konkrete Ziel, ist begrenzt, widerrufbar und höchstens acht Stunden gültig. Ein anderes Ziel braucht eine eigene Freigabe. Ändern sich vor dem ersten Start Ziel oder Text, sehe ich den geänderten Vorschlag zur erneuten Freigabe.

**Wenn etwas dazwischenkommt.** Wechselt die fachliche Leitung vor der Zustellung zu Sam, muss Mia neu wählen. Ein Wechsel der organisatorischen Leitung berührt die Wahl von Noah nicht. Bei fehlendem Recht oder unzulässigem Ziel bleibt der Bericht mit einem Grund in A. Ist ein vorhandenes Ziel beschäftigt, wartet die erlaubte Nachricht. Eingaben des Menschen gehen vor. Ein Widerruf vor Zustellung stoppt den Versand. Bei unklarem Ausgang nach einem Abbruch zuerst den Stand lesen, nie blind erneut starten oder senden.

**Wie weit der Austausch reicht**

- **Nur informieren.** In einem vorhandenen, freigegebenen Ziel erscheint ein Hinweis sofort und geht mit dem nächsten Lauf mit. Er startet keinen Lauf und erwartet keine Antwort. Ohne Ziel wird für einen bloßen Hinweis kein Agent gestartet.
- **Eine Antwort einholen.** Die Post erlaubt höchstens eine Antwort auf Mias Nachricht. Sie ist keine Zustimmung des Menschen und löst keine weitere Nachricht an Noah aus. Mia kann das Ergebnis im eigenen Chat verarbeiten.
- **Weiter diskutieren.** Ein längerer Austausch der Agenten gehört in einen [Faden der Inbox](../../../agents-actors-and-personas/issues/84-direkte-session-zwischen-zwei-agenten-als-faden-in-der-inbox.md). Für die einzelne Rückfrage braucht es keinen dritten Chat.

## Zuordnen und fortsetzen

1. **Aktion anbieten.** Der Rechner ermittelt für jede Session die [zulässige Aktion](datenmodell.md#wann-ist-eine-zuordnung-sinnvoll) aus dem Recht zum Ordnen, dem belegten Owner und der vorhandenen Ablage. Das Handy verwendet sie im Chatmenü und bei der Mehrfachauswahl. „Bei Mia“ allein sagt nichts darüber aus, ob es eine lösbare Zuordnung gibt.
2. **Am Rechner prüfen.** Vor dem Speichern erneut Projekt, Recht und aktuelle Zuordnung prüfen. Neu anhängen geht nur bei Owner `minimap`, freier Ablage und einem zulässigen Agenten desselben Projekts. Lösen entfernt nur die gewählte bestehende Zuordnung, auch die eines Mia-Chats. Hat sich die Zuordnung zwischenzeitlich geändert, den aktuellen Stand zeigen und keine fremde Änderung überschreiben.
3. **Mehrere Sessions prüfen.** Bei einem [gemeinsamen Auftrag](../../../../src/shared/remote/agent-sessions.ts) zählt jede Session für sich, auch jeder Zweig. Ist eine unzulässig, bleibt der ganze Auftrag ohne Änderung. Das gilt auch für Anfragen älterer Geräte. Teilt das Handy eine große Auswahl in [mehrere Aufträge](../../../../src/renderer/src/phone/composables/use-session-agents.ts), gilt diese Zusage je Auftrag. Bereits bestätigte Änderungen bleiben sichtbar.
4. **Anzeige aktualisieren.** Nur die [Ablage der Zuordnung](../../../../src/main/device-sessions/agent-sessions.ts) ändert sich. Die Geräte lesen die betroffene Gruppierung neu. Position und Anzahl der Einträge in „Letzte Sessions“ bleiben gleich. Es entstehen weder Nachricht noch Agentenlauf.
5. **Antwort senden.** Die Oberfläche übergibt die gewählte Session und die neue Nachricht. Der Dienst liest den Owner der Session. Ein Gruppenname, der letzte Absender und eine Agentenadresse aus einer früheren Ansicht sind keine Angaben für die Ausführung.

## Fortsetzen und Agentenzugriff

1. **Bestehender Chat.** Die gewählte Session wird über ihren Verweis aufgelöst. Nach Sichtprüfung lädt der Rechner den Verlauf samt erlaubten Beteiligten und Bezügen. Die Antwort adressiert diese Session. Es gibt keinen erneuten Start mit kopiertem Verlauf und keine Wahl eines anderen Owners.
2. **Gleichzeitige Eingaben.** Für native Chats ordnet der Session-Dienst die Eingaben des Menschen von Rechner und Handy. Läuft schon ein Auftrag, gelten die Regeln für Lenken oder Vormerken. Ein konkurrierender anderer Schreiber erhält `session-busy`. Ein bereits laufender Auftrag endet nicht durch Schließen von Safari.
3. **CLI oder MCP.** Der jeweilige Aufrufer nutzt eine zugelassene Katalogoperation. Das Tor prüft Identität, Umgebung und Rechte. Der Session-Dienst prüft Ziel, Owner und Schreibrecht wie beim mobilen Weg. Das Ergebnis geht an den Aufrufer. Nur freigegebene Änderungen erscheinen später in der Projektsicht.
4. **Aktualisierung.** Neue sichtbare Aktivität aktualisiert die richtige Zeile anhand der Session-Kennung. Änderungen am PR aktualisieren den PR-Stand. Nach einer Verbindungslücke erst den aktuellen Stand lesen. Eine neue Zeile, ein geänderter Status oder eine frühere Antwort darf weder einen Entwurf senden noch den Fokus wechseln.
