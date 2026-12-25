---
stage: verify
---

# 03: Boards finden und öffnen

**What to build:** Vorhandene Canvas-Dateien als Vorschau anbieten.

**Type:** task

**Blocked by:** 02, whiteboard-canvas/01, 06

**Status:** ready-for-agent

Plan: [whiteboards/spec.md](../spec.md), Entscheidungen 2, 7, 11.

## Abnahmekriterien

- [x] Suche und Gruppenfilter wirken zusammen. Leere Umgebung und kein Treffer sind unterscheidbar.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardsOverviewTiles.test.ts` › „Suche und Ansicht wirken zusammen; leer und kein Treffer sind verschieden“ · 82c2cbaa8
- [x] Fehlende oder ungültige Dateien blockieren keine anderen Kacheln.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardsOverviewTiles.test.ts` › „eine fehlende, ungültige oder nicht lesbare Datei zeigt ihren Fehler nur auf ihrer Kachel“ · 82c2cbaa8
- [x] Aus der Übersicht dieselbe Datei öffnen, zurückkehren und den gefilterten Ausschnitt wiederfinden. Die Kachel aktualisiert sich nach dem Speichern.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardsOverviewTiles.test.ts` › „nach dem Editor: derselbe Ausschnitt, Fokus auf der Kachel, Vorschau neu gelesen“ · 82c2cbaa8

## Comments

[Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html) · [Rundgang](../../whiteboards/prototype/bibliothek/README.md)

15.12.2026 · Übergabe an den Autopilot. Vorschau, Filter und Dateifehler je Kachel.

17.12.2026 · Gebaut in Welle 3 des Umsetzungslaufs (`feature/whiteboards`), Commits 2a8ea7450,4adf83ed8,1c2c6f188,a5421118f. Prüfung am Ende.

25.12.2026 · Ins Nachprüfen, Stand `82c2cbaa8`: CI „Entwurf grün“ (betroffene Unit-Tests und E2E auf Linux); lokal Whiteboard- und Canvas-Tests 1147 bestanden, `npm run check:push`, `npm run quality:change`, Typprüfung und Build grün. Nicht live geprüft: Englisch, macOS. Grenzen: Ändert sich der Index, liest die Bibliothek alles neu. Von Hand prüfen: Suche, Ansicht und eine beschädigte Datei in der Übersicht.
