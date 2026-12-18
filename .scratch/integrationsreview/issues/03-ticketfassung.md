---
stage: verify
---

# 03: Autopilot startet nur mit der vorgesehenen Ticketfassung

**What to build:** Ein unbeaufsichtigter Auftrag kann trotz fehlgeschlagener Übernahme mit veralteten Anweisungen starten.

**Type:** bug

**Status:** resolved

[IR-03](../specs/befunde.md) · P0 · Autopilot · Fehler · 1–2 PT · Sicherheit hoch · Vor Merge ja

## Was passiert

Ein unbeaufsichtigter Auftrag kann trotz fehlgeschlagener Übernahme mit veralteten Anweisungen starten.

## Was passieren sollte

Fehlgeschlagene Übernahme vor jedem neuen unbeaufsichtigten Start melden und die aktuelle Ticketfassung nach Vorbereitung bestätigen.

## Schritte zum Nachstellen

Lokal geändertes Ticket, neuer Worktree mit lesbarer alter Fassung aus HEAD, Rückgabe ticket.copied=false. Probe C zählte einen Start.

src/main/git/new-worktree.ts:199–210,256–260 und src/main/autopilot/start-ticket.ts:271–284,329–331,432–448. Der Pfad bleibt, das Kopierergebnis geht verloren. Die bloße Lesbarkeit genügt.

## Abnahmekriterien

- [x] Ein Regressionstest reproduziert den Fehler vor der Korrektur. Danach bestehen Test und Nachstellfolge.
- [x] Bei Kopierfehler und alter lesbarer Datei gibt es null Starts, ticket-copy-failed und den betroffenen Pfad. Keine Datei wird überschrieben.
- [x] Ein neuer Versuch mit bestätigter Fassung startet einmal. Bereits bewusst weiterbearbeitete bestehende Worktrees behalten ihre Fassung gemäß Q24.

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

14.12.2026 · Zur Prüfung. Probe C und die Varianten in `start-ticket-revision.test.ts` prüfen die Fassung vor dem Start, nach Vorbereitung und nach erneutem Rechtewechsel. Der Kopierfehler bleibt über Wiederanlauf erhalten. Bei korrigierter Fassung genau ein Start. Die eigene Fassung eines bestehenden Worktrees bleibt erhalten. Commit `1a8bf7319`. Die weitergehende Sessionprüfung IR-07 bleibt in B.

`npm run check` und `npm run quality:change -- --base 601145ea9` am Stand `b7a5d0ecf` bestanden. [Prüfprotokoll der Welle A](../specs/welle-a-pruefung.md) mit Umfang, Grenzen und den Nachstellfolgen für die gemeinsame Abnahme.

14.12.2026 · Nach gemeinsamer Prüfung und ausdrücklicher Zustimmung geschlossen. Eine alte lesbare Fassung nach fehlgeschlagener Übernahme reicht nicht für den Start. Wiederholung nach Rechtewechsel und Wiederanlauf sowie eigene Worktree-Fassungen sind abgedeckt. Die davon getrennte Verfügbarkeitsfrage bleibt in IR-10. Erneute gezielte Prüfung von IR-01 und IR-03 mit 399 bestandenen Tests in 31 Dateien (Workflow-Monitor, Journal und Autopilot).
