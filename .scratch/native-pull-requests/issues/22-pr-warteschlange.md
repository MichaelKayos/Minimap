---
stage: verify
---

# 22: Freigegebene Tickets nach PR-Priorität starten

**What to build:** Für freie Plätze zählen zuerst geeignete Tickets des am höchsten priorisierten markierten PRs. Sperren bleiben wirksam.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Für freie Plätze zählen zuerst geeignete Tickets des am höchsten priorisierten markierten PRs. Sperren bleiben wirksam.
- [x] Vor dem Start werden Freigabe und Quellstand erneut geprüft. Laufende Arbeit wird weder unterbrochen noch doppelt gestartet.

## Comments

Grundlage sind die [Entscheidungen zum Inkrement](../specs/inkrement-planen.md).

Der lokale Integrationslauf `npm run check` scheiterte in `pr-automation.test.ts` mit `TS2345: Type 'string' is not assignable to type 'EntryPath'`. Die Testdaten verwenden jetzt `entryPath`. Die Typprüfung in `npm run check:fast` bestand danach.

[CI](https://github.com/MichaelKayos/Minimap/actions/runs/50842799864) meldete in ESLint `File has too many lines (405). Maximum allowed is 400`. Die Verdrahtung liegt jetzt bei den übrigen Autopilot-Diensten.

[CI grün für c319e8376](https://github.com/MichaelKayos/Minimap/actions/runs/50844927730) einschließlich Linux-Electron, Unit-Tests, Coverage, fallow und Build. Lokal bestanden `npm run check:fast` (nach dem Commit ohne ausgewählte Tests) und `npm run quality:change -- --base 0eba83b35`. Die Electron-Journeys zur Paketanlage und zum PR-Rang bestanden unter Windows gemeinsam vor der abschließenden Auslagerung der Verdrahtung.

Von Hand nachprüfen — Zwei Pakete umsortieren und bei einem freien Platz das erste geeignete Ticket beobachten. Danach das Parallelitätslimit senken.
