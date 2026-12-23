---
stage: verify
---

# 20: Persönlichen Arbeitsstand sicher bereitstellen

**What to build:** Ohne anderes Ziel stehen persönlicher Arbeitsstand, Worktree, Branch workspaces/<username> und lokaler Draft zur Verfügung.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Ohne anderes Ziel stehen persönlicher Arbeitsstand, Worktree, Branch workspaces/<username> und lokaler Draft zur Verfügung.
- [x] Ein Fast-Forward läuft nur für freie saubere Kopien. Abweichungen werden gemeldet, ohne fremde Arbeit anzutasten.

## Comments

Grundlage sind die [Entscheidungen zum Inkrement](../specs/inkrement-planen.md).

Der lokale Integrationslauf `npm run check` scheiterte in `pr-automation.test.ts` mit `TS2345: Type 'string' is not assignable to type 'EntryPath'`. Die Testdaten verwenden jetzt `entryPath`. Die Typprüfung in `npm run check:fast` bestand danach.

Sieben Git-Tests mit eigenen Testprojekten bestanden. In der laufenden App erschien der persönliche Draft als „Unveröffentlicht“. Der Hauptordner blieb sauber auf main.

[CI grün für c319e8376](https://github.com/MichaelKayos/Minimap/actions/runs/50844927730) einschließlich Linux-Electron, Unit-Tests, Coverage, fallow und Build. Lokal bestanden `npm run check:fast` (nach dem Commit ohne ausgewählte Tests) und `npm run quality:change -- --base 0eba83b35`. Die Electron-Journeys zur Paketanlage und zum PR-Rang bestanden unter Windows gemeinsam vor der abschließenden Auslagerung der Verdrahtung.

Von Hand nachprüfen — Mit eigenen Commits und fortgeschrittenem main die Rückfrage abbrechen. Die Spitze des persönlichen Branches muss erhalten bleiben.
