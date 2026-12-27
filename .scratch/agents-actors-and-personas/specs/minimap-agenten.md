# Minimap-Agenten: Mini-Brain, Big-Brain, Laufzeit und Gedankenaufbau

Stand: 2026-12-20 · gegrillt (M1–M11), nichts gebaut · Grilling: [69](../issues/69-grilling-minimap-agenten.md) · API und Anbindung: [agenten-zugriff/specs/agenten-api.md](../../agenten-zugriff/specs/agenten-api.md)

## Entschieden (Grilling 2026-12-20, M1–M11)

Ticket [69](../issues/69-grilling-minimap-agenten.md), [ADR 0034](../../../docs/adr/0034-agenten-api-nach-anwendungsfaellen.md). Wo diese Entscheidungen PR #115 widersprechen, gelten sie. Nach dem Merge von #115 bekommt dessen Spec einen Nachtrag.

- **M1 Modul (Z1, B1):** ein eigenes Modul nur für Minimap-Agenten (`src/shared/agents/`, `src/main/agents/`) mit Laufzeit und Gedankenaufbau. Autopilot, Workflows, Inbox und Studio bleiben Besitzer ihrer Läufe.
- **M2 Mini-Brain (Z2, B2, B10):** jetzt, als Behavior Tree aus Daten mit festem Knotensatz, ohne GOAP. Das schließt Ticket 49 zugunsten des Behavior Trees.
- **M3 Big-Brain (Z3, B3):** eine Session eines Anbieters (Claude, Codex …), dazu kurze eigene Modellaufrufe auf Ebene M zum Einordnen und Zusammenfassen. Eine eigene Werkzeugschleife gibt es nicht, H1 aus #115 bleibt. Die Ausnahme ist Ollama: Es darf Big-Brain über seine eigene Schleife aus #126 sein, wie in ADR 0029 (Nachfrage). Der Nutzer hatte zuerst „eigene Schleife“ gewählt. Nach dem Hinweis, dass Abos von Claude und ChatGPT nur in deren unveränderten Programmen gelten, hat er umentschieden.
- **M4 Aktionsraum (Z4, B4):** Das Mini-Brain führt lesende Operationen und Antworten aus Vorlagen selbst aus. Operationen mit Wirkung führt es nur bis zur erteilten Stufe aus, sonst stellt es eine Anfrage. Nie Freigaben, nie Eingriffe in einen Turn, und Grenzen werden nur enger.
- **M5 Sichtbarkeit (B5):** Die Sessions eines Agenten stehen in der Session-Verwaltung, nur lesbar, beim Agenten eingeordnet und gekennzeichnet. Schreiben geht nur über den Composer an den Agenten.
- **M6 Mitgelieferter Agent (B6):** heißt „Minimap“. Ohne Big-Brain zeigt er Ansicht und Stand der Sessions und bietet „Big-Brain verbinden“ an. Mit Big-Brain denkt er mit der Ansicht als Kontext und hilft beim Bau eigener Agenten.
- **M7 Selbstbau (B7):** Sein Gedächtnis im Projekt lernt der Agent selbst (G12, sichtbar und löschbar). Profil, Baum und neue Agenten nur als Vorschlag mit Diff.
- **M8 Ablage (B8):** im Projekt (`.minimap/agents/`, teilbar) und nutzerweit unter den Nutzerdaten.
- **M9 Wörter (B9):** wie agenten-zugriff Q1. Inbox-Profile gehen als Minimap-Agenten mit Standardverhalten (ohne eigenen Baum) in Minimap-Agenten auf (Nachfrage). Die Migration gleichnamiger Profile bleibt in Ticket 39.
- **M10 Vertrauen (Z5):** Ein Agent aus Projektdateien bleibt untätig, bis der Nutzer ihn auf diesem Rechner für eine Revision aktiviert. Der mitgelieferte Agent ist ab Werk aktiv.
- **M11 Ohne Fenster (B11):** Agenten takten weiter, solange die App läuft, auch mit dem Fenster im Tray.

**Nachtrag 24. Dezember 2026** ([Zielarchitektur](../../architecture/specs/zielarchitektur.md#agent-runtime-und-harness), E25 bis E33, vom Nutzer entschieden; wo er M1 bis M11 widerspricht, gilt er):

- **M1** ist ersetzt (E27): Agent-Runtime und Harness sind ein Modul mit zwei Ebenen. Auch Composer, Workflows und Autopilot starten ihre Läufe über die untere Ebene.
- **M3** ist bestätigt und erweitert (E25): Mit einem Abo ist das Big-Brain das unveränderte Programm des Herstellers; mit API-Schlüssel oder Ollama führt Minimap die Schleife.
- **M4** gilt weiter: Das Mini-Brain erteilt keine Freigaben, und Grenzen werden nur enger. Neu ist nur, dass der Harness in nativen Sessions an festen Punkten eingreifen darf, jeder Eingriff im Journal (E26). Wer einen Eingriff entscheidet, regelt E42: zuerst die Regeln des Harness, dann die Person, zuletzt das Mini-Brain mit drei Handlungen.
- **M7, M10** gelten auch für Werkzeuge, die ein Agent schreibt (E29). Ein Werkzeug darf Code sein (E52); er wirkt erst nach Aktivierung und läuft in einem eigenen Prozess (E55 bis E61). Das hebt H3 für Werkzeuge von Agenten auf.
- Neu: Sub-Sessions und direkte Sessions zwischen Agenten als Operationen mit Stufe, Tiefengrenze und Kostenzähler (E30). 
- **M8** ist geändert (E35, E36): Ein Agent liegt im Projekt, in einem Ordner `.minimap/agents/<id>/`; nutzerweite Definitionen sind Vorlagen.
- **M10** trägt auch die Stufe (E43): Die Aktivierung je Revision gibt frei, was der Agent darf, und überdauert einen Neustart.
- Entschieden in Runde 5 (E34 bis E45): eigene Kennung je Agent am Tor, Backlog als Sicht auf zugewiesene Tickets und Aufträge, eine Inbox mit Adressen, Autopilot als Schalter je Agent, Agenten als Ausführende in Workflows, ECS als Form des Weltbilds (Richtung, Spike steht aus), die Runtime führt nur Agenten.

## Leitbild (vom Nutzer, 2026-12-20)

- **Wie ein NPC.** Ein Minimap-Agent hat einen Verhaltensbaum, der seine nächste Aktion wählt: das **Mini-Brain**.
- **Big-Brain.** Jeder Agent kann ein **Big-Brain** haben, ein angebundenes LLM. Das Mini-Brain entscheidet, wann es das Big-Brain ruft.
- **Wer mit wem spricht.** Der Mensch spricht mit Agenten über den Composer. Agenten arbeiten mit dem System über CLI und MCP.
- **Zwei Verwaltungen** für den Nutzer:
  - **Session-Verwaltung:** die Sessions und Terminals, die er selbst startet.
  - **Agenten-Verwaltung:** die Agenten, die er anlegt und mit denen er arbeitet.
- **Ein grundlegender Agent kommt mit der App.** Mit seiner Hilfe baut der Nutzer sein eigenes System in Minimap und seinen Projekten.
- **Bauweise:** Agenten-Framework, Harness und API/CLI/MCP sind gut getrennte Module. Das System ist datengetrieben, deterministisch und ereignisgetrieben.
- **Ziel:** Minimap ist das eine Werkzeug für Projekte, Kontext, Sessions, Agenten und ihre Ergebnisse, im Alltag tragfähig und eng mit dem Arbeitsbereich verbunden.

## Zusammenstöße mit Entschiedenem (zuerst klären)

Der Bereich Agent Harness steht in **PR #115** (offen, Branch `claude/agent-harness-freehand-b64312`, Stand `aa2cebe99`, gegrillt am 2026-12-19, H1–H8). Er ist nicht in `main`. Das Leitbild trifft ihn an vier Stellen, dazu kommt eine Regel aus [agent-runtime.md](agent-runtime.md) (Z5):

| # | In #115 entschieden | Leitbild | Vorschlag |
| --- | --- | --- | --- |
| Z1 | Kein gemeinsamer Laufzeitkern, kein Ordner `src/main/harness`; je Anliegen ein zuständiger Bereich (Ticket 04) | Agenten-Framework und Harness als eigene, gut getrennte Module | Ein Modul **nur für Minimap-Agenten** (`src/shared/agents/`, `src/main/agents/`). Autopilot, Workflows, Inbox und Studio bleiben Besitzer ihrer Läufe. Das Modul ist kein Rahmen um alles. Es ist ein Bereich mit eigenem Besitz wie die anderen. |
| Z2 | Wahl per Verhaltensbaum oder GOAP „später“, Zuversicht niedrig (Ticket 02, Recherche ITER-01) | Mini-Brain ist der Kern jedes Agenten | Mini-Brain zuerst, aber klein: fester Knotensatz, kein GOAP. Die zehn Fälle aus #115 Ticket 02 sind der Prüfstein (unten). |
| Z3 | Eigene Schleife nur für Ollama (ADR 0029, PR #126); sonst „rund um die Schleife, nie in ihr“ (H1) | Big-Brain als angebundenes LLM | Das Big-Brain ist eine **Anbieter-Session** (Ebene N: Claude nativ, Codex) oder ein eigener Modellaufruf (Ebene M, dazu zählt #115 auch die Ollama-Schleife aus #126). Das Mini-Brain baut keine Schleife um das Modell. Es startet einen Lauf und bekommt dessen Ende als Ereignis. H1 bleibt gültig. |
| Z4 | „Wählen statt Lenken“ (H2): Das Verhaltensmodell wählt nur den nächsten Auftrag und greift nie in einen Turn ein | Mini-Brain „entscheidet die nächste Aktion“ | Der Aktionsraum wird über die Wahl hinaus erweitert, um **lesende Operationen der Agenten-API** und um **Antworten aus Vorlagen** ohne Modell. Wirkungen gehen nur über Operationen des Katalogs mit erteilter Stufe. Freigaben, Antworten auf Fragen eines laufenden Turns und Eingriffe in einen Turn bleiben ausgeschlossen, und Grenzen werden nur enger. |
| Z5 | „Keine instanziierbaren Agenten oder ausführbaren Hooks aus Projektdateien“ ([agent-runtime.md](agent-runtime.md)); Repo-Inhalte gelten als nicht vertrauenswürdig ([the-minimap-cli](../../the-minimap-cli/spec.md)) | Agenten liegen im Projekt und reagieren auf Ereignisse | Ein Agent aus Projektdateien ist **untätig**, bis der Nutzer ihn auf diesem Rechner aktiviert. Die Aktivierung gilt für die Revision von Profil und Baum; ein geänderter Baum fragt erneut. Sonst könnte ein geklontes Repository Kontingent verbrauchen und Operationen rufen. Der mitgelieferte Agent ist ab Werk aktiv. |

## Abbildung auf das bestehende Modell

| Leitbild | Begriff im Entwurf | Bisher ([agent-runtime.md](agent-runtime.md), GLOSSARY) |
| --- | --- | --- |
| NPC | **Minimap-Agent** mit `agentId` | „Agent“ mit stabiler Identität (G1); in der Inbox **Agentenprofil** (`.minimap/agents/<id>.md`, `agentProfileSchema`) |
| Mini-Brain | **Verhalten**: Baum als Daten, Teil der Profilrevision | Agent-Editor, Bereich „Verhalten“ (G11, G13, G15, G16); Ticket 49 |
| Big-Brain | **Denken**: Anbieter, Instanz, Modell, Aufwand | Agentenanbieter, Instanz, Konto (GLOSSARY) |
| ein Aufruf des Big-Brains | **Gedanke** = Auftrag mit Versuch, ausgeführt in einer Anbieter-Session | Auftrag (`runId`), Versuch (`attemptId`), Anbieter-Session |
| Session (Chat) des Agenten | **Chat**: Gespräch Mensch ↔ Agent; jeder Gedanke darin läuft in der Session des Chats | GLOSSARY „Chat“ = Inbox-Faden; „Session“ vermeidet „Agent“ und „Chat“ (Entscheidung D1 in agenten-api) |
| Entscheidung des Mini-Brains | **Takt**: eine Auswertung des Baums an einem Entscheidungspunkt | Entscheidungspunkt: begonnen, wartet, beendet (#115, `research/waehlen`) |
| was das Mini-Brain weiß | **Weltbild**: Tatsachen aus Ereignissen und gelesenen Operationen | Weltzustand (#115, Fall 4) |
| Autopilot | ein fest verdrahtetes Mini-Brain ohne Big-Brain auf Ebene H | `autopilotQueue`, `ticketsToStart` (`src/shared/autopilot/`) |

## Module und Grenzen

```mermaid
flowchart TB
  subgraph Oberfläche
    COMP["Composer"] --- AV["Agenten-Verwaltung"] --- SV["Session-Verwaltung"]
  end
  subgraph shared["src/shared (rein)"]
    AG["agents/: Schemas, Knotensatz, tick()"]
    API["agent-api/: Katalog der Operationen"]
  end
  subgraph main["src/main"]
    RT["agents/: Laufzeit · Journal · Ausführer der Wirkungen"]
    HN["agents/thought: Kontextpaket, Werkzeuge, Grenzen für Gedanken"]
    GATE["agent-api/: Tor · Aufrufer · Zugriff · Handler"]
    PORTS["Ports: AgentProvider, EventSink, Clock, EnvironmentFiles …"]
  end
  COMP -->|Vertrag: Nachricht an Agent| RT
  AV -->|Vertrag: lesen, anlegen, bearbeiten| RT
  RT --> AG
  RT -->|Operationen ohne Umweg| GATE
  RT --> HN --> PORTS
  GATE --> API
  GATE --> PORTS
  EXT["Fremde Agenten, Big-Brain-Sessions"] -->|CLI / MCP| GATE
```

| Modul | Darf importieren | Darf nicht | Prüft |
| --- | --- | --- | --- |
| `src/shared/agents/` | `src/shared/` (Schemas, Marken, `agent-api`-Katalog) | Node, Electron, `src/main` | fallow (`boundaries`, neue Zonen in `.fallowrc.jsonc`), Test `tests/lint/richtungen.test.ts` |
| `src/shared/agent-api/` | `src/shared/` | `agents/` (die API kennt keine Agenten) | dito |
| `src/main/agents/` | Ports, `src/shared/agents`, `src/shared/agent-api`, das Tor über eine schmale Schnittstelle | Innereien anderer Bereiche (Autopilot, Inbox, Studio) | fallow, Zone `agents-main` |
| `src/main/agent-api/` | Ports, Kerndienste über Ports | `src/main/agents/` | dito |
| andere Bereiche | Ereignisse, Katalog | `src/main/agents/` | dito |

Daraus folgt:
- **Die Laufzeit nutzt die API wie jeder Agent.** Das Mini-Brain ruft dieselben Operationen wie ein fremder Agent, mit dem Aufrufer `minimap-agent`. Es gibt keinen Seitenweg.
- **Andere Bereiche erfahren von Agenten nur über Ereignisse** (ADR 0027, Katalog `agent.*`). Sie importieren nichts aus dem Agenten-Modul.
- **Der Gedankenaufbau (`agents/thought`) ist im Agenten-Modul**, kein eigener Harness-Rahmen (Z1); „Harness“ behält die Bedeutung aus #115 (das Ganze um die Schleifen der Anbieter). Er stellt zusammen, was ein Gedanke bekommt: Kontextpaket, Werkzeuge (Agenten-API über MCP mit `MINIMAP_AGENT_TOKEN`), Grenzen (laufgrenzen in #115) und die erste Nachricht.
- **Abgrenzung zu #115:** Das Schema des Kontextpakets gehört agent-inbox/58, die Laufereignisse gehören native-agent-sessions/101 und agent-harness/03; das Journal der Agenten liest nur den Katalog (ADR 0027). Die Wahl per Baum statt GOAP ist in M2 entschieden; agents-actors-and-personas/49 geht im Spike 70 auf. Die Erweiterung des Aktionsraums (M4) über H2 aus agent-harness hinaus braucht die Bestätigung in aap/69.

## Deterministisch und ereignisgetrieben

```ts
type Tick = (input: {
  agent: AgentDefinition          // Profilrevision mit Baum, Grenzen, Denken
  world: WorldView                // Tatsachen, gelesen aus dem Journal des Agenten
  event: AgentInput               // was geschah
  now: string                     // Zeit als Parameter
}) => {
  events: AgentEvent[]            // was der Agent beschlossen hat, ins Journal
  effects: PlannedEffect[]        // was ausgeführt werden soll, als Daten
  trace: TickTrace                // welcher Ast, welche Bedingung, warum (für „Warum?“)
}
```

- **Rein:** `tick` ist eine Funktion in `src/shared/agents/`. Derselbe Stand und dasselbe Ereignis ergeben dasselbe Ergebnis. Getestet wird mit Fällen unter `fixtures/agents/` wie `fixtures/session-access/`.
- **Wirkungen als Daten:** Der Ausführer in `src/main/agents/` führt geplante Wirkungen aus: API-Operation, Gedanke starten, Antwort in den Chat schreiben, Zeitgeber stellen. Ihr Ergebnis kommt als neues Ereignis zurück. Jede Wirkung hat eine `effectId`. Wiederholt mit gleicher Nutzlast liefert sie die frühere Quittung, mit anderer einen Konflikt (Vorprobe `research/agent-runtime/probe.test.mjs`).
- **Journal je Agent:** Eingaben, Beschlüsse, Wirkungen und Ergebnisse als JSON-Zeilen. Nachspielen baut das Weltbild neu und führt keine Wirkung aus. Was das Big-Brain geantwortet hat, steht als Ereignis darin. Beim Nachspielen ruft Minimap kein Modell.
- **Ereignisse als Auslöser, kein Abfragen:**
  - Kernereignisse (`session.*`, `ticket.*`, `environment.*`, …) aus dem einen Katalog (ADR 0027).
  - Nachrichten des Menschen aus dem Composer.
  - Ende eines Gedankens (`agent.thought-ended`).
  - Zeitgeber als Ereignisse.
  - Ohne Ereignis gibt es keinen Takt.
- **Grundform der Laufereignisse:** `agent.run-started`, `agent.run-waiting`, `agent.run-ended` nach dem Wortschatz `run-*` aus #115 (`research/laufereignisse`).

### Zustände und Takte

- **Zustand je Knoten:** `success`, `failure` oder `running`. Ein Ast, der auf eine Wirkung wartet (`read`, `call`, `think`), steht auf `running`. Er läuft am Takt mit dem Ereignis ihres Ergebnisses an derselben Stelle weiter. So spannt „Ansicht lesen, dann antworten“ zwei Takte.
- **Ereignis gegen Tatsache:** Ein Ereignis gilt nur in seinem Takt. Tatsachen stehen im Weltbild, bis eine Wirkung sie erledigt: `message-unanswered` bleibt wahr, bis eine Antwort auf diese Nachricht geschrieben ist. Ein laufender Gedanke zu ihr macht sie zu `message-in-thought`. So löst dieselbe Nachricht Ast 3 nicht zweimal aus.
- **Ein Takt je Ereignis**, der Reihe nach je Agent, nie zwei Takte desselben Agenten zugleich.

### Knotensatz des Mini-Brains (geschlossen, als Daten)

| Art | Knoten | Bemerkung |
| --- | --- | --- |
| Steuerung | `selector`, `sequence` | von oben nach unten, wie im Agent-Editor (G13, G15: neue Äste vor „Immer“) |
| Bedingung | `fact` mit Prädikat aus einer geschlossenen Liste (`human-typing`, `message-received`, `brain-connected`, `view-is`, `ticket-in-column`, `goal-open`, …) | keine Ausdrücke als Code |
| Aktion ohne Modell | `reply` (Vorlage mit Platzhaltern aus dem Weltbild), `read` (lesende Operation der API, Ergebnis ins Weltbild), `ask-human`, `wait`, `schedule` | sofort, deterministisch |
| Aktion mit Wirkung | `call` (Operation des Katalogs mit Wirkung) | nur bis zur Stufe, die der Agent hat; sonst `ask-human` mit Anfrage |
| Denken | `think` (Vorlage der Aufgabe, Kontextwähler, erlaubte Operationen, Grenzen) | startet einen Gedanken im Big-Brain |
| Dekoratoren | `cooldown`, `limit`, `once-per` | Grenzen nur enger |

Ein unbekannter Knoten oder ein Fehler im Schema ist ein sichtbarer Fehler im Agenten (Status als Wort: „Verhalten fehlerhaft“). Er führt nie zu stiller Untätigkeit.

### Ein Gedanke (Big-Brain-Aufruf)

1. `think` plant die Wirkung `start-thought` mit `chatId`, Denken (Anbieter, Modell, Aufwand), Aufgabe, Kontext (etwa `view.show`, die letzten Nachrichten des Chats, Verweise), erlaubten Operationen und Grenzen.
2. Der Gedankenaufbau setzt die erste Nachricht zusammen und startet die Session des Chats oder setzt sie fort. Er gibt ihr `MINIMAP_AGENT_TOKEN`. Die Session nutzt die Agenten-API über MCP oder CLI mit genau den erlaubten Operationen. Ihre eigenen Werkzeuge im Projekt laufen über die Freigaben des Anbieters wie heute.
3. **Ein Chat hat höchstens einen laufenden Gedanken** (nie zwei Schreiber). Kommt eine neue Nachricht, während er läuft, merkt das Mini-Brain sie vor (`wait`). Lenken und Unterbrechen bleiben beim Menschen im Composer.
4. Das Ende kommt als `agent.thought-ended` mit Ergebniswort und Verweis auf die Antwort. Das Mini-Brain wertet am nächsten Takt aus.

## Der mitgelieferte Agent

Ein Agent als Daten im Paket der App, nur lesbar. „Anpassen“ legt eine Kopie im Projekt an: das Profil `.minimap/agents/<id>.md` wie heute, der Baum daneben als `<id>.brain.json`. Arbeitsname „Minimap“ (Entscheidung B6).

| Ast | Bedingung | Aktion |
| --- | --- | --- |
| 1 | Mensch schreibt | `wait` |
| 2 | Nachricht unbeantwortet, kein Big-Brain verbunden | `read view.show`, `reply` mit Ansicht und dem Angebot „Big-Brain verbinden …“ |
| 3 | Nachricht unbeantwortet und in keinem Gedanken, Big-Brain verbunden | `think` mit Kontext `view.show` und Chat; erlaubt `view.*` und alle lesenden Operationen |
| 4 | Gedanke beendet | `reply` mit der Antwort des Gedankens |
| 5 | Immer | `wait` |

Wozu er da ist: Er beantwortet Fragen zum Arbeitsbereich und hilft dem Nutzer, eigene Agenten zu bauen. Neue oder geänderte Agenten (Profil, Baum) **schlägt er als Dateien mit Diff vor**. Erst der Mensch übernimmt sie, wie die Einrichtung nach ADR 0028. Code führt er nie aus Projektdateien aus (H3).

## Aus Sicht des Nutzers

| | Session-Verwaltung | Agenten-Verwaltung |
| --- | --- | --- |
| Gegenstand | Sessions und Terminals, die der Nutzer startet | Agenten, die er anlegt, mit Chats, Verhalten, Denken, Gedächtnis |
| Einstieg | Raster, Session-Baum, Work-Reiter | Ribbon „Agents und Inbox“ (G2), Profil mit Gesprächsseite (G7) |
| Status | Status der Session als Wort | Status des Agenten als Wort: wartet, denkt, braucht dich, Verhalten fehlerhaft |
| Sprechen | Terminal oder nativer Composer der Session | Composer an den Agenten (Empfänger), Chat als Verlauf |
| Nachvollziehen | Verlauf der Session | „Warum?“ je Beschluss aus `trace`: Ast, Bedingung, Ziel; Journal des Agenten |

Ob die Sessions der Gedanken eines Agenten in der Session-Verwaltung erscheinen, ist Entscheidung B5. Vorschlag: ja, nur lesbar, beim Agenten eingeordnet und als „von Agent X“ gekennzeichnet.

## Prüfstein: die zehn Fälle aus #115

Der Entwurf muss die zehn Fälle aus #115 `research/waehlen/ergebnis.md` tragen: Auswahl, Zielwechsel, Rückfrage, abgelehnter Vorschlag, Rechteentzug, Mensch tippt, Ausschnitt geändert, Gegenprobe fehlt, roter Check und unklarer Ausgang. Neu dazu kommen drei:

- **Kein Big-Brain:** Der Agent antwortet aus Vorlagen.
- **Big-Brain fällt aus:** Kontingent, Absturz. Der Gedanke endet mit Ergebniswort, und der Agent zeigt den Status als Wort, ohne Wiederholung.
- **Der Agent schlägt eine Änderung an sich selbst vor:** Sie wirkt erst nach Bestätigung.

## Entscheidungsfragen (beantwortet in M1–M11)

- **B1 Modul (Z1):** eigenes Agenten-Modul mit Laufzeit und Gedankenaufbau nur für Minimap-Agenten, gegen „kein Laufzeitkern“ aus #115?
- **B2 Zeitpunkt (Z2):** Mini-Brain zuerst, mit festem kleinem Knotensatz und ohne GOAP?
- **B3 Big-Brain (Z3):** nur Anbieter-Sessions (N), oder auch eigene Modellaufrufe (M) für kleine Aufgaben, etwa Zusammenfassen und Einordnen?
- **B4 Aktionsraum (Z4):** Darf das Mini-Brain lesende Operationen und Vorlagen-Antworten selbst ausführen, und Operationen mit Wirkung bis zur erteilten Stufe?
- **B5 Sichtbarkeit:** Erscheinen die Sessions eines Agenten in der Session-Verwaltung? Darf der Mensch dort direkt schreiben, was einen zweiten Weg in den Chat öffnet?
- **B6 Mitgelieferter Agent:** Name, Umfang und ob er ohne Big-Brain sinnvoll ist (Vorschlag: ja, mit Ansicht und Status).
- **B7 Selbstbau:** Änderungen an Agenten nur als Vorschlag mit Diff, oder darf ein Agent eigene Ziele und sein Gedächtnis selbst schreiben (G12 erlaubt Lernen im Projekt)?
- **B8 Ablage:** Agenten im Projekt (`.minimap/agents/<id>.md` und `<id>.brain.json`, teilbar) oder auch nutzerweit über Projekte hinweg (K1 in [zusammenarbeit.md](zusammenarbeit.md) offen)?
- **B9 Wörter:** Minimap-Agent und Agentenprofil (Inbox), Chat und Session (D1 der API). Gehen Inbox-Profile in Minimap-Agenten auf?
- **B11 Ohne Fenster:** Takten Agenten weiter, wenn das Fenster im Tray liegt (ADR 0025)? Vorschlag: ja, solange die App läuft, wie der Autopilot. Ohne App geschieht nichts.
- **B10 Verhaltensmodell:** Behavior Tree mit festem Knotensatz statt Ereignisregeln; schließt das Ticket [49](../issues/49-verhaltenssteuerung.md)?

## Kleinster Schnitt

Der mitgelieferte Agent antwortet im Composer: zuerst ohne Big-Brain (Ast 2), dann mit einem Anbieter (Ast 3–4), und nutzt `view.show` über die Agenten-API. Das braucht `tick`, Journal, Ausführer und einen Gedanken auf einem Anbieter. Aus agenten-zugriff braucht es 05 (Ansicht im Hauptprozess), 07 (Zugriff, über den Clickdummy 04), 14 (Katalog und Tor) und 15 (Aufrufer). Die CLI (16) und `view.capture` (09) braucht es nicht: Das Mini-Brain ruft das Tor direkt. Ticket [71](../issues/71-mitgelieferter-agent.md).
