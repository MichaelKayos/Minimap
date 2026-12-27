---
stage: verify
---

# 36: E2E-Suite messen und Rückmeldung beschleunigen

**Früher:** `technik/199`

**What to build:** Die E2E-Suite braucht seriell 20 Minuten. Agenten sollen in wenigen Minuten wissen, ob ihre Änderung die Hauptwege bricht, und die ganze Suite soll den Rechner ausnutzen.

**Type:** task

**Status:** ready-for-agent

## Entscheidungen

1. Messen statt schätzen: `run.mjs` legt den Playwright-Bericht je Stufe und Teil unter die Protokolle, `scripts/measure/e2e-timings.mjs` liest daraus Zeiten je Datei und Fall.
2. Parallel auf einem Rechner: `tests/e2e/parallel.mjs` teilt die erste Stufe mit `--shard` in Teile mit eigenem Profil und eigener App, daneben laufen die übrigen Stufen. Die Zahl der Teile richtet sich nach Kernen und freiem Speicher.
3. Mehrere Apps auf einem Bildschirm nehmen sich den Fokus: Im parallelen Lauf emuliert Chromium den Fokus (`MINIMAP_E2E_FOCUS_EMULATION=1`). Der serielle Lauf bleibt ohne.
4. Schnelle Auswahl: `--kern` (Hauptwege) und `--files=<anfänge>` an `run.mjs`.

## Abnahmekriterien

- [x] Messung je Stufe und Datei liegt vor: [Messung und Plan](../research/e2e-messung.md).
- [x] Plan für Komponententests, eine App je Datei, parallele Teile, betroffene E2E und Rauchstufe steht in der Notiz; größere Punkte sind Tickets (200, 201, 202, 203).
- [x] Parallel: 20 min 10 s → 6:45 bis 7:40, alle 233 Fälle grün; gescheiterte Fälle laufen einmal einzeln nach.
- [x] Kern: 40 Fälle in 2 min 38 s.
- [x] `AGENTS.md` und `docs/electron-testing.md` nennen den schnellen Weg.

## Comments

- 2026-12-14, `892876a3b` (Live-Prüfung) und `52b4666c5` (Messung, parallel, Kern, Dateiauswahl), danach das einzelne Wiederholen gescheiterter Fälle. Windows x64, 22 Kerne. Seriell 1210 s, 233 Fälle grün. Parallel drei Läufe: 405 s grün; 421 s mit `05b … suche/07` rot (vor dem Wiederholen); 460 s grün, derselbe Fall unter Last rot und einzeln grün. Kern 158 s, 40 Fälle. `npm run check` grün, `npm run quality:change` ohne neuen Befund.
