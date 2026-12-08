---
references:
  - .scratch/app-rahmen/prototype/fensterrahmen/index.html
  - .scratch/app-rahmen/specs/fensterrahmen.md
---

# 28: Eigener Fensterrahmen mit einer Titelzeile

**What to build:** Minimap zeichnet seinen Fensterrahmen selbst: Titelleiste des Systems, Menüleiste und Kopfzeile werden zu einer Titelzeile von 40 px mit Menü, Seitenleisten-Knopf, „Projekt einrichten …“, Datei suchen und den Fensterknöpfen des Systems.

**Type:** task

**Status:** ready-for-agent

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

- [ ] Windows: keine Titelleiste und keine Menüleiste des Systems; die Titelzeile ist 40 px hoch, die Fensterknöpfe kommen aus `titleBarOverlay` in den Farben der App.
- [ ] Von Hand unter Windows 11: Verweilen auf „Maximieren“ zeigt das Snap-Layout-Menü; Ergebnis mit Screenshot unter Comments.
- [ ] Bei Zoom +3 und zurück sind Overlay und Titelzeile gleich hoch (Screenshot).
- [ ] Ziehen an jeder freien Stelle verschiebt das Fenster, Doppelklick maximiert und stellt wieder her; kein Bedienelement startet ein Ziehen. Ein offener Dialog lässt sich über der Titelzeile per Klick auf den Hintergrund schließen, ohne das Fenster zu ziehen.
- [ ] ☰ und Alt allein öffnen das App-Menü am Knopf; AltGr (z. B. AltGr+Q für @) öffnet es nicht. Alle Kürzel aus `menu-template.ts` funktionieren ohne sichtbare Menüleiste (E2E: mindestens ein Kürzel per Tastatur).
- [ ] Fenstertitel in Taskleiste und Alt+Tab unverändert („Ordner – Minimap“, mit Zahl).
- [ ] Laden, Startup-Hinweis, Startseite und Umgebung haben die Titelzeile; die Startseite ohne die Teile einer Umgebung.
- [ ] Bei 640 × 420 und bei 760 px Breite überlappt in der Titelzeile nichts, die Overlay-Knöpfe verdecken nichts (Screenshots in beiden Sprachen).
- [ ] Inaktives Fenster: Titelzeile sichtbar zurückgenommen.
- [ ] Schublade: Knopf der Seitenleiste mit `aria-expanded`, Rest `inert`, Fokus kehrt nach dem Schließen zum Knopf zurück (bestehende Tests grün oder angepasst).
- [ ] macOS: Ampel mittig in der Titelzeile, Menü in der Menüleiste des Systems. Ohne Mac als offener Punkt unter Comments, Ticket dann `ready-for-human`.
- [ ] `npm run check` grün.

## Comments
