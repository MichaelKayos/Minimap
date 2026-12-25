# 38: Ströme als Operationsart im Katalog

**What to build:** Der Katalog bekommt neben dem Aufruf mit Ergebnis eine zweite Art, den Strom: Ein Eintrag mit dieser Art liefert eine Momentaufnahme mit Folgenummer und danach Änderungen, über die lokale Tür, die CLI und das Fenster.

**Type:** task

**Blocked by:** 24, 30

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 1 · Entscheidungen 76, 104, 107

**Anforderungen:** A2, A5

Baut auf Pull Request #351 auf: Operationen aus Kern-Erweiterungen (agenten-zugriff/24) und Aufrufe mit `id`, `cancel` und Abbruchsignal bis in den Handler (agenten-zugriff/30; `src/shared/agent-api/door-connection.ts`, `src/main/agent-api/door.ts`, `src/main/agent-api/gate.ts`). Vorbild für eine Frage, die offen bleibt, ist die lange Abfrage des Rahmens `list` (`src/shared/agent-api/door-list.ts`). `tools/list` entsteht an zwei Stellen aus `agentApiTools` (`src/shared/agent-api/mcp-face.ts`): am Endpunkt (`src/main/agent-api/mcp-server.ts`) und über stdio (`src/main/adapters/agent-api-stdio/serve.ts`); der Filter für Ströme gehört dorthin, nicht in `gate.available`. Vorbild ist Konzept 2 aus dem App-Server von Codex im Plan („Ströme mit Wiedergabe“). Die neue Art erhöht die Nebennummer von `AGENT_API_VERSION` (nach #351 `1.3`). Geteilte Dateien: `src/shared/agent-api/define-operation.ts` mit 40 und `gate.ts` mit 43, die beide nach diesem Ticket laufen; `src/main/app/minimap-cli.ts` mit 32 bis 35.

**Wartet auf:** Pull Request #351 in `main` (E109, E143)

## Abnahmekriterien

- [ ] `defineOperation` nimmt die Art „Strom“ mit je einem Schema für Momentaufnahme und Änderung; ein Strom ohne beide Schemas lässt der Typ nicht zu. Die übrigen Felder des Eintrags aus Pull Request #351 (`reasons` als Objekt „Grund → Klasse“, `publishedInput`, `callers`) gelten für beide Arten.
  - Prüfung: standard · Unit-Test und Typtest in `tests/unit/shared/agent-api/` · manual
- [ ] Ein Aufrufer an der lokalen Tür abonniert einen Strom, bekommt zuerst die Momentaufnahme mit `seq` und dann die Änderungen in Folge. Nach dem Abbestellen oder dem Ende der Verbindung hält der Kern keinen Abonnenten mehr. Der Strom läuft als Aufruf mit `id` (agenten-zugriff/30): Heute gehört zu jeder `id` genau eine Antwort; ein Strom schickt mehrere Zeilen mit derselben `id`, `{ cancel: <id> }` bestellt ihn ab, und die Frist des Clients für eine Antwort (`doorAnswerWithin`) beendet ihn nicht. Einen zweiten Weg neben `id` und `cancel` gibt es nicht.
  - Prüfung: standard · Test mit einem Strom aus `tests/fakes/`: Zahl der Abonnenten ist nach dem Trennen 0; Test: abbestellen mit `cancel`; Strom neben einem Aufruf auf derselben Verbindung · manual
- [ ] Wer zu weit zurückliegt, bekommt `missed` und eine neue Momentaufnahme, nie eine Lücke ohne Zeichen.
  - Prüfung: review · Test mit überlaufendem Puffer · manual
- [ ] Das Tor prüft Aufrufer und Stufe beim Abonnieren und beendet den Strom mit einem geschlossenen Grund, wenn die Erteilung endet. Er endet ebenso mit `access-revoked`, wenn das Token je Session endet, und mit `extension-off`, wenn die Kern-Erweiterung der Operation ausgeht, wie das Tor seit Pull Request #351 laufende Aufrufe beendet. Einen Strom mit `callers: 'own-runs'` abonniert nur ein eigener Lauf.
  - Prüfung: critical · Test: Erteilung mit Frist läuft ab, der Strom endet, kein weiteres Element kommt an; Test: Token endet, Erweiterung geht aus, ein fremder Aufrufer bekommt `no-access` · manual
- [ ] Die CLI gibt einen Strom mit `--json` zeilenweise aus und endet bei Strg+C mit Exitcode 0. MCP bietet einen Strom nicht als Werkzeug an. Die Liste des Tors (`gate.available`, Rahmen `list` der Tür) nennt ihn weiter, denn die Hilfe der CLI liest sie.
  - Prüfung: standard · Test des CLI-Gesichts; `tools/list` am Endpunkt und über stdio enthält keinen Strom, die Hilfe der CLI nennt ihn · manual

## Comments

- 2026-12-25 (Entscheidung des Art-Directors): Den Weg eines Stroms über das Fenster, den „What to build“ nennt, baut 43; ein Kriterium hier gibt es dafür nicht.
- 2026-12-25 (Entscheidung des Art-Directors, der Nutzer kann widersprechen): Schaltet der Nutzer „Seite mitsenden“ aus, endet jeder laufende Strom mit Inhalt der Seite sofort mit einem geschlossenen Grund, wie beim Ende einer Erteilung. Heute prüft das Tor die Einstellung nur beim Abonnieren, und kein Strom trägt Inhalt der Seite. Das Ticket, das den ersten solchen Strom baut, bekommt dafür ein Kriterium; ein Ticket gibt es noch nicht, die Spec [Agenten-API](../specs/agenten-api.md) nennt `view.watch` als späteren Fall.
