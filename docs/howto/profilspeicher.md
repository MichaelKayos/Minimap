# Einen Profilspeicher ergänzen oder wechseln

Der [Zusammenbau](../../src/main/app/host-parts.ts) öffnet ein Profil pro App. [AppParts.profile](../../src/main/app/app-parts.ts) liefert die in [Profile](../../src/main/ports/profile.ts) beschriebenen Ports. [jsonProfile](../../src/main/adapters/app-data/profile.ts) verdrahtet die lokalen Umsetzungen. Der separate Inbox-Prozess verwendet denselben Inbox-Adapter. Die [Bestandsliste](../../.scratch/architecture/specs/persistenz-inventar.md) zeigt den Ablageort je Datei.

[Kosten und Epic-Zuordnungen](../../src/main/ports/cost-profile.ts), [Erweiterungen](../../src/main/ports/extension-profile.ts) und [Review-Daten](../../src/main/ports/review-profile.ts) haben je einen eigenen Port. Die rechte Seitenleiste gehört zum Fensterprofil. Eine Rückgabe schreibt ihre Notizen und den Verlauf in einem Schritt. Das Kostenbuch bleibt pro Umgebung getrennt. Nur der Adapter löst den Dateinamen aus dem Ordnerschlüssel auf.

## Beispiel Einstellungen

1. Im [Port](../../src/main/ports/settings-store.ts) stehen der geprüfte Anfangsstand und die Änderung eines einzelnen Schlüssels. Sprache und Menüs benötigen den Anfangsstand synchron. Bei einem entfernten Speicher muss er vor der Verwendung bereitstehen. Der Port erlaubt sowohl sofortige als auch verzögerte Schreibbestätigungen.
2. [createSettings](../../src/main/settings/settings.ts) hält den aktuellen Stand für alle Fenster, meldet Änderungen und behält bei einem Schreibfehler die Wahl für diese Laufzeit. [settingsWrites](../../src/main/settings/writes.ts) ordnet verzögerte Bestätigungen. Der Schritt beim Beenden wartet innerhalb des vorhandenen Zeitlimits. Während des Betriebs gibt es pro Profil nur diesen einen Schreiber.
3. Der [JSON-Adapter](../../src/main/adapters/app-data/settings.ts) prüft den gelesenen Stand und erhält fremde Schlüssel. Die Dateiversion, Sicherung defekter Dateien und das Ersetzen über einen Entwurf bleiben im [Dateiadapter](../../src/main/adapters/app-data/index.ts). Lesen und Schreiben an `AppData` werfen nicht: Sie liefern [StoredRead und StoredWrite](../../src/main/ports/stored-content.ts) mit einem Grund aus `unchanged`, `unsupported-version`, `corrupt` und `io`. Der fachliche Speicher übersetzt ihn mit `usableContent` und `saveFailure` in den Grund seines Ports.
4. Für einen Austausch im Zusammenbau nur das betroffene Feld ersetzen. Der [Speicherersatz](../../tests/fakes/settings-store.ts) zeigt den vollständigen Vertrag. Beispiel für einen Test mit den übrigen lokalen Speichern und einem vom Test gelieferten SettingsStore namens settings

```ts
const parts = hostParts(platform)
const testParts: AppParts = {
  ...parts,
  profile: (file, log, paths) => ({ ...parts.profile(file, log, paths), settings })
}
```

5. Die [Vertragstests](../../tests/unit/main/settings/persistence.test.ts) für die neue Umsetzung ergänzen. Auch Schreibfehler, konkurrierende Fenster, erneutes Öffnen und [Beenden](../../tests/unit/main/app/settings-shutdown.test.ts) prüfen. Die [Grenzprüfung](../../tests/lint/profilzugriffe.test.ts) schützt Fachcode und IPC vor neuen direkten Dateizugriffen auf das Profil.

6. Jede Datei in `APP_FILES` braucht eine Zeile in [folder-rules](../../src/main/adapters/app-data/folder-rules.ts): wo sie einen Ordner nennt und ob seine Einträge als Text des Nutzers zählen und beim Behalten mitziehen oder warum sie gehen; oder warum die Datei beim Löschen einer Sandbox bleibt. Eine neue Zählung gehört in [folder-texts](../../src/main/adapters/app-data/folder-texts.ts). Ohne Zeile scheitert der Typecheck, ohne Fall im [Test](../../tests/unit/main/adapters/app-data/folder-data.test.ts) der Unit-Test. Eine Datei außerhalb von `APP_FILES`, deren Name aus dem Pfad entsteht, gehört in `folder-data.ts` daneben, eine Ausnahme in [sandbox-loeschen](../sandbox-loeschen.md).

## Anforderungen an weitere Umsetzungen

Ein Port bildet die kleinste fachlich zusammengehörige Änderung ab. Eine Arbeitskopie für ein Workflow-Journal darf erst nach erfolgreichem Ersetzen Aufträge freigeben. Ein Abbruch der Änderungsfunktion lässt den Bestand unberührt. Für mehrere Prozesse braucht man einen Versionsvergleich oder eine Transaktion im Speicher. Die synchrone JSON-Änderung serialisiert Aufrufe innerhalb eines Hauptprozesses. Für die gemeinsam mit dem fensterlosen Autopiloten verwendeten Dateien sperrt der Adapter zusätzlich prozessübergreifend. Mehrere Dateien bilden keine gemeinsame Transaktion.

Die lokale Board-Konfiguration kann unbekannte Felder in die gemeinsame Projektdatei übertragen. Schreibrechte für Projektdateien bleiben beim Dateiport. Zugangsdaten, Anbieterverläufe und Besitz laufender Sessions behalten ihre eigenen Zuständigkeiten.

Der [native Verlauf](../../src/main/ports/native-history.ts) ersetzt derzeit synchron einen Gesamtstand. [SessionStorage](../../src/main/ports/session-storage.ts) ist ein asynchrones Register mit Änderungen je Generation und Ereignis. Ein produktiver Wechsel braucht eine eigene Umstellung des Schreibpfads samt Bestätigungen und Rückweg. Die [SQLite-Probe](session-migration.md) arbeitet nur mit isolierten Profilen. Ein bestehender Verlauf wird beim Start nicht migriert.
