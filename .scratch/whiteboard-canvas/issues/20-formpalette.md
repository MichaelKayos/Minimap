# 20: Formpalette und präzises Platzieren

**What to build:** Die acht vorhandenen Canvas-Formen als Palette anbieten. Hilfslinien und das Einrasten an Objekten oder dem Punktraster unterstützen präzise Positionierung.

**Type:** task

**Blocked by:** 18

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 19, 20, 23.

## Abnahmekriterien

- [ ] Die Formpalette zeigt alle verfügbaren Gruppen als Abschnitte ohne Reiter. Beim Scrollen bleibt die Suche sichtbar. Sie filtert alle Abschnitte gleichzeitig und blendet leere Gruppen aus. Bei null Treffern erscheint ein Hinweis.
- [ ] Die Suche hat beim Öffnen den Fokus. Pfeiltasten navigieren zwischen Treffern. Enter platziert die gewählte oder erste gefundene Form. Escape leert zuerst die Suche und schließt bei leerem Feld die Palette. Drag-and-drop funktioniert auch bei aktiver Suche.
- [ ] „Form“ zeigt alle acht Umrisse mit Namen. Ziehen zeigt eine Vorschau und platziert die Form an der Abwurfstelle. Abbruch oder Loslassen außerhalb erzeugt kein Element.
- [ ] Wahl und anschließender Klick sowie eine Tastaturalternative sind möglich. Die neue Form ist ausgewählt und ihr Text per Doppelklick oder F2 bearbeitbar.
- [ ] Hilfslinien, Objektfang und Rasterfang sind unabhängig schaltbar. Kanten und Mittelpunkte rasten über verschiedene Vergrößerungen hinweg mit gleichem Bildschirmabstand ein.
- [ ] Alt erlaubt vorübergehend freies Verschieben. Mehrfachauswahl behält alle relativen Abstände. Platzieren und Verschieben sind jeweils mit einem Schritt rückgängig zu machen.
- [ ] Die Ausrichtung berücksichtigt die Kamera und die aktuelle Leistenbreite. Aktive Hilfslinien verschwinden beim Loslassen und Abbruch.
- [ ] Objektfang und Hilfslinien sind anfangs an, Rasterfang ist aus. Die acht Grundformen stehen in einem Abschnitt. Weitere Abschnitte können ohne Reiter ergänzt werden.

## Comments

[Formpalette](../../whiteboards/prototype/bibliothek/clickdummy.html#formen) · [Vorhandene Geometrie](../../../src/renderer/src/canvas/shape-geometry.ts)

15.12.2026 · Übergabe an den Autopilot. Formsuche und Einrasten.
