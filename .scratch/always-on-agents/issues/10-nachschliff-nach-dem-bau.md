---
stage: verify
---

# 10: Nachschliff nach dem Bau

**What to build:** Die Entscheidungen nach dem Bau, die gebautes Verhalten ändern, und der Ort des Dialogs.

**Type:** task

**Blocked by:** 04, autopilot-dialog/03, autopilot-dialog/04

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q41, Q44, Q45, Q46, Q50, Q51, Q56.

## Abnahmekriterien

- [x] Die Vorlagen „Automatisch umsetzen“ und „Bug automatisch beheben“ (eingebaut de/en und `.minimap/templates/automatisch-umsetzen.md`) schreiben bei rotem Check die feste Zeile `**Check rot:**` unter `## Comments`; der Verlauf erkennt sie und schreibt *Check rot* (Q41).
- [x] „Einschalten“ im Zustand „angehalten“ hebt die Pause mit auf (Q44).
- [x] Zeilen unter „In Arbeit“ zeigen keine Zeit, nur „gerade“ für ein frisch abgeholtes Ticket (Q45).
- [x] Läuft nichts, entfällt „n von m läuft“ in Knopf und Untertitel (Q46).
- [x] Ein Blocker gilt nur als erledigt, wenn er im Hauptordner `resolved` ist (Q50).
- [x] „Ausgewählte“ Features begrenzen nur das Abholen; laufende und hängengebliebene Tickets zeigt der Dialog immer (Q51).
- [x] Der Dialog „Autopilot“ liegt nach `docs/architecture.md` unter `components/dialogs/`, weil ihn `stores/dialogs.ts` öffnet (Q56).
- [x] Unit-Tests für jede Änderung.

## Comments

**2026-12-11, gebaut:** Commits `bba9ae7c`, `6f6319e1`, `47267256`, `6ae2f459`, `61c59c4a`, `ddc2ca6e`. Fake-E2E 184 bestanden; `quality:change -- --base 3a6a769d` ohne neue Befunde. `npm run check` zweimal rot nur durch Timeouts unter fremder Last (CPU 100 %, wechselnde Tests, einzeln grün); danach dieselben Schritte einzeln grün: Unit-Tests mit `--maxWorkers=4` 669 Dateien, 8096 bestanden, Build, Budget, quality (27/27). Format, Typecheck, Lint vorher grün.
Offen für den Nutzer: Lücke in Q51 (gescheiterter Start eines nicht ausgewählten Features fällt aus dem Dialog, startet nach erneuter Auswahl still neu); Board und „Session starten“ zählen Blocker weiter auch im Worktree; „gerade“ = 60 s; Marke muss die Zeile beginnen.
