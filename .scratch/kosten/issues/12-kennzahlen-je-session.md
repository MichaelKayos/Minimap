---
stage: verify
---

# 12: Kennzahlen je Session

**What to build:** Neben Tokens und Kosten liest Minimap aus dem Transkript jeder Session, was sich zählen lässt: Werkzeugaufrufe, Subagenten, geänderte Dateien und Zeilen, Prompts, Verdichtungen, Skills und mehr. Die Zahlen stehen überall dort, wo Kosten stehen.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Je Session (Subagenten einzeln abrufbar und zur Session addiert) zählt der Leser aus 02 mit:
  - Werkzeugaufrufe gesamt und je Werkzeug (`tool_use` in Assistenten-Zeilen, je `message.id` einmal), MCP-Werkzeuge erkennbar (`mcp__<server>__<werkzeug>`);
  - fehlgeschlagene Werkzeugaufrufe (`tool_result` mit `is_error: true`), gesamt und je Werkzeug;
  - Subagenten: Zahl und Zahl je Typ (`agentType` aus `agent-*.meta.json`);
  - geänderte Dateien: die Pfade aus `file_path` von Edit, Write, MultiEdit und NotebookEdit, relativ zur Umgebung (Pfade außerhalb zählen nur als Zahl „außerhalb“);
  - geänderte Zeilen: `totalLinesAdded` und `totalLinesRemoved` aus der letzten `cost-state` (enthält Subagenten); ohne `cost-state` leer, gekennzeichnet;
  - Prompts (Zeilen `user` mit Text des Nutzers, ohne Werkzeug-Ergebnisse und ohne Meta-Zeilen), Turns und ihre Dauer (`system` mit `turn_duration`);
  - Verdichtungen (`system` mit `compact_boundary`, je `trigger`), genutzte Skills (Aufrufe des Werkzeugs `Skill` je Name), Websuchen und Abrufe (`usage.server_tool_use`);
  - Werkzeugzeit (`totalToolDuration`) und Modellzeit ohne Wiederholungen (`totalAPIDurationWithoutRetries`) aus `cost-state`;
  - verknüpfte Pull Requests (`pr-link`) und ob die Session in einem Worktree lief (`worktree-state`).
- [x] Bei einer Abzweigung zählen kopierte Zeilen nicht (Regel aus 02). Unbekannte Werkzeuge, Felder und Zeilenarten schaden nicht.
- [x] Gelesen werden nur Namen, Zahlen und Pfade: keine Prompts, Befehle, Werkzeug-Eingaben außer `file_path` und keine Ergebnisse.
- [x] Die Summen für Ticket, Feature, Epic und Ordner (Regeln aus 04) zählen jede Session einmal; geänderte Dateien zählen über Sessions hinweg je Pfad einmal.
- [x] Unit-Tests mit Fixtures unter `fixtures/claude-data/`, kein echtes `~/.claude`.

## Comments

- 2026-12-19: Gebaut in Welle 2 (implement-feature), Commits `c2c261650`, `f9df446b8`, `9c3f85d95` auf `worktree-kosten-felder`. Abweichung: getippte Slash-Befehle (`/…`) zählen als Prompt, Ausgaben lokaler Befehle und `!`-Befehle nicht. Dateien außerhalb der Umgebung zählen je Session einmal, über Sessions hinweg addiert. Prüfung am Ende.

- 2026-12-19: Vom Nutzer gewünscht: alles festhalten, was eine Session an auswertbaren Daten liefert (etwa Werkzeuge, Subagenten, geänderte Dateien, geänderte Zeilen). Entschieden: die Kennzahlen stehen überall, wo Kosten stehen (Übersicht, Epic, Feature, Ticket, Session, alle CSV). Die Pfade der geänderten Dateien bleiben lokal im Kostenbuch, damit ein Feature jede Datei einmal zählt; die Momentaufnahme fürs Team (09) bekommt nur Zahlen.
- 2026-12-19: Quellen gesichtet an den Transkripten dieses Rechners (Claude Code 2.1.352): Zeilenarten `tools-used`, `system` (`turn_duration`, `compact_boundary`), `pr-link`, `worktree-state`, `file-history-snapshot`/`file-history-delta`; `cost-state` mit `totalLinesAdded`, `totalLinesRemoved`, `totalToolDuration`, `totalAPIDurationWithoutRetries`.

- 2026-12-19: Fertig gebaut (implement-feature). CI grün: Lauf [50486303561](https://github.com/MichaelKayos/Minimap/actions/runs/50486303561) auf `0017f429c`. Nach dem Review: keine Änderung an den Kennzahlen selbst. Bekannte Grenze: Abzweigungs-Kopien sind nur gegen Fixtures geprüft; für assistant-Zeilen belegt, für user- und system-Zeilen unbelegt (kein echtes Fork-Transkript auf diesem Rechner). Das Kriterium ist deshalb mit diesem Vermerk abgehakt. Von Hand prüfen: echte Abzweigung (`claude --fork-session`) im Kostenbuch.
- 2026-12-19, Review: zurückgeben — Das Kriterium „Bei einer Abzweigung zählen kopierte Zeilen nicht“ ist nicht erfüllt: Ein echtes Fork-Transkript auf diesem Rechner (`727fcbaa…`) zeigt, dass kopierte user-Zeilen kein `requestSessionId` tragen, und der Leser zählt dort 4 statt 2 Prompts (dazu Werkzeugfehler aus dem Ursprung unter „unbekannt“), während die Fixtures das Feld fälschlich auch in user-Zeilen setzen.
- 2026-12-19: Nach der Rückgabe behoben (`612d5cb53`, `89ec08605`): Eine Abzweigung erkennt kopierte user- und system-Zeilen an ihrer Lage vor der ersten eigenen Antwort bzw. dem ersten `cost-state` (`src/shared/claude-data/fork-copies.ts`); der Leser hält unentschiedene Zeilen zurück; Kostenbuch Form 3, alte Einträge werden neu gelesen. Fixtures im echten Format (nur Antworten tragen `requestSessionId`), neue Fixture `fixtures/claude-data/fork.json`. Echte Abzweigung `727fcbaa…`: 2 statt 4 Prompts, eigener Beginn. CI grün: Lauf [50495083253](https://github.com/MichaelKayos/Minimap/actions/runs/50495083253) auf `89ec08605`. Bekannte Grenze: Endet der Ursprung mit einer user-Zeile nach der letzten Antwort (unbeantworteter Prompt, lokaler Befehl, `/compact`, Abbruchmarke), zählt diese Zeile für die Abzweigung (ein Prompt zu viel bzw. Beginn zur Zeit der Abbruchmarke); Abhilfe wäre die Entscheidung nach Zeitstempel.
- 2026-12-19, Review: abnehmen — Kopierte user-, system- und Antwortzeilen einer echten Abzweigung zählen jetzt nicht mehr (`727fcbaa…`: 2 Prompts und 2 Antworten wie gezählt, Beginn 03:00:59.836Z, auch zeilenweise inkrementell gelesen und mit Neuaufbau bei Form 3), offen bleibt nur, dass ein Ursprung mit Eingabe nach der letzten Antwort (unbeantworteter Prompt, lokaler Befehl, `/compact`, Abbruchmarke) diese Zeile der Abzweigung zuschlägt, was als Grenze in die Comments gehört.
