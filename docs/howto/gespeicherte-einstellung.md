# Gespeicherte Einstellung

Einstellungen der App liegen in `userData/settings.json`, ein Schlüssel je Einstellung. Welche es gibt, mit Schema und Vorgabe, sagt eine Liste: `SETTINGS` in `src/shared/settings.ts` (app-rahmen/50). Daraus entstehen der Typ, das Lesen mit Vorgaben, der Vertrag (`src/shared/contract/settings.ts`: `all`, `set`, `changed`) und die Vorgaben der Fake-API. Der einzige Schreiber der Datei ist `createSettings` in `src/main/settings/settings.ts`; die Oberfläche hält einen Spiegel im Store `src/renderer/src/stores/settings.ts`. Die Oberfläche merkt sich nichts selbst (kein `localStorage`, `tests/lint/speicher-der-oberflaeche.test.ts`).

Gelesen wird nach dem Muster aus 2.12: Ein Wert, der nicht zum Schema passt, gilt als Vorgabe und steht im Protokoll (`settings.invalid` mit dem Schlüssel); aus Listen und Objekten je Ordner fallen nur die fremden Einträge. Schlüssel sind stabil: Wer einen umbenennt, bricht gespeicherte Dateien ([breaking-changes.md](../breaking-changes.md)).

Beispiele: `workflowLayout` (Board oder Liste, nur die Oberfläche), `sidebarCollapsed` (Oberfläche und Häkchen im Menü), `language` (nur Hauptprozess).

Gehört die Einstellung zu einer Kern-Erweiterung, steht ihr Schema in deren Daten (`settings` in `definePlugin`) statt in `SETTINGS`; der Schlüssel bleibt derselbe: Rezept [Neue Kern-Erweiterung](neue-kern-erweiterung.md) (erweiterungen/03).

## Dateien in dieser Reihenfolge

1. Eintrag in `SETTINGS` (`src/shared/settings.ts`): Schlüssel, Schema mit Grenzen und Vorgabe, `v.optional(schema, vorgabe)`; eine Liste oder ein Objekt als Vorgabe als Funktion (`() => ({})`). Kein `v.transform`: Das Schema prüft auch die Eingabe über den Vertrag und geht ins Manifest.
2. Wer sie nutzt:
   - in der Oberfläche: `useSettingsStore()` lesen (`settings.values.<schlüssel>`) und setzen (`settings.set('<schlüssel>', wert)`), im Store des Bereichs oder in der Komponente; der Store folgt den Einstellungen schon für das ganze Fenster (`useFollowers` in `App.vue`), kein eigener Aufruf. Ein anderes Fenster sieht die Änderung über `settings.changed` von selbst.
   - im Hauptprozess: `settings.get('<schlüssel>')` und `settings.set(…)` über das Objekt aus dem Zusammenbau (`Settings` aus `src/main/settings/index.ts`); `onSet` hört jedes Setzen (Vorbild das Häkchen „Ansicht → Seitenleiste“ in `src/main/menu/menu.ts`).

Dateien ohne Tests: 2 (Liste und ein Nutzer), 3, wenn Oberfläche und Hauptprozess sie brauchen oder der Store des Bereichs sie für eine Komponente aufbereitet. Kein Vertrag, keine Route, kein Zusammenbau, keine Einstiegsdatei. Vor app-rahmen/50 waren es 8 (Vertrag, Modul im Hauptprozess, dessen Einstiegsdatei, Zusammenbau, `RouteDependencies`, Route, Store, Komponente), 9 mit Normalform in `src/shared`.

Ein Wert, der zum Repo gehört, steht nicht hier, sondern im Ordner `.minimap` der Umgebung (Vorbild `src/main/workflow/repo-config.ts`). Werte je Umgebung, die mehr als eine Wahl sind (Konfiguration des Boards, Anordnung der Felder, Auswahl für neue Sessions), haben eigene Dateien der App (`APP_FILES` in `src/main/ports/app-data.ts`).

## Tests

- Liste: `tests/unit/shared/settings.test.ts` (Vorgaben); die Vorgabe jedes Schlüssels besteht den Vertrag von selbst (`tests/unit/shared/contract/settings.test.ts`).
- Lesen einer Datei des heutigen Stands: `fixtures/app-settings/settings-2026-12.json` in `tests/unit/main/settings/settings.test.ts`. Ein neuer Schlüssel kommt nicht in diese Datei; sie zeigt, was eine alte Datei enthält.
- Nutzer: Store des Bereichs mit der Fake-API (`api.settings.all` antwortet ohne Vorgabe des Tests mit den Vorgaben; `api.emit('settings.changed', { key, value })`; `api.settings.set` zählen).
