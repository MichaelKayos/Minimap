# Das Projekt-Kit: ein Projekt ohne Minimap abfragen

Wer ein Projekt klont, das mit Minimap geführt wird, kann Board, Tickets, Blocker und Pull Requests auch ohne Minimap abfragen: mit einer Datei, `.minimap/kit.mjs`, und Node ab Version 20. Das Kit liest nur. Es schreibt nichts, startet nichts und öffnet keine Verbindung. Entscheidung: [ADR 0055](adr/0055-projekt-kit-als-datei-im-projekt.md).

## Kopieren

Minimap schreibt die Datei noch nicht selbst ins Projekt. Bis dahin von Hand: die Vorlage [`packages/project-kit/kit.mjs.txt`](../packages/project-kit/kit.mjs.txt) aus diesem Repository in das Projekt kopieren und dabei umbenennen.

```sh
cp <minimap-repository>/packages/project-kit/kit.mjs.txt <projekt>/.minimap/kit.mjs
```

Der Ordner `.minimap/` muss dafür da sein. Eingecheckt hat das Kit jeder, der das Projekt klont. Eine neue Fassung kommt auf demselben Weg; `version` nennt die vorhandene.

## Benutzen

```sh
cd <projekt>
node .minimap/kit.mjs hilfe               # alle Befehle
node .minimap/kit.mjs stand               # Bereiche, Tickets je Spalte, offene Pull Requests je Stufe
node .minimap/kit.mjs tickets --blockiert # was gerade wartet
node .minimap/kit.mjs stand --json        # dieselbe Antwort für Skripte und Agenten
```

Exit-Code 0, 1 bei unlesbaren Dateien oder Lücken mit `spur … --streng`, 2 bei falschem Aufruf. Sessions, Terminals, Autopilot und Harness kennt das Kit nicht, ihr Zustand liegt nicht im Projektordner; die Antwort sagt das unter „Minimap nötig für“.

## In einem fremden Klon ist die Datei fremder Code

`.minimap/kit.mjs` in einem Projekt, das jemand anders geschrieben hat, ist ein Programm von dort, auch wenn es wie das Kit aussieht. `node` führt es mit allen Rechten des eigenen Benutzerkontos aus. Die Prüfsumme in der ersten Zeile steht in der Datei selbst und beweist nicht, dass sie von Minimap stammt. Wer sicher gehen will, vergleicht sie mit der Vorlage aus diesem Repository oder ersetzt sie dadurch:

```sh
diff <minimap-repository>/packages/project-kit/kit.mjs.txt .minimap/kit.mjs
```

Minimap führt ein Kit aus einem Projekt nie aus. Wie man das Kit ändert und neu bündelt, steht bei `npm run kit:build` in den [Entwicklungsbefehlen](howto/entwicklungsbefehle.md).
