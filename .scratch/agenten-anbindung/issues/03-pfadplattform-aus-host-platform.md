# 03: Pfadregeln der Sessions aus `HostPlatform` statt aus dem Adapter

**What to build:** `sessions.ts` und `session-list.ts` bekommen die Pfadregeln aus der eingesetzten Plattform (`pathPlatformFor(platform.id)`) statt den Wert `pathPlatform` aus `src/main/adapters/platform` zu importieren; die beiden Einträge der Ratsche fallen weg.

**Type:** task

**Status:** needs-triage

## Befund

- `src/main/sessions/sessions.ts:8` und `src/main/sessions/session-list.ts:25` importieren `pathPlatform` als Wert aus `src/main/adapters/platform/index.ts:21`, der `process.platform` liest. Verwendet in `sessions.ts:153`, `:256`, `:272` und `session-list.ts:47`, `:59`, `:75`, `:77`, `:214`.
- Daneben machen es `src/main/sessions/actions.ts:55` und `src/main/sessions/new-session.ts:209` richtig: `pathPlatformFor(platform.id)` aus der eingesetzten `HostPlatform`.
- `eslint-suppressions.json` führt dafür je einen Eintrag `no-restricted-imports` für beide Dateien (Regel „Funktionen importieren Adapter nur als Typ“).
- Warum es stört: Ein Test oder der E2E-Einstieg, der eine andere Plattform einsetzt, ändert die Zuordnung der Sessions zu Umgebung und Worktree nicht mit; Windows-Pfade lassen sich unter Linux so nicht prüfen.

## Abnahmekriterien

- [ ] `sessions.ts` und `session-list.ts` importieren nichts mehr als Wert aus `src/main/adapters/`.
  - Prüfung: standard · Einträge beider Dateien in `eslint-suppressions.json` entfernt, Lint ohne Befund · manual
- [ ] Die Pfadregeln kommen aus der `HostPlatform`, die `createSessions` schon bekommt.
  - Prüfung: standard · ein Unit-Test mit Windows-Plattform ordnet eine Session mit Laufwerkspfad einer Umgebung zu · manual
- [ ] Verhalten unverändert.
  - Prüfung: standard · bestehende Tests unter `tests/unit/main/sessions/` grün · manual

## Comments

- 2026-12-18: PR #49 ist gemergt (94b02eb4a), Ticket kann beginnen. Zeilen auf den gemergten Stand nachgeführt; `pathPlatform` steht dort unverändert, die beiden Einträge der Ratsche auch.
