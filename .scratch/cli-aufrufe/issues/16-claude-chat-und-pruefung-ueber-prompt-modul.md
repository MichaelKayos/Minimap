---
stage: verify
---

# 16: Claude-Chat und abgeschlossene Prüfung über das Prompt-Modul

**What to build:** Der native Chat von Claude (`claude-native/request.ts` `promptText`, `contextBlock`) und die abgeschlossene Prüfung bauen ihre Eingabe aus `PromptInput` mit dem Kodierer `claude`; die unabhängige Prüfung nimmt ihre Aufgabe aus dem Katalog.

**Type:** task

**Blocked by:** 14, 15

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Kodierer `encode/claude.ts`: Text, Verweise als JSON-Textblöcke, Bilder base64, Skills aus `SKILL.md` eingebettet; die Grenzen (16 MiB gesamt, 100 000 Zeichen, 50 Verweise) aus dem Schutzsatz.
  - Prüfung: standard · wörtliche Tests de und en gegen die Aufzeichnung aus 14 ohne Unterschied · manual
- [x] Die Aufgabe der unabhängigen Prüfung (`shared/workflow/independent-review.ts:45`, `main/sessions/independent-review.ts:53`) kommt aus dem Katalog; die Urteilswörter sind gesperrt und werden weiter geparst.
  - Prüfung: standard · `independent-review*.test.ts` grün, Test: Überschreiben ohne Urteilswörter abgewiesen · manual
  - Beleg: test · independent-review.test.ts: Auftrag aus dem Katalog, Abweichung wirkt, ohne Urteilswörter locked-part · 7d8ee0892
- [x] `request.ts` und `sealed-review.ts` bauen keinen Text mehr selbst; die Eingabe ist ein `ComposedInput` der Art `stream-json`.
  - Prüfung: review · Suche im Code · manual
  - Beleg: commit · request.ts claudeInput → claudeMessage, sealed-review.ts reicht nur ComposedInput weiter (stream-json) · a6b12bf65

## Comments
- 2026-12-21 (Umsetzung, Writer): Kodierer `shared/prompts/encode/claude.ts` (`claudeMessage`) baut die Zeile stream-json aus `PromptInput` und den Verweisen der Oberfläche mit dem Schutzsatz (Text bis 100 000 Zeichen, Steuerzeichen entfernt, Auftrag bis 16 MiB samt Text; 50 Verweise prüft weiter `nativeStart`); `request.ts` (`claudeInput`) und `sealed-review.ts` geben nur noch einen `ComposedInput` der Art `stream-json` an `printCall`. Aufzeichnungen en unverändert, neue Aufzeichnung `claude-chat/alle-verweise` vor dem Umbau; Chat und abgeschlossene Prüfung haben keinen Katalogtext, darum kein `.de`. Die unabhängige Prüfung nimmt `review.independent` über den Dienst (`filled`, Abweichungen, Sprache der App); `review.independent` hat jetzt die Grenze 4000 Zeichen, `independentMaterialBudget` rechnet mit ihr statt mit den Vorgaben.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in 696963ec7, a6b12bf65, 54c643513, 8ee6ca2ab, 258e6d2d2. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 2 von 3; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Offen: Kriterium 1: Kodierer `claude` mit 100 000 Zeichen und 16 MiB aus dem Schutzsatz belegt (recordings/claude-chat.test.ts, encode/claude.test.ts); die Grenze von 50 Verweisen prüft weiter das Schema von `nativeStart` (`shared/sessions/native-provider.ts`), nicht der Schutzsatz.
  - Von Hand prüfen: ein echter Chat-Turn mit Bild und Skill gegen die Claude-CLI.
