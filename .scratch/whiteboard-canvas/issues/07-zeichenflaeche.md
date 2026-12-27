---
stage: verify
---

# 07: Zeichenfläche bis an den App-Rahmen

**What to build:** CanvasSurface im Whiteboard ohne Innenabstand über die gesamte verfügbare Fläche anzeigen.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 2, 6, 7, 18, 32, 40.

## Abnahmekriterien

- [x] Der Hintergrund berührt Kopfzeile, Fußzeile, linke und rechte Seitenleiste ohne Abstand. Bei geschlossener Leiste wächst die Fläche bis zur nächsten Kante.
  - Beleg: manuell · Fläche gemessen: links, rechts, oben und unten ohne Abstand bei 1280, 1030, 700 und 640 Pixeln; ohne Inspektor bis zur Fensterkante (Live-App, 25.12.2026)
- [x] Werkzeuge schweben über der Fläche. Zoom und Einpassen verändern nur den Ausschnitt. Die Bibliothek behält ihre Seitenabstände.
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.surface-keys.test.ts` › „geschrieben wird nichts“ · 82c2cbaa8
  - Beleg: manuell · Werkzeuge schweben, die Übersicht hat Seitenabstände (Live-App, 25.12.2026)
- [x] Die Zeichenwerkzeuge sind links vertikal angeordnet. Direkt über der Auswahl wechseln die Schnellaktionen mit dem Elementtyp. Ein Klick auf die freie Fläche hebt die Auswahl auf.
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.board.test.ts` › „links senkrecht die Zeichenwerkzeuge“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.vueflow.test.ts` › „ein Klick auf die freie Fläche hebt die Auswahl auf“ · 82c2cbaa8
- [x] Die rechte Leiste öffnet nur nach expliziter Wahl im Kontextmenü. Anklicken und Verbinden lassen sie geschlossen.
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.board.test.ts` › „öffnet den Inspektor erst über“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.board-details.test.ts` › „Verbinden legt die Kante an und lässt den Inspektor zu“ · 82c2cbaa8
- [x] Der Inspektor zeigt je nach Auswahl Board, Mehrfachauswahl, Gruppe, Element oder Verbindung. Position und Größe lassen sich numerisch bearbeiten. Farben, Typ und weitere Aktionen passen zur Auswahl. Die ausgewählte Karte bleibt sichtbar.
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.board-details.test.ts` › „zeigt eine Gruppe mit Namen, Lage“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.board-details.test.ts` › „zeigt eine Verbindung mit beiden Enden“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.board.test.ts` › „übernimmt Position und Größe als Zahlen“ · 82c2cbaa8
  - Beleg: manuell · gewählte Karte neben dem Inspektor sichtbar, auch bei 640 Pixeln (Live-App, 25.12.2026)
- [x] Beim Öffnen und Schließen der rechten Leiste wird die verfügbare Fläche neu berechnet. Der Composer und sein Schalter folgen in 31.
  - Beleg: manuell · Breite der Fläche mit offenem Inspektor bei 1280: 984 zu 691 Pixel, danach zurück (Live-App, 25.12.2026)
- [x] Bei 700, 1030 und 1280 Pixeln bleiben Werkzeuge erreichbar und der Hintergrund ist durchgehend, auch mit geöffneter rechter Leiste.
  - Beleg: manuell · Werkzeuge und Hintergrund bei 1280, 1030 und 700 Pixeln, mit und ohne Inspektor (Live-App, 25.12.2026)
- [x] Dateivorschau und Workflow-Editor bleiben bedienbar.
  - Beleg: test · `e2e/jobs/04-projektdateien-lesen-und-aendern/canvas-bearbeiten.e2e.mjs` › „Verschobener Knoten, neuer Textknoten und Kante stehen in plan.canvas“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/workflows/WorkflowCanvas.test.ts` › „fügt am Plus ein verbundenes Element hinzu“ · 82c2cbaa8
- [x] Oben links stehen Boardname und „Inhalt“. Kein zusätzlicher Zurück- oder Produktstudio-Button. Das Seitenpanel enthält keinen Agenten-Reiter. Die Grundansicht ist mit den vorhandenen Elementtypen prüfbar, weitere Typen ergänzen ihre Aktionen im jeweiligen Ticket.
  - Beleg: test · `unit/renderer/src/components/canvas/CanvasView.board.test.ts` › „zeigt oben links Boardname“ · 82c2cbaa8

## Comments

[Bestand](../specs/bestand.md) · [Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html#editor&jobs)

15.12.2026 · Übergabe an den Autopilot. Randlose Fläche und kontextbezogener Inspektor.

17.12.2026 · Gebaut in Welle 3 des Umsetzungslaufs (`feature/whiteboards`), Commits ed47da297,4a8111b63,a941be551,9410e8d02,3d7d9bc2e. Prüfung am Ende.

25.12.2026 · Der Teil „Aufträge“ des siebten Kriteriums steht jetzt in [06](06-projektaktionen.md), das sie baut (Entscheidung des Nutzers).

25.12.2026 · Ins Nachprüfen, Stand `82c2cbaa8`: CI „Entwurf grün“ (betroffene Unit-Tests und E2E auf Linux); lokal Whiteboard- und Canvas-Tests 1147 bestanden, `npm run check:push`, `npm run quality:change`, Typprüfung und Build grün. Nicht live geprüft: Englisch, macOS. Von Hand prüfen: Inspektor bei schmalem und breitem Fenster öffnen.
