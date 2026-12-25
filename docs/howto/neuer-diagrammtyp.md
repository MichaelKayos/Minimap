# Einen Diagrammtyp ergänzen

Die Diagramme ohne laufende App liegen in `src/shared/diagrams/`. Ein Agent schreibt eine Diagrammdatei, die Kommandos in `scripts/diagrams/` prüfen und zeichnen sie. Die Skills `explain-system` und `eli5` rufen sie über ein Bündel auf, das nur Node braucht. In der App zeigt die Kern-Erweiterung `diagrams` (`src/shared/plugins/diagrams/`) jede Datei auf `.diagrams.json` als Story, mit demselben Zeichner. Ein Beispiel ist [docs/diagramme/minimap.diagrams.json](../diagramme/minimap.diagrams.json).

Zuerst prüfen, ob Mermaid die Schreibweise schon hat: Der Typ `mermaid` nimmt sie dann ohne Änderung. Ein eigener Typ lohnt sich für Belege, Fokus oder mehrere Sichten auf dieselben Daten.

1. **Typ:** `src/shared/diagrams/types/<id>.ts` exportiert einen `DiagramType`: Zweck, Regeln und Beispiel für den Agenten (englisch), dazu `open`, das den Inhalt mit Valibot liest und einen Formfehler über `formProblem` meldet. `exampleStep` zeigt im Beispiel eine Sicht mit Fokus. `draw` gibt eine Szene zurück (`scene.ts`: Kästen, Grenzen, Linien, Lebenslinien). Farben, Fokus, Titel und Legende kommen von den gemeinsamen Teilen.
2. **Liste:** eine Zeile in `src/shared/diagrams/types/index.ts`. Kommandos, Story-Seite und App kennen den Typ damit.
3. **Bündel:** `npm run diagrams:build`, die Datei mit einchecken. Ein Test vergleicht sie mit dem Quelltext.

`tests/unit/shared/diagrams/diagrams.test.ts` prüft jeden Typ der Liste an seinem Beispiel: gültig, eigenständiges SVG, zweimal gezeichnet gleich. Eigene Tests braucht nur das Layout. Zu einer Szene meldet `check` von selbst gekürzten Text, verdeckte Linien und zu breite Sichten (`scene-hints.ts`).

## Eine häufige Frage ergänzen

`questions` nennt Fragen, die Menschen zu einem Projekt stellen, je mit fertigem Bild; der Skill `eli5` antwortet damit. Eine neue Frage ist ein Eintrag in `src/shared/diagrams/questions/software.ts` oder `product.ts`: die Frage in den Worten des Nutzers, wo die Antwort steht (`read`), was das Bild zeigt und weglässt (`show`), und ein Beispiel mit höchstens sieben Kästen. Danach `npm run diagrams:build`. `tests/unit/scripts/diagrams-questions.test.ts` zeichnet jedes Beispiel.

Ausprobieren:

```sh
node .claude/skills/explain-system/diagrams.mjs docs <id>
node .claude/skills/explain-system/diagrams.mjs story docs/diagramme/minimap.diagrams.json --out artifacts/diagramme
```
