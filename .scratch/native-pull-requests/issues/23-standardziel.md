---
stage: verify
---

# 23: Neue Arbeit auf den persönlichen Stand lenken

**What to build:** Eine explizite Auswahl hat Vorrang. Ohne Wahl verwendet neue Arbeit die persönliche Kopie und den zugehörigen Stand.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Eine explizite Auswahl hat Vorrang. Ohne Wahl verwendet neue Arbeit die persönliche Kopie und den zugehörigen Stand.
- [x] Ein unsicherer Abgleich weicht niemals still auf main aus. Bestehende Sessions bleiben gebunden.

## Comments

Grundlage sind die [Entscheidungen zum Inkrement](../specs/inkrement-planen.md).

Der lokale Integrationslauf `npm run check` scheiterte in `pr-automation.test.ts` mit `TS2345: Type 'string' is not assignable to type 'EntryPath'`. Die Testdaten verwenden jetzt `entryPath`. Die Typprüfung in `npm run check:fast` bestand danach.

[CI](https://github.com/MichaelKayos/Minimap/actions/runs/50842799864) meldete in Coverage und fallow `PersonalWorkContext.vue:12 open`. Der neue Klicktest prüft Kopie und Arbeitsstand. Alle zehn Tests in `personal-target.test.ts` bestanden.

[CI grün für c319e8376](https://github.com/MichaelKayos/Minimap/actions/runs/50844927730) einschließlich Linux-Electron, Unit-Tests, Coverage, fallow und Build. Lokal bestanden `npm run check:fast` (nach dem Commit ohne ausgewählte Tests) und `npm run quality:change -- --base 0eba83b35`. Die Electron-Journeys zur Paketanlage und zum PR-Rang bestanden unter Windows gemeinsam vor der abschließenden Auslagerung der Verdrahtung.

Von Hand nachprüfen — Aus einem expliziten Paket zurück zur freien Arbeit wechseln und das Ziel vor dem Start eines Chats prüfen.
