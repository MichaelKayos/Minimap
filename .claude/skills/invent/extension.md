# Eine Erweiterung für das geöffnete Projekt bauen

Nutze diesen Weg, wenn die Recherche einen konkreten Bedarf in Minimap ergeben hat. Prüfe zuerst, ob eine vorhandene Erweiterung für denselben Zweck ergänzt werden kann.

## Vertrag und Ziel prüfen

- Ermittle über die Werkzeugliste der Session, ob der MCP-Server `extensions` verfügbar ist. Die Werkzeuge sind an **eine** ID und einen Ablageort gebunden. Prüfe vor dem ersten Schreibzugriff, dass die Freigabe zur geplanten Erweiterung im Projekt passt. An die Werkzeuge wird kein Zielpfad übergeben.
- Prüfe mit `describe_api` die benötigten Methoden, Ergebnisse und Ablehnungsgründe. Prüfe für Ereignisse mit `list_events` den Namen, das Schema und ein Beispiel. Mit laufender App kann `events_since` die tatsächlich eingetroffenen Ereignisse lesend belegen. Fehlt eine nötige Funktion, beschreibe die fehlende API anhand des konkreten Aufrufs. Greife nicht auf interne IPC-Kanäle oder private Profildatenbanken zu.
- Im Minimap-Quellprojekt sind `docs/erweiterungs-api.md`, `docs/breaking-changes.md`, `packages/extension-api/template/` und `src/shared/extension-api/api.ts` die Referenzen. In einem anderen Projekt nutze die Werkzeugauskunft und das mitgelieferte Typenpaket.
- Wähle eine freie ID aus Kleinbuchstaben, Ziffern und Bindestrichen mit höchstens 64 Zeichen. Ordnername und Manifest-ID müssen übereinstimmen. `host` und Kern-IDs sind reserviert. Eine gleichnamige Erweiterung für alle Ordner hat Vorrang. Prüfe diesen Konflikt, bevor du eine zweite Kopie erstellst.

## Gerüst und Umsetzung

1. Für ein neues Projekt-Plugin nutze `scaffold_extension` in der dafür freigegebenen Session. Bei `exists` prüfe den vorhandenen Ordner. Bewahre Änderungen und Nutzerdaten. Wenn der Werkzeugsatz fehlt, prüfe die folgenden Wege.
   - Über **Neue Erweiterung** kann der Nutzer eine an die ID gebundene Session starten, wenn die Kern-Erweiterung **Erweiterungs-Entwicklung** aktiv ist. Gib dafür ID, Ziel und bisherige Erkenntnisse mit. Eine normale Session-Vorlage verleiht diese Werkzeuge nicht.
   - Im Minimap-Quellprojekt kannst du die offizielle Vorlage in einen freien Ordner `.minimap/extensions/<id>/` kopieren. Richte die lokale `file:`-Abhängigkeit auf das vorhandene `packages/extension-api/` aus oder verwende die mitgelieferte Kopie unter `vendor/extension-api/`. Das Paket liegt nicht in der npm-Registry. Bei fehlender Vorlage und fehlendem Werkzeug benenne die Voraussetzung für das Gerüst.
2. Passe `extension.json`, Paketnamen, Texte und Beiträge an. Entferne nicht benötigte Beispielbefehle, Tastenkürzel, Seiten und Ereignisse. Halte die Beiträge des Manifests und die registrierten Handler deckungsgleich. Verwende die Sprachkataloge der Erweiterung und zeige Zustände auch als Wort.
3. Verwende `src/renderer.ts` für die Oberfläche und `src/main.ts` für den Haupt-Teil. Halte Node-Importe aus dem Renderer heraus. Die Vorlage lässt Vue, Pinia und die Erweiterungs-API vom Host bereitstellen. Nutze die öffentlichen Dateioperationen mit Versionsprüfung und räume Abonnements beim Deaktivieren auf.

## Prüfen

1. Prüfe Manifest und Abhängigkeiten. Führe im **Erweiterungsordner** nach Prüfung der Paket-Skripte `npm install` und `npm run typecheck` aus. Nutze `validate_manifest` und `build_extension`, bei manueller Einrichtung `npm run build`. Prüfe, dass die deklarierten Bündel vorliegen. Ein erfolgreicher Build allein belegt weder ein gültiges Manifest noch die Funktion in der App.
2. Nur der Nutzer wählt den Entwicklungsordner im Ordnerdialog oder erteilt Vertrauen. Bei `not-development-folder` nenne den genauen Ordner und die nötige Auswahl. Setze keine Vertrauenswerte selbst. Erledige die unabhängigen Prüfungen auch ohne laufende App.
3. Wenn freigegeben, nutze `reload_extension` und `extension_status`. Löse den ursprünglichen Anwendungsfall aus und prüfe das sichtbare Ergebnis. Wiederhole ihn nach einem Neuladen und prüfe, ob Beiträge nur einmal erscheinen. Prüfe die Abschaltung in einem Testprofil. Ohne Live-Zugang berichte, welche Laufzeitprüfung aussteht.
