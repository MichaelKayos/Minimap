---
stage: verify
---

# 05: Eigene Ergänzungen im Markdown-Auftrag wiederherstellen

**What to build:** Text als gesperrte lokale Kopie retten. Die flüchtige Versandberechtigung darf nie mitgesichert werden.

**Type:** task

**Blocked by:** 02

**Status:** claimed

[IR-05](../specs/befunde.md) · P1 · Markdown und Chat · Integrationslücke · 2–3 PT · Sicherheit hoch · Vor Merge ja

## Auswirkung

Nachträglich getippte Anweisungen im noch ungesendeten Review sind nach Neustart weg.

## Ziel

Text als gesperrte lokale Kopie retten. Die flüchtige Versandberechtigung darf nie mitgesichert werden.

## Schritte zum Nachstellen

Auswahl an einen leeren nativen Codex-Entwurf übergeben, einen eigenen Absatz ergänzen und neu öffnen. Die Notizen im Dokument bleiben separat erhalten.

src/renderer/src/stores/markdown-handoff.ts:79–89,126–138 und composables/use-native-draft.ts:25,33,75–81. draft.review unterbindet bewusst auch beim Verlassen jede Sicherung. Native 18 fordert lokale Wiederherstellung.

## Abnahmekriterien

- [x] Ergänzung nach Neustart lesbar, bestehender anderer Entwurf unverändert, null automatische Sendungen.
- [x] Geänderte Quelle, Notiz, Sessionfolge oder Kontowechsel erfordern erneute Prüfung. Nur explizites Senden startet einmal.
- [x] Beim Schließen wartet Minimap auch auf die letzte Änderung. Nach Schreibfehlern bleiben erneutes Sichern, Rückkehr und bewusstes Verwerfen möglich. Kein Anbieteraufruf.

## Comments

Nur Vorschlag aus dem [Integrationsreview](../specs/verbesserungsplan.md). Abhängigkeit gemäß Tracker. [Prüfstand und Belege](../specs/pruefprotokoll.md).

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

14.12.2026 · Zur Prüfung. Der Auftrag bleibt nach Neustart als gesperrte lokale Kopie verfügbar. Dokument, Notizen, Konto und Session werden vor erneuter Verwendung geprüft. `NativeHandoff.test.ts` deckt konkurrierende Entwürfe, nicht gesendete, angenommene und ungewisse Aufträge ab. Der wiederhergestellte Text bleibt im letzten Fall kopierbar. Commits `5e7d08fd8` und `b7a5d0ecf`.

`npm run check` und `npm run quality:change -- --base 601145ea9` am Stand `b7a5d0ecf` bestanden. [Prüfprotokoll der Welle A](../specs/welle-a-pruefung.md) mit Umfang, Grenzen und den Nachstellfolgen für die gemeinsame Abnahme.

14.12.2026 · Zur Nachbesserung nach der gemeinsamen Prüfung. Die ergänzten Kriterien sind bis zur erneuten Gesamtprüfung offen.

14.12.2026 · Erster gemeinsamer Korrekturlauf von `npm run check` bei `npm run typecheck` angehalten. Der Wiederherstellungstest prüft die gespeicherte Nachricht nun vor dem Einlesen mit dem echten Valibot-Schema `savedDraft`.

```text
tests/unit/renderer/src/components/preview/NativeReviewLeave.test.ts(63,69): error TS2719
Types of property 'entry' are incompatible.
Type 'string' is not assignable to type 'string & Brand<"EntryPath">'.
```

14.12.2026 · Wieder zur Prüfung. `5b0fcef51` · A-F1. Der bestehende Wächter wartet beim Fenster- und Feldwechsel auf die Sicherung einschließlich nachträglicher Eingaben. Bei Fehler bleibt die Wahl zwischen erneutem Speichern, Rückkehr und bewusstem Verwerfen der ungesicherten Fassung. Fünf Fälle in `NativeReviewLeave.test.ts` belegen die Wege einschließlich Wiederöffnung ohne Anbieteraufruf.

`npm run check` und `npm run quality:change -- --base 12e8b69dc` bestanden. [Korrekturlauf und Nachweise](../specs/welle-a-nachpruefung.md).
