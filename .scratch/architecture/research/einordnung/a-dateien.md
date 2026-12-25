# Einordnung des Fenstervertrags: Dateien: Explorer, Vorschau, Suche

Stand: `eb2136528` (Worktree `feature-zielarchitektur-umbau-tickets`), 24. Dezember 2026; bis `94bcb55c0` hat sich unter `src/` nichts geändert. Die Einträge sind aus `contract` (`src/shared/contract/index.ts`) in Node geladen und gezählt; die Zahlen stimmen mit der Zeile „Dateien (Explorer, Vorschau, Suche)“ im Plan überein (21 Anfragen, 7 Nachrichten, 18 Ereignisse). Zu diesem Teil gehören nur `explorer`, `preview` und `search`; `canvas`, `recent`, `environmentFile` und `clipboard` zählt der Plan zu anderen Bereichen, sie stehen hier nicht. Ereignisse stehen nicht in der Tabelle, sondern in der Antwortform des Eintrags, zu dem sie gehören.

## Vertragsdateien, Routen und wer sie registriert

| Bereich im Vertrag | Vertragsdatei | Route | registriert von | Anfragen | Nachrichten | Ereignisse |
| --- | --- | --- | --- | --- | --- | --- |
| `explorer` | `explorer.ts` | `routes/explorer.ts` | Kern | 3 | 2 | 14 |
| `preview` | `preview.ts` | `routes/preview.ts` | Kern | 14 | 1 | 2 |
| `search` | `search.ts` | `routes/search.ts` | Kern | 4 | 4 | 2 |
| **Summe** | | | | **21** | **7** | **18** |

## Zusammenfassung

### Zahl der Einträge je Einordnung

| Einordnung | Einträge |
| --- | --- |
| lesend | 14 |
| schreibend | 6 |
| navigate | 1 |
| fensterprivat | 1 |
| Strom-Ende | 2 |
| entfällt | 1 |
| offen | 3 |
| **aufrufbar gesamt** | **28** |

Die offenen Zeilen sind entschieden; den Ausgang je Zeile nennt der Nachtrag am Ende.

- **Vergleich mit dem Plan** (22 fachlich, 1 fensterprivat, 5 unklar): Hier werden 23 Einträge eine Operation oder Teil einer (14 lesend, 6 schreibend, 1 navigate, 2 Strom-Ende), 1 bleibt fensterprivat, 1 entfällt, 3 sind offen. Der Plan zählt nur und nennt als unklar nur `preview.show` beim Namen; ein Abgleich je Eintrag ist darum nicht möglich.
- **Ein Eintrag ist tot:** `search.markdownPaths` (Beleg in der Tabelle). Alle anderen haben einen Aufrufer unter `src/renderer` (Textsuche je Kennung; `preview.externalImage` von Hand nachgesehen).
- **Kein Eintrag nimmt die Umgebung als Argument.** Alle 28 lesen sie vom rufenden Fenster; Pfade sind relativ dazu.
- **Keine Kern-Erweiterung:** Alle drei Bereiche registriert der Kern. **Keine Route startet eine Session.**
- **Wie gelesen:** Vertrag und Routen-Handler aller 28 Einträge sind gelesen, dazu `open-entry.ts` und `external-image.ts`. Die übrigen Dienste (`src/main/explorer/`) nicht; `preview.reviewSource`, `reviewCurrent`, `reviewNotes` und `saveReviewNote` sind nach Name, Schema und Handler eingeordnet (der Vertrag kommentiert sie nicht).

### Offen: Fragen und Empfehlungen

- **O1 · `preview.openFile`** (dieselbe Frage in Board und Git). Frage: Ist „im Standardprogramm öffnen“ eine Operation? Die Regeln nennen es nicht; hier kommt ein nativer Dialog dazu, wenn die Datei ein Programm starten würde. **Empfehlung:** fensterprivat (wird keine Operation): Wirkung nur auf dem Bildschirm des Menschen, und ein Aufrufer ohne Fenster soll nie ein Programm des Systems starten.
- **O2 · `preview.readMarkdownDraft`, `preview.writeMarkdownDraft`** (dieselbe Frage bei den Entwürfen der Inbox). Frage: Sind ungespeicherte Entwürfe der Oberfläche Daten oder Zustand des Fensters? Sie liegen im Profil je Ordner und Datei und überstehen einen Neustart; die Liste in A2 ist abschließend und nennt sie nicht. **Empfehlung:** keine Operation; A2 um „Entwürfe und Ansichtsgedächtnis der Oberfläche“ ergänzen. Ein Aufrufer liest und schreibt die Datei selbst (`preview.save`), nicht den Entwurf des Menschen.

### Weitere Punkte für die Tickets (nicht als offen gezählt)

- **Dateiinhalt lesen fehlt als Anfrage.** Den Text einer Datei liefert heute nur `preview.show` über `preview.update`, gebunden an ein Feld. Für den Katalog zwei Operationen: `navigate` (zeigt im Feld, `no-window` ohne Fenster) und eine lesende mit Pfad als Argument, als Ergebnis und als Strom für Änderungen. Sie gehört in Gruppe D2.
- **Stufe für `navigate`:** A11 nennt für diese Wirkung keine Stufe, und im Katalog trägt sie heute keine Operation (`view.windows`, `view.show` und `view.capture` sind `read`). Vorschlag hier: `control`, weil der Eintrag ändert, was der Mensch in seinem Fenster sieht; die Alternative ist `see`. Eine Entscheidung für alle Bereiche. Betrifft `preview.show`.
- **`preview.externalImage` und A23:** Das Feld `once` ist eine Freigabe des Nutzers für einen Host. Vorschlag: Die Operation lädt nur, was die gespeicherten Regeln erlauben; `once` nimmt das Tor nur vom `owner`.
- **Antwort nur als Ereignis:** `explorer.showFolders` → `listing`, `preview.show` → `update`, `search.start` → `files`, `search.textStart` → `text`.
- **Bindung an ein Fenster:** Ordnerwächter, Vorschau je Feld, je eine Dateiliste und eine Textsuche je Fenster, der Markdown-Index je Fenster (`scopeOf(sender)`).
- **Was der Vertrag dieser drei Bereiche nicht hat:** Umbenennen und Verschieben von Dateien und das Anlegen von Ordnern. Eine neue Datei entsteht über `preview.save` mit `expectedHash: null`. Was die Oberfläche nicht kann, verlangt A4 auch nicht von der CLI.
- **Gemischter Eintrag**, nach der stärksten Wirkung eingeordnet: `preview.markdownHistory`.

### Vorschlag für den Schnitt in Tickets

Vier Gruppen, keine über 15 Operationen. D1 und D3 sind ohne Vorarbeit umziehbar. D2 braucht Ströme im Katalog und nimmt die neue lesende Operation für den Dateiinhalt auf. D4 wartet auf die Antworten zu O1 und O2 und auf die Stufe für `navigate`.
Die Zahlen zählen heutige Einträge; `preview.markdownHistory` geteilt und das Lesen des Dateiinhalts kommen dazu.

| Gruppe | Operationen | Kennungen |
| --- | --- | --- |
| **D1** Dateien, Dokumente und Links lesen (Ergebnis) | 11 | `explorer.linkTarget`, `explorer.existingFiles`, `preview.reviewSource`, `preview.reviewCurrent`, `preview.markdownCurrent`, `preview.externalImage`, `preview.documentImage`, `preview.reviewNotes`, `search.linkExcerpt`, `search.markdownLinks`, `search.markdownSuggestions` |
| **D2** Ordner beobachten und suchen (Ströme) | 3 | `explorer.showFolders`, `search.start`, `search.textStart` |
| **D3** Dateien schreiben | 6 | `explorer.delete`, `preview.exportDiagram`, `preview.markdownHistory`, `preview.saveDocumentImage`, `preview.saveReviewNote`, `preview.save` |
| **D4** Einordnung durch den Nutzer und Fensternahes | 4 | `preview.readMarkdownDraft` (offen), `preview.writeMarkdownDraft` (offen), `preview.show` (navigate), `preview.openFile` (offen) |
| *ohne Ticket für eine Operation* | 4 | `explorer.showMenu` (fensterprivat), `search.markdownPaths` (entfällt), `search.stop` (Strom-Ende), `search.textStop` (Strom-Ende) |

## Tabelle

Lesart: **Stufe** nach A11 (`see` für Lesen, `control` für Schreiben). **Antwortform** nennt bei einem Strom das heutige Ereignis. **Umgebung** sagt, woher der Eintrag den Ordner nimmt. **Strom-Ende** heißt: Der Eintrag wird das Abmelden eines Stroms und bekommt keine eigene Operation. In Klammern am Ende der Bemerkung: Art des Eintrags und ob er heute `reads: true` trägt; die Marke ist nicht die Einordnung.

### `explorer` (Kern)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `explorer.linkTarget` | Löst einen Pfad zu Datei oder Ordner auf | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | D1 |
| `explorer.showFolders` | Beobachtet den Inhalt der gezeigten Ordner | lesend | `see` | Strom (heute `explorer.listing`) | vom Fenster, dazu Zustand je Fenster | Antwortet nur als Ereignis. Die Eingabe ist die ganze Menge der aufgeklappten Ordner des Fensters; die Operation nimmt einen Ordner je Strom. (Nachricht, mit `reads`) | D2 |
| `explorer.showMenu` | Zeigt das Rechtsklick-Menü einer Datei oder eines Ordners | fensterprivat | – | – | nur Fenster | Menü. Die Wahl kommt über 13 Ereignisse `…Chosen` zurück; auch sie bleiben fensterprivat. (Nachricht, mit `reads`) | – |
| `explorer.existingFiles` | Prüft, welche Einträge Dateien der Umgebung sind | lesend | `see` | Ergebnis | vom Fenster | Für Dateipfade in der Ausgabe eines Terminals. (Anfrage, mit `reads`) | D1 |
| `explorer.delete` | Löscht Einträge, in den Papierkorb oder endgültig | schreibend | `control` | Ergebnis | vom Fenster | Fragt nicht nach; gefragt hat die Oberfläche. Ohne `permanent` in den Papierkorb des Systems. (Anfrage, ohne `reads`) | D3 |

### `preview` (Kern)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `preview.reviewSource` | Liest den Text einer gemerkten Fassung eines Dokuments | lesend | `see` | Ergebnis | vom Fenster | Für die Prüfung eines Markdown-Dokuments. (Anfrage, mit `reads`) | D1 |
| `preview.reviewCurrent` | Prüft, ob eine gemerkte Fassung noch gilt | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | D1 |
| `preview.markdownCurrent` | Prüft, ob eine Datei noch den erwarteten Stand hat | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | D1 |
| `preview.exportDiagram` | Schreibt ein Diagramm als SVG oder PNG in die Umgebung | schreibend | `control` | Ergebnis | vom Fenster | Die Zeichnung rechnet die Oberfläche; die Eingabe trägt ihre Teile oder Bytes. (Anfrage, ohne `reads`) | D3 |
| `preview.externalImage` | Lädt ein Bild von einem freigegebenen fremden Host | lesend | `see` | Ergebnis | vom Fenster | Greift ins Netz. `once: true` ist eine einmalige Freigabe des Hosts durch den Nutzer; im Katalog nur vom `owner` annehmen, sonst gelten allein die gespeicherten Regeln (`markdownImageAccess`). Antwort mit Bytes. (Anfrage, mit `reads`) | D1 |
| `preview.markdownHistory` | Listet, öffnet, benennt, stellt lokale Fassungen wieder her | schreibend | `control` | Ergebnis | vom Fenster | Gemischt nach `action`: `list` und `open` lesen, `checkpoint`, `name`, `restore`, `remove` schreiben ins Profil. Teilen empfohlen: Lesen `see`, Rest `control`. (Anfrage, ohne `reads`) | D3 |
| `preview.saveDocumentImage` | Speichert ein eingefügtes Bild neben dem Dokument | schreibend | `control` | Ergebnis | vom Fenster | Eingabe mit Bytes. (Anfrage, ohne `reads`) | D3 |
| `preview.readMarkdownDraft` | Liest den ungespeicherten Entwurf eines Markdown-Dokuments | offen | offen | Ergebnis | vom Fenster | Frage O2. Aus dem Profil, je Ordner und Datei. (Anfrage, mit `reads`) | D4 |
| `preview.writeMarkdownDraft` | Schreibt oder verwirft diesen Entwurf | offen | offen | Ergebnis | vom Fenster | Frage O2. (Anfrage, ohne `reads`) | D4 |
| `preview.documentImage` | Liest ein Bild der Umgebung als Bytes | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | D1 |
| `preview.reviewNotes` | Liest die Prüfnotizen zu einem Dokument | lesend | `see` | Ergebnis | vom Fenster |  (Anfrage, mit `reads`) | D1 |
| `preview.saveReviewNote` | Speichert eine Prüfnotiz zu einem Dokument | schreibend | `control` | Ergebnis | vom Fenster | Die Route schreibt den Autor fest als `user`; im Katalog kommt er vom Aufrufer. (Anfrage, ohne `reads`) | D3 |
| `preview.show` | Zeigt eine Datei in der Vorschau eines Feldes | navigate | `control` (Vorschlag) | Strom (heute `preview.update`) | vom Fenster, dazu Zustand je Fenster | Nimmt `slot`; ohne `path` endet die Vorschau. Antwortet nur als Ereignis. Heute der einzige Weg, den Inhalt einer Datei zu lesen: Dazu gehört eine lesende Operation, siehe „Weitere Punkte“. (Nachricht, mit `reads`) | D4 |
| `preview.openFile` | Öffnet eine Datei im Standardprogramm des Systems | offen | offen | Ergebnis | vom Fenster, dazu Zustand je Fenster | Frage O1. Vor einem Programm fragt ein nativer Dialog (ausführen, im Ordner zeigen, abbrechen). (Anfrage, mit `reads`) | D4 |
| `preview.save` | Schreibt den Text einer Datei der Umgebung | schreibend | `control` | Ergebnis | vom Fenster | Nur über den geladenen Stand (`expectedHash`), sonst mit `overwrite`. Markdown bekommt dabei eine lokale Fassung in der Historie. (Anfrage, ohne `reads`) | D3 |

### `search` (Kern)

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Umgebung | Bemerkung | Gruppe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `search.linkExcerpt` | Liest einen Ausschnitt einer Datei oder eines Ordners | lesend | `see` | Ergebnis | vom Fenster | Für die Vorschau eines Links: Zeilen, Abschnitt oder Namen im Ordner. (Anfrage, mit `reads`) | D1 |
| `search.markdownLinks` | Listet ein- und ausgehende Links eines Dokuments | lesend | `see` | Ergebnis | vom Fenster, dazu Zustand je Fenster | Nutzt den Index der Markdown-Dateien je Fenster. (Anfrage, mit `reads`) | D1 |
| `search.markdownSuggestions` | Liefert Dokumente, Überschriften und Dateien für Vorschläge | lesend | `see` | Ergebnis | vom Fenster, dazu Zustand je Fenster | Nutzt denselben Index. (Anfrage, mit `reads`) | D1 |
| `search.markdownPaths` | Liefert die Pfade aller Markdown-Dokumente | entfällt | – | – | vom Fenster | Tot: Außer Vertrag und Route nennt keine Datei unter `src`, `tests`, `packages`, `scripts` oder `docs` `markdownPaths` oder `markdown-paths`. Die Liste steckt in `markdownSuggestions`. (Anfrage, mit `reads`) | – |
| `search.start` | Listet alle Dateien der Umgebung in Stücken | lesend | `see` | Strom (heute `search.files`) | vom Fenster, dazu Zustand je Fenster | Antwortet nur als Ereignis. Je Fenster eine Liste; eine neue beendet die vorige. (Nachricht, mit `reads`) | D2 |
| `search.stop` | Beendet das Listen der Dateien | Strom-Ende | – | – | nur Fenster | Wird das Abmelden vom Strom von `search.start`. (Nachricht, mit `reads`) | – |
| `search.textStart` | Durchsucht die Inhalte der Dateien | lesend | `see` | Strom (heute `search.text`) | vom Fenster, dazu Zustand je Fenster | Antwortet nur als Ereignis. Je Fenster eine Suche; eine neue beendet die vorige. (Nachricht, mit `reads`) | D2 |
| `search.textStop` | Beendet die Textsuche | Strom-Ende | – | – | nur Fenster | Wird das Abmelden vom Strom von `search.textStart`. (Nachricht, mit `reads`) | – |


## Nachtrag: Ausgang der offenen Zeilen

Stand: 24. Dezember 2026. Die Zeilen der Tabelle oben bleiben, wie sie erhoben wurden. Hier steht je offener Zeile, was nach den Entscheidungen des Plans gilt.

Lesart: „Ticket“ nennt das Bauticket. Bei „fensterprivat“ steht dort das Ticket, das die Kennung als fensterprivat nennt, sonst „–“. Die geschlossene Liste aller Einträge, die keine Operation sind, baut app-rahmen/132.

| Eintrag | Frage | Ausgang | Entscheidung | Ticket |
| --- | --- | --- | --- | --- |
| `preview.readMarkdownDraft` | O2 | fensterprivat (Entwurf) | E122 | dateien/93 |
| `preview.writeMarkdownDraft` | O2 | fensterprivat (Entwurf) | E122 | dateien/93 |
| `preview.openFile` | O1 | fensterprivat („im System öffnen“). Den Pfad liefert die lesende Operation aus `explorer.linkTarget`. | E116 | dateien/93 |
