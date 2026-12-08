---
description: "Wie verhält sich der Datei-Explorer beim Ansehen von Dateien in Bezug auf Vorschau, Sichtbarkeit, Live-Aktualisierung, Aktionen und Suche?"
---

# 01: Wie verhält sich der Datei-Explorer?

**Früher:** `session-app/05`

Map: [Session-App](../../sessions/specs/session-app-map.md)

**Type:** grilling

**Status:** resolved

## Question

Schon entschieden in [Fenster-Layout](../../app-rahmen/issues/01-fenster-layout.md): Der Explorer steht immer links als Baum wie in VS Code. Eine Datei öffnet sich nur lesend im Hauptbereich.

Wie verhält sich der Datei-Explorer zum Ansehen? Zu klären:

- Welche Dateitypen bekommen eine Vorschau (Text mit Syntaxfarben, Markdown gerendert, Bilder)?
- Werden versteckte und `.gitignore`-Dateien gezeigt?
- Aktualisiert sich die Liste live?
- Kann man eine Datei im Standard-Editor oder im Finder bzw. Explorer öffnen?
- Kann man einen Dateipfad in die Session übergeben?

## Answer

**Vorschau** (nur lesend, im Hauptbereich)

- Code und Text: mit Syntaxfarben.
- Markdown: gerendert, mit Umschalter auf den Quelltext.
- Bilder (png, jpg, gif, svg, webp): als Bild.
- Alles andere, auch PDF: Hinweis „Keine Vorschau“ und Knopf „Im Standardprogramm öffnen“.
- Große Dateien (ab etwa 1 MB): nur der Anfang, dazu ein Hinweis und derselbe Knopf.

**Sichtbarkeit**

- Alles ist sichtbar, ohne Ausnahme, auch `.git` und `.DS_Store`.
- Versteckte Dateien (Name beginnt mit Punkt) sind blass dargestellt.
- `.gitignore` spielt keine Rolle; z. B. `node_modules` erscheint normal.

**Live-Aktualisierung**

- Neue, gelöschte und umbenannte Dateien erscheinen sofort im Baum.
- Eine geöffnete Vorschau lädt neu, wenn sich die Datei ändert.
- Keine extra Markierung für geänderte Dateien.

**Rechtsklick auf Datei oder Ordner**

- „Im Standardprogramm öffnen“
- „Im Finder zeigen“ (Windows: im Explorer)
- „Pfad kopieren“, relativ zur Umgebung

**Datei an eine Session übergeben**

- Datei aus dem Baum auf das Terminal im Vollbild ziehen: Die App fügt `@relativer/pfad` in die Eingabe ein, ohne abzuschicken.
- Ziehen auf eine Kachel im Raster gibt es nicht.

**Suche nach Dateinamen (v1)**

- Öffnen mit Cmd+P (Windows: Strg+P) oder über eine Lupe im Kopf „EXPLORER“.
- Unscharfe Treffer wie in VS Code, über die ganze Umgebung, ohne Ausnahmen (auch `.git`).
- Bei mehreren Treffern mit gleichem Namen steht der Pfad dabei.
- Enter öffnet die Vorschau; im Baum wird die Datei aufgeklappt, markiert und in den sichtbaren Bereich gescrollt.
- Keine Volltextsuche.
