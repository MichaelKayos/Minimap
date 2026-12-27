# 21: Unter Windows fehlt nach dem Vollbild-Terminal die Überschrift „Sessions“

**Früher:** `testing/63`, davor `technik/231`

**What to build:** Unter Windows scheitert der E2E-Fall „führt aus dem Vollbild-Terminal mit jedem Kürzel zum Ziel, ohne dass die PTY etwas bekommt“ sporadisch: Nach dem Kürzel zurück ins Raster aus dem Vollbild-Terminal ist die Überschrift „Sessions“ nicht sichtbar.

**Type:** bug

**Status:** needs-triage

## Was passiert

Unter Windows scheitert der E2E-Fall „führt aus dem Vollbild-Terminal mit jedem Kürzel zum Ziel, ohne dass die PTY etwas bekommt“ sporadisch: Nach dem Kürzel zurück ins Raster aus dem Vollbild-Terminal ist die Überschrift „Sessions“ nicht sichtbar.

Der Fall heißt auf `main` „Mit der Tastatur durch die App (Feinschliff 13) › führt aus dem Vollbild-Terminal mit jedem Kürzel zum Ziel, ohne dass die PTY etwas bekommt“ (`tests/e2e/fake/15-tastatur.e2e.mjs`). Mit der Umstellung auf Journeys heißt er „Mit einer Session arbeiten › Aus dem Terminal mit Kürzeln weiter“ (Job 03, `kuerzel-aus-dem-terminal.e2e.mjs`). Er läuft nur unter Windows. Die Erwartung `expect(find('h1=Sessions')).toBeVisible()` läuft nach 10 s ab.

Beobachtet in zwei Läufen auf dem Branch `feature/gitintegration`, beide unter Windows im Teil 2/3 der Fake-Stufe: Job 151471492521 (Stand `d441e100`) und Job 151639934995 (Stand `eb4cc038`). Die Commits sind die geprüften Stände, nicht als Auslöser belegt. Die Meldung beide Male:

```
Error: expect(locator).toBeVisible() failed
Locator:  locator('xpath=.//h1[normalize-space(.)="Sessions"]').first()
Expected: visible
Received: hidden
24 × locator resolved to <h1 tabindex="-1" class="page-title">Sessions</h1>
```

Die Überschrift ist also im DOM, aber verdeckt oder ausgeblendet. Auf jenen Ständen hieß das Kürzel zurück ins Raster noch Strg+Umschalt+G (Zeile 94 des Falls), auf `main` heute Strg+Umschalt+R. Im selben Teil scheiterten auch `16-popup-ziehen` („teilt zwei Sessions …“, „teilt Datei + Session …“) und `19-umbenennen`; im Log steht mehrfach `[main:error] Session anhängen: Error: Keine kurze ID für 00000000-0000-4000-8000-00000000000x`. Ob der Fall allein wackelt oder einem Zustand der vorigen Fälle folgt, ist offen.

## Was passieren sollte

Strg+Umschalt+R aus dem Vollbild-Terminal führt zurück ins Raster, und „Sessions“ ist sichtbar, in jedem Durchgang des Flake-Laufs (testing/62).

## Schritte zum Nachstellen

1. Unter Windows: `npm run build:e2e`, dann den Fall mehrfach einzeln fahren, etwa `node tests/e2e/run.mjs --files=15` in einer Schleife, oder den Flake-Lauf (`flakes.yml`) für Windows starten.
2. Im gescheiterten Durchgang das Fehlerbild und das Renderer-Log unter `artifacts/e2e/run-*` lesen: Welche Ansicht liegt statt des Rasters vorn?

## Abnahmekriterien

- [ ] Die Ursache ist benannt und unter `## Comments` mit Beleg (Fehlerbild, Log oder Test) beschrieben.
- [ ] Ein Test reproduziert das Fehlerbild auf der niedrigsten Ebene, die es zeigt, und besteht nach der Behebung.
- [ ] Der Fall läuft in einem Flake-Lauf unter Windows mit mindestens 5 Durchgängen ohne Fehler; steht er bis dahin in `test.fixme`, nimmt dieses Ticket ihn wieder heraus.

## Comments
