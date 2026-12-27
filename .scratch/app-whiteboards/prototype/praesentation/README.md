# Clickdummy: Präsentations-Whiteboard

Entwurf zu [app-whiteboards/01](../../issues/01-clickdummy.md), Plan: [praesentation.md](../../specs/praesentation.md).

- Mit Neuladen: `npm run clickdummy -- app-whiteboards/praesentation`
- Als eine Datei: `npm run clickdummy:build -- app-whiteboards/praesentation --app`

## Durchklicken

1. In der Titelzeile, links neben der Lupe: „Auf der App zeichnen“ schaltet das Whiteboard der gezeigten Seite ein und aus.
2. Mit dem Laserpointer (L) bleibt die App bedienbar. Seite wechseln: Das Whiteboard wechselt mit.
3. Mit Stift (P) und Pfeil (A) zeichnen; ein Doppelklick auf die Fläche legt eine Notiz an. Tasten gelten, solange der Fokus nicht in der App steht.
4. Notiz ziehen verschiebt sie, Doppelklick ändert sie, das Kreuz oder Entf löscht sie.
5. „Speichern“ (Strg+S) legt das Whiteboard der Seite unter ihrem Namen ab. Der Ordner in der Leiste öffnet gespeicherte; „Archiv“ führt auf seine Seite.
6. Daneben „Neues Whiteboard“: leere Fläche mit denselben Werkzeugen, beim ersten Speichern mit Namen.
7. Esc schließt. Mit ungespeicherter Zeichnung fragt das leere Whiteboard nach.
8. Einstellungen › Ordner › Whiteboards: der Speicherort. Im Entwurf gilt er sofort, in der App erst mit „Speichern …“.

## Zustände

`#app`, `#ueber-app`, `#laser`, `#seite-geladen`, `#leer`, `#skizze`, `#speichern`, `#verlassen`, `#oeffnen`, `#speicherort`. Mit `&last` 60 Striche, 24 Notizen und 43 Dateien, mit `&nichts-gespeichert` keine Datei, mit `&startseite` das Fenster ohne Ordner, mit `&lang=en` Englisch.

## Echt und erfunden

- Echt: das Fenster der App mit den Beispieldaten, Dialograhmen, Rückfrage, Knöpfe, Stapel der Overlays.
- Neu: beide Knöpfe, Fläche, Leiste, Notiz, Laserpointer, Dialoge zum Speichern und Öffnen, Zeile in den Einstellungen, vier Symbole und vier Farbtokens.
- „Speichern“ schreibt nichts, Geladenes kommt aus dem Speicher. Das Panel „Prototyp“ zeigt im Protokoll Name und Zeichnung.
- Fehlt noch: Fehler beim Speichern, beim leeren Whiteboard ein Name, den es schon gibt, Löschen gespeicherter Whiteboards, die Gastseite des Browsers unter dem Laserpointer.
