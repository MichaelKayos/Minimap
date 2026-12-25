# Prüfung des Plans „Zielarchitektur“ (24. Dezember 2026)

Unabhängige Prüfung von [zielarchitektur.md](../specs/zielarchitektur.md) auf dem Commit `b5b7db4b9` mit dem Skill `review-plan`, je Modus ein frischer, nur lesender Agent ohne Kenntnis der Begründungen des Autors. Die Berichte stehen unverändert; die Zeilennummern beziehen sich auf diesen Commit. Die Entscheidung über die Gates trifft der Nutzer.

G5 (Architektur tragfähig) verlangt nach [gates.md](../../../docs/wertstrom/gates.md) `review-quality-attributes plan`; diese Prüfung prüft G1 bis G4, nicht G5.

## Modus „problem“ (G1, G2)

Empfehlung: nicht erfüllt — G1 und G2 sind nicht belegt: Hypothese, Ziel und Umfang fehlen, und das „Problem“ ist ein Inventar des Codes ohne Betroffene und Symptom.

| # | Stufe | Stelle | Befund | Folge | Klärt sich durch |
| --- | --- | --- | --- | --- | --- |
| 1 | P0 | Ganzer Plan; `wertstrom:spur`: „Hypothese fehlt“ | Kein `## Hypothese`. L1 bis L8 sind Grundsätze; keine Beobachtung kann sie widerlegen. | Ob der Umbau falsch war, ist nie feststellbar. G2 scheitert am automatischen Kriterium. | `frame-problem`: Hypothese mit „widerlegt, wenn …“. |
| 2 | P0 | `wertstrom:spur`: „Ziel fehlt“; Z. 30–51, E11 | Kein `## Ziel`. A1 bis A22 und der Erfolgstest von E11 („mindestens eine Operation `ok: true`“) sind Lieferungen; kein Ausgangs- und Zielwert. | G11 kann nichts bewerten; „fertig“ heißt „gebaut“. | Ziel mit Ausgangswert, Zielwert, Messzeitpunkt, Quelle. |
| 3 | P0 | `## Problem`, Z. 9–13 | Fünf Aussagen über Code. Keine nennt, wer woran scheitert (Vorlage: „Wer, in welcher Situation, was hakt“). Zwei beschreiben gewollte, vier bis fünf Tage alte Zustände (3 Operationen: ADR 0034; keine Verbindung ohne Fenster: ADR 0030). Quelle der Anforderungen: nur „Nutzer 24.12.“. | Behauptet, nicht beobachtet; G1 ruhte auf Zustimmung (`gates.md`, Z. 3). | Je Aussage ein beobachteter Fall (Ticket, Störung, Recherche G18 in `the-minimap-cli/spec.md`) oder „Annahme“. |
| 4 | P1 | Kopf, Z. 3: „Vergleich von Soll und Ist mit Hotzones“ | Die Quelle trägt das Problem nicht: Sie misst gegen `docs/review/spec.md` vom 3.12., sagt „Die Schichten halten“ und schlägt drei kleine Schritte vor; keiner steht in der Reihenfolge. Nur Hotzone 7 deckt sich. Hotzone 3 (Datenverlust, Treiber 1) fehlt. | Der einzige unabhängige Befund spricht für kleine Eingriffe. | Je Schritt der Bezug zu Treiber und Hotzone. |
| 5 | P1 | A13–A22, E34–E61; Z. 640 „A13 · kein Schritt“ | Agent-Runtime, Einstellungen und Projekt-Kit haben keine Zeile im Problem; Quelle ist „Leitbild“. A13 („muss“) gehört zu keinem der acht Schritte. | Die meisten Tickets hätten kein Problem hinter sich; A13 bliebe an G6 ohne Ticket. | Problemzeile je Teil, oder der Teil verlässt den Plan. |
| 6 | P1 | `## Reihenfolge`, E62 | Kein `## Umfang`, keine kleinere Lösung erwogen. Der Plan nennt selbst Unabhängiges (Schritt 6, Teil 6) und vorhandene Tickets (erweiterungen/38, agenten-zugriff/24, 28, 31–37). | Acht Schritte werden geschnitten, bevor das erste Inkrement etwas gezeigt hat; offene Spikes (ACP, ECS, Linux ohne Anzeige) stecken darin. | Umfang: kleinstes Inkrement, das die Hypothese prüft. |
| 7 | P1 | Spalte „Löst ab“; `## ADRs` | Gegenbelege fehlen: ADR 0024 (15.12.), 0030 (19.12.), 0034 (20.12.) nennen Gründe und Bedingungen zur Wiedervorlage; keine ist als eingetreten belegt. Unerwähnt: H5 „Messen vor Ändern“ und bei E33 der TanStack-Befund aus ADR 0019. | Entscheidungen von vor Tagen kippen ohne neue Beobachtung. | Je abgelöster Entscheidung: welcher Grund entfällt, woran man es sieht. |
| 8 | P1 | Z. 370; `## Offen`, Z. 650 | Die Bedingungen der Hersteller können L6, A6, A7 für Abos widerlegen; geklärt wird „vor einer Veröffentlichung“, also nach dem Bau. | Schritt 4 ist womöglich nicht auslieferbar. | Entscheidung des Nutzers vor dem Schnitt von Schritt 4. |
| 9 | P2 | Z. 12 gegen Z. 109, 378 | „Review“ läuft nicht über `AgentTurns`: `src/main/sessions/independent-review.ts:111` ruft `provider.review`. In E46 berichtigt, im Problem nicht. | Problemsatz widerspricht dem Plan. | Zeile 12 berichtigen. |
| 10 | P2 | `## Gates`, Z. 646 | Der Plan erwartet G5 von `review-plan`; `gates.md` verlangt `review-quality-attributes plan`. G3 ist ungeprüft, die Profil-Zeile fehlt. | Diese Prüfung gälte als Freigabe, die sie nicht ist. | Gates-Tabelle G1 bis G5 nach Vorlage. |

**Offene Fragen**

- Welche Aufgabe konnte der Nutzer oder ein Agent zuletzt nicht erledigen, weil Katalog, Kern ohne Fenster oder Session-Kern fehlten?
- Welche Beobachtung nach Schritt 2 würde die Schritte 3 bis 8 stoppen oder umordnen?
- Gilt der Vorrang „Datensicherheit“ vom 23.12. vor L1 bis L8?

**Geprüft ohne Befund**

- Zahlen stimmen: 3 Operationen (`src/shared/agent-api/catalog.ts`), 122 Sonderrechte (`tests/lint/core-glieder-erlaubt.ts`), `9abe6c218` liegt 371 Commits vor `47c04a703`, Tür ohne Fenster aus (`src/main/app/compose.ts:232`), Aufrufer von `startTurn` (Inbox, Autopilot, Antworten ohne Schreibrecht).
- Der Spike „Kern unter Node“ deckt „Prozess und Headless“.
- „Zielarchitektur“ in `docs/architecture.md` deckt sich mit dem Plan (dort noch 120 statt 122 Sonderrechte).
- Nicht nachgeprüft, also unbelegt: 682 Einträge, „fünf Türen, vier Auth-Modelle“, „kein Haupt-Teil nutzt API v1“, sieben Ablagen der Sessions.

## Modus „anforderungen“ (G3)

Empfehlung: nicht erfüllt — Dem Plan fehlen Hypothese, Ziel und Umfang, ein Muss hat keinen Schritt, und für Rechte und Nebenläufigkeit gibt es keine Anforderung, auf die ein Ticket verweisen könnte.

| # | Stufe | Stelle | Befund | Folge | Klärt sich durch |
| --- | --- | --- | --- | --- | --- |
| 1 | P0 | Gliederung, `## Gates` | `## Hypothese`, `## Ziel`, `## Umfang` fehlen (Planvorlage; `plan-trace.ts` meldet sie). Gates ohne Tabelle, ohne G1/G2. | „Umfang über die Hypothese hinaus“ ist nicht prüfbar; A13–A22 folgen aus keinem Problempunkt. | Abschnitte ergänzen oder G1/G2 mit Grund „übersprungen“. |
| 2 | P0 | A13; „Erstes Inkrement“ | Muss mit „kein Schritt; Projekt-Kit ist Vorschlag“. Das Kit arbeitet ohne Kern, also ohne Tor (gegen A3, E31); ob nur lesend, ist offen. | Muss ohne Ticket, G6 scheitert. | Eigener Schritt oder „kann“; „nur lesend“ festlegen. |
| 3 | P0 | A2, A4 | Ausnahme „Menü, Dialog, Fokus, Zwischenablage“ widerspricht `attach`/`observe` „nur das Fenster“, ADR 0024 Q5 und agenten-zugriff/35 („Tokens nicht durch das Tor“). Fachlich oder privat ist für 682 Einträge ungezählt. | Schritt 5 hat kein Ende; A4 ist nicht abnehmbar. | Zählung je Bereich; Ausnahmen abschließend in A2. |
| 4 | P0 | A2, A4, A22 gegen E43, E55, E61 | Keine Anforderung nennt, was nur der Mensch auslöst: Zugriff erteilen, Token, Agent oder Werkzeug aktivieren, Kopplung. | Als Operation mit `control` erteilt sich ein Agent selbst Rechte. | Anforderung mit abschließender Liste, für Agenten abgewiesen. |
| 5 | P0 | L8, A9 | „Nie zwei Schreiber“ hat keine A-Kennung; A9 sagt nur „Besitz“. Ob ein zweiter Sender abgewiesen wird (Zaun) oder wartet (E41), steht nur in Vorschlägen. | Tickets der Schritte 3, 4, 8 können die wichtigste Invariante nicht nennen. | Anforderung: Verhalten je Fall, mit Grund. |
| 6 | P1 | A11; „Ein Tor, ein Rechtemodell“ | „Schreiben“ ist undefiniert; zwei Anforderungen in einer. Der Abschnitt nennt beide Lücken „offen“, „Offen“ nennt sie entschieden; `access-pending` ohne Fenster bleibt unbeantwortet. | Die Stufe je Operation wird geraten. | Teilen; Stufe je Wirkung; Antwortweg ohne Fenster. |
| 7 | P1 | A6, A8, A17; „Wege zum Modell“ | Autopilot mit Vorgabe und Commit-Vorschläge sind „offen“, E27 und E39 sagen Harness. „Native Session“ fehlt im Glossar. A17 bündelt fünf Verben; „gleich mit welchem Backend“ gegen E25. | Zwei Umsetzungen von Schritt 4. | Wege entscheiden; A17 je Verb mit Mindestumfang je Backend. |
| 8 | P1 | A12 gegen E26, E42 | A12: der Nutzer greift ein; E26: der Harness. Womit der Nutzer vor dem Prompt eingreift, fehlt. | Kein Test möglich. | Beispiel (gegeben, wenn, dann) je Punkt und Backend. |
| 9 | P1 | A18, A19, A20 | „Eigenes Backlog, eigene Inbox“ gegen E37 (Sicht) und E38 (eine Inbox); Team-Inbox gegen E38. „Einzelheiten offen, E32“ ist überholt. | Tickets bauen einen zweiten Bestand. | An E37–E41 angleichen, je Fähigkeit eine Kennung. |
| 10 | P1 | A21 gegen E56, E58, E59 | Riskanteste Fähigkeit nur „soll“. „Wirken“ ist zweideutig: E59 lässt Entwürfe vorher laufen. Eingebaute Module (`child_process`) machen E58 zu keiner Grenze; kein Zeitlimit für „Hänger“. | Sicherheitskriterien fehlen im Ticket. | Muss: Aktivierung je Inhalt, Widerruf, Zeitlimit. |
| 11 | P1 | Menge; E17, E23, E33 | Keine Anforderung für Ausfall und Unterbrechung: Strg+C bei laufender Session (E23 regelt nur `stop`), Absturz des Kerns, Abbruch des Backends im Turn, Freigabe ohne antwortenden Client. | Jedes Ticket entscheidet selbst. | Je Fall Zustand und Grund. |
| 12 | P1 | Menge | Keine Qualitätsanforderung mit Grenze: Startzeit, Aufschlag des Tors, gleichzeitige Agenten, Kosten, Züge (E50 „eine Zahl“). Nichts zu Migration (Einstellungen, Register, E34, E48) und den drei Systemen. | Umbau ohne Messlatte. | Je Merkmal Zahl oder beobachtbare Grenze. |
| 13 | P1 | E8, E14, E17, E22, E33, E44, E49–E51, E53; Ströme, `stability` | Entscheidungen ohne Anforderung dahinter. | Tickets ohne `**Anforderungen:**`. | Je Entscheidung „betrifft A…“ oder neue Anforderung. |
| 14 | P1 | A14, A15; E7, E9, E10 | Umfang offen (welche der 15 Dateien); `settingsSection` widerspricht „Seite, Suche entstehen daraus“; Schnitte sind „Vorschlag bis G5“. | Schritte 3, 6, 7 werden auf Vorschläge geschnitten. | Fragen unter „Einstellungen: Offen“ entscheiden. |
| 15 | P2 | A5, A7, A16 | Lösung im Text (JSON Schema, Programmnamen, Behavior Tree); A7 nennt weder Gemini noch Ollama noch ACP. | Missverständnisse. | Umformulieren. |

**Offene Fragen**

- Kopf, `## Gates` und E62 behandeln diese Prüfung als G5. `docs/wertstrom/gates.md` ordnet G5 `review-quality-attributes plan` zu; dieser Lauf belegt nur G3.
- Gilt A7 auch, wenn `claude -p` in einem Produkt Dritter nicht gedeckt ist („Offen“)?

**Geprüft ohne Befund**

- Jede Anforderung hat Rang und Quelle (automatisches Kriterium von G3).
- A10 ist an der Liste der 122 Sonderrechte prüfbar.
- A1, A3, A5 passen zu E19 und zu agenten-zugriff/31 bis 37.
- E13 gegen agenten-zugriff/15, E52 gegen H3, E63 gegen `DEFINITION_OF_READY.md`: als Ablösung vermerkt oder gedeckt.

Selbst geöffnete Quellen der P0: der Plan, `.claude/skills/intake-work/plan-template.md`, `src/shared/workflow/plan-trace.ts` (Zeile 116), `docs/wertstrom/gates.md`, `docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md` (Q5), `.scratch/agenten-zugriff/issues/35-client-tokens-an-der-cli.md` (Kriterium 4), `GLOSSARY.md`.

## Modus „loesung“ (G4, und G5, soweit der Modus reicht)

Empfehlung: nicht erfüllt — Drei P0 blockieren G4 und G5 für alles außer dem ersten Inkrement, das E16 deckt.

| # | Stufe | Stelle | Befund | Folge | Klärt sich durch |
| --- | --- | --- | --- | --- | --- |
| 1 | P0 | „Ein Tor, ein Rechtemodell“ („beide offen“); A3, A4 | `Caller` (`src/shared/agent-api/caller.ts`) kennt nur `minimap-agent` und `external`, je an einen Ordner gebunden. Fenster, CLI des Besitzers, Plugin und Gerät haben weder Art noch Stufe. Bei profilweiten Operationen gäbe eine Erteilung je Ordner Wirkung auf das ganze Profil. | Ab Schritt 3 kann kein Ticket sagen, wer rufen darf. | ADR zum Aufrufermodell je Gesicht, vor dem Schnitt von Schritt 3. |
| 2 | P0 | E13, E22; agenten-zugriff/35 („der Kern kann sie nicht nachprüfen“); A11 | Die Tokenverwaltung läuft nicht durch das Tor, ihre Prüfungen liegen im Programm der CLI. Jeder Prozess des Kontos, der die Tür erreicht, etwa ein Agent im Terminal, kann sich `control` erteilen. E22 („eine dauerhaft gespeicherte Stufe gibt es nicht“) widerspricht `agentApiAccess`, der Erteilung ohne Frist (`src/shared/settings.ts`); zieht sie in die Einstellungsschicht, schreibt `control` sie über `settings.set`. | Die für `core.status` angenommene Grenze gilt dann für `sessions.send`; A11, E31, E43 und E51 schützen nichts. | `review-quality-attributes` mit Bedrohungsmodell; Entscheidung des Nutzers, was nur ein Mensch auslösen darf. |
| 3 | P0 | A13; „Erstes Inkrement“: „A13: kein Schritt“; E62 | Muss-Anforderung ohne Schritt. „Offen“ lässt die Laufzeit des Kits unentschieden, obwohl „eine Datei, kein `npm install`“ dasteht; `needsCore` fehlt in Schritt 1. | Kein Ticket, oder eines, das niemand bauen kann. | Entscheidung des Nutzers: Laufzeit und Schritt, oder A13 als „soll“. |
| 4 | P1 | E34, E43, M10 | Sessions ohne Agenten laufen unter `minimap`, der Kennung des ab Werk aktiven Agenten, dessen Stufe Neustarts überdauert. „Revision“ ist undefiniert, wenn der Agent Gedächtnis und Werkzeuge im versionierten Ordner selbst schreibt (E36). | Jede gestartete Session erbt die Stufe; die Aktivierung verfällt ständig oder deckt nichts. | Grilling zu E43 (in „Offen“ genannt), vor Teil 2 von Schritt 4. |
| 5 | P1 | E55, E58, E36; E29 gegen E56 | Die Aktivierung gilt für „genau diesen Inhalt“. Eingebaute Module laden aber Code aus `work/`, das unversioniert ist und sich ohne neue Frage ändert. E29 sagt „Rechte wie eine Nutzer-Erweiterung“, E56 „Rechte des Benutzerkontos“. | Der Diff zeigt nicht, was läuft. | `review-quality-attributes`; Entscheidung, was die Aktivierung deckt. |
| 6 | P1 | A6, A17, E27, E39 gegen „Wege zum Modell“ („offen: Harness oder Terminal-Session“) | E27 schickt Autopilot und Workflows durch den Harness, die Tabelle lässt das offen, A8 verbietet den Eingriff in Terminal-Sessions. | Teile 1 und 4 von Schritt 4 sind nicht schneidbar. | Entscheidung des Nutzers je Zeile. |
| 7 | P1 | Reihenfolge 3 bis 6; E37, E44, E46 | Teile 3 und 4 von Schritt 4 und A22 brauchen Board-Operationen aus Schritt 5; `ecs.*` hat keinen Schritt. Teil 6 braucht den Schlüsselbund-Port aus Schritt 6. Schritt 3 nennt `send`, `timeline`, `answer`, `steer`, die laut Diagramm dem Harness gehören. | Tickets warten auf spätere Schritte. | Reihenfolge mit Abhängigkeiten je Teil neu fassen. |
| 8 | P1 | Session-Kern; E14; „So hält die Ein-Schreiber-Regel“ | `minimap autopilot` bleibt ein eigener Prozess, das Register lebt je Prozess. `SessionRecord` fehlen der Agent (E34, E41), Ablage und Abgleich beim Start; außerhalb gestartete Sessions sind offen, obwohl A9 „jede“ sagt. | Zwei Schreiber über Prozesse bleiben möglich. | Offenen Punkt zu `minimap autopilot` vor Schritt 3 entscheiden; Abschnitt ergänzen. |
| 9 | P1 | Session-Kern, „Für alle Gesichter“: `send`, `interrupt`, `end` | Das schließt Terminals ein. ADR 0024 Q5 und ADR 0034 („Keine Operation schreibt in ein Terminal oder eine Session“) sagen nein, „Offen“ nennt es unentschieden, „ADRs“ ändert nur native Sessions. | Ticket gegen geltenden ADR. | Entscheidung mit ADR vor dem Schnitt. |
| 10 | P1 | Reihenfolge 5, 7; „Offen“: „Zählung je Bereich“; A2, A10 | Schritt 5 nennt drei Bereiche für 682 Einträge; Workflows, Anbieter, Prompts, Arbeitsstände, Inbox und Studio haben keinen Schritt. | A2, A4 und A10 lassen sich nicht belegen. | Die Zählung je Bereich. |
| 11 | P1 | E30, E49, E50, E38 | Tiefe und Kosten zählen nur Sub-Sessions über die Operation, nicht Sub-Agenten im Programm des Herstellers; eine Breitengrenze fehlt. Fragt Agent A (`see`) Agent B (`control`), fehlt die Regel, welche Stufe gilt. | Grenzen greifen nicht; Rechte weiten sich über die Inbox aus. | Grilling zu Teil 5 von Schritt 4. |
| 12 | P1 | A1; „Prozess und Headless“ | Der Zustand „Umgebung ohne Fenster offen“ fehlt. Tokens je Session hängen an `WindowRegistry.environmentPages()` (`src/main/app/compose.ts`, Zeile 82), ADR 0024 Q15 prüft ein Fenster. | Unklar, welche Ordner ein Kern ohne Fenster bedient. | Abschnitt um den Lebenszyklus der Umgebung ergänzen. |
| 13 | P2 | E63, E56 (G4) | Die Aktivierung ist der einzige Schutz, und niemand hat sie erprobt. Tastatur, Wort statt Farbe und beide Sprachen nennt der Plan nicht. | Der Nutzer bestätigt, ohne zu verstehen. | Kriterien dazu im Ticket. |

**Offene Fragen**

- Was tun Strg+C oder das Schließen des Terminals bei `minimap serve`, wenn ein Fenster offen ist oder eine Session läuft? E23 regelt nur `stop`.
- Gehören ACP (E8), ECS-Weltbild (E44) und `fork`, `archive`, `compact`, `revert` zum Schnitt? Keine Anforderung verlangt sie.

**Geprüft ohne Befund**

- ADR 0028: Interzeptoren im Prozess, Werkzeuge über MCP, Kit nur auf Klick mit Diff. „Kein Daemon“: `serve` im Vordergrund (E17, E28).
- A5, A14 und A15 gegen Katalog und Einstellungen, bis auf Befund 2.
- Am Code bestätigt: drei Operationen im Katalog; `SESSION_AGENT_ID` ist `minimap`; Reihenfolge des Tors (`gate.ts`), `no-window` in `see-what-the-human-sees.ts`; „Ohne Fenster keine Tür“ (`compose.ts`, Zeile 231); 22 von 102 Routendateien mit `WindowConnection`; sechs Dateien mit `electron` außerhalb von `adapters/electron`; `NativeAgentProvider` mit `review`, `AgentTurns.startTurn`; `runLoop` im Ollama-Adapter; `ecsCli` ohne Tor; 122 Sonderrechte.
- Nicht nachgezählt: 682 Einträge, 621 Handler, Stände der Pull Requests, fremde Dokumentationen.

## Rechte- und Vertrauensmodell (`review-quality-attributes`, Modus „plan“)

Geprüft auf dem Commit `019df462b`, vor Runde 9 des Grillings; nur das Rechte- und Vertrauensmodell (Abschnitt „Ein Tor, ein Rechtemodell“ mit dem Entwurf des Aufrufermodells, A3, A4, A11, A22 bis A24, die Entscheidungen zu Tokens, Agenten, Sub-Sessions und Werkzeugen mit Code). Der Bericht steht unverändert; „Plan“ ist `zielarchitektur.md`, die Zeilennummern gelten für den Commit. Für das ganze G5 steht die Prüfung des ganzen Plans aus.

Urteil: nicht tragfähig für G5; zwei P0 brauchen eine Entscheidung des Nutzers.

### Merkmale

- **Sicherheit:** nicht erfüllt. Befunde 1 bis 9.
- **Zuverlässigkeit:** nicht erfüllt. A24 lässt das Verhalten je Fall offen (Plan Z. 76); `access-pending` ohne Fenster hat keine Antwort (Z. 272).
- **Datensicherheit:** nicht geprüft. Die Ablage der Aktivierung (E43, E55) ist nicht entworfen (Z. 794).
- **Leistung:** trifft nicht zu; Kostengrenzen siehe Befund 7.
- **Bedienbarkeit:** nicht geprüft. Die Aktivierung ist der einzige Schutz (E56) und hat keinen Entwurf (E63).
- **Kompatibilität:** nicht geprüft (Rechte der Pipe unter Windows, Schlüsselbund je System nicht geöffnet).
- **Wartbarkeit:** nicht erfüllt. Zwei Prüforte (Tor; Programm der CLI für `token` und `stop`, `.scratch/agenten-zugriff/issues/35-client-tokens-an-der-cli.md:27`) und drei Quellen der Stufe (Register, `agentApiAccess`, Aktivierung).

### Befunde

| # | Stufe | Stelle | Befund | Szenario | Klärt sich durch |
|---|---|---|---|---|---|
| 1 | P0 | Plan Z. 62, 75, 94, 158, 267; E31, E51, E56, E61 | Akteur (a) ist der „Prozess im selben Konto“: jede Terminal-Session, jede native mit Shell. Die Grenze steht in E13, E70 und Z. 267; A11, A23, E31, E51, E61 bleiben absolut. Spur: Token in der PTY (`src/main/mcp-endpoint/environment.ts:58`), die Tür prüft nur das Konto (`src/main/adapters/agent-api-door/host.ts:12`), die Prüfung auf Terminal liegt im Programm der CLI (Ticket 35:27). E70 „keine neue Lücke“ stimmt halb: Datei-Änderungen wirken erst beim nächsten Start (`src/main/settings/settings.ts:38`), der neue Weg sofort und ohne Fenster. | Ein angestifteter Agent im Terminal spricht die Tür selbst an und hält `control` im laufenden Kern. | Entscheidung 1, 2 |
| 2 | P0 | Plan Z. 261, 265; A23 | `owner` ist „die Verbindung des Fensters“. Der Renderer-Teil einer Nutzer-Erweiterung erreicht `window.minimap` ganz (`docs/erweiterungs-api.md:9`, `src/renderer/src/extensions/load-bundle.ts:6`); `settings.set` ist nur für `window` (`src/shared/contract/settings.ts:24`, `src/shared/contract/define.ts:49`). Die Zeile `plugin` behauptet Rechte nach Manifest; ADR 0021 (Z. 7, 11) nennt das keinen Schutz. | Eine Erweiterung aus einem Klon ist nach einer Vertrauensfrage `owner` und setzt `agentApiAccess`. | Entscheidung 3 |
| 3 | P1 | A1, A4 gegen A23; Z. 264, 268, 272, 334 | Ohne Fenster gibt es keinen `owner`: nichts aus A23, kein `control` für Geräte, keine Antwort auf `access-pending`, keine profilweite Wirkung. Z. 334 erlaubt `settings.set` mit `control` ohne Ausnahme. | Ein Ticket baut `settings.set` an der CLI und verletzt A23. | Entscheidung 4 |
| 4 | P1 | A23, Z. 272, 334, 337 | Die Liste nennt zwei Einstellungen. Befehle oder Rechte tragen auch `ollamaMcpServers` (`src/shared/settings.ts:339`), `pluginSwitches` (`:285`), Entwicklungsmodus (`docs/erweiterungs-api.md:352`), Fernzugriff. Werte aus `.minimap/extension-settings/` eines Klons liest der Kern ohne Schema (`src/main/ipc/routes/extension-api-store.ts:29`); der Plan prüft nur beim Schreiben. | Ein Aufrufer mit `control` trägt einen Server mit Befehl ein. | Entscheidung 5 |
| 5 | P1 | E29, E56 bis E59 | Der Code läuft mit Kontorechten. „Nur den Weg durch das Tor“ ist nicht durchsetzbar: Er erreicht Tür, Profil und `~/.minimap-remote` (`src/main/adapters/remote-control/identity.ts:55, 66`); Schlüsselbund nicht geprüft. E29 widerspricht E56, `work/` liegt außerhalb des Hashs, E59 führt vor der Aktivierung aus. | Ein aktiviertes Werkzeug lädt geänderten Code aus `work/`. | E56 als Gurt fassen; Hash über alle geladenen Dateien |
| 6 | P1 | E34, E43; Z. 262 | Jede Session ohne Agenten, auch im Terminal, ist `minimap` (`src/main/agent-api/callers-session-tokens.ts:99`); „bestehende Erteilungen bleiben gültig“ gibt sie dem mitgelieferten Agenten. `agentApiAccess` hängt an `agent:<id>` ohne Revision (`src/shared/settings.ts:320`), und es gilt die höchste Stufe (`src/shared/agent-api/access.ts:108`), nicht die Schnittmenge. | Nach `git pull` hält ein geändertes Profil gleichen Namens `control`. | Entscheidung 6 |
| 7 | P1 | E38, E39, E49 bis E51; Z. 271 | Eine Nachricht trägt keine Stufe; `allowed_targets` kommt aus dem Projekt. Grenzen gibt es je Faden und Tiefe, nicht je Agent, Aufrufer oder Tag. | Ein Agent mit `see` liest eine Webseite und beauftragt einen Autopilot-Agenten mit `control`. | Entscheidung 7 |
| 8 | P1 | A11, E4; Z. 245, 264, 269, 270 | Das Gerät ist ans Profil gebunden, gegen „je Ordner“; `control` hieße der ganze Katalog über LAN. Regeln für `Host` und `Origin` (`src/main/mcp-endpoint/guard.ts:32`) fehlen für das HTTP-Gesicht. Bestätigt: `/prompt` prüft `control` nicht (`src/main/adapters/remote-control/index.ts:118` gegen `:103`), auch für Terminal-Sessions (`src/main/ipc/routes/remote-terminal.ts:127`); die Korrektur liegt in Schritt 8. | Ein gekoppeltes Gerät ohne `control` sendet Prompts. | Entscheidung 8 |
| 9 | P1 | E68; Z. 652 bis 658, 753 | Abschnitt und Tabelle widersprechen E68 („führt Datei-Operationen aus“, „MCP ohne App“, „kein Schritt“). „Nur lesend“ gilt für das echte Kit, nicht für die Datei in einem Klon. | Ein Agent startet nach `AGENTS.md` des Klons ein verändertes Kit. | Entscheidung 9 |
| 10 | P2 | A24; Z. 76, 376, 785; E18, E22 | Verhalten offen; `minimap autopilot` bleibt eigener Prozess; `sessions.send` in Terminals widerspricht `docs/adr/0034-agenten-api-nach-anwendungsfaellen.md:24`. „Bis zum Ende des Kerns“ ist bei `minimap serve` unbefristet. | Zwei Schreiber über Prozesse. | Entscheidung vor Schritt 3 |

Die Stop-Regel greift nicht: Befund 8 steht schon im Plan (Z. 270). Ob eine veröffentlichte Fassung betroffen ist, habe ich nicht geprüft.

### Frühere Befunde (Modus „loesung“)

- **1:** teilweise. Fünf Arten mit Bindung und Stufe, nicht entschieden; `owner` undicht (2) und ohne Fenster leer (3).
- **2:** teilweise. E22 berichtigt, Grenze benannt; nicht in A11 und A23 gezogen, Ausnahme für `settings.set` noch „offen“.
- **4:** offen. „Revision“ und die Stufe von `minimap` stehen unter „Offen“ (Z. 794).
- **5:** offen. E29 gegen E56 unverändert, `work/` ungedeckt.
- **11:** teilweise. Nur „eine Nachricht trägt keine Stufe“; Breite und Sub-Agenten des Herstellers fehlen.

### Entscheidungen des Nutzers

1. Ist das Stufenmodell eine Sicherheitsgrenze oder ein Gurt? Empfehlung: Gurt gegen kooperative und irrende Agenten, als Satz an A11, A23, E31, E51, E56, E61; dazu ein Journal jeder Erteilung.
2. Bleibt `--level control` an der CLI? Empfehlung: nein, höchstens `see`; `control` im Fenster oder als Rückfrage am Terminal von `minimap serve`.
3. Wer ist `owner`? Empfehlung: das Fenster samt vertrauter Erweiterungen, so benannt.
4. Was darf der Besitzer ohne Fenster? Empfehlung: A4 ausdrücklich ohne A23 und ohne profilweite Wirkung.
5. Welche Einstellungen tragen Rechte? Empfehlung: ein Merkmal je Definition; nie im Projektordner, Prüfung auch beim Lesen.
6. Stufe für Sessions ohne Agenten? Empfehlung: nur Register mit Frist; Revision ohne Gedächtnis.
7. Nachrichten zwischen Agenten? Empfehlung: die kleinere Stufe der Kette, Budget je Agent und Tag.
8. Gerät? Empfehlung: feste Liste von Operationen, Bindung je Ordner, `/prompt` als eigenes Ticket vorziehen.
9. Kit? Empfehlung: Minimap führt ein Kit aus dem Projekt nie aus; Abschnitt an E68 angleichen.
