---
references:
  - .scratch/app-rahmen/prototype/fensterrahmen/index.html
---

# 28: Eigener Fensterrahmen mit einer Titelzeile

**What to build:** Minimap zeichnet seinen Fensterrahmen selbst: Titelleiste des Systems, Menüleiste und Kopfzeile werden zu einer Titelzeile im Stil der App, wie im Klick-Dummy `prototype/fensterrahmen/`.

**Type:** task

**Status:** needs-triage

## Ausgangslage

Heute hat jedes Fenster unter Windows drei Leisten übereinander: die Titelleiste von Windows (32 px), die Menüleiste von Electron (Datei, Gehe zu, Bearbeiten, Ansicht, Hilfe) und die Kopfzeile der Umgebung (`EnvironmentHeader.vue`, 53 px: Marke, unter macOS der Ordner, „Projekt einrichten …“). Die Titelleiste des Systems passt farblich nicht zur App und kostet Platz. Vorbild sind Obsidian und die Claude-App: Die Seitenleiste reicht bis an den oberen Rand, und eine schmale Titelzeile trägt Menü, Navigation und Fensterknöpfe.

Der Klick-Dummy liegt unter [`prototype/fensterrahmen/index.html`](../prototype/fensterrahmen/index.html) (im Browser öffnen; oben umschaltbar: Neu/Heute, Windows/macOS, Breit/Schmal). Er ist abgenommen und gilt als Vorlage für Aufbau und Verhalten, nicht als Code.

## Was gebaut wird

1. **Fenster ohne Rahmen des Systems** (`src/main/windows.ts`): `titleBarStyle: 'hidden'` für das Fenster der Startseite und die Umgebungs-Fenster.
   - **Windows und Linux:** `titleBarOverlay` mit `color` = `--sidebar` (`#15191f`), `symbolColor` = `--muted` (`#a4afbf`), `height: 40`. Die Fensterknöpfe zeichnet damit das System, samt Snap-Layouts beim Verweilen auf „Maximieren“ (Windows 11). Die Titelzeile lässt rechts Platz für sie (`env(titlebar-area-x)` / `env(titlebar-area-width)` der Window Controls Overlay API oder eine feste Breite je System).
   - **macOS:** Ampel links über `trafficLightPosition`, vertikal mittig in der 40-px-Zeile.
   - Der Fenstertitel („Ordner – Minimap“, mit Zahl aus Ticket 14) bleibt gesetzt: Taskleiste, Alt+Tab und Bildschirmleser lesen ihn weiter (U5).
   - Mindestgröße 640 × 420 bleibt; auch dort überlappt in der Titelzeile nichts.
2. **Titelzeile** (40 px, ersetzt `EnvironmentHeader.vue`), Aufbau wie im Dummy:
   - Über der Seitenleiste: ☰ Menü (nur Windows und Linux), Seitenleiste ein/aus, Zurück, Vor. Unter macOS beginnt die Gruppe rechts der Ampel.
   - Über dem Arbeitsbereich, bündig mit ihm: Umschalter des Ordners (Logo, Ordnername, Git-Branch, Pfeil). Er öffnet die zuletzt geöffneten Ordner (mit Häkchen am aktuellen, „N braucht dich“ an anderen, wenn bekannt), „Ordner öffnen …“ und „Startseite“. Ein anderer Ordner öffnet sich wie heute in seinem eigenen Fenster.
   - Rechts: „Projekt einrichten …“ (das bisherige `ProjectSetup`), „Datei suchen“ mit Kürzel, dann die Fensterknöpfe.
   - Alles Freie ist Ziehfläche (`-webkit-app-region: drag`), jedes Bedienelement `no-drag`. Doppelklick auf die Ziehfläche maximiert bzw. stellt wieder her (Verhalten des Systems).
   - Die Seitenleiste hat dieselbe Fläche wie die Titelzeile und reicht ohne Linie nach oben; nur über dem Arbeitsbereich trennt eine 1-px-Linie (`--line`).
   - Inaktives Fenster: Symbole und Texte der Titelzeile treten zurück (`--hidden`).
3. **Menü unter Windows und Linux:** Die Menüleiste von Electron verschwindet. Das bestehende App-Menü (`menu-template.ts`) bleibt die eine Quelle für Einträge und Kürzel; der ☰-Knopf öffnet es als Popup (`Menu.popup()` am Knopf) oder als eigenes Menü in der Oberfläche mit denselben Einträgen. Alt allein (drücken und loslassen) öffnet es ebenfalls; Pfeiltasten, Enter und Esc bedienen es. Alle Kürzel gelten weiter, auch ohne sichtbare Menüleiste. Unter macOS bleibt das Menü in der Menüleiste des Systems.
4. **Zurück / Vor:** Ein Verlauf der Ansichten im Fenster (Session-Raster, Session, Features/Board, Archiv, Vorschau einer Datei). Zurück und Vor sind aus, wenn es nichts gibt; „Zurück zu den Sessions“ (Ctrl+Shift+G) bleibt, wie es ist.
5. **Schmales Fenster** (bis 760 px, wie heute): Die Seitenleiste ist eine Schublade, die der Knopf Seitenleiste öffnet; Branch, „Projekt einrichten …“ und die Beschriftung der Suche fallen weg, die Suche bleibt als Symbol.
6. **Startseite:** bekommt dieselbe Titelzeile, ohne Seitenleiste, Zurück/Vor und Umschalter; Ziehfläche, Menü und Fensterknöpfe gleich.

## Nicht in diesem Ticket

- Eigene, selbst gezeichnete Fensterknöpfe unter Windows (entschieden: `titleBarOverlay`, wegen Snap-Layouts, Zugänglichkeit und weniger eigenem Code).
- Änderungen an Statusleiste, Seitenleiste oder Raster außer dem Anschluss an die Titelzeile.

## Abnahmekriterien

- [ ] Windows: Keine Titelleiste und keine Menüleiste des Systems mehr; die Titelzeile ist 40 px hoch, die Fensterknöpfe stammen aus `titleBarOverlay` in den Farben der App, das Snap-Layout-Menü erscheint beim Verweilen auf „Maximieren“.
- [ ] macOS: Ampel links, mittig in der Titelzeile; das Menü bleibt in der Menüleiste des Systems. (Prüfung auf einem Mac oder als offener Punkt unter Comments.)
- [ ] Die Titelzeile zeigt Menü (nicht unter macOS), Seitenleiste, Zurück, Vor, den Umschalter des Ordners, „Projekt einrichten …“ und „Datei suchen“, wie im Klick-Dummy; Screenshot in beiden Sprachen.
- [ ] Ziehen an jeder freien Stelle der Titelzeile verschiebt das Fenster, Doppelklick maximiert und stellt wieder her; kein Bedienelement startet ein Ziehen.
- [ ] ☰ und Alt öffnen das komplette App-Menü; jeder Eintrag und jedes Kürzel aus `menu-template.ts` funktioniert wie vorher (Unit-Test der Vorlage unverändert grün, E2E für mindestens ein Kürzel ohne sichtbare Menüleiste).
- [ ] Der Umschalter listet die zuletzt geöffneten Ordner, öffnet einen anderen im eigenen Fenster und bietet „Ordner öffnen …“ und „Startseite“; mit der Tastatur bedienbar, Esc gibt den Fokus an den Knopf zurück.
- [ ] Zurück und Vor wechseln zwischen den zuletzt gezeigten Ansichten und sind aus, wenn es keine gibt (Unit-Test des Verlaufs).
- [ ] Fenstertitel in Taskleiste und Alt+Tab unverändert („Ordner – Minimap“, mit Zahl).
- [ ] Bei 640 × 420 und bei 760 px Breite überlappt in der Titelzeile nichts, die Fensterknöpfe verdecken nichts (Screenshot).
- [ ] Inaktives Fenster: Titelzeile sichtbar zurückgenommen.
- [ ] Die Startseite hat dieselbe Titelzeile ohne die Teile einer Umgebung.
- [ ] `npm run check` grün.

## Comments
