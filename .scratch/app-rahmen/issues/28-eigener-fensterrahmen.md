---
references:
  - .scratch/app-rahmen/prototype/fensterrahmen/index.html
  - .scratch/app-rahmen/specs/fensterrahmen.md
---

# 28: Eigener Fensterrahmen mit einer Titelzeile

**What to build:** Minimap zeichnet seinen Fensterrahmen selbst: Titelleiste des Systems, Menüleiste und Kopfzeile werden zu einer Titelzeile von 40 px mit Menü, Seitenleisten-Knopf, „Projekt einrichten …“, Datei suchen und den Fensterknöpfen des Systems.

**Type:** task

**Status:** ready-for-human

## Ausgangslage

Heute hat jedes Fenster unter Windows drei Leisten übereinander: die Titelleiste von Windows, die Menüleiste von Electron und die Kopfzeile der Umgebung (`EnvironmentHeader.vue`, 53 px). Die Titelleiste des Systems passt farblich nicht zur App und kostet Platz. Plan, Spike-Ergebnisse und Aufbau: [`specs/fensterrahmen.md`](../specs/fensterrahmen.md). Vorlage für Aufbau und Verhalten ist der abgenommene Klick-Dummy [`prototype/fensterrahmen/`](../prototype/fensterrahmen/index.html). Entscheidung: ADR 0012.

## Was gebaut wird

1. **Fenster** (`src/main/windows.ts`), für die Startseite und jede Umgebung: `titleBarStyle: 'hidden'`.
   - Windows und Linux: `titleBarOverlay` mit `color` `#15191f` (`--sidebar`), `symbolColor` `#a4afbf` (`--muted`), Höhe 40. Ändert sich der Zoom (Ansicht → Vergrößern, Verkleinern, Originalgröße), setzt der Hauptprozess die Höhe neu auf 40 × Zoomfaktor (`setTitleBarOverlay`), damit Overlay und Titelzeile gleich hoch bleiben.
   - macOS: Ampel links, mittig in der Zeile (`trafficLightPosition`).
   - Der Fenstertitel („Ordner – Minimap“, mit Zahl) bleibt gesetzt.
2. **Titelzeile** `TitleBar.vue` in `App.vue`, über jeder Ansicht (Laden, Startup-Hinweis, Startseite, Umgebung):
   - Links: ☰ Menü (nur Windows und Linux), in einer Umgebung der Knopf der Seitenleiste. Unter macOS beginnt die Gruppe rechts der Ampel.
   - In einer Umgebung, über dem Arbeitsbereich: vorerst Logo und Ordnername ohne Menü (der Umschalter kommt mit 29).
   - Rechts, in einer Umgebung: „Projekt einrichten …“ (`ProjectSetup`), „Datei suchen“ mit Kürzel. Rechts davon Platz für die Overlay-Knöpfe (`env(titlebar-area-width)`).
   - Ziehfläche überall, wo kein Bedienelement ist; Doppelklick maximiert (macht das System). Alles, was über der Zeile liegen kann (Dialog-Hintergrund, Schublade, Scrim), ist `no-drag`.
   - Über der Seitenleiste hat die Zeile die Fläche der Seitenleiste und keine Linie; nur über dem Arbeitsbereich trennt `--line`.
   - Inaktives Fenster: Symbole und Text der Zeile in `--hidden`.
   - `EnvironmentHeader.vue` entfällt; was es konnte, bleibt (Schublade mit `inert`, `focusToggle`, Hinweis zum Einrichten).
3. **Menü:** Unter Windows und Linux öffnet ☰ das App-Menü als natives Popup am Knopf (neuer IPC-Eintrag `app.showMenu` → `Menu.getApplicationMenu().popup`). Alt allein (drücken und loslassen, ohne andere Taste, nicht AltGr) öffnet es ebenso, auch mit Fokus im Terminal. Unter macOS bleibt das Menü in der Menüleiste des Systems.
4. **Schmales Fenster** (bis 760 px): Seitenleiste als Schublade wie heute; „Projekt einrichten …“ und die Beschriftung der Suche fallen weg, die Suche bleibt als Symbol.
5. Texte in `de` und `en`. Der Begriff **Titelzeile** steht schon im GLOSSARY.

## Nicht in diesem Ticket

- Umschalter des Ordners mit Liste (29), Zurück und Vor (30). Ihre Knöpfe kommen mit ihren Tickets, nicht vorher ausgegraut.
- Ein eigenes Menü im Stil der App statt des nativen Popups (ADR 0012).

## Abnahmekriterien

- [x] Windows: keine Titelleiste und keine Menüleiste des Systems; die Titelzeile ist 40 px hoch, die Fensterknöpfe kommen aus `titleBarOverlay` in den Farben der App.
- [x] Von Hand unter Windows 11: Verweilen auf „Maximieren“ zeigt das Snap-Layout-Menü; Ergebnis mit Screenshot unter Comments.
- [x] Bei Zoom +3 und zurück sind Overlay und Titelzeile gleich hoch (Screenshot).
- [x] Ziehen an jeder freien Stelle verschiebt das Fenster, Doppelklick maximiert und stellt wieder her; kein Bedienelement startet ein Ziehen. Ein offener Dialog lässt sich über der Titelzeile per Klick auf den Hintergrund schließen, ohne das Fenster zu ziehen.
- [x] ☰ und Alt allein öffnen das App-Menü am Knopf; AltGr (z. B. AltGr+Q für @) öffnet es nicht. Alle Kürzel aus `menu-template.ts` funktionieren ohne sichtbare Menüleiste (E2E: mindestens ein Kürzel per Tastatur).
- [x] Fenstertitel in Taskleiste und Alt+Tab unverändert („Ordner – Minimap“, mit Zahl).
- [x] Laden, Startup-Hinweis, Startseite und Umgebung haben die Titelzeile; die Startseite ohne die Teile einer Umgebung.
- [x] Bei 640 × 420 und bei 760 px Breite überlappt in der Titelzeile nichts, die Overlay-Knöpfe verdecken nichts (Screenshots in beiden Sprachen).
- [x] Inaktives Fenster: Titelzeile sichtbar zurückgenommen.
- [x] Schublade: Knopf der Seitenleiste mit `aria-expanded`, Rest `inert`, Fokus kehrt nach dem Schließen zum Knopf zurück (bestehende Tests grün oder angepasst).
- [ ] macOS: Ampel mittig in der Titelzeile, Menü in der Menüleiste des Systems. Ohne Mac als offener Punkt unter Comments, Ticket dann `ready-for-human`.
- [x] `npm run check` grün.

## Comments

### 2026-12-08, Umsetzung (Agent, Branch `feature/28-eigener-fensterrahmen`)

Umgesetzt wie beschrieben. `npm run check` grün (fallow nur berichtend, Befunde nicht aus diesem Ticket). Status `ready-for-human`, weil macOS, Snap-Layout und echte Maus- und Tasteneingaben von Hand geprüft werden müssen; `stage` bleibt unverändert.

**Geprüft (Windows 11, E2E-Build, Messung per Playwright):** Titelzeile 40 CSS-px = `env(titlebar-area-height)` bei Zoom 0, Zoomstufe 3 und nach Originalgröße; `isMenuBarVisible` false; Fenstertitel „Minimap“ und „Nordlicht – Minimap“; bei 1200, 760 und 640 × 420 endet jedes Teil der Zeile links vom Overlay; Schublade: `aria-expanded` true, Rest `inert`, Fokus im Baum, Escape schließt, Fokus zurück am Knopf; inaktives Fenster bekommt die Klasse `inactive` und ist zurückgenommen.

**Screenshots** (Pfade in Statusleiste und Karten auf `C:\Projekte\Nordlicht` maskiert):
- ![Umgebung](assets/28-eigener-fensterrahmen-1.png) Umgebung, de
- ![Zoom +3](assets/28-eigener-fensterrahmen-2.png) Zoom +3, ![Originalgröße](assets/28-eigener-fensterrahmen-3.png) zurück
- ![640 de](assets/28-eigener-fensterrahmen-4.png) 640 × 420 de, ![640 en](assets/28-eigener-fensterrahmen-5.png) en
- ![760 de](assets/28-eigener-fensterrahmen-6.png) 760 px de, ![760 en](assets/28-eigener-fensterrahmen-7.png) en
- ![Schublade](assets/28-eigener-fensterrahmen-8.png) Schublade bei 640 × 420
- ![Inaktiv](assets/28-eigener-fensterrahmen-9.png) inaktives Fenster (en)
- ![Startseite](assets/28-eigener-fensterrahmen-10.png) Startseite, ![Startup-Hinweis](assets/28-eigener-fensterrahmen-11.png) Startup-Hinweis

**Offen, von Hand zu prüfen:**
- Snap-Layout: Verweilen per simulierter Maus (user32 `SetCursorPos`) zeigte kein Snap-Layout-Menü; das braucht eine echte Maus. Kein Screenshot.
- Ziehen und Doppelklick: Versuche mit simulierten Eingaben (user32) waren nicht stabil. Beobachtet: Ziehen auf der Suche verschiebt nicht; Klick auf den Hintergrund des Dialogs „Datei suchen“ über der Titelzeile schließt ihn, ohne zu ziehen; Ziehen an freier Stelle verschob das Fenster in einem von drei Läufen; Maximieren per Doppelklick ließ sich nicht nachweisen.
- ☰ und Alt: In einem Lauf öffneten ☰ (Maus) und Alt allein (echte Taste) das App-Menü am Knopf (Popup bei x 6, y 35 mit Datei … Hilfe); AltGr+Q und AltGr allein öffneten es nicht. Auffällig: ein Alt-Druck erzeugte dort zwei Popup-Aufrufe, und nach Alt kamen Escape und A nicht an der Seite an. Bitte von Hand prüfen. Unit-Tests decken die Erkennung ab (`alt-alone.test.ts`). Das Kürzel-E2E „führt aus dem Vollbild-Terminal mit jedem Kürzel zum Ziel“ (echte Tasten) ist grün.
- macOS: ohne Mac nicht geprüft (Ampel bei `trafficLightPosition` x 14, y 13; ☰ und Alt dort aus). Linux nicht geprüft.

**E2E:** Stufe fake 100 grün, 4 rot; dieselben 4 scheitern auch auf dem Stand vor dem Ticket (472fdc0): „erklärt jede Berechtigung im Dialog …“, „Canvas: Doppelklick …“, Subagents „zeigt Name und Status in Kachel und Vollbild“, „verändert mit vielen Subagents …“. Die Stufe real lief deshalb nicht.

**Abweichungen und Entscheidungen:**
- Der Knopf der Seitenleiste erscheint wie bisher nur im schmalen Fenster (bis 760 px); ein Einklappen im breiten Fenster gibt es nicht.
- Der Marken-Knopf zur Startseite aus der alten Kopfzeile entfällt; der Weg zur Startseite kommt mit dem Umschalter (29).
- Die Linie unter der Zeile liegt als `border-top` am Arbeitsbereich bzw. an der Ansicht und läuft deshalb auch unter dem Overlay weiter.
- Die Zoom-Rollen im Menü sind durch eigene Einträge mit denselben Kürzeln ersetzt (Rollen rufen kein `click` auf); der Zoom gilt je Herkunft, daher wird das Overlay aller Fenster angepasst.
- Platz für das Overlay über `padding-right` aus `env(titlebar-area-x/width)`.
- Solange ein modaler Dialog offen ist, ist die ganze Zeile `no-drag` (`:root:has(dialog:modal)`), weil Ziehflächen keinen z-index kennen.

2026-12-08: Vom Nutzer unter Windows von Hand geprüft: alles wie gewünscht. Offen bleibt nur macOS (Ampel, Menü in der Menüleiste); deshalb weiter `ready-for-human`.
