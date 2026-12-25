# Leseansicht am Rechner ausprobieren

Clickdummy zu [remote-control/02](../../issues/02-clickdummy-leseansicht.md), Plan: [Ausbau](../../specs/ausbau.md), Vorschläge 7 bis 11.

- Mit Neuladen: `npm run clickdummy -- remote-control/leseansicht`
- Als Datei: `npm run clickdummy:build -- remote-control/leseansicht` schreibt `dist/clickdummy.html` (nicht im Repo)

| Hash | Was |
|---|---|
| `#laeuft`, `#frage` | im Terminal, laufend und mit offener Frage |
| `#vscode` | in VS Code, ohne „Übernehmen“ |
| `#beendet` | beendet, mit „Fortsetzen“ |
| `&heute` | dieselbe Session in der heutigen Leseansicht |
| `&last` | ein Verlauf mit vierzig Runden |

Durchklicken: Werkzeuge aufklappen, „Übernehmen“, „In neuem Chat fortsetzen“ und starten. Der Chat öffnet sich daneben.

**Echt:** Kopf, Fußzeile, Verlauf mit Markdown, Dialograhmen, Texte aus dem Katalog; mit `heute` die ganze Ansicht der App. **Erfunden:** Sessions, Ziele der Werkzeuge, Modellliste. Der neue Chat ist nur angedeutet, „Fortsetzen“ schreibt nur ins Protokoll.
