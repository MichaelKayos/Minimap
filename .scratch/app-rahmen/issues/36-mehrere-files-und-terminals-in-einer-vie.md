---
sessions: ["d6781462-f1e2-4855-a284-d82ca77823ff"]
---

# 36: Hauptbereich frei teilen: Sessions und Dateien neben- und untereinander

**What to build:** Ein Plan unter `.scratch/app-rahmen/specs/` mit Folgetickets, wie sich der Hauptbereich wie in einem Terminal-Multiplexer beliebig oft neben- und untereinander teilen lässt, jeweils mit einer Session oder einer Datei je Feld. Das ersetzt die heutigen zwei Hälften. In diesem Ticket wird nichts gebaut.

**Type:** grilling

**Status:** resolved

Bezug: [Session-App-Map](../../sessions/specs/session-app-map.md), [Spezifikation Session-App](../../sessions/specs/session-app.md) (Vollbild, geteilte Ansicht, Abschnitt 8), [dateien/06](../../dateien/issues/06-datei-neben-vollbild-ziehen.md), [sessions/24](../../sessions/issues/24-session-aus-raster-popup-daneben-ziehen.md), [05](05-teiler-zwischen-den-haelften-verschieben.md), [17](17-mit-der-tastatur-durch-die-app.md), [30](30-zurueck-und-vor-in-der-titelzeile.md).

## Heute

- Der Hauptbereich zeigt eine Ansicht im Vollbild oder ist in genau zwei Hälften geteilt, nur links und rechts („Höchstens zwei Ansichten gleichzeitig“, dateien/06). Geteilt wird über die Randzonen beim Ziehen und über „Daneben öffnen“. Sind schon zwei Hälften offen, gibt es keine Randzonen mehr.
- ✕ an einer Hälfte macht die andere wieder zum Vollbild. Der Teiler bleibt zwischen 15 % und 85 % und beginnt bei jeder neuen Teilung bei 50/50. Gemerkt wird die Teilung nicht.
- Im Code ist das Modell zweiwertig: `Half = 'primary' | 'secondary'` in `src/renderer/src/split-view.ts`. Es reicht in etwa 45 Dateien des Renderers, darunter `stores/terminals.ts`, `stores/editing.ts` (Rückfrage bei ungespeicherten Änderungen je Hälfte), `stores/deleting.ts` und `view-history.ts` (Zurück/Vor).

## Schon entschieden (Triage 2026-12-09)

- **Ersetzen statt erweitern:** Es gibt nur noch ein allgemeines Modell, in dem Felder beliebig neben- und untereinander liegen. Die zwei Hälften von heute sind sein einfachster Fall. Widersprechende Regeln aus dateien/06, sessions/24 und 05 gelten dann nicht mehr; der Plan nennt jede einzeln.
- **Eine Session höchstens einmal:** Eine Session steht in höchstens einem Feld. Öffnet man sie erneut, wird ihr bestehendes Feld aktiv. So bleibt es bei einem `claude attach` je Session und nie zwei schreibenden Prozessen.
- **Keine feste Obergrenze:** Wie viele Felder Platz haben, begrenzt nur eine Mindestgröße je Feld in Breite und Höhe, so wie heute die 15 % am Teiler.
- **Keine Tabs:** Die Entscheidung „Keine Tabs“ aus dem Fenster-Layout bleibt.
- **Gemerkt je Umgebung:** Öffnet man eine Umgebung wieder, steht die Anordnung wieder da. Felder, deren Session oder Datei es nicht mehr gibt, fallen weg.

## Grilling-Stand

Runde 1 (2026-12-09), alle wie empfohlen:

1. **Teilen:** auf drei Wegen: Ziehen an eine der vier Randzonen jedes Feldes (auch wenn schon geteilt ist), Kontextmenü „Rechts daneben öffnen“ / „Darunter öffnen“ und ein Tastenkürzel. Das Kürzel teilt das aktive Feld; das neue Feld beginnt leer, mit einer Auswahl aus Session oder Datei.
2. **Schließen:** ✕ gibt den Platz an den Nachbarn im selben Teilungsstrang. Bleibt ein Feld übrig, ist es das Vollbild.
3. **Verschieben:** Ein Feld wird an seiner Kopfzeile auf die Randzone eines anderen Feldes gezogen. In der Mitte wird nicht getauscht, denn dort bleibt das Einfügen von `@pfad`.
4. **Dieselbe Datei:** höchstens in einem Feld. Öffnet man sie erneut, wird ihr Feld aktiv.
5. **Mindestgröße:** 240 × 160 px. Der Teiler stoppt an dieser Grenze. Ohne Platz zum Teilen erscheinen keine Randzonen, und der Menüpunkt ist ausgegraut.
6. **Vorübergehendes Vollbild:** Ein Kürzel oder ein Knopf in der Kopfzeile vergrößert das aktive Feld, derselbe Weg stellt die Anordnung wieder her. Dieser Zustand wird nicht gemerkt.
7. **Beendete gemerkte Session:** Das Feld zeigt die Leseansicht mit „Fortsetzen“. Es fällt nur weg, wenn es die Session oder Datei nicht mehr gibt.

Runde 2 (2026-12-09), alle wie empfohlen:

8. **Klick auf eine Kachel:** Steht die Session schon in einem Feld, öffnet sich die Anordnung, und ihr Feld wird aktiv. Sonst ersetzt sie das aktive Feld, bei ungespeicherten Änderungen mit Rückfrage.
9. **Neue Session:** Sie ersetzt das aktive Feld. Daneben bekommt man sie, indem man zuerst teilt und im leeren Feld „Neue Session“ wählt.
10. **Explorer-Klick und Cmd+P:** Die Datei ersetzt das aktive Feld, auch wenn dort eine Session steht. Steht die Datei schon in einem Feld, wird dieses aktiv.
11. **Rückfrage bei ungespeicherten Änderungen:** Zurück zum Raster (Cmd/Ctrl+Shift+G, „Alle Sessions“) fragt nicht mehr. Die Anordnung bleibt mit ihren ungespeicherten Änderungen erhalten, solange das Fenster offen ist. Gefragt wird, wenn eine Datei ihr Feld verlässt: ersetzt, mit ✕ geschlossen, beim Wechseln oder Schließen der Umgebung, beim Schließen des Fensters und bei Cmd+Q. Bei mehreren Dateien wird wie heute einzeln gefragt.
12. **Gemerkt werden** die Felder, die Lage der Teiler und das aktive Feld. Ungespeicherte Änderungen überstehen keinen Neustart.
13. **Barrierefreiheit:**
    - Jedes Feld hat eine Kopfzeile: bei einer Session mit Status als Wort, bei einer Datei mit Name und Pfad.
    - Das aktive Feld ist hervorgehoben, und ein Wechsel wird angesagt („Feld 2 von 4: …“).
    - Jeder Teiler wird wie heute bedient: Pfeiltasten verschieben um ±3 %, Pos1 und Ende springen an die Grenzen (`divider-keys.ts`), und die Grenze ist die Mindestgröße.
    - Bei reduzierter Bewegung gibt es keine Animation.

Runde 3 (2026-12-09), alle wie empfohlen:

14. **Inhalt eines Feldes:** eine Session (Terminal oder Leseansicht) oder eine Datei, also alles, was die Vorschau zeigt, auch Markdown, Bilder und `.canvas`. Raster, Board, Archiv und Beendete bleiben ganze Seiten. Geteilt wird durch Ziehen aus dem Explorer und Ziehen einer Session aus dem Raster-Popup (sessions/24), an jede Randzone.
15. **Tastenkürzel** im Menü „Gehe zu“:
    - Rechts teilen: Cmd/Ctrl+Shift+D (bisher „Daneben öffnen“).
    - Darunter teilen: Cmd/Ctrl+Shift+U.
    - Zum Nachbarfeld: Cmd+Alt+Pfeil auf dem Mac, Ctrl+Alt+Pfeil unter Windows und Linux, abgefangen vor dem Terminal.
    - Feld schließen: Cmd/Ctrl+Shift+W. Cmd/Ctrl+W schließt weiter das Fenster.
    - Vergrößern und zurück: Cmd/Ctrl+Shift+M.
16. **Esc** schließt nie ein Feld. In einer Datei oder Leseansicht hebt Esc das vorübergehende Vollbild auf, sonst führt es zurück zum Raster. Im Terminal bleibt Esc bei claude.
17. **Zurück/Vor:**
    - Ein Eintrag ist die ganze Anordnung: Felder, Inhalte und das aktive Feld.
    - Einen neuen Eintrag gibt es beim Teilen, Schließen, Verschieben und Ersetzen.
    - Keinen Eintrag gibt es beim Wechsel des aktiven Feldes, beim Ziehen eines Teilers und beim Vergrößern.
    - Die Teilerlage gehört nicht dazu.
    - Was man wiederherstellt, wird zur aktuellen, gemerkten Anordnung.
18. **Speicherort:** `layouts.json` im Benutzerdatenordner, nach dem Pfad der Umgebung, atomar über `AppData`. Geschrieben wird gedrosselt nach jeder Änderung und beim Schließen des Fensters. Die Datei liegt nicht im Repository.

Runde 4 (2026-12-09), alle wie empfohlen:

19. **Öffnen einer Umgebung:** Es erscheint das Raster. In die Anordnung kommt man über eine Kachel oder den Explorer; einen eigenen Menüpunkt gibt es nicht.
20. **Leeres Feld:** Es zeigt „Session wählen“, „Neue Session“ und „Datei wählen“, wird mit ✕ geschlossen und nicht gemerkt.
21. **Session aus dem Board:** wie Q8. Das Board bleibt darunter (`via`).
22. **Glossar:** **Feld** (Pane; _Avoid_: Hälfte, Kachel, View) und **Anordnung** (Layout; _Avoid_: Split). „Hälfte“ entfällt nach dem Umbau.
23. **Plan und Schnitt:** Der Plan heißt `specs/felder.md` („Felder im Hauptbereich“). Die Folgetickets:
    - 46 Modell umbauen ohne sichtbare Änderung
    - 38 Teilen und Schließen (blockiert durch 46)
    - 39 Jede Session und Datei nur einmal (46)
    - 40 Verschieben per Kopfzeile (38)
    - 41 Tastatur und Ansage (38)
    - 42 Vorübergehendes Vollbild (38)
    - 43 Merken je Umgebung (39)
    - 44 Zurück/Vor mit Anordnungen (38)

    Glossar, Spezifikation Session-App und Map werden in 36 selbst angepasst.
24. **Status der Folgetickets:** alle `ready-for-agent`. In 41 steht eine Prüfung von Hand auf dem Mac als eigenes Kriterium.

Fakt aus dem Code: Ein weiteres Feld kostet kein zusätzliches `claude attach`. Jede Session hat im Fenster genau ein xterm, das zwischen Kachel, Vollbild und Feld nur umgehängt wird (`<Teleport>` in `TerminalPane.vue`).

## Offen für das Grilling

Alle Punkte sind beantwortet, siehe „Grilling-Stand“ und den Plan. Die Liste bleibt als Ausgangsfrage stehen.

- Wie man teilt und Felder verschiebt: Randzonen an allen vier Seiten jedes Feldes, Kontextmenü, Tastatur. Wie man schließt: Was wird aus dem Platz eines geschlossenen Feldes?
- Mindestgröße: wie viel Breite und Höhe, und gemessen in Pixeln, Zeichen des Terminals oder Prozent.
- Dieselbe Datei in zwei Feldern: erlaubt oder nicht, und wenn ja, wie sie ungespeicherte Änderungen teilen.
- Aktives Feld: Tastaturfokus, Hervorhebung, Wechsel per Tastatur (Ticket 17). Cmd+S, Einfügen von `@pfad` und das Wechsel-Kästchen wirken auf das aktive Feld.
- Rückfrage bei ungespeicherten Änderungen, wenn mehrere Felder betroffen sind: ◀ Raster, Umgebung wechseln, Fenster schließen.
- Zurück/Vor (Ticket 30): Ist eine Anordnung ein Eintrag im Verlauf, und wie verträgt sich das mit dem Merken je Umgebung?
- Merken: wo und wann gespeichert wird; was wieder erscheint, wenn eine gemerkte Session beendet ist (Leseansicht oder Feld fällt weg).
- Was ◀ Raster und Esc aus einer Anordnung heraus tun und wie man in sie zurückkommt.
- Speicher und Rechenzeit: Was kostet ein weiteres sichtbares Terminal (xterm.js) über das ohnehin laufende `attach` hinaus?
- Barrierefreiheit: Teiler per Tastatur, Ansage der Felder, Status als Wort je Feld.
- Schnitt der Folgetickets: zuerst das Modell im Code von zwei Hälften auf beliebig viele Felder umbauen, ohne sichtbare Änderung, dann die Bedienung darauf.

## Abnahmekriterien

- [x] Es gibt einen Plan `.scratch/app-rahmen/specs/<plan>.md`, und `.scratch/app-rahmen/spec.md` verweist darauf.
- [x] Der Plan übernimmt die fünf Entscheidungen unter „Schon entschieden“ und beantwortet jeden Punkt unter „Offen für das Grilling“, oder nennt ihn ausdrücklich als zurückgestellt mit Grund.
- [x] Der Plan nennt jede Regel aus dateien/06, sessions/24, 05, 17, 30 und der Spezifikation Session-App, die er ablöst, mit der neuen Regel.
- [x] Die Map `sessions/specs/session-app-map.md` hat einen Hinweis „Korrigiert durch“ beim Fenster-Layout, weil „Höchstens zwei Ansichten“ nicht mehr gilt.
- [x] Neue Begriffe (etwa für ein Feld und die Anordnung) stehen in `GLOSSARY.md`.
- [x] Die Folgetickets liegen in `.scratch/app-rahmen/issues/` im Format aus `docs/agents/issue-tracker.md`, mit `**Blocked by:**` und prüfbaren Kriterien. Das erste Ticket baut das Modell im Code um, ohne dass sich etwas Sichtbares ändert.
- [x] Die Antwort steht unter `## Answer` in diesem Ticket, danach `**Status:** resolved`.

## Answer

Plan: [`specs/felder.md`](../specs/felder.md) („Felder im Hauptbereich“), eingetragen in [`spec.md`](../spec.md). Der Hauptbereich wird eine **Anordnung** aus beliebig vielen **Feldern** neben- und untereinander (mindestens 240 × 160 px, keine Tabs). Jede Session und jede Datei steht in höchstens einem Feld. Die Anordnung wird je Umgebung in `layouts.json` gemerkt. Alle 24 Entscheidungen stehen oben unter „Grilling-Stand“. Welche bisherigen Regeln abgelöst werden, steht im Plan unter „Was abgelöst wird“.

Folgetickets, alle `ready-for-agent`:

- [46](46-anordnung-als-modell-ohne-sichtbare-aenderung.md) Anordnung als Modell, ohne sichtbare Änderung
- [38](38-felder-teilen-und-schliessen.md) Felder teilen und schließen (blockiert durch 46)
- [39](39-jede-session-und-datei-nur-einmal.md) Jede Session und Datei nur in einem Feld (46)
- [40](40-feld-an-der-kopfzeile-verschieben.md) Feld an der Kopfzeile verschieben (38, 42)
- [41](41-felder-per-tastatur-und-ansage.md) Felder per Tastatur, Esc und Ansage (38, 42, 43)
- [42](42-feld-voruebergehend-vergroessern.md) Feld vorübergehend vergrößern (38)
- [43](43-anordnung-je-umgebung-merken.md) Anordnung je Umgebung merken (39)
- [44](44-zurueck-und-vor-mit-anordnungen.md) Zurück und Vor mit Anordnungen (40, 42, 43)

Außerdem angepasst:

- `GLOSSARY.md`: Einträge **Feld** und **Anordnung**.
- Map `sessions/specs/session-app-map.md`: Hinweis „Korrigiert durch“ beim Fenster-Layout.
- Spezifikation Session-App: ein Hinweis in Abschnitt 5. Die einzelnen Abschnitte ändern die Tickets 38, 39, 41 und 43, sobald das Verhalten gebaut ist.

## Comments

- 2026-12-09, Triage: Der Typ ist jetzt `grilling` statt `research`, weil am Ende ein Plan mit Entscheidungen stehen soll und keine Sammlung von Fakten. Der Titel ist geschärft, der Dateiname bleibt. Die Sprache folgt der Spezifikation: Hauptbereich, Feld, Session, Datei statt „Maincontent“, „View“, „Terminal“.
- Der Status ist `ready-for-human` statt `ready-for-agent`, weil das Grilling Entscheidungen mit dem Nutzer verlangt. So halten es auch die übrigen Grilling-Tickets in `.scratch/`.
- Abweichungen vom bisherigen Stand, beschlossen in der Triage:
  - Map und Fenster-Layout (01): „Höchstens zwei Ansichten“ wird durch das freie Teilen abgelöst. Ob ein Klick auf eine Kachel weiter das Vollbild öffnet oder in die gemerkte Anordnung führt, klärt das Grilling (Punkt „◀ Raster und Esc“). „Keine Tabs“ bleibt.
  - dateien/06: „Die Teilung wird nicht gemerkt“ und „Ist bereits geteilt, gibt es keine Randzonen“ gelten nicht mehr.
  - 05: „Jede neue Teilung startet bei 50/50; das Verhältnis wird nicht gemerkt“ gilt nicht mehr, wenn sich die Anordnung je Umgebung merkt. Ob dazu auch die Lage der Teiler gehört, klärt das Grilling.
  - 30: Die Teilerlage gehört bisher nicht zum Verlauf. Das Verhältnis zum Merken je Umgebung ist offen.
- 2026-12-09, Grilling in vier Runden. Der Worktree wurde vorher auf `origin/feature/new-areas-codebase-quality-session-templates` gehoben (32 Commits mehr als der lokale Branch, für die Teilung ohne Belang).
- Beim Schreiben von Plan und Tickets ergänzt, nicht einzeln gefragt (Abweichungen von den Antworten gibt es keine):
  - Teilen, Verschieben, Schließen und der Wechsel zum Nachbarfeld heben das Vergrößern zuerst auf (42).
  - Verkleinert man das Fenster unter die Mindestgröße, schneidet der Hauptbereich ab, statt zu scrollen (38).
  - Wiederhergestellte Teilungen aus dem Verlauf stehen in der Mitte, weil die Teilerlage nicht im Eintrag ist (44).
  - In `layouts.json` stehen Pfade relativ zur Umgebung; geschrieben wird gedrosselt mit etwa 500 ms (43).
  - Eine Prüfung von Hand mit acht Terminal-Feldern (WebGL) steht in 38, eine unter Windows für Ctrl+Alt+Pfeil in 41.
- Schnitt gegenüber Q23 nachgeschärft (Review vor dem Abschluss): Einige Kriterien hingen an Tickets, die nicht ihre Blocker waren. Jetzt ist 40 blockiert durch 38 und 42, 41 durch 38, 42 und 43, 44 durch 40, 42 und 43. Die Regel für Kacheln zog von 39 nach 43, weil die Anordnung das Raster erst mit 43 übersteht. Esc zurück zum Raster steht nur in 41. Inhalt und Zahl der Tickets sind unverändert.
- Die Wechsel-Kästchen aus der Spezifikation Session-App gibt es im Code nicht mehr; Plan und Tickets nennen sie nicht.
- Begriff: „Feld“ heißen in der Spezifikation Session-App 7.3 auch die Eingabefelder des Dialogs „Neue Session“. Der Glossar-Eintrag grenzt beide ab.
