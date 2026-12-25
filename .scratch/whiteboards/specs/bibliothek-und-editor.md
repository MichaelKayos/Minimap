# Whiteboards · Kachelaktionen, Vorlagen ordnen und Bedienung im Editor

Zweiter Pull Request des Epics nach [PR 79](https://github.com/MichaelKayos/Minimap/pull/79). Es gelten die Specs von [Bibliothek](../spec.md), [Canvas](../../whiteboard-canvas/spec.md) und [Vorlagen](../../whiteboard-vorlagen/spec.md) sowie [Gemeinsames System](gemeinsames-system.md); bei Widerspruch gilt das gemeinsame System. Die Oberfläche folgt dem abgenommenen [Clickdummy](../prototype/bibliothek/README.md).

## Entscheidungen

1. **Umfang:** sieben Tickets in einem Pull Request, vier zum Editor und drei zur Bibliothek. · Nutzer, 25. Dezember 2026
2. **Ort:** Alles liegt in der Kern-Erweiterung `canvas`. Kanäle kommen in `whiteboardLibrary`, Texte in die Texte der Erweiterung. Der Kern importiert nichts davon. · folgt aus Gemeinsames System 6
3. **Gesten:** Auswahlrahmen, Schnellaktionen, Palette und Griffe gelten im Whiteboard-Editor. Die Canvas im Explorer und der Workflow-Editor behalten ihre Bedienung. · folgt aus `whiteboard-canvas/18`
4. **Beziehung an Kanten:** Der Eintrag steht in `whiteboard-canvas/19` deaktiviert da, bis `whiteboard-canvas/11` ihn freischaltet. · Nutzer, 17. Dezember 2026
5. **Zwischenstände:** Die Arbeit vom 18. Dezember an `whiteboard-canvas/18` und `whiteboard-vorlagen/05` ist Vorlage, kein Merge. Sie entstand vor dem gemeinsamen System und kennt weder die Erweiterung noch deren Kanal. · Vorschlag

## Was schon da ist

| Ticket | Vorhanden | Fehlt |
|---|---|---|
| `whiteboards/10` | Pin und Kachelmenü; `archived` im Index und der Kanal `setArchived` | Bearbeiten und Duplizieren an der Kachel, Archiv in der Oberfläche |
| `whiteboard-vorlagen/05` | Branch `feature/whiteboards-V05`: Gruppen, Kategorie, Labels, Dialog und Tests | Übertragen in die Erweiterung |
| `whiteboard-vorlagen/06` | Vorlagenkacheln mit Menü | Stern, Tags, Filter |
| `whiteboard-canvas/18` | Branch `feature/whiteboards-C18`: Auswahlrahmen, Verbinden per Klick und Tastatur, Tests | Übertragen auf die heutige Fläche |
| `whiteboard-canvas/19` | Leiste über der Auswahl, Menü mit „Details öffnen“ und Entfernen | Menü der freien Fläche, Umwandeln, Listen für Typ und Form |
| `whiteboard-canvas/20` | acht Formen in `shape-geometry.ts` | Palette, Hilfslinien, Einrasten |
| `whiteboard-canvas/21` | Größe ändern mit `NodeResizer` | acht getrennte Griffe, Verhältnis, Zahlen, Abbruch |

## Reihenfolge

| Welle | Bibliothek | Editor |
|---|---|---|
| 1 | `whiteboard-vorlagen/05` | `whiteboard-canvas/18` |
| 2 | `whiteboard-vorlagen/06` | `whiteboard-canvas/20` |
| 3 | `whiteboards/10` | `whiteboard-canvas/19` |
| 4 | | `whiteboard-canvas/21` |

Je Welle laufen Bibliothek und Editor nebeneinander. Gemeinsam berühren sie nur die Texte der Erweiterung: dort ergänzen, nichts umbauen. `whiteboards/10` kommt nach den Vorlagen, weil es auch deren Kacheln betrifft. `whiteboard-canvas/20` besitzt den Formkatalog, `whiteboard-canvas/19` liest ihn.

## Nachweis

- Je Ticket Unit-Tests; für Archivieren und Zurückholen, Vorlage ordnen und filtern sowie Auswählen, Verbinden und Form platzieren je ein Ablauf im E2E nach `docs/e2e-teststrategie.md`.
- Die Canvas im Explorer und der Workflow-Editor behalten ihre Tests unverändert.
- Live bei 1280, 1030 und 700 Pixeln, auch auf Englisch; die Probe „Entfernen“ der Canvas.
