---
stage: verify
---

# 24: GitHub hinter einem gemeinsamen Client isolieren

**What to build:** Der Hauptprozess stellt den GitHub-Zugang für persönliche Arbeitsstände, native Sessions und Pull Requests bereit.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Ein GitHubClient stellt typisierte Operationen für Login, Lesen, Veröffentlichen und Zusammenarbeit bereit.
- [x] Nur der CLI-Adapter startet gh. Lokale Git-Prüfungen bleiben im Git-Adapter.
- [x] Tests prüfen die Grenze und den Betrieb ohne verfügbaren Login.

## Comments

Grundlage sind die [Entscheidungen zum Inkrement](../specs/inkrement-planen.md).

Der lokale Integrationslauf `npm run check` scheiterte in `pr-automation.test.ts` mit `TS2345: Type 'string' is not assignable to type 'EntryPath'`. Die Testdaten verwenden jetzt `entryPath`. Die Typprüfung in `npm run check:fast` bestand danach.

Der Testhost hat einen eigenen GitHub-Client mit simulierten Antworten. Den GitHub-Login prüfte die laufende App beim Anlegen eines persönlichen Arbeitsstands im Testprojekt.

[CI grün für c319e8376](https://github.com/MichaelKayos/Minimap/actions/runs/50844927730) einschließlich Linux-Electron, Unit-Tests, Coverage, fallow und Build. Lokal bestanden `npm run check:fast` (nach dem Commit ohne ausgewählte Tests) und `npm run quality:change -- --base 0eba83b35`. Die Electron-Journeys zur Paketanlage und zum PR-Rang bestanden unter Windows gemeinsam vor der abschließenden Auslagerung der Verdrahtung.

Von Hand nachprüfen — Ohne GitHub-Anmeldung die lokale Anlage prüfen. Für einen verbundenen Test-PR die GitHub-Ansicht und die Check-Anzeige vergleichen.
