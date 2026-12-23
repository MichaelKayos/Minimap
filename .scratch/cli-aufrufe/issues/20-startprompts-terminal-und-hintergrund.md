---
stage: verify
---

# 20: Startprompts von Terminal, Hintergrund und PTY über das Prompt-Modul

**What to build:** Startprompt von `claude --bg` und der Antwort an Hintergrund-Sessions, Codex-Terminal, `agy -i` und die PTY-Übergabe (`app/workflow-session-delivery.ts`, `workflow-prompt.ts`) nehmen den Schutzsatz und den Kodierer `terminal` bzw. `antigravity`.

**Type:** task

**Blocked by:** 14, 15

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Ein Schutz für alle Argument-Wege: NUL und Steuerzeichen, `--`, Einzelwortschutz; `agy -i` bekommt ihn neu, das Codex-Terminal den Einzelwortschutz.
  - Prüfung: standard · Tests je Weg, wörtliche Aufzeichnung mit sichtbarem Unterschied nur bei `agy -i` und Codex-Terminal · manual
- [x] PTY: `!` und `/` am Anfang abgelehnt wie heute, Verweise als `@pfad`-Zeilen, Präfix `Skill <name>`, Bracketed Paste.
  - Prüfung: standard · `app/workflow-prompt.test.ts` grün · manual
  - Beleg: test · encode/terminal.test.ts PTY-Fälle, app/workflow-prompt.test.ts · 7d8ee0892
- [x] Antwort an Hintergrund-Sessions: Grenze 32 000 Bytes über den Schutzsatz, an Zeichengrenze.
  - Prüfung: standard · `background-turns.test.ts` grün, Test mit Mehrbytezeichen an der Grenze · manual
  - Beleg: test · encode/terminal.test.ts: Mehrbytezeichen an 32 000 Bytes nie geteilt (Nachtrag Q25) · 7d8ee0892
- [ ] Nachtrag 2026-12-22 (Q25): Die Antwort an Hintergrund-Sessions über 32 000 Bytes wird mit `too-large` abgelehnt wie der Agenten-Turn (P6), nicht mehr an der Zeichengrenze gekürzt; ersetzt das Kürzen im Kriterium zur Grenze von 32 000 Bytes.

## Comments
- 2026-12-21 (Umsetzung, Writer): Kodierer `shared/prompts/encode/terminal.ts` (`terminalArgument` für `claude --bg` und Codex-Terminal, `backgroundReply`, `ptyText`, `bracketedPaste`) und `encode/antigravity.ts` (`antigravityInteractive` für `agy -i`), ein Schutzsatz für alle Argument-Wege über `USER_TEXT` (P5): Steuerzeichen entfernt, `\r\n` zu `\n`, Einzelwortschutz (`endOfOptions`), nur Leerraum ergibt kein Argument, Überlänge `too-large` (`MAX_PROMPT` Zeichen); nur die Antwort an Hintergrund-Sessions kürzt (32 000 Bytes, `clip` an Codepunkten, Kopf + `[…]` + Ende). `--` setzt weiter der Katalog (`claude.background`, `claude.terminal`, `claude.background-answer`, `codex.terminal`); `agy -i` kann kein `--` zwischen Flag und Wert nehmen, darum bekommt ein Text mit `-` am Anfang ein Leerzeichen davor. Überlänge startet nichts: `backgroundStartCall`/`terminalCall` geben `Refused<PromptReason>`, Fehler `too-large` mit `failures.newSession.promptTooLong`; Codex `invalid`, `agy` `not-started`. PTY: `!`/`/` am Anfang abgelehnt wie bisher, `Skill <name>` davor, Verweise als `@pfad`-Zeilen dahinter (heute ohne Verweise im Workflow), Bracketed Paste aus dem Kodierer; Steuerzeichen aus Platzhaltern werden jetzt entfernt statt abgelehnt. Sichtbare Unterschiede der Aufzeichnungen: `agy-interactive/{schalter,einzelwort,terminalausgabe}`, `codex-terminal/{einzelwort,leerraum,terminalausgabe}`, dazu `claude-bg/terminalausgabe` (Steuerzeichen, CRLF), `bg-reply/{einzelwort,terminalausgabe}` und `fixtures/cli-aufrufe/claude-background-answer/fortsetzen.json` (Einzelwortschutz „ja “, „Antwort “). `MINIMAP_INBOX_TURN` im Weg `claude.turn` geheim wie `env-catalog.ts` und `minimap.inbox`, Test über alle Wege in `catalog.test.ts`. Offen: ob `agy` `-i=<text>` nimmt (dann echtes `--`-Gegenstück), ungeprüft, kein `agy` auf dem Rechner.
- 2026-12-22 (Interview, Orchestrator): Entscheidung Q25 in der Spec; Nachtrag als offenes Kriterium.
- 2026-12-22 (Umsetzung, Writer): Nachtrag Q25 umgesetzt in 799c4315b und 1e3fdc7dc. `backgroundReply` (`encode/terminal.ts`) lehnt über 32 000 Bytes mit `too-large` ab statt zu kürzen (`REPLY_RULES.overflow: 'refuse'`); `fit` kennt nur noch Ablehnen, `clip` bleibt für Inbox, Commit-Vorschlag, Ollama und den Schutzsatz. Gemessen wird der fertige Wert nach dem Schutzsatz: entfernte Steuerzeichen zählen nicht, das Leerzeichen des Einzelwortschutzes zählt mit (`'w'.repeat(31_999)` geht durch, `'w'.repeat(32_000)` nicht). Der Port `BackgroundTurnFailure` hat neu `too-large`; `background-turns.ts` gibt ihn zurück, ohne Anmeldeprüfung oder Prozess (leer und ungültige Session-ID bleiben `failed`). Tests: genau 32 000 Bytes ganz, ein Byte mehr `too-large`, Zeichen aus vier Bytes an der Grenze, Steuerzeichen vor der Messung (`terminal.test.ts`, `background-turns.test.ts`); `docs/breaking-changes.md` nachgezogen. Checks: `MINIMAP_TEST_WORKERS=4 npm run check:fast -- 972d1f02f` Typen und oxlint bestanden, Tests 1 failed | 13342 passed | 14 skipped (Zeitüberschreitung in `mcp-server-mode.test.ts` unter Last, allein wiederholt grün); `npm run quality:change -- --base 972d1f02f` ohne Befund. Offen: Der Grund endet in `resumeQuestion` (boolesch), der Lauf geht auf `uncertain`, ohne Wort „Prompt zu lang“; der Lauf hat kein Feld für eine Ursache und keine Anzeige im Kern. Die Session bleibt angehalten, die Antwort ist nicht zugestellt.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in 8235707db, 1bbf5c3d8, dcad47679, 1b3d8ad57, 6572b9b31, cc6953ae1, 5b1dac77c, 833b84513, 9019a064d, 799c4315b, 1e3fdc7dc, 75251ae09. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 2 von 4; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Offen: Kriterium 1: ein Schutz für alle Argumentwege belegt (encode/terminal.test.ts, antigravity.test.ts); die Aufzeichnungen ändern sich auch bei claude-bg/terminalausgabe und bg-reply (P5), und `agy -i` bekommt kein echtes `--`, sondern ein führendes Leerzeichen; ob `agy` das annimmt, ist ohne `agy` nicht geprüft; Kriterium 4: im Adapter belegt (background-turns.test.ts: 32 000 Bytes ganz, darüber too-large ohne Prozess); `too-large` erreicht den Fragelauf des Autopiloten nicht (`resumeQuestion` gibt nur einen Wahrheitswert, der Lauf wird `uncertain`, kein Wort).
  - Von Hand prüfen: `agy -i` mit einem Text, der mit `-` beginnt, gegen ein echtes `agy`; Antwort des Autopiloten über 32 KB zeigt keine Ursache.
