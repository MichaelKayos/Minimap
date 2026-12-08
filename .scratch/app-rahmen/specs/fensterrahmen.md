# Eigener Fensterrahmen

Minimap zeichnet seinen Fensterrahmen selbst. Die Titelleiste des Systems, die Menüleiste und die Kopfzeile der Umgebung werden zu einer **Titelzeile** von 40 px. Vorbild sind Obsidian und die Claude-App: Die Seitenleiste reicht bis an den oberen Rand, und die Titelzeile trägt Menü, Navigation, den Umschalter des Ordners und die Fensterknöpfe.

- Klick-Dummy (abgenommen): [`prototype/fensterrahmen/index.html`](../prototype/fensterrahmen/index.html)
- Entscheidung: [ADR 0012](../../../docs/adr/0012-eigener-fensterrahmen-mit-titlebaroverlay.md)

## Tickets

| Ticket | Inhalt | Blocked by |
|---|---|---|
| [28](../issues/28-eigener-fensterrahmen.md) | Rahmen, Titelzeile, Menü (☰ und Alt) | – |
| [29](../issues/29-umschalter-des-ordners-in-der-titelzeile.md) | Umschalter des Ordners | 28 |
| [30](../issues/30-zurueck-und-vor-in-der-titelzeile.md) | Zurück und Vor mit Verlauf der Ansichten | 28 |
| [31](../issues/31-seitenleiste-unter-der-titelzeile.md) | Seitenleiste wie im Dummy, Session-Baum bleibt | 28, 29 |

29 und 30 berühren verschiedene Dateien und können nach 28 parallel laufen; 31 kommt nach 29, weil der Umschalter die Ordnerzeile der Seitenleiste ersetzt.

## Was der Spike gezeigt hat

Electron 45.5.0, Windows 11, `titleBarStyle: 'hidden'` mit `titleBarOverlay: { color: '#15191f', symbolColor: '#a4afbf', height: 40 }` (Wegwerf-Skript, nicht im Repo):

- Die Menüleiste ist weg (`isMenuBarVisible()` ist `false`). Die Kürzel des App-Menüs feuern weiter (Ctrl+N löste den Eintrag aus).
- Die Window Controls Overlay API ist da: `navigator.windowControlsOverlay.visible` ist `true`, `env(titlebar-area-x / -width / -height)` liefern Werte. Die Knöpfe belegen rechts 137 px (bei 100 % Skalierung).
- **Zoom:** Die Höhe des Overlays bleibt in Gerätepixeln. Bei Zoomstufe +3 ist `titlebar-area-height` nur noch 24 CSS-px, die Titelzeile der Seite aber gezoomt höher. Die Höhe des Overlays muss also beim Zoomen mitgehen (`setTitleBarOverlay({ height })`), siehe 28.
- **Vollbild (F11) und maximiert:** Das Overlay bleibt sichtbar, `titlebar-area-width` wächst mit. Kein Sonderfall nötig.
- Nicht automatisch prüfbar, in 28 von Hand: das Snap-Layout-Menü beim Verweilen auf „Maximieren“ und was Alt allein nativ tut.
- Linux: `titleBarOverlay` wird laut Electron-Doku auch dort unterstützt; nicht geprüft (Linux ist experimentell).

## Aufbau

- **Hauptprozess** (`src/main/windows.ts`): `titleBarStyle: 'hidden'` für alle Fenster. Windows und Linux: `titleBarOverlay` mit Farben aus `App.vue` und Höhe 40 × Zoomfaktor. macOS: `trafficLightPosition`, Ampel mittig in der Zeile. Der Fenstertitel bleibt gesetzt (Taskleiste, Alt+Tab, Bildschirmleser).
- **Titelzeile als eigene Komponente** (`TitleBar.vue`) in `App.vue`, über jeder Ansicht: Laden, Startup-Hinweis, Startseite und Umgebung. Sonst haben Laden und Startup-Hinweis keine Ziehfläche. Die Umgebung füllt ihre Teile über Props oder Slots; die Startseite zeigt nur Menü und Ziehfläche.
- **Ziehfläche:** `-webkit-app-region: drag` auf der Zeile, `no-drag` auf jedem Bedienelement. Ziehflächen kennen keinen z-index: Alles, was über der Titelzeile liegen kann (Dialog-Hintergrund, Schublade, Scrim, Popover), braucht `no-drag`, sonst zieht ein Klick dort das Fenster.
- **Menü:** Das App-Menü aus `menu-template.ts` bleibt die eine Quelle. Der ☰-Knopf fragt über einen neuen IPC-Eintrag (`app.showMenu`, mit Lage des Knopfs) den Hauptprozess, der `Menu.getApplicationMenu().popup({ window, x, y })` aufruft. Kein eigenes Menü in der Oberfläche (ADR 0012).
- **Alt allein** öffnet das Menü am ☰-Knopf: nur Alt drücken und loslassen, ohne andere Taste dazwischen. Nicht bei AltGr (unter Windows Ctrl+Alt bzw. `key === 'AltGraph'`), abbrechen bei Blur und Alt+Tab. Im Terminal genauso, denn Alt allein schickt xterm nichts an `claude`.
- **Seitenleiste bis oben:** Der linke Teil der Titelzeile ist so breit wie die Seitenleiste (`--sidebar-width`, heute auf `.environment` gesetzt) und hat ihre Fläche; nur über dem Arbeitsbereich trennt eine Linie. Die Breite muss dafür auf einer gemeinsamen Ebene liegen.
- **Höhen:** Die Konstanten `53px` in `EnvironmentView.vue` (Grid und Schublade) fallen weg, die Umgebung beginnt unter der Titelzeile.
- **Was aus `EnvironmentHeader.vue` bleibt:** der Hinweis „Projekt einrichten …“ (`ProjectSetup`), der Knopf der Seitenleiste mit `aria-controls`/`aria-expanded` und `focusToggle`, und `inert` für alles außer diesem Knopf, solange die Schublade offen ist. Die Marke als Knopf zur Startseite wandert in den Umschalter (29). Die Regel `showsFolder` (unter Windows kein Ordner in der Kopfzeile, weil er schon im Fenstertitel steht) gilt nicht mehr: Die Titelleiste des Systems ist weg.
- **Inaktives Fenster:** Die Oberfläche hört auf `focus`/`blur` des Fensters und nimmt Symbole und Text der Titelzeile zurück (`--hidden`). Die Overlay-Knöpfe macht das System selbst.
- **Git-Branch:** Statusleiste und Umschalter (29) zeigen ihn. Ein gemeinsamer Beobachter, nicht zwei (`api.git.watchBranch`).

## Querschnitt

- Neue Texte in `de` und `en` (`tests/lint/feste-texte.test.ts` prüft, dass keine festen Texte im Template stehen).
- GLOSSARY: Eintrag **Titelzeile**.
- Tests, die anzupassen sind: `src/main/windows.test.ts` (Optionen des Fensters), `EnvironmentView.ssr.test.ts`, `StartPage.test.ts`. Die E2E-Suite klickt Menü-Einträge über `Menu.getApplicationMenu()`; das bleibt gültig.
- macOS lässt sich auf diesem Rechner nicht prüfen: Die Kriterien für macOS gehen nach der Umsetzung als offener Punkt an einen Mac (`ready-for-human`).
