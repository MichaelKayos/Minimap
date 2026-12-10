# Gespeicherte Einstellung

Einstellungen der App liegen im Hauptprozess in der Datei settings.json im Ordner userData, ein Schlüssel je Einstellung, über den Port `AppData` (`src/main/ports/app-data.ts`, Datei `APP_FILES.settings`). Jede Datei der App ist ein JSON-Objekt mit `version`: Der Adapter setzt sie beim Schreiben und nimmt sie beim Lesen weg, du siehst nur deine Schlüssel. Valides JSON in anderer Form wird wie eine kaputte Datei beiseitegelegt. Die Oberfläche merkt sich nichts selbst (kein `localStorage`, `tests/lint/speicher-der-oberflaeche.test.ts`).

Beispiele: Reiter der Seitenleiste je Ordner, `sidebarTabs` (Commit c6efd996, technik/144; heute in `src/main/sidebar/sidebar-tabs.ts`); Breite der Seitenleiste mit Meldung an alle Fenster, `sidebarWidth` (Commit 917e68ed, sessions/42; heute `src/main/sidebar/sidebar-width.ts`).

## Dateien in dieser Reihenfolge

1. Vertrag `src/shared/contract/app.ts`: eine Anfrage zum Lesen (`sidebarTabs`), eine Nachricht zum Setzen (`setSidebarTab`). Gilt die Einstellung für alle Fenster und soll ein anderes Fenster sie sofort sehen: dazu ein Ereignis (`sidebarWidthChanged`).
2. Grenzen oder Normalform, die auch die Oberfläche braucht: reine Funktion in `src/shared`, etwa `src/shared/sidebar-width.ts`.
3. Modul im Hauptprozess, etwa `src/main/sidebar/sidebar-tabs.ts`: `createSidebarTabs(appData, log)` gibt Lesen und Setzen zurück. Lesen erst bei der ersten Frage; ungültige Werte verwerfen (`valibot`); Fehler beim Lesen und Schreiben ins Protokoll, nicht werfen. Mit Ereignis: `broadcast` aus `src/main/page/publish.ts` nach dem Setzen (Vorbild `src/main/sidebar/sidebar-width.ts`).
4. Zusammenbau: anlegen in `src/main/app/compose.ts` (Vorbild `sidebarTabs: createSidebarTabs(appData, log)`), importiert aus der Einstiegsdatei des Ordners (`src/main/sidebar/index.ts`; dort die Funktion und ihren Typ eintragen, codebase-quality/77).
5. Feld in `RouteDependencies` in `src/main/ipc/routes/all.ts`.
6. Route: Feld in den Abhängigkeiten von `routeApp` und je Eintrag ein Handler in `router.area(app, { … })` in `src/main/ipc/routes/app.ts`.
7. Store `src/renderer/src/stores/sidebar.ts`: in `follow()` lesen, beim Setzen die Nachricht schicken. Mit Ereignis: `followValue` (Vorbild `width` im selben Store).
8. Komponente, die den Store nutzt, etwa `src/renderer/src/components/frame/SidePanel.vue`.

Kein Zähler mehr im Test des Manifests (technik/172); die Anfrage zum Lesen bekommt `reads: true`.

Ein Wert, der zum Repo gehört, steht nicht hier, sondern im Ordner `.minimap` der Umgebung (Vorbild `src/main/workflow/repo-config.ts`). Daneben gibt es heute weitere Muster für Werte in settings.json, etwa `src/main/workflow/preferences.ts` und `src/main/workflow/config-store.ts`.

## Tests

- Modul: `tests/unit/main/sidebar/sidebar-tabs.test.ts` (mit `createAppData` aus einem Ordner im Testverzeichnis oder einem Ersatz).
- Route: Abhängigkeit im Objekt der Route in `tests/unit/main/ipc/routes/app.test.ts` ergänzen.
- Store: `tests/unit/renderer/src/stores/sidebar.test.ts` mit der Fake-API.

Dateien ohne Tests: 7 (Schritte 1, 3 bis 8), mit Normalform in `src/shared` 8. Vor technik/172: 8 bzw. 9 (Zähler im Manifest-Test).
