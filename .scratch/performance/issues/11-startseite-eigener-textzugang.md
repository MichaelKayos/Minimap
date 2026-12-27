---
stage: verify
---

# 11: Die Startseite bekommt einen eigenen Zugang zu ihren Texten

**What to build:** Vor dem ersten Bild lädt Minimap nur die Texte der Startseite. Alle übrigen Texte kommen mit der ersten nachgeladenen Ansicht, ohne dass jemand darauf warten oder etwas anstoßen muss.

**Type:** task

**Blocked by:** 10

**Status:** needs-triage

Plan: [Einstieg der Oberfläche verkleinern](../specs/einstieg-verkleinern.md) · Entscheidungen 1, 4, 5, 6

**Anforderungen:** A1, A2, A5, A6, A7, A8

## Entwurf

- Neu: `src/shared/i18n/start.ts` und `src/renderer/src/composables/use-start-i18n.ts`, wie im Plan unter „Zwei Zugänge zu den Texten“.
- Die Dateien, die der Einstieg statisch lädt, wechseln den Import; im Probelauf waren es 22. `GitRequirement.vue` gehört dazu, obwohl es nachlädt: Die Startseite zeigt es.
- `StartMessages` ist ein Ausschnitt von `Messages`, damit kein Text doppelt steht.
- Zone `renderer-language` in `.fallowrc.jsonc` um das neue Modul erweitern.
- Nachtrag in ADR 0005, dazu `docs/architecture.md` (Tabelle der reinen Module, „Text der Oberfläche“).
- `scripts/measure/measure-start.mjs` bricht unter Windows ab, wenn das Profil nach dem Beenden noch gesperrt ist (`EPERM`). Für die Messung hier beheben.

## Abnahmekriterien

- [x] `eagerBytes` ist nach `npm run build` höchstens 425.000
  - Prüfung: standard · `out/renderer/.vite/entry-report-index.json` · manual
  - Beleg: befehl · `npm run build`: `eagerBytes` 362.237 (vorher 992.963) · 9477f9015
- [x] Code im Einstieg, der einen Text außerhalb der Startseite liest, scheitert an der Typprüfung
  - Prüfung: standard · Zugriff probeweise eingebaut · manual
  - Beleg: test · `@ts-expect-error` in `tests/unit/renderer/src/composables/use-i18n.test.ts`, Typprüfung grün · 9477f9015
- [x] Ein Sprachwechsel stellt Startseite, Umgebung, offene Dialoge und Menüs in beide Richtungen um
  - Prüfung: critical · bestehende Journey zur Sprache, ergänzt um den Wechsel in einer offenen Umgebung · tests/e2e/
  - Beleg: test · `node tests/e2e/run.mjs --stage=sprache`: 2 bestanden, dabei Wechsel in beide Richtungen mit offenem Dialog; Stufe `englisch`: 1 bestanden · 9477f9015
- [x] Startseite, Umgebung, Suche, Übersicht der Kürzel, Whiteboard und Fehlermeldungen beim Start zeigen in beiden Sprachen alle Texte
  - Prüfung: critical · `npm run live`, Bildschirmfotos und Konsole ohne Fehler · manual
  - Beleg: manuell · `npm run live` mit Beispielordner in Deutsch und Englisch: Startseite, Umgebung, Suche, Kürzel, Whiteboard, fehlender Ordner; kein leerer Name, keine Fehler im Protokoll · 9477f9015
- [ ] Das erste Bild kommt auf einem ruhigen Rechner im Median von zehn Paaren höchstens 5 % später als vorher
  - Prüfung: critical · `node scripts/measure/measure-start.mjs`, Last des Rechners notiert · manual
- [x] Die Handyseite baut und zeigt ihre Texte in beiden Sprachen
  - Prüfung: standard · `npm run build:phone` und ihre Tests · manual
  - Beleg: befehl · `npm run build:phone` grün, `tests/unit/renderer/src/phone/` bestanden · 9477f9015

## Comments

- 2026-12-25, umgesetzt (`7535cd5d3`, `b1748b855`, `9477f9015`). `Entwurf grün` auf `9477f9015`.
- 2026-12-25, **Startzeit nicht belastbar gemessen, Kriterium offen.** Zwei Läufe mit je zehn Paaren, erstes Bild im Median: 10.589 → 10.346 ms (−2,3 %) und 10.010 → 10.311 ms (+3,0 %). Beide liegen unter der Grenze von 5 %, der Rechner war aber nie ruhig (Last 43 bis 100 %, Streuung der Vorher-Werte 27 bis 28 %). Im ersten Lauf lief zudem der Rest eines abgebrochenen E2E-Laufs mit. Auf ruhigem Rechner wiederholen: `node scripts/measure/measure-start.mjs --out=<vorher> --out=<nachher> --runs=10`.
- 2026-12-25, `npm run check` endete lokal mit Exit 1: 34.914 Tests bestanden, 2 gescheitert (`plugin-area.test.ts`, `plugin-page-aside.test.ts`, `HookTimeoutError: Hook timed out in 10000ms`). Auf dem Stand vor dem Umbau (`2651bcbfe`) reißen sie dieselbe Frist, mit 120 s Frist bestehen alle vier Fälle. Die Schritte danach liefen deshalb nicht in diesem Lauf, aber einzeln grün: Build mit Budget, `quality:change`.
- 2026-12-25, `node tests/e2e/run.mjs --affected` lokal nach 20 Fällen für die Startmessung abgebrochen. Bis dahin ein Fall rot (`raster-zwanzig-kacheln`, zwanzig Sessions), allein wiederholt 3 von 3 bestanden; in der CI lief die Auswahl vollständig grün.
- 2026-12-25, `CI grün` auf `48d9f2ac8` rot ([Lauf](https://github.com/MichaelKayos/Minimap/actions/runs/51708422785)): „Probe Entfernen (design-studio)“ mit `use-i18n.test.ts(37,14): error TS2339: Property 'studio' does not exist` und „Coverage und fallow“ mit `scripts/measure/measure-start.mjs:81 once` über der Schwelle. Behoben: Der Test nimmt einen Text des Kerns, `once` ist geteilt.
