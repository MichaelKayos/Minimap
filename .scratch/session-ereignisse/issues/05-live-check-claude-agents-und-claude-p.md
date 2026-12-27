---
stage: verify
---
# 05: Live-Check: Listet `claude agents` Prozesse von `claude -p`?

**What to build:** Mit einer echten Installation von Claude Code nachsehen, ob `claude agents --json` (mit und ohne `--all`) einen laufenden Prozess von `claude -p --session-id <id>` listet, und das Ergebnis bei Q11 in `spec.md` festhalten.

**Type:** task

**Status:** ready-for-agent — am 18. Dezember 2026 vom Agenten mit Zustimmung des Nutzers geprüft; die Bestätigung des Laufs durch den Nutzer steht noch aus

Plan: [spec.md](../spec.md), Q11. Native Claude-Sessions: `src/main/adapters/claude-native/`; Abfrage: `src/main/sessions/activity.ts`, Port `src/main/ports/claude-cli.ts` (`listAgents`).

## Abnahmekriterien

- [x] Für einen laufenden `claude -p --session-id <id>`-Prozess ist belegt, ob `claude agents --json` ihn listet, mit welcher `sessionId`, welchem `kind` und welchem Status; ebenso mit `--all` nach seinem Ende. Version von Claude Code und System stehen dabei.
  - Prüfung: critical · Ausgabe von `claude agents --json` (gekürzt, ohne Inhalte) unter `## Comments`; der Nutzer bestätigt den Lauf · manual
  - Beleg: Lauf vom 18. Dezember 2026, Claude Code 2.1.352, Linux; Ausgabe unter `## Comments`. `claude agents --json` listet den laufenden Prozess mit `kind: "interactive"` und `status: "busy"`; nach seinem Ende steht er weder ohne noch mit `--all` in der Liste (29 Einträge, 0 Treffer). Der Nutzer bestätigt noch.
- [x] Das Ergebnis steht als Nachtrag mit Datum bei Q11 in `spec.md`. Listet `claude agents` die Prozesse nicht, bleibt die Regel aus Q11 als Schutz bestehen; listet es sie, nennt der Nachtrag den Unit-Test aus [02](02-native-sessions-melden-status-und-ende.md), der die Doppelmeldung verhindert.
  - Prüfung: review · Nachtrag und Kriterium in 02 widersprechen sich nicht · manual
  - Beleg: Nachtrag vom 18. Dezember 2026 bei Q11 in `spec.md`; er nennt den Unit-Test „eine native Kennung, die claude agents auch listet, meldet die CLI-Seite nicht; die einer Erweiterung schon (Q11)“ in `tests/unit/main/sessions/sessions-events.test.ts` und den Block „Keine Doppelmeldung (Q11)“ in `session-events.test.ts`.

## Comments

- 2026-12-18: Live-Check durch den Agenten mit Zustimmung des Nutzers (Claude Code 2.1.352, Linux, leerer Ordner im Scratchpad). `claude -p --session-id edc11372-ae37-4800-a735-c53ea07faace "…"` lief etwa 3 s (Ausgang 0). Gekürzte Ausgabe von `claude agents --json` währenddessen:

  ```json
  [{"sessionId":"edc11372-ae37-4800-a735-c53ea07faace","kind":"interactive","status":"busy","cwd":"<scratch dir>"}]
  ```

  Nach dem Ende listete `claude agents --json` die Session nicht, auch nicht mit `--all` (29 Einträge, 0 Treffer). Ergebnis: `claude agents` listet laufende `claude -p`-Prozesse als `kind: "interactive"`; der Filter aus Q11 ist nötig. Der Nutzer bestätigt den Lauf noch.
