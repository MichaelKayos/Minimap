---
stage: verify
---

# 19: Codex-Chat über das Prompt-Modul

**What to build:** Die Eingabe von `turn/start` (`adapters/codex/context.ts:35-79`) entsteht aus `PromptInput` mit dem Kodierer `codex`; der Schutzsatz gilt jetzt auch hier (heute ohne NUL-Schutz).

**Type:** task

**Blocked by:** 14, 15

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Kodierer `encode/codex.ts`: Text, Verweis als JSON + `\n`, Bild als Data-URL, `skill`-Element und `/name` → `$name`; die Umschreibung hat einen wörtlichen Test.
  - Prüfung: standard · wörtliche Tests (`.json`) gegen die Aufzeichnung aus 14 · manual
  - Beleg: test · encode/codex.test.ts, recordings/codex-turn: Elemente und /name → $name wörtlich · 7d8ee0892
- [x] Nach P5 (Nutzerentscheidung 2026-12-23): NUL und Steuerzeichen außer `\n` und `\t` im Nutzertext werden vor dem Senden entfernt, nicht abgelehnt; Windows-Zeilenenden werden `\n`; abgelehnt wird nur Überlänge (`too-large`), mit Test.
  - Prüfung: standard · Test mit NUL im Text · manual
  - Beleg: test · encode/codex.test.ts „Schutzsatz“: entfernt NUL, BEL, CR, DEL, C1, ESC, lehnt nur Überlänge ab; user-text.test.ts: Codex turn/start und turn/steer formen Nutzertext gleich · 2c058952d
- [x] `codex/context.ts` baut keine Elemente mehr selbst; `codex/provider.test.ts` bleibt grün.
  - Prüfung: review · Suche im Code · manual
  - Beleg: commit · codex/context.ts ruft nur codexTurnItems, kein eigener Aufbau · 97ee0895f

## Comments
- 2026-12-21 (Umsetzung, Writer): Kodierer `shared/prompts/encode/codex.ts` baut die Elemente von `turn/start` (Text über `PromptInput` und den Schutzsatz, Verweise und Skills daneben über das gemeinsame `encode/references.ts`, das jetzt auch Ollama nimmt); `codex/context.ts` prüft nur noch Inhalt, Steuerzeichen und `skills/list`. Englisch Byte für Byte wie die Aufzeichnungen aus 14 und zwei neue aus dem alten Code (`zitat-blick-leeres-bild`, `zwei-skills`). Gewollte Änderungen: Steuerzeichen außer `\n`/`\t` (mit NUL, einzelnem CR, DEL, C1) ergeben `control-character` → `invalid-input` vor jedem RPC; Windows-Zeilenenden werden `\n` (Schutzsatz); beides getestet.
- 2026-12-21 (Entscheidung, Nutzer): Codex entfernt Steuerzeichen wie Ollama, statt abzulehnen.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in bd8918ba1, 97ee0895f, 94ea43896, d3f0c62ce, b64fece1a. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 2 von 3; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Offen: Kriterium 2: durch die Entscheidung P5 geändert: Steuerzeichen und NUL werden entfernt, nicht mit `control-character` abgelehnt (codex.test.ts, user-text.test.ts); Nachtrag im Kriterium fehlt.
  - Von Hand prüfen: echter Codex-Turn mit Skill und eingefügter Terminalausgabe (braucht Codex-Anmeldung); Nachtrag P5 zu Kriterium 2.
- 2026-12-23 (Nutzerentscheidung, Orchestrator): Kriterium 2 nach P5 umformuliert (Steuerzeichen entfernt, nicht abgelehnt) und abgehakt. Das gilt für den Nutzertext; Pfade der Verweise mit Steuerzeichen weist das Eingabemodell weiter ab (`shared/prompts/input.ts`). Offen bleibt die Handprüfung (echter Codex-Turn); das Ticket bleibt in der Prüfspalte.
