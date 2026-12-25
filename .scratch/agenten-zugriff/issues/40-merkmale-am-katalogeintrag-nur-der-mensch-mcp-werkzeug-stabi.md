# 40: Merkmale am Katalogeintrag: nur der Mensch, MCP-Werkzeug, Stabilität, zerstörend

**What to build:** `defineOperation` bekommt vier Merkmale: ob nur der Mensch die Operation auslöst, ob sie als MCP-Werkzeug erscheint, ob sie stabil oder experimentell ist und ob sie zerstörend ist (E114). `callers: 'own-runs'` aus Pull Request #351 bleibt daneben bestehen.

**Type:** task

**Blocked by:** 24, 26, 38

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 1 · Entscheidungen 104, 107, 114, 145, 186

**Anforderungen:** A2, A23

Die Namen der Felder legt das Ticket fest; der Plan nennt keine. Stand nach Pull Request #351 (`src/shared/agent-api/define-operation.ts`, Fassung `1.3`): `reasons` ist ein Objekt „Grund → Klasse“, dazu kamen `longestWaitMs`, `publishedInput` und `callers?: 'own-runs'`. Mit `callers` weist das Tor ab und blendet aus (`open` und `available` in `src/main/agent-api/gate.ts`). Wer rufen darf, kann ein Feld bleiben: `callers` um „nur der Mensch“ erweitert statt eines zweiten Wahrheitswerts; E120 und E125 nennen weitere Grenzen je Art. Die Auswahl der MCP-Werkzeuge gehört in `agentApiTools` (`src/shared/agent-api/mcp-face.ts`), das der Endpunkt und der stdio-Server nutzen, nicht in `gate.available`: Dessen Liste liest auch die Hilfe der CLI. Neue Felder erhöhen die Nebennummer von `AGENT_API_VERSION`. Geteilte Datei mit 38: `define-operation.ts`; dieses Ticket läuft danach.

**Wartet auf:** Pull Request #351 in `main` (E109, E143)

## Abnahmekriterien

- [ ] Die vier Merkmale stehen am Eintrag mit Vorgaben: nicht nur der Mensch, kein MCP-Werkzeug, experimentell, nicht zerstörend. Jede Operation, die der Katalog beim Bau dieses Tickets hat, ist als MCP-Werkzeug gekennzeichnet: die 16 aus Pull Request #351 (drei `view.*`, 13 `interactions.*`) und `core.status`, wenn 34 schon gebaut ist. Ein Strom (38) trägt das Merkmal nie.
  - Prüfung: standard · Test je Aufrufer (eigener Lauf, `external`): `tools/list` nennt am Endpunkt und über stdio vor und nach der Änderung dieselben Werkzeuge · manual
- [ ] Jedes Merkmal ist ein Feld des Eintrags, das `catalog.list` je Operation nennen kann; den Test über `catalog.list` bringt 39, das nach diesem Ticket läuft.
  - Prüfung: standard · Unit-Test am Eintrag · manual
- [ ] Ändert sich das Schema einer als stabil gekennzeichneten Operation gegen die veröffentlichte Fassung, scheitert ein Test. Der Vergleich schließt `publishedInput` ein, wo eine Operation es nennt: Es ist seit Pull Request #351 das Schema der Eingabe, das `tools/list` zeigt.
  - Prüfung: review · Test mit einem absichtlich geänderten Schema · manual
- [ ] Das Merkmal „nur der Mensch“ wirkt in diesem Ticket noch nicht am Tor; das baut 44.
  - Prüfung: standard · Hinweis im Doc-Kommentar des Felds · manual
- [ ] Das Merkmal „zerstörend“ bestimmt bei einem MCP-Werkzeug `destructiveHint`; heute gilt der Hinweis für jede Operation mit der Wirkung `write` (`src/shared/agent-api/mcp-face.ts`). Keine der 16 Operationen aus Pull Request #351 trägt das Merkmal (E114, E186: Das Merkmal trägt nur, was Daten endgültig löscht): Die sechs schreibenden `interactions.*`, die heute `destructiveHint: true` zeigen, wechseln auf `false`.
  - Prüfung: standard · Test: schreibende Operation ohne Merkmal hat `destructiveHint: false`; Test: die sechs schreibenden `interactions.*` zeigen `false` · manual
- [ ] „Nur der Mensch“ und `callers: 'own-runs'` schließen einander aus (E145): Eine Operation nur für eigene Läufe ruft das Fenster nicht. Der Typ lässt beides an einem Eintrag nicht zu.
  - Prüfung: review · Typtest: ein Eintrag mit beiden übersetzt nicht · manual

## Comments
- 2026-12-25 (Entscheidung des Nutzers): E271: `autopilots.withdraw` trägt das Merkmal „zerstörend“ nicht.
