# Session daneben öffnen: Feld-Miniatur statt vier Text-Knöpfen

[Clickdummy öffnen](clickdummy.html). Die Datei läuft direkt in einem Desktop-Browser, ohne Build.

Die Idee stammt aus dem Impeccable-Review des Popups vom 10. Dezember 2026 (Finding F8). Heute wählt man die Seite mit vier gleich aussehenden Text-Knöpfen („Links ←“ …), die nicht zeigen, neben welchem Feld die Session landet. Im Clickdummy steht rechts im Popup eine Miniatur des Feldes, aus dem das Popup kam, mit je einem Knopf auf jeder Seite. Steht die Maus oder der Fokus auf einem Knopf, zeigt die Miniatur die Teilung mit derselben gestrichelten Vorschau wie beim Ziehen an eine Randzone (`DropPreview.vue`).

**Übernommen** aus der App (Stand `b5ab3131`):

- Tokens, Grundstile, Knöpfe, Dialograhmen aus `src/renderer/src/styles/`
- Statusfarben aus `sessions/status.css`
- die Stile von `SessionPicker.vue`, `DropPreview.vue` und die Vorschau-Flächen aus `PaneDropZones.vue`

**Neu** sind nur die Ziel-Spalte und die Miniatur. Der Hintergrund mit den Feldern ist vereinfacht. **Erfunden** sind die Terminal-Inhalte und die Status der Sessions. Echt sind die Ticketnummern in den Titeln. Nichts wird gespeichert.

## Zum Durchklicken

1. Eine Karte wählen. Die vier Seiten-Knöpfe werden frei, und unten steht der Titel.
2. Mit der Maus über einen Seiten-Knopf fahren oder ihn mit Tab fokussieren: Die Miniatur zeigt, wo die Session hinkäme.
3. Klick auf den Knopf oder eine Pfeiltaste: Das Popup schließt, das neue Feld erscheint im Hintergrund. „Daneben“ in einer Feld-Kopfzeile öffnet das Popup für dieses Feld.
4. Esc, „Abbrechen“ oder ein Klick neben das Popup schließen es.

Die Leiste **Prototyp** unten rechts:

- springt in die Zustände
- schaltet die Variante „Miniatur zeigt die ganze Anordnung“: Die anderen Felder stehen gedämpft daneben, das Quellfeld hat den hellen Rahmen
- schaltet einen Datensatz mit 16 Sessions und langen Titeln ein
- zeigt das Protokoll, was in `layouts.json` geschrieben würde
- setzt alles zurück

## Direkt in einen Zustand springen

| Hash | Zustand |
|---|---|
| `#popup` | Popup, nichts gewählt |
| `#gewaehlt&vorschau=right` | Session gewählt, Vorschau rechts (auch `left`, `top`, `bottom`) |
| `#gewaehlt&vorschau=bottom&anordnung` | dasselbe mit der ganzen Anordnung in der Miniatur |
| `#leer` | Keine Session wählbar: Hinweis unten, keine Miniatur |
| `#into` | Popup für ein leeres Feld: Miniatur des leeren Feldes, ein heller Knopf |
| `#popup&stress` | 16 Sessions, lange Titel |
| `&panel` | Prototyp-Leiste offen |

## Offene Fragen

- Feld allein oder ganze Anordnung in der Miniatur? Die Anordnung zeigt den Zusammenhang. Bei vielen Feldern wird sie aber klein, und die Knöpfe stehen dann um die ganze Anordnung statt um das Quellfeld.
- Die Ziel-Spalte macht das Popup 840 statt 720 px breit. Unter etwa 760 px Fensterbreite rutscht sie unter die Karten.
- Braucht es die Wörter auf den Knöpfen noch, oder reichen die Pfeile neben der Miniatur? Die Wörter bleiben vorerst, weil Farbe und Form nie allein stehen.
