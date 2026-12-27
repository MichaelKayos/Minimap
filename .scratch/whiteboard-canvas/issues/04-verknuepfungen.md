---
stage: verify
---

# 04: Minimap-Inhalte verknüpfen

**What to build:** Tickets und Sessions als verknüpfte Karten ergänzen. Die vorhandenen Dateiknoten mit Vorschau für Markdown, Text und Bilder in die gemeinsame Auswahl aufnehmen.

**Type:** task

**Blocked by:** 07

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 2, 4, 24, 35.

## Abnahmekriterien

- [x] Eine Quelle lässt sich auswählen und öffnen. Änderungen erscheinen in allen Vorschauen derselben Quelle, ohne den Ausschnitt zu verschieben.
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasSourceBody.test.ts` › „folgt jeder Änderung in allen Karten“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.sources.test.ts` › „wird zur Ticketkarte, die nur die Art speichert“ · 82c2cbaa8
- [x] Fehlende, verschobene und unzugängliche Quellen bleiben als solche erkennbar. Das Entfernen der Karte löscht nie die Quelle.
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasSourceBody.test.ts` › „zeigt fehlende und unzugängliche Tickets als Wort“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasNode.test.ts` › „nennt eine verschobene Datei mit ihrem neuen Pfad“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.sources.test.ts` › „Entfernen der Karten löscht keine Quelle“ · 82c2cbaa8
- [x] Projektboards, Vorlagen und Kopien enthalten keine automatisch eingebetteten privaten Sessioninhalte oder absoluten Profilpfade.
  - Beleg: test · `unit/shared/whiteboards/references.test.ts` › „macht Sessions, unerreichbare, absolute und private Dateien“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/library/library-templates.test.ts` › „behält zulässige Bezüge und macht Sessions“ · 82c2cbaa8
- [x] Die Vorschau startet keine Session. Status ist auch als Wort lesbar.
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasSourceBody.test.ts` › „startet nichts: Öffnen zeigt eine ruhende Session nur zum Lesen“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasSourceBody.test.ts` › „zeigt Titel und Statuswort und folgt dem Stand der Session“ · 82c2cbaa8
- [x] Ein lokales Beispiel prüft Ticket, Session, Markdown und Bild bei fehlender Quelle, erlaubtem Zugriff und verweigertem Zugriff. Die gemeinsame Suche und das Platzieren folgen in 25.
  - Beleg: test · `unit/main/ipc/plugins/canvas/quellen-beispiel.test.ts` › „erlaubt: jede Zieldatei liegt bei“ · 82c2cbaa8
  - Beleg: test · `unit/main/ipc/plugins/canvas/quellen-beispiel.test.ts` › „verweigert: die Datei liegt da“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/canvas/source-state.node.test.ts` › „lokales Beispiel: Ticket, Session, Markdown und Bild“ · 82c2cbaa8

## Comments

[Editor im Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html#editor)

15.12.2026 · Übergabe an den Autopilot. Quellbezüge und Vorschauen ohne Seiteneffekte.

17.12.2026 · Gebaut in Welle 4 des Umsetzungslaufs (`feature/whiteboards`), Commits 11f1b7751,79b88b0bb,2c67fdffc,8a8d7dee0. Prüfung am Ende.

25.12.2026 · Ins Nachprüfen, Stand `82c2cbaa8`: CI „Entwurf grün“ (betroffene Unit-Tests und E2E auf Linux); lokal Whiteboard- und Canvas-Tests 1147 bestanden, `npm run check:push`, `npm run quality:change`, Typprüfung und Build grün. Nicht live geprüft: Englisch, macOS. Grenzen: Die erste Suche nach einer verschobenen Datei liest alle Markdown-Dateien. Sessions auswählen kommt mit 25. Von Hand prüfen: Eine verknüpfte Datei verschieben und die Karte öffnen.
