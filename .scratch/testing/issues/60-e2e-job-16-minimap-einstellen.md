---
stage: build
---

# 60: E2E Job 16 „Minimap einstellen“ als Journeys

**Früher:** `technik/224`

**What to build:** Die Fälle aus `tests/e2e/zu-migrieren/22g-einstellungen.e2e.mjs` und `22j-einstellungen-anbieter.e2e.mjs` (aus main, app-rahmen/75 und 76) werden zu Journeys in `tests/e2e/jobs/16-minimap-einstellen/`, nach unten verschoben oder gestrichen. Neuer Job im Katalog, entschieden am 15. Dezember 2026 beim Nachzug des Redesigns der Seitenleiste (58).

**Type:** task

**Blocked by:** 58

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Job-Story: „Wenn Minimap anders arbeiten soll, als es vorgibt, will ich die Einstellungen an einer Stelle finden und ändern, damit die Änderung überall gilt, wo sie wirkt.“

## Abnahmekriterien

- [ ] `tests/e2e/jobs/16-minimap-einstellen/job.md` enthält Job-Story, Use Cases mit Auslöser und Ergebnis und je Use Case die Titel seiner Journeys; der Job-Katalog in `docs/e2e-teststrategie.md` hat die Zeile 16.
- [ ] Unter `## Comments` steht die Bestandstabelle: jeder Fall → 1, 2 oder 3 → Ziel, und der Schritt, an dem „Rot sehen“ scheiterte.
- [ ] Je Use Case ein Hauptweg, höchstens drei Abzweige über eine andere Grenze, höchstens zwölf Schritte mit je einem `expect`; Selektoren nach Namen.
- [ ] `22g` und `22j` sind aus `tests/e2e/zu-migrieren/` gelöscht; `AREAS` führt die Seite Einstellungen zu Job 16.
- [ ] `node tests/e2e/run.mjs --stage=fake --files=16` und `npm run check` laufen grün.

## Comments
- 2026-12-15 (Writer): Bestand von `22g-einstellungen.e2e.mjs` (ein Fall) und `22j-einstellungen-anbieter.e2e.mjs` (zwei Fälle), je Prüfblock eine Zeile. 1 = Journey, 2 = nach unten, 3 = streichen. Use Case 1 „Einstellungen öffnen und ändern“ (`einstellungen-oeffnen.e2e.mjs`, Hauptweg E), Use Case 2 „Die Vorgabe des Anbieters ändern“ (`vorgabe-des-anbieters.e2e.mjs`, Hauptweg V). Keine Abzweige.

  | Fall › Prüfblock | Weg | Ziel | Rot sehen: scheiternder Schritt |
  | --- | --- | --- | --- |
  | 22g › über „Gehe zu“ öffnen, `h1` hat den Fokus, Ribbon `aria-current="page"` | 1 | E, Schritt 2 (echtes Menü statt `clickId`) | nicht geprüft |
  | 22g › Gliederung in der Seitenleiste, Kopfzeile „Einstellungen“ | 1 | E, Schritt 3; Kopfzeile ohne Aktionen: `tests/unit/renderer/src/components/frame/SidePanel.settings.test.ts:46` | nicht geprüft |
  | 22g › „Dokumente“ springt, `h2` hat den Fokus, Eintrag `aria-current="location"` | 1 | E, Schritt 4 (Fokus und Rollen im echten Fenster); Logik: `SidePanel.settings.test.ts:66`, `SettingsPage.links.test.ts:78` | nicht geprüft |
  | 22g › Automatisch speichern hin und zurück, das Häkchen im Menü folgt | 1 | E, Schritte 5–6 | nicht geprüft |
  | 22g › `afterAll`: Dateien wieder wählen | 1 | E, Schritt 7 (ein Bereich verlässt die Seite); das Zurückstellen macht `afterEach` | – |
  | 22j › über „Einstellungen“ im Ribbon öffnen, Gruppe „Anbieter“ | 1 | V, Schritt 2 | nicht geprüft |
  | 22j › „Codex · Chat“ für alle Ordner speichern, „Gespeichert“, Seite bleibt | 1 | V, Schritt 3; was gespeichert wird: `SettingsProviders.test.ts:99` (der Fall las es über `window.minimap.providers`, die Journey sieht es im Dialog) | nicht geprüft |
  | 22j › Sessions im Ribbon verlässt die Seite | 1 | V, Schritt 4 | – |
  | 22j › „Neue Session“ zeigt Codex und Chat, Esc schließt | 1 | V, Schritte 5–6 (Grenze IPC und Hauptprozess) | nicht geprüft |
  | 22j › das Zahnrad über dem Raster springt zur Gruppe, kein Dialog | 2 | `tests/unit/renderer/src/components/frame/EnvironmentView.providers.test.ts:27`; dieselben Grenzen wie V | – |
  | 22j › Gliederung markiert „Anbieter“ nach dem Sprung | 2 | `SettingsPage.links.test.ts:88` | – |

  Selektoren nach Rolle und Namen: Knopf „Einstellungen“ in der Navigation „Bereiche“ (das Zahnrad heißt ebenso), `heading` Ebene 1, `region` je Gruppe, `listitem` in der Liste „Einstellungen“, `checkbox` „Automatisch speichern“, Auswahlfelder über den Anfang ihres Namens (das `select` steht im `label`, sein gewählter Eintrag hängt am Namen). `ribbonArea()` aus `shared.mjs` für Dateien und Sessions (ihr Name trägt den Zähler). `afterEach` stellt Automatisch speichern aus, Dateien als gemerkten Bereich (App und `settings.json`) und Claude Code im Terminal als Vorgabe zurück. `shared.mjs`, `driver.mjs`, `fixtures.mjs` und `run.mjs` unverändert; `AREAS` führt die Seite Einstellungen zu Job 16 (58). `minimumPassed.fake` nicht nachgezogen (+2 Journeys): Sache des Orchestrators. Im Katalog steht keine Zahl der Jobs, die nachzuziehen wäre.

  „Rot sehen“ nicht gemacht: Es braucht je Wirkung eine Änderung unter `src/` und einen Bau unter dem Schloss der vier Writer. Offen für den Orchestrator.

  `node tests/e2e/run.mjs --stage=fake --files=15,16` (Windows): 4 bestanden (Job 15: 2, Job 16: 2). Die Journey des Anbieters brauchte 20,2 s, die anderen 3,5–4,9 s; welcher Schritt so lange wartet, ist nicht untersucht. `npm run check` nicht gelaufen.
