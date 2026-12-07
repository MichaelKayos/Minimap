# 11: Oberfläche II: Explorer, Suche, Vorschau, Lesen

**Früher:** `i18n/06`

**What to build:** Alles rund um Dateien und Transkript über den Katalog: `FileExplorer`, `FileSearch`, `FolderSearch`, `FilePreview`, `ReadingView`, `MarkdownView`, `preview/frontmatter.ts`, `preview/markdown.ts`, `search/*`.

- `FileSearch.vue`: `toLocaleString('de')` folgt der Sprache (oder nutzt den Formatierer aus 08).
- Die Eigenschaften der Frontmatter (Ticket „Frontmatter als Eigenschaften“) bekommen englische Namen.
- Transkript-Inhalte bleiben unübersetzt.

**Blocked by:** 06

**Status:** resolved

- [x] Kein deutscher Text der Art A mehr in diesen Dateien
- [x] Hinweise mit Zahlen (etwa „mehr als … Dateien“) haben Einzahl und Mehrzahl in beiden Sprachen

## Comments

- Texte im Abschnitt `files` (`src/shared/i18n/de/files.ts`, `en/files.ts`), gegliedert nach `explorer`, `fileSearch`, `folderSearch`, `preview`, `markdown`, `reading`.
- Arbeits-Thread der Vorschau: Der Auftrag (`RenderJob`, Arten `markdown` und `markdowns`) trägt `uiLanguage`; `renderMarkdown(…, { language })` liest daraus „Eigenschaften“, „Leer“, „Bild:“, „eingebettet“ und „Diagramm nicht darstellbar“. Ohne Angabe Deutsch (Tests). Die Schlüssel der Frontmatter bleiben, wie sie in der Datei stehen.
- Umschalten live: `FilePreview` stellt bei einem Sprachwechsel neu dar. `ReadingView` merkt sich, welche Nachrichten in der aktuellen Sprache dargestellt sind, und stellt nach dem Wechsel alle neu dar; das alte HTML bleibt bis dahin stehen (kein Aufblitzen von Klartext).
- Der Arbeits-Thread der Dateisuche liefert nur Daten (Zahlen, Treffer); die Texte entstehen im Fenster. Die Zahl in „mehr als … Dateien“ folgt `currentLocale()`.
- Fehler aus Hauptprozess (`openFailure`, Ausfall der Suche) werden roh bzw. als Flag gehalten und erst in der Vorlage formatiert, damit auch sie umschalten.
- Ohne Text der Art A: `FileGlyph.vue`, `MarkdownView.vue`, `file-icon.ts`, `fuzzy.ts`, `message-markdown.ts`, `search/*`, `preview/highlight.ts`, `language.ts`, `diagram.ts`. Meldungen an `console.error` bleiben deutsch (Art B).
- Offen außerhalb dieses Tickets: `hostAppPhrases` und `renameBlock` in `src/shared/session.ts` sind deutsch. `ReadingView` nutzt `hostAppPhrases` nicht mehr (eigener Eintrag `files.reading.hostApp`).
- Nicht geprüft: das Umschalten in der laufenden App und die e2e-Tests (nur `vue-tsc`, `vitest`, `eslint`). Die deutschen Texte, die die e2e-Tests suchen, sind unverändert; neu ist nur die deutsche Einzahl „Ein Ordner ist nicht lesbar. …“ und „Erster Treffer“ / „Nur der erste Treffer.“.
- Der Arbeits-Thread der Vorschau lädt jetzt den ganzen Katalog (`shared/i18n`, nur relative Importe). Im gebauten Worker nicht geprüft; scheitert er, bleibt die Vorschau Klartext.
