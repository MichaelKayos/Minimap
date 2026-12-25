# 60: Gemini in der Inbox mit denselben Rechten

**What to build:** Ein Agent mit Gemini kann in der Inbox dasselbe wie einer mit Claude Code, mit demselben Schutz je Profil, auch mit Schreibrechten.

**Type:** task

**Blocked by:** 17

**Status:** ready-for-agent

Tabelle „Gleichstand der Anbieter in der Inbox“ in [17](17-codex-als-zweiter-provider.md) · `src/main/adapters/gemini-provider/turns.ts` · `src/shared/cli-calls/profiles.ts` (`ANTIGRAVITY_PROFILES`) · `src/main/adapters/folder-tools/server-run.ts`

Heute setzt der Turn nur `agy --mode plan`, `accept-edits` oder `auto`. Was `agy` dabei außerhalb des Ordners liest oder schreibt, ist nicht gemessen, und die Werkzeuge der Inbox (Version 2) kommen nicht an.

## Abnahmekriterien

- [ ] Gemessen und im Ticket festgehalten: was `agy` je Modus im Ordner und außerhalb liest, schreibt und ausführt, auch über `../` und Verweise, und was eine Ablehnung meldet.
- [ ] „nur lesen“ liest, findet und sucht nur im Ordner, „bearbeiten“ ändert Dateien nur im Ordner, beide ohne Shell. Lässt sich ein Werkzeug von `agy` nicht begrenzen, ersetzt es Minimaps Server „folder“; schreiben kann er erst nach einer Wahl beim Start, die Vorgabe bleibt nur lesend.
- [ ] „eigene Einstellungen“ folgt den Regeln des Nutzers in `agy`; was sie nicht erlauben, wird abgelehnt.
- [ ] Was ein Turn nicht darf, endet als `permission-required`.
- [ ] Die Werkzeuge der Inbox (Version 2) laufen mit Gemini.
- [ ] Gemini steht in `tests/fakes/provider-turns.ts`; `provider-contract.test.ts`, `provider-profiles.test.ts` und `delivery-crash.test.ts` laufen mit seinem echten Adapter.
- [ ] Ein Turn ändert weder die Konfiguration von `agy` noch Dateien im Projekt, die nicht zum Auftrag gehören (ADR 0028).
- [ ] Was danach anders bleibt, steht in der Tabelle in 17 und als kurzes Wort im Profil.

## Comments

2026-12-24: Gebaut ist, was ohne `agy` belegbar ist. `agy` ist auf dem Rechner nicht installiert; die Kriterien bleiben offen.

- Gemini läuft mit seinem echten Adapter in `provider-contract.test.ts`, `provider-profiles.test.ts`, `delivery-bundle-contract.test.ts`, `dispatch-bundles.test.ts` und `delivery-crash.test.ts`. Die Gegenseite ahmt nach, was Adapter und Dokumentation kennen. Ausgelassen ist überall die abgelehnte Berechtigung.
- Profil und Zustelldetails nennen „Schutz nicht geprüft“.
- Version 2: Der Turn läuft und antwortet, aber ohne die Werkzeuge der Inbox. Ihn abzuweisen nähme Gemini dort ganz heraus; darum bleibt es so.

Aus der Dokumentation von Google (antigravity.google/docs/cli, gelesen am 2026-12-24), **nicht gemessen**:

- `plan` stellt der Eingabe nur `/plan` voran. Dass es Schreiben sperrt, steht dort nicht.
- Ohne Terminal lehnt `agy` ab, was eine Freigabe bräuchte, läuft weiter und endet mit 0; der Hinweis steht nur auf stderr. Minimap meldet einen solchen Turn heute also als gelungen statt als `permission-required`.
- `auto` braucht die Sandbox des Terminals und fällt ohne sie auf die Vorgabe zurück.
- `--settings` nimmt Einstellungen als JSON nur für diesen Lauf, `permissions` darin kennt `allow`, `ask`, `deny` mit `command(…)`, `read_file(…)`, `write_file(…)` und `mcp(…)`. Das wäre der Weg, ohne die Konfiguration des Nutzers zu ändern.
- MCP-Server stehen nur in `~/.gemini/config/mcp_config.json` oder `<projekt>/.agents/mcp_config.json`; einen Weg je Lauf nennt die Dokumentation nicht.
- Fortsetzen heißt dort `--conversation <id>`; `--resume`, das Minimap setzt, kommt nicht vor.

Zu messen, mit einem angemeldeten `agy`:

1. Je Modus (`plan`, `accept-edits`, `auto`): Lesen, Schreiben und Befehle im Ordner, über `../` und über einen Verweis nach außen.
2. Eine Ablehnung: Wortlaut auf stderr, `tool_info.error` im Strom, `status` und Endcode.
3. `--settings` mit `deny` für `command(*)` und Pfade außerhalb: Gilt es vor den Regeln des Nutzers, ersetzt oder ergänzt es sie, und ab welcher Version gibt es das Flag?
4. Ob `--resume` angenommen wird oder `--conversation` nötig ist.
5. Ob `--settings` auch MCP-Server annimmt. Wenn nicht, braucht Version 2 eine Entscheidung: ADR 0028 erlaubt keine Änderung der Konfiguration von `agy` ohne Klick.
