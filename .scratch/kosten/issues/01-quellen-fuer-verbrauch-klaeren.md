---
stage: verify
description: "Welche Quellen melden Tokens und Kosten einer Session, und woran lässt sich jede Antwort genau einmal zählen?"
---

# 01: Quellen für Verbrauch und Kosten klären

**What to build:** Klären, wo Claude Code Tokens und Kosten einer Session meldet, und wie sie sich ohne Doppelzählung lesen lassen. Daraus entstehen die Regeln für den Leser (02) und die Preistabelle (03).

**Type:** research

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Für das Transkript der Session, die Subagenten-Transkripte, `claude agents --json` und weitere Orte (etwa `~/.claude/`) ist festgehalten, welche Felder zu Verbrauch und Kosten sie haben. Belegt mit Ausschnitten aus Claude Code 2.1.x unter Windows. macOS und Linux sind vermerkt, wenn nicht geprüft.
- [x] `costUSD`: Wo steht das Feld, in welchen Versionen, und ist es ein echter Betrag oder nur Text in einem Werkzeug-Ergebnis? Bei der Sichtung kam es in 141 Transkripten vor, ohne dass klar ist, wo.
- [x] Die Zeile `cost-state` ist beschrieben: wann Claude Code sie schreibt (Ende, `/cost`, Fortsetzen, Verdichten), ob sie Subagenten enthält, ob `totalDuration` und `totalAPIDuration` nach Fortsetzen weiterzählen, ab welcher Version es sie gibt und was in Transkripten ohne sie fehlt (5 von 84 in diesem Repo).
- [x] Provider, Modell und Effort sind beschrieben: welche Werte `api-request-route.provider` und `credential` annehmen (Anthropic, Bedrock, Vertex, API-Schlüssel, Anmeldung), wann `requestedModel` und `message.model` voneinander abweichen (Ersatzmodell) und welche Werte `effort` und `perTurnEffort` haben. Für Gemini-Sessions ist geklärt, ob und wo deren Dateien Tokens, Modell und Effort melden; gibt es keine, zeigt Minimap sie als „keine Verbrauchsdaten“.
- [x] Der Schlüssel für die Doppelzählung ist geklärt: `message.id` je Antwort, auch über *Fortsetzen* (`--resume`, `--continue`) und kopierte Verläufe hinweg. Außerdem: Was bedeutet `usage.iterations`?
- [x] Geklärt ist, ob der Verbrauch von Subagenten auch im Transkript der Session steht (dann würde er doppelt gezählt) oder nur in `subagents/`.
- [x] Geklärt ist, wann Claude Code Transkripte löscht (`cleanupPeriodDays`) und wo Sessions aus Git-Worktrees liegen (vgl. `worktree-management/01`, früher `integrationen/06`).
- [x] Die Antwort steht unter `## Answer` und in `research/verbrauch-quellen.md`. Die Tickets 02, 03 und 05 sind danach angepasst.

## Answer

Belegt in [research/verbrauch-quellen.md](../research/verbrauch-quellen.md): Linux, Claude Code 2.1.352, Transkripte aus 2.1.337 bis 2.1.352. Windows nur aus dem Vorbefund, macOS ungeprüft.

**Für den Leser (02)**
- Tokens nur aus `assistant`-Zeilen (`message.usage`) im Transkript der Session und in `subagents/agent-*.jsonl`. Jede `message.id` zählt einmal; ihre Wiederholungen tragen dieselbe `usage`. Zeilen mit `message.model: "<synthetic>"` überspringen.
- Felder: `input_tokens`, `output_tokens` (enthält `output_tokens_details.thinking_tokens`, nicht addieren), `cache_read_input_tokens`, `cache_creation.ephemeral_5m_input_tokens` und `ephemeral_1h_input_tokens`, `server_tool_use.web_search_requests` und `web_fetch_requests`. `usage.iterations` nicht zusätzlich zählen; bisher stets ein Element mit denselben Werten.
- Subagenten stehen nicht im Transkript der Session. `toolUseResult.usage` und `totalTokens` des Agent-Werkzeugs nicht lesen (nur letzte Antwort, sonst doppelt).
- Abzweigungen (`--fork-session`) kopieren den Verlauf mit gleichen `message.id`s in eine neue Datei. Kopierte Zeilen tragen `requestSessionId` ≠ `sessionId` und werden übersprungen; zusätzlich gilt `message.id` über alle Dateien der Umgebung einmal. Fortsetzen und Verdichten bleiben in derselben Datei; `/clear` beginnt eine neue.
- Gemeldet: die **letzte** Zeile `cost-state` (ohne Zeitstempel). Sie enthält Subagenten, Verdichtungen und Hintergrundaufrufe (z. B. Haiku), die in keinem Transkript stehen, und liegt deshalb über der Summe der Antworten (gesehen: +12 % Ausgabe-Tokens). Bei einer Abzweigung enthält sie die Kosten des Ursprungs.
- `cost-state` wird erst am Ende eines Laufs geschrieben (und beim Fortsetzen wiederholt). Laufende und abgebrochene Sessions haben keine; dann gilt: gemeldet leer, Laufzeit aus Zeitstempeln.
- Modellzeit kann größer sein als Laufzeit (parallele Subagenten).
- Provider und Anmeldung aus `api-request-route` (je Session, nicht je Antwort), Modell aus `message.model`, Effort aus `effort` (`low`, `medium`, `high`; `perTurnEffort` war immer gleich).
- Worktrees: Eine Session gehört zur Umgebung, wenn ein `cwd` ihrer Zeilen in der Umgebung oder einem ihrer Git-Worktrees liegt, oder wenn `worktree-state.worktreeSession.originalCwd` dort liegt. Gesucht wird in allen Projektordnern der Umgebung und ihrer Worktrees (Ordnername: jedes Zeichen außer A–Z, a–z, 0–9 wird `-`). Transkripte ziehen beim Betreten und Verlassen eines Worktrees um, also nach Session-ID führen, nicht nach Pfad.

**Für die Preistabelle (03)**
- Gemeldete Beträge sind von Claude Code nach **Listenpreis** berechnet (`costBasis: "list"`), auch bei Abo-Anmeldung.
- `service_tier`, `speed` und `inference_geo` hatten immer `standard`, `standard` und `global`. Aufschläge dafür ausdrücklich auslassen; andere Werte als „Preis unbekannt“ behandeln.
- Cache schreiben 5 min und 1 h getrennt; Websuche je Anfrage.
- Modell-IDs ohne Datum-Endung (`claude-opus-5-5`, `claude-fable-5-2` …). `hasUnknownModelCost` in `cost-state` zeigt, dass Claude Code selbst ein Modell nicht bepreisen konnte.
- Provider bisher nur `anthropic`/`login` (Windows auch `none`).

**Für das Kostenbuch (05)**
- Schlüssel ist die Session-ID. Claude Code löscht Transkript und `subagents/` gemeinsam, wenn sie älter als `cleanupPeriodDays` sind (Vorgabe 30, Minimum 1; Desktop-Sessions bleiben).
- „Transkript gelöscht“ erst, wenn die Session in keinem Projektordner der Umgebung mehr liegt, weil Dateien umziehen.
- Da `cost-state` erst am Ende kommt, muss ein Eintrag „gemeldet: noch offen“ später ergänzt werden können.
- Für die Doppelungsprüfung über Abzweigungen die gezählten `message.id`s je Session speichern (oder die Abzweigung über `requestSessionId` erkennen).

## Comments

- 2026-12-19: Triage für den Bau (implement-feature, PR #118): Vom Nutzer angenommen mit den Lücken oben: Belege aus Linux (2.1.352) und dem Windows-Vorbefund; macOS, `/cost`, Bedrock, Vertex, API-Schlüssel und echte Gemini-Dateien bleiben ungeprüft. Unbekannte Provider zählen als „unbekannt“, Gemini zeigt „keine Verbrauchsdaten“. Entschieden: Abzweigungen ziehen die gemeldeten Kosten des Ursprungs ab, wenn er bekannt ist, sonst „enthält Ursprung“; Verdichtungen aus `model-calls/calls.jsonl.record` zählen nicht zur Schätzung. Tickets 02, 03 und 05 sind angepasst. Zur Nachprüfung.

- 2026-12-18: Vorbefund aus den Transkripten dieses Repos (Claude Code 2.1.345, Windows): `costUSD` steht in Zeilen `{"type":"cost-state"}` je Modell unter `modelUsage`, dazu `totalCostUSD`, `startTime`, `totalDuration`, `totalAPIDuration`, `totalAPIDurationWithoutRetries`, `totalToolDuration`, `totalLinesAdded`, `totalLinesRemoved`, `hasUnknownModelCost`. Mehrere Zeilen je Transkript, Werte steigen, `startTime` bleibt über Fortsetzen gleich. Beispiel: Laufzeit 54 h bei 4,5 Tagen zwischen erstem und letztem Zeitstempel. In `subagents/` gab es keine `cost-state`. Noch nicht als Antwort bestätigt.

- 2026-12-19: Recherche unter Linux (Claude Code 2.1.352), siehe `research/verbrauch-quellen.md`. Der Vorbefund ist bestätigt, mit einer Korrektur: `cost-state` wird nicht laufend geschrieben, sondern am Ende eines Laufs. Die 3 von 65 Transkripten ohne sie gehören zu zwei laufenden und einer abgebrochenen Session; es liegt nicht an der Version. Neu: Abzweigen kopiert den Verlauf samt `message.id`s, und dessen `cost-state` enthält den Ursprung. Offen bleiben, deshalb nicht abgehakt:
  - Kriterium 1: Belege stammen aus Linux, nicht aus Windows. Windows kennt nur den Vorbefund zu `cost-state`, macOS ist ungeprüft.
  - Kriterium 3: Seit welcher Version es `cost-state` gibt, ist offen; die ältesten Transkripte hier sind von 2.1.337, und dort gibt es sie schon. Ob `/cost` eine Zeile schreibt, ist ungeprüft (kam nicht vor). Für 02 reicht das: Die letzte Zeile gilt.
  - Kriterium 4: Gesehen sind nur `provider: anthropic` und `credential: login`. Werte für Bedrock, Vertex und API-Schlüssel sind unbekannt, und `requestedModel` wich nie ab (kein Ersatzmodell gesehen). Gemini/Antigravity ist auf diesem Rechner nicht installiert; laut Minimaps Leser steht dort `model`, aber keine Tokens. Das ist ungeprüft.
  - Kriterium 8: Die Tickets 02, 03 und 05 sind noch nicht angepasst, die Vorschläge gehen an den Orchestrator.

- Ausgangspunkt ist die Recherche zur Anbindung an SDK und CLI in `.scratch/sessions/research/agent-sdk-integration.md` (Commit `704bf54`).
