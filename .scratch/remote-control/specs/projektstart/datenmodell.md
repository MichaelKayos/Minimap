# Datenmodell des Projektstarts

[Projektstart](../projektstart.md) · [Architektur](architektur.md) · [Datenflüsse](datenfluesse.md)

**Fachliches Modell für das Review.** Die Namen im Diagramm bezeichnen Konzepte. Spalten, Ablageformat, Routen und neue öffentliche Typen sind damit nicht festgelegt. Grundlage sind [ADR 0066](../../../../docs/adr/0066-zielbild-der-session.md) und [ADR 0067](../../../../docs/adr/0067-was-zu-einem-chat-gehoert.md).

## Was ist ein Chat?

Ein Mensch sieht einen **Chat**. Technisch ist es genau **eine Session**. Ein Agent kann beliebig viele Chats besitzen. Jeder hier startbare Chat hat von der Annahme des ersten Auftrags an genau einen festen Agenten als **Owner**. Der Owner beantwortet die Frage „Wessen Session ist das?“. Wer sie gestartet hat, wer daran teilnimmt und wer gerade schreiben darf, sind getrennte Fragen.

[Owner, Teilnehmer und Zuordnung im Detail](#owner-teilnehmer-und-zuordnung) · [Agentenhierarchie](#hierarchie-der-agenten) · [Anbindung an den Session-Dienst](architektur.md#abgleich-mit-pr-30)

```mermaid
erDiagram
    PROJECT ||--o{ SESSION : umfasst
    SESSION ||--o{ ENTRY : dokumentiert
    SESSION ||--o{ LINK : verweist
    SESSION o|--o{ RUN : hat
    THREAD ||--o{ THREAD_TARGET : erreicht
    SESSION ||--o{ THREAD_TARGET : antwortet
```

Das Diagramm beschreibt eigene Chats und deren Kontext. Ein Lauf kann auch allein stehen. Eine unübernommene fremde Session und ein Cloud-Verweis sind nach ADR 0066 Sonderfälle außerhalb des hier startbaren Bestands. Eine Shell ist kein Chat. Keiner dieser Einträge wird durch das Auflisten zum eigenen Chat.

| Objekt | Identität und Inhalt | Regel und Verantwortung |
| --- | --- | --- |
| Projekt | Stabile Projektidentität im Profil. Für das Handy ein auflösbarer Projektverweis. | Der Rechner löst die geöffnete Umgebung auf. Zugehörige Worktrees können denselben Projektbezug haben. Bei unklarer Zuordnung zwei gleichnamige Projekte getrennt halten. Siehe [ADR 0027](../../../../docs/adr/0027-arbeitsstand-und-projekt.md). |
| Agent | Im Projekt gültige Agentenkennung, Anzeigename und Verfügbarkeit. | Eine Umbenennung ändert keine Identität. Ein deaktivierter Agent behält seine Chats. Kein stiller Ersatz beim Schreiben. |
| Hierarchie | Je Agent 0 bis n direkte Beziehungen `reports_to` zu anderen Agenten im Projekt, jeweils mit Zuständigkeit. | Die Agentenverwaltung löst die Kennungen im Projekt auf. Die [Hierarchie](#hierarchie-der-agenten) ändert keine Session. |
| Session | Minimap-Kennung, Projektbezug, Owner, Art, Anbieter, Herkunft und Arbeitsort. Metadaten wie Titel, Erzeugungszeit, Aktivität, Zustand und Archivstatus. | Der Session-Dienst vergibt die Kennung und bindet den Owner beim Start. Anbieterkennungen sind Referenzen. Mehrere Läufe und ein `/clear` ändern die Identität nicht. |
| Projektchat | Eine eindeutige aktive Verbindung zwischen Projekt und Session mit Owner `minimap`. | Projektweit derselbe [Eingang](#projektchat-und-rückmeldungen). Andere Chats von Minimap bleiben eigene Sessions. |
| Auftrag | Kennung innerhalb des Projekts, Ursprung im Chat, Ziel, optionaler Elternauftrag, Status und Ergebnis. | Mehrere Aufträge je Projektchat. Jeder Worker-Einsatz bezieht sich auf genau einen Auftrag und einen Versuch. |
| Beteiligung | Session, Akteursart und Kennung, Rolle, Beginn und gegebenenfalls Ende. | Der Owner wird aus der Session abgeleitet. Für weitere Agenten zählt der [bestätigte Beitritt](#ab-wann-zählt-ein-agent-als-teilnehmer). Teilnahme erteilt keine Schreibrechte und schafft keinen zweiten Owner. |
| Zuordnung | Session und optionaler Agentenbezug im Projekt. | Die Ablage für Gruppierungen verwaltet den Bezug getrennt von Owner und Verlauf. |
| Verlauf | Geordnete Beiträge mit stabiler Position, Urheber, Zeit, Auftrag und ggf. Laufbezug. | Der Chat führt den Verlauf. Die Listenansicht braucht nur erlaubte Ausschnitte. Spätere Änderungen eines Titels schreiben keine Nachricht um. |
| Verknüpfung | Session, Art des Bezugs, auflösbares Ziel, z. B. PR, Ticket, Arbeitsstand oder andere Session. | Der für den Bezug zuständige Dienst schreibt ihn. Ein Bezug gewährt keinen Zugriff auf sein Ziel. Ein PR kann mit mehreren Chats verbunden sein. |
| Lauf | Eigene Laufkennung, ggf. Session, Start und Ergebnis. | Der ausführende Dienst meldet Fortschritt. Das Ende eines Laufs beendet den Chat nicht. |
| Session-Post | Auftrag in der Quellsession, Nachricht je Ziel mit eigenem Zustellstand und höchstens einer Antwort. | Minimap bindet den [Rückweg](#rückweg-einer-antwort) an den Auftrag. Eine Nachricht allein belegt keinen Beitritt. |
| Inbox-Faden | Eigene Fadenkennung und belegte Beziehung je antwortendem Agenten zur jeweiligen Session. | Die Inbox verwaltet die Zustellung. Ein gemeinsamer Faden mit Mia und Noah kann zwei Sessions erreichen. Die Fadenkennung ist kein Schreibziel für eine beliebige Session. |

## Owner, Teilnehmer und Zuordnung

**Beispiel.** Der bisherige Chat „CSV-Export planen“ hat Minimap als Owner. Später lege ich den Chat bei Mia ab. Jetzt finde ich ihn dort wieder. Mia hat dadurch keine Nachricht erhalten und kann den Verlauf nicht allein wegen der Ablage lesen. Wenn ich im Chat weiterschreibe, arbeitet weiterhin Minimap.

| Frage | Beziehung je eigenem Chat | Wer entscheidet? | Was ändert sich? |
| --- | --- | --- | --- |
| Welcher Agent führt den Chat? | **Owner** · genau ein Agent | Der Session-Dienst bindet die gewählte Agentenkennung bei Annahme des ersten Auftrags. Ohne Wahl gilt `minimap`. | Die Kennung bleibt für die Lebensdauer des Chats fest. Der Agent kann viele Sessions besitzen. |
| Wer ist am Gespräch beteiligt? | **Teilnehmer** · einer bis viele, einschließlich des Owners | Der Chat kennt den Owner und die [bestätigte Beteiligung](#ab-wann-zählt-ein-agent-als-teilnehmer) von Menschen und Agenten. | Die Zusammensetzung kann sich ändern. Frühere Beiträge behalten ihren Urheber. |
| Wo finde ich den Chat zusätzlich? | **Zuordnung** · keine oder eine je Session | Eine berechtigte Person kann [Minimap-Chats zuordnen und bestehende Zuordnungen lösen](#wann-ist-eine-zuordnung-sinnvoll). Der Rechner speichert die Ablage für das Projekt. | Die Gruppierung auf den Geräten ändert sich. Allein daraus entsteht weder Beteiligung noch eine Zustellung. |

```mermaid
erDiagram
    AGENT ||--o{ SESSION : besitzt
    AGENT ||--o{ ASSIGNMENT : gruppiert
    SESSION ||--o| ASSIGNMENT : hat
    SESSION ||--|{ PARTICIPATION : kennt
    ACTOR ||--o{ PARTICIPATION : beteiligt
```

### Eine verbindliche Angabe je Beziehung

Die Namen beschreiben das fachliche Modell. Eine physische Ablage ist damit noch nicht festgelegt. `ACTOR` steht für die stabile Identität eines Menschen oder eines Agenten.

- **`ownerAgentId`** ist die Agentenidentität der Session. Für einen neuen Chat kann ich die Wahl bis zur Annahme des ersten Auftrags ändern. Der bestehende Projektchat bleibt bei Minimap. Fortsetzen, Umbenennen, Archivieren und `/clear` ändern ihn nicht. Fehlt sein Profil später, bleibt die Identität erhalten. Der Chat zeigt den Grund, falls er nicht schreiben kann. Es gibt keinen stillen Ersatz. Eine freigegebene Änderung am Profil kann ab dem nächsten Lauf wirken, ohne die Identität des Agenten zu ändern. Siehe [E393](../../../architecture/specs/zielarchitektur.md).
- **`participants`** ist die Sicht auf die beteiligten Personen und Agenten. Der Owner erscheint genau einmal, abgeleitet aus der Session. Es gibt kein zweites änderbares Owner-Feld in der Teilnehmerliste. Für weitere Agenten zählt der bestätigte Beitritt zu genau dieser Session. Entscheidend sind Session-Kennung, Akteursart und stabile Kennung des Akteurs. Ein Mensch am Rechner und auf dem iPhone bleibt dieselbe Person. Eine Erwähnung im Text und das Öffnen auf einem zweiten Gerät fügen niemanden hinzu.
- **`assignedAgentId`** steht für den optionalen Bezug der Ablage. Die bisherige Agentenadresse darf erst nach eindeutiger Auflösung im richtigen Projekt als Agentenkennung gelten. Lösen entfernt ausschließlich den Bezug. Es gibt keinen Wechsel von Modell, Arbeitsordner, laufendem Prozess, Wissen oder Rechten.

### Ab wann zählt ein Agent als Teilnehmer?

**Entscheidung.** Ich lade Noah zu „Mobile Suche“ ein. Sobald sein Beitritt **zu diesem Chat** bestätigt ist, erscheint er als Teilnehmer, auch wenn er noch nichts geschrieben hat. Mia bleibt Owner. Ihr zweiter Chat „Lesbarkeit im Dunkelmodus“ bleibt unberührt.

| Was ist belegt? | Wer steht in der Teilnehmerliste von „Mobile Suche“? |
| --- | --- |
| Ich erwähne Noah und lade ihn anschließend ein. Sein Beitritt ist noch offen. | Mia als Owner und ich. Eine offene, abgelehnte oder zurückgezogene Einladung ist keine Teilnahme. |
| Noahs Beitritt zu „Mobile Suche“ ist bestätigt. | Mia, ich und Noah. Noahs erster Beitrag ist dafür keine Voraussetzung. |
| Noah antwortet aus seiner eigenen Session. | Dieselben drei. Der Beitrag trägt Noahs Namen. Ein erneuter Empfang der Bestätigung fügt niemanden hinzu. |
| Noah verlässt den Chat. | Mia und ich. Noahs frühere Beiträge behalten ihren Urheber. |

**Vorschlag für das Datenmodell.** Die aktuelle Liste ergibt sich aus dem Owner und den aktiven Beteiligungen. Eine Beteiligung gehört zu genau einer Session und einem Akteur. Für den Menschen, der den Chat beginnt, zählt der angenommene erste Auftrag. Bei einem hinzugezogenen Agenten zählt die Bestätigung des Beitritts. Je Akteur gibt es in derselben Session höchstens eine aktive Beteiligung.

Jede Beteiligung hat einen belegten Beginn und gegebenenfalls ein Ende. Ein erneuter Beitritt nach einem Austritt beginnt einen neuen Zeitraum. Eine verspätete Bestätigung des alten Beitritts darf die Teilnahme nicht wiederherstellen. Der [Ablauf](datenfluesse.md#teilnehmer-anzeigen) trennt diese Nachweise vom Nachrichtentext.

**Teilnahme und Zugriffsrecht.** Die Teilnehmerliste dokumentiert Beteiligung. Ob jemand lesen, antworten, einen Lauf starten oder eine Freigabe erteilen darf, prüft das Tor für jede Aktion. Der Beitritt allein gibt Noah keinen Zugriff auf frühere Nachrichten.

**Ein Faden mit mehreren Agenten.** Mia und Noah sind im selben Inbox-Faden. Mias Session und Noahs Session haben je eine eigene Kennung und einen festen Owner. Die Teilnehmer des Fadens werden nicht pauschal in jede Session kopiert. Für den Chat zählen nur dort belegte Beteiligungen. Noah antwortet aus seiner eigenen Session. Eine solche Antwort überschreibt Mias Verlauf nicht.

### Wenn ein anderer Agent übernehmen soll

„Bei Mia anzeigen“ ist eine Ablageentscheidung. „Mit Mia weiterarbeiten“ ist ein neuer Auftrag. Dafür schlägt der Entwurf einen eigenen Chat mit Mia und einem sichtbaren Verweis auf den bisherigen Chat vor. Der Mensch wählt den zu übergebenden Kontext ausdrücklich aus. Der neue Chat entsteht erst beim Senden. Der Ursprung bleibt unverändert. Ein Verweis allein legt weder den ganzen Verlauf noch dessen Berechtigungen offen.

### Wann ist eine Zuordnung sinnvoll?

**Entscheidung für den Projektstart.** „An einen Agenten hängen“ gibt es für eine neue Zuordnung nur, wenn der Owner `minimap` ist. Eine bisherige Zuordnung bleibt sichtbar und lässt sich lösen, auch wenn der Chat einem anderen Agenten gehört. Maßgeblich sind der feste Owner und die vorhandene Zuordnung. Das Alter des Chats spielt keine Rolle.

| Owner | Bisherige Ablage | Anzeige und erlaubte Aktion bei ausreichendem Recht |
| --- | --- | --- |
| Minimap (`minimap`) | keine | „An einen Agenten hängen“ anbieten. |
| Minimap | bei Mia | „Mit Minimap · Bei Mia abgelegt“. Nur lösen. Danach ist eine neue Zuordnung möglich. |
| Mia | keine | „Mit Mia“. Der Chat ist bei Mia zu finden. Keine Aktion zum Anhängen oder Lösen. |
| Mia | früher bei Noah abgelegt | „Mit Mia · Bei Noah abgelegt“. Nur die alte Zuordnung lösen. Danach bleibt der Chat bei Mia. Ein erneutes Anhängen entfällt. |

**Folge fürs Datenmodell.** Ein neuer Mia-Chat braucht nur `ownerAgentId` für die Anzeige bei Mia. `assignedAgentId` bleibt leer. Für alte Ablagen genügt der bestehende Bezug. Ein Merkmal „alter Chat“ oder eine Kopie des Owners in der Ablage wäre überflüssig. Ist der Owner ungeklärt, bietet Minimap keine neue Zuordnung an. Auch der mitgelieferte Agent `assistant` ist kein Standard-Owner.

Die [bisherige Funktion](../../issues/535-bestehende-session-an-einen-agenten-haengen.md) gilt auch für laufende Sessions und Terminals. Der Laufzustand entscheidet nicht über den Owner. Der [Ablauf beim Zuordnen](datenfluesse.md#zuordnen-und-fortsetzen) beschreibt die Prüfung am Rechner. Der Entwurf ändert die heutige Funktion noch nicht.

## Hierarchie der Agenten

**Entschieden.** Ein Agent kann im selben Projekt mehreren Agenten gleichzeitig direkt unterstellt sein. Mia berichtet fachlich an Noah und organisatorisch an Lea. `reports_to` zeigt, an wen Mia sich wenden kann. Weder Noah noch Lea erhalten dadurch automatisch Nachrichten, Statusmeldungen oder Zugriff auf Mias Chats. Das gilt auch, wenn Mia blockiert ist.

```mermaid
flowchart TB
    MM(["Minimap"]) -->|Owner| CSV["CSV-Export planen"]
    CSV -.->|abgelegt bei| M(["Mia"])
    M -->|Owner| D["Lesbarkeit im<br/>Dunkelmodus"]
    M -->|Owner| S["Mobile Suche"]
    M -->|reports_to<br/>fachlich| N(["Noah"])
    M -->|reports_to<br/>organisatorisch| L(["Lea"])
    N -.->|nimmt teil| S
```

Die abgerundeten Felder stehen für Agenten, die Rechtecke für Chats. Mia führt beide eigenen Chats. Noah nimmt nur an „Mobile Suche“ teil, weil sein Beitritt dort bestätigt wurde. Lea nimmt an keinem der Chats teil. Der CSV-Chat ist bei Mia abgelegt und gehört weiterhin Minimap.

### Wie eine Berichtslinie beschrieben wird

`reports_to` ist eine gerichtete **Viele-zu-viele-Beziehung** zwischen Agenten. Ein Agent kann ohne Leitung arbeiten oder direkt an einen oder mehrere Agenten berichten. Umgekehrt können mehrere Agenten an dieselbe Leitung berichten. Jede Zeile beschreibt eine eigenständige Beziehung im Projekt.

| Projekt | Agent | Berichtet direkt an | Zuständigkeit |
| --- | --- | --- | --- |
| Nordlicht | Mia | Noah | fachlich |
| Nordlicht | Mia | Lea | organisatorisch |

**Vorschlag für das Datenmodell.** Die Zuständigkeit gehört zur Beziehung. Noah kann für Mia fachlich und für einen anderen Agenten organisatorisch zuständig sein. Die Begriffe sind Beispiele. Für die Identität einer Berichtslinie zählen Projekt, Kennung des berichtenden Agenten, Kennung der Leitung und Art der Zuständigkeit. Dieselbe Kombination zählt einmal. Die Namen in der Tabelle dienen der Anzeige. Die Reihenfolge der Einträge bestimmt keine bevorzugte Leitung.

**Beispiel für eine Änderung.** Die fachliche Leitung wechselt von Noah zu Sam. Nur die erste Zeile ändert sich. Lea bleibt organisatorisch zuständig. Noah bleibt Teilnehmer von „Mobile Suche“, bis seine Teilnahme endet. Sam tritt keinem Chat bei. Entfernt man die fachliche Linie ganz, bleibt die organisatorische bestehen. Ohne Berichtslinie erhält Mia keine Leitung als Vorgabe.

### Regeln für das Review

- **Eine Quelle.** Die [Agentenverwaltung](architektur.md#wo-die-hierarchie-anschließt) kann aus denselben Beziehungen auch ablesen, wer an Noah berichtet. Das Session-Register braucht dafür keine Kopie.
- **Gültigkeit.** Im Vorschlag sind Selbstbezüge und Kreise über alle Zuständigkeiten hinweg unzulässig. Mehrere Wege zur selben Leitung sind zulässig, solange kein Weg zum Ausgangspunkt zurückführt. Fehlende, mehrdeutige oder projektfremde Ziele bleiben ungeklärt. Eine gültige zweite Linie bleibt davon unabhängig.
- **Gezielt berichten.** Ein [Bericht](datenfluesse.md#bericht-an-einen-agenten) erfordert eine eigene Handlung und einen erlaubten Empfänger. Die Hierarchie allein startet keinen Agentenlauf. Teilnahme, Ablage und Zugriffsrechte bleiben unverändert.

**Sub-Sessions.** Startet Noah eine [Sub-Session](../../../agents-actors-and-personas/issues/83-sub-sessions-eines-agenten.md), verknüpft dieser Auftrag zwei Sessions. `reports_to` verbindet Agenten unabhängig von einem einzelnen Auftrag. Daraus folgt kein gemeinsames Kostenlimit. Stoppt Noah einen eigenen Chat, laufen Mias unabhängige Chats weiter.

## Projektchat und Rückmeldungen

**Entschieden.** Die App hat einen Hauptorchestrator, jedes Projekt einen fortlaufenden Minimap-Chat für alle Aufgaben. Für Nordlicht öffnen Rechner und iPhone denselben Verlauf. Der Tagesvermerk bleibt pro Gerät getrennt. „CSV-Export“ und „Mobile Suche“ sind zwei Aufträge innerhalb dieses Chats. Eine neue Aufgabe erzeugt keinen weiteren Projektchat.

**Vorschlag für die Zuordnung**

| Was wird aufgelöst? | Eindeutiger Bezug | Folge |
| --- | --- | --- |
| Projektchat | Profil des Rechners und stabile Projektkennung → aktive Session mit Owner `minimap` | Erst beim ersten angenommenen Senden an Minimap anlegen. Ein zweites Gerät, ein neuer Tag und ein anderer Worktree desselben Projekts verwenden dieselbe Bindung. Nie aus Titel, Ablage oder zuletzt benutztem Minimap-Chat ableiten. |
| Auftrag im Chat | Projektchat und Auftragskennung → zugehörige Nachrichten, Rückfragen, Kinder und Ergebnis | Eine gezielte Antwort enthält den Auftragsbezug. Die letzte eintreffende Worker-Nachricht setzt kein neues Schreibziel. |
| Rückmeldung | Projekt, Quelle und stabile Kennung der Kommunikation → Absender, Ziel, Status und letzter bestätigter Stand | Die Lesesicht des Reporting Root kann schon vor dem ersten Senden Verweise führen. Keine leere Session und kein Modellaufruf. Ein erneuter Empfang aktualisiert denselben Eintrag. |
| Lieferung | Auftrag, Einsatz und Versuch → vollständiges Ergebnis und vereinbarte Belege | Ein eigenes Arbeitsergebnis erreicht den beauftragenden Chat vollständig. Das gibt ihm keinen Zugriff auf die übrigen Nachrichten des Workers. |

Die [Verweise für Minimap](orchestrator.md#was-minimap-als-reporting-root-erhält) enthalten für sich keinen Nachrichtentext, keine Anhänge und keine daraus erzeugte Zusammenfassung. Inhalte zu einem Verweis werden mit aktuellem Leserecht aufgelöst. Nach Entzug des Leserechts verschwinden Inhaltsvorschauen. Ein gelöschter Chat darf über einen Verweis weder wieder erscheinen noch neu gestartet werden. Ein nicht erreichbarer Projektchat ist kein Beleg dafür, dass es ihn nicht gibt.

Eine Ablage bei Mia ändert die Bindung eines Projektchats an Minimap nicht. Umgekehrt wird ein bisheriger Minimap-Chat durch eine Zuordnung nicht zum Projektchat. Die Übernahme vorhandener Chats sowie Archivierung und bewusster Ersatz eines Projektchats sind [offene Designfragen](architektur.md#offene-designfragen).

### Wer gerade antworten darf

Die [Escape-Frage von B](ereignisse.md#eine-frage-über-nacht) hat eine feste Kennung und genau einen aktuellen Adressaten. **Fest** bleiben Projekt, Auftrag, Einsatz mit Versuch, fragender Worker, ursprünglicher Fragetext und der wartende Schritt in seiner Session. **Veränderlich** sind Zuständigkeit, Stand und Fassung der Frage. Die Weitergabe hält fest, wer sie wann an wen gegeben hat. Eine Empfehlung und die verbindliche Antwort haben jeweils einen eigenen Urheber.

| Stand derselben Frage | Wer kann entscheiden? | Was passiert bei B? |
| --- | --- | --- |
| Offen bei Noah | Nur Noah als direkter Auftraggeber dieses Einsatzes | B wartet. |
| Von Noah an mich weitergegeben | Nur ich über eine berechtigte Ansicht | B wartet weiter. |
| Von Noah oder mir beantwortet | Niemand mehr für diese Fassung | Der bestätigte Antwortbezug macht genau den wartenden Schritt einmal bereit. |
| Einsatz inzwischen beendet oder ersetzt | Keine Zustellung an den alten oder den neuen Versuch | Der Verlauf bleibt nachvollziehbar. Kein automatischer Neustart. |

**Vorschlag für das Speichern.** Die Inbox prüft Frage, aktuellen Adressaten und erwartete Fassung gemeinsam. Antwort und Weitergabe aus demselben Stand schließen sich aus. Nach bestätigter Weitergabe kann eine verspätete Antwort von Noah meine Wahl nicht vorwegnehmen. Bei zwei Geräten zählt die erste gültige Antwort. Das andere zeigt den bestätigten Stand und behält seinen ungesendeten Entwurf.

Jede Nachricht behält ihre eigene Kennung. Der Bezug auf die ursprüngliche Frage verbindet Weitergabe und Antwort. Zwei Fragen im selben Auftrag bleiben unterscheidbar. Das Speichern einer Antwort und die Fortsetzung von B sind getrennte Schritte. Geht die Verbindung dazwischen verloren, bleibt die Frage beantwortet. Erst der Abgleich der [Zustellbelege](ereignisse.md#inbox-und-wiederaufnahme) klärt, ob B die Antwort bereits verarbeitet hat.

## Wer führt einen Auftrag?

**Minimap** (`minimap`) ist der Hauptorchestrator der App. Der [Default-Composer](bildschirm.md#der-composer-als-eingang) adressiert Minimap, solange ich keinen anderen Agenten oder bestehenden Chat wähle. Jeder vorhandene Projektagent kommt als Worker infrage. Welche Aufträge er übernehmen kann, hängt von seiner Konfiguration, seiner Aktivierung, den Werkzeugen und dem freigegebenen Umfang ab.

Im [Beispiel](orchestrator.md#ein-auftrag-vom-iphone) beauftragt Minimap Noah. Noah ist Worker für diesen Auftrag und selbst Orchestrator für seine Teilaufträge. Er beauftragt zweimal „Frontend“. Die Rollen beziehen sich jeweils auf eine konkrete Übergabe.

| Beziehung | Gegenstand | Reichweite |
| --- | --- | --- |
| Owner | Ein Agent je eigener Session | Fest für die Lebensdauer des Chats. „Frontend“ kann beide Chats führen. |
| `reports_to` | Ein Agent und seine möglichen Leitungen | Organisationsstruktur im Projekt. Mehrere Leitungen sind möglich. |
| Delegation | Auftrag, übergeordneter Auftrag, beauftragende Session und genau ein ausführender Einsatz je Versuch | Steuert Arbeit und Rückweg des Ergebnisses. Die konkrete Führung ist je Einsatz eindeutig, auch bei mehreren Leitungen. |
| Reporting Root | Minimap als gemeinsame Stelle für Rückmeldungen | Hält den Zusammenhang zur ursprünglichen Kommunikation und zum Projekt. Verändert weder Owner noch Teilnahme. |

Eine Agentenkennung allein reicht zum Weiterarbeiten nicht aus. Auch bei zwei gleichzeitigen Einsätzen von „Frontend“ bleiben Auftrag, Verlauf, Workspace und Ergebnis je Einsatz getrennt. Nur für eine tatsächlich gestartete Minimap-Session gibt es eine neue Chat-Kennung. Ein werkzeugintern gestarteter Sub-Agent bleibt seinem aufrufenden Einsatz zugeordnet.

## Rückweg einer Antwort

Im [Beispiel mit Mia und Noah](datenfluesse.md#bericht-an-einen-agenten) unterscheidet Minimap, **wen** Mia fragt, **wo** Noah antwortet und **wozu** seine Antwort gehört. Die Kürzel dienen nur dem Beispiel.

| Bezug | Im Beispiel | Bedeutung |
| --- | --- | --- |
| Quelle A | „Mobile Suche“, Owner Mia | Hier liegt der Auftrag mit Mias Bericht. Der Absender folgt aus dem geprüften Aufrufer. |
| Ziel B | „Rückfrage zu Mobile Suche“, Owner Noah | Vor der Freigabe gibt es nur einen Vorschlag für Noah. Beim Start bindet Minimap den Auftrag an die tatsächlich erzeugte Session. |
| Nachricht N | Eine Zustellung von A an B | Die Nachricht identifiziert die Frage innerhalb des Auftrags. Die Antwort muss aus dem zugehörigen Lauf in B stammen. |
| Antwort auf N | Noah empfiehlt die Lupe | Minimap ergänzt den Stand von N in A und zeigt dort Noah als Urheber. Ein erneuter Abruf derselben Antwort erzeugt keinen zweiten Beitrag. |

Der [heutige Postauftrag](../../../../src/shared/sessions/native-mail.ts) enthält die Quelle (`MailJob.sessionId`) und die Auftragskennung (`id`). Pro Ziel stehen in `voices` die Nachrichtenkennung (`messageId`), die Zielsession nach Bindung (`sessionId`) und der Versuch (`attempt`). Das [Journal](../../../../src/main/sessions/mail-journal.ts) sucht in B den Turn, dessen `commandId` zu `mailTurnId` für diese Nachricht und diesen Versuch passt. Eine beliebige spätere Nachricht von Noah kann die Frage nicht beantworten. Ein unklarer Ausgang bleibt als solcher erkennbar.

Die Zustellung ändert keinen Owner, keine Ablage und keine Teilnahme. Noahs [bestätigter Beitritt](#ab-wann-zählt-ein-agent-als-teilnehmer) zu A bleibt ein eigener Vorgang. Auch ein Wechsel der Leitung, eine Umbenennung von B oder ein anderer offener Chat am iPhone lenkt eine bereits zugeordnete Antwort nicht um. Der Zugriff auf den Zielchat wird beim Öffnen separat geprüft.

## Identitäten, die nicht austauschbar sind

| Frage | Maßgebliche Information |
| --- | --- |
| Wer hat den Auftrag ausgelöst? | Autorisierter Aufrufer, etwa gekoppeltes Gerät oder Agent über CLI/MCP. Der Starter bleibt als Herkunft nachvollziehbar. |
| Wem gehört die Session? | Fester Agent. Ohne Wahl `minimap`. Das bestehende [Register](../../../../src/shared/sessions/session-record.ts) kennt `origin.agent` bisher als optionale Angabe. |
| Mit wessen Rechten arbeitet ein Lauf? | Die für den gebundenen Agenten, die Umgebung und den jeweiligen Vorgang geltenden Rechte. Die Laufidentität muss zum Owner passen. |
| Wer schreibt gerade? | Exklusives Schreibrecht des Session-Dienstes für diesen Vorgang. Ein Gerätewechsel wechselt keinen Owner. |
| Wie wird gearbeitet? | Anbieter, Modell und Ausführungsprofil. Ein Anbieterwechsel ergibt eine eigene, verknüpfte Session. Ein Agent mit eigenem Profil arbeitet nur nativ. |
| Wie finde ich den Chat wieder? | Auf dem Rechner die Minimap-Kennung. Am Handy der [undurchsichtige Verweis](../../../../src/main/device-sessions/phone-ids.ts) im freigegebenen Projekt. |

**Minimap** (`minimap`) ist der Standardagent und im Entwurf zugleich Hauptorchestrator. **Minimap-Agent** (`assistant`) ist der separat mitgelieferte Agent. Er erbt keine Rechte von `minimap`. Die Anzeige des Tagesüberblicks allein startet keinen Agenten und legt keine Session an. Siehe [Aufruferkennungen](../../../../src/shared/agent-api/caller-tokens.ts) und [Agentenregel](../../../sessions/issues/120-jede-session-hat-genau-einen-agenten.md).

## Was vor der Session existiert

| Zustand | Schlüssel und Inhalt | Schreiber und Lebensdauer |
| --- | --- | --- |
| Entwurf | Zugang, Projekt, eigene Entwurfskennung je offenem Composer. Ziel „Projektchat“, „neuer Agenten-Chat“ oder genau eine bestehende Session, ggf. Auftragsbezug, Text, Revision, ggf. gewählter Agent und PR-Bezug. | Der Composer auf diesem Gerät. Übersteht reguläres Neuladen und Neustart. Nur die bestätigte Fassung entfernen. Ein zwischenzeitlich weitergeschriebener Text bleibt erhalten. |
| Tagesstand | Profil, erkannte Gerätekopplung und Projekt. Für das aktuelle lokale Kalenderdatum der Stand „fällig“, „in Anzeige“ oder „gezeigt“. | Vorschlag für den Rechner im Profil der Kopplung. Nur der Tagesvermerk und ggf. eine kurzlebige Reservierung. Kein Gesprächstext und keine Ablage im Projekt. |
| Tagesüberblick | Projekt, Tagesgrenzen, Stand der Quellen und berechtigte Verweise mit Gründen. | Aus aktuellen Lesedaten gebildet. Keine dauerhafte Nachricht, kein Agentenlauf, keine Session. Manuelles Öffnen liest erneut. |
| Sendevorgang | Berechtigter Aufrufer, Projekt, Anfragekennung, unveränderlicher Auftrag einschließlich Ziel, Agentenwahl und Bezug. Ergebnis oder Status. | Das Gerät hält die offene Anfrage vom editierbaren Entwurf getrennt. Der Dienst am Rechner erkennt Wiederholungen und ordnet sie dem ursprünglichen Ergebnis zu. |

**Gerät** meint hier eine erkannte Kopplung. Zwei Tabs mit demselben Zugang zählen gemeinsam. Eine neue Kopplung nach dem Entfernen gilt als neuer Zugang. Das ist der Vorschlag für Safari, ohne ein körperliches Gerät über Browsergrenzen hinweg zu identifizieren. Die Festlegung **je Projekt und Gerät** gilt unabhängig von der Wahl des Speicherorts.

## Was „Letzte Sessions“ liest

1. **Eingrenzen.** Der Rechner wählt zuerst das erlaubte Projekt und die dort sichtbaren, nicht archivierten Chats einschließlich ruhender Gespräche. Laufende und wartende bleiben sichtbar. Gelöschte oder ausgeblendete Einträge entfallen. Kein verborgenes Ziel fließt in Zahl, Vorschau oder Empfehlung ein.
2. **Zusammenführen.** Session-Register und freigegebene Agenten-Chats über belegte Session-Kennungen zusammenführen. Ein Chat aus zwei Quellen zählt einmal. Zwei Chats desselben Owners bleiben getrennt. Eine ungeklärte Inbox-Zuordnung bleibt in ihrer bisherigen Ansicht lesbar, soweit erlaubt.
3. **Ordnen.** Jüngste fachliche Aktivität zuerst. Vorschlag sind bestätigte Beiträge, Antworten und neu gestellte Rückfragen. Öffnen, Gelesen-Markieren, Umbenennen und Änderungen der Ablage zählen nicht. Bei Gleichstand stabil nach Session-Kennung sortieren. Fehlende Zeit zuletzt und ohne erfundene Datumsangabe.
4. **Ausgeben.** Erst nach der Zusammenführung begrenzen. Je Eintrag genügen Ziel, Titel, sichtbarer Agent, Aktivität, Status als Wort, erlaubte Kurzbezüge und mögliche Aktionen. Details, Verlauf und Beteiligte erst beim Öffnen neu prüfen und laden.

## Änderungen und Aufbewahrung

Die Session gibt fachlich Auskunft über Verlauf, Beteiligte, Verknüpfungen und Metadaten, auch wenn der Verlauf, Bezüge und weitere Metadaten bei getrennten Schreibern liegen. Es entsteht keine zweite vollständige Chatablage fürs Handy.

- Beim Archivieren verschwindet der Chat aus der Auswahl. Beim Löschvermerk entfällt er sofort auch aus Vorschlägen und neuen Zustellungen. Die zuständigen Bestände räumen nach ADR 0067 auf. Ein fehlender oder gerade unlesbarer Bestand ist kein Löschauftrag.
- Beim Projektwechsel bleiben Entwürfe strikt am bisherigen Ziel. Bei Verlust des Zugangs werden lokale Ansichten gesperrt und bei erkanntem Widerruf die zugehörigen lokalen Daten verworfen. Ein vorübergehender Netzfehler ist kein Widerruf.
- Beim Entfernen einer Kopplung entfällt ihr Tagesstand. Alte Tagesstände sind kein Nutzungsprotokoll. Sobald die Reservierung verfällt, blockiert sie keine andere Ansicht. Die Aufbewahrung offener Sendevorgänge ist [vor der Umsetzung zu klären](architektur.md#offene-designfragen).
