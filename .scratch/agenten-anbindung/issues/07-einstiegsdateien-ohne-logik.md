# 07: Einstiegsdateien von `providers` und `agent-inbox` ohne eigene Logik

**What to build:** Das Register aus `src/main/providers/index.ts` und das Lesemodell aus `src/main/agent-inbox/index.ts` in eigene Module verschieben, sodass beide Einstiegsdateien nur noch exportieren.

**Type:** task

**Status:** needs-triage

## Befund

- `src/main/providers/index.ts:21–118` enthält `nativeOptions`, `terminalOptions`, `probe`, `bounded` und `createProviderRegistry`.
- `src/main/agent-inbox/index.ts:22–321` enthält die Klasse `Baseline` (Zeile 49), `readEnvironment` (123) und `createInboxReadModel` (286), dazwischen die Exporte (Zeilen 1, 323–362).
- architecture/108 legt fest, dass die Einstiegsdatei nur exportiert, was andere Ordner brauchen; für `sessions` wurde das Lesemodell dafür schon nach `sessions.ts` verschoben (`.scratch/architecture/issues/108-ordner-des-hauptprozesses-als-funktionen.md:32`). Die anderen Ordner dieses Bausteins halten es so.
- Warum es stört: Wer das Register oder das Lesemodell ändert, ändert die öffentliche Fläche des Ordners mit; Tests importieren Inneres über die Fassade.

## Abnahmekriterien

- [ ] `providers/index.ts` und `agent-inbox/index.ts` bestehen nur aus Exporten.
  - Prüfung: standard · beide Dateien gelesen, keine Funktion und keine Klasse darin · manual
- [ ] Register und Lesemodell liegen in eigenen Dateien (etwa `providers/registry.ts`, `agent-inbox/read-model.ts`), die Tests importieren sie dort.
  - Prüfung: standard · `tests/unit/main/agent-inbox/read-model.test.ts` und die Tests unter `tests/unit/main/providers/` grün · manual
- [ ] Keine neuen Befunde.
  - Prüfung: standard · `npm run quality:change` ohne Befund · manual

## Comments

- 2026-12-18: PR #49 ist gemergt (94b02eb4a), Ticket kann beginnen. Die Zeilen in `providers/index.ts` und `agent-inbox/index.ts` stimmen auf dem gemergten Stand.
