# 03: Datei-Vorschau

**Früher:** `session-app/34`

**What to build:** Klick auf eine Datei zeigt sie nur lesend im Hauptbereich. [Spezifikation](../../sessions/specs/session-app.md) Abschnitt 5.5 und 8.2.

**Blocked by:** 02 (Explorer-Baum)

**Status:** resolved

- [x] Anzeige mit Name und Pfad; ◀ Raster oder Esc führt zurück
- [x] Code und Text mit Syntaxfarben (Shiki)
- [x] Markdown gerendert (markdown-it), mit Umschalter auf Quelltext
- [x] Bilder (png, jpg, gif, svg, webp) als Bild
- [x] Alles andere, auch PDF: „Keine Vorschau“ und „Im Standardprogramm öffnen“
- [x] Ab etwa 1 MB nur der Anfang, mit Hinweis und „Im Standardprogramm öffnen“
- [x] Ändert sich die Datei, lädt die Vorschau neu

## Comments

**Beim Bau entschieden** (in der Spezifikation, Abschnitt 8.2):

- Bilder erscheinen bis 20 MB ganz. „Nur der Anfang“ ab 1 MB gilt für Text, weil sich ein halbes Bild nicht sinnvoll zeigen lässt.
- HTML im Markdown erscheint als Text, auch etwa `<details>`. Bilder im Markdown, auch lokale, erscheinen nur als Hinweis „Bild: …“. Relative Links tun nichts.
- Die Content-Security-Policy erlaubt zusätzlich nur `blob:` für Bilder; `form-action` und `base-uri` sind jetzt gesperrt.
- Shiki läuft mit seiner JavaScript-Engine (ohne `wasm-unsafe-eval`) in einem eigenen Thread. Bei einer Datei mit 1 MB TypeScript stand der reine Text sofort da, die Farben nach etwa 0,8 s; die Oberfläche blockierte dabei höchstens etwa 0,33 s.

**Geprüft:** `npm run test:e2e` mit drei neuen Fällen. Einmalig mit einem nachgebauten PTY (nicht eingecheckt): Beim Öffnen der Vorschau bleibt das Terminal dasselbe, und Esc geht im Vollbild an die Session. Nicht geprüft: die installierte, paketierte App.

**Lokaler Hinweis:** Unter Node 26 entpackte WDIO seinen ChromeDriver nicht zu Ende. Von Hand mit `unzip` entpackt lief die Suite. Die Doku und CI nutzen Node 24.

### Beim Abschluss nachgetragen (2026-12-01)

- Die Abweichung bei großen Bildern (ganz bis 20 MB) hat der Nutzer bestätigt.
