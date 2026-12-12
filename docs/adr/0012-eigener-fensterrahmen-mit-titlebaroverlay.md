# Eigener Fensterrahmen mit `titleBarOverlay` und nativem Menü-Popup

Minimap zeichnet seinen Fensterrahmen selbst (`titleBarStyle: 'hidden'`): Eine Titelzeile im Stil der App ersetzt Titelleiste und Menüleiste des Systems und die Kopfzeile der Umgebung (app-rahmen/28, Plan in `.scratch/app-rahmen/specs/fensterrahmen.md`).

**Fensterknöpfe:** Unter Windows und Linux zeichnet sie das System über `titleBarOverlay`, in den Farben der App (`color`, `symbolColor`, Höhe 40 × Zoomfaktor). Selbst gezeichnete Knöpfe wären freier im Aussehen, verlören aber das Snap-Layout-Menü von Windows 11 und bräuchten eigenen Code für Hover, Zustand „maximiert“, Touch und Zugänglichkeit. Der Unterschied im Aussehen ist klein: Auch die eigenen Knöpfe im Klick-Dummy folgen dem Stil von Windows. Unter macOS bleibt die Ampel des Systems.

**Menü:** Das App-Menü (`menu-template.ts`) bleibt die eine Quelle für Einträge, Kürzel, Häkchen und Sprache. Unter Windows und Linux öffnet der ☰-Knopf (und Alt allein) es als natives Popup am Knopf. Ein eigenes Menü im Stil der App, wie im Klick-Dummy, müsste all das aus dem Hauptprozess spiegeln und die Tastatur selbst bedienen; das native Popup sieht aus wie die Kontextmenüs, die die App schon hat. Unter macOS bleibt das Menü in der Menüleiste des Systems.

Folgen: Die Höhe des Overlays wächst nicht mit dem Zoom der Seite und wird beim Zoomen nachgesetzt. Ziehflächen kennen keinen z-index; was über der Titelzeile liegen kann, braucht `no-drag`.

Entschieden am 8. Dezember 2026 (app-rahmen/28).
