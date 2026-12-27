# 49: Entscheidung: Dateien vom System auf das Fenster ziehen

**Früher:** `technik/89`

**What to build:** Heute liest die Oberfläche den Pfad einer vom System hereingezogenen Datei über `api.pathOfFile(File)` (`webUtils.getPathForFile`). Unter Tauri gibt es das nicht. Zu entscheiden ist, wie Minimap Drops vom System künftig behandelt.

**Type:** grilling

**Status:** ready-for-human — Entscheidung

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt A5. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Tauri liefert Drops vom System mit Pfad nur über den eigenen Drag-and-Drop-Handler (`onDragDropEvent`). Ist er an, bekommt die Webview keine HTML5-Drops von Systemdateien, und laut Tauri-Doku funktioniert unter Windows HTML5-Drag-and-Drop innerhalb der Seite nicht mehr (nicht an der Quelle geprüft).
- Minimap zieht innerhalb der Seite an fünf Stellen: Explorer → Terminal (`file-drag.ts:39`, `TerminalPane.vue:452`), `TicketReferences.vue:84-86`, `EdgeDropZones.vue`, `SessionPicker.vue:35`, `BoardColumns.vue:45-80`. `NewTicketImages.vue:105` liest die Bytes hereingezogener Systemdateien.
- Wege: (a) Drops vom System nur über den Handler des Hosts, Ziehen in der Seite auf Zeigerereignisse umbauen; (b) HTML5 behalten und Pfade vom System aufgeben (nur Bytes, also keine `@pfad`-Erwähnung im Terminal); (c) je System verschieden.
- Was sich heute schon lohnt, unabhängig von der Antwort: `pathOfFile` als einzige Stelle hinter einem Ereignis „Datei mit Pfad abgelegt“ kapseln.

## Abnahmekriterien

- [ ] Die Entscheidung steht als ADR unter `docs/adr/`.
- [ ] Folgetickets für den gewählten Weg sind angelegt.

## Comments
