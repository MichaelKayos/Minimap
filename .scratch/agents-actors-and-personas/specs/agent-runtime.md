# Agents und Inbox · Leitstelle und Ausführung

16. Dezember 2026 · [Produktentscheidungen G1–G14](../spec.md) · [Framework-Vergleich](../research/agent-runtime/vergleich.md) · [Leitstelle im Clickdummy](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#agents)

**Entwurfsstand.** G1–G14 sind entschieden. Die Aufteilung und Typen auf dieser Seite sind ein Vorschlag. Die App besitzt heute die eigenständige Inbox. Der gemeinsame Bereich ist im Clickdummy erprobt. Die erste Probe soll beantworten, ob ein einziger, wiederaufnehmbarer Auftrag von Alex an Sam verständlich und sicher bleibt, wenn sich währenddessen der Entwurf ändert.

## Was die Person erlebt

Im Projekt „Minimap“ öffnet das Roboter-Symbol **Agents und Inbox**. Links stehen Übersicht, „Braucht dich“, Aufträge und Nachrichten. Die KI-Profile, Akteure & Teams und einzelne Profile sind dort ebenfalls erreichbar. Beim Öffnen steht die nächste Entscheidung oben. Jede Zeile benennt Tätigkeit, Agent, Ursprung und Status in Worten. Eine neue Anmerkung unterbricht das Schreiben im Studio nicht.

1. Alex moderiert die Arbeit am Wareneingang. Er möchte Sam die Frage stellen, wie sich zwei bewusste Scans von einer doppelten Zustellung unterscheiden lassen.
2. In „Agents und Inbox“ sieht die Person die genaue Frage, den Auszug aus A2, Empfänger, Zweck und Grenzen. Sie darf einmal erlauben oder ablehnen. Sam darf eine Antwort liefern. Er darf weder die Projektdateien durchsuchen noch weitere Agents hinzuziehen.
3. Alex bleibt verantwortlich. Sam arbeitet im eigenen Kontext. Eine Rückfrage ist eine Antwortanforderung, keine Berechtigung. Im ersten Entwurf führt sie zum zuständigen Werkzeug.
4. Eine Antwort ist ein Vorschlag. „Im Studio prüfen“ öffnet den benannten Schritt. Erst dort entscheidet die Person über den Inhalt. Erscheint inzwischen A3, bleibt der Vorschlag mit A2 verbunden. Eine erneute Prüfung von A3 benötigt einen neuen Ausschnitt und eine neue Entscheidung.

Die Leitstelle zeigt auch „Keine offenen Entscheidungen“, „Wiederverbindung“, „Gestoppt“ und „Ausgang unklar“. Beim Wechsel des Ordners werden Liste, ausgewählter Auftrag und vorgeladene Details gemeinsam verworfen. Ein verbundenes Repository mit mehreren Worktrees darf dadurch keine gemeinsamen Aufträge anzeigen. Weitere Ordner oder ein globaler Zähler sind in dieser Iteration ausgeschlossen.

## Eine Oberfläche für Aufträge, Nachrichten und Profile

| Einstieg in der Simulation | Was die Person sieht | Zuständigkeit |
|---|---|---|
| [Übersicht](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#agents) | Entscheidungen zuerst, danach laufende Arbeit, Nachrichten und Abschlüsse | Gemeinsame Projektion im Hauptprozess |
| [Nachrichten](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#inbox) | Unterhaltungen, ungelesene Nachrichten, Archiv und neue Direktnachrichten | [Agent Inbox](../../agent-inbox/spec.md) behält Nachrichten, Zustellung und Lesestand |
| [KI-Profile](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#actors) | Profile, Vorlagen und Verhalten | Das ausgewählte Profil bleibt auch über die Actor-Auswahl im Studio erreichbar |
| [Akteure & Teams](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#team) | Gruppen, Teams, Rollen und technische Beteiligte | Maschinen und simulierte Personas erhalten dadurch keine Inbox-Adresse |

**Zählen.** Die Probe enthält drei Aufträge und vier Unterhaltungen. „Zweiten Scan einordnen“ verweist auf dieselbe Rückfrage in beiden Listen. In der Übersicht erscheinen deshalb sechs Einträge. Der Bezug muss über eine stabile Kennung erfolgen. Der Betreff ist kein Schlüssel. Ungelesen und „Braucht dich“ sind unabhängig. Eine gewöhnliche Antwort kann eine Frage im Chat klären. Sie bestätigt keinen Zugriff und ersetzt keine fachliche Entscheidung im Studio.

**Navigation.** Der direkte Ribbon-Einstieg öffnet die Übersicht. Ein Treffer aus der Suche muss genau den ausgewählten Chat und gegebenenfalls die Nachricht öffnen. `#agents` und `#inbox` sind zwei Einstiege im Clickdummy. Sie adressieren denselben Bereich. `#actors` und `#team` wechseln ebenfalls dorthin. Die Rückkehr ins Studio stellt den zuletzt verwendeten Studio-Kontext wieder her. Auf schmalen Flächen öffnet die Auswahl die Detailansicht mit „Zur Liste“.

**Grenze des Entwurfs.** Die Probe simuliert Unterhaltungen im Arbeitsspeicher. In der App müssen Suche, Zustellhistorie, Zurückstellen, Kommunikationseinstellungen und Rechte aus [Inbox V2](../../agent-inbox/specs/agent-inbox-v2.md) weiter erreichbar bleiben. Ihre genaue Platzierung ist offen. Die Zusammenführung der Ansichten erlaubt weder eine zweite Zustellschleife noch eine Migration von Chatdaten ohne eigenen Auftrag.

### Profil und Direktnachrichten

Direkt unter „Braucht dich“ steht die einklappbare Direktchat-Liste mit den Favoriten an erster Stelle. Die Favoriten verändern den Interview-Standard nicht. Die vier Abschnitte im Seitenpanel lassen sich unabhängig einklappen. Die Verwaltung ist zu Beginn eingeklappt. „Direktchat“ führt zur Unterhaltung, die KI-Profile zur Pflege. Übersicht und „Braucht dich“ bleiben erreichbar. Bei umfangreichen Profilen filtert die Suche die Liste nach Name und Rolle. Im [Versuch mit 27 Profilen](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#agents&stress) öffnet Enter den ersten Treffer. Die Zahl am Abschnitt bezeichnet den Gesamtbestand.

Ein Klick auf [Alex](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#profile=0) führt zur eigenen Profilseite. Avatar, Name und Rolle stehen über der unten verankerten Eingabe. Auch beim Einstieg über „Neue Nachricht“ ist der Betreff optional. Leerzeichen allein lassen sich nicht senden. Erst die erste gesendete Nachricht erzeugt eine Unterhaltung. Für den Titel verwendet die Simulation die erste Zeile. „Profil bearbeiten“ öffnet die KI-Profile.

Beim erneuten Aufruf steht die Eingabe für ein neues Gespräch bereit. Ein ungesendeter erster Text bleibt dem jeweiligen Agenten zugeordnet. „Gespräch fortsetzen“ zeigt die aktiven Unterhaltungen dieses Agenten mit den zuletzt bearbeiteten zuerst. Profil und Inbox greifen auf dieselbe Unterhaltung und denselben Antwortentwurf zu. Die Liste zeigt „Rückfrage“, „Entwurf“ und „Ungelesen“ unabhängig voneinander. Ein Profilwechsel übernimmt keinen fremden Text. Eine Unterhaltung erteilt keine technischen Rechte.

Im Clickdummy bleiben Entwürfe bis zum Neuladen im Tab. Die Zahlen in den Profillinks sind feste Beispielpositionen. Die App muss stabile Agenten- und Gesprächskennungen pro Projekt verwenden. Der direkte Chat ist unabhängig von einem Ideation-Interview.

### Gemeinsamer Composer

Der [gemeinsame Clickdummy](../../design-studio/prototype/produktstudio-gesamt/README.md#originalkomponenten-für-chat-und-verlauf) bindet die echten Vue-Komponenten für Verlauf und Eingabe in Studio und Agents und Inbox ein. Er nutzt lokale Adapter für Sitzungszustand und Anbieter. G8–G10 betreffen den Profilchat. In der produktiven App sollte der [NativeComposer](../../../src/renderer/src/components/sessions/NativeComposer.vue) über eine gemeinsame Präsentationskomponente an die jeweilige Unterhaltung gebunden werden. Der Direktchat erhält ein eigenes Modell für den Entwurf. Die Anwendung darf aus einer Agenten-ID keine Anbieter-Session erraten. Für eine laufende Session gelten ihre vorhandene Reservierung und ihre Berechtigungen.

| Bedienweg | Verhalten in der Probe |
|---|---|
| Direktchat öffnen | Gleichbleibende Eingabefläche am unteren Rand. Kopfzeile mit gekürztem Langnamen, scrollbarer Verlauf und separate Liste früherer Gespräche. |
| Standardaufgaben | „Vorlagen“ und die ersten passenden Aufgaben. Bearbeiten, Sortieren, Zuordnen und Löschen im Dialog. Einsetzen, Anhängen oder Ersetzen ist vom Senden getrennt. |
| Bezüge | Plus, @, /, Beispielpfade, Skills, Dateiauswahl, Drag-and-drop, Einfügen, Vorschau, Namenskollision und Entfernen. Zitat oder beispielhafte Review-Übergabe sind getrennte Bezüge. |
| Auftrag | Zugriffsprofil, Planmodus, Modell und Aufwand, Kontextanzeige, Unterbrechen und Umlenken. Aktive und nächste Einstellungen bleiben unterscheidbar. |
| Warteschlange | Einreihen, Bearbeiten, Umsortieren, Entfernen, Pausieren, einzeln Senden und Rücknahme in einen leeren Entwurf. Während der Bearbeitung pausiert die Folge. |

**Daten.** Vorlagen enthalten nur Namen, Text, Reihenfolge und Zuordnung. Sie verleihen keine Rechte. Für den Clickdummy bleiben sie je HTML-Pfad und Beispielprojekt im lokalen Browserspeicher. Es gibt keine automatische Synchronisation. Entwürfe für neue Nachrichten gehören zum jeweiligen Agenten, Antworten zur Unterhaltung. Die App muss stabile Identitäten verwenden und bei Konflikten fremde Änderungen erhalten.

**Grenzen.** Der Browser simuliert Antworten, Dateibeispiele, Berechtigungen, Kontextverbrauch und Zeitabläufe. Bei selbst gewählten Anhängen ist nur die lokale Bild- und Textvorschau real. Office-Dateien werden nicht extrahiert. Der Entwurf simuliert keine echte Anbieteranmeldung, Wiederherstellung lokaler Dateien, parallelen Schreibzugriffe oder Befehlsausführung. Zustellfehler, Konfliktauflösung und unbestätigte Starts brauchen die nativen Verträge. Diese Punkte prüft [composer/03](../../composer/issues/03-profil-composer.md).

## Was bereits vorhanden ist

| Fundstelle im Projekt | Konsequenz für den Entwurf |
|---|---|
| [Interview-IPC](../../../src/main/ipc/routes/interviews.ts) und [lokale Freigaben](../../../src/main/studio/interview-store.ts) | Das Fenster bestimmt die Umgebung. Die bisherige Freigabe bindet Interview und Anbieter. Die laufende Ausführung wird je Fenster verwaltet. Eine zusätzliche Leitstelle braucht eine gemeinsame Sicht über Fenster desselben Ordners. |
| [Interviewvertrag](../../../src/shared/contract/interviews.ts) und [Antwort](../../../src/main/studio/interview-turn.ts) | Die drei festen Interview-IDs sind heute Bezeichner in einem eigenen Vertrag. Der Prompt bekommt den Arbeitsstand und einen begrenzten Verlauf. Der Name „Alex“ ist kein Beweis für eine bestimmte Inbox-Identität. |
| [Lesender Modellaufruf](../../../src/main/providers/read-only-reply.ts) | Der heutige Weg erzeugt eine eigene Session und setzt den Projektordner als Arbeitsverzeichnis. Die Grenze „nur dieser Ausschnitt“ geht weiter als „nur lesen“. Ein Prompt allein kann sie nicht garantieren. |
| [Provider-ADR](../../../docs/adr/0020-agent-provider.md), [Ownership](../../../src/main/providers/ownership.ts) und [Port](../../../src/main/ports/agent-provider.ts) | Vorhandene Instanzen, Fähigkeiten und Reservierungen wiederverwenden. Eine Ausführung erhält nie gleichzeitig einen zweiten Schreiber. |
| [Inbox-ADR](../../../docs/adr/0020-ein-koordinator-je-agent-inbox.md), [Koordinator](../../../src/main/agent-inbox/coordinator.ts) und [Zustelljournal](../../../src/main/agent-inbox/delivery-journal.ts) | Der Inbox-Koordinator bleibt für seine Zustellungen zuständig. Eine Nachricht in einem gemeinsam genutzten Stamm darf nur erscheinen, wenn ihr Ausführungsordner sicher zum Fenster passt. Bei unklarer Zuordnung keine Inhalte anzeigen. |
| [Ribbon-Register](../../../src/shared/ribbon-areas.ts), [Bereichswechsel](../../../src/renderer/src/composables/use-ribbon-areas.ts), [Hauptseiten](../../../src/renderer/src/components/frame/MainPages.vue) | Die bestehende ID `inbox` und `go-inbox` für gespeicherte Bereiche und Tastaturbefehle weiterverwenden. Der gemeinsame Anzeigename kommt aus den Katalogen de/en. Bestehende Schutzabfragen für ungespeicherte Eingaben bleiben erhalten. Ein abgelehnter Wechsel lässt den bisherigen Bereich stehen. |

## Stabile Identität und veränderliche Rollen

| Objekt | Identität und Lebensdauer |
|---|---|
| Agent | Stabile `agentId`. Alex bleibt beim Wechsel von Rolle, Name, Anbieter oder Gespräch derselbe Agent. Der Name ist ein Anzeigewert. |
| Profil | `agentId + profileRevision` beschreibt Arbeitsweise, Darstellung und gewünschte Fähigkeiten. Eine neue Revision schreibt frühere Beiträge nicht um. |
| Einsatz | `agentId + scopeId + origin + role` beschreibt, in welcher Rolle Alex gerade handelt. Die tatsächlich erlaubten Aktionen werden pro Ausführung geprüft. |
| Persona-Perspektive | `personaId + revisionId` ergänzt einen Einsatz als sichtbare Simulation. Mira erhält dadurch weder ein Agentenkonto noch Zugriff auf Belege. |
| Auftrag | `runId` verbindet Aufgabe, Auftraggeber, Einsatz, Ausgangsstand und Ergebnis. Ein Interview kann mehrere Aufträge enthalten. |
| Versuch | `attemptId` bezeichnet einen konkreten Ausführungsversuch. Provider-Session und reservierter Thread sind getrennte technische Kennungen. |
| Wirkung | `effectId` bleibt für dieselbe fachliche Aktion über Versuche hinweg stabil. Eine geänderte Nutzlast unter demselben Schlüssel erzeugt einen Konflikt. |

Für die App-Migration schlage ich eine Zuordnungstabelle je Umgebung vor. Die eingebauten Schlüssel `alex`, `robin`, `sam` werden deterministisch denselben drei Agenten zugeordnet. Ein gleichnamiges Profil in der Inbox wird erst nach Bestätigung verknüpft. Beim Lösen bleiben Herkunft und Verlauf erhalten. Eine Verknüpfung übernimmt weder Session noch Anbieterfreigabe. Alte Interviews bleiben ohne Schreibmigration lesbar. Die globale Profilbibliothek aus K1 bleibt eine spätere Entscheidung. Kein Projekt erhält automatisch Zugriff auf einen anderen Ordner.

## Zuständigkeiten

```mermaid
flowchart TD
  U["Agents und Inbox · Vue / Pinia"] -->|"lesen, antworten, erlauben, ablehnen"| I["IPC · Valibot + Fensterkontext"]
  I --> Q["Projektbezogene Auftragsübersicht"]
  I --> C["Befehle an den zuständigen Besitzer"]
  C --> S["Studio · Interview und Vorschläge"]
  C --> B["Inbox · vorhandener Koordinator"]
  C --> R["Agentenauftrag · Konsultation"]
  R --> J["Lokaler Verlauf und offene Wirkungen"]
  R --> P["Provider-Port · Fähigkeiten und Reservierung"]
  S --> Q
  B --> Q
  J --> Q
  Q -->|"Stand und Änderungen"| U
```

Der Hauptprozess bündelt eine **Leseansicht**. Studio, Inbox und Workflows bleiben Besitzer ihrer jeweiligen Vorgänge. Ein Eintrag erhält einen eindeutigen Ursprung aus Bereich, fachlicher Kennung und Ordner. Ein Agentenauftrag, auf den die Inbox verweist, wird einmal gezählt. Der Quellbereich liefert einen ausdrücklichen Verweis. Ähnliche Titel werden nie zusammengeführt. Das Öffnen, Laden, Indizieren oder Wiederherstellen der Übersicht löst keine Arbeit aus.

Das vorgeschlagene Modul `src/main/agents/` enthält nur die gemeinsame Ausführung und projektspezifische Projektion. Die Zusammenstellung im App-Start verdrahtet schmale Ports. Die bestehenden Bereiche importieren keine privaten Implementierungen des jeweils anderen. Die Prüfschritte für Aktionen bleiben beim zuständigen Besitzer. Ein späterer Flue-Adapter gehört hinter einen Port in den Hauptprozess. Die Regeln in [architecture.md](../../../docs/architecture.md) und die Modulgrenzen der Qualitätsprüfung müssen vor dem ersten produktiven Modul ergänzt werden.

## Verträge für die erste Probe

Die Skizze benennt die fachlichen Grenzen. In der Implementierung werden die Typen aus geschlossenen Valibot-Schemas abgeleitet. Unbekannte Formate führen zu einem sichtbaren Fehler. Keine instanziierbaren Agenten oder ausführbaren Hooks aus Projektdateien.

```ts
type Origin = { area: 'studio' | 'inbox' | 'whiteboard' | 'workflow'; id: string; revision: string }
type Decision =
  | { kind: 'allow-once' | 'deny'; requestId: string; expectedRevision: number; digest: string }
  | { kind: 'answer'; questionId: string; expectedRevision: number; text: string }
  | { kind: 'stop'; runId: string; expectedRevision: number }
type Refusal = 'missing' | 'conflict' | 'expired' | 'denied' | 'busy' | 'unavailable' | 'unclear'
type Result<T> = { value: T } | { reason: Refusal }
type Transition = { events: RunEvent[]; effects: PlannedEffect[] }
declare function decide(state: RunState, event: RunEvent): Transition
```

- **Lesen.** `agents.list` liefert nur Zusammenfassungen mit laufender Nummer. `agents.detail` lädt den erlaubten Ausschnitt für genau eine ID nach. `agents.changed` meldet Ordnungsnummer und betroffene IDs. Bei fehlender Nummer wird der Stand neu geladen. Beim Wechsel der Umgebung endet das Abonnement. Ein verspätetes Ergebnis wird verworfen.
- **Entscheiden.** `agents.decide` erhält die Entscheidung plus eindeutige Befehls-ID. Der Hauptprozess ermittelt den Ordner aus dem Absender, liest die Anfrage erneut und prüft Generation, Ablauf, Ziel, Empfänger, Berechtigung und unveränderten Inhalt. Ein Digest dient dem Abgleich und verleiht keine Rechte. Für ein nicht vertrauenswürdiges Fenster ist eine lokale Bestätigung durch den Host nötig.
- **Zurückkehren.** `agents.openOrigin` löst eine geprüfte fachliche Referenz auf. Freie Dateipfade oder URLs aus Modelltext werden nie als Navigationsziel verwendet. Ist das Ziel verschwunden, bleibt der Eintrag mit einem verständlichen Grund sichtbar. Es gibt keinen universellen Befehl „Änderung anwenden“.
- **Profile.** Im ersten Schnitt nur lesen und zur bestehenden Pflege führen. Ein Wechsel der Interview-Initiative verändert die Anmerkungen und erteilt keine Werkzeugrechte.

### Beispiel für die Ausführung im Hauptprozess

| Schritt | Zuständigkeit | Verhalten bei Konflikt |
|---|---|---|
| Auftrag annehmen | Der Besitzer bindet `commandId`, lokale Umgebung, Agenten-ID, Profilrevision und Inhaltsfingerabdruck. | Derselbe Schlüssel und derselbe Inhalt liefern die frühere Quittung. Ein anderer Inhalt wird abgewiesen. |
| Kontext bilden | Der Quellbereich liefert benannte Felder und die Version. Der Host bildet die Schnittmenge aus lokalen Rechten, Profil, Rolle, erlaubtem Ziel und konkreter Freigabe. | Fehlt eine Fähigkeit oder hat sich der Inhalt verändert, erscheint eine neue Entscheidung. |
| Wirkung reservieren | Aus der dauerhaften Absicht entsteht ein Versuch mit reservierter Anbieter-Session. Die Sperre gilt auch bei geschlossenem Fenster. | Ein anderer Versuch erhält „Belegt“. Bei verlorenem Besitz ist ein Nachweis über das Ende erforderlich. |
| Antwort prüfen | Nur vollständig validierte Ausgaben mit passender Versuchs-ID, Freigabegeneration und Rolle werden berücksichtigt. Gestreamte Fragmente sind vorläufig. | Ein verspäteter Versuch überschreibt keine neuere Antwort. Bei Widerruf bleibt der Inhalt gesperrt. |
| Ergebnis anbieten | Der Besitzer meldet den überprüfbaren Vorschlag. Das Werkzeug prüft beim Anwenden nochmals seine aktuelle Revision. | Bei abweichendem Stand bleiben Ursprung und aktuelle Fassung unterscheidbar. |

Ein Neustart nach dem Schreiben des Agentenauftrags darf den ursprünglichen Chatbeitrag nicht erneut als Nutzereingabe anlegen. Beim Wiederöffnen fragt die Leitstelle nur nach dem Stand. Wer einen anderen Anbieter wählt, erhält vor dem ersten Versand eine neue Modellfreigabe. Ein fremdes Projekt kann weder anhand einer erratenen ID noch durch die Anzeige eines gleichnamigen Profils eine Entscheidung abgeben.

## Beispiel für eine einmalige Konsultation

| Sichtbare Angabe | Wert im Versuch |
|---|---|
| Auftraggeber und Empfänger | Alex als Moderator → Sam als UX Researcher |
| Ursprung | Wareneingang, A2, Schritt „Scan bestätigen“ |
| Frage | Wie unterscheiden wir den zweiten echten Artikel von einer doppelt zugestellten Meldung? |
| Freigegebener Ausschnitt | „Nach einem Scan wartet Mira auf die Bestätigung. Zwei Meldungen mit derselben Scan-ID können eintreffen.“ |
| Erlaubte Wirkung | Eine Antwort an Alex. Kein weiterer Empfänger, kein Dateizugriff, keine Änderung am Flow. |
| Ausgeschlossen | Rohnotizen, Fallkürzel, lokale Bewertungen, ungesendete Eingabe, weitere Gespräche, Tokens, Pfade und verborgene Metadaten |
| Ausführungsgrenze | Ein festgelegter Anbieter und ein begrenzter Versuch. Zeit- und Kostenlimit kommen aus der lokalen Richtlinie und sind vor Freigabe sichtbar. |

Im Hauptprozess entsteht ein unveränderlicher Auftrag aus genau diesen Feldern einschließlich der tatsächlichen Anbieterbindung. Vorschau und Ausführung verwenden denselben gespeicherten Inhalt. Ein Zugriff nur auf den Ausschnitt erfordert einen Anbieterweg ohne Projektwerkzeuge und ohne allgemeines Arbeitsverzeichnis des Projekts. Sonst lautet der Status „Mit diesem Anbieter nicht verfügbar“. Die Interviewfreigabe aus I11 deckt die Konsultation nicht ab.

### Ablauf und Fehlerfälle

| Ereignis | Sichtbarer Zustand | Erlaubte Folge |
|---|---|---|
| Alex fordert Hilfe an | Freigabe offen | Anfrage prüfen, erlauben oder ablehnen |
| Die Person erlaubt einmal | Eingeplant | Entscheidung und genau eine ausstehende Wirkung gemeinsam speichern |
| Der Besitzer reserviert die Wirkung | Läuft | Vor Versand Gültigkeit erneut prüfen, einen Versuch kennzeichnen |
| Sam fragt nach | Rückfrage | Antwort am Ursprung geben. Zusätzlicher Kontext benötigt eine neue Freigabe |
| Sam antwortet zu A2 | Vorschlag bereit | In der zuständigen Ansicht prüfen. Der Auftrag kann abgeschlossen sein, während der Vorschlag offen bleibt |
| A3 ist inzwischen aktuell | Stand geändert | A2 und A3 sichtbar trennen. Keine Übernahme auf A3 ohne neue Prüfung |
| Widerruf oder Stopp | Stopp angefordert | Neue Wirkungen sofort sperren. Abbruch signalisieren. Erst bestätigtes Ende löst die Reservierung |
| Prozessverlust nach möglichem Versand | Ausgang unklar | Quittung abgleichen, Wiederholung sperren, bewusste Klärung ermöglichen |
| Ablehnung vor Versand | Abgelehnt | Kein Modellaufruf. Eine neue Anfrage bekommt eine eigene ID |

Der Konsultationsbesitzer schreibt lokal pro Ordner mit exklusivem Zugriff und erwarteter Revision. Bei einem zweiten Fenster oder Prozess muss ein ungeklärter Besitz den Start sperren. Ein abgelaufener Timer genügt nicht für die Übernahme. Annahmequittung, Entscheidung und Versandabsicht werden jeweils vor dem nächsten externen Schritt dauerhaft gesichert. Eine Inbox-Aktion erhält weiterhin ihren Nachweis aus dem Inbox-Journal. Für eine erste rein lesende Übersicht ist keine weitere Datenbank nötig. Für eine schreibende Laufzeit wird ein transaktionaler lokaler Speicher hinter einem Port erst nach Paket- und Migrationsprobe gewählt.

Die Wiederherstellung liest zuerst nur den letzten bestätigten Stand. Abgeschlossene Ergebnisse werden wiederverwendet. Bei einer offenen Versandabsicht ohne nachweislichen Start darf ein berechtigter Besitzer nach neuer Prüfung fortsetzen. Nach möglichem Versand gilt „Ausgang unklar“. Ein erneutes Senden mit derselben ID ist nur bei belegter Deduplizierung im Ziel zulässig. Rechteentzug verhindert neue Starts und die Anwendung verspäteter Ergebnisse. Eine laufende Anfrage kann bereits übertragenen Kontext nicht zurückholen.

## Verhalten und Planung

Im [Agent-Editor](zusammenarbeit.md#agent-editor) ist die Reihenfolge der Äste und der Ziele sichtbar und testbar. Das ist eine Entscheidung über die Bedienung. Der Vergleich der produktiven Ausführungsmodelle bleibt offen.

Die Runtime entscheidet über **zulässige** Handlungen. Ein Verhaltensmodell wählt aus den zulässigen Vorschlägen. Erst dann darf ein Modell zum Formulieren oder Analysieren aufgerufen werden. Der Ablauf reagiert auf Ereignisse wie „Ausschnitt geändert“, „Antwort gesendet“ oder „Freigabe entzogen“. Er benötigt keinen kontinuierlichen Aufruf je Bild oder Tastendruck.

| Situation | Einfache Regel | Vergleich in Ticket 49 |
|---|---|---|
| Die Person tippt noch | Keine Unterbrechung. Eine gewählte Vertiefung bleibt vorgemerkt. | Kann ein priorisierter Behavior Tree diese Regel bei weiteren konkurrierenden Signalen verständlicher ausdrücken? |
| Ein bestätigter Ausschnitt hat sich geändert | Freigabe prüfen, keine automatische Übertragung | Kann ein Planer sinnvolle alternative Schritte anbieten, ohne die Entscheidung zu umgehen? |
| Eine Gegenprobe fehlt | Abhängig von der Initiative einen Hinweis mit oder ohne Alternativen zeigen | Rechtfertigt das Ergebnis zusätzliche Aufrufe, Planungskosten und neue Zustände? |

Für einen GOAP-Versuch hat „Sam konsultieren“ die Vorbedingungen gültiger Ausschnitt, erlaubter Empfänger, passender Anbieter und verbleibendes Budget. Die erwartete Wirkung ist eine angeforderte Gegenprobe. „Freigabe erteilen“ gehört nicht zum Aktionsraum des Planers. Bei fehlender Freigabe kann er nur eine Anfrage vorlegen. Ein Behavior Tree darf bei verweigerter Freigabe nicht auf einen anderen unautorisierten Versand ausweichen.

## Prüfplan

1. **Nur lesen.** Zwei Fenster desselben Ordners öffnen denselben Auftrag. Ein anderes Projekt und ein benachbarter Worktree sehen ihn nicht. Kein Aufruf beim Anzeigen. Dieselbe Rückfrage erhöht den Zähler genau einmal.
2. **Konkurrierende Entscheidung.** Fenster A bestätigt, B lehnt mit alter Revision ab. Eine Entscheidung gewinnt. Wiederholung desselben Befehls liefert dieselbe Quittung. Andere Argumente erzeugen einen Konflikt.
3. **Absturzgrenzen.** Prozessende vor Speicherung, nach Speicherung, vor Versand, nach Versand und nach Empfang simulieren. Kein stiller Doppelversand. Beim reinen Replay werden keinerlei externe Befehle ausgeführt.
4. **Kontext.** Markierungen in Rohnotiz, Persona-Quelle und ungesendeter Antwort setzen. Sie fehlen im übergebenen Inhalt, in Protokollen, Vorschau, Export und zweiten Projekt. Ein Anbieter ohne wirksame Begrenzung bleibt gesperrt.
5. **Konflikt.** Alex wählt A2 aus, Sam wird einmal zugelassen, A3 entsteht. Sam antwortet. A2 bleibt lesbar, A3 unverändert. Bei widerrufener Freigabe bleibt jede Anwendung gesperrt.
6. **Wechsel der Laufzeit.** Dieselbe Ereignisfolge mit einem Ersatzanbieter und einem isolierten Flue-Versuch ausführen. Anzahl gestarteter Effekte, Abbruch, Speicher, Laufzeit und Paketgröße protokollieren. Erst danach über eine Integration entscheiden.

### Ausführbare Vorprobe

[probe.test.mjs](../research/agent-runtime/probe.test.mjs) lässt sich aus dem Projektordner mit `node --test .scratch/agents-actors-and-personas/research/agent-runtime/probe.test.mjs` ausführen. Am 16. Dezember bestanden acht Tests. Eine festgelegte Folge führt von der einmaligen Freigabe über den simulierten Versand zum unklaren Ergebnis und nach Abgleich zum Vorschlag. Die Funktion gibt geplante Wirkungen als Daten zurück. Beim Nachspielen werden sie nie ausgeführt.

Die Vorprobe prüft nur die Entscheidungslogik an künstlichen Eingaben. Sie setzt einen vertrauenswürdigen Host, einen bereits bestätigten Auftrag und serialisierte Entscheidungen voraus. Der Neustart ist eine JSON-Rundreise. Echte Prozessabbrüche, atomare Speicherung, konkurrierende Schreiber, authentische Anbieterquittungen, Kosten und Dateisystemgrenzen sind im [Versuch 56](../issues/56-runtime-vergleich.md) noch nachzuweisen. Das Beispiel ist keine produktive Zugriffskontrolle.

## Reihenfolge

Zuerst [Leitstelle](../issues/54-agents-leitstelle.md) mit einem lesenden Adapter für Interview und Inbox. Danach [einmalige Konsultation](../issues/55-konsultation-freigeben.md) mit künstlichem Anbieter, anschließend [Wiederanlauf und Framework-Vergleich](../issues/56-runtime-vergleich.md). Der [Verhaltensvergleich](../issues/49-verhaltenssteuerung.md) nutzt denselben Versuch. Erst bei Bedarf weitere Profile, Kompetenzen und Hintergrundaufträge anbinden.
