# Erweiterung `minimap` im Dateiformat

Stand von [03 · Zeichnen und strukturieren](../issues/03-zeichnen.md), nach [Entscheidung 35](../spec.md). Beispiel: [`fixtures/whiteboards/zeichnen.canvas`](../../../fixtures/whiteboards/zeichnen.canvas), geprüft im Roundtrip-Test `tests/unit/shared/canvas/drawing-roundtrip.test.ts`.

## Aufbau

- `metadata.minimap` gehört Minimap. Darin stehen `version` (zurzeit `1`), `strokes` für die Striche des Boards und `page`, wenn das Board zu einer Seite der App gehört: ihr Titel (`title`) und, wo sie bekannt ist, die Ansicht (`view`).
- Ein Strich hat `id` und `points` (abwechselnd x und y in Canvas-Koordinaten). `tool` (`pen`, `arrow`, `brush`, `marker`), `color`, `width` (1 bis 32), `opacity` (10 bis 100) und `tip` (`round`, `flat`, `taper`, `chisel`) sind optional. Ohne diese Angaben zeichnet Minimap einen dünnen, runden Strich in der gedämpften Schriftfarbe.
- `minimap` an einem Knoten oder an einer Kante trägt Einträge des Elements: `ref` für verknüpfte Quellen (04) und `kind: "sticky"` für eine Haftnotiz.
- Ein Pfeil (`arrow`) ist ein gerader Strich mit Spitze; ihn zieht das schnelle Zeichnen, der Editor zeigt, verschiebt und entfernt ihn.
- Modell und Prüfung teilen sich schnelles Zeichnen und Editor in `src/shared/whiteboard/`: `stroke.ts` (Strich und Grenzen), `schema.ts` (Lesen eines Eintrags), `stroke-shape.ts` (Aussehen), `file.ts` (ganze Datei samt `page`).
- Version, Schutz und Schreiben eines Eintrags liegen in `src/shared/canvas/minimap-extension.ts`. Spätere Tickets (09, 11, 26, 33) ergänzen dort ihren Eintrag in `BOARD_ENTRIES` oder `ITEM_ENTRIES`.

## Darstellung außerhalb von Minimap

- Eine Haftnotiz ist ein gewöhnlicher Textknoten mit Farbe `3` (Gelb). Obsidian und andere JSON-Canvas-Programme zeigen sie als gelbe Textkarte.
- Freihandstriche stehen nur unter `metadata.minimap`. Andere Programme zeigen sie nicht.
- Ob ein anderes Programm beim Speichern `metadata.minimap` und `minimap` an den Knoten behält, hängt von diesem Programm ab.

## Schutz

- Minimap ändert in der Erweiterung nur den betroffenen Eintrag. Unbekannte Schlüssel, unlesbare Striche und fremde Felder bleiben erhalten.
- Nennt `metadata.minimap.version` eine neuere Version oder ist die Erweiterung unlesbar, öffnet Minimap das Board nur zum Ansehen und zeigt dazu einen Hinweis. Die Datei bleibt unverändert.
- Ändern beide Seiten die Striche zugleich, führt Minimap die Listen je Strich über die `id` zusammen.
