---
stage: verify
---

# 51: Bug: Workflows kennen das Profil `workspace` nicht überall

**What to build:** Inspektor, Import und Export von Workflows nehmen `workspace`; `edit` bleibt lesbar (Q10).

**Type:** bug

**Status:** ready-for-agent

Aus der Architekturprüfung vom 2026-12-23 (Befund durch Lesen, vor der Änderung ein roter Test).

## Einstiegspunkte (Stand 2c058952d)

- `src/shared/workflows/skill/read.ts:10,36-45`: nur `edit`; sonst gelten für die ganze Aufgabe die Vorgaben.
- `src/shared/workflows/portable.ts:45`, `src/renderer/src/components/workflows/inspector/WorkflowExecution.vue:25,46-50`.
- Rangfolge doppelt: `src/main/workflows/policy/plan.ts:17`, `src/main/agent-inbox/profile-writer.ts:64`. Vorhanden: `storedCapabilityProfileSchema` in `src/shared/agent-provider.ts`.

## Abnahmekriterien

- [x] Der Export einer Aufgabe mit `workspace` behält Modell, Zeitlimit, Warten und Rechte; mit `edit` ebenso.
  - Beleg: test · workflows/skill/rights.test.ts · 8937986f4
  - Prüfung: standard · Unit-Test, vorher rot · manual
- [x] Der Inspektor bietet `workspace` an, zeigt sein Wort und liest `edit` als `workspace`.
  - Beleg: test · WorkflowRights.test.ts · 8937986f4
  - Prüfung: standard · Komponententest · manual
- [x] Eine Rangfolge der Profile neben dem Schema.
  - Beleg: test · agent-provider.capability.test.ts · 8937986f4
  - Prüfung: standard · Suche im Code, bestehende Tests grün · manual

## Comments

- 2026-12-23 (Übergabe zur Prüfung): gebaut in 3139417d5, cbccc6be9. Prüfung auf 8937986f4: CI grün (Lauf 51422134875); lokal `npm run check:push` und `npm run quality:change -- --base 0a9df5e24` grün, Lint-Regeln 1160 bestanden. E2E nur in der CI (Linux, betroffene Specs), nicht lokal. Abgehakt 3 von 3; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - main hatte dieselbe Lücke in der Freigabe von Läufen zugleich geschlossen; es gilt die Fassung von main. Die Rangfolge steht je Anbieter, ein Modus eines fremden Anbieters zählt als der freieste.
