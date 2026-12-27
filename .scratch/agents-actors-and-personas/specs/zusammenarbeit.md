# Zusammenarbeit mit KI-Teammitgliedern

[Feature und Tickets](../spec.md) · [Domänenmodell](akteure.md) · [Gemeinsamer Clickdummy](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#actors)

## Wie das Team arbeitet

| Entscheidung | Voreinstellung und Spielraum im Zielbild |
|---|---|
| Einstieg | Sofort beginnen. Alternativ eine Vorlage einsetzen, einen Workshop vorbereiten oder mit dem Actor planen. Vorlagen lassen sich auch mitten in einer Sitzung auf eine Auswahl anwenden. |
| Identität | Globale Bibliothek mit persönlichen Actors. Rolle, Stimme, Charakter, Cursor, Avatar und optionale animierte Figur sind pro Actor einstellbar. Projektwissen und Rechte bleiben je Umgebung getrennt. |
| Initiative | Je nach Situation zuhören, mitschreiben, mitgestalten, hinterfragen oder moderieren. Der aktuelle Modus und die Tätigkeit stehen als Text am Actor. |
| Verständigung | Zeigen, Sprache, Kommentare und direkte Änderungen teilen einen zeitlichen Kontext. Sprache ist optional. Dauerhafte Audioaufzeichnung erfordert eine eigene Entscheidung. |
| Lernen | Projektbezogene Arbeitspräferenzen dürfen automatisch im einsehbaren Gedächtnis landen. Übergreifende Profiländerungen bleiben zustimmungspflichtig. |
| Expertise | Ein Actor darf im gewährten Rahmen andere Experten konsultieren. Person, Kontext, Auftrag und erlaubte Änderungen bleiben sichtbar. Ein Experte erhält keine zusätzlichen Rechte durch die Einladung. |
| Abwesenheit | Standardmäßig läuft nur ein ausdrücklich erteilter Auftrag weiter. Umfang, Ende, Budget und Stopp müssen klar sein. Weitergehende Autonomie ist eine eigene Einstellung. |
| Teilen | Actor- und Whiteboard-Templates lassen sich erstellen, importieren und teilen. Erinnerungen, Projektinhalte, Schlüssel und erteilte Rechte gehören nicht in die Vorlage. Import führt keine Aktionen aus. |

## Agent-Editor

Die Entscheidungen [G11–G16](../spec.md) gelten für die nächste Iteration. Der [Clickdummy](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#actors) speichert eine eigene Konfiguration je Agent und Beispielprojekt im lokalen Browser. Noch offene Eingaben bleiben beim Wechsel zwischen Profilen im Tab. „Speichern“ übernimmt alle fünf Bereiche. „Verwerfen“ nennt die geänderten Bereiche und stellt nach Bestätigung die letzte gespeicherte Fassung her. „Am Board einsetzen“ speichert und wählt den Actor am Board aus.

| Bereich | Was lässt sich einstellen? | Was zeigt der Versuch? |
|---|---|---|
| Persönlichkeit | Name, Rolle, Arbeitsweise, Ansprache, Charakterzüge, Antwortlänge, Präsenz und Anweisungen | Eine Sprachprobe illustriert die Ansprache. Freitext wird nicht als ausführbarer Code behandelt. |
| Fähigkeiten | Fachkompetenzen, Skills und Werkzeuge separat | Die Auswahl begrenzt Vorschläge. Eine benötigte, deaktivierte Werkzeugfunktion überspringt der Test. Rechte bleiben separat. |
| Ziele | Ziele, Priorität, Erfolgskriterium und Erledigung | Ein höheres offenes Ziel gewinnt im selben Ast. Erledigte Ziele werden übersprungen. |
| Gedächtnis | Automatisches Lernen, eigene Einträge, Herkunft und Löschung | Der Direktchat erkennt im Beispiel ausdrücklich formulierte Arbeitspräferenzen. Ein neues Profil aus einer Vorlage beginnt ohne Erinnerungen. |
| Verhalten | Initiative im Interview, Modus am Board, gezielte Änderungen am Baum | Testszene, ausgewählter Knoten, Entscheidung, Begründung und Ziel lassen sich ohne Aufruf eines Modells prüfen. |

### So entscheidet die Probe

„Arbeitsmodi“ bündelt die Einstellungen für Interview und Board. Die Testszene lässt sich getrennt aufklappen. Neue Äste stehen vor dem ersten Ast, dessen Bedingungen immer zutreffen. Ein manuell dahinter verschobener Ast kann trotzdem zum Zug kommen, wenn der Auffangast keine ausführbare Aktion hat. Die Warnung lässt die Reihenfolge unverändert, bis die Person „Davor einordnen“ wählt. Im Knotendialog gelten Inhalt und Position erst nach „Übernehmen“.

Am Ende stehen Aktion, Ziel und Erfolgskriterium im Vordergrund. Aufklappen zeigt, welche Alternativen aus welchem Grund ausgeschieden sind und welche ungeprüft blieben. Von dort führt ein Sprung zum betroffenen Ziel, Werkzeug oder Knoten. Siehe [Impeccable-Review und Nachprüfung](../research/agent-runtime/review-behavior-tree.md).

1. Ein Selektor prüft die Äste von oben nach unten. Jeder Ast benötigt mindestens eine Bedingung und eine Aktion. Fehlgeschlagene Bedingungen beenden die Prüfung dieses Astes.
2. Sind alle Bedingungen erfüllt, werden die Aktionen dieses Astes nach der Reihenfolge ihrer offenen Ziele geprüft. Bei Gleichstand zählt die Reihenfolge im Ast. Ungebundene Aktionen folgen zuletzt.
3. Ein erreichtes Ziel oder ein fehlendes Werkzeug führt zur nächsten Aktion. Hat ein Ast keine ausführbare Aktion, folgt der nächste Ast. Ohne Treffer wartet der Agent ab.
4. Eine ausgewählte Aktion beendet den Test. Ein Werkzeugvorschlag bedeutet keine Ausführung. Die Berechtigungsprüfung verbleibt beim zuständigen Besitzer.

Beispiel mit Alex. „Widerspruch erkannt“ und „Feedback angefragt“ führen zur Gegenprobe. Verschiebe „Nächsten Versuch planen“ vor „Nutzerproblem verstehen“. Derselbe Ast entscheidet sich jetzt für die Rückfrage. Markiere „Person schreibt“. Solange die Schreibpause der erste Ast ist, gewinnt „Abwarten“.

### Daten und Grenzen

Die Probe übernimmt nur vorformulierte Lernmuster aus gesendeten Direktnachrichten und zeigt die Übernahme im Chat an. Deaktivieren verhindert neues Lernen. Entfernen eines Eintrags ändert den Chatverlauf nicht. Nur erfundene Daten verwenden. Die produktive Fassung muss noch klären, wie die Herkunft auf die genaue Nachricht verweist, welche Inhalte ausgeschlossen sind und wie eine Löschung alle Ableitungen erreicht.

Die Beispielregeln reagieren auf manuell gewählte Signale. Sie bilden einen ersten ausführbaren Ausschnitt ab. Der Editor verändert keine echten Provider, Kostenbudgets, Werkzeuge oder Projektdateien. Der Vergleich mit GOAP und einer ereignisbasierten Steuerung bleibt [Ticket 49](../issues/49-verhaltenssteuerung.md).

## Welche Technik verdient einen Versuch?

Eine einfache ereignisgesteuerte Steuerung ist der Vergleichspunkt. Bei einem Vorschlag speichert sie Auswahl und Ausgangsstand. Vor der Übernahme prüft sie erneut Rechte und Stand. Hat sich ein betroffener Schritt verändert, bleibt der Vorschlag zur Prüfung liegen.

Im Versuch löst die Steuerung nur für die gewählte Aktion einen passenden Modellauftrag aus. Beim Zuhören ohne Auftrag kann sie auf einen Aufruf verzichten. Ein Behavior Tree könnte festlegen, wann Zuhören, Nachfragen oder Handeln Vorrang hat. GOAP könnte bei veränderten Voraussetzungen einen mehrstufigen Auftrag neu planen. Eine Gewichtung konkurrierender Ziele wäre eine weitere Option. Diese Modelle sind offene Architekturfragen. Ein Vergleich sollte zeigen, welcher zusätzliche Mechanismus unnötige Aktionen, Unterbrechungen oder Modellaufrufe tatsächlich vermeidet.

Für eine wiederholbare Prüfung braucht die Steuerung dieselben Ereignisse, Regeln und aufgezeichneten Ergebnisse. Ein erneuter Modellaufruf kann einen anderen Vorschlag liefern. Die Entscheidung über erlaubte Änderungen muss außerhalb des Modells überprüfbar bleiben.

## Schnittstellen

[Leitstelle und Laufzeit](agent-runtime.md) konkretisiert die Identität und die einmalige Konsultation aus G1–G6. Die [Auswahlseiten aus Agent Driven Interactions](https://github.com/MichaelKayos/Minimap/blob/97a83bd4b0dd1bbb11ff4c3e0ade9dec926a8235/.scratch/agent-driven-interactions/spec.md) sind eine mögliche Quelle für offene Entscheidungen. Der fachliche Vergleich verbleibt in der Auswahlseite. Eine technische Verbindung ist noch nicht umgesetzt.

| Verantwortung | Übergabe und Grenze |
|---|---|
| Agents, Actors, and Personas | Liefert die beteiligte Identität, ihre Rolle im betrachteten System, die gewählte Perspektive und den für den Auftrag freigegebenen Kontext. |
| [Agent Inbox](../../agent-inbox/spec.md) | Verwaltet adressierbare Agentenprofile. Alex behält seine Identität. Die [Zuordnung bestehender Profile](../issues/39-identitaet-und-agenten.md) darf keine Rechte übertragen. Eine Persona erhält dadurch keine Zustelladresse. |
| [Agent Providers](../../agent-providers/spec.md) | Führt Modellaufträge aus. Eine Ausführung kann enden, während Identität, Gespräch und Entwurf erhalten bleiben. Der Wechsel des Anbieters erfordert eine neue Freigabe. |
| [Design Studio](../../design-studio/spec.md) | Verwaltet Prototypen, Versionen, Feedback und Prüfungen. Die Übergabe aus dem Pool benennt die aktive Zielversion. Im Interview bleibt die erste Research eine gesonderte Entscheidung. |
| Whiteboards | Stellt die Arbeitsfläche, Auswahl, Platzierungen, Rückverweise und Änderungsvorschau bereit. Die Rolle im Arbeitsprozess bleibt von den beteiligten Akteuren im modellierten System getrennt. |
| [Always-on Agents](../../always-on-agents/spec.md) | Berührt den Betrieb länger laufender Aufträge. Die Produktentscheidung zu Grenzen und Widerruf eines konkreten Auftrags liegt in [48](../issues/48-auftragsgrenzen.md). |

Die [Abstimmung mit Whiteboards](https://github.com/MichaelKayos/Minimap/blob/025b5f13be1294cee4ebe9a0577892ee6a7b9af8/.scratch/whiteboard-canvas/specs/produktstudio.md) liegt auf einem eigenen Entwicklungszweig. Dort bleiben die Aufgaben für Feature-Boards (`whiteboards/11`), Studio-Bezüge, Flow-Auswahl, Freigabe und Abnahme (`whiteboard-canvas/27–30`) sowie bereinigte Vorlagen (`whiteboard-vorlagen/07`). Der gemeinsame Speicher, das Referenzformat und die Konfliktregeln sind offen.

### Beispiel einer Übergabe

Alex erfasst zwei Notizen, während die kreative Leitung zwei Wege zeichnet. Sam darf auf Einladung den ausgewählten Schritt prüfen. Die Einladung zeigt, wer welchen Ausschnitt für welche Aufgabe erhält. Der Scanner ist eine modellierte Gegenstelle. Seine Antwort löst keinen Agentenauftrag aus.

Am Hauptboard folgt ein Bezug dem aktuellen Flow. Ein abgeleitetes Fokusboard verweist zurück und kann Variante A in Version 2 fixieren. Wird A3 veröffentlicht, bleibt die Abnahme an A2 gebunden. Ein Vorschlag von Sam benennt Urheber, Auswahl, Ausgangsstand und erlaubte Änderung. Hat sich die Auswahl seitdem verändert, wird die Differenz zur Prüfung vorgelegt. Die technische Prüfung ersetzt die Entscheidung der kreativen Leitung über die Abnahme nicht.


## Board-Chat und Flow-Übergabe

17.12.2026 · Direkte Abstimmung mit „Whiteboards-Epic konsolidieren“ in [PR 79](https://github.com/MichaelKayos/Minimap/pull/79), Stand 3ad0d41b0. Die Referenzen dort sind `.scratch/whiteboard-canvas/spec.md` (32–34, 36, 39–40), `issues/31-board-chat.md`, `issues/28-flow-auswahl.md`, `issues/29-actor-freigabe.md` und `specs/produktstudio.md`. Für den Studio-Lebenszyklus gilt inzwischen I27. Die Umwandlung erzeugt das Feature, die Research wird separat bestätigt.

- Chat und Verlauf werden unabhängig geschaltet. Die Eingabe bleibt der native Composer. Der Actor, sein Modus und die Auswahl sind vor dem Senden erkennbar. Öffnen und „Im Chat besprechen“ senden keinen Auftrag.
- Im Standardmodus „Zuhören“ entsteht keine Änderung. Vorschläge benötigen eine ausdrückliche Entscheidung und tragen den Urheber. Ist das Board inzwischen verändert, stellt „Neu prüfen“ den ursprünglichen Auftrag zur erneuten Prüfung bereit.
- Die Studio-Probe übergibt Notizen in bestätigter Reihenfolge mit Ziel und Quellen. Die Whiteboards-Spezifikation umfasst zusätzlich Rahmen, Kanten und gemeinsame Referenzen. Der eigenständige Studio-Clickdummy simuliert den Rückweg über lokale Board- und Notizkennungen. Produktive Anbindung, Berechtigungsprüfung und geteilte Speicherung bleiben offen.

[Prüfweg am Whiteboard](../../design-studio/prototype/produktstudio-gesamt/README.md#board-chat) · [Ticket 65](../issues/65-user-flow-ansichten.md)
