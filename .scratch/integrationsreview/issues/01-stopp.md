---
stage: verify
---

# 01: Neustart wartet auf das Ende der alten Wirkung

**What to build:** Nach Stopp kann derselbe Shell-Schritt zweimal gleichzeitig laufen.

**Type:** bug

**Status:** resolved

[IR-01](../specs/befunde.md) · P0 · BPMN · Fehler · 2–4 PT · Sicherheit hoch · Vor Merge ja

## Was passiert

Nach Stopp kann derselbe Shell-Schritt zweimal gleichzeitig laufen.

## Was passieren sollte

Abgleich und Neustart im Hauptprozess an das bestätigte Ende aller betroffenen Wirkungen binden.

## Schritte zum Nachstellen

Einen lokalen Befehl im Ersatzprozess offen halten. Stoppen, als fehlgeschlagen abgleichen und neu starten. Probe A erreichte zwei Aufrufe vor dem ersten Prozessende.

src/main/workflows/monitor/index.ts:173–195, dispatch.ts:147–165 und src/shared/workflows/engine/index.ts:112–125,151–157. Abgleich prüft aktive Wirkungen nur nach cancel. restart zweigt davor ab. Das Journal trennt Lauf-IDs.

## Abnahmekriterien

- [x] Ein Regressionstest reproduziert den Fehler vor der Korrektur. Danach bestehen Test und Nachstellfolge.
- [x] Bei stop und cancel mit offenem Eltern- oder Kindprozess bleiben Abgleich und Neustart auch im zweiten Fenster gesperrt.
- [x] Nach Exit und Klärung startet genau ein neuer Lauf. Unklare externe Wirkungen bleiben klärungsbedürftig.

## Comments

Nur Vorschlag aus dem [Integrationsreview](../specs/verbesserungsplan.md). Keine zwingende Vorarbeit innerhalb dieses Bereichs. [Prüfstand und Belege](../specs/pruefprotokoll.md).

13.12.2026 · Welle A, erster gemeinsamer Lauf von `npm run check` am Zwischenstand bei `npm run lint` angehalten. Fensterabschluss und Composer-Stile wurden anschließend ausgelagert. Die Regeln bleiben unverändert.

```text
src/main/app/compose.ts
  484:1  error  File has too many lines (411). Maximum allowed is 400  max-lines
src/renderer/src/components/sessions/NativeComposer.vue
  402:1  error  File has too many lines (410). Maximum allowed is 400  max-lines
✖ 2 problems (2 errors, 0 warnings)
```

14.12.2026 · Zweiter gemeinsamer Lauf von `npm run check` bei `npm test` fehlgeschlagen. Die Chat-Vorschau schrieb beim Wechsel der Ansichtsgröße einen Studio-Stand. In `65d70b130` wurden flüchtige Prüftabs auch bei Navigation und Größenwechsel ausgenommen. Die 35 gezielten Tests für Tabs und Vorschau bestanden danach mit unveränderter Erwartung.

```text
FAIL |dom| tests/unit/renderer/src/components/sessions/NativePreview.test.ts:97:20
sperrt fremde Adressen, merkt den Prüftab und schreibt keine Studio-Tabs
AssertionError: expected "vi.fn()" to not be called at all, but actually been called 1 times
Tests  1 failed | 12570 passed | 40 skipped (12611)
```

14.12.2026 · Dritter gemeinsamer Lauf von `npm run check` nach 12.571 bestandenen Tests, 40 übersprungenen Tests, Build und Einstiegsbudget in `npm run quality` angehalten. Die Namen des nativen Vertrags sind in `b7a5d0ecf` eindeutig. Der separate Qualitätslauf meldete danach keine Überschreitung.

```text
> fallow dead-code
Duplicate exports (2)
  src/shared/markdown-draft.ts
    ↔ sessions/native-draft.ts (2 exports)
    DraftWrite, draftWrite
✗ 1 duplicate pair (7.93s)
```

14.12.2026 · Zur Prüfung. Der Monitor blockiert Abgleich, Rücknahme und Neustart bis zur Rückkehr der beteiligten Ausführer. Die Journalprüfung verhindert eine zweite Annahme desselben Prüfpunkts. Probe A mit verzögertem Ersatzprozess, Kindläufen und konkurrierenden Anfragen sowie Tests für erneuten Neustart vom Folgelauf bestanden. Commit `8afde4994`.

`npm run check` und `npm run quality:change -- --base 601145ea9` am Stand `b7a5d0ecf` bestanden. [Prüfprotokoll der Welle A](../specs/welle-a-pruefung.md) mit Umfang, Grenzen und den Nachstellfolgen für die gemeinsame Abnahme.

14.12.2026 · Nach gemeinsamer Prüfung und ausdrücklicher Zustimmung geschlossen. Der Neustart wartet auf das bestätigte Ende der eigenen und untergeordneten Wirkungen. Eine zweite Anfrage zum selben Prüfpunkt wird abgewiesen, auch nach erneutem Laden des Journals. Erneute gezielte Prüfung von IR-01 und IR-03 mit 399 bestandenen Tests in 31 Dateien (Workflow-Monitor, Journal und Autopilot).
