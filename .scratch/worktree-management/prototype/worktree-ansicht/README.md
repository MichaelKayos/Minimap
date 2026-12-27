# Worktree-Ansicht ausprobieren

[Clickdummy öffnen](clickdummy.html). Eine Datei, läuft direkt im Desktop-Browser, kein Build. Grundlage ist die [Informationsarchitektur](../../research/worktree-ansicht-redesign/informationsarchitektur.md) mit dem Abschnitt „Entschieden für den Clickdummy (PO, 2026-12-14)“ und das [Dossier](../../research/worktree-ansicht-redesign/dossier.md) (Inhaltsinventar, STORY-01 bis STORY-08).

Gezeigt wird nur diese Bildschirmfamilie: die Seitenleiste mit dem Reiter „Worktrees“ und rechts die Ansicht eines Worktrees oder des Hauptordners. Es gibt kein Board und keinen Startdialog.

## Was echt ist und was erfunden

- **Kopiert aus `src/renderer/src/`:** Tokens, Grundregeln, Knöpfe, `.segmented` (`styles/*.css`), Seitenleiste (`frame/SidePanel.vue`), Reiter (`sessions/WorktreeList.vue`, `WorktreeItem.vue`, `WorktreeMainRow.vue`), Kopf (`WorktreeTop.vue`, `WorktreeMeta.vue`, `overview-top.css`, `styles/pages.css`), Listen (`WorktreeCommitList.vue`, `WorktreeFileRow.vue`, `WorktreeListSection.vue`, `worktree-details.css`), „n beendet“ (`WorktreeEnded.vue`), Kachel (`styles/components.css` `.tile`, `SessionTile.vue`, `TileFacts.vue`), Karte „Neue Session“, Kontextmenü (`ui/ContextMenu.vue`), Rückfragen (`styles/dialogs.css`), Abschnitte zum Aufklappen (Knopf und Pfeil aus `workflow/BacklogSection.vue`), Kopfzeile des Diffs (`styles/components.css` `.preview-bar`, `preview/FilePreviewBar.vue`), Zeilennummern (`preview/FilePreviewCode.vue`). Jeder Block nennt im CSS seine Quelle. Rahmen, Titelzeile, Statusleiste, Symbole und Prototyp-Leiste kommen aus dem älteren Clickdummy `../worktrees/`.
- **Wörter:** aus dem Katalog `src/shared/i18n/de/` (Zustände, „n Commits zurück“, „und n weitere“, „Aufräumen · 1 Session läuft“, Menü, Rückfragen). Neu sind „Ticket offen“, „Ticket in Prüfung“ und „Basis von n Worktrees“.
- **Erfunden:** Worktrees, Sessions, Commits, Dateien, Autoren. Die Features gibt es in diesem Repo. Der Hauptordner steht auf `main`. Nichts wird gespeichert.

## Zum Durchklicken

1. **Reiter „Worktrees“:** Die erste Zeile ist der Hauptordner, schmal. Jeder Worktree zeigt dieselben Felder in derselben Reihenfolge wie der Block „Zustand und Schritt“ der Ansicht: Name, Zustand · Besitzer, `Branch ← Basis`, den Schritt als Wort hinter →, dann bis zu zwei Sessions („braucht dich“ zuerst) und „+n“. Ganz unten steht „Zusammengeführt (n)“. ⋯ und Rechtsklick öffnen das Menü mit dem Schritt als erstem Eintrag. Mit ↑/↓, Pos1/Ende, Enter und Umschalt+F10 bedient man die Liste per Tastatur (roving tabindex). Der Schritt steht auch im zugänglichen Namen der Zeile.
2. **Ansicht eines Worktrees, von oben nach unten (Runde 2):**
   - Rückweg (`nav`) und Name.
   - Der Block „Zustand und Schritt“: die Zeile mit Faktenwörtern · Besitzer · `Branch ← Basis`, der eine Primärknopf mit dem Schritt und daneben leise die Werkzeuge („Im Explorer öffnen“, „Im Terminal öffnen“, „Pfad kopieren“ und die übrigen Lebenszyklus-Aktionen). Ist ein Schritt gesperrt, bleibt er sichtbar und fokussierbar (`aria-disabled`) und nennt seinen Grund, etwa „Aufräumen · 1 Session läuft“.
   - Die Kacheln aller lebenden Sessions mit der Karte „Neue Session“; Sessions, die dich brauchen, stehen zuerst.
   - Die Abschnitte Commits, Geänderte Dateien und Offene Änderungen, dann „n beendet“.
3. **Abschnitte:** Jeder Abschnitt hat einen Kopf als Knopf mit Pfeil, Titel und Zahl (`aria-expanded`, Enter und Leertaste). Die drei Listen sind zu Beginn offen, „n beendet“ ist zu. Der Zustand bleibt in `localStorage`; „Zurücksetzen“ in der Prototyp-Leiste löscht ihn. Commits werden nach 10 Einträgen gekürzt, Dateien nach 20; danach steht „und n weitere“.
4. **Diff:** Ein Klick auf eine Datei unter „Geänderte Dateien“ oder „Offene Änderungen“ öffnet den Diff in voller Größe, wie eine Datei in der App (Item detail).
   - Die Kopfzeile zeigt „◀ Name des Worktrees“, den Pfad (bei Umbenennung `alt → neu`), die Art als Wort, +n −m und den Vergleich: `Branch ← Basis` bei committeten Dateien, „Offene Änderungen“ bei offenen.
   - Darunter steht der Diff in einer Spalte, mit Zeilennummern alt und neu, Zeichen +/− und leiser Tönung. Eine neue Datei zeigt nur hinzugefügte Zeilen, eine gelöschte nur entfernte, eine Binärdatei nur „Binärdatei“.
   - „Vorschau“ ist eine leise Aktion rechts; sie fehlt, wenn die Datei gelöscht ist. Der Rückweg setzt den Fokus wieder auf die Datei in der Liste.
5. **Schritte ausführen:** „Zusammenführen …“ öffnet die Vorlagenauswahl. „Starten“ legt eine laufende Session an. „Aufräumen“, „Worktree entfernen …“ und „Eintrag entfernen …“ öffnen die Rückfragen der App. Nach der Bestätigung verschwindet der Worktree, und die Ansicht wechselt zum Hauptordner. „Vorbereiten“ protokolliert `npm ci` und nimmt „nicht vorbereitet“ weg. Den neuen Schritt meldet eine höfliche Live-Region. Werkzeuge, Sessions und „Vorschau“ schreiben nur ins Protokoll.
6. **Hauptordner:** Er hat eine eigene Form: „Hauptordner“, `main` · „Basis von n Worktrees“ · „offene Änderungen“, die Werkzeuge, gleich darunter seine Sessions, dann die offenen Änderungen und „n beendet“. Er hat keinen Schritt, keine Commits, keine geänderten Dateien und keine Liste der Worktrees.
7. **Prototyp-Leiste** (Knopf „Prototyp“ oben rechts): „Viele“, Sprungknöpfe zu jedem Zustand, „Zurücksetzen“ und das Protokoll, was der Hauptprozess täte (Git-Befehle, gestartete Sessions, geöffnete Ordner).

## Schritt je Zustand im Datensatz

| `#worktree=` | Faktenwörter | Schritt |
|---|---|---|
| `running` | 3 Commits voraus · Ticket offen | keiner (tiefer: Zusammenführen …, Worktree entfernen … · 1 Session läuft) |
| `needs-you` | 1 Commit voraus · 4 Commits zurück | keiner |
| `open-changes` | 5 Commits voraus · offene Änderungen · Ticket offen | keiner |
| `done` | 3 Commits voraus · Ticket erledigt · 2 Commits zurück | Zusammenführen … |
| `review` | 4 Commits voraus · Ticket in Prüfung | Zusammenführen … |
| `clean` | sauber | keiner (tiefer: Worktree entfernen …) |
| `unprepared` | sauber · Ticket offen · nicht vorbereitet | Vorbereiten |
| `missing` | fehlt | Eintrag entfernen … |
| `missing-locked` | fehlt · fremd gesperrt | keiner |
| `merged` | zusammengeführt | Aufräumen |
| `blocked-cleanup` | zusammengeführt | Aufräumen · 1 Session läuft (gesperrt) |
| `squash` | zusammengeführt (Squash) | Aufräumen |
| `merged-elsewhere` | zusammengeführt in feature/terminal-felder · Hauptordner auf main | Worktree entfernen … |
| `main` | Hauptordner: main · Basis von 12 Worktrees · offene Änderungen | keiner |

## Hash-Links

- `#worktree=<id>` mit einer ID aus der Tabelle, etwa `#worktree=done`, `#worktree=blocked-cleanup` oder `#worktree=main`. Eine unbekannte ID zeigt den Hauptordner.
- `#stress`: 15 Worktrees, darunter zwei mit sehr langen Namen. `long` hat 34 Commits, 57 Dateien und 9 Sessions, davon eine, die dich braucht, und den Schritt „Zusammenführen …“. `long-dirty` hat 26 offene Änderungen. Kombinierbar, etwa `#stress&worktree=long-dirty`.
- `&diff=<path>`: öffnet den Diff einer Datei des gewählten Worktrees oder des Hauptordners.
  - Geändert: `#worktree=done&diff=src/shared/git/worktrees.ts`
  - Umbenannt: `#worktree=done&diff=src/main/ports/git.ts`
  - Neu: `#worktree=done&diff=src/renderer/src/components/sessions/WorktreeStep.vue`
  - Gelöscht: `#worktree=done&diff=src/shared/i18n/en/legacy-worktree-words.ts`
  - Binär: `#worktree=done&diff=docs/brand/minimap-worktree.png`
  - Offene Änderung, nicht verfolgt: `#worktree=open-changes&diff=src/shared/git/worktree-step.ts`
  - Lang, mit vielen Abschnitten: `#stress&worktree=long&diff=src/shared/git/worktrees.ts`
- `&panel`: öffnet die Prototyp-Leiste.
- `&menu`: öffnet das Menü ⋯ des gewählten Worktrees, etwa `#worktree=blocked-cleanup&menu`.
- `&dialog=merge|clean-up|remove-worktree|remove-entry`: öffnet die Rückfrage direkt, etwa `#worktree=merged&dialog=clean-up`.
- `#tab=sessions` oder `#tab=explorer` wechselt den Reiter. Ohne Angabe ist „Worktrees“ offen.

## Entschieden vom PO (Runde 2)

- Q50: `--green-bg` für hinzugefügte Zeilen ist in Ordnung.
- Q51: Leere Abschnitte (0) stehen zugeklappt; Aufklappen wird nicht gemerkt.
- Q52: „Ticket offen“, „Ticket in Prüfung“, „Basis von n Worktrees“ kommen in den Katalog; Faktenzeile und Statuszähler entfallen.

## Runde 3

- Q53: Klick auf eine Datei öffnet sie (`&file=<pfad>`, Vorschau mit „Diff“ als Nebenaktion); das Zeichen ± am Ende des Namens öffnet den Diff (`&diff=<pfad>`, mit „Datei öffnen“).
- Q54: Suchfeld „Dateien filtern“ über „Geänderte Dateien“ und „Offene Änderungen“; Zahl „n von m“. Zum Ausprobieren: `#stress&worktree=long`, dann „i18n“ eingeben.

- Q55: Commits klappen auf zu Nachricht und Dateien; ± zeigt den Diff in diesem Commit (`&diff=<pfad>&commit=<kurz>`). Direkt aufgeklappt: `#worktree=done&open=3999791`.
- Q56: Gelöschte Dateien durchgestrichen, das Wort „gelöscht“ bleibt (`#worktree=done`).

## Selbst entschieden (für die Review)

- **Reihenfolge der Faktenwörter:** Fortschritt (n Commits voraus, sauber oder zusammengeführt), offene Änderungen, Ticket, n Commits zurück, nicht vorbereitet. Das folgt der IA und STORY-01 („3 Commits voraus · Ticket erledigt · 2 Commits zurück“). Der Katalog hat heute „Ticket erledigt · n Commits voraus“. Das müsste sich beim Umsetzen ändern.
- **„Ticket offen“** steht als eigenes Wort neben „Ticket erledigt“ und „Ticket in Prüfung“, wenn der Besitzer ein Ticket ist. Bei Zusammengeführten fehlt das Ticketwort.
- **Sessions oben (PO, Runde 2):** Alle lebenden Sessions stehen als Kacheln direkt unter dem Block, ohne eigene Überschrift. Variante B (Zeilen) ist gestrichen.
- **„braucht dich“ vor der Karte „Neue Session“:** In der App steht die Karte immer vorn. Hier stehen Sessions, die dich brauchen, noch davor, weil das Raster bei 1030 px einspaltig ist und sie sonst unter der Karte im zweiten Bild lägen. Die übrigen Sessions folgen nach der Karte.
- **„Neue Session“** ist nie primär. Sie ist die gestrichelte Karte wie heute; ohne lebende Sessions ist die Karte nur so hoch wie nötig, wie `.raster.empty` in `SessionOverview.vue`.
- **Abschnitte:** Pfeil, Knopf und Drehung sind aus `workflow/BacklogSection.vue` übernommen. Schrift und Farbe bleiben die der kleinen Überschriften aus `worktree-details.css`; die 16 px des Backlogs wären hier zu laut. „n beendet“ hat keine eigene Zahl hinter dem Titel, weil die Zahl im Titel steht.
- **Diff als Item detail:** Kopfzeile wie die Vorschau einer Datei, mit „◀ Worktree“ statt „◀ Sessions“. Der Diff steht in einer Spalte (unified) mit zwei Nummernspalten. Die Kopfzeile eines Abschnitts (`@@ … @@`) steht in `hidden`, unveränderte Zeilen in `muted`. Alles in Mono 13 px wie `FilePreviewCode.vue`.
- **Diff-Farben, offener Punkt für DESIGN.md:** Entfernte Zeilen nutzen `--red-bg`. Für hinzugefügte gibt es kein Token; neu ist `--green-bg: #1b2924`, gleich leise. Das Zeichen +/− steht immer dabei, die Tönung ist nur zweites Signal. Grün heißt nach DESIGN.md eigentlich „frei“; ob Diff-Tönungen eine Ausnahme der Colour-Is-State-Regel sind, muss DESIGN.md entscheiden. Die Zahlen +n −m in Grün und Rot sind aus `WorktreeFileRow.vue` übernommen.
- **„Vorschau“** loggt nur. Sie fehlt bei gelöschten Dateien und steht auch bei Binärdateien.
- **Offene Änderungen haben im Datensatz eigene Pfade,** damit `&diff=<path>` eindeutig ist. In der App bräuchte der Hash die Quelle (Commit-Bereich oder Arbeitskopie).
- **Werkzeuge bei „fehlt“:** „Im Explorer öffnen“ und „Im Terminal öffnen“ fallen weg, statt gesperrt ohne Wort dazustehen. „Pfad kopieren“ bleibt. Auch die Karte „Neue Session“ fällt weg.
- **„Worktree entfernen …“ eine Ebene tiefer** gibt es bei „sauber“ und „n voraus“ nur ohne offene Änderungen. Laufen Sessions oder braucht eine dich, ist es gesperrt mit Wort („· 1 Session läuft“). Freie Sessions sperren nicht; die Rückfrage nennt sie unter „Wird beendet“, wie in `shared/git/worktree-holds.ts`. „Vorbereiten“ sperrt jede lebende Session. „Zusammenführen …“ eine Ebene tiefer gibt es nur mit Commits voraus.
- **Gesperrter Schritt:** Er bleibt der Primärknopf, gedimmt mit `aria-disabled`. So hat jede Ansicht höchstens einen Primärknopf, und der Grund steht im Knopf.
- **Der Schritt im Reiter** ist ein Wort hinter einem Pfeil, kein Knopf. Den Knopf „Aufräumen“ in der Reiterzeile gibt es nicht mehr; der Schritt liegt im Menü ⋯.
- **Die Zustandszeile im Reiter bricht um,** statt abzuschneiden, und zwar nur zwischen den Angaben; der Punkt bleibt am Wort davor. So bleibt „n Commits voraus“ neben „offene Änderungen“ sichtbar. Dafür wird ein Eintrag höher, 3 bis 6 Zeilen je Worktree.
- **Weggelassen:** Die heutige Faktenzeile mit Commit, Zeit und Ordner. Der neueste Commit steht oben in der Liste, „Pfad kopieren“ unter den Werkzeugen. Weggelassen sind auch die Zähler der Status über dem Raster.
- **Rückweg „Alle Sessions“** schreibt nur ins Protokoll. Das Raster gehört nicht zu diesem Clickdummy.
- **„Zustand unbekannt“** (F-044) ist nicht im Datensatz.

## Geprüft

- **Runde 2, Screenshots** bei 1280 und 1030 px, alle angesehen: `done`, `main`, `blocked-cleanup`, `#stress`, Diff geändert (`done&diff=src/shared/git/worktrees.ts`), Diff umbenannt (`done&diff=src/main/ports/git.ts`). Dazu der lange Diff in `#stress`, Binär und Gelöscht.
- **Runde 2, mit Playwright geklickt:**
  - Abschnitte mit Enter und Leertaste umgeschaltet; der Zustand übersteht das Neuladen, „Zurücksetzen“ löscht ihn.
  - Datei öffnen und zurück: Hash und Fokus stimmen.
  - Bei offenen Änderungen steht im Kopf „Offene Änderungen“ als Vergleich.

  Die Konsole blieb ohne Fehler.
- **Runde 1:** Screenshots aller Zustände; Aufräumen, Zusammenführen, Vorbereiten, Eintrag entfernen, „und n weitere“ und die Tastatur im Reiter mit Playwright durchgeklickt.
- **Befund aus dem Stress-Satz:** Das Raster `.worktree-details` hat keine feste Spur. Ein sehr langer Betreff (`nowrap`) schob deshalb Autor, Zeit und Zeilenzahlen aus dem Bild. Hier ist `grid-template-columns: minmax(0, 1fr)` ergänzt. Wahrscheinlich hat die App denselben Fehler; in der App nicht geprüft.
- **`impeccable detect`:** meldet nur `border-radius: 5px`. Der Wert ist aus `SidePanel.vue` kopiert, keine Abweichung.
