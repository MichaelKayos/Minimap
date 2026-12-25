# 44: Was nur der Mensch auslöst: Abweisung am Tor

**What to build:** Das Tor nimmt eine Operation mit dem Merkmal „nur der Mensch“ nur von `owner` an und weist sie für jeden anderen Aufrufer mit einem geschlossenen Grund ab, gleich mit welcher Stufe.

**Type:** task

**Blocked by:** 43, 40, 35, 39, 45, erweiterungen/96, erweiterungen/97

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 3 · Entscheidungen 84, 85, 87, 107

**Anforderungen:** A3, A4, A23

Baut auf Pull Request #351 auf: Die Frage „wer darf überhaupt“ steht dort schon für `callers: 'own-runs'` (`open` in `src/main/agent-api/gate.ts`, vor Eingabe und Register), und `available` nutzt dieselbe Funktion. Dieses Ticket erweitert beide, statt einen zweiten Weg zu bauen. Die Operationen dieses Tickets stehen im Katalog des Kerns (E146). Geteilte Dateien: `gate.ts` mit 38 und 43; `src/shared/agent-api/kernel-operations.ts`, `src/main/agent-api/handlers.ts` und die Zeile `AGENT_API_VERSION` in `src/shared/agent-api/define-operation.ts` (nach #351 `1.3`; eine neue Operation erhöht die Nebennummer) mit 34, 39, 42, 45 und workflow-board/67. Reihenfolge der Schreiber an diesen Dateien, als Blocker gesetzt: 34, 39, workflow-board/67, 45, 44, 42.

**Wartet auf:** Pull Request #351 in `main` (E109, E143)

## Abnahmekriterien

- [ ] Ein Aufrufer der Art `minimap-agent` oder `external` bekommt für eine Operation mit Merkmal einen eigenen geschlossenen Grund, auch mit der Stufe `control`. Der Grund ist ein allgemeiner Grund des Tors (`AGENT_API_REASONS`, mit Klasse und Wort in beiden Sprachen). Das Tor gibt ihn ohne Anfrage an den Nutzer, an der Stelle, an der es seit Pull Request #351 Operationen nur für eigene Läufe mit `no-access` abweist.
  - Prüfung: critical · Test je Art und Stufe; Test: im Register ist danach keine Anfrage offen · manual
- [ ] Zugriff erteilen, eine Stufe heben, Client-Tokens anlegen und widerrufen sind Operationen mit Merkmal; das Fenster ruft sie durch das Tor, die alten Routen entfallen oder zeigen darauf.
  - Prüfung: standard · Bestehende Tests der Karte im Fenster und der Token-Verwaltung laufen · manual
- [ ] `gate.available` nennt Operationen mit Merkmal nur einem Aufrufer der Art `owner`; daraus folgen `tools/list`, der Rahmen `list` der Tür, die Hilfe der CLI und `catalog.list`.
  - Prüfung: standard · Test mit `owner` und `external` an `gate.available` und über `catalog.list` · manual
- [ ] Die Befehle `minimap token …` und `minimap stop` bleiben die benannte Ausnahme: Sie laufen an der Tür, nicht durch das Tor, und nur an einem interaktiven Terminal (A3).
  - Prüfung: review · Test: derselbe Befehl ohne interaktives Terminal wird abgewiesen · manual

## Comments
