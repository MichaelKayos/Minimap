# Zielarchitektur: ein Kern, ein Operationskatalog, viele Gesichter

Stand: 24. Dezember 2026, Entwurf; G5 ist für den ganzen Plan offen, für das erste Inkrement gilt E16. Plan hinter dem Abschnitt [Zielarchitektur](../../../docs/architecture.md#zielarchitektur) in `docs/architecture.md`: Der Abschnitt hält fest, was gilt, dieses Dokument die Herleitung und die Einzelheiten. Ist-Erhebung auf `origin/main` `47c04a703` und den offenen Pull Requests; der Vergleich von Soll und Ist mit Hotzones steht in [`docs/review/architektur-soll-ist-2026-12-23.md`](../../../docs/review/architektur-soll-ist-2026-12-23.md).

**Was entschieden ist und was Vorschlag:** Die Tabelle „Entscheidungen“ nennt je Zeile, ob der Nutzer sie am 24. Dezember 2026 getroffen hat oder ob sie ein Vorschlag aus diesem Entwurf ist. Bestätigt hat der Nutzer am 24. Dezember 2026 außerdem: ein Operationskatalog für jede Tür, auch für das Fenster; Definitionen der Einstellungen als reine Daten; ACP als weiteres Agent-Backend; die acht Konzepte aus dem App-Server von Codex. Alles andere (Aufteilung der `core`-Sonderrechte, Felder des Session-Eintrags, übriger Schnitt der Einstellungen) bleibt Vorschlag bis G5. Ein Grilling am selben Tag (Q1 bis Q17, alle Empfehlungen angenommen) hat das erste Inkrement geklärt: E11 bis E24 und der Abschnitt „Erstes Inkrement“. Eine vierte Runde (Q18 bis Q26, alle Empfehlungen angenommen) hat Harness und Agent-Runtime geklärt: E25 bis E33 und der Abschnitt „Agent-Runtime und Harness“. Eine fünfte Runde (Q27 bis Q38, alle Empfehlungen angenommen) hat die Einzelheiten der Agent-Runtime geklärt: E34 bis E45; eine sechste (Q39 bis Q47; Q45 vom Nutzer geändert) Reihenfolge, Grenzen und Wörter: E46 bis E54; eine siebte (Q48 bis Q54) Werkzeuge mit Code: E55 bis E61. Für E25 bis E61 gilt E16 nicht; sie haben kein Gate.

## Problem

- **Fünf Türen nach außen, vier Auth-Modelle, getrennte Kataloge.** MCP über HTTP, lokale Tür mit CLI, MCP über stdio, Erweiterungs-Host, Remote Control. Nur der Erweiterungs-Host teilt Handler und Prüfung mit dem Fenster. Der öffentliche Katalog hat 3 Operationen, der Vertrag des Fensters 682 aufrufbare Einträge (gezählt auf `9abe6c218`, 371 Commits vor `origin/main`).
- **Ohne Fenster läuft nur der Autopilot,** und er bietet dabei keine API an.
- **Die Plugin-API ist nicht eine.** Kein Haupt-Teil einer Kern-Erweiterung nutzt die API v1; sie halten 122 einzeln begründete `core`-Sonderrechte (`tests/lint/core-glieder-erlaubt.ts`).
- **Der Weg zum Modell hat drei Laufzeiten.** `claude -p`, `codex app-server` und die eigene Schleife für Ollama. `NativeAgentProvider` abstrahiert eine ganze Agenten-Laufzeit, einen Port für ein Modell gibt es nicht. Inbox, Autopilot und Review gehen über `AgentTurns` an den nativen Sessions vorbei.
- **Sessions stehen in mehreren Registern:** Terminals, native Gespräche, die Listen der Anbieter, Aliasindex, automatische Sessions, Schreibreservierungen.

## Leitsätze

| | Leitsatz |
|---|---|
| L1 | **Headless zuerst.** Der Kern läuft, arbeitet und lässt sich bedienen, ohne dass ein Fenster offen ist. Ein Fenster ist ein Client. |
| L2 | **API zuerst.** Jede fachliche Fähigkeit ist zuerst eine Operation des Katalogs; Oberfläche, CLI, HTTP und MCP rufen sie auf. |
| L3 | **Agent zuerst.** Ein KI-Agent kann jede Operation finden, verstehen und aufrufen: Schema, Wirkung, Stufe und geschlossene Gründe stehen am Eintrag. |
| L4 | **Ein Katalog, ein Tor.** Aufrufer, Rechte und Eingabe werden an einer Stelle geprüft, gleich über welches Gesicht der Aufruf kommt. |
| L5 | **Eine Plugin-API.** Kern- und Nutzer-Plugins nutzen dieselben Operationen und Host-Dienste; sie unterscheiden sich in Vertrauen und Prozess. |
| L6 | **Ein Weg zum Modell.** Jede native Session kreuzt die Harness-Laufzeit von Minimap. |
| L7 | **Terminal ist der Pro-Modus.** Terminal-Sessions und Terminals bleiben offen; sie werden nur erweitert, nie eingeschränkt. |
| L8 | **Zurückhaltung und ein Schreiber.** Keine Hooks, keine Änderung an der Konfiguration der Agenten-Werkzeuge außer den eigenen MCP-Einträgen auf Klick (ADR 0028). Nie schreiben zwei Prozesse in eine Session. |

## Anforderungen

- **A1** · muss · Der Kern startet ohne Fenster und bietet dabei den ganzen Katalog an · Quelle: Nutzer 24.12. (L1)
- **A2** · muss · Jede fachliche Fähigkeit der Oberfläche ist eine Operation des Katalogs; privat bleibt nur, was ein Fenster braucht (Menü, Dialog, Fokus, Zwischenablage) · Quelle: Nutzer 24.12. (L2)
- **A3** · muss · HTTP, CLI, MCP und Fenster rufen dieselben Handler hinter demselben Tor · Quelle: Nutzer 24.12. (L4)
- **A4** · muss · Die CLI kann, was die Electron-App kann; die App bringt die CLI mit · Quelle: Nutzer 24.12.
- **A5** · muss · Ein Agent findet die Operationen selbst (Katalog abfragbar, JSON Schema, Wirkung `read`/`navigate`/`write`, Stufe, Gründe) und bekommt strukturierte Ergebnisse · Quelle: Nutzer 24.12. (L3)
- **A6** · muss · Jede native Session läuft über die Harness-Laufzeit, gleich welcher Anbieter · Quelle: Nutzer 24.12. (L6)
- **A7** · muss · Die Harness-Laufzeit nimmt als Backend `claude -p`, `codex app-server` und Modelle über API-Schlüssel · Quelle: Nutzer 24.12.
- **A8** · muss · Terminal-Sessions bleiben uneingeschränkt; die Harness-Laufzeit greift nicht in sie ein · Quelle: Nutzer 24.12. (L7)
- **A9** · muss · Eine zentrale Session-Verwaltung führt jede Session jeder Art mit Identität, Zustand und Besitz · Quelle: Nutzer 24.12.
- **A10** · muss · Ein Kern-Plugin braucht keine `core`-Sonderrechte: Fachliches kommt über Operationen, Technisches über Host-Dienste · Quelle: Nutzer 24.12. (L5), ADR `0021-eine-plugin-api-fuer-kern-und-nutzer`
- **A11** · muss · Prompts senden, Sessions starten und Schreiben verlangen die Stufe `control`; ohne Kopplung ist der Kern nur über Loopback erreichbar · Quelle: Nutzer 24.12.
- **A12** · soll · Ein Nutzer kann vor dem Prompt, bei einer Freigabe und nach einem Turn eingreifen, ohne Hooks in den Werkzeugen · Quelle: Nutzer 24.12. („volle Kontrolle über seine Workflows“)
- **A13** · muss · Ein geklontes Projekt lässt sich ohne installiertes Minimap abfragen: Es bringt Werkzeuge mit, die die Datei-Operationen des Katalogs ausführen · Quelle: Nutzer 24.12.
- **A14** · muss · Eine Schicht im Kern führt alle Einstellungen: ein Format, ein Schreiber, Prüfung bei jedem Schreiben, ein Ereignis je Änderung · Quelle: Nutzer 24.12.
- **A15** · muss · Jedes Plugin, Kern wie Nutzer, übergibt seine Einstellungen als Definitionen; Seite, Suche, Prüfung und Speichern entstehen daraus · Quelle: Nutzer 24.12. (Vorbild Obsidian)
- **A16** · muss · Die Agent-Runtime führt mehrere Agenten. Ein Agent hat Identität, Profil und ein Mini-Brain (Behavior Tree); ein Big-Brain (LLM) ist anschließbar, ein Agent kann auch nur ein Mini-Brain haben · Quelle: Nutzer 24.12. (Leitbild; M2, M3, M6 der Minimap-Agenten)
- **A17** · muss · Jeder Lauf eines Agenten zum Modell geht durch den Harness: Er gibt der Session Werkzeuge und Rechte, überwacht sie, wertet sie aus, steuert sie und macht sie verfügbar, gleich mit welchem Backend · Quelle: Nutzer 24.12. (Leitbild; E25 bis E27)
- **A18** · soll · Ein Agent hat mehrere Sessions, ein eigenes Backlog, eine eigene Inbox und einen eigenen Ordner im Projekt, in dem er arbeitet · Quelle: Nutzer 24.12. (Leitbild; Einzelheiten offen, E32)
- **A19** · soll · Ein Agent schreibt Nachrichten an die Inbox des Nutzers, des Teams und anderer Agenten, startet eine direkte Session mit einem anderen Agenten und eigene Sub-Sessions · Quelle: Nutzer 24.12. (Leitbild; E30)
- **A20** · soll · Ein Agent arbeitet in mehreren Workflows und lässt sich auf Autopilot stellen · Quelle: Nutzer 24.12. (Leitbild; Einzelheiten offen, E32)
- **A21** · soll · Ein Agent schreibt eigene Werkzeuge für seine Arbeit; sie wirken erst nach Aktivierung durch den Nutzer · Quelle: Nutzer 24.12. (Leitbild; E29)
- **A22** · muss · Ein Agent kennt seine Umgebung und den Zustand von Minimap und steuert Minimap, nur über Katalog, Ereignisse und Tor · Quelle: Nutzer 24.12. (Leitbild; E31)

## Entscheidungen

| | Entscheidung | Stand | Löst ab |
|---|---|---|---|
| E1 | Die Harness-Laufzeit umschließt den Aufruf des Modells. Zwei Arten Backend: **Agent-Backend** (`claude -p`, `codex app-server`; die Schleife bleibt beim Hersteller) und **Modell-Backend** (API-Schlüssel, Ollama; Minimap führt die Schleife). | Nutzer, 24.12. | H1 und Ticket 04 aus `agent-harness`, M3 aus `minimap-agenten.md`, ADR `0019-ein-vertrag-fuer-agent-provider` (keine Schlüssel), ADR `0029-ollama-als-eigener-anbieter` (eigene Schleife nur für Ollama) |
| E2 | Der Kern bleibt im Hauptprozess von Electron und bekommt einen echten Einstieg ohne Fenster. Je Profil läuft genau ein Kern; CLI und HTTP verbinden sich mit ihm oder starten ihn. Kein Daemon. Ein Spike klärt den Kern unter reinem Node. | Nutzer, 24.12. | ADR `0030-minimap-ohne-fenster` („keine Verbindung von außen“) |
| E3 | Sessions, Terminal und Board werden feste Kern-Plugins (nicht abschaltbar, wie Git). | Nutzer, 24.12. | Q11 der Spec `erweiterungen` |
| E4 | HTTP lauscht ab Werk nur auf Loopback. LAN nur über die Kopplung von Remote Control. Prompts senden verlangt `control`. API-Schlüssel liegen im Schlüsselbund des Systems. | Nutzer, 24.12. | ADR `0024-ein-vertrag-ueber-jede-verbindung-kein-daemon` („kein TCP“, „Fernzugriff ist kein Ziel“) |
| E5 | Der Kern ist API-first; die Oberfläche der Electron-App ist nur ein Client; der Kern bietet HTTP, API, CLI und MCP. Dafür ein Katalog für alle Gesichter. | Nutzer, 24.12. | ADR `0034-agenten-api-nach-anwendungsfaellen` („der interne Vertrag bleibt privat“, „keine Operation schreibt in eine Session“) |
| E6 | Die CLI kann, was die Electron-App kann, und kommt mit der App. Minimap läuft ohne Fenster, ist API-first und Agent-first. | Nutzer, 24.12. | Nachtrag vom 20.12. zu ADR `0024` bleibt (die CLI geht durch das Tor, nicht durch den Router) |
| E7 | Eine zentrale Session-Verwaltung nach dem Vorbild von Herdr Core und Orca. | Nutzer, 24.12.; die Felder und Regeln im Abschnitt „Session-Kern“ sind Vorschlag | – |
| E8 | ACP wird ein weiteres Agent-Backend unter der Harness-Laufzeit (zuerst ein Spike), nicht der Vertrag des Ports. Minimap als ACP-Agent folgt später. | Nutzer, 24.12. | ADR `0020-agent-provider` (ACP nur als Adapterstrategie) bleibt |
| E9 | Ein von Minimap verwaltetes Projekt bringt die Werkzeuge mit, um es ohne installiertes Minimap abzufragen. | Nutzer, 24.12.; die Form im Abschnitt „Projekt-Kit“ ist Vorschlag | – |
| E10 | Einstellungen sind eine eigene Schicht des Kerns. Jedes Plugin übergibt seine Einstellungen deklarativ, nach dem Vorbild von Obsidian ab 1.13. | Nutzer, 24.12., auch: Definitionen als reine Daten; der übrige Schnitt im Abschnitt „Einstellungen“ ist Vorschlag | – |
| E11 | Das erste Inkrement ist „Kern ohne Fenster mit lokaler Tür“: Die CLI `minimap` erreicht einen Kern, der im Programm der App ohne Fenster läuft, und bekommt auf mindestens eine Operation `ok: true`. Nicht dabei: Session-Kern, Harness-Laufzeit, Einstellungen, HTTP, Node-Kern. | Nutzer, 24.12. (Grilling Q1) | – |
| E12 | Das Inkrement bekommt einen eigenen Pull Request; seine Tickets liegen im Bereich `agenten-zugriff`. Es baut auf PR #351 auf: Der PR startet von `main`, sobald #351 gemergt ist. PR 344 bleibt Dokumentation. | Nutzer, 24.12. (Q2, Q7) | – |
| E13 | Ohne Fenster lässt ein Befehl der CLI einen fremden Aufrufer zu: `minimap token create --folder <Ordner> [--level see\|control]` (Vorgabe `see`), dazu `minimap token list` und `minimap token revoke`, auf demselben Bestand wie das Fenster. Die Befehle laufen nur an einem interaktiven Terminal und verweigern, wenn in der Umgebung ein Token je Session liegt. Einen Weg ohne Terminal (Container, CI) gibt es im ersten Inkrement nicht. Grenze: kein Schutz gegen einen Prozess im selben Benutzerkonto. | Nutzer, 24.12. (Q3, Q11; mit Q14 in Kenntnis der Regel aus agenten-zugriff/15 bestätigt) | agenten-zugriff/15, Kriterium 4 („nie still aus der CLI“); der Name `minimap auth` aus Q3 der Spec `agenten-zugriff` |
| E14 | Ein Kern je Profil über die Einzelinstanz-Sperre der App. Läuft die App, verbindet sich die CLI mit ihr; läuft der Kern ohne Fenster und die App startet, öffnet derselbe Prozess das Fenster. `minimap autopilot` bleibt im ersten Inkrement, wie er ist (eigener Prozess, Sperre je Ordner, keine Tür). | Nutzer, 24.12. (Q4) | – |
| E15 | Der Kern unter Node wird später gebaut. Ins erste Inkrement kommen nur zwei Sicherungen: die Regel „`electron` nur in `adapters/electron`“ mit den heutigen Ausnahmen als Liste und der Lauf `kern` des Spikes als Prüfung in der CI. | Nutzer, 24.12. (Q5) | – |
| E16 | Die Antworten des Grillings gelten als G5 für den Umfang des ersten Inkrements. Die Prüfung des ganzen Plans (`review-plan`) läuft getrennt und hält die Tickets nicht auf. | Nutzer, 24.12. (Q6) | – |
| E17 | Den Kern ohne Fenster startet nur der ausdrückliche Befehl `minimap serve`, im Vordergrund, bis Strg+C oder `minimap stop`. Die übrigen Befehle starten nichts und antworten `app-not-running` mit dem Hinweis auf `minimap serve`. Kein Selbststart; „kein Daemon“ gilt weiter. | Nutzer, 24.12. (Q8) | ADR `0034-agenten-api-nach-anwendungsfaellen` und `src/main/app/minimap-cli.ts` („das Programm startet die App nie“), ergänzt |
| E18 | Ein mit `minimap serve` gestarteter Kern läuft weiter, wenn später ein Fenster geöffnet und wieder geschlossen wird. Eine normal gestartete App verhält sich wie heute. | Nutzer, 24.12. (Q9) | – |
| E19 | Das Inkrement bringt genau eine neue Operation, `core.status` (Version, API-Version, Fenster ja oder nein, Stufe des Aufrufers), Stufe `see`. Die `view.*`-Operationen antworten ohne Fenster mit einem geschlossenen Grund: mit dem bestehenden `no-window` für einen Aufrufer mit der Stufe, sonst wie heute mit `unreachable` (im Grilling hieß `no-window` irrtümlich „neu“; `src/shared/agent-api/operations/see-what-the-human-sees.ts` in PR #351 kennt ihn schon). Ohne Token bleibt es bei `no-caller`. Operationen auf Inhalte eines Ordners kommen in Schritt 5 der Reihenfolge. | Nutzer, 24.12. (Q10) | – |
| E20 | Das Inkrement prüft `minimap serve` in der CI unter Linux ohne Anzeige (ohne `xvfb`). Scheitert es an Electron, wird es ein benannter offener Punkt mit Befund und hält das Inkrement nicht auf. | Nutzer, 24.12. (Q12) | – |
| E21 | Ein neuer ADR „Kern ohne Fenster mit lokaler Tür“ ist das erste Ticket des Inkrements. Er ergänzt `0030-minimap-ohne-fenster` und `0034-agenten-api-nach-anwendungsfaellen` und hält fest, dass `0024-ein-vertrag-ueber-jede-verbindung-kein-daemon` („kein Daemon“) weiter gilt. Die übrigen ADRs der Zielarchitektur entstehen mit ihrem Inkrement. | Nutzer, 24.12. (Q13) | – |
| E22 | `--level` bei `minimap token create` legt neben dem Token eine Erteilung der Stufe im Register des Zugriffs an, die bis zum Ende des Kerns gilt. Nach einem Neustart des Kerns gilt das Token weiter, die Erteilung nicht; der Nutzer erteilt sie am Terminal neu. Das Rechtemodell (Stufe als Erteilung mit Frist) bleibt, wie es ist; eine dauerhaft am Token gespeicherte Stufe gibt es nicht. | Nutzer, 24.12. (Q15) | – |
| E23 | `minimap stop` beendet nichts, wenn eine Session läuft oder ein Fenster offen ist, und nennt den Grund. | Nutzer, 24.12. (Q16) | – |
| E24 | `minimap token create` verlangt ein interaktives Terminal nur für die Eingabe (stdin); die Ausgabe darf umgeleitet sein, `$(minimap token create …)` geht. | Nutzer, 24.12. (Q17) | – |

### Harness und Agenten (Runden 4 bis 7 des Grillings, Q18 bis Q54)

Diese Entscheidungen gehören nicht zum ersten Inkrement und haben kein Gate (E16 deckt sie nicht).

| | Entscheidung | Stand | Löst ab |
|---|---|---|---|
| E25 | Der Harness umschließt jeden Lauf zum Modell; wie tief er greift, hängt am Backend. Beim Modell-Backend (API-Schlüssel, Ollama) baut er den Prompt und führt die Schleife. Beim Agent-Backend läuft das unveränderte Programm des Herstellers (`claude -p`, `codex app-server`), und der Harness steuert, was dessen Vertrag hergibt: System-Prompt, Werkzeuge über den einen MCP-Server, Freigaben, Unterbrechen, Beobachten. Jedes Backend nennt seine Fähigkeiten; der Agent sieht eine Schnittstelle. Für Abos bleibt `claude -p`, bis die Bedingungen der Hersteller geklärt sind. | Nutzer, 24.12. (Q18) | bestätigt M3 der Minimap-Agenten; erweitert H1 aus `agent-harness` |
| E26 | Der Harness darf an festen Punkten eingreifen: vor dem Prompt, bei einer Freigabe, nach einem Turn und durch Unterbrechen mit neuer Nachricht. Er schreibt nie verdeckt um, was das Modell gesagt hat, und jeder Eingriff steht im Journal. Terminal-Sessions bleiben unberührt. Aus H2 und M4 gilt weiter: Grenzen nur enger, einen Stopp nur vorschlagen, das Mini-Brain erteilt keine Freigaben. | Nutzer, 24.12. (Q19) | aus H2 nur „greift nie in einen Turn ein“, nur für native Sessions |
| E27 | Agent-Runtime und Harness sind ein Modul mit zwei Ebenen. Die obere (Agent-Runtime) führt Agenten: Identität, Profil, Inbox, Backlog, Mini-Brain, Autopilot. Die untere (Harness, in diesem Plan „Harness-Laufzeit“) führt jeden einzelnen Lauf zum Modell. Das LLM hängt als Big-Brain an der unteren Ebene und ist für den Agenten ein Werkzeug. Auch Composer, Workflows und Autopilot starten ihre Läufe über die untere Ebene. | Nutzer, 24.12. (Q20) | M1 der Minimap-Agenten („Modul nur für Minimap-Agenten“) und „kein gemeinsamer Laufzeitkern“ aus `agent-harness` |
| E28 | „Läuft immer“ heißt: Jeder Lauf eines Agenten geht durch die Laufzeit, und sie lebt mit dem Kern (Fenster, Tray oder `minimap serve`). Sie startet nicht als Dienst mit dem System; „kein Daemon“ aus E17 gilt. | Nutzer, 24.12. (Q21) | – |
| E29 | Ein Werkzeug, das ein Agent schreibt, ist ein Vorschlag mit Diff. Der Nutzer aktiviert es je Revision auf diesem Rechner; es läuft mit Rechten wie eine Nutzer-Erweiterung. Das überträgt H3, M7 und M10 auf Werkzeuge. | Nutzer, 24.12. (Q22) | – |
| E30 | Sub-Sessions und direkte Sessions zwischen Agenten laufen als Operationen durch die Laufzeit, mit Stufe, Tiefengrenze und Kostenzähler. Jede Sub-Session ist ein Eintrag im Session-Kern mit ihrem Elternteil. Nie schreiben zwei Prozesse in dieselbe Session. | Nutzer, 24.12. (Q23) | – |
| E31 | Ein Agent kennt Umgebung und Zustand von Minimap über Operationen des Katalogs und über Ereignisse, und er steuert Minimap über dieselben Operationen mit erteilter Stufe. Einen Zugriff am Tor vorbei gibt es nicht. | Nutzer, 24.12. (Q24) | – |
| E32 | Das erste Inkrement bleibt, wie es ist. Agent-Runtime und Harness sind Schritt 4 der Reihenfolge. Tickets entstehen erst nach einem eigenen Grilling zu den Einzelheiten (Backlog, Arbeitsordner, Inbox, Autopilot je Agent). | Nutzer, 24.12. (Q25) | – |
| E33 | Minimap übernimmt Muster, keine Bibliothek. Aus TanStack AI: eine geordnete Kette von Eingriffspunkten um jeden Modell- und Werkzeugaufruf (Rechte, Budget, Schwärzen, Messen; das Mini-Brain kann vor dem Modellaufruf selbst antworten), Freigaben als gespeicherte Unterbrechung im Journal der Session, die einen Neustart überdauert, und ein Ereignisprotokoll für alle Backends. Aus dem Agent SDK: das Vokabular der Steuerung (System-Prompt setzen, Werkzeuge geben und nehmen, jeden Werkzeugaufruf entscheiden, Sub-Agenten als Daten). Die Eingriffspunkte sind Interzeptoren im Prozess von Minimap, keine Hooks in den Werkzeugen der Hersteller (L8, ADR 0028). | Nutzer, 24.12. (Q26) | – |
| E34 | Jeder Agent hat am Tor seine eigene Kennung, die `id` aus seinem Profil. Sessions ohne Agenten laufen weiter unter `minimap`; das wird die Kennung des mitgelieferten Agenten „Minimap“. Bestehende Erteilungen bleiben gültig. | Nutzer, 24.12. (Q27) | die eine Kennung `SESSION_AGENT_ID` für alle eigenen Sessions |
| E35 | Ein Agent handelt in genau einer Umgebung und liegt im Projekt. Nutzerweite Definitionen sind Vorlagen: Der Nutzer holt sie in ein Projekt, erst dort ist sie ein Agent. Der mitgelieferte Agent ist eine Vorlage, die in jeder Umgebung bereitsteht. | Nutzer, 24.12. (Q28) | aus M8 „nutzerweit unter den Nutzerdaten“ als Agent |
| E36 | Der Agent bekommt einen Ordner `.minimap/agents/<id>/`. Versioniert und teilbar: Profil, Baum, Gedächtnis, Werkzeuge. Lokal und von Git ausgenommen: Journal und Arbeitsdateien (`work/`). Änderungen am Projekt macht der Agent in einem Worktree, nicht in seinem Ordner. | Nutzer, 24.12. (Q29) | die einzelne Datei `.minimap/agents/<id>.md` |
| E37 | Das Backlog eines Agenten ist eine Sicht, kein zweiter Bestand: die ihm zugewiesenen Tickets des Boards und die angenommenen Aufträge aus seiner Inbox, in einer Reihenfolge. Die Zuweisung steht am Ticket. | Nutzer, 24.12. (Q30) | – |
| E38 | Es bleibt bei der einen Agent-Inbox. Nutzer, Agenten und später Teams sind Adressen (`human:owner`, `agent:<id>`, `team:<id>`). Ein Agent sendet über eine Operation des Katalogs; `allowed_targets` im Profil begrenzt die Empfänger. Team-Adressen kommen erst mit Teams. | Nutzer, 24.12. (Q31) | – |
| E39 | „Auf Autopilot“ ist ein Schalter je Agent und Umgebung, lokal je Rechner. An: Das Mini-Brain holt sich die nächste Arbeit aus seinem Backlog. Aus: Der Agent reagiert nur, wenn er angesprochen wird (`activation: addressed`). Der Autopilot je Ordner bleibt, bis die Agent-Runtime ihn tragen kann, und wird dann ein mitgelieferter Agent; PR #333 bleibt unberührt. | Nutzer, 24.12. (Q32) | – |
| E40 | Ein Schritt eines Workflows nennt einen Agenten als Ausführenden. Der Workflow besitzt Lauf und Journal, der Agent bringt Profil, Werkzeuge und Rechte mit. `max_concurrent_runs` begrenzt seine gleichzeitigen Läufe. | Nutzer, 24.12. (Q33) | – |
| E41 | Ein Agent hat einen Chat mit dem Nutzer, dazu Sub-Sessions und Läufe aus Workflows. Jede ist ein Eintrag im Session-Kern mit seiner Kennung und genau einem Schreiber. Im Chat läuft höchstens ein Gedanke; eine neue Nachricht wartet. | Nutzer, 24.12. (Q34) | – |
| E42 | Einen Eingriff entscheiden drei Quellen in fester Rangfolge: die Regeln des Harness (Grenzen, Schwärzen; gelten immer), der Nutzer (Unterbrechen, Freigeben; gewinnt immer), zuletzt das Mini-Brain, nur für Läufe des eigenen Agenten und nur: ohne Modell antworten, eine Nachricht vormerken, einen Stopp vorschlagen. | Nutzer, 24.12. (Q35) | – (M4 bleibt ganz) |
| E43 | Für fremde Aufrufer bleibt das Register mit Frist (E22). Für eigene Agenten trägt die Aktivierung auf diesem Rechner (M10) auch die Stufe: Das Profil nennt den Wunsch, der Nutzer gibt beim Aktivieren frei, wirksam ist die Schnittmenge; sie gilt für diese Revision bis zum Widerruf und überdauert einen Neustart des Kerns. | Nutzer, 24.12. (Q36) | – |
| E44 | Richtung: Das Weltbild eines Agenten entsteht aus Abfragen und Ereignissen (E31), und das ECS gibt ihm die Form: Tickets, Sessions, Agenten und Dateien sind Entitäten mit Komponenten; die Bedingungen des Mini-Brains lesen daraus. Zuerst kommen die `ecs.*`-Operationen in den Katalog (studio-ecs/33, 35), dann ein Spike: ein Agent, ein Takt, drei Tatsachen aus der Sicht. Bis der Spike trägt, bleibt es ein Vorschlag. | Nutzer, 24.12. (Q37), Richtung | – |
| E45 | Die Agent-Runtime führt nur Agenten. Menschen sind Akteure und Adressen in der Inbox, kein Eintrag der Runtime. Eine simulierte Persona ist ein Agent mit Persona-Profil. | Nutzer, 24.12. (Q38) | – |
| E46 | Schritt 4 entsteht in sechs Teilen, jeder für sich nutzbar: (1) Harness als Port über den heutigen Adaptern, Inbox, Autopilot und Review laufen darüber; (2) der mitgelieferte Agent „Minimap“ antwortet im Composer, mit eigener Kennung, Ordner, Takt und Journal; (3) Inbox-Adressen und Backlog als Sicht; (4) Autopilot als Schalter je Agent; (5) Sub-Sessions und Sessions zwischen Agenten; (6) Modell-Backend mit API-Schlüssel. Teil 6 hängt nur an Teil 1 und kann früher kommen. | Nutzer, 24.12. (Q39) | – |
| E47 | Die Zuweisung steht im Kopf des Tickets als Feld `agent: "<id>"`, wie `epic` und `studio`. Ein Ticket hat höchstens einen Agenten; das Board zeigt ihn als Wort. Ein Feld für Menschen kommt erst mit Teams. | Nutzer, 24.12. (Q40) | – |
| E48 | Minimap liest beide Formen des Profils, `.minimap/agents/<id>.md` und `.minimap/agents/<id>/profile.md`. Neue und angepasste Agenten entstehen als Ordner. Bestehende Dateien verschiebt Minimap nie von selbst. | Nutzer, 24.12. (Q41) | – |
| E49 | Die Tiefe von Sub-Sessions ist ab Werk 1; das Profil kann bis 3 erlauben. Kosten und Schritte einer Sub-Session zählen auf die Grenze des Elternlaufs. | Nutzer, 24.12. (Q42) | – |
| E50 | Eine direkte Session zwischen zwei Agenten ist ein Faden in der Inbox mit Wechsel der Züge, kein gemeinsames Terminal. Jeder Agent schreibt nur in seine eigene Session. Eine Zahl von Zügen begrenzt den Faden; danach geht das Ergebnis an den, der gefragt hat. | Nutzer, 24.12. (Q43) | – |
| E51 | Braucht ein Agent auf Autopilot eine Operation über seiner Stufe, landet eine Anfrage in der Inbox des Nutzers. Der Agent stellt diese Arbeit zurück und nimmt die nächste aus seinem Backlog; er wartet nicht und weicht nicht auf einen anderen Weg aus. | Nutzer, 24.12. (Q44) | – |
| E52 | Ein Agent darf für neue Werkzeuge auch Code schreiben, um sich seine Arbeit zu erleichtern oder zu ermöglichen. Vorgeschlagen war, dass ein Werkzeug nur Daten ist (eine Folge aus Operationen und Prompts) und Code nur über eine installierte Nutzer-Erweiterung kommt; der Nutzer hat das geändert. Wo der Code läuft, was er darf und wann er wirkt, regeln E55 bis E61. | Nutzer, 24.12. (Q45, geändert) | H3 „aus Projektdateien wird kein Code ausgeführt“, für Werkzeuge von Agenten |
| E53 | „Auswerten“ heißt: Je Lauf schreibt der Harness Ergebniswort, Dauer, Verbrauch und Kosten, Eingriffe und erreichte Grenzen ins Journal und als Ereignis. Eine Bewertung der Qualität durch ein Modell gehört nicht dazu; sie bleibt beim Bereich `harness-evaluation`. | Nutzer, 24.12. (Q46) | – |
| E54 | Im Glossar heißen die Ebenen „Agenten-Laufzeit“ (oben) und „Harness-Laufzeit“ (unten). Beide bleiben interne Begriffe (H7); die Oberfläche sagt „Agenten“ und „Sessions“. Dieser Plan schreibt für die obere Ebene noch „Agent-Runtime“. | Nutzer, 24.12. (Q47) | – |
| E55 | Ein Werkzeug mit Code ist untätig, bis der Nutzer es auf diesem Rechner aktiviert. Er sieht vorher den Diff; die Aktivierung gilt für genau diesen Inhalt, jede Änderung fragt erneut. Das gilt auch für Werkzeuge aus einem geklonten Projekt. | Nutzer, 24.12. (Q48) | – |
| E56 | Der Code läuft in einem eigenen Prozess je Aufruf, nie im Kern. Er bekommt den Arbeitsordner des Agenten als Verzeichnis und für alles, was Minimap betrifft, nur den Weg durch das Tor mit der Stufe des Aufrufers. Die Oberfläche sagt bei der Aktivierung als Wort, dass der Code mit den Rechten des Benutzerkontos läuft. Grenze: Der eigene Prozess schützt den Kern vor Abstürzen und Hängern, nicht vor böswilligem Code; davor schützt nur die Aktivierung. | Nutzer, 24.12. (Q49) | – |
| E57 | Ein Werkzeug ist ein JavaScript- oder TypeScript-Modul mit festem Einstieg (Name, Schema, Funktion); Minimap führt es mit der Laufzeit aus, die die App mitbringt. Andere Sprachen ruft ein Agent wie heute über die Shell seiner Session auf; sie werden kein Werkzeug der Laufzeit. | Nutzer, 24.12. (Q50) | – |
| E58 | Im ersten Schnitt keine Pakete von außen: nur die eingebauten Module der Laufzeit und die Schnittstelle von Minimap. | Nutzer, 24.12. (Q51) | – |
| E59 | Der Agent darf seinen Entwurf in der eigenen Session testen, über deren Shell und unter den Freigaben des Anbieters. Zum Werkzeug der Laufzeit, das ohne diese Session und in anderen Läufen bereitsteht, wird es erst mit der Aktivierung. | Nutzer, 24.12. (Q52) | – |
| E60 | Ein Werkzeug nutzt zuerst nur der Agent, der es geschrieben hat. Andere Agenten bekommen es über den Weg in den Katalog, den agentenwerkzeuge/02 klärt. | Nutzer, 24.12. (Q53) | – |
| E61 | Ein Agent auf Autopilot darf ein Werkzeug schreiben und vorschlagen; der Vorschlag landet in der Inbox des Nutzers, und der Agent arbeitet ohne das Werkzeug weiter. In Betrieb nimmt er es nie selbst. | Nutzer, 24.12. (Q54) | – |

## Schichten

```mermaid
flowchart TB
  subgraph clients["Clients"]
    ui["Electron-Fenster"]
    cli["CLI minimap"]
    agents["KI-Agenten"]
    remote["Remote Control, Web"]
    userplugins["Nutzer-Plugins"]
  end
  subgraph faces["Gesichter"]
    ipc["Fenster-IPC"]
    door["Lokale Tür"]
    mcp["MCP"]
    http["HTTP und Ereignisstrom"]
    pluginapi["Plugin-API"]
  end
  subgraph kernel["Kern, ein Prozess je Profil, läuft ohne Fenster"]
    gate["Tor: Aufrufer, Stufe, Eingabe"]
    catalog["Operationskatalog"]
    events["Ereignisstrom mit Journal"]
    sessions["Session-Kern"]
    settings["Einstellungen"]
    host["Plugin-Host und Host-Dienste"]
  end
  subgraph plugins["Kern-Plugins"]
    harness["Harness-Laufzeit"]
    terminal["Terminal"]
    board["Board"]
    git["Git"]
    more["Autopilot, Inbox, Studio …"]
  end
  subgraph backends["Backends"]
    agentbackend["Agent-Backend: claude -p, codex app-server"]
    modelbackend["Modell-Backend: API-Schlüssel, Ollama"]
    pty["PTY: Anbieter-CLI, Shell"]
  end
  ui --> ipc
  cli --> door
  agents --> mcp
  remote --> http
  userplugins --> pluginapi
  ipc --> gate
  door --> gate
  mcp --> gate
  http --> gate
  pluginapi --> gate
  gate --> catalog
  catalog --> plugins
  plugins --> events
  harness --> sessions
  terminal --> sessions
  harness --> agentbackend
  harness --> modelbackend
  terminal --> pty
  plugins -->|"Definitionen"| settings
```

| Schicht | Inhalt | Regel |
|---|---|---|
| Kern | Router und Verbindungen, Katalog und Tor, Ereignisstrom mit Journal, Session-Kern, Einstellungen, Plugin-Host, Host-Dienste, Profilspeicher, Ports | Kennt kein Feature. Importiert kein Plugin. Der Session-Kern führt Einträge, Besitz und Ereignisse; wie eine Session arbeitet, wissen die Plugins Harness und Terminal (E3). |
| Kern-Plugins | Harness mit nativen Sessions, Terminal, Board, Git, Anbieter, Autopilot, Inbox, Studio, … | Tragen Operationen, Ereignisse, Fähigkeiten und Plätze der Oberfläche bei. Fest oder abschaltbar. |
| Gesichter | Fenster-IPC, lokale Tür, MCP, HTTP mit Ereignisstrom, Plugin-API | Erzeugt aus dem Katalog. Kein Gesicht hat eigene Handler. |
| Clients | Electron-Fenster, CLI, Agenten, Remote Control, Nutzer-Plugins | Gleichwertig. Keiner hat einen Weg am Tor vorbei. |

## Operationskatalog und Tor

- Grundlage ist `AGENT_OPERATIONS` (`src/shared/agent-api/`) mit `defineOperation` und dem Tor `src/main/agent-api/gate.ts`. Der Katalog heißt künftig nicht mehr „Agenten-API“, sondern ist die API von Minimap.
- Plugins tragen Operationen in `definePlugin` bei, wie heute Ereignisse (agenten-zugriff/24 aus PR #351).
- Eine Operation nennt Kennung `<bereich>.<verb>`, Ein- und Ausgabe als Valibot-Schema, eigene Gründe, Stufe, Wirkung und ob sie ein Fenster braucht.
- **Zwei Arten von Operationen:** Aufruf mit Ergebnis und **Strom** (Ausgabe eines Terminals, Zeitleiste einer Session, Wächter). Ströme fehlen heute im Katalog; ohne sie ersetzt er weder `terminal.*` noch die `core`-Sonderrechte.
- **Der Vertrag des Fensters** (`src/shared/contract/`) bleibt für das, was nur ein Fenster kann (Menü, Dialog, Fokus, Zwischenablage). Fachliche Einträge wandern Bereich für Bereich in den Katalog; das Fenster ruft sie dann über dasselbe Tor.
- **Der schwere Teil des Umzugs:** Auf `origin/main` nennen 22 von 102 Routendateien `WindowConnection`. Darunter sind Terminals und Sessions (`docs/architecture.md`, „Absender einer Route“); ihre Handler setzen heute ein Fenster voraus. Für `sessions.*` müssen sie zuerst von der Verbindung auf den Session-Kern umgestellt werden. Welche der 22 privat bleiben, ist nicht gezählt (Abschnitt „Offen“).
- **Umgezogene Operationen sind zuerst `experimental`.** So wird nicht jede Änderung der Oberfläche ein öffentliches Versprechen; `stable` wird eine Operation einzeln.
- **Agent zuerst (A5):** `catalog.list` und `catalog.describe` als Operationen, JSON Schema aus den Valibot-Schemas, Ergebnis immer in der Hülle `{ apiVersion, ok, result | reason }`, schreibende Operationen mit Vorschau, wo es eine gibt (Diff vor dem Schreiben).

## Ein Tor, ein Rechtemodell

| Gesicht | Transport | Wer |
|---|---|---|
| Fenster-IPC | `ipcMain` | das Fenster der App |
| Lokale Tür | Pipe oder Socket, nur für den Nutzer | CLI, MCP über stdio |
| MCP | stdio über die Tür, HTTP auf Loopback | Agenten |
| HTTP mit Ereignisstrom | Loopback; LAN nur nach Kopplung | Remote Control, Web, Skripte |
| Plugin-API | MessagePort zum Erweiterungs-Host, Kanal im Prozess | Plugins |

- Ein Token je Session (ADR `0047`), ein Token je Client, ein Gerätetoken je gekoppeltem Gerät. Alle enden im selben Register der Zugriffe.
- Stufen wie heute `view`, `see`, `control`; Prompts senden, Sessions starten und Schreiben verlangen `control` (A11).
- **Zwei Lücken, die A4 und A11 zusammen öffnen, beide offen:**
  - *Wer erteilt `control`, wenn kein Fenster offen ist?* Heute beantwortet der Nutzer eine Anfrage auf einer Karte im Fenster (`src/main/agent-api/access-register.ts`); vorab erteilt wird nur in den Einstellungen (`agentApiAccess`).
  - *Wie unterscheidet das Tor die CLI des Besitzers von der CLI eines Agenten?* In einer Terminal-Session läuft der Agent unter demselben Konto und kann die Variable mit seinem Token weglassen. Herdr Core vertraut jedem Prozess desselben Kontos; Minimap hat bisher Tokens je Aufrufer.
- Remote Control wird ein Gesicht des Katalogs statt eigener Pfade (`/sessions`, `/chat`, `/prompt`, `/action`).
- Die Operationen der MCP-Server `extensions`, `inbox`, `interactions`, `studio`, `work-contexts` gehen im Server `minimap` auf (ADR `0047`, erweitert).

## Plugin-Modell

Die 122 `core`-Sonderrechte zerfallen in zwei Klassen:

| Klasse | Beispiele aus der Erlaubnisliste | Ziel |
|---|---|---|
| Fachdienste | `sessions`, `nativeSessions`, `terminals`, `board`, `git`, `worktrees`, `autopilot`, `workflows`, `providers`, `prompts`, `workContexts` | Operationen des besitzenden Plugins, aufgerufen über den Katalog |
| Technik | `files`, `appFiles`, `watcher`, `log`, `platform`, `system`, `pty`, `settings`, `scopes`, `registry`, `ports.*` | Host-Dienste: ein kleiner, typisierter Satz, den das Plugin in seinen Daten anfordert und der Host gewährt |

- Kern- und Nutzer-Plugin bekommen dieselben beiden Dinge. Ein Kern-Plugin läuft im Kernprozess und ist vertraut; ein Nutzer-Plugin läuft im Erweiterungs-Host und bekommt nur, was der Nutzer freigibt.
- Ein neues Kern-Plugin soll einen Ordner brauchen, nicht drei Teile und vier Listeneinträge.
- Einzweck-Plätze der Oberfläche (`studioFrame`, `openQuestion`, `askAutopilotQuestion`) werden zu Fähigkeiten oder Operationen.
- Die Abhängigkeit des Plugin-Hosts von `workflows` (Interzeptoren) ist das eine Feature im Kern; die Interzeptoren werden ein Dienst des Hosts.

## Einstellungen

Eine Schicht im Kern führt alle Einstellungen: was es gibt, was gilt, wer ändern darf, wo es liegt. Jedes Plugin übergibt seine Einstellungen als Definitionen; der Kern prüft, speichert, meldet Änderungen, und das Fenster zeichnet die Seite daraus (E10). Der Schnitt unten ist Vorschlag.

**Heute** (`origin/main`):

- Kern-Plugins deklarieren Valibot-Schemas (`definePlugin({ settings })`), Nutzer-Plugins Daten in `extension.json` mit vier Arten (`boolean`, `number`, `string`, `choice`). Zwei Formate, zwei Ablagen, zwei Namensräume; nur zwei Kern-Plugins deklarieren überhaupt etwas.
- Die Seite ist fest verdrahtet (`SETTINGS_GROUPS` in `src/renderer/src/settings/settings-sections.ts`), ihr Suchindex von Hand gepflegt (`setting-entries.ts`). Felder aus Definitionen gibt es nur unter „Erweiterungen“.
- Der Hauptprozess prüft den Wert einer Nutzer-Erweiterung nicht gegen ihr Manifest; eine Änderung meldet kein Ereignis. Darum halten drei Kern-Plugins das Sonderrecht `core.settings`.
- `settings.set` meldet einen Schreibfehler nicht zurück. `settings.json` mischt Vorlieben mit Zustand der Oberfläche (`sidebarWidth`, `markdownPositions`). Daneben liegen über 15 weitere Dateien mit Einstellungen oder Zustand im Profil.
- Außerhalb des Fensters ist keine Einstellung erreichbar. Einen allgemeinen Port für Geheimnisse gibt es nicht; `ollamaMcpServers[].env` steht im Klartext in `settings.json`.

**Vorbild: Obsidian ab 1.13.** Ein Plugin beschreibt seine Einstellungen, statt die Seite zu zeichnen (`getSettingDefinitions()`); die App zeichnet, bindet über einen Schlüssel an den Wert, speichert, prüft und nimmt jede Definition in die Suche auf.

| Aus Obsidian | In Minimap |
|---|---|
| Definition statt Zeichencode; Bindung über `key` | Übernommen. Eine Definition hat Schlüssel, Art, Vorgabe, Grenzen, Titel und Suchwörter aus dem Textkatalog. |
| Arten: Schalter, Text, mehrzeiliger Text, Zahl, Regler, Auswahl, Datei, Ordner, Farbe | Übernommen, dazu `secret`. Heute gibt es vier. |
| Gruppen, Listen (hinzufügen, sortieren, löschen), Unterseiten | Übernommen. Gruppen und Unterseiten passen zur zweistufigen Gliederung aus `app-rahmen/specs/einstellungen-neu.md`. |
| Speichern bei jeder Änderung | Übernommen; „überall sofort speichern“ ist dort schon entschieden. |
| Suche über alle Definitionen | Übernommen. Der Index entsteht aus den Definitionen, nicht von Hand. |
| Ausweg: eine selbst gezeichnete Zeile oder Seite | Bleibt als Platz `settingsSection`. Was dort steht, speichert über dieselbe Schicht; die Suche findet nur den Titel. |
| Definitionen enthalten Funktionen (`validate`, `visible`, `disabled`) | **Anders: reine Daten.** CLI, MCP und HTTP müssen sie ohne Fenster lesen, Nutzer-Plugins liefern sie in `extension.json`. Grenzen stehen als Felder, Bedingungen als Ausdruck über andere Schlüssel (`when: { key, equals }`). |
| Prüfung im Fenster | **Anders: im Kern**, bei jedem Schreiben aus jeder Tür. |
| Kein `onChange` je Zeile; die App speichert selbst | Übernommen, und dazu `settings.watch` mit einem Ereignis je Änderung, weil auch CLI und Agenten schreiben. |
| Bindung an die Einstellungen des einen Plugins; eine Geltung nennen die gelesenen Seiten nicht | **Dazu:** Geltung je Definition, siehe unten. |
| Beschreibung unter jeder Zeile | **Anders:** Das Fenster zeigt keine Hinweissätze (Entscheidung 8 in `einstellungen-neu.md`). Eine Beschreibung dient nur `settings.describe` und der Suche. |

**Regeln der Schicht:**

- **Ein Format für alle.** Kern, Kern-Plugin und Nutzer-Plugin deklarieren dieselbe Definition; der Typ des Werts und sein Schema leiten sich daraus ab, nicht umgekehrt.
- **Schlüssel gehören ihrem Besitzer:** `<plugin>.<schlüssel>`, der Kern unter eigenem Namen. Kein Plugin liest oder schreibt die Schlüssel eines anderen.
- **Geltung je Definition:** entweder `profile` (alle Ordner) oder `environment` (dieser Ordner), nie beides. So hat jeder Wert genau eine Ablage. Die Seite nennt die Geltung als Wort (Entscheidung 2 in `einstellungen-neu.md`).
- **Ein Schreiber, ein Port.** Nur die Schicht schreibt; Dateinamen und Fassungen kennt nur der Adapter. Eine Einstellung hat genau eine Ablage (ADR `0038`).
- **Ergebnis statt Stille.** Schreiben antwortet mit Wert oder Grund (`unknown-key`, `invalid`, `not-allowed`, `failed`).
- **Geheimnisse** sind eine Art der Definition. Der Wert liegt im Schlüsselbund des Systems hinter einem Port; die Datei hält nur den Verweis, Lesen antwortet mit „gesetzt“ oder „nicht gesetzt“. Hier liegen die API-Schlüssel aus E4.
- **Einstellung ist, was der Nutzer entscheidet und eine Vorgabe hat.** Zustand der Oberfläche (Breiten, Positionen) und Bestände, die der Nutzer schreibt (Prompts, Workflows, Konten), gehören nicht in die Schicht.
- **Entfernen ohne Rest:** Die Definitionen eines abgeschalteten Plugins verschwinden von Seite und Suche; seine Werte bleiben liegen.

**Zugang:**

| Wer | Weg |
|---|---|
| Plugin, Kern wie Nutzer | Host-Dienst `settings` mit `get`, `set`, `watch` für die eigenen Schlüssel; ersetzt das Sonderrecht `core.settings` |
| Fenster | zeichnet die Seite aus `settings.list` und schreibt über `settings.set` |
| CLI, MCP, HTTP | Operationen `settings.list`, `settings.describe`, `settings.get`, `settings.set`, `settings.watch`; Lesen ab Stufe `see`, Schreiben mit `control` |
| Projekt-Kit | liest die Werte mit Geltung `environment`, soweit sie im Projektordner liegen |

**Offen:** ob eine Vorgabe für alle Ordner je Ordner überschrieben werden darf (das wären zwei Ablagen für einen Wert und widerspräche ADR `0038`); welche der über 15 Dateien Einstellungen sind und welche Bestand oder Zustand; ob eine dritte Geltung „Projekt, mit dem Team geteilt“ (im Repository) dazukommt; ob Bedingungen als Daten für die heutigen Sonderfälle reichen; der Umzug der Schlüssel ohne Namensraum.

## Session-Kern

Ein Register im Kern führt jede Session jeder Art (nativ, Terminal-Session, Shell) mit einem Eintrag, einer Kennung und einer Regel für den Besitz (A9). Vorbilder, untersucht am 24. Dezember 2026: `herdrdev/herdr-core` (eine Laufzeit ohne Oberfläche, die Desktop-App ist ihr Client) und `stablyai/orca` (eine Laufzeit hinter einem RPC-Protokoll, in Electron oder ohne Fenster). Die früheren Notizen in `research/kern-und-client/zusammenfassung.md` und ADR `0024` beschreiben herdr 1, eine andere Codebasis.

**Heute:** Zentral sind nur die Schreibreservierungen (eine Instanz `createSessionOwnership`, `src/main/app/provider-registry.ts`), der Zugang zu Terminals (`nextAccess`) und die Ereignisse `session.*`. Daneben stehen mindestens sieben Ablagen ohne gemeinsamen Eintrag: der Zustand von `SessionAccess`, das Register der nativen Gespräche mit `NativeHistory`, die Liste des Anbieters, `direct-aliases.ts`, die Datei der automatischen Sessions, Herkunft und „gestartet aus“, die Verknüpfungen der Arbeitsstände. Die Kennung hängt von der Art ab (ID des Anbieters, die sich nach `/clear` ändert; Minimap-ID über den Alias; Nummer der Shell).

**Der Eintrag**

```ts
SessionRecord {
  id            // Minimap-Kennung, stabil für jede Art
  kind: 'native' | 'terminal' | 'shell'
  backend: { provider, account, handles: ProviderId[], terminalId? }
  place: { environment, cwd, worktree? }
  origin: { startedFrom?, automatic?, parent? }
  title, createdAt, updatedAt, seq
  holder: 'core' | 'external'       // external: der Hintergrunddienst von Claude Code hält die Session
  lifecycle: 'starting' | 'live' | 'detached' | 'ended' | 'lost' | 'unreconciled'   // mit Grund aus geschlossener Menge
  activity: 'running' | 'needs-you' | 'free' | 'unknown'   // mit Quelle: harness | provider-poll
  writer: { fence, by } | null
  observers: ConnectionId[]
}
```

**Regeln**

- **Drei getrennte Felder** für Lebenszyklus, Aktivität und Besitz (Muster beider Vorbilder). „Nicht feststellbar“ wird nie zu „beendet“: Dafür gibt es `unreconciled` und `unknown`.
- **Ein Schreiber mit Zaun.** Je Session höchstens eine Schreibreservierung, vergeben nur vom Register. Jede Vergabe erhöht `fence`; ein Aufruf mit altem Zaun wird abgelehnt (Muster Orca; heute das Generationssymbol in `SessionOwnership`, künftig ein sichtbares Feld). `nextAccess` bleibt der Schiedsrichter im Weg der Terminals.
- **Beobachter tippen nicht und ändern keine Größe** (Muster herdr-core: ein Anführer je Terminal).
- **Die Kette der Anbieter-Kennungen** (`handles`) ersetzt Aliasindex und `clearedFrom`.
- **Ereignisse:** Momentaufnahme mit `seq`, danach Änderungen; wer zu weit zurückliegt, bekommt `missed` und eine neue Momentaufnahme (passt zu ADR `0027-ereignisse-als-typisierter-strom-mit-journal`).
- **Programmatisches Senden weicht dem Menschen:** `send` in ein Terminal wartet, solange dort ein ungesendeter Entwurf steht (Muster herdr-core; heute prüft `deliver-prompt.ts` den Bildschirm).

**Operationen**, als Einträge des Katalogs:

| Für alle Gesichter | Nur das Fenster, bis ein ADR es ändert |
|---|---|
| `sessions.list` (mit Cursor und Filtern), `get`, `watch`, `start`, `send`, `interrupt`, `end`, `rename`, `read` (Text des Bildschirms oder der Zeitleiste) | `attach`, `observe` (Byteströme eines Terminals; ADR `0024`, Q5) |
| Nur native Sessions: `sessions.timeline` (Strom mit Wiedergabe), `answer` (Freigaben), `steer`; je Backend nach Fähigkeit `fork`, `archive`, `compact`, `revert` | |

**Naht für den Umbau:** `src/main/providers/ownership.ts` und `src/main/sessions/session-events.ts` werden das Register. `createTerminals` und die nativen Sessions werden Backends, die an es melden. Aliasindex, automatische Sessions und „gestartet aus“ werden Felder des Eintrags.

**Nicht übernommen**

- Verwaltete Hooks und Regeldateien für den Bildschirm je Agent (Orca): verletzen L8 und sind brüchig.
- Ein abgelöster Terminal-Daemon (Orca): Dessen eigene Dokumentation zählt 23 Fehler bei der Übergabe. E2 bleibt.
- Vertrauen ohne Token unter demselben Konto (herdr-core): Minimap hat Tokens.

**Der Pro-Modus bleibt unberührt:** Das Register zeichnet Terminal-Sessions auf und regelt den Besitz; es greift nicht in sie ein.

## Harness-Laufzeit

```mermaid
flowchart LR
  user["Nutzer"] --> composer["Composer"]
  composer -->|"PromptInput"| send["Operation sessions.send"]
  send --> harness["Harness-Laufzeit"]
  harness --> agentbackend["Agent-Backend"]
  harness --> modelbackend["Modell-Backend"]
  agentbackend --> llm["Modell"]
  modelbackend --> llm
```

Die Harness-Laufzeit ist der eine Port, den jede native Session kreuzt. Ihr gehören:

- die Session im Session-Kern (Identität, Zustand, ein Schreiber),
- die Zeitleiste als `nativeEvent` (`src/shared/sessions/native-session.ts`),
- der Aufbau der Eingabe (`PromptInput`, Kodierer aus `src/shared/prompts/encode/`),
- das Werkzeugregister (`src/main/local-agent/registry.ts`) und die MCP-Server, die eine Session bekommt,
- Freigaben und Berechtigungsprofile,
- Grenzen (Schritte, Zeit, Kosten) und das Maskieren von Geheimnissen (aus PR #115),
- die Eingriffspunkte vor dem Prompt, bei der Freigabe und nach dem Turn (A12), umgesetzt als Interzeptoren von Minimap.

| | Agent-Backend | Modell-Backend |
|---|---|---|
| Beispiele | `claude -p` je Turn, `codex app-server` | Anthropic, OpenAI, Gemini über API-Schlüssel; Ollama über HTTP |
| Schleife | beim Hersteller | bei Minimap (`runLoop`, verallgemeinert von `OllamaApi` auf einen Port `ModelApi`) |
| Modellkontext | beim Hersteller | bei Minimap |
| Werkzeuge | führt das Werkzeug des Herstellers aus; Minimap beantwortet Freigaben und gibt eigene Werkzeuge als MCP-Server mit | führt Minimap aus |
| Anmeldung | Abo oder Konto des Herstellers, unverändert | Schlüssel aus dem Schlüsselbund |

**Grenze beim Agent-Backend:** Minimap kontrolliert, was um die Schleife liegt, nicht ihr Inneres. Ein Wechsel des Backends mitten im Gespräch bleibt eine neue, verknüpfte Session (ADR `0020-agent-provider`).

**Bedingungen der Hersteller:** Die Agent-SDK-Dokumentation von Anthropic erlaubt Dritten ohne Genehmigung nicht, die Anmeldung von claude.ai oder deren Limits im eigenen Produkt anzubieten. Der Weg über das unveränderte Programm `claude -p` ist dort nicht geregelt. Die Dokumentation des App-Servers von Codex lässt lokalen und quelloffenen Apps die Anmeldung über den App-Server und schließt sie für kommerzielle oder gehostete Dienste aus; empfohlen ist „Sign in with ChatGPT“. Ob Minimap damit auf beiden Wegen gedeckt ist, entscheidet der Nutzer vor einer Veröffentlichung (Ticket). Nachtrag 24. Dezember: Das Agent SDK startet laut seiner Dokumentation selbst das Programm Claude Code als Unterprozess und meldet sich mit API-Schlüssel oder über einen Cloud-Anbieter an ([Überblick](https://code.claude.com/docs/en/agent-sdk/overview.md), gelesen am 24. Dezember 2026). Für Abos bleibt deshalb `claude -p` (E25); ob das SDK mit einem Abo in Minimap erlaubt wäre, ist offen.

### Wege zum Modell

| Weg | Heute | Ziel |
|---|---|---|
| Native Session aus dem Composer | `native.start` → `NativeAgentProvider` | Harness |
| Inbox, Autopilot, Review | `AgentTurns` | Harness, als Session mit einem Turn |
| Antworten der Interaktionsseiten (PR #343) | `InteractionReach`, heute `NO_REACH` | Harness, über `sessions.send` |
| Remote Control | eigener Pfad `/prompt` | Harness, über `sessions.send` |
| Terminal-Session: Startprompt, Einfügen in die PTY | `deliver-prompt.ts` | bleibt, Pro-Modus |
| Tippen im Terminal | PTY | bleibt |

## Agent-Runtime und Harness

Entschieden am 24. Dezember 2026 in Runde 4 des Grillings (E25 bis E33). Der Abschnitt „Harness-Laufzeit“ darüber beschreibt die untere Ebene; dieser Abschnitt setzt die obere darauf. Die Einzelheiten der oberen Ebene hat Runde 5 geklärt (E34 bis E45); Tickets gibt es noch keine. Vorarbeit, nichts davon gebaut: [Minimap-Agenten M1 bis M11](../../agents-actors-and-personas/specs/minimap-agenten.md) und [Agent Harness H1 bis H8](../../agent-harness/spec.md).

```mermaid
flowchart TB
  trig["Auslöser: Composer, Workflow, Autopilot, Inbox, Ereignis"] --> runtime
  subgraph runtime["Agent-Runtime: führt Agenten"]
    agent["Agent: Profil, Mini-Brain, Journal"]
  end
  runtime -->|"Lauf"| harness["Harness: führt jeden Lauf zum Modell"]
  harness --> agentbackend["Agent-Backend"]
  harness --> modelbackend["Modell-Backend"]
  agentbackend --> llm["Modell (Big-Brain)"]
  modelbackend --> llm
  runtime -->|"Operationen"| gate["Tor und Operationskatalog"]
```

| Ebene | Führt | Kennt |
|---|---|---|
| Agent-Runtime (oben) | Agenten: Identität, Profil, Mini-Brain, Journal; dazu Inbox, Backlog und Autopilot je Agent (Einzelheiten offen) | Ereignisse, Katalog und Tor; den Harness als Weg zum Modell |
| Harness (unten) | jeden einzelnen Lauf zum Modell: Eingabe, Werkzeuge, Freigaben, Grenzen, Zeitleiste, Eingriffspunkte | die Backends und ihre Fähigkeiten |

Ein Lauf ohne Agenten (eine native Session aus dem Composer, ein Schritt eines Workflows) nutzt nur die untere Ebene.

### Leitbild des Nutzers (24. Dezember 2026)

| Aussage | Stand |
|---|---|
| Der Agent Harness ist die Agent Runtime und läuft immer | E27 (ein Modul, zwei Ebenen), E28 (lebt mit dem Kern, kein Dienst) |
| Vorbild sind das Agent SDK und TanStack AI | E33 (Muster, keine Bibliothek) |
| Der Harness legt sich immer um den Aufruf des Modells und lenkt die Session | E25, E26 |
| Der Harness promptet das Modell zuletzt | E25: gilt beim Modell-Backend. Beim Agent-Backend promptet das Programm des Herstellers; der Harness liefert Eingabe und, soweit der Vertrag ihn annimmt, den System-Prompt |
| Abo oder API-Schlüssel ist für den Anwendungsfall gleich | E25: für den Agenten ja, für die Tiefe der Kontrolle nein |
| Je stärker das Modell, desto besser | keine Entscheidung; deckt sich mit der Leitidee aus `agent-harness` (starken Modellen wenig vorgeben) |
| Der Harness gibt Sessions Werkzeuge und Rechte, überwacht sie, wertet sie aus, steuert sie und macht sie verfügbar | A17; Harness-Laufzeit und Session-Kern (E7) |
| Die Runtime überwacht und führt mehrere Agenten; das LLM ist für den Agenten ein Werkzeug | E27 |
| Ein Agent unterliegt den Regeln des Harness | E26, E31 |
| Ein Agent hat ein Mini-Brain als Behavior Tree und ein Big-Brain für ein LLM; er kann auch nur ein Mini-Brain haben; beides kennt der Harness | M2, M3, M6; E27 |
| Ein Agent hat ein eigenes Profil | M8; E36 (Ordner `.minimap/agents/<id>/`) |
| Ein Agent lebt in der Umgebung des Ordners | E35 (genau eine Umgebung; nutzerweite Definitionen sind Vorlagen) |
| Ein Agent kann mehrere Sessions haben | M5; E41 |
| Ein Agent hat ein eigenes Backlog, eine eigene Inbox und einen eigenen Ordner im Projekt | E37 (Backlog als Sicht), E38 (eine Inbox, Adressen), E36 (Ordner) |
| Ein Agent arbeitet in mehreren Workflows und lässt sich auf Autopilot stellen | E40, E39 |
| Ein Agent schreibt an die Inbox des Nutzers, des Teams und anderer Agenten | E38; Team-Adressen erst mit Teams |
| Ein Agent startet eine direkte Session mit einem anderen Agenten und eigene Sub-Sessions | E30 |
| Ein Agent schreibt eigene Werkzeuge | E29, E52 (auch Code), E55 bis E61 (Aktivierung, eigener Prozess, Laufzeit, Grenzen) |
| Ein Agent kennt seine Umgebung durch das ECS und den Zustand von Minimap, und er steuert Minimap | E31 (über Katalog, Ereignisse und Tor); E44 (Richtung: das ECS gibt dem Weltbild die Form; heute ist es keine Sicht auf die Umgebung, der Spike steht aus); Stufe über E43 |

### Begriffe und Ist-Stand

Übernommen aus der Session „Minimap, ECS, Agents und Actors“ vom 23. Dezember 2026 (Erklärseite [Minimap, ECS, Agents, Actors](https://claude.ai/artifact/XoZv71ofPjLo9Ef5PNzYNA), Stand `main` `9abe6c218`). Die mit „geprüft“ markierten Befunde sind am 24. Dezember am Code dieses Branches nachgesehen, die übrigen stammen von dort.

| Wort | Bedeutung |
|---|---|
| Agent | adressierbarer Beteiligter mit stabiler Identität; nicht dasselbe wie eine Session, die ein einzelnes Gespräch ist |
| Akteur | Oberbegriff aus dem Produktstudio: ein Beteiligter mit Identität, der in einem System eine Rolle einnimmt (Mensch, Agent, System, Maschine). Jeder Agent, der an einer Aufgabe mitarbeitet, ist ein Akteur; nicht jeder Akteur ist ein Agent. Mit dem Actor-Modell (Akka, Erlang) hat das Wort nichts zu tun |
| ECS | Entität ist eine Identität (Umgebung, Typ, ID, dazu eine Revision), Komponente sind Daten mit Schema, System ist eine Regel darüber. Es gibt keine zentrale Welt und keinen laufenden Takt; Regeln werden aufgerufen, wenn sie gebraucht werden. Eine Registrierung vergibt nie ein Recht (ADR `0041`) |

Was das für die Agent-Runtime heißt:

- **Eine Kennung für alle eigenen Sessions (geprüft):** Jede Session, die Minimap mit einem Token startet, gilt am Tor als der Agent `minimap` (`SESSION_AGENT_ID` in `src/shared/agent-api/caller-tokens.ts`, laut Kommentar „bis es eigene Minimap-Agenten gibt“). Ein erteilter Zugriff gilt deshalb in allen diesen Sessions derselben Umgebung. Nach E34 bekommt jeder Agent eine eigene Kennung am Tor; der Aufrufer trägt das Feld `agentId` schon, und `minimapAgentCaller` in `src/main/agent-api/callers.ts` ist für das Mini-Brain vorbereitet.
- **ECS am Tor vorbei (geprüft):** `minimap ecs …` ruft `ecsCli` aus `src/shared/studio/ecs-operations.ts` direkt, ohne Tor; laut der Session gilt dasselbe für die `ecs_*`-Werkzeuge am MCP-Server `studio`. Sie lesen nur mitgelieferte Definitionen und übergebene Werte. Die Aufnahme in den Katalog planen studio-ecs/33 und 35; nach E31 ist das der Weg, auf dem ein Agent das ECS kennt.
- **Gemeinsame Sicht nur in Tests (geprüft):** `createEcsProjection` (`src/main/studio/ecs-projection.ts`) hat außer seinem Test keinen Aufrufer. Eine Sicht auf Tickets, Flows und Prüfungen als ECS gibt es im Produkt nicht; produktiv entscheidet eine Regel (`studio:assignTarget`).
- **Mini-Brain und ECS sind zwei Entwürfe:** Beide beschreiben Entscheidungen als Daten, die sich erklären lassen. Dass das Mini-Brain auf dem ECS läuft, ist nirgends festgelegt.
- **Akteure:** In der App gibt es Alex, Robin und Sam als Interviewpartner mit festem Prompt; Rollen, Teams und simulierte Personas sind Clickdummy. Ein Agentenprofil (`.minimap/agents/<id>.md`) nennt Rollenprompt, Anbieter, Modell, erlaubte Empfänger und Rechte; wirksam ist nur die Schnittmenge mit dem, was der Nutzer lokal freigibt.

### Eingriffspunkte je Backend

Der Harness greift an festen Punkten ein (E26, E33). Die Punkte sind Interzeptoren im Prozess von Minimap; kein Werkzeug eines Herstellers bekommt einen Hook oder eine geänderte Konfiguration (L8, ADR 0028).

| Punkt | Modell-Backend | Agent-Backend |
|---|---|---|
| vor dem Prompt | Minimap baut Prompt, System-Prompt und Kontext | Minimap baut die Eingabe des Turns; den System-Prompt, soweit der Vertrag ihn annimmt |
| vor jedem Modellaufruf | jeder Aufruf; das Mini-Brain kann selbst antworten | nur vor dem Turn; die Aufrufe dazwischen macht das Programm des Herstellers |
| Werkzeugaufruf | jeder | die Freigaben, die der Hersteller meldet; eigene Werkzeuge über den einen MCP-Server |
| nach dem Turn | ja | ja |
| Unterbrechen mit neuer Nachricht | ja | soweit der Vertrag es hergibt |

Welche Punkte `claude -p` und `codex app-server` im Einzelnen tragen, ist je Backend zu belegen; jedes Backend nennt sie als Fähigkeit (E25).

### Was die Vorbilder zeigen

Gelesen am 24. Dezember 2026 aus den Dokumentationen; die Bezeichner sind nicht gegen installierte Typen geprüft.

- **Agent SDK** ([Überblick](https://code.claude.com/docs/en/agent-sdk/overview.md), [Rechte](https://code.claude.com/docs/en/agent-sdk/permissions.md), [Hooks](https://code.claude.com/docs/en/agent-sdk/hooks.md)): startet Claude Code als Unterprozess, die Schleife bleibt dort. Der Host ersetzt den System-Prompt, bietet Werkzeuge im eigenen Prozess an, entfernt eingebaute Werkzeuge und entscheidet jeden Werkzeugaufruf. Ohne Angabe lädt es die Einstellungen des Nutzers und des Projekts samt deren Hooks; das lässt sich abschalten. Anmeldung: siehe „Bedingungen der Hersteller“.
- **TanStack AI** ([Dokumentation](https://tanstack.com/ai/latest/docs/), Version 1.0 seit Oktober 2026, MIT; das Paket für den Harness gilt dort als experimentell): Das Modell ist ein Adapter, die Bibliothek führt die Werkzeugschleife mit einstellbarer Abbruchregel. Um den Aufruf liegt eine Kette von Eingriffspunkten; der Punkt vor dem Modellaufruf kann selbst antworten. Eine Freigabe beendet den Lauf mit einer Unterbrechung, die Antwort setzt ihn fort. Der Ereignisstrom folgt dem Protokoll AG-UI. Inbox, Backlog und Nachrichten zwischen Agenten kennt die Dokumentation nicht; es spricht die APIs der Anbieter an, also mit Schlüssel.

## Composer

Der Composer ist ein Client der Harness-Laufzeit: Er baut `PromptInput` und ruft `sessions.send`. Die Zeitleiste gehört der Harness-Laufzeit; der Composer zeigt sie. Das ändert Entscheidung 1 der Composer-Spec aus PR #110 („die Antwortzeitleiste gehört dem Composer“) in „der Composer zeigt die Zeitleiste der Session“.

## Prozess und Headless

- **Ein Kern je Profil** (Sperre über `src/main/ports/instance-lock.ts`). So hält die Ein-Schreiber-Regel, auch wenn CLI, HTTP und Fenster zugleich arbeiten: Alle sprechen mit demselben Prozess.
- **Der Kern bleibt im Hauptprozess von Electron** (E2). Ohne Fenster läuft heute nur `minimap autopilot` (`composeHeadless`), ohne Router, Tor und Türen; der Einstieg ohne Fenster baut sie künftig mit.
- **Spike „Kern unter reinem Node“** (E2), gelaufen am 24.12., [Bericht](../research/spikes/kern-unter-node/README.md):
  - Der Kern ohne Fenster (`composeHeadless`) läuft im unveränderten Build unter reinem Node bis „bereit“ und baut sich geordnet ab. Von `electron` berührt er nur Pfade, Version, Sprache, „bereit“, Beenden und die Frage nach Fenstern.
  - Auch die lokale Tür mit Tor läuft unter Node; die CLI `minimap` bekommt Antwort. Ohne Token lautet sie `no-caller`, wie mit Fenster; Client-Tokens stellt heute nur eine Route des Fensters aus (`src/main/ipc/routes/client-tokens.ts`). Mit `ok: true` wurde im Spike keine Operation beantwortet.
  - An Electron hängt der Weg mit Fenster: `ipcMain` (621 Handler), `protocol`, `session`, `utilityProcess` (Erweiterungs-Host), `Menu`, `Tray`, `BrowserWindow`; gezählt bis zum ersten Fenster, also eine untere Grenze.
  - Für einen Node-Kern fehlen: eine Hülle für Node hinter `AppShell`, ein `hostParts` ohne feste Electron-Adapter, ein Start des Erweiterungs-Hosts ohne `utilityProcess`, ein Schlüsselbund ohne `safeStorage`.
  - Electron ohne Anzeige ist nicht geprüft: Der Schalter für Linux steht, kein Test nutzt ihn, der Rechner des Spikes ist Windows.
- **Aus dem Spike, entschieden (E11, E15):** Zuerst bekommt der Kern ohne Fenster seine Türen im Programm der App. Der Kern unter Node ist danach ein kleiner zweiter Schritt, keine Voraussetzung. Damit er klein bleibt: der Lauf `kern` des Spikes als Prüfung in der CI und die Regel „`electron` nur in `adapters/electron`“ (heute sechs Dateien außerhalb).
- **Die Tür ist ohne Fenster heute aus**, weil der Autopilot das Profil mit der App teilt und ihre Datei der Tür überschriebe (`src/main/app/compose.ts`). Mit einem Kern je Profil entfällt der Grund.
- **Die CLI** verbindet sich mit dem laufenden Kern. Ohne Fenster startet ihn nur `minimap serve` (E17); einen Selbststart beim ersten Aufruf gibt es nicht. Es gibt ein Programm `minimap` (heute zwei: das SEA `bin/minimap` und das Electron-Programm für `minimap autopilot`).
- **`minimap autopilot`** sperrt heute je Ordner (ADR `0030-minimap-ohne-fenster`), E2 je Profil. Vorschlag: Der Befehl wird ein Client des Kerns des Profils, der ihn bei Bedarf startet; die Sperre je Ordner bleibt als Reservierung des Autopiloten im Kern. Offen.
- **Lebensdauer:** Der Kern lebt, solange ein Fenster offen ist, der Tray ihn hält oder eine Session läuft. Ein mit `minimap serve` gestarteter Kern lebt bis Strg+C oder `minimap stop`, auch über das Schließen des letzten Fensters hinaus (E17, E18).

## Vorbild: der App-Server von Codex

Untersucht am 24. Dezember 2026 an `rust-v0.180.0` (Minimap qualifiziert 0.175.0, `src/main/adapters/codex/protocol.ts`). Der App-Server ist die Schnittstelle, über die Codex seine eigenen Oberflächen betreibt: JSON-RPC, ab Werk über stdio, mit dem Modell Thread → Turn → Item.

**Übernommen, nach Wert geordnet**

| | Konzept | Was es hier ändert | Erster Schritt |
|---|---|---|---|
| 1 | **Item als Einheit der Zeitleiste.** `started`, Deltas, `completed`; der Abschluss gilt. Live und Verlauf liefern dasselbe Item. | Harness-Laufzeit: `nativeEvent` bekommt eine Item-Kennung. Folge und Lückenprüfung des heutigen Reducers bleiben; sie sind strenger als Codex' Wiedergabe. | Eine Tabelle, die Codex-Item, Block von `claude -p` und ACP-Aktualisierung auf ein Item mit `id`, `kind`, `status` abbildet. |
| 2 | **Ströme mit Wiedergabe.** Wer wieder einsteigt, bekommt die unfertigen Items erneut. | Operationskatalog: Strom als Operationsart. Nicht im Journal (ADR `0027` erlaubt dort nur Kennungen). | `sessions.timeline` mit Cursor. |
| 3 | **Freigaben als Zustand über jedes Gesicht.** | Harness-Laufzeit, Tor: Eine Anfrage ist Zustand der Session (`requested`, `resolved`), beantwortet mit `sessions.answer`; HTTP und CLI kennen keinen Aufruf vom Server zum Client. Dazu `availableDecisions`, ein Ereignis, wenn ein Turn die Anfrage erledigt, und Ablehnen, wenn kein Client antworten kann. | `sessions.answer`. |
| 4 | **Stabil oder experimentell je Operation und Feld; Schema erzeugt.** | Operationskatalog: Attribut `stability` in `defineOperation`, Grund `experimental` in der geschlossenen Menge; JSON Schema und Typen je Build erzeugt, in der CI gegen die veröffentlichte Fassung geprüft (so auch herdr-core). | `stability` am Eintrag. |
| 5 | **Handschlag je Verbindung** mit Identität und Fähigkeiten des Clients. | Tor: für lokale Tür, HTTP und MCP. | `clientInfo` an der lokalen Tür. |
| 6 | **Operationen auf einer Session:** `fork`, `archive`, `compact`, `revert`, `steer` mit erwarteter Lauf-Kennung. | Session-Kern: als `sessions.*`, je Backend nur, wenn es die Fähigkeit bestätigt. | `sessions.steer` mit Vorbedingung. |
| 7 | **Liste mit Cursor und Filtern** (`cwd`, Anbieter, archiviert, Herkunft). | Session-Kern: `sessions.list`. | – |
| 8 | **Geschlossene Gründe `overloaded` und `shutting-down`.** | Tor und Headless. | – |

**Nicht übernommen**

- Schreiben in die Konfiguration des Werkzeugs (`config/value/write`, `skills/config/write`, `plugin/install`): verletzt L8.
- `thread/shellCommand`, `process/spawn`: laufen außerhalb der Sandbox; Terminals bleiben ein eigenes Plugin.
- `thread/inject_items`: nimmt rohe Elemente eines Anbieters.
- Fehler als freier Text: `src/main/adapters/codex/rpc.ts` muss heute die Zeichenkette `no rollout found` erkennen. Minimap bleibt bei geschlossenen Gründen.
- Entladen 60 s nach dem letzten Abonnenten: Eine Session lebt im Kern, nicht in ihren Betrachtern.
- WebSocket ohne Anmeldung außerhalb von Loopback: widerspricht E4.
- JSON-RPC als einziges Gesicht: Der Katalog bedient fünf.

Quellen: `learn.chatgpt.com/docs/app-server`, `github.com/openai/codex` (`codex-rs/app-server/README.md`, `codex-rs/app-server-protocol`), `openai.com/index/unlocking-the-codex-harness`. Nicht belegt: ob zwei Verbindungen zugleich `turn/start` auf einem Thread rufen dürfen.

## Projekt-Kit: das Projekt ohne Minimap

Wer ein von Minimap verwaltetes Projekt klont und Minimap nicht installiert hat, kann es trotzdem lesen und abfragen (A13). Das Projekt bringt dafür mit:

| Teil | Inhalt | Stand heute |
|---|---|---|
| Daten als Dateien | Tickets, Features und Epics unter `.scratch/`, Pull Requests, Workflows, Routinen und Agenten unter `.minimap/`, `ENVIRONMENT.md`; jedes Format dokumentiert und ohne Minimap lesbar | vorhanden |
| Anweisungen für Agenten | Skill-Ordner und der Abschnitt in `AGENTS.md`, anbieterneutral | vorhanden (ADR `0035-eigene-skill-ordner-fuer-workflows`), Agenten nach außen in PR #279 |
| Projekt-Werkzeug | ein Programm im Ordner, das die **Datei-Operationen** des Katalogs ohne Kern ausführt: Board und Tickets abfragen, Blocker, Pull Requests und ihre Stufe, Workflows, Spur von Anforderung zu Ticket | neu |
| MCP ohne App | dasselbe Werkzeug als MCP-Server über stdio | neu; heute braucht stdio das Programm der App |

- **Ein Katalog, zwei Ausführungsorte.** Jede Operation nennt, ob sie den Kern braucht (`needsCore`) oder nur den Ordner. Die Handler der Datei-Operationen sind reine Funktionen aus `src/shared` über einem Datei-Port; der Kern und das Projekt-Werkzeug nutzen dieselben. So antwortet `minimap tickets list` mit und ohne installiertes Minimap gleich.
- **Was das Kit nicht kann:** Sessions, Terminals, Harness, Autopilot, alles mit Zustand außerhalb des Ordners. Diese Operationen antworten mit dem Grund `needs-core`.
- **Minimap schreibt das Kit nur auf Klick und nach einem Diff** (L8, wie die eigenen MCP-Einträge, ADR `0028`). Das Kit trägt seine Fassung; ein neueres Minimap bietet die Aktualisierung an.
- **Ohne Abhängigkeiten im Projekt:** eine Datei, kein `npm install`.

## ACP

Untersucht am 24. Dezember 2026 (Quellen am Ende des Abschnitts). ACP, das Agent Client Protocol, ist JSON-RPC 2.0 zwischen einem Client (Editor) und einem Coding-Agenten. Es ist nicht das „Agent Communication Protocol“ von IBM und nicht A2A.

**Stand des Protokolls**

- Fassung 1 gilt. Fassung 2 bricht und ist seit dem 20. November 2026 in der Vorschau, nicht eingefroren. Sie streicht `fs/*` und `terminal/*` des Clients, die Modi und `session/load` (ersetzt durch `session/resume`).
- Transport ist nur stdio; HTTP und WebSocket sind ein Entwurf.
- Getragen von Zed und JetBrains, eine eigene Stiftung ist geplant.
- Mit eigenem Startbefehl: Antigravity (`agy acp`), OpenCode, Copilot CLI, Junie, Kiro und andere. Claude und Codex nur über Adapter der ACP-Organisation, nicht der Hersteller.
- `claude-agent-acp` baut auf dem Claude Agent SDK, nicht auf `claude -p`, und startet Claude ohne die Vertrauensfrage zum Ordner. `codex-acp` startet denselben `codex app-server`, den Minimap schon spricht.

**Abbildung auf die Harness-Laufzeit:** `session/new`, `session/resume`, `session/prompt`, `session/cancel`, die Aktualisierungen (`agent_message_chunk`, `tool_call`, `compaction_update`) und `session/request_permission` passen eins zu eins auf `open`, `resume`, `start`, `interrupt`, `nativeEvent` und die Freigaben. MCP-Server gibt `session/new` je Session mit, ohne Änderung an der Konfiguration des Agenten (L8). Lücken: Verbrauch nach Ein- und Ausgabe, Steuern im laufenden Turn, Kontingent, mehrere Konten.

| Rolle | Entscheidung | Grund |
|---|---|---|
| A: ACP als ein weiteres Agent-Backend unter der Harness-Laufzeit | **jetzt**, zuerst als Spike | Ein Adapter erreicht viele Agenten; das Programm des Herstellers bleibt unverändert, die Anmeldung bleibt bei ihm. Passt zu ADR `0020-agent-provider`, agent-providers/32 und native-agent-sessions/14. |
| B: ACP als Vertrag des Backend-Ports, statt der eigenen Adapter für Claude und Codex | **nein** | Der Weg zu Claude wechselte von `claude -p` auf das Agent SDK (Anmeldung über claude.ai dort für Dritte nicht erlaubt, Vertrauensfrage übersprungen). Bei Codex käme ein Sprung über denselben App-Server dazu. Beide Adapter sind nicht vom Hersteller. Fassung 2 ist nicht eingefroren. Wiedervorlage, wenn die Hersteller ACP selbst sprechen und Fassung 2 steht. |
| C: Minimap als ACP-Agent, ein weiteres Gesicht des Kerns für Zed, JetBrains, Neovim | **später** | Braucht `minimap acp` als Brücke über stdio zum laufenden Kern. Auslöser: Fassung 2 eingefroren und der Katalog trägt `sessions.*`. Offen ist die Ein-Schreiber-Regel mit zwei Oberflächen. |

**Spike (zu native-agent-sessions/14):** ein kleiner ACP-Client hinter dem Backend-Port, gegen `agy acp`, mit `opencode acp` als Gegenprobe ohne Google-Anmeldung, unter Windows x64 und macOS arm64. Nur die Schnittmenge von Fassung 1 und 2, ohne `fs/*` und `terminal/*`. Gemessen wird: ausgehandelte Fassung und Fähigkeiten; ob Minimaps MCP-Werkzeuge allein über `session/new` aufrufbar sind; ein Hash des Konfigurationsordners des Agenten vor und nach dem Lauf; ob Dateiwirkungen und Exitcodes sichtbar sind; Zeit von `session/cancel` bis zum Ende; Fortsetzen nach einem Neustart des Prozesses.

Quellen: `agentclientprotocol.com` (Protokoll, RFDs zu Fassung 2, Governance, Listen der Agenten und Clients), `github.com/agentclientprotocol/claude-agent-acp`, `github.com/agentclientprotocol/codex-acp`, `code.claude.com/docs/en/agent-sdk/overview`, `antigravity.google/docs/cli/acp/`. Nicht aus erster Quelle belegt: ob es ein `claude --acp` des Herstellers gibt, Windows-Unterstützung von `codex-acp`.

## Offene Pull Requests

Kein PR wartet auf die Harness-Laufzeit oder den Session-Kern; beide sind nicht gebaut. „Jetzt“ heißt: vor dem Merge des PRs. „Später“ heißt: läuft zusammen, wenn das Ziel gebaut wird.

| PR | Stufe | Jetzt | Später |
|---|---|---|---|
| #351 ein Server `minimap` | in-development | Weiterbauen. Ticket 24 (Operationen aus Plugins) vorziehen. Die beiden offenen Fragen zum Tor (Freigabe ohne Fenster, CLI des Besitzers) gehören hierher. | Der Katalog gilt für alle Gesichter, nicht nur für Agenten. |
| #115 Agent Harness | gemergt am 24.12. | Auf `main` nachziehen, nach G5: Leitidee 1 in `.scratch/agent-harness/spec.md` neu fassen („rund um die Schleife, nie in ihr“ gilt für Agent-Backends; für Modell-Backends führt Minimap die Schleife) und die Empfehlung in `agent-harness/04` („kein `src/main/harness`“) aufheben. Der Code bleibt (Grenzen, Ticket-Anspruch, Maskieren). | Grenzen und Maskieren werden Teile der Harness-Laufzeit. |
| #333 Autopiloten | in-development | Nichts, was den PR aufhält. | `autopilots.*` als Beitrag des Plugins statt im Katalog des Kerns; unbeaufsichtigte Schritte über die Harness-Laufzeit. |
| #343 Antworten zustellen | ideation | Im Entwurf `InteractionReach` so schneiden, dass es später `sessions.send` ruft. | Zustellung über die Harness-Laufzeit. |
| #352 Inbox | in-development | Nichts, was den PR aufhält. | `AgentTurns` geht in der Harness-Laufzeit auf. |
| #110 Composer | design | Auf `main` bringen (4.573 Commits zurück). Entscheidung 1 („Die Antwort gehört zum Composer“) präzisieren: Sie gilt für die Oberfläche; die Daten der Zeitleiste gehören der Session, der Composer zeigt sie. | Composer ruft `sessions.send`. |
| #279 Agenten nach außen | refinement | ADR-Nummer 0041 ist auf `main` vergeben. | Die erzeugten Kopien werden Teil des Projekt-Kits. |
| #297 Workflow-Skill über die Agenten-API | ideation, blockiert | Unverändert; hängt an #351. | – |
| #336 Azure DevOps | in-development | Keine Änderung. | Vorbild: Ein Plugin erfüllt einen Port des Kerns als Fähigkeit. |

Kommentare mit diesem Stand stehen seit dem 24. Dezember 2026 an den PRs [#344](https://github.com/MichaelKayos/Minimap/pull/344#issuecomment-8028413781), [#351](https://github.com/MichaelKayos/Minimap/pull/351#issuecomment-8028417710), [#115](https://github.com/MichaelKayos/Minimap/pull/115#issuecomment-8028420784), [#333](https://github.com/MichaelKayos/Minimap/pull/333#issuecomment-8028424266), [#343](https://github.com/MichaelKayos/Minimap/pull/343#issuecomment-8028427052), [#110](https://github.com/MichaelKayos/Minimap/pull/110#issuecomment-8028429327), [#352](https://github.com/MichaelKayos/Minimap/pull/352#issuecomment-8028430964) und [#279](https://github.com/MichaelKayos/Minimap/pull/279#issuecomment-8028433644). Sie nennen den Katalog für jede Tür noch „Vorschlag“; bestätigt wurde er danach.

## ADRs

Abzulösen oder zu ergänzen, je mit eigenem ADR nach dieser Spec:

- `0024-ein-vertrag-ueber-jede-verbindung-kein-daemon`: „kein TCP im ausgelieferten Build“ und „Fernzugriff ist kein Ziel“ gelten nicht mehr; Remote Control widerspricht dem schon heute ohne Nachtrag.
- `0030-minimap-ohne-fenster`: ohne Fenster mit Verbindungen von außen.
- `0034-agenten-api-nach-anwendungsfaellen`: ein Katalog für alle; Operationen dürfen mit Stufe `control` in eine native Session schreiben.
- `0019-ein-vertrag-fuer-agent-provider`: Modell-Backends mit Schlüssel.
- `0029-ollama-als-eigener-anbieter`: die eigene Schleife gilt für jedes Modell-Backend.
- `0021-eine-plugin-api-fuer-kern-und-nutzer`: bleibt, wird erfüllt (A10).
- Die ADR-Nummern sind mehrfach vergeben (`0020`, `0024`, `0027`, `0029`, `0045` u. a.); neue ADRs brauchen freie Nummern, Verweise nennen den Dateinamen.

## Reihenfolge

1. **Katalog als Rückgrat:** PR #351 fertig, dazu Ströme als Operationsart und `catalog.list`.
2. **Kern ohne Fenster mit Türen:** `composeHeadless` baut Router, Tor und lokale Tür; `minimap serve` startet den Kern. Das ist das erste Inkrement (E11), Tickets agenten-zugriff/31 bis 37, siehe „Erstes Inkrement“.
3. **Session-Kern:** ein Register für alle Sessions, Operationen `sessions.*`.
4. **Harness und Agent-Runtime:** in sechs Teilen nach E46: Harness als Port über den heutigen Adaptern (`AgentTurns` geht darin auf), der mitgelieferte Agent im Composer, Inbox-Adressen und Backlog, Autopilot je Agent, Sub-Sessions, Modell-Backend mit Schlüssel (`ModelApi`; kann nach Teil 1 kommen). Noch keine Tickets.
5. **Bereiche in den Katalog:** Board, Terminal, Git, je Bereich ein Schritt; die CLI wächst mit.
6. **Einstellungen als Schicht:** ein Format für Kern und Plugins, Prüfung und Ereignis im Kern, dann die Seite und die Suche aus den Definitionen. Hängt an keinem der Schritte davor und kann früher beginnen.
7. **`core`-Sonderrechte abbauen:** Host-Dienste, dann erweiterungen/38.
8. **HTTP als Gesicht:** Remote Control auf den Katalog.

## Erstes Inkrement

„Kern ohne Fenster mit lokaler Tür“ (E11 bis E24, Schritt 2 der Reihenfolge). Die Tickets liegen im Bereich `agenten-zugriff`, weil dort Tür, Tokens und Katalog entstanden sind, und bauen auf PR #351 auf (E12).

| Ticket | Was es liefert | Hängt an |
|---|---|---|
| [agenten-zugriff/31](../../agenten-zugriff/issues/31-adr-kern-ohne-fenster-mit-lokaler-tuer.md) | ADR „Kern ohne Fenster mit lokaler Tür“, Glossar | – |
| [agenten-zugriff/32](../../agenten-zugriff/issues/32-minimap-serve-startet-den-kern-ohne-fenster.md) | `minimap serve`: Kern ohne Fenster mit offener Tür | 24 |
| [agenten-zugriff/33](../../agenten-zugriff/issues/33-ein-kern-je-profil.md) | Ein Kern je Profil, Fenster im selben Prozess, `minimap stop` | 32 |
| [agenten-zugriff/34](../../agenten-zugriff/issues/34-core-status-ohne-fenster.md) | Operation `core.status`; `view.*` ohne Fenster | 24, 32 |
| [agenten-zugriff/35](../../agenten-zugriff/issues/35-client-tokens-an-der-cli.md) | `minimap token create`, `list`, `revoke` | 25, 32, 34 |
| [agenten-zugriff/36](../../agenten-zugriff/issues/36-linux-ohne-anzeige.md) | Befund: `minimap serve` unter Linux ohne Anzeige | 34 |
| [agenten-zugriff/37](../../agenten-zugriff/issues/37-sicherungen-fuer-den-node-kern.md) | Regel „`electron` nur in `adapters/electron`“, Lauf `kern` in der CI | – |

Zu 35: Eine Stufe hängt nicht am Token, sondern an einer Erteilung im Register mit Frist (`15m`, `1h`, bis zum Ende der App; `src/shared/agent-api/access.ts`), und das Register lebt nur, solange der Kern läuft. `--level` legt deshalb eine Erteilung bis zum Ende des Kerns an (E22).

Anforderungen ohne Ticket in diesem Inkrement, mit dem Schritt der Reihenfolge, der sie trägt:

| Anforderung | Schritt |
|---|---|
| A2, A5 (ganzer Katalog, `catalog.list`) | 1 und 5 |
| A6, A7, A8, A12 | 4 |
| A9 | 3 |
| A10 | 7 |
| A11 (Loopback, HTTP) | 8; die Stufen an der CLI beginnt agenten-zugriff/35 |
| A13 | kein Schritt; Projekt-Kit ist Vorschlag (E9) |
| A14, A15 | 6 |
| A16 bis A22 | 4; Tickets erst nach dem Grilling zu den Einzelheiten (E32) |

## Gates

G5 (Architektur) ist nicht eingetragen: Die Prüfung des ganzen Plans (`review-plan`) steht aus. Der Nutzer hat am 24. Dezember 2026 die vorgelegten Entscheidungen bestätigt (Tabelle „Entscheidungen“ und Kopf) und im Grilling entschieden, dass seine Antworten als G5 für den Umfang des ersten Inkrements (E11 bis E24) gelten (E16). Eine Zeile für G5 folgt mit der Prüfung des ganzen Plans; ein Urteil „teilweise“ kennt nur G11.

## Offen

- Bedingungen der Hersteller für `claude -p` und `codex app-server` in einem Produkt Dritter: Einordnung von Minimap (lokal und quelloffen) und was für `claude -p` gilt.
- Einstellungen (E10): die Fragen am Ende des Abschnitts „Einstellungen“.
- ACP (E8): der Spike gegen `agy acp` steht aus (native-agent-sessions/14).
- Zugriff ohne Fenster: Den Befehl an der CLI und was `--level` erteilt, haben E13 und E22 entschieden. Offen bleibt, wie ein Aufrufer ohne interaktives Terminal (Container, CI) zu einem Token kommt, und wie eine offene Anfrage (`access-pending`) ohne Fenster beantwortet wird.
- Ob die CLI den Kern beim ersten Aufruf selbst startet und nach Leerlauf beendet (E17 sagt für das erste Inkrement nein).
- Wann der Kern unter Node gebaut wird (E15: später); ob Electron unter Linux ohne Anzeige läuft (agenten-zugriff/36); was aus `minimap autopilot` und seiner Sperre je Ordner wird.
- PR #72 (Multiplayer) plant einen bezahlten Teamdienst. Die Dokumentation des App-Servers von Codex schließt die Anmeldung über den App-Server für kommerzielle oder gehostete Dienste aus.
- Welche Einträge des Fenster-Vertrags fachlich sind und welche privat bleiben: Zählung je Bereich.
- Ob Terminals über andere Gesichter als das Fenster geschrieben werden dürfen (ADR `0024`, Q5 sagt nein), und ob CLI, MCP und HTTP Byteströme (`attach`, `observe`) bekommen oder nur `read`, `send`, `interrupt`.
- Ob native Läufe, direkte PTYs von Codex und Gemini und Shells das Beenden der App überdauern sollen. Heute überdauern nur die Terminal-Sessions von Claude. Ja hieße: ein Halterprozess für die PTYs (Muster herdr-core) und ein Emulator im Kern (`@xterm/headless`), mit eigenem ADR.
- Ob der Status über OSC 7501 neu bewertet wird (sessions/57 entschied am 10. Dezember dagegen). Seitdem gibt es eine öffentliche Spezifikation; herdr-core verlässt sich allein darauf. Die Antwort auf die Probe ändert, was Claude zeichnet.
- Ob ein zweiter Client eine Session übernehmen darf oder wie heute abgelehnt wird, und ob außerhalb von Minimap gestartete Sessions Einträge mit `holder: 'external'` werden.
- Ob der Kern als Dienst mit dem System startet.
- Projekt-Kit: welche Laufzeit es voraussetzen darf (Node als eine Datei, Shell und PowerShell, oder nur Skills ohne Programm) und ob es auch schreibt (Ticket anlegen, Spalte wechseln).
- Agent-Runtime nach Runde 6: die Namen der Operationen für Inbox, Backlog und Sub-Sessions, das Schema des Agenten-Ordners, Team-Adressen (E38), wann der Autopilot je Ordner ein mitgelieferter Agent wird (E39), wie die Freigabe der Stufe beim Aktivieren aussieht und wo sie liegt (E43).
- Werkzeuge mit Code (E55 bis E61): die Schnittstelle, die ein Werkzeug von Minimap bekommt, Zeit- und Ausgabegrenzen je Aufruf, wann Pakete von außen erlaubt werden (E58), und der Weg zu anderen Agenten (agentenwerkzeuge/02).
- ECS als Weltbild (E44): Der Spike steht aus, und er setzt die `ecs.*`-Operationen im Katalog voraus (studio-ecs/33, 35); ob die gemeinsame Sicht (`createEcsProjection`, heute nur in Tests) dafür gebaut wird.
- Ob das Ereignisprotokoll der Backends AG-UI wird oder der eigene Ereigniskatalog bleibt (ADR `0027`); eigener Vergleich (E33).
- Ob Minimap das Agent SDK mit einem Abo nutzen darf; bis dahin `claude -p` (E25).
- Ob ein Agent, der taktet, `minimap stop` hält wie eine laufende Session (E23).
- Die Einträge „Agenten-Laufzeit“ und „Harness-Laufzeit“ im Glossar (E54) schreibt das Ticket, das den Bau beginnt.
