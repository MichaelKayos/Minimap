# Projektstart am Handy

Stand 01.01.2027 · Remote Control · Entwurf · Profilvorschlag `komplex` wegen der Grenzen zwischen Handy, Session-Dienst und Agenten

**Designarbeit im Fork.** Der Auftrag endet bei einem prüfbaren Konzept. Erst nach ausdrücklicher Freigabe von Konzept und Software-Design kann die Umsetzung geplant werden.

## Lesen und besprechen

| Frage | Unterlage |
| --- | --- |
| Was sehe ich nach der Projektwahl? | [Bildschirm und Übergabe an den Composer](projektstart/bildschirm.md) |
| Kann ich gleich schreiben oder genau einen Chat fortsetzen? | [Ein Arbeitstag und 42 Gegenproben](projektstart/anwendungsfaelle.md) |
| Wem gehört der Chat, wer ist beteiligt und wo erscheint er? | [Datenmodell und Zuständigkeiten](projektstart/datenmodell.md#owner-teilnehmer-und-zuordnung) |
| An wen berichtet ein Agent? | [Hierarchie der Agenten](projektstart/datenmodell.md#hierarchie-der-agenten) |
| Wie kommt Noahs Antwort in Mias Chat zurück? | [Bericht aus „Mobile Suche“](projektstart/datenfluesse.md#bericht-an-einen-agenten) |
| Wie führt Minimap mehrere Aufträge in einem Projektchat? | [Orchestrator, Worker und Reporting Root](projektstart/orchestrator.md) |
| Wie wird mein Wunsch zum Ticket mit lokalem Draft? | [Vom Projektchat in die Factory](../../delivery-system/specs/work-backlog-factory-architektur.md#vom-projektchat-in-die-factory) |
| Was muss auf einen Agenten warten und was läuft ohne Prompt? | [Ereignisse und asynchrone Inbox](projektstart/ereignisse.md) |
| Wer beantwortet eine Rückfrage des Workers? | [Noah entscheidet oder gibt die Frage an mich weiter](projektstart/ereignisse.md#eine-frage-über-nacht) |
| Was gibt es heute und welche Integrationen fehlen? | [Architektur und offene Entscheidungen](projektstart/architektur.md) |
| Wie kommen Daten auf das iPhone und Aufträge zum Agenten? | [Datenflüsse, Fehler und Wiederaufnahme](projektstart/datenfluesse.md) |

## Problem

Das Projekt ist am Rechner eingerichtet und in Minimap geöffnet. Das iPhone ist gekoppelt. In Safari führt die Projektwahl heute je nach Zustand zur Agentenliste oder zu Sessions. Wer bereits weiß, was zu tun ist, muss den Einstieg in den Chat finden. Wer von gestern weiterarbeiten möchte, muss den Verlauf und offene Pull Requests zusammensuchen.

Grundlage sind der Durchlauf mit dem Beispielprojekt Nordlicht, die Rückmeldungen zum ersten Bildschirm und die [heutige Bedienung](../../../docs/remote-control.md). Der Durchlauf beschreibt einen konkreten Arbeitsbeginn, keine Nutzungsstatistik.

## Hypothese

Ein freies Eingabefeld und ein kurzer Überblick im selben Chat helfen beiden Gruppen. Die Annahme scheitert, wenn jemand für einen eigenen Auftrag erst die Übersicht schließen muss oder den falschen Verlauf desselben Agenten öffnet.

## Ziel

Ab der Projektwahl ist das Eingabefeld ohne weiteren Navigationsschritt erreichbar. Über den Default-Composer gehen Aufgaben an Minimap. Jedes Projekt hat dafür einen fortlaufenden Chat. Mehrere Aufträge und die Chats der Worker bleiben eindeutig verbunden. Die bewusste Wahl eines anderen Agenten eröffnet einen eigenen Chat. Im Entwurfsdurchlauf prüfen wir dies für ein neues und ein laufendes Projekt. Ein gemessener Ausgangswert für die Zeit bis zur ersten Nachricht liegt nicht vor.

## Umfang

Zum Entwurf gehören der mobile Projektstart, seine Zustände, die Übergabe an Chats und Pull Requests sowie die Verantwortungen im Kern. Die Orchestrierung ist ein weiterführendes Konzept zum selben Eingang. Die Kopplung und die Auswahl des Projekts sind Voraussetzungen. Das separate Composer-Konzept bestimmt die Bedienung im Detail. Hier gilt die Randbedingung, dass der ruhende Composer genau eine Zeile belegt.

Änderungen an App, API, Ablage und Berechtigungen, Migrationen, neue Ausführungswege und eine automatische Übergabe an die Entwicklung sind ausgeschlossen.

## Anforderungen

- **A1** · muss · Nach der Projektwahl ist die Eingabe direkt erreichbar. Die Frage „Was möchtest du als Nächstes erledigen?“ braucht darüber keine Beschriftung „Neuer Chat“. · Quelle: Durchlauf des Projektstarts
- **A2** · muss · Für jedes Projekt zeigt Minimap auf jedem Gerät beim ersten Öffnen des Tages im Chat den letzten Stand, die offenen PRs und einen begründeten nächsten Schritt. Ein eigener Auftrag ist sofort möglich. · Quelle: Rückmeldung zum Tagesüberblick
- **A3** · muss · Der Überblick erzeugt keine leere Session und bindet keinen Agenten. Später bleibt er auf Wunsch erreichbar. · Quelle: Rückmeldung zum Tagesüberblick und [ADR 0066](../../../docs/adr/0066-zielbild-der-session.md)
- **A4** · muss · „Letzte Sessions“ enthält die sichtbaren Chats des Projekts nach letzter Aktivität. Mehrere Chats desselben Agenten bleiben einzeln erreichbar. · Quelle: Auftrag zur gemeinsamen Liste
- **A5** · muss · Ein aktiver PR lässt sich aus dem Projekt heraus öffnen. Der eigene Text bleibt beim Zurückkehren erhalten. · Quelle: Durchlauf mit Nordlicht
- **A6** · muss · Der ruhende Composer ist einzeilig. Für einen neuen Chat ist der Agent im Composer wählbar. Ohne Auswahl geht die Eingabe an Minimap im Projektchat. · Quelle: Auftrag und Abgrenzung zum Composer
- **A7** · muss · Jede hier gestartete Session hat genau einen unveränderlichen Owner. Teilnahme und Ablage ändern ihn nicht. Nur Chats mit Owner `minimap` lassen sich neu zuordnen. Bisherige Zuordnungen bleiben sichtbar und lösbar. · Quelle: Entscheidung zur Zuordnung, [ADR 0066](../../../docs/adr/0066-zielbild-der-session.md) und [bestehende Zuordnung](../issues/535-bestehende-session-an-einen-agenten-haengen.md)
- **A8** · muss · Verlauf, Teilnehmer, Verknüpfungen und Metadaten sind über die Session eindeutig erreichbar. Ein hinzugezogener Agent zählt ab bestätigtem Beitritt zu diesem Chat als Teilnehmer, auch ohne eigenen Beitrag. Fortsetzen adressiert genau diese Session. · Quelle: Entscheidung zur Teilnahme und [ADR 0067](../../../docs/adr/0067-was-zu-einem-chat-gehoert.md)
- **A9** · muss · Eingaben von Menschen über den Composer und Eingaben von Agenten über CLI und MCP beachten dieselben fachlichen Regeln und die Rechte ihres jeweiligen Aufrufers. · Quelle: Auftrag zu den Eingabewegen
- **A10** · muss · Leere, unvollständige oder gesperrte Daten sind unterscheidbar. Projektwechsel, Rechteentzug und Verbindungsabbruch dürfen weder Daten anderer Projekte zeigen noch Aufträge doppelt auslösen. · Quelle: [Fernzugriff](../../../docs/adr/0053-fernzugriff-vom-handy-im-lokalen-netz.md) und [Session-Lebenszyklus](../../../docs/adr/0066-zielbild-der-session.md)
- **A11** · muss · Der automatische Tagesüberblick zeigt sofort die verfügbaren, belegten Projektdaten. Der Abruf startet keinen Agentenlauf. Eine ausführliche Zusammenfassung erstellt ein Agent ausschließlich auf ausdrückliche Anfrage. · Quelle: Entscheidung zur Erzeugung des Tagesüberblicks
- **A12** · muss · Ein Agent kann über `reports_to` mehreren Agenten gleichzeitig direkt unterstellt sein. Die Hierarchie zeigt, an wen er berichten kann. Sie verschickt nichts und gewährt keinen Zugriff. Owner, Teilnehmer und Ablage eines Chats bleiben unverändert. · Quelle: Entscheidungen zur Agentenhierarchie
- **A13** · muss · Fehlt für Mias erste Rückfrage ein festgelegter Zielchat bei Noah, schlägt Minimap einen eigenen Chat mit ihm vor. Erst nach meiner Freigabe von Ziel und Bericht beginnt dieser Chat mit dem Bericht. Noahs Antwort ist in Mias Chat bei ihrer Frage erkennbar. · Quelle: Durchlauf „Mobile Suche“ und [Post zwischen Sessions](../issues/253-agent-schreibt-gezielt-einer-session.md)
- **A14** · muss · Der Default-Composer ist der Eingang zu genau einem fortlaufenden Minimap-Chat je Projekt, geräteübergreifend und über den Tageswechsel hinweg. Jede Aufgabe behält ihren Bezug zu Nachrichten, Rückfragen, Worker-Chats und Ergebnissen. · Quelle: Entscheidung zum Projektchat
- **A15** · muss · Minimap erhält als Reporting Root zu jeder Kommunikation einen Verweis mit Absender, Ziel und Status. Inhalte sieht Minimap nur mit Leserecht. Ergebnisse eigener Aufträge kommen vollständig zurück. · Quelle: Entscheidung zum Reporting Root
- **A16** · muss · Minimap ist Hauptorchestrator der App. Alle vorhandenen Agenten kommen als Worker infrage. Orchestratoren delegieren die fachliche Arbeit an Worker oder weitere Orchestratoren in der Hierarchie. Ihr Mini-Brain unterstützt die Wahl von Aufgabe, Werkzeug und Sub-Agent oder Sub-Session. · Quelle: Auftrag zur Orchestrierung und [Hauptsession](../../sessions/issues/97-hauptsession-orchestriert-weitere-sessions.md)
- **A17** · muss · Ein Worker-Profil kann beliebig oft eingesetzt werden. Parallele Worker-Chats desselben Owners haben eigene Aufträge, Verläufe und zugeteilte Workspaces. Worker dürfen keine Worktrees anlegen. · Quelle: Entscheidung zu Worker-Klonen
- **A18** · muss · Der Orchestrator beauftragt einen Worker mit Integration und Prüfung in einem eigenen Workspace. Der Mensch bekommt ein gemeinsames Ergebnis zur Freigabe. · Quelle: Entscheidung zur Übergabe
- **A19** · muss · Der Ereignisstrom hält Sichten und Mini-Brain aktuell. Eine Statusmeldung, ein Reporting-Verweis oder eine Quittung lösen für sich keinen Modellaufruf aus. Die Inbox bewahrt offene Fragen asynchron. Dieselbe Antwort darf höchstens den zugehörigen wartenden Schritt einmal fortsetzen. · Quelle: Auftrag zur ereignisgesteuerten Kommunikation
- **A20** · muss · Agenten dürfen sich durch eigene, wiederholte oder wechselseitige Meldungen weder unbegrenzt aufwecken noch erneut beauftragen. Auch nach einer Lücke oder einem Neustart gilt der bestätigte Arbeitsstand. · Quelle: Anforderung zum Schutz vor Prompt-Pingpong
- **A21** · muss · Eine fachliche Frage eines Workers geht zuerst an den direkt beauftragenden Orchestrator. Er darf sie selbst beantworten oder dieselbe Frage an mich weitergeben. Erst eine bestätigte Antwort kann den wartenden Schritt fortsetzen. Geschützte Freigaben bleiben beim Menschen. · Quelle: Entscheidung zur asynchronen Rückfrage bei „Mobile Suche“

## Entwurf

Der Projektstart gehört zum Vorhaben der [Roadmap „Von unterwegs weiterarbeiten“](../../../docs/ueberblick/roadmap.md#von-unterwegs-weiterarbeiten). Der [bisherige Entwurf zu Agenten-Chats](zielbild/system-design/stand-09/README.md) und die [Vorarbeit zum Composer](zielbild/system-design/stand-06/README.md) sind Referenzen. Dieser Plan beschreibt den Einstieg nach der Projektwahl.

**Zur Diskussion.** Der [Abschnitt zu den offenen Designfragen](projektstart/architektur.md#offene-designfragen) trennt technische Vorschläge von den Anforderungen. Zu prüfen ist insbesondere, ob die Übernahme eines PR-Bezugs aus der Detailansicht den Arbeitsordner des Chats wechseln soll.

## Entscheidungen

1. Die Tagesnachricht ist Teil des Einstiegs. Sie blockiert weder das Tippen noch die freie Agentenwahl. Betrifft A1 bis A3 und A6.
2. Die Session ist die Identität des Gesprächs. Die Agentenkennung reicht zum Öffnen eines Verlaufs nicht aus. Betrifft A4, A7 und A8.
3. Der Tagesüberblick zählt **je Projekt und Gerät**. Der Besuch am Rechner nimmt ihn dem iPhone nicht vorweg. Das gilt auch für zwei getrennt gekoppelte Handys. Betrifft A2 und A3.
4. Der **Tagesüberblick** zeigt Fakten und einen daraus abgeleiteten Vorschlag. Das Öffnen und erneute Abrufen löst keinen Agentenlauf aus. Für eine **ausführliche Zusammenfassung** erteilt der Mensch einen eigenen Auftrag. Betrifft A2, A3 und A11.
5. Das Design des Composers wird getrennt bearbeitet. Der Projektstart beschreibt die Übergabe und die sichtbaren Zustände. Betrifft A6 und A9.
6. Owner, Beteiligung und nachträgliche Zuordnung sind getrennte Beziehungen. Nur der Owner bestimmt, welchem Agenten der Chat gehört. Die [Abstimmung mit PR 30](projektstart/architektur.md#abgleich-mit-pr-30) beschreibt die benötigte Lesesicht. Betrifft A4, A7 und A8.
7. [„An einen Agenten hängen“](projektstart/datenmodell.md#wann-ist-eine-zuordnung-sinnvoll) ist für neue Zuordnungen auf Minimap als Owner beschränkt. Ein Chat mit Mia erscheint schon über seinen Owner bei Mia. Löst man eine alte Ablage bei Noah, bleibt es ein Chat mit Mia. Betrifft A4 und A7.
8. Der [bestätigte Beitritt](projektstart/datenmodell.md#ab-wann-zählt-ein-agent-als-teilnehmer) gilt nur für die gewählte Session. Eine Einladung allein fügt niemanden zur Teilnehmerliste hinzu. Mia bleibt Owner, wenn Noah teilnimmt. Betrifft A7 und A8.
9. Mia kann [gleichzeitig an Noah und Lea berichten](projektstart/datenmodell.md#hierarchie-der-agenten). Jede direkte Berichtslinie ist unabhängig. Keine Leitung erhält dadurch Nachrichten, Statusdaten oder Zugriff auf Mias Chats. Ein konkreter Bericht ist eine eigene Handlung. Betrifft A7, A8 und A12.
10. [„Rückfrage zu Mobile Suche“](projektstart/bildschirm.md#eine-rückfrage-an-noah) ist der vorgeschlagene neue Chat mit Noah. Seine anderen Chats bleiben unberührt. Die [Antwort](projektstart/datenmodell.md#rückweg-einer-antwort) gehört zu Mias Bericht und ändert den Owner des geöffneten Chats nicht. Betrifft A7, A8 und A13.
11. Der [Projektchat](projektstart/datenmodell.md#projektchat-und-rückmeldungen) gehört Minimap und bleibt für neue Aufgaben derselbe. Er ist der Eingang für Ergebnisse und Entscheidungen. Ein [Kommunikationsverweis](projektstart/orchestrator.md#was-minimap-als-reporting-root-erhält) erzeugt weder eine Leseberechtigung noch einen weiteren Chat. Betrifft A14 und A15.
12. [Minimap beauftragt Noah](projektstart/orchestrator.md#ein-auftrag-vom-iphone). Noah führt zwei Einsätze von „Frontend“ und beauftragt für Integration und Prüfung einen Worker in einem dritten Workspace. Die fachliche Arbeit bleibt bei den Workern. Betrifft A16 bis A18.
13. [Ereignis, Inbox und Ausführung](projektstart/ereignisse.md#was-einen-agentenlauf-auslösen-darf) haben eigene Aufgaben. Die Agenten müssen keine Nachrichten weiterreichen, damit Minimap den Stand kennt. Betrifft A19 und A20.
14. Bei der [Frage zur Escape-Taste](projektstart/ereignisse.md#eine-frage-über-nacht) entscheidet Noah selbst oder gibt die Frage an mich weiter. Die [Zuständigkeit](projektstart/datenmodell.md#wer-gerade-antworten-darf) kann wechseln. Die Antwort erreicht weiterhin den fragenden Einsatz. Betrifft A15, A19 bis A21.

## Nachweis im Entwurf

| Anforderungen | Durchlauf im [Szenario](projektstart/anwendungsfaelle.md) | Was zu prüfen ist |
| --- | --- | --- |
| A1, A2, A3 | F1, F2, F6, F7, F8, F15 | Freie Eingabe, Tagesgrenze, Quellen und Gerätebezug |
| A4, A8 | F4, F13, F14, F18, F19, F20, F21, F22, F24 | Eindeutige Verläufe, Beteiligung und Fortsetzen. Einzelaufrufe gehören nicht in die Liste. |
| A5 | F5, F12 | PR öffnen, optionaler Bezug und teilweise erfolgreicher Start |
| A6, A7 | F2, F3, F4, F18, F19, F20, F21, F22, F23, F24 | Eine Zeile in Ruhe, Wahl bis zum Senden, danach fester Owner und zulässige Ablage |
| A9 | F10, F14, F16 | Rechte je Eingabeweg und exklusiver Schreiber |
| A10 | F7, F8, F9, F10, F11, F12, F15, F23 | Ausfälle isolieren, kein doppelter Start oder unzulässiges Anhängen |
| A11 | F1, F2, F6, F17 | Sofort verfügbare Fakten und ausführliche Zusammenfassung auf Anfrage |
| A12 | F25, F26, F27, F28, F29 | Gleichzeitige Leitungen, Änderungen einzelner Beziehungen und gezielte Zustellung. Keine automatische Nachricht oder Rechtevergabe. |
| A13, A7, A8, A9, A10 | F30, F31, F32 | Gezielter Start nach Freigabe, Rückweg nach Verbindungsabbruch und Unterschied zwischen Hinweis und Rückfrage |
| A14, A6, A7, A10 | F2, F3, F33, F34, F35 | Derselbe Projektchat auf zwei Geräten, getrennte Aufträge und eindeutige Antwortziele |
| A15, A8, A12 | F28, F31, F36 | Verweise ohne automatisches Leserecht, vollständige Ergebnisse zu eigenen Aufträgen |
| A16, A9 | F37, F38, F40 | Mehrstufige Führung, Wahl des Ausführungswegs und Grenzen einer Gruppe |
| A17, A18 | F38, F39, F40 | Getrennte Workspaces, gemeinsames geprüftes Ergebnis und Wiederaufnahme |
| A19, A20, A10, A15 | F36, F41, F42, F43, F44 | Asynchrone Frage, doppelte Ereignisse, unterbrochene Kette und Wiederanlauf |
| A21, A19, A20, A10 | F41, F42, F45, F46, F47, F48 | Eigene Entscheidung, Weitergabe, konkurrierende Antworten und geschützte Freigaben |

## Gates

| Gate | Datum | Urteil | Wer | Beleg |
| --- | --- | --- | --- | --- |
| G3 | 2027-01-01 | offen | Produkt | Umfang und Anforderungen dieses Entwurfs abstimmen |
| G4 | 2027-01-01 | offen | Produkt und Design | Ersten Bildschirm mit dem einzeiligen Ruhezustand prüfen |
| G5 | 2027-01-01 | offen | Produkt und Architektur | Datenquellen, Zuständigkeiten und Übergänge prüfen |

Die Zuordnung zu Umsetzungstickets folgt frühestens nach der Freigabe. Kein Gate wird als bestanden oder übersprungen gewertet.
