# Einen Handbuchartikel hinzufügen

1. Lege unter `docs/manual/en/` eine Markdown-Datei mit einer kurzen ersten H1 als Navigationstitel an. Die deutsche Fassung liegt unter `docs/manual/de/`.
2. Ergänze in [user-manuals-manifest.json](../../user-manuals-manifest.json) einen Eintrag unter `articles`. Die Reihenfolge im Manifest bestimmt die Reihenfolge innerhalb der jeweiligen Gruppe.

   ```json
   {
     "id": "move",
     "type": "how-to",
     "files": {
       "en": "docs/manual/en/move.md",
       "de": "docs/manual/de/move.md"
     }
   }
   ```

3. Vergib eine eindeutige ID und behalte sie bei Umbenennungen bei. Die kontextsensitive Hilfe verwendet diese ID. Als Typen stehen `tutorial`, `how-to`, `reference` und `explanation` zur Wahl. Die Dateipfade gelten ab dem Repo-Stamm. Fehlt die deutsche Übersetzung, lass `de` weg. Die App zeigt dann die englische Fassung.
4. Verlinke Artikel relativ zur aktuellen Datei, etwa `[Übergabe](../en/review.md)`. Das Ziel muss im Manifest stehen. Die App ermittelt darüber die ID und öffnet die passende Sprachfassung. Lege Screenshots und GIFs mit Beispieldaten unter `docs/manual/images/` ab und binde sie mit beschreibendem Alternativtext ein, etwa `![Feature Backlog mit zwei Features](../images/backlog.png)`.
5. Prüfe im Repo-Stamm mit `npx vitest run tests/unit/renderer/src/manual/bundle.node.test.ts` das echte Manifest und mit `npm run build` die Auslieferung. Kontrolliere in der App die Reihenfolge, die Verweise und die Lesbarkeit der Bilder in beiden Sprachen.
