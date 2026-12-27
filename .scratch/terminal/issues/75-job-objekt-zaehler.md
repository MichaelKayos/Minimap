# 75: Job-Objekt: Rechenzeit und Speicher je Terminal

**What to build:** Erweitert das Job-Objekt-Addon um `JobObjectBasicAccountingInformation` und den Speicher der Prozesse, damit `tree()` unter Windows CPU und Speicher liefert.

**Type:** task

**Blocked by:** 74

**Status:** ready-for-human — braucht eine Windows-Maschine mit Build Tools

Plan: [Ein Terminal-Modell](../specs/ein-terminal-modell.md), [ADR 0026](../../../docs/adr/0026-ein-terminal-modell.md).

## Abnahmekriterien

- [ ] Addon unter `native/job-object/` erweitert, nur Node-API; Prebuild neu gebaut mit `npm run native:job-object`, Prüfsummen und Nachweis im Nachtrag von ADR 0018 nachgeführt.
- [ ] `tree()` liefert unter Windows CPU und Speicher; `npm run test:pty` unter Windows grün.
- [ ] `check-win-package.mjs` lässt ein Paket mit altem Addon scheitern.

## Comments

Risiko: Prebuild und CI-Bau müssen übereinstimmen (`scripts/native/build-job-object.mjs`).
