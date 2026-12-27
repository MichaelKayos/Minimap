---
stage: verify
---

# 21: Ollama über das Prompt-Modul

**What to build:** Systemprompt (eingebaut + `AGENTS.md`), Verweise und Ablehnungen von Ollama (`adapters/ollama/prompt.ts:21-48`, `conversation.ts:61`, `chat-wire.ts:57`) kommen aus Katalog und Kodierer `ollama`.

**Type:** task

**Blocked by:** 14, 15

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `ollama.system` in de und en im Katalog; `AGENTS.md` über einen Platzhalter, gekürzt über den Schutzsatz (Kopf, `[…]`, Ende) statt Schnitt bei 16 000.
  - Prüfung: standard · wörtliche Tests de und en, Unterschied nur beim Kürzen · manual
  - Beleg: test · recordings/ollama.test.ts de/en, Unterschied nur beim Kürzen von AGENTS.md · 7d8ee0892
- [x] Verweise als JSON-Zeilen; Bilder und Skills ergeben `unsupported-part` vor dem Senden.
  - Prüfung: standard · `ollama/loop.test.ts`, `provider.test.ts` grün, Test je Teil · manual
  - Beleg: test · encode/ollama.test.ts unsupported-part je Teil, ollama/loop.test.ts je Verweisart · 7d8ee0892
- [x] `prompt.ts` enthält keinen festen Wortlaut mehr.
  - Prüfung: review · Suche im Code · manual
  - Beleg: commit · adapters/ollama/prompt.ts ohne Wortlaut, nur Kodierer ollama · a0949e6c3

## Comments
- 2026-12-21 (Umsetzung, Writer): Kodierer `shared/prompts/encode/ollama.ts` (`ollamaSystem`, `ollamaUserText`), Texte `ollama.*` in de und en; `AGENTS.md` über `{{agents}}` in `ollama.agents`, gekürzt mit Kopf, `[…]` und Ende (einziger englischer Unterschied: `system-schreibend-lang.en.txt`); Bilder (auch der Blick) und Skills `unsupported-part`, am Anbieter weiter `unsupported`; Verweise kommen als Objekte der Oberfläche neben dem `PromptInput`, damit die JSON-Zeilen Byte für Byte bleiben.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in 596356521, a0949e6c3, b568efaaa. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 3 von 3; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Von Hand prüfen: echtes Ollama-Modell mit großer AGENTS.md.
