---
stage: verify
---

# 26: Interaktionsseiten als Operationen der Erweiterung `interactions`

**What to build:** Die Werkzeuge von `minimap-interactions` werden Operationen, die die Kern-Erweiterung `interactions` zum Katalog beiträgt, mit Handlern über den vorhandenen Controller; sie laufen über den Server `minimap`, die lokale Tür und das Tor ([ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)).

**Type:** task

**Blocked by:** 23, 24, 25, 30

**Status:** ready-for-agent

Offene Fragen 2 (Namen) und 3 (Stufe, fremde Clients) der ADR vor dem Bau klären. `minimap-interactions` läuft bis 28 daneben weiter.

## Abnahmekriterien

- [x] Jedes der dreizehn Werkzeuge aus `INTERACTION_TOOLS` hat eine Operation mit Ein- und Ausgabe als Valibot-Schema (aus `interactionInputSchemas`), geschlossenen Gründen (aus `src/shared/interactions/reasons.ts`), Stufe und Wirkung; Namen nach der Entscheidung zu Frage 2; `AGENT_API_VERSION` steigt in der Nebennummer.
  - Prüfung: standard · Unit-Test: Katalog nennt alle, Schemas gleich den heutigen Eingaben · manual
  - Beleg: test · `interaction-operations.test.ts`: je Werkzeug eine Operation mit genau dem Schema aus `interactionInputSchemas`, Gründe des Vertrags, Stufe Ansicht, Fassung 1.3; ein fehlender Handler scheitert beim Übersetzen: bestanden · aa4ebf67e
- [x] Aufrufer und Besitz: Eine Operation kennt Session und Umgebung aus dem Aufrufer des Tors; Fragen gehören weiter ihrer Session, auch gespeicherte mit dem Besitzer `claude:<Session>` oder `codex:<Session>`.
  - Prüfung: review · Test mit gespeicherter Frage aus der alten Form, Wiederherstellung nach Neustart · manual
  - Beleg: test · `tests/unit/main/ipc/plugins/interactions/operations.test.ts`: fremde Session und anderer Anbieter `unauthorized`; nach dem Neustart findet jeder der Besitzer `claude:<Session>` und `codex:<Session>` seine gespeicherte Frage und denselben `requestKey`: bestanden · aa4ebf67e
- [x] Wartende Operation (heute `wait_for_response`, bis 30 s) über die Tür: Abbruch durch den Client, durch das Ende des Laufs und durch Ausschalten der Erweiterung; andere Aufrufe derselben Session warten nicht.
  - Prüfung: standard · Test über `memoryAgentDoor` mit zwei Aufrufen und Abbruch · manual
  - Beleg: test · `tests/unit/main/ipc/plugins/interactions/operations.test.ts` über `memoryAgentDoor`: anderer Aufruf während des Wartens, Abbruch durch den Client, Ende des Laufs (`access-revoked`), Ausschalten der Erweiterung und der Umgebung (`extension-off`): bestanden · aa4ebf67e
- [x] Die Anweisung des Servers `minimap` nennt den Skill `minimap-interactions` nur, wenn er eingeschaltet und die Erweiterung für den Ordner an ist (heute `MINIMAP_INTERACTIONS_SKILL`); `get_docs` und Beispiele nennen die neuen Namen.
  - Prüfung: standard · Test der Anweisung je Schalter · manual
  - Beleg: test · `tests/unit/main/ipc/plugins/interactions/operations.test.ts`: Anweisung je Schalter, jeder Pfad aus `DOC_PATHS` ohne alten Namen; `agent-api-stdio/run.test.ts`: der Server über stdio nennt sie beim Verbinden: bestanden · aa4ebf67e
- [x] Antwort und Gründe in der Hülle der Agenten-API (`{ apiVersion, ok, result | reason, detail? }`, 30): Eine Ablehnung nennt wie heute Feld, Regel und Prüfbericht; `reply-too-large` greift bei großen Antworten wie bei anderen Operationen.
  - Prüfung: standard · Test der Hülle je Operation · manual
  - Beleg: test · `tests/unit/main/ipc/plugins/interactions/operations.test.ts`: Hülle gegen das veröffentlichte Schema und die Obergrenze, Ablehnung mit Feld, Regel und Abschnitt der Doku, `check_failed` mit dem Prüfbericht. `reply-too-large` gibt `agentApiReply` für jede Operation (`mcp-face.test.ts`): bestanden · aa4ebf67e

## Comments

2026-12-23: Aus der Architekturprüfung: Die Hülle ohne Einzelheit hätte `path`, `rule` und `check` von `minimap-interactions` verloren; Kriterium 5 und Blocker um 30 ergänzt.

2026-12-24 (Umsetzung, Claude): Gebaut in aa4ebf67e. Lokal belegt; CI und E2E stehen noch aus.

- **Namen** (offene Frage 2): `interactions.capabilities`, `.create`, `.update`, `.wait`, `.responses`, `.state`, `.list`, `.close`, `.templates`, `.template`, `.create-from-template`, `.docs`, `.define-component`. Die ADR gibt nur `interactions.create` vor, die übrigen zwölf sind hier gewählt. Umbenennen nach der Veröffentlichung erhöht die Hauptnummer.
- **Stufe und Aufrufer** (offene Frage 3): Ansicht, nur für Läufe, die Minimap selbst führt (`callers: 'own-runs'`), ohne Rückfrage; die Freigabe ist die Wahl je Umgebung. Fremde Clients und Sessions im Terminal sehen die Operationen nicht und bekommen `no-access`; auch ein nicht erkannter Aufrufer sieht sie nicht (23df6d950). Nur solange die App nicht läuft, nennt der Server über stdio jedem den ganzen Katalog, wie seit 24. Terminal-Sessions haben noch kein Token mit Lauf; das schließt 27 an.
- Das Werkzeug heißt innen weiter wie bisher: Der Name gehört zur Idempotenz des `requestKey`, ein wiederholter Aufruf findet so über beide Server dieselbe Seite.
- Doku und Beschreibungen stehen einmal da und werden für `minimap` übersetzt; `minimap-interactions` nennt bis 28 die alten Namen. Inhalte und Vorlagen des Nutzers bleiben unverändert.
- Die Anweisung kommt nur über stdio, dem Weg der eigenen Sessions. Der Server am HTTP-Endpunkt nennt keine. Sie steht beim Verbinden fest; ein späterer Schalter des Skills wirkt ab dem nächsten Start.

2026-12-24 (Entscheidung, vom Koordinator weitergegeben): Der Nutzer hat die dreizehn Namen der Operationen `interactions.*` bestätigt („passt“). Damit ist die offene Frage 2 der ADR 0047 entschieden; am Code ändert sich nichts.
