# 46: Rückfrage zur Stufe im Terminal von `minimap serve`

**What to build:** `minimap serve` zeigt offene Anfragen auf Zugriff im Terminal und nimmt die Antwort des Menschen an; so erteilt der Nutzer `control` ohne Fenster.

**Type:** task

**Blocked by:** 33, 35, 45, 30

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 3 · Entscheidungen 23, 85, 87, 97

**Anforderungen:** A3, A11, A23, A25

Strg+C und das Schließen des Terminals regelt 33. Geteilte Dateien mit 32 bis 35: `src/main/app/minimap-cli.ts`, `src/main/app/agent-door-parts.ts`. Dazu `src/shared/agent-api/door-frames.ts`: Die Rückfrage ist ein weiterer Rahmen der Tür neben Aufruf und `list` (`readDoorRequest`), wie `stop` (33) und die Verwaltung der Tokens (35). Für die Frage des `serve`-Prozesses nach offenen Anfragen gibt es seit Pull Request #351 zwei Vorbilder an der Tür: die lange Abfrage des Rahmens `list` (`offered` in `src/main/agent-api/door.ts`, `LIST_WAIT_MS`) und Aufrufe mit `id`, `cancel` und `longestWaitMs` (agenten-zugriff/30). Das Ticket nimmt eines davon oder einen Strom aus 38, keinen weiteren Weg. Dem Aufrufer antwortet das Register weiter sofort mit `access-pending` (`check` in `src/main/agent-api/access-register.ts`).

**Wartet auf:** Pull Request #351 in `main` (E109, E143)

## Abnahmekriterien

- [ ] Fragt ein Aufrufer mit Client-Token nach einer Stufe, die er nicht hat, zeigt das Terminal von `serve` Halter, Ordner, Stufe und die Fristen zur Wahl (`15m`, `1h`, bis zum Ende des Kerns), auf Deutsch und Englisch aus dem Katalog `src/shared/i18n/`. Nur eine ausdrückliche Zustimmung erteilt.
  - Prüfung: standard · E2E mit einem Pseudo-Terminal unter Windows, macOS und Linux · manual
- [ ] Nur die Verbindung des `serve`-Prozesses kann antworten. Ein zweiter Prozess an der Tür, der eine Antwort schickt, wird abgewiesen.
  - Prüfung: critical · Test mit einem zweiten Client an der Tür · manual
- [ ] Läuft `serve` ohne interaktives Terminal, zeigt es keine Rückfrage, und die Anfrage bleibt offen (A25).
  - Prüfung: critical · Test mit umgeleitetem stdin · manual
- [ ] Ist zugleich ein Fenster offen, kann die Karte im Fenster antworten; die erste Antwort gilt und schließt die Anfrage an der anderen Stelle.
  - Prüfung: review · Test beider Reihenfolgen · manual

## Comments
