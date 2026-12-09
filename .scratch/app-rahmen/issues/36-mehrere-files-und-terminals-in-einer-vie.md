---
sessions: ["d6781462-f1e2-4855-a284-d82ca77823ff"]
---

# 36: Hauptbereich frei teilen: Sessions und Dateien neben- und untereinander

**What to build:** Ein Plan unter `.scratch/app-rahmen/specs/` mit Folgetickets, wie sich der Hauptbereich wie in einem Terminal-Multiplexer beliebig oft neben- und untereinander teilen lässt, jeweils mit einer Session oder einer Datei je Feld. Das ersetzt die heutigen zwei Hälften. In diesem Ticket wird nichts gebaut.

**Type:** grilling

**Status:** ready-for-human — Entscheidung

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

## Offen für das Grilling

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

- [ ] Es gibt einen Plan `.scratch/app-rahmen/specs/<plan>.md`, und `.scratch/app-rahmen/spec.md` verweist darauf.
- [ ] Der Plan übernimmt die fünf Entscheidungen unter „Schon entschieden“ und beantwortet jeden Punkt unter „Offen für das Grilling“, oder nennt ihn ausdrücklich als zurückgestellt mit Grund.
- [ ] Der Plan nennt jede Regel aus dateien/06, sessions/24, 05, 17, 30 und der Spezifikation Session-App, die er ablöst, mit der neuen Regel.
- [ ] Die Map `sessions/specs/session-app-map.md` hat einen Hinweis „Korrigiert durch“ beim Fenster-Layout, weil „Höchstens zwei Ansichten“ nicht mehr gilt.
- [ ] Neue Begriffe (etwa für ein Feld und die Anordnung) stehen in `GLOSSARY.md`.
- [ ] Die Folgetickets liegen in `.scratch/app-rahmen/issues/` im Format aus `docs/agents/issue-tracker.md`, mit `**Blocked by:**` und prüfbaren Kriterien. Das erste Ticket baut das Modell im Code um, ohne dass sich etwas Sichtbares ändert.
- [ ] Die Antwort steht unter `## Answer` in diesem Ticket, danach `**Status:** resolved`.

## Comments

- 2026-12-09, Triage: Der Typ ist jetzt `grilling` statt `research`, weil am Ende ein Plan mit Entscheidungen stehen soll und keine Sammlung von Fakten. Der Titel ist geschärft, der Dateiname bleibt. Die Sprache folgt der Spezifikation: Hauptbereich, Feld, Session, Datei statt „Maincontent“, „View“, „Terminal“.
- Der Status ist `ready-for-human` statt `ready-for-agent`, weil das Grilling Entscheidungen mit dem Nutzer verlangt. So halten es auch die übrigen Grilling-Tickets in `.scratch/`.
- Abweichungen vom bisherigen Stand, beschlossen in der Triage:
  - Map und Fenster-Layout (01): „Höchstens zwei Ansichten“ wird durch das freie Teilen abgelöst. Ob ein Klick auf eine Kachel weiter das Vollbild öffnet oder in die gemerkte Anordnung führt, klärt das Grilling (Punkt „◀ Raster und Esc“). „Keine Tabs“ bleibt.
  - dateien/06: „Die Teilung wird nicht gemerkt“ und „Ist bereits geteilt, gibt es keine Randzonen“ gelten nicht mehr.
  - 05: „Jede neue Teilung startet bei 50/50; das Verhältnis wird nicht gemerkt“ gilt nicht mehr, wenn sich die Anordnung je Umgebung merkt. Ob dazu auch die Lage der Teiler gehört, klärt das Grilling.
  - 30: Die Teilerlage gehört bisher nicht zum Verlauf. Das Verhältnis zum Merken je Umgebung ist offen.
