---
stage: build
---

# 01: Handbuch aus dem Manifest bauen

**What to build:** Der Build prüft das Manifest und liefert die ausgewählten Artikel und Medien mit der App aus.

**Type:** task

**Status:** ready-for-agent

## Ausgangslage

Grundlage sind das Manifest in der Spezifikation und das Beispiel im Clickdummy. Die produktiven Pfade beginnen am Repo-Stamm.

[Feature-Spezifikation](../spec.md) · [Abgenommener Clickdummy](../prototype/handbuch/README.md)

## Abnahmekriterien

- [ ] `user-manuals-manifest.json` im Repo-Stamm beschreibt `articles` mit eindeutiger `id`, einem der vier Typen und `files.en` sowie optional `files.de`. Die Reihenfolge je Typ bleibt erhalten.
- [ ] Die Prüfung mit Valibot meldet bei ungültigen Einträgen den Eintrag und den Grund. Fehlende H1, unbekannte Typen, doppelte IDs, mehrdeutige Dateizuordnungen und fehlende angegebene Dateien stoppen den Build.
- [ ] Medien und Links werden relativ zur Quelldatei aufgelöst. Ausbrüche aus dem Repo, fehlende lokale Medien und Links auf nicht aufgeführte Artikel scheitern mit Quellpfad und Ziel.
- [ ] Entwicklungsstart und Paket nutzen dieselbe Auswahl. Nur aufgeführte Artikel und ihre Medien werden als Handbuch ausgeliefert. Weder Netzwerk noch Projektordner sind zum Lesen nötig.
- [ ] Automatisierte Tests prüfen gültige und fehlerhafte Beispieldaten einschließlich fehlender optionaler Übersetzung. Ein kleiner gültiger Artikel ermöglicht den Build vor der vollständigen Redaktion.

## Comments

- eb1afcba6, gebaut in Welle 1, Prüfung am Ende.
- 18.12.2026 · Typprüfung des Manifest-Lesers in efda295aa und f22d7aa66 korrigiert. Alle zwölf Manifesttests bestanden. [PR-Prüfungen auf 03a1e2a73](https://github.com/MichaelKayos/Minimap/actions/runs/50227744405) bestanden. Für die Prüfspalte fehlt ein erfolgreicher lokaler Lauf von `npm run check`.

### Gemeinsames Prüfprotokoll für 01 bis 10

Die Windows-Läufe von `npm run check` liefen während der Umsetzung. Format und Typen bestanden nach den Korrekturen. Der letzte lokale Lauf vor dem Abgleich mit main scheiterte bei den Tests. `npm run quality:change` bestand gegen e59db9678.

```text
format:check — Format issues found in tests/unit/renderer/src/components/manual/ManualMatches.test.ts
typecheck — scripts/manual/read.ts(61,80), (77,49), (78,17) TS2345: string | number is not assignable to string.
npm test — 10 failed | 15644 passed | 62 skipped
EnvironmentView.ssr.test.ts — AssertionError: expected HTML to match /…h1> <div class="list-buttons">/
EnvironmentView.keys.test.ts, board-view.test.ts — HookTimeoutError: Hook timed out in 10000ms.
kit.test.ts, turns.test.ts — TestTimeoutError: Test timed out in 5000ms.
e2e-fixme.test.ts, e2e-selektoren.test.ts — TestTimeoutError: Test timed out in 30000ms.
native-publish.schutz.test.ts — TestTimeoutError: Test timed out in 60000ms.
ein-weg-in-die-terminals.test.ts, interoperability.uebergabe.test.ts — TestTimeoutError: Test timed out in 120000ms.
E2E (fake) — 152 Fälle bestanden, 9 fehlgeschlagen.
```

Im lokalen Electron-Lauf scheiterten unter anderem die Fokusrückgabe und die alte Anzahl der Ribbon-Einträge. Die Korrekturen fdea83558 und 03a1e2a73 sind in der CI enthalten. Alle drei Linux-Teilläufe bestanden. Die lokale Gesamtsuite wurde auf diesem Stand noch nicht erfolgreich wiederholt.
