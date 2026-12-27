# Felder im Hauptbereich

Der Hauptbereich lässt sich beliebig oft neben- und untereinander teilen, wie in einem Terminal-Multiplexer. Jedes **Feld** zeigt eine Session oder eine Datei, alle Felder zusammen sind die **Anordnung**. Minimap merkt sie sich je Umgebung. Die zwei Hälften von heute (höchstens zwei Ansichten, nur links und rechts) fallen weg; sie sind der einfachste Fall des neuen Modells.

- Entschieden im Grilling: [36](../issues/36-mehrere-files-und-terminals-in-einer-vie.md), Abschnitt „Grilling-Stand“, Fragen 1 bis 24 (2026-12-09).
- Begriffe: **Feld** und **Anordnung** in [`GLOSSARY.md`](../../../GLOSSARY.md).
- Clickdummy: [`prototype/felder/`](../prototype/felder/README.md).

## Tickets

| Ticket | Inhalt | Blocked by |
|---|---|---|
| [46](../issues/46-anordnung-als-modell-ohne-sichtbare-aenderung.md) | Anordnung als Modell, ohne sichtbare Änderung | – |
| [38](../issues/38-felder-teilen-und-schliessen.md) | Felder teilen und schließen | 46 |
| [39](../issues/39-jede-session-und-datei-nur-einmal.md) | Jede Session und Datei nur in einem Feld | 46, 38 |
| [40](../issues/40-feld-an-der-kopfzeile-verschieben.md) | Feld an der Kopfzeile verschieben | 38, 42 |
| [41](../issues/41-felder-per-tastatur-und-ansage.md) | Felder per Tastatur, Esc, Ansage | 38, 42, 43 |
| [42](../issues/42-feld-voruebergehend-vergroessern.md) | Feld vorübergehend vergrößern | 38 |
| [43](../issues/43-anordnung-je-umgebung-merken.md) | Anordnung je Umgebung merken | 39 |
| [44](../issues/44-zurueck-und-vor-mit-anordnungen.md) | Zurück und Vor mit Anordnungen | 40, 42, 43 |

Reihenfolge: 46 baut nur um. Danach können 38 und 39 parallel laufen, dann 42 (nach 38) und 43 (nach 39), dann 40, dann 41 und 44. Wer ein Verhalten eines späteren Tickets braucht (Esc zurück zum Raster ohne Abbau, Vergrößern aufheben), wartet auf dieses Ticket; die Kriterien stehen jeweils im späteren Ticket.

## Regeln

### Modell

- Die Anordnung ist ein Baum. Ein Blatt ist ein **Feld**, ein innerer Knoten eine **Teilung** mit Richtung (nebeneinander oder untereinander), zwei oder mehr Kindern und deren Anteilen. Eine Teilung mit nur einem Kind löst sich auf.
- Jedes Feld hat eine feste ID für seine Lebenszeit. Daran hängen Terminal-Ziel, Rückfrage bei ungespeicherten Änderungen, Vorschau- und Canvas-Slot und der Fokus.
- Genau ein Feld ist **aktiv**. Es bekommt die Tastatur und ist hervorgehoben. Ein Klick in ein Feld macht es aktiv.
- Ein Feld zeigt eine Session (Terminal oder Leseansicht), eine Datei (alles, was die Vorschau zeigt, auch Markdown, Bilder und `.canvas`) oder ist **leer**. Raster, Board, Archiv und Beendete bleiben ganze Seiten.
- Mit nur einem Feld ist die Anordnung das Vollbild von heute.
- **Keine Tabs** (Entscheidung aus dem Fenster-Layout bleibt).
- **Mindestgröße** eines Feldes: 240 × 160 px. Die Zahl der Felder ist nicht begrenzt (Entscheidung beim Clickdummy, 2026-12-09):
  - Wird ein Feld geteilt, das selbst zu klein dafür ist, geben die Nachbarn Platz ab, bis jedes Feld die Mindestgröße hat.
  - Reicht der ganze Hauptbereich nicht mehr, wird die Anordnung größer als das Fenster, und der Hauptbereich rollt waagerecht oder senkrecht. Ein neues oder aktiv gewordenes Feld wird dabei ins Bild gerollt.
  - Dasselbe gilt, wenn das Fenster kleiner wird.

### Einmaligkeit

- Eine Session steht in höchstens einem Feld, ebenso eine Datei. Öffnet man sie erneut, wird ihr Feld aktiv. So bleibt es bei einem `claude attach` je Session und bei einem Stand ungespeicherter Änderungen je Datei.
- Ein weiteres Feld kostet kein weiteres `attach`: Jede Session hat im Fenster genau ein xterm, das zwischen Kachel und Feld nur umgehängt wird (`<Teleport>` in `TerminalPane.vue`).

### Öffnen

Was geöffnet wird, ersetzt nie das aktive Feld (geändert mit `terminal/35`, Plan `terminal/specs/shell.md`, Entscheidung 22):

| Weg | Steht schon in einem Feld | Aktives Feld ist leer | Sonst |
|---|---|---|---|
| Klick auf eine Kachel, Session aus Baum oder Board | Anordnung öffnet sich, ihr Feld wird aktiv | wird gefüllt | neues Feld rechts neben dem aktiven |
| Neue Session (Schnellstart, Dialog) | – | wird gefüllt | neues Feld rechts neben dem aktiven; es zeigt den Start |
| Normaler Klick im Explorer, Cmd+P | ihr Feld wird aktiv | wird gefüllt | neues Feld rechts neben dem aktiven |

- Das neue Feld entsteht wie beim „Rechts teilen“ am aktiven Feld, nur mit dem Geöffneten statt leer, und wird aktiv. Das bisherige Feld bleibt, wie es war; nichts verlässt ein Feld, also fragt auch nichts, weder eine Datei mit ungespeicherten Änderungen noch eine Canvas.
- Ist das aktive Feld schmaler als zwei Felder der Mindestbreite (2 × 240 px), kommt das neue Feld darunter, auch wenn dort ebenfalls kein Platz ist: Dann rollt die Anordnung wie unter „Mindestgröße“.
- Scheitert eine neue Session, geht ihr neues Feld wieder, solange es leer ist.
- Muss der Start ins Vollbild (Claude Code will eine Bestätigung, oder ein Start läuft dort schon), kommt die Anordnung hinter das Raster, ohne zu fragen, und die Session bekommt danach ein Feld darin. Geht man während des Starts ins Raster, kommt die Session in ihr Feld der behaltenen Anordnung.
- Gibt es noch keine Anordnung, entsteht sie mit einem Feld (Vollbild). Ist eine Anordnung hinter dem Raster behalten, öffnet sie sich und bekommt das neue Feld. Aus dem Board bleibt das Board darunter (`via`), so dass Zurück wie heute dorthin führt.
- Ersetzt wird nur, was im Feld selbst gewählt wird (die Auswahl im leeren Feld) oder was einer Session folgt (neue ID nach `/clear`, Leseansicht wird Terminal und umgekehrt).

### Teilen

- **Randzonen:** Beim Ziehen einer Datei aus dem Explorer oder einer Session aus dem Raster-Popup (sessions/24) hat jedes Feld vier Randzonen: oben, unten, links und rechts. Über einer Zone teilt sich das Feld schon als Vorschau, und Loslassen öffnet den Inhalt im neuen Feld. Auch wenn schon geteilt ist, gibt es die Zonen. Loslassen in der Mitte eines Terminals fügt weiter `@pfad` ein. Ordner teilen nichts, ebenso eine Datei, die schon in einem Feld steht: Sie geht nur als `@pfad` ins Terminal (2026-12-10).
- **In Session einfügen** (2026-12-10): Der Eintrag im Rechtsklick-Menü einer Datei fügt `@pfad` in die aktive Session ein und nennt sie („In „Titel“ einfügen“). Aktiv ist die Session des aktiven Feldes; zeigt es eine Datei oder Leseansicht, die zuletzt aktive Session in der Anordnung.
- **Äußerer Rand** (Entscheidung beim Clickdummy, 2026-12-09):
  - An allen vier Rändern des ganzen Hauptbereichs liegt je ein schmaler Streifen von etwa 28 px. Zieht man eine Datei, eine Session oder ein Feld links oder rechts dorthin, entsteht eine neue Spalte über die ganze Höhe; oben oder unten eine neue Zeile über die ganze Breite.
  - Ist der Hauptbereich schon in dieser Richtung geteilt, bekommt der Neue einen gleichen Anteil (bei drei Spalten ein Viertel), und die übrigen werden anteilig kleiner. Sonst teilt er sich je zur Hälfte.
  - Der Streifen geht den Randzonen der Felder vor; in einer Ecke gilt der nähere Rand.
- **Raster-Popup:** Der Knopf in der Kopfzeile (`SplitSessionButton.vue`, sessions/24) steht in jedem Feld mit Session oder Datei und ist immer bedienbar, weil es immer Platz gibt (siehe Mindestgröße). Sessions, die schon in einem Feld stehen, bleiben im Popup ausgegraut.
- **Session-Baum in der Seitenleiste** (Entscheidung beim Clickdummy, 2026-12-09): Sessions lassen sich auch aus dem Baum an eine Randzone oder den äußeren Rand ziehen. Steht eine Session schon in der Anordnung, ist ihre Zeile ausgegraut (Statuswort bleibt lesbar, dazu „· im Feld“) und lässt sich nicht ziehen; ein Klick macht ihr Feld aktiv.
- **Explorer** (Entscheidung beim Clickdummy, 2026-12-09): Für Dateien gilt dasselbe. Eine Datei in der Anordnung ist ausgegraut mit „· im Feld“ und lässt sich nicht ziehen; ein Klick macht ihr Feld aktiv. Im Kontextmenü heißt „Öffnen“ dann „Feld aktivieren“, „Rechts daneben öffnen“ und „Darunter öffnen“ sind aus; „@pfad einfügen“ und „Pfad kopieren“ bleiben.
- **Kontextmenü** im Explorer: „Rechts daneben öffnen“ und „Darunter öffnen“ (bisher „Daneben öffnen“). Die Datei öffnet sich im neuen Feld neben dem aktiven Feld, auf der gewählten Seite, auch wenn das aktive Feld leer ist. Der normale Klick tut seit `terminal/35` fast dasselbe (siehe „Öffnen“); das Menü bleibt für die Wahl der Seite.
- **Kürzel:** Cmd/Ctrl+Shift+D teilt das aktive Feld nach rechts, Cmd/Ctrl+Shift+U nach unten. Das neue Feld ist leer und zeigt die Auswahl.
- **Leeres Feld:** zeigt „Session wählen“, „Neue Session“ und „Datei wählen“. Es bleibt leer, bis man wählt oder es schließt, und wird nicht gemerkt.
- **Platz:** Randzonen, Menüpunkte und Kürzel zum Teilen gibt es immer. Wie die Mindestgröße gehalten wird, steht unter „Modell“.
- Ein neues Feld teilt sich den Platz mit dem geteilten Feld je zur Hälfte, solange beide die Mindestgröße behalten.

### Kopfzeile eines Feldes

Entscheidung beim Clickdummy, 2026-12-09:

- **Zwei Zeilen wie heute (`SessionHeader.vue`, 62 px), in jedem Feld.** Die erste Entscheidung für eine Zeile von 32 px ist überholt, weil das verknüpfte Ticket dort keinen Platz hatte.
  - Erste Zeile: Symbol und Titel.
  - Zweite Zeile bei einer Session: Statuswort mit Punkt, Model, Ort (App oder CLI), Subagents und das **verknüpfte Ticket** (`TicketLink.vue`: Feature und Nummer, Klick öffnet es im Board). Ohne Ticket steht dort „Verknüpfen …“.
  - Zweite Zeile bei einer Datei: „ungespeichert“, wenn das zutrifft, und der Pfad.
  - Rechts die Knöpfe: Raster-Popup, Vergrößern, ⋯ und ✕.
  - Schmale Felder wie heute unter 390 px: Model, Ort und Subagents fallen weg; **Statuswort und Ticket bleiben immer**. Unter 330 px wandern Raster-Popup und Vergrößern ins ⋯-Menü (Vorschlag aus dem Clickdummy, vom Nutzer nicht ausdrücklich bestätigt; 38 baut ihn, Rückmeldung in der Prüfung).
- **Das ⋯-Menü** enthält Umbenennen, Beenden oder Fortsetzen; bei einer Datei Speichern. Dazu Rechts teilen, Unten teilen, Vergrößern und Feld schließen.
- **Das aktive Feld** hat die Fläche `--accent-bg` mit der Linie oben wie heute `.bar.active-half`, dazu einen Rahmen in `--line-accent`.

### Schließen und Verschieben

- ✕ in der Kopfzeile oder Cmd/Ctrl+Shift+W schließt das Feld. Sein Platz geht an den Nachbarn im selben Teilungsstrang; bleibt ein Feld übrig, ist es das Vollbild. Cmd/Ctrl+W schließt weiter das Fenster.
- Eine Session in einem geschlossenen Feld bleibt angehängt, ihre Kachel bleibt live.
- Bekommt eine Session eine neue ID (`/clear`, `/bg`), folgt ihr Feld der neuen ID, wie heute Vollbild und zweite Hälfte (`followRenamed` in `stores/terminals.ts`). Das gilt auch für die gemerkte Anordnung.
- **Verschieben:** Ein Feld wird an seiner Kopfzeile auf die Randzone eines anderen Feldes gezogen, oder an den äußeren Rand des Hauptbereichs (siehe „Teilen“): Dort wird es zur Spalte über die ganze Höhe oder zur Zeile über die ganze Breite. Es verlässt seinen Platz wie beim Schließen und teilt das Ziel. In der Mitte gibt es kein Tauschen. Eine Datei behält beim Verschieben ihre ungespeicherten Änderungen.

### Teiler

- Zwischen den Kindern einer Teilung sitzt je ein Teiler. Er verschiebt stufenlos und stoppt an der Mindestgröße beider Seiten.
- Bedienung wie heute (`divider-keys.ts`): fokussierbar, Pfeiltasten in seiner Richtung um ±3 %, Pos1 und Ende an die Grenzen. Während des Ziehens wird die Größe der PTY gedrosselt (höchstens alle 100 ms), beim Loslassen sofort gesetzt.
- Ein Teiler verschiebt nur die beiden Nachbarn, nicht die übrigen Felder.

### Vorübergehendes Vollbild

- Cmd/Ctrl+Shift+M oder ein Knopf in der Kopfzeile vergrößert das aktive Feld auf den ganzen Hauptbereich; derselbe Weg stellt die Anordnung wieder her. Esc in einer Datei oder Leseansicht auch.
- Teilen und Verschieben heben es zuerst auf. Dieser Zustand wird nicht gemerkt und ist kein Eintrag im Verlauf.

### Tastatur und Ansage

| Kürzel (macOS / Windows, Linux) | Wirkung |
|---|---|
| Cmd+Shift+D / Ctrl+Shift+D | aktives Feld rechts teilen |
| Cmd+Shift+U / Ctrl+Shift+U | aktives Feld unten teilen |
| Cmd+Alt+Pfeil / Ctrl+Alt+Pfeil | Nachbarfeld in Pfeilrichtung aktiv machen |
| Cmd+Shift+W / Ctrl+Shift+W | aktives Feld schließen |
| Cmd+Shift+M / Ctrl+Shift+M | aktives Feld vergrößern und zurück |

- Alle stehen im Menü „Gehe zu“. Ctrl+Alt+Pfeil fängt die App vor dem Terminal ab; die Regel, dass Ctrl+Alt (AltGr) an claude durchgeht, gilt für Pfeiltasten nicht mehr.
- **Esc** schließt nie ein Feld. In einer Datei oder Leseansicht hebt es das vorübergehende Vollbild auf und führt sonst zurück zum Raster. Im Terminal bleibt Esc bei claude.
- Cmd+S speichert die Datei des aktiven Feldes. „`@pfad` einfügen“ (Kontextmenü) wirkt auf das aktive Feld.
- Jedes Feld hat eine Kopfzeile: bei einer Session mit Status als Wort, bei einer Datei mit Name und Pfad. Wird ein anderes Feld aktiv, sagt die App es an: „Feld 2 von 4: <Titel>, <Status>“.
- Bei reduzierter Bewegung gibt es keine Animation beim Teilen, Schließen und Vergrößern.

### Zurück zum Raster und ungespeicherte Änderungen

- Zurück zum Raster (Cmd/Ctrl+Shift+G, „Alle Sessions“, Esc) verlässt die Anordnung **ohne Rückfrage**. Sie bleibt mit allen ungespeicherten Änderungen erhalten, solange das Fenster offen ist, und kommt über „Anordnung öffnen“, eine Kachel oder den Explorer zurück.
- Gefragt wird (Speichern, Verwerfen, Abbrechen), wenn eine Datei mit ungespeicherten Änderungen ihr Feld wirklich verlässt: geschlossen (✕, Kürzel), beim Wechseln oder Schließen der Umgebung, beim Schließen des Fensters und bei Cmd+Q. Bei mehreren Dateien einzeln, eine nach der anderen; „Abbrechen“ bei einer lässt alles offen. Mit Autospeichern wie heute ohne Rückfrage.

### Merken je Umgebung

- Gemerkt werden die Felder mit ihrem Inhalt, die Anteile der Teiler und das aktive Feld. Nicht gemerkt werden leere Felder, das vorübergehende Vollbild und ungespeicherte Änderungen.
- Ort: `layouts.json` im Benutzerdatenordner, ein Eintrag je Pfad der Umgebung, atomar über `AppData` (wie `window-state.json`). Geschrieben wird gedrosselt nach jeder Änderung und beim Schließen des Fensters. Nicht im Repository.
- Beim Öffnen einer Umgebung erscheint das Raster. Die gemerkte Anordnung steht bereit; ein Klick auf eine Kachel oder Datei führt in sie (Regeln unter „Öffnen“).
- **„Anordnung öffnen“ auf der Übersicht** (Entscheidung beim Clickdummy, 2026-12-09):
  - Gibt es eine gemerkte Anordnung, steht im Kopf der Übersicht „Sessions“ vor „Beendet“ und „Archiv“ der Knopf „Anordnung öffnen · n Felder“, mit einer Miniatur der Anordnung (aktives Feld gefüllt).
  - Ein Klick öffnet die Anordnung unverändert, mit dem zuletzt aktiven Feld. Ohne Anordnung gibt es den Knopf nicht.
  - Kacheln von Sessions, die in der Anordnung stehen, zeigen in der Fußzeile „in der Anordnung“.

- Eine gemerkte Session, die inzwischen beendet ist, steht als Leseansicht mit „Fortsetzen“ im Feld. Ein Feld fällt weg, wenn es seine Session oder Datei nicht mehr gibt (gelöscht, archiviert, verschoben). Fällt alles weg, gibt es keine Anordnung.
- Eine Datei mit unbekanntem `version` oder kaputtem Inhalt wird ignoriert, ohne Fehlermeldung.

### Zurück und Vor

- Ein Eintrag im Verlauf (`view-history.ts`, Ticket 30) mit Art „offen“ ist die ganze Anordnung: Baum, Inhalte und das aktive Feld. Die Anteile der Teiler gehören nicht dazu.
- Einen neuen Eintrag gibt es beim Teilen, Schließen, Verschieben und Ersetzen. Wechsel des aktiven Feldes, Ziehen eines Teilers und das vorübergehende Vollbild ergeben keinen.
- Was man mit Zurück oder Vor wiederherstellt, wird zur aktuellen Anordnung und wird so gemerkt.

## Was abgelöst wird

| Bisher | Wo | Neu |
|---|---|---|
| Höchstens zwei Ansichten gleichzeitig, nur links und rechts | dateien/06, Map (Fenster-Layout) | beliebig viele Felder neben- und untereinander |
| Randzonen nur, solange genau eine Ansicht im Vollbild offen ist; ist schon geteilt, keine | dateien/06 | Randzonen an jedem Feld, immer |
| Knopf für das Raster-Popup ist ausgegraut, wenn schon geteilt ist | sessions/24 | Knopf in jeder Kopfzeile, immer bedienbar |
| Loslassen in der Randzone öffnet die Session in der freien Hälfte | sessions/24 | Loslassen teilt das Feld unter der Zone |
| ✕ einer Hälfte macht die andere zum Vollbild | dateien/06, 05 | Platz geht an den Nachbarn; erst beim letzten Feld Vollbild |
| Die Teilung wird nicht gemerkt | dateien/06 | gemerkt je Umgebung |
| Jede neue Teilung startet bei 50/50, das Verhältnis wird nicht gemerkt; 15 % bis 85 % | 05 | neue Teilung bei 50/50; Anteile werden gemerkt; Grenze ist die Mindestgröße 240 × 160 px |
| „Daneben öffnen“ (Cmd/Ctrl+Shift+D) öffnet den Picker, ist schon geteilt, ersetzt die Datei die zweite Hälfte | 17 | Kontextmenü „Rechts daneben öffnen“ / „Darunter öffnen“ öffnet die Datei im neuen Feld; das Kürzel teilt das aktive Feld in ein leeres Feld |
| Esc in einer geteilten Datei oder Leseansicht schließt die Hälfte | dateien/06, Vorschau | Esc schließt nie ein Feld |
| Zurück zum Raster fragt nach ungespeicherten Änderungen | Spezifikation Session-App, 8.2 | fragt nicht; gefragt wird nur, wenn eine Datei ihr Feld verlässt |
| Die neue Session öffnet sich sofort im Vollbild | Spezifikation Session-App, 7.2 | neues Feld rechts neben dem aktiven (oder darunter), ein leeres aktives wird gefüllt; ohne Anordnung Vollbild (`terminal/35`, Entscheidung 22) |
| Ein Klick auf eine Kachel öffnet das Vollbild | Spezifikation Session-App, 5.3 und 9.1 | öffnet die Anordnung mit dem Feld der Session oder ein neues Feld neben dem aktiven, ein leeres aktives wird gefüllt (`terminal/35`, Entscheidung 22) |
| Ein Klick auf eine Datei im Explorer ersetzt die Vorschau | dateien, Vorschau | ihr Feld wird aktiv oder ein neues neben dem aktiven, ein leeres aktives wird gefüllt (`terminal/35`, Entscheidung 22) |
| Eintrag im Verlauf mit `primary` und `second` | 30 | Eintrag mit dem Baum der Anordnung |
| Dieselbe Datei kann in beiden Hälften offen sein (nicht verhindert, Entwürfe kollidieren) | Code (`showFileBeside`) | höchstens ein Feld je Datei |
| Ctrl+Alt geht immer an claude durch | Ticket 17, `terminal-keys.ts` | Ctrl+Alt+Pfeil gehört der App |
| Große Kopfzeile nur im Vollbild und in den Hälften | `SessionHeader.vue`, Spezifikation Session-App 5.4 | dieselbe zweizeilige Kopfzeile in jedem Feld; Umbenennen und Beenden im ⋯-Menü |
| Ohne Platz zum Teilen gibt es keine Randzonen | Plan, Q5 im Grilling | keine Grenze: Nachbarn geben Platz ab, dann rollt der Hauptbereich |

Bleibt: „Keine Tabs“, eine Session nur einmal, Loslassen in der Mitte eines Terminals fügt `@pfad` ein, Esc im Terminal gehört claude, Cmd/Ctrl+W schließt das Fenster.

## Aufbau

- **Stand nach user-interface/02 (2026-12-09 geprüft):** Die offene Ansicht samt zweiter Hälfte hält der Store `stores/view.ts` (`useViewStore`, `view`, `divider`, `hovering`); Änderungen laufen über den reinen Reducer `next(view, ViewEvent)` in `main-view.ts` (Ereignisse `show`, `split`, `second`, `activate`, `close` u. a.). `split-view.ts` enthält nur noch Zeichenlogik (`placement`, `shares`, `minShare`). Rückfragen hängen je Hälfte in `stores/leave-guards.ts`. `Half` steckt in 18 Dateien unter `src/` und 22 Unit-Tests.
- **Reine Logik:** `main-view.ts` und `split-view.ts` werden zu einem Modul für die Anordnung (Baum, Teilen, Schließen, Verschieben, Ersetzen, Nachbar in Richtung, Mindestgröße, Normalisieren), ohne Vue, mit Unit-Tests. `Half` (`'primary' | 'secondary'`) fällt weg, an seine Stelle tritt die ID des Feldes.
- **Stores:** `view.ts` (Baum statt `second`), `leave-guards.ts` (je Feld statt `allHalves`), `terminals.ts` (aktives Feld, Terminal-Ziele, `targetOf` in `EnvironmentView.vue`), `editing.ts` (Guards je Feld, Entwürfe je Pfad), `deleting.ts`, `drag.ts`, `insert-target.ts` und `view-history.ts` arbeiten mit Feld-IDs.
- **Verträge:** Die Slots von Vorschau und Canvas (`shared/contract/preview.ts`, `canvas.ts`) sind heute `'primary' | 'secondary'`; sie werden zur Feld-ID (geprüfte Zeichenkette). Der Hauptprozess hält Wächter je Slot, so dass nichts anderes sich ändert.
- **Oberfläche:** Eine rekursive Komponente rendert Teilungen und Felder; `TerminalHalf.vue` und `SecondHalf.vue` gehen in einer Feld-Komponente auf. `SplitDivider.vue` bekommt die Richtung, `EdgeDropZones.vue` vier Zonen je Feld.
- **Speichern:** kein neuer Port: ein neuer Eintrag `layouts` in `APP_FILES` (`main/ports/app-data.ts`, schreibt atomar), geschrieben mit `setKey`/`update` je Umgebung wie `new-session-choices.ts` und `window-state-store.ts`, dazu Vertrag und Route (`app.layout`/`app.setLayout` o. ä.). Der Aufruf liegt in einem Store, denn die Lint-Regel aus architecture/77 verbietet `api.*` in Komponenten.
- **Tastatur:** Cmd/Ctrl+Shift+D ist heute `openBeside` („Daneben öffnen“, `shared/menu-keys.ts`) und wird zu „Rechts teilen“; Shift+U, Shift+W, Shift+M und Cmd/Ctrl+Alt+Pfeil sind frei. Abfangen vor xterm: Capture-Listener in `EnvironmentView.vue` und `terminal-keys.ts` (Ctrl+Alt geht heute durch).
- **Ziehen:** Der Session-Baum (`SessionTreeRow.vue`) ist heute keine Quelle zum Ziehen; das kommt mit 39 neu. Der Explorer zieht nur Zeilen mit Erwähnung (`FileExplorer.vue`, `isDraggable`) und markiert offene Dateien nicht.

## Risiken

- **Ctrl+Alt+Pfeil unter Windows:** Manche Grafiktreiber (Intel) drehen damit den Bildschirm. In 41 von Hand unter Windows prüfen; gibt es den Konflikt auf üblichen Rechnern, kommt ein Ersatz in den Kommentar und als Frage an den Nutzer.
- **Viele sichtbare Terminals:** Jedes Feld mit Terminal hält eine WebGL-Fläche. Mit sehr vielen Feldern kann der Browser WebGL-Kontexte verlieren; xterm fällt dann auf den DOM-Renderer zurück. In 38 mit acht Terminal-Feldern prüfen.
- **Größe von Terminals:** Viele kleine Felder heißen viele `resize` an die PTY. Die Drosselung beim Ziehen gilt für jeden Teiler.
