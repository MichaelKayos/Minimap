# Einordnung des Fenstervertrags: Whiteboards

Stand: 24.12.2026, Zweig `feature/zielarchitektur-umbau-tickets`. Grundlage: Plan `.scratch/architecture/specs/zielarchitektur.md` (A2, A4, A11, A23, E76, E114 bis E130). Den Vertrag legte app-whiteboards/05 an (Commit `0384a36c3`, 23.12.2026); keine der übrigen Tabellen unter `einordnung/` führt ihn. Nachgeführt am 25.12.2026 nach Pull Request #79 (`e4078a750`): `whiteboards.listProject` ist neu, `whiteboards.save` führt mit `base` zusammen, und die Bibliothek bringt einen eigenen Vertrag. Die Entscheidung dazu ist E267.

## Vertragsdateien

`src/shared/contract/whiteboards.ts` (vier Anfragen, keine Nachricht, kein Ereignis); Route `src/main/ipc/routes/whiteboards.ts`; Kern `src/main/whiteboards/`; Daten `src/shared/whiteboard/saved.ts`. Dazu `src/shared/contract/whiteboard-library.ts` (18 Anfragen, 2 Nachrichten, 2 Ereignisse) der Kern-Erweiterung `canvas`; Route `src/main/ipc/plugins/canvas/library/routes.ts`, Dienst und Wächter im selben Ordner. Aufrufer in der Oberfläche: `use-whiteboard-open.ts`, `use-whiteboard-refresh.ts`, `stores/whiteboard-saves.ts`.

**Wie gelesen:** Beide Verträge und Routen, `saved.ts`, der Kern und die Bibliothek sind gelesen; die Aufrufer in der Oberfläche nur gesucht, nicht gelesen.

## Zusammenfassung

Aufrufbare Einträge: **24** (22 Anfragen, 2 Nachrichten); dazu 2 Ereignisse. `whiteboards.ts` hat 3 lesende und 1 schreibenden, die Bibliothek 7 lesende (5 Anfragen, 2 Nachrichten) und 13 schreibende. Fensterprivat ist keiner.

| Einordnung | Einträge |
| --- | --- |
| lesend | 10 |
| schreibend | 14 |
| **Summe** | **24** |

Lesarten wie in den übrigen Tabellen: „Umgebung vom Fenster“ heißt, die Route nimmt sie vom rufenden Fenster; als Operation wird sie ein Argument oder kommt vom Aufrufer.

## Offene Einträge mit Frage und Empfehlung

Keiner. Die Regeln aus E76, E114 bis E130, A11 und E267 ordnen alle Einträge ein: Lesen ab `see`, Schreiben mit `control` im Ordner der Wirkung, der persönliche Bereich nur für den Besitzer.

## Eingeordnet, aber zu bestätigen

- **W1 `whiteboards.save` mit `version: null`:** Der Wert heißt „nach Rückfrage überschreiben“: Die Oberfläche fragt den Menschen und schreibt dann ohne gelesenen Stand. Ein Feld `confirmed: true` gibt es hier nicht. Eingeordnet nach E116 (3): Die ausdrückliche Angabe bleibt Pflicht, `control` genügt. Dieselbe Form hat `preview.save` im Bereich Dateien (`a-dateien.md`: „nur über den geladenen Stand (`expectedHash`), sonst mit `overwrite`“, schreibend mit `control`). E116 (3) regelt das Feld `confirmed: true`, nicht diesen Wert; die Übertragung ist eine Lesart, die Stufe `control` folgt schon aus A11. Seit #79: Mit `base` führt `version: null` zusammen und entscheidet Strittiges für die eigene Zeichnung; gelingt das Zusammenführen nicht (Datei gelöscht, unlesbar oder ununterbrochen geändert), schreibt es die ganze Zeichnung, wie ohne `base`. Wer das enger will (Überschreiben ohne gelesenen Stand nur aus dem Fenster), braucht eine eigene Entscheidung.
- **W2 Überschneidung mit `canvas.save` und dem Bereich Dateien:** Ein Whiteboard ist eine `.canvas` im Ordner der Umgebung. Dieselbe Datei erreichen auch `canvas.save` (Studio, `c-studio.md`) und die Schreib-Operation des Bereichs Dateien. Die drei Wege schreiben alle über den Port `environment-files` gegen den gelesenen Stand; die Operationen der Whiteboards bleiben eigene, weil sie das Format prüfen (`not-a-whiteboard`, `newer-version`) und den Speicherort bestimmen. Seit #79 schreiben `canvas.save` und `whiteboardLibrary.save` über dieselbe Funktion (`saveCanvas`); im Katalog wird daraus eine Operation.
- **W3 Persönliche Whiteboards (entschieden, E267):** Alle Einträge der Bibliothek nehmen `scope`: `project` (die Umgebung) oder `personal` (das Profil, in jeder Umgebung dasselbe). Lesen: „Persönliche Whiteboards liest nur der Besitzer im Fenster; auch das Kopieren ins Projekt geht nur dort“ (E267). Schreiben: „Eine Operation mit Wirkung auf das ganze Profil … nimmt das Tor nur vom Besitzer an“ (A11). Die Route prüft heute keinen Aufrufer; darum entscheidet künftig das Tor nach `scope`, vor dem Handler. Besitzer im Fenster ist auch eine Erweiterung, der der Nutzer vertraut hat (E86).
- **W4 Anheften und Reihenfolge (`setView`):** Persönlich je Person und Umgebung, im Profil. A2 zählt das Fensterprivate abschließend auf und nennt Anheftungen nicht; E122 trennt sie bei der Inbox vom Ansichtsgedächtnis („Lesestand, Anheftung, Labels und gespeicherte Ansichten werden Operationen“); geschrieben wird nur der Teil dieser Umgebung (`changeViews`). Also im Projekt eine Operation mit `control` (A11).
- **W5 Verschieben trägt „zerstörend“:** eine Lesart, kein Wortlaut. E186: „nur, was Daten endgültig löscht“. Die Quelle wird gelöscht, aber erst, wenn das Ziel geschrieben und zurückgelesen ist; endgültig verloren gehen ersetzte Bezüge und Anheftungen.

## Anmerkungen

- Die vier Einträge aus `whiteboards.ts` nehmen die Umgebung vom rufenden Fenster; ohne sie antwortet die Route `folder-not-open`. Kein Eintrag hängt sonst an einem Fenster: kein Abo, kein Dialog, kein Zustand je Fenster.
- Den Speicherort neuer Dateien liest der Kern bei jedem Aufruf aus `ENVIRONMENT.md` (Feld `whiteboards`, ADR `0038`); er kommt nie als Pfad vom Aufrufer. `open` und `save` mit `path` erreichen jede `.canvas` der Umgebung; ein Pfad nach außen oder ohne die Endung `.canvas` antwortet `outside`.
- `WhiteboardPage.view` in `save` und in den Antworten beschreibt, zu welcher Seite der App ein Whiteboard gehört. Das sind Daten der Datei, kein Zustand eines Fensters.
- `whiteboards.ts` hat kein Ereignis: Die Oberfläche liest die Liste neu, wenn sie sie braucht. Die zwei Ereignisse der Bibliothek (`update`, `files`) werden Elemente eines Stroms.
- Die Bibliothek braucht im persönlichen Bereich keine Umgebung, mit zwei Ausnahmen: Eine Übertragung hat immer das Projekt als eine Seite, und Dateiknoten liegen in der Umgebung.
- Ist die offene Umgebung ein Ordner über dem Profil (etwa das Heimverzeichnis), liegen die persönlichen Boards innerhalb der Umgebung und wären mit `scope: project` über ihren Pfad erreichbar, ebenso über `whiteboards.*`. Das schließt eine Regel für alle Wege: Minimaps Datenordner ist für jeden außer dem Besitzer zu (E278, agenten-zugriff/65); die Tickets der Gruppen rufen sie.

## Tabelle

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Bemerkung |
| --- | --- | --- | --- | --- | --- |
| `whiteboards.list` | Whiteboards am Speicherort mit Namen und Seite auflisten | lesend | see | Ergebnis | Umgebung vom Fenster. Nennt, was sich nicht lesen lässt, mit seinem Grund daneben (`unreadable`). Hält je Umgebung einen Zwischenstand der letzten Liste im Speicher; der gehört dem Dienst der Umgebung, nicht dem Fenster |
| `whiteboards.listProject` | Whiteboards des ganzen Projekts auflisten, ohne Vorlagen | lesend | see | Ergebnis | Umgebung vom Fenster. Dieselben Dateien wie in der Bibliothek; `folder` nur, wenn die Datei nicht am Speicherort liegt; `truncated`, wenn die Suche an ihre Grenze stieß |
| `whiteboards.open` | Ein gespeichertes Whiteboard mit seiner Zeichnung lesen | lesend | see | Ergebnis | Umgebung vom Fenster; Pfad als Argument. Nur eine `.canvas` innerhalb der Umgebung, sonst `outside`; höchstens 10 MB (`too-large`); kein Whiteboard: `not-a-whiteboard`, neueres Format: `newer-version` |
| `whiteboards.save` | Zeichnung als neue Datei oder gegen den gelesenen Stand speichern | schreibend | control | Ergebnis | Umgebung vom Fenster. Drei Ziele: `new` (Name, bei vergebenem Namen `exists`), `page` (Name der Seite, zählt weiter), `file` (Pfad mit `version`). Ohne `base` antwortet ein anderer Stand `changed`. Mit `base` führt es Grundlage, Zeichnung und Datei zusammen und antwortet mit dem gemeinsamen Stand (`merged`); `changed` heißt dann: Konflikt am selben Feld, Datei gelöscht oder unlesbar, oder sie ändert sich ununterbrochen. `newer-version`, `too-large` und `failed` bleiben eigene Gründe. `version: null` überschreibt nach Rückfrage (W1). Scheitert das Schreiben, bleibt jede Datei, wie sie war |

### Tabelle der Bibliothek

Alle Einträge aus `src/shared/contract/whiteboard-library.ts`, gelesen auf `e4078a750`. Die Kennungen der Operationen sind Vorschläge; entschieden ist nur das Präfix `canvas.` (E146). „P“ ist `scope: project`, die Vorgabe; „M“ ist `scope: personal`. „Stufe“ gilt im Projekt; den persönlichen Bereich nimmt das Tor nur vom Besitzer an (W3).

| Kennung | Zweck | Einordnung | Stufe | Antwortform | Wer darf | Operation | Bemerkung |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `whiteboardLibrary.library` | Boards, Gruppen, Vorlagen und Ansichten eines Bereichs lesen | lesend | see | Ergebnis | P: jeder mit Stufe; M: nur Besitzer | `canvas.library` | Enthält die Ansichten aus dem Profil; im Projekt nur die dieser Umgebung (`viewsOf`) |
| `whiteboardLibrary.read` | Inhalt eines Boards lesen | lesend | see | Ergebnis | P: jeder mit Stufe; M: nur Besitzer | `canvas.read` | Nur eine `.canvas` innerhalb des Bereichs, sonst `outside` |
| `whiteboardLibrary.previewFromTemplate` | Zeigen, was ein Board aus einer Vorlage enthielte | lesend | see | Ergebnis | P: jeder mit Stufe; M: nur Besitzer | `canvas.previewFromTemplate` | Antwortet mit dem `hash`, den das Anlegen nennt |
| `whiteboardLibrary.previewTemplate` | Zeigen, was eine Vorlage aus einem Board enthielte | lesend | see | Ergebnis | P: jeder mit Stufe; M: nur Besitzer | `canvas.previewTemplate` | – |
| `whiteboardLibrary.transferPreview` | Zeigen, was eine Übertragung in den anderen Bereich ergäbe | lesend | see | Ergebnis | nur Besitzer | `canvas.previewTransfer` | Merkmal „nur der Mensch“: Quelle oder Ziel ist immer persönlich (gleiche Bereiche antworten `outside`). Braucht eine Umgebung |
| `whiteboardLibrary.show` | Das Board im Editor eines Fensters beobachten | lesend | see | Strom | P: jeder mit Stufe; M: nur Besitzer | geht im Strom der Canvas auf (design-studio/38), der `scope` dazubekommt | Nachricht. Die Route zeigt nichts, sie beobachtet eine Datei; E121 nennt `canvas.show`, nicht diesen Eintrag |
| `whiteboardLibrary.watchFiles` | Dateiknoten des gezeigten Boards beobachten | lesend | see | Strom | P: jeder mit Stufe; M: nur Besitzer | geht im selben Strom auf, wie `canvas.watchFiles` | Nachricht. Dateiknoten liegen immer in der Umgebung, auch bei einem persönlichen Board |
| `whiteboardLibrary.save` | Board gegen den gelesenen Stand schreiben | schreibend | control | Ergebnis | P: jeder mit Stufe; M: nur Besitzer | geht in `canvas.save` auf, das `scope` dazubekommt | Beide rufen `saveCanvas` (W2); die Prüfung auf die Endung `.canvas` kommt dazu |
| `whiteboardLibrary.create` | Leeres Board anlegen | schreibend | control | Ergebnis | P: jeder mit Stufe; M: nur Besitzer | `canvas.create` | Der Aufrufer nennt einen Namen, nie einen Pfad. Reste unter dem neuen Pfad fallen aus Index und Ansichten (`begin`) |
| `whiteboardLibrary.createFromTemplate` | Board als Kopie einer Vorlage anlegen | schreibend | control | Ergebnis | P: jeder mit Stufe; M: nur Besitzer | `canvas.createFromTemplate` | Pflichtfeld `hash` aus der Vorschau, sonst `changed`. Reste wie bei `create` |
| `whiteboardLibrary.setArchived` | Archiv-Kennzeichen setzen | schreibend | control | Ergebnis | P: jeder mit Stufe; M: nur Besitzer | `canvas.setArchived` | Nur im Index |
| `whiteboardLibrary.createGroup` | Gruppe anlegen | schreibend | control | Ergebnis | P: jeder mit Stufe; M: nur Besitzer | `canvas.createGroup` | Nur im Index |
| `whiteboardLibrary.updateGroup` | Gruppe umbenennen oder umhängen | schreibend | control | Ergebnis | P: jeder mit Stufe; M: nur Besitzer | `canvas.updateGroup` | Nur im Index |
| `whiteboardLibrary.dissolveGroup` | Gruppe auflösen | schreibend | control | Ergebnis | P: jeder mit Stufe; M: nur Besitzer | `canvas.dissolveGroup` | Löscht keine Datei; nimmt Boards aus den Ansichten dieser Umgebung im Profil (`forgetInViews`) |
| `whiteboardLibrary.setBoardGroup` | Board einer Gruppe zuordnen | schreibend | control | Ergebnis | P: jeder mit Stufe; M: nur Besitzer | `canvas.setBoardGroup` | Ändert ebenso die Ansichten dieser Umgebung |
| `whiteboardLibrary.transfer` | Board in den anderen Bereich kopieren oder verschieben | schreibend | control | Ergebnis | nur Besitzer | zwei Operationen: `canvas.copy` und `canvas.move` (E116, Regel 2) | Beide „nur der Mensch“ (W3), `canvas.move` dazu „zerstörend“ (W5). Brauchen eine Umgebung. Ändern Index und Ansichten des Ziels, beim Verschieben auch die der Quelle |
| `whiteboardLibrary.saveTemplate` | Board als Vorlage sichern | schreibend | control | Ergebnis | P: jeder mit Stufe; M: nur Besitzer | `canvas.saveTemplate` | – |
| `whiteboardLibrary.renameTemplate` | Vorlage umbenennen | schreibend | control | Ergebnis | P: jeder mit Stufe; M: nur Besitzer | `canvas.renameTemplate` | Nur im Index |
| `whiteboardLibrary.removeTemplate` | Vorlage entfernen | schreibend | control | Ergebnis | P: jeder mit Stufe; M: nur Besitzer | `canvas.removeTemplate` | Merkmal „zerstörend“ (E186): löscht die Datei endgültig, ohne Papierkorb |
| `whiteboardLibrary.setView` | Anheftungen und Reihenfolge einer Ansicht setzen | schreibend | control | Ergebnis | P: jeder mit Stufe; M: nur Besitzer | `canvas.setView` | W4. Schreibt im Projekt nur den Teil dieser Umgebung in `whiteboard-views.json` |

Die Ereignisse `whiteboardLibrary.update` und `whiteboardLibrary.files` sind keine Operationen: Sie werden Elemente des Stroms.

## Vorschlag zur Teilung in Tickets

Je Gruppe höchstens etwa 15 Operationen. Fensterprivat ist kein Eintrag. Aus der Bibliothek werden 18 neue Operationen; `save`, `show` und `watchFiles` gehen in Operationen der Canvas auf.

- **WH-1 Whiteboards lesen** (lesend; 3 Einträge, 3 Operationen): `whiteboards.list`, `whiteboards.listProject`, `whiteboards.open` · app-whiteboards/08
- **WH-2 Whiteboards speichern** (schreibend; 1 Eintrag, 1 Operation): `whiteboards.save`. Notiz: zu `version: null` siehe W1 · app-whiteboards/09
- **WH-3 Bibliothek lesen und beobachten** (lesend; 7 Einträge, 5 neue Operationen und der Strom der Canvas): `library`, `read`, `previewFromTemplate`, `previewTemplate`, `transferPreview`, `show`, `watchFiles` · whiteboards/12
- **WH-4 Bibliothek schreiben** (schreibend; 13 Einträge, 13 neue Operationen und `canvas.save`): `save`, `create`, `createFromTemplate`, `setArchived`, `createGroup`, `updateGroup`, `dissolveGroup`, `setBoardGroup`, `transfer` (zwei Operationen), `saveTemplate`, `renameTemplate`, `removeTemplate`, `setView` · whiteboards/13
