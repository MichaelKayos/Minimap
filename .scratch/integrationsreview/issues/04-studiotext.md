---
stage: verify
---

# 04: Kommentar beim Schließen seines Studio-Tabs schützen

**What to build:** Ein ungesendeter Kommentar verliert seinen gespeicherten Kontext oder verschwindet nach Neustart.

**Type:** bug

**Status:** claimed

[IR-04](../specs/befunde.md) · P0 · Studio · Fehler · 1–2 PT · Sicherheit hoch · Vor Merge ja

## Was passiert

Ein ungesendeter Kommentar verliert seinen gespeicherten Kontext oder verschwindet nach Neustart.

## Was passieren sollte

Bei Schließen und Wechsel den Ursprung sichern oder Speichern, Verwerfen und Abbrechen anbieten.

## Schritte zum Nachstellen

Im einzigen Tab Text eingeben und den Tab schließen. Probe D erhielt draft null. Bei zwei Tabs kann der Index nun auf den Nachbarn zeigen.

src/renderer/src/stores/browser-tabs.ts:70–89,233–250,327–333 und components/browser/BrowserTabBar.vue:42–45. Die Indexkorrektur greift nur links vom Entwurf. studio-notes.ts:235–248 hält die ursprüngliche Notizidentität.

## Abnahmekriterien

- [x] Ein Regressionstest reproduziert den Fehler vor der Korrektur. Danach bestehen Test und Nachstellfolge.
- [x] Letzter, linker, eigener und rechter Tab sind mit Text und Aufnahme abgedeckt. Abbruch verändert nichts.
- [x] Nach Wiederöffnung stimmen Prototyp, Route und Text. Nur ausdrücklich verworfene Entwürfe fehlen.
- [x] Die ursprüngliche Viewportgröße bleibt bei abweichender Ansicht im selben Tab auf Wunsch wiederherstellbar.
- [x] Eine Aufnahme wird erst nach bestätigter Entfernung des Entwurfs verworfen. Ein Fehler erhält Text und Aufnahme für einen neuen Versuch.

### Ergänzung nach dem gemeinsamen Merge

- [x] Ein fehlgeschlagener Speicherversuch bleibt bei Fensterende, Wechsel der Umgebung und Beenden der App geschützt. Nach erneutem Sichern ist die jüngste Fassung wiederherstellbar.
- [x] Die Freigabe gilt nur für die konkrete Fassung und den einzelnen Übergang. Eine weitere Eingabe, eine abgebrochene Terminalfrage oder ein überlappender Schließversuch erlaubt keinen stillen Verlust.

## Comments

15.12.2026 · Gemeinsame Prüfung, erster Lauf von `npm run check` während paralleler Änderungen, Exit 1 bei `format:check`.

```text
src/main/adapters/git-cli/git-cli.ts
src/main/git/git-actions.ts
src/main/ports/git-cli.ts
tests/unit/main/git/git-actions.test.ts
Format issues found in above 4 files. Run without `--check` to fix.
```

Danach neu formatiert. [Gemeinsames Prüfprotokoll mit Erstläufen und Grenzen](../specs/freigabe-wellen-1-4.md).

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

14.12.2026 · Zur Prüfung. Der Entwurf behält den Ursprung statt des Tabindex. Probe D deckt eigenen, letzten und benachbarte Tabs, Aufnahme, erneutes Öffnen, Abbruch und weitere Eingabe während der Sicherung ab. Der temporäre Chat-Prüftab schreibt bei Navigation und Größenwechsel keinen eigenen Studio-Stand. Commits `e45126167` und `65d70b130`.

`npm run check` und `npm run quality:change -- --base 601145ea9` am Stand `b7a5d0ecf` bestanden. [Prüfprotokoll der Welle A](../specs/welle-a-pruefung.md) mit Umfang, Grenzen und den Nachstellfolgen für die gemeinsame Abnahme.

14.12.2026 · Zur Nachbesserung nach der gemeinsamen Prüfung. Die ergänzten Kriterien sind bis zur erneuten Gesamtprüfung offen.

14.12.2026 · Erster gemeinsamer Korrekturlauf von `npm run check` bei `npm run typecheck` angehalten. Der Wiederherstellungstest prüft die gespeicherte Nachricht nun vor dem Einlesen mit dem echten Valibot-Schema `savedDraft`.

```text
tests/unit/renderer/src/components/preview/NativeReviewLeave.test.ts(63,69): error TS2719
Types of property 'entry' are incompatible.
Type 'string' is not assignable to type 'string & Brand<"EntryPath">'.
```

14.12.2026 · Wieder zur Prüfung. `91c81de7e` · A-F4/A-F5. Bei abweichendem Viewport bietet Studio die Rückkehr zur gespeicherten Größe im selben Tab an. Die Aufnahme bleibt bis zur bestätigten Entfernung des Entwurfs erhalten. Geprüft sind auch eigene Maße, Ablehnung, erneuter Versuch und konkurrierende Bedienung.

`npm run check` und `npm run quality:change -- --base 12e8b69dc` bestanden. [Korrekturlauf und Nachweise](../specs/welle-a-nachpruefung.md).

15.12.2026 · Zweiter gemeinsamer Lauf von `npm run check` bei ESLint abgebrochen (Exit 1).

```text
src/main/ipc/routes/git-writer.ts:18:18  error  entryPath() und absolutePath() nur an den Rändern  no-restricted-syntax
src/renderer/src/components/frame/EnvironmentView.vue:472:1  error  File has too many lines (402). Maximum allowed is 400  max-lines
```

Zwei während der Nachprüfung überholte Läufe im Lint-Schritt beendet (Exit −1). Auf `96d476a59` bestanden anschließend `npm run check`, alle drei Änderungsvergleiche, beide Browser und die Windows-Electron-Stufen. Zur gemeinsamen Prüfung, keine automatische Schließung. [Befunde, Gegenproben und Grenzen](../specs/freigabe-wellen-1-4.md).
