---
stage: verify
---

# 01: Externe Quellen freigeben und Ziele begrenzen

**What to build:** Eine interne Schnittstelle für Import & Sync mit geprüften Lese- und Schreibrechten bereitstellen.

**Type:** task

**Status:** ready-for-agent

[Ausbaustufe 1.0](../specs/import-plan.md) · [Spezifikation](../specs/import.md)

## Abnahmekriterien

- [x] Nur bewusst ausgewählte externe Dateien und Ordner erhalten eine Lesefreigabe. Ein fremder Pfad aus einem Workflow, IPC-Aufruf oder Profil genügt nicht.
- [x] Ziele bleiben auch bei Pfadwechseln, absoluten Teilpfaden, .., Symlinks und Junctions innerhalb der aktiven Umgebung. Quelle und Ziel dürfen nicht ineinander liegen.
- [x] Tests prüfen ungültige Valibot-Eingaben, abgelaufene Freigaben, Umgebungswechsel und geschlossene Fehlergründe. Kein Aufruf schreibt in die Quelle.

## Comments

21.12.2026 · Welle 1. Gebaut in 54de96ee5, 23fc87399. Gemeinsame Prüfung in [Ticket 12](12-importreise.md#comments).

Der erste Lauf von `npm run check` scheiterte bei der Typprüfung. Beide Stellen wurden korrigiert, `npm run typecheck` bestand anschließend.

```text
src/main/outside-file-sync/index.ts(158,5): error TS2322: Type '{ readonly reason: "busy"; value?: never; } | { value: boolean; reason?: never; } | { value: string; }' is not assignable to type 'ImportResult<string>'.
src/renderer/src/frame/ribbon-entries.ts(115,5): error TS2322: Type '{ text: string; tone: "needs-you"; } | undefined' is not assignable to type 'AreaCount | undefined'.
  Property 'spoken' is missing in type '{ text: string; tone: "needs-you"; }' but required in type 'AreaCount'.
```

21.12.2026 · Geprüft auf Windows x64 bis ea52b59e5. `npm run check` und `npm run quality:change -- --base 30fb9f4c4` bestanden. Im Review bitte prüfen: Ein externes Verzeichnis per Drop auswählen und die Freigabe einmal ablehnen.
