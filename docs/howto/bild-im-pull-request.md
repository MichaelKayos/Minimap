# Bild im Pull Request

Das Bild steht unter **Was**, **Nutzen** und **Outcome**, vor `## Tickets`. Es zeigt auf einen Blick, was entsteht. Ein Bild reicht; ein zweites nur für ein Vorher und Nachher.

## Welches Bild

1. Es gibt eine Oberfläche: Screenshot aus dem Clickdummy, nach dem Bau aus der App, wenn beide sich unterscheiden.
2. Es gibt einen Ablauf oder Aufbau, den man sehen kann: ein kleines Mermaid-Diagramm (höchstens etwa acht Knoten, Wörter des Nutzers statt Modulnamen) direkt als Codeblock `mermaid` in der Beschreibung. GitHub zeichnet es selbst, es gibt nichts abzulegen.
3. Sonst kein Bild, auch kein Platzhalter.

## Screenshot machen

Aus dem Clickdummy, mit dem Hash des Zustands, der die Idee am besten zeigt (`--app` nur, wenn der Clickdummy das ganze Fenster zeigt):

```sh
npm run clickdummy:build -- <bereich>/<thema> [--app]
npx playwright screenshot --viewport-size=1280,800 --wait-for-timeout=4000 "file:///<absoluter Pfad>/.scratch/<bereich>/prototype/<thema>/dist/clickdummy.html#<zustand>" <ordner außerhalb des Repos>/<name>.png
```

Aus der App: `npm run live` nach [Live-Prüfung](live-pruefung.md) mit einem Beispielordner. Die Live-App liest trotz frischem Profil das echte `~/.claude`; ein Bild aus ihr zeigt darum nur die eine Ansicht, um die es geht (`npm run live -- shot <name> --selector=<css>`), ohne Startseite und Sessionlisten.

Sieh dir jedes Bild an, bevor du es ablegst. Es darf nur Beispieldaten zeigen: keine Sessions, Projekte, Pfade, Namen oder Konten des Nutzers.

## Ablegen und einsetzen

```sh
npm run pr:bild -- <name>.png --id <id des PRs> --alt "<was zu sehen ist>"
```

Der Befehl gibt die Markdown-Zeile aus; sie kommt in die Beschreibung (`gh pr edit <pr> --body-file <datei>`). Prüfe danach auf der Seite des PRs, dass das Bild erscheint. PNG, JPEG, GIF und WebP bis 1 MB; darüber einen Ausschnitt nehmen.

**Das Bild ist sofort öffentlich**, und eine abgelegte Fassung bleibt über ihre Adresse abrufbar, auch wenn die Beschreibung sie nicht mehr zeigt.

## Wo es liegt

Im eigenen Repository unter `refs/pr-bilder/<id des PRs>`, einem Verweis neben Branches und Tags. Klone und `git fetch` holen ihn nicht, kein Workflow läuft darauf, und das Löschen des Branches beim Merge berührt ihn nicht. Jedes Bild ist ein Commit auf dem vorigen; die Adresse nennt den Commit, darum zeigt ein gemergter PR immer das Bild von damals.

- Alle ansehen: `git ls-remote origin "refs/pr-bilder/*"`
- Adressen von Branches (`blob/<branch>/…`) enden mit dem Branch, relative Pfade löst GitHub in einer Beschreibung nicht auf.
