---
stage: verify
---

# 02: Leeres Whiteboard erstellen

**What to build:** Aus der Übersicht eine neue .canvas-Datei anlegen und sofort bearbeiten.

**Type:** task

**Blocked by:** 01, whiteboards/03

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 2, 3, 32.

## Abnahmekriterien

- [x] Vor dem Erstellen ist das Ziel sichtbar. Gleichnamige Whiteboards in unterschiedlichen Bereichen sind möglich.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardCreateDialog.test.ts` › „zeigt vor dem Erstellen das Ziel im gewählten Bereich“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/routes.test.ts` › „hält gleichnamige Boards unabhängig“ · 82c2cbaa8
- [x] Name und Ziel werden geprüft. Abbruch und Namenskollision überschreiben nichts.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardCreateDialog.test.ts` › „sperrt einen ungültigen oder vergebenen Namen und schreibt nichts“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/routes.test.ts` › „überschreibt kein gleichnamiges Board“ · 82c2cbaa8
- [x] Nach dem Speichern zeigt die Vorschau den aktuellen Inhalt und Zurück erhält den Filter.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardsOverviewTiles.test.ts` › „nach dem Editor: derselbe Ausschnitt“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardsOverview.test.ts` › „Zurück liest seine Kachel neu und behält den Filter“ · 82c2cbaa8

## Comments

[Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html) · [Rundgang](../../whiteboards/prototype/bibliothek/README.md)

15.12.2026 · Übergabe an den Autopilot. Leere Datei sicher anlegen und öffnen.

17.12.2026 · Gebaut in Welle 4 des Umsetzungslaufs (`feature/whiteboards`), Commits a5e61f76c,d2fcc59fb,9fb15b5e1. Prüfung am Ende.

25.12.2026 · Ins Nachprüfen, Stand `82c2cbaa8`: CI „Entwurf grün“ (betroffene Unit-Tests und E2E auf Linux); lokal Whiteboard- und Canvas-Tests 1147 bestanden, `npm run check:push`, `npm run quality:change`, Typprüfung und Build grün. Nicht live geprüft: Englisch, macOS. Von Hand prüfen: Ein Board anlegen und in die Übersicht zurückkehren.
