---
stage: verify
---

# 13: `formatTurnPrompt` schneidet mitten in einem Zeichen ab

**What to build:** `formatTurnPrompt` (`src/main/adapters/turn-stream.ts:40`) kürzt den Prompt des Agenten-Turns nach 64 KiB Bytes und kann dabei eine UTF-8-Folge teilen; das Ende des Prompts mit dem Auftrag fällt weg.

**Type:** bug

**Status:** ready-for-agent

## Was passiert

`formatTurnPrompt` (`src/main/adapters/turn-stream.ts:40`) kürzt den Prompt des Agenten-Turns nach 64 KiB Bytes und kann dabei eine UTF-8-Folge teilen; das Ende des Prompts mit dem Auftrag fällt weg.

## Was passieren sollte

Gekürzt wird an einer Zeichengrenze, mit Kopf, Ende und `[…]` (Spec, Abschnitt „Schutzsatz und Kürzen“). Die Behebung wartet nicht auf das Prompt-Modul; 17 übernimmt sie dann in den Schutzsatz.

## Schritte zum Nachstellen

1. Einen Inbox- oder Autopilot-Turn mit einem Prompt über 64 KiB starten, dessen Grenze in einem Mehrbytezeichen liegt.
2. Den stdin-Inhalt des Fake-Claude ansehen: am Ende steht `U+FFFD`, der Auftrag am Ende fehlt.

## Abnahmekriterien

- [x] Ein Test stellt den Fehler nach: ein Prompt mit einem Mehrbytezeichen (etwa „ü“ oder ein Emoji) über der Grenze ergibt heute ein Ersatzzeichen `U+FFFD` am Ende; nach der Behebung endet der Text an einer Zeichengrenze.
  - Prüfung: standard · neuer Unit-Test `tests/unit/main/adapters/turn-stream.test.ts`, vor der Behebung rot · manual
  - Beleg: test · shared/prompts/compose.test.ts: Prompt genau an der Grenze mit ü/😀/€ ungekürzt, kein U+FFFD (Test aus fcbe75665 dorthin gezogen) · 7d8ee0892
- [x] Nach P6 (Nutzerentscheidung 2026-12-23): Ein Prompt über der Grenze des Turns (64 KiB Bytes samt `turn.decision`) wird mit `too-large` abgelehnt, nicht gekürzt; ein Prompt genau an der Grenze geht ungekürzt durch, auch mit Mehrbytezeichen.
  - Prüfung: standard · Unit-Test: Länge in Bytes, Anfang, Ende und Marke · manual
  - Beleg: test · shared/prompts/compose.test.ts „Agenten-Turn lehnt Überlänge ab“: ein Byte über der Grenze too-large (stdin-text, argument), genau an der Grenze ungekürzt mit ü/😀/€ · 2c058952d
- [x] Claude (stdin) und `agy` (`--print=`) nehmen dieselbe Behebung; `claude-provider/turns.test.ts` und `gemini-provider/turns.test.ts` bleiben grün.
  - Prüfung: standard · bestehende Tests · manual
  - Beleg: test · claude-provider/turns.test.ts, gemini-provider/turns.test.ts: Überlänge too-large vor dem Start · 7d8ee0892
- [ ] Die Schritte zum Nachstellen zeigen den Fehler nicht mehr.
  - Prüfung: standard · Schritte mit Fake-Claude nachgestellt · manual

## Comments
- 2026-12-21 (Umsetzung, Writer): `formatTurnPrompt` kürzt jetzt an einer Zeichengrenze (Kopf mit `PROVIDER_CONTEXT`, Marke `[…]`, Ende, unter 64 KiB Bytes); neuer Test `tests/unit/main/adapters/turn-stream.test.ts` war vorher rot (4 von 5). Claude- und Gemini-Turn-Tests grün.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in fcbe75665; überholt durch 73cf2b0d0 (17, `formatTurnPrompt` entfernt) und 40fbb9d5c (P6, `too-large` statt Kürzen). CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 2 von 4; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Offen: Kriterium 2: durch die Entscheidung P6 überholt: der Turn lehnt einen zu langen Prompt mit `too-large` ab, Kopf + `[…]` + Ende gibt es nicht mehr; Wortlaut des Kriteriums nachziehen; Kriterium 4: die Schritte zum Nachstellen wurden mit der Ersatz-CLI nicht erneut ausgeführt; nach P6 enden sie in `too-large`.
  - Von Hand prüfen: Inbox- oder Autopilot-Turn über 64 KiB zeigt das Wort „Prompt zu lang“ statt U+FFFD.
- 2026-12-23 (Nutzerentscheidung, Orchestrator): Kriterium 2 nach P6 umformuliert (zu lang → `too-large`, nicht gekürzt) und abgehakt. Kriterium 4 (Schritte zum Nachstellen mit der Ersatz-CLI) bleibt offen, Handprüfung; das Ticket bleibt in der Prüfspalte.
