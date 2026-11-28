# 34: Datei-Vorschau

**What to build:** Klick auf eine Datei zeigt sie nur lesend im Hauptbereich. [Spezifikation](../spec.md) Abschnitt 5.5 und 8.2.

**Blocked by:** 33 (Explorer-Baum)

**Status:** ready-for-agent

- [ ] Anzeige mit Name und Pfad; ◀ Raster oder Esc führt zurück
- [ ] Code und Text mit Syntaxfarben (Shiki)
- [ ] Markdown gerendert (markdown-it), mit Umschalter auf Quelltext
- [ ] Bilder (png, jpg, gif, svg, webp) als Bild
- [ ] Alles andere, auch PDF: „Keine Vorschau“ und „Im Standardprogramm öffnen“
- [ ] Ab etwa 1 MB nur der Anfang, mit Hinweis und „Im Standardprogramm öffnen“
- [ ] Ändert sich die Datei, lädt die Vorschau neu
