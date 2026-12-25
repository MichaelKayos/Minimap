---
stage: verify
---

# 03: Zeichnen und strukturieren

**What to build:** Haftnotizen und Freihandlinien ergänzen. Formen, Farben und Pfeile aus der vorhandenen Stilleiste nutzen. Die Erweiterung der Gruppenknoten folgt in [09](09-rahmen.md).

**Type:** task

**Blocked by:** 07, whiteboard-vorlagen/01

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 1, 4, 35, 41.

## Abnahmekriterien

- [x] Werkzeuge, Auswahl, Zoom und Verschieben funktionieren auch bei schmaler Ansicht. Für die Bedienung gibt es Tastaturwege.
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.surface-keys.test.ts` › „+ und − zoomen, 0 passt ein, Pfeile verschieben“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.vueflow.test.ts` › „Enter wählt die Karte mit Fokus“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.ink-keys.test.ts` › „Pfeiltasten bewegen den gewählten Strich um 10“ · 82c2cbaa8
  - Beleg: manuell · Kartenwahl mit Tab und Enter, Werkzeuge und Einpassen bei 1280, 1030, 700 und 640 Pixeln (Live-App, 25.12.2026)
- [x] Die neuen Zeichenelemente verändern keine Gruppenzuordnungen der Bibliothek.
  - Beleg: test · `e2e/jobs/04-projektdateien-lesen-und-aendern/canvas-bearbeiten.e2e.mjs` › „Ein Board der Bibliothek behält Gruppe und Strich“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.board-details.test.ts` › „eine neue schreibt nur das Board“ · 82c2cbaa8
- [x] Rückgängig, Wiederholen, Vorlagen und erneutes Öffnen erhalten Haftnotizen und Striche. JSON Canvas und unbekannte Erweiterungen bleiben erhalten.
  - Beleg: test · `unit/shared/whiteboards/references-drawing.test.ts` › „behält Haftnotizen und Striche samt Stil“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/composables/use-canvas-document.drawing.test.ts` › „nimmt Zeichnen und Radieren je als einen Schritt zurück“ · 82c2cbaa8
- [x] Ein Roundtrip-Test und ein Beispiel dokumentieren die Darstellung neuer Elemente außerhalb von Minimap. Bei inkompatiblen Änderungen ist das Original geschützt.
  - Beleg: test · `unit/shared/canvas/drawing-roundtrip.test.ts` › „schreibt das Beispiel unverändert zurück“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/composables/use-canvas-document.drawing.test.ts` › „öffnet eine neuere Erweiterung nur zum Ansehen“ · 82c2cbaa8
- [x] Eine Haftnotiz und ein Freihandstrich lassen sich anlegen, bewegen und entfernen. Ein abgebrochener Strich hinterlässt keine Änderung. Speichern und Laden bewahren unbekannte Felder und die Erweiterung nach Entscheidung 35.
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.ink.test.ts` › „legt eine Haftnotiz als gelben Textknoten“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.board-details.test.ts` › „lässt sich verschieben und bleibt dabei eine Haftnotiz“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.board-details.test.ts` › „lässt sich entfernen und zurückholen“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.ink.test.ts` › „verwirft einen mit Escape abgebrochenen Strich“ · 82c2cbaa8
- [x] Striche bleiben über Karten, Bildern, Rahmen und Verbindungen sichtbar. Im Auswahlmodus sind die darunterliegenden Elemente weiterhin anklickbar.
  - Beleg: manuell · Klick auf einen Strich über einer Karte wählt die Karte; der Textmarker liegt sichtbar über Karte und Rahmen (Live-App, 25.12.2026)
  - Beleg: test · `unit/renderer/src/canvas/flow.node.test.ts` › „legt Gruppen hinter alle Karten“ · 82c2cbaa8
- [x] Stift, Pinsel und Textmarker haben getrennte Einstellungen mit Live-Vorschau. Zehn Farben und eigene Farbwahl, 1 bis 32 Pixel Dicke, 10 bis 100 Prozent Deckkraft sowie runde, flache, auslaufende und schräge Spitzen sind wählbar.
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasPenPalette.test.ts` › „bietet zehn Farben, eigene Farbe, Dicke, Deckkraft und vier Spitzen“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.ink-style.test.ts` › „die Vorschau beim Zeichnen folgt Farbe, Dicke, Deckkraft und Spitze“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/stores/canvas-pens.node.test.ts` › „hält Dicke und Deckkraft in ihren Grenzen“ · 82c2cbaa8
- [x] Ein Werkzeugwechsel verändert bestehende Striche nicht. Die Vorschau und eine Layoutkopie erhalten Farbe, Spitze, Dicke und Deckkraft. Ältere Striche ohne Stilangaben bleiben sichtbar.
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.ink-style.test.ts` › „ein anderes Werkzeug oder ein anderer Stil ändert vorhandene Striche nicht“ · 82c2cbaa8
  - Beleg: test · `unit/shared/canvas/strokes.test.ts` › „zeigt ältere Striche ohne Stil mit dem Standard“ · 82c2cbaa8
- [x] Der Radierer entfernt nur getroffene Freihandstriche. Eine Ziehgeste lässt sich mit einem Schritt rückgängig machen. Escape bricht laufendes Zeichnen und Radieren ohne Datenverlust ab.
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.ink.test.ts` › „radiert getroffene Striche mit einer Geste“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.ink-style.test.ts` › „Escape vor dem Loslassen lässt alle Striche stehen“ · 82c2cbaa8

## Comments

16.12.2026 · [Stiftpalette und Vordergrundebene](../../whiteboards/prototype/bibliothek/clickdummy.html#stift) im Clickdummy ergänzt. Rahmenbewegung und Präsentation berücksichtigen den Strichstil in 09 und 10.

[Editor im Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html#editor)

15.12.2026 · Übergabe an den Autopilot. Freihand und Haftnotizen im bestehenden Editor.

18.12.2026 · Gebaut in Welle 6 des Umsetzungslaufs (`feature/whiteboards`), Commits 8c6c40822,aa58900e5,fc0d6866e,64c55b441,9c14658b9. Prüfung am Ende.

25.12.2026 · Ins Nachprüfen, Stand `82c2cbaa8`: CI „Entwurf grün“ (betroffene Unit-Tests und E2E auf Linux); lokal Whiteboard- und Canvas-Tests 1147 bestanden, `npm run check:push`, `npm run quality:change`, Typprüfung und Build grün. Nicht live geprüft: Englisch, macOS. Grenzen: Verbindungen lassen sich nicht mit der Tastatur wählen; Karten außerhalb des Ausschnitts sind keine Tab-Ziele. Von Hand prüfen: Mit Stift, Textmarker und Radierer zeichnen, möglichst auch mit einem echten Stift.
