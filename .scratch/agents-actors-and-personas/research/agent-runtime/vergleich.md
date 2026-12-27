# Laufzeiten für Agents im Produktstudio

Stand 16. Dezember 2026 · [Software-Design](../../specs/agent-runtime.md) · [Vergleichsversuch 49](../../issues/49-verhaltenssteuerung.md)

Drei parallele Recherchen untersuchten Flue, dauerhafte Ausführung sowie Delegation und Freigabe. Die Synthese gleicht die Primärdokumentation mit dem Minimap-Stand `dc8efd7db` ab. Die Erkenntnisse beschreiben die dokumentierten Verträge. Installation, Laufzeitkosten, Absturzverhalten und Paketierung in Electron wurden für die fremden Frameworks nicht gemessen.

## Welches Problem soll eine Runtime lösen?

Alex bittet Sam um eine Gegenprobe zu A2. Du bestätigst den Kontext. Der Prozess endet, bevor die Antwort eintrifft. Beim Wiederöffnen ist A3 aktuell. Entscheidend ist, ob der Auftrag bereits versendet wurde, wozu Sam befugt war und worauf sich sein Ergebnis bezieht. Eine Liste von Chatnachrichten allein kann diese Fragen nicht beantworten.

## Flue genauer betrachtet

| Beobachtung und Quelle | Konsequenz für Minimap |
|---|---|
| [Agentenfunktionen](https://flueframework.com/docs/guide/building-agents/) und [Hooks](https://flueframework.com/docs/guide/agent-hooks/) bündeln Verhalten, Modelle und verfügbare Werkzeuge. Die persistente Instanz wird über eine Identität angesprochen. | Eine unveränderliche Agenten-ID überlebt Umbenennungen. Ein Rollenprofil beschreibt Fähigkeiten für einen Einsatz. Vorlagen enthalten Daten. Aus einem Projekt importierter TypeScript-Code wird nicht ausgeführt. |
| [Durability](https://flueframework.com/docs/guide/durability/) unterscheidet angenommene Eingabe, geordnete Verarbeitung, Wiederholungsversuch und protokolliertes Ende. Ein gespeichertes Ergebnis lässt sich wiederverwenden. Zwischen externer Wirkung und lokaler Bestätigung kann ein Absturz liegen. | Vor dem Modellstart eine Quittung speichern. Bei unklarem Versand gezielt abgleichen. Eine erneute Ausführung benötigt einen fachlich stabilen Schlüssel oder eine bewusste neue Entscheidung. |
| [Approval gates](https://flueframework.com/docs/guide/tools/#approval-gates) zeigen ein Anwendungsmuster mit aufgeschobener Ausführung, gespeicherten Argumenten, späterer Entscheidung und gesondertem Ergebnis. | Genau den sichtbaren Ausschnitt und die erlaubte Aktion binden. Eine Antwort im Chat ist keine technische Freigabe. |
| [Subagents](https://flueframework.com/docs/guide/subagents/) arbeiten in einem eigenen Gespräch. Die gemeinsame Sandbox bleibt eine mögliche Datenverbindung. [Sandboxes](https://flueframework.com/docs/guide/sandboxes/) erläutert den lokalen Zugriff. | Ein frischer Modellkontext allein isoliert keine Projektdateien. Kann ein Anbieter einen rein ausschnittsgebundenen Auftrag nicht erzwingen, bleibt die Konsultation gesperrt. |
| [Client und React](https://flueframework.com/docs/guide/react/) trennen den transportierten Verlauf von der Darstellung. [Getting Started](https://flueframework.com/docs/guide/getting-started/) beschreibt lokale Ausführung und Node als Ziel. | Dieselbe Trennung ist mit Vue, Pinia und dem vorhandenen IPC möglich. Eine Browser-API, ein lokaler Webserver oder eine React-Abhängigkeit gehören nicht zum ersten Versuch. |

**Versionsrisiko.** Der [offizielle Changelog](https://github.com/withastro/flue/blob/main/CHANGELOG.md) führt 2.3.1 und eine 3.0-Beta, die die Ausführung auf Pi Durable umstellt. Die Begriffe beider Linien sind ähnlich. Die Datenverträge müssen für eine konkrete Version geprüft werden. Der Versuch verwendet ein separates Profil mit künstlichen Daten und dokumentiert Paketversion, Node-/Electron-Version und Rückweg. Ein Update darf keine echten Gespräche migrieren.

## Vergleich nach Entscheidung

| Ansatz | Wofür er hilfreich ist | Welche Grenze bleibt |
|---|---|---|
| [LangGraph JS, Persistenz](https://docs.langchain.com/oss/javascript/langgraph/persistence) und [Interrupts](https://docs.langchain.com/oss/javascript/langgraph/interrupts) | Ein Kontrollpunkt je Thread trägt längere verzweigte Abläufe über Wartezeiten hinweg. | Beim Fortsetzen beginnt der unterbrochene Knoten von vorn. Eine bereits ausgeführte Aktion davor braucht einen eigenen Nachweis. [Time Travel](https://docs.langchain.com/oss/javascript/langgraph/use-time-travel) kann erneut Arbeit auslösen. |
| [XState, Persistenz](https://stately.ai/docs/persistence) und [Guards](https://stately.ai/docs/guards) | Explizite Übergänge und reine Bedingungen lassen sich ohne Anbieter prüfen. | Wiederherstellen startet laufende Invocations neu. Ein gespeicherter Zustand allein darf deshalb keinen Provider erneut aufrufen. [Promise Actors](https://stately.ai/docs/promise-actors) benötigen für einen wirksamen Abbruch einen kooperierenden Aufruf. |
| [OpenAI Agents SDK, Orchestrierung](https://openai.github.io/openai-agents-js/guides/multi-agent/) und [Handoffs](https://openai.github.io/openai-agents-js/guides/handoffs/) | Ein Spezialist kann eine Antwort an einen koordinierenden Agenten zurückgeben. Eine Übergabe wechselt die Gesprächsführung. | Der Verlauf kann bei einer Übergabe mitgehen. Sam erhält in unserer Konsultation eine eigene Eingabe mit expliziter Feldauswahl. [Freigaben](https://openai.github.io/openai-agents-js/guides/human-in-the-loop/) sind auch für verschachtelte Aufrufe zu berücksichtigen. |
| [AI SDK, Subagents](https://ai-sdk.dev/docs/agents/subagents) und [strukturierte Ausgabe](https://ai-sdk.dev/docs/ai-sdk-core/generating-structured-data) | Frischer Kontext für Teilaufgaben und sichtbarer Fortschritt. | Teilobjekte während des Streamings sind unvollständig. Erst eine abgeschlossene und geprüfte Antwort erzeugt eine fachliche Vorlage. |
| [Mastra, Human-in-the-loop](https://mastra.ai/docs/agents/human-in-the-loop) und [Memory](https://mastra.ai/docs/memory/overview) | Klärungsfragen und Werkzeugfreigaben sind verschiedene Interaktionen. Gedächtnis kann einem Gespräch oder einer übergeordneten Ressource folgen. | Neue Gesprächs-ID und gleichbleibende Agenten-ID dürfen keine projektübergreifende Erinnerung freischalten. |
| [BehaviorTree.CPP, Fallbacks](https://behaviortree.dev/docs/nodes-library/FallbackNode/) und [Game AI Pro, Planung](https://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter13_Optimizing_Practical_Planning_for_Game_AI.pdf) | Ein Baum ordnet situative Reaktionen nach Priorität. Ein Planer wählt Schritte anhand von Ziel, Vorbedingungen und Wirkungen. | Beide entscheiden höchstens über den nächsten Vorschlag. Keiner verwaltet Freigaben, Zustellnachweise oder exklusiven Session-Zugriff. |

## Empfehlung und Gegenprobe

Die drei Alternativen werden mit demselben Ausschnitt und denselben aufgezeichneten Antworten verglichen.

1. **Minimap mit einfachen Regeln.** Referenz für einen begrenzten Auftrag. Kleine zusätzliche Oberfläche, dafür eigene Verantwortung für Wartezustände, Migration und Wiederanlauf.
2. **Flue hinter einem Adapter.** Attraktiv, wenn mehrere Werkzeuge und delegierte Aufträge einen Großteil des Codes für Unterbrechungen ersetzen. Ausschlusskriterium ist ein zweiter autonomer Schreiber für dieselbe Session oder ein nicht begrenzbarer Dateizugriff. Flue erhält ausschließlich künstliche Testdaten.
3. **Zustandsmaschine oder Graph.** XState erproben, falls reine Regeln bei vielen Unterbrechungen schwer nachvollziehbar werden. LangGraph erst für verzweigte, über mehrere Sitzungen laufende Aufträge erproben. Zusätzliche Kontrollpunkte brauchen eine eindeutige Zuständigkeit.

Zuerst jede Variante an den [Fehlerfällen](../../specs/agent-runtime.md#prüfplan) messen. Ein einziger unzulässiger Zugriff, Doppelversand oder stiller Versionswechsel schließt eine Variante aus. Danach Anzahl benötigter Modellaufrufe, unnötiger Unterbrechungen, Wiederanlaufzeit, belegter Speicher bei wartenden Aufträgen und Paketgröße vergleichen. Die [lokale Vorprobe](probe.test.mjs) hat acht definierte Zustandsfälle bestanden. Es liegen noch keine Vergleichsmessungen der Frameworks vor. Der Vorschlag bindet Minimap an keinen Anbieter.
