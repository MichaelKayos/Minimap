---
stage: verify
---

# 09: Übersicht, Herkunft und Verlauf verbinden

**What to build:** Laufende und vergangene Vorgänge im Modul und im Explorer zugänglich machen.

**Type:** task

**Blocked by:** 08

**Status:** ready-for-agent

[Ausbaustufe 1.0](../specs/import-plan.md) · [Spezifikation](../specs/import.md)

## Abnahmekriterien

- [x] Übersicht zeigt laufende Importe und offene Konflikte. Verlauf zeigt Quelle, Ziel, Zeitpunkt, Anzahl, Größe, Status und Ergebnis auch nach Neustart.
- [x] Erneuter Import öffnet die Vorschau mit der bisherigen Zuordnung. Explorer-Symbol und Kontextmenü zeigen Herkunft und Status als Wort.
- [x] Fehler und Konflikte erhalten einen ruhigen Hinweis am Modul. Beide Sprachen und leere Ansichten sind geprüft. Spätere Aktionen erscheinen erst mit ihrer Funktion.

## Comments

21.12.2026 · Welle 6. Gebaut in 030265bb2, 991a75bf1. Gemeinsame Prüfung in [Ticket 12](12-importreise.md#comments).

Der erste Lauf von `npm run check` scheiterte bei der Typprüfung. Beide Stellen wurden korrigiert, `npm run typecheck` bestand anschließend.

```text
src/main/outside-file-sync/index.ts(158,5): error TS2322: Type '{ readonly reason: "busy"; value?: never; } | { value: boolean; reason?: never; } | { value: string; }' is not assignable to type 'ImportResult<string>'.
src/renderer/src/frame/ribbon-entries.ts(115,5): error TS2322: Type '{ text: string; tone: "needs-you"; } | undefined' is not assignable to type 'AreaCount | undefined'.
  Property 'spoken' is missing in type '{ text: string; tone: "needs-you"; }' but required in type 'AreaCount'.
```

21.12.2026 · Geprüft auf Windows x64 bis ea52b59e5. `npm run check` und `npm run quality:change -- --base 30fb9f4c4` bestanden. Im Review bitte prüfen: Über das Kontextmenü einer importierten Datei die Herkunft öffnen.
