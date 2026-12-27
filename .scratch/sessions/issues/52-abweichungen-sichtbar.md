---
stage: verify
---
# 52: Abweichungen von Claude Code sichtbar machen

**What to build:** Abweichungen von Claude Code sichtbar machen.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 5.8, Größe M, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 5.4; Review 5.5. **Was:** Die Version von Claude Code steht einmal je Start im Protokoll; unbekannte Arten, Status und Zeilen werden gezählt und protokolliert, ohne Inhalt. Ein Skript zeichnet die Fixtures für eine neue Version neu auf. **Geprüft:** `fixtures/claude-cli/2.1.336/` und `2.1.337/` gibt es, ein Skript dafür nicht.

## Abnahmekriterien

- [x] Eine erfundene unbekannte Zeile führt zu genau einem Eintrag im Protokoll und ändert die Anzeige nicht.
- [x] Das Skript ist in `docs/howto/` beschrieben.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.

- 2026-12-10, umgesetzt (Kriterien nicht abgehakt, Prüfspalte folgt durch Review):
  - Version: `claude --version` (Port `ClaudeCli.version`, `versionOf` in `src/shared/claude/claude-cli.ts`) steht nach der ersten erfolgreichen Prüfung beim Start einmal im Protokoll (`Claude Code`, `{ version }`), aus `checkClaude(platform, cli, log)`. Ein Erfolg gilt bis zum Ende der App, also einmal je Start.
  - Abweichungen: `src/shared/claude/deviations.ts` (rein: unbekannte `kind`, `status`, `state`) und `src/main/sessions/deviation-log.ts` (je Art höchstens ein Eintrag `Abweichung von Claude Code` mit `{ kind, count }`, danach nur gezählt). Unlesbare Zeilen von `claude agents --json` zählt `readAgents` (Rest von `parseAgents`) und meldet sie über `listAgents({ onUnreadable })`. Ins Protokoll kommt nie ein Wert oder Text aus der Session, nur Art und Zahl. Eingehängt in `watchActivity`; `track` und die Anzeige bleiben unverändert.
  - Abweichung vom Plan, offen: Nach dem ersten Eintrag wird nur im Speicher gezählt (`counts()`); die Zählung steht nirgends im Protokoll, weil „höchstens ein Eintrag je Art“ gilt. Wer die Summe im Protokoll will, braucht eine Entscheidung (etwa ein Eintrag beim Beenden).
  - Skript: `scripts/fixtures/record-claude-cli.mjs <Ausgabeordner>`, beschrieben in `docs/howto/fixtures-neue-claude-version.md` (Link in `docs/howto/README.md`). Es ruft nur `--version`, `agents --json`, `agents --json --all` und `attach --help` auf, verlangt Ordnername gleich Version und überschreibt nichts. Die Aufnahmen mit `--bg` und die Listen mit `blocked`/`stopped` bleiben Handarbeit (benannt in der Doku).
  - Lauf gegen das installierte `claude` 2.1.341 in `/tmp/claude-1000/s/539406332849/scratchpad/rec/2.1.341`: `agents.json` (488 Zeichen), `agents-all.json` (3200), `attach-help.stdout.txt` (270); Exit 0. Ein zweiter Lauf in denselben Ordner und ein Lauf mit falschem Ordnernamen (`9.9.9`) wurden abgewiesen (Exit 2). Nach `fixtures/` wurde nichts geschrieben.
  - Tests: `tests/unit/main/sessions/deviations.test.ts` (erfundene unbekannte Art: genau ein Eintrag, kein Wert darin, Anzeige `running`/Ort fehlt wie ohne Protokoll; Status, Zustand und unlesbare Zeilen je einmal), `tests/unit/main/claude-check/claude-version.test.ts`.
  - Geprüft: `npm run typecheck`, gezielte Tests (`--project node`: sessions, claude-check, adapters/claude-cli, shared/claude, app). Nicht geprüft: `npm run check`, E2E (Speicherregel).
  - `npm run quality:change -- --base feature/fundament`: keine neuen Funde (dafür `scripts/fixtures/*.mjs` als Einstieg und `claude` unter `ignoreBinaries` in `.fallowrc.jsonc`). `npm run lint`: 0 Fehler, keine Warnung in den angefassten Dateien.
- 2026-12-10, Koordinator, Abschluss Welle 5: beide Kriterien erfüllt; nach dem Review vergleicht der Test dieselbe Eingabe mit und ohne unbekannte Zeile, `counts()` ist gestrichen. Offen fürs Gespräch: Summe der Abweichungen auch ins Protokoll? In die Prüfspalte.
