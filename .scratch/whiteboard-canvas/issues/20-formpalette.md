# 20: Formpalette und präzises Platzieren

**What to build:** Die acht vorhandenen Canvas-Formen als Palette anbieten. Hilfslinien und das Einrasten an Objekten oder dem Punktraster unterstützen präzise Positionierung.

**Type:** task

**Blocked by:** 18

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 19, 20, 23.

Pull Request: [Kachelaktionen, Vorlagen ordnen und Bedienung im Editor](../../whiteboards/specs/bibliothek-und-editor.md)

## Abnahmekriterien

- [ ] Die Formpalette zeigt alle verfügbaren Gruppen als Abschnitte ohne Reiter. Beim Scrollen bleibt die Suche sichtbar. Sie filtert alle Abschnitte gleichzeitig und blendet leere Gruppen aus. Bei null Treffern erscheint ein Hinweis.
  - Prüfung: standard · Abschnitte ohne Reiter, Suche bleibt oben; kein Treffer zeigt den Hinweis · manual
- [ ] Die Suche hat beim Öffnen den Fokus. Pfeiltasten navigieren zwischen Treffern. Enter platziert die gewählte oder erste gefundene Form. Escape leert zuerst die Suche und schließt bei leerem Feld die Palette. Drag-and-drop funktioniert auch bei aktiver Suche.
  - Prüfung: standard · Suchen, Pfeile und Enter platzieren; erstes Escape leert, zweites schließt; Ziehen bei aktiver Suche · manual
- [ ] „Form“ zeigt alle acht Umrisse mit Namen. Ziehen zeigt eine Vorschau und platziert die Form an der Abwurfstelle. Abbruch oder Loslassen außerhalb erzeugt kein Element.
  - Prüfung: standard · Acht Umrisse mit Namen; Form liegt am Abwurfpunkt; Abbruch lässt die Datei gleich · manual
- [ ] Wahl und anschließender Klick sowie eine Tastaturalternative sind möglich. Die neue Form ist ausgewählt und ihr Text per Doppelklick oder F2 bearbeitbar.
  - Prüfung: standard · Klick und Tastatur platzieren; Form gewählt, F2 öffnet den Text · manual
- [ ] Hilfslinien, Objektfang und Rasterfang sind unabhängig schaltbar. Kanten und Mittelpunkte rasten über verschiedene Vergrößerungen hinweg mit gleichem Bildschirmabstand ein.
  - Prüfung: standard · Drei Schalter unabhängig; Fangabstand am Bildschirm bei Zoom 50 und 200 Prozent gleich · manual
- [ ] Alt erlaubt vorübergehend freies Verschieben. Mehrfachauswahl behält alle relativen Abstände. Platzieren und Verschieben sind jeweils mit einem Schritt rückgängig zu machen.
  - Prüfung: standard · Alt schaltet das Einrasten aus; Abstände der Auswahl gleich; je ein Rückgängig · manual
- [ ] Die Ausrichtung berücksichtigt die Kamera und die aktuelle Leistenbreite. Aktive Hilfslinien verschwinden beim Loslassen und Abbruch.
  - Prüfung: standard · Richtig ausgerichtet bei verschobenem Ausschnitt und offenem Inspektor; Linien danach weg · manual
- [ ] Objektfang und Hilfslinien sind anfangs an, Rasterfang ist aus. Die acht Grundformen stehen in einem Abschnitt. Weitere Abschnitte können ohne Reiter ergänzt werden.
  - Prüfung: standard · Vorgaben in einem neuen Profil; ein Abschnitt mit acht Grundformen · manual

## Comments

[Formpalette](../../whiteboards/prototype/bibliothek/clickdummy.html#formen) · [Vorhandene Geometrie](../../../src/renderer/src/canvas/shape-geometry.ts)

15.12.2026 · Übergabe an den Autopilot. Formsuche und Einrasten.
