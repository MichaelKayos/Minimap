---
stage: verify
---

# 96: Startseite und Sprache als Komponenten prüfen

**Früher:** `codebase-quality/53`

**What to build:** Die Startseite und das Umschalten der Sprache in der Oberfläche haben Komponententests; die Stufe `englisch` der E2E-Suite entfällt.

**Type:** task

**Blocked by:** 83, testarchitektur/48

**Status:** resolved

## Abnahmekriterien

- [x] `StartPage.test.ts`: Intro, Kartenzahl „3 Sessions“, „aus der Liste entfernen“ mit „Rückgängig“, Karte „Ordner nicht gefunden“ (377, 6985, 7006).
- [x] `src/renderer/src/i18n.test.ts` (neu): `lang` am Dokument, die Oberfläche folgt einem Sprachwechsel (3925, Stufe `englisch`).
- [x] E2E: 6985, 7006 und die Stufe `englisch` entfernt (`tests/e2e/sprache/englisch.e2e.mjs`, Einträge in `run.mjs` und `playwright.config.mjs`); 377 und 3925 gekürzt (Ticket testarchitektur/50).
- [x] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Die Stufe `englisch` braucht 25 s Wanduhr für einen Fall von unter einer Sekunde; was sie prüft, steht danach in `menu-template.test.ts` (Ticket testarchitektur/48), `language.test.ts` und diesem Test. Der Neustart mit gemerkter Sprache bleibt in der Stufe `sprache`.

### Umsetzung (2026-12-08)

- Herausgezogen (Texte, Klassen, DOM unverändert): `src/renderer/src/start-page.ts` (Karten aus Liste und Übersichten, Zahl „braucht dich“ ohne fehlende Ordner, Zielindex der Pfeiltasten/Pos1/Ende, Fokus nach dem Entfernen, `aria-keyshortcuts`, `UNDO_MS`) aus `StartPage.vue`; `src/renderer/src/app-view.ts` (welche Ansicht, welcher Ladetext) aus `App.vue`. `StartSteps.vue`, `ErrorDetails.vue`, `AppIcon.vue`, `BrandLogo.vue` hatten keine Logik mehr in der Komponente (`start-steps.ts` besteht schon).
- Neu, Unit: `start-page.test.ts` (14), `app-view.test.ts` (4), `i18n.test.ts` (6: `lang` am Dokument, `followLanguage` beim Laden, `languageChanged` hin und zurück, Nachfrage nach „Neu laden“, Fehler der Nachfrage).
- Neu, Komponente: `StartPage.test.ts` (19, darunter Englisch: „Home“, Intro, „Open folder“, „3 sessions“), `StartSteps.test.ts` (15), `App.test.ts` (6, `EnvironmentView` gestubbt, Englisch), `ErrorDetails.test.ts` (3), `AppIcon.test.ts` (2), `BrandLogo.test.ts` (1).
- E2E 377 „öffnet die Umgebung einmal …“: Intro, Logo und „3 Sessions“ sind gedeckt; bleibt (kürzen, Ticket testarchitektur/50): Karte klicken öffnet genau ein Fenster, Raster mit Zählern und Sessions, Ordner öffnen holt das Fenster nach vorn, Screenshots.
- E2E 6985 „entfernt eine Umgebung aus der Liste …“: Entfernen, Meldung „… aus der Liste entfernt.“, Rückgängig, Entf-Taste, Fokus und Ablauf nach 8 s sind gedeckt; „Ordner bleibt auf der Platte“ ist Hauptprozess (`open-environment.test.ts`, Ticket testarchitektur/48). Entfernbar, sobald 52 dort ist.
- E2E 7006 „zeigt einen gelöschten Ordner an seiner Karte“: Karte „Ordner nicht gefunden“, „Aus der Liste entfernen“, kein `open`, nicht unter „braucht dich“ sind gedeckt; „kein System-Dialog“ und das Erkennen beim Klick sind Hauptprozess (Ticket testarchitektur/48). Der Screenshot `ordner-fehlt` (`assetShot`) kommt nicht mehr aus diesem Fall. Entfernbar mit 52.
- E2E 3925 „Sprache ohne Neustart auf Englisch und zurück“: `lang` und Wechsel der Oberfläche sind in `i18n.test.ts` gedeckt (Menü in `menu-template.test.ts`/`language.test.ts`, Ticket testarchitektur/48). Bleibt gekürzt (Menüwahl, offenes Fenster wird englisch, neues Fenster englisch).
- Stufe `englisch` (`sprache/englisch:6`): die englischen Texte der Startseite prüfen `StartPage.test.ts` und `App.test.ts` mit `language: 'en'`, `lang` `i18n.test.ts`, die Menüreihenfolge `menu-template.test.ts` (52). Für den Koordinator: `tests/e2e/sprache/englisch.e2e.mjs` löschen und die Einträge in `tests/e2e/run.mjs` und `tests/e2e/playwright.config.mjs` entfernen; die Stufe `gemerkt` behält die englische Startprüfung nach Neustart.
- Offen: E2E-Kriterium und `npm run check` (Koordinator).
- E2E entfernt (Koordinator, 2026-12-08): „entfernt eine Umgebung aus der Liste der Startseite, nicht den Ordner“; „zeigt einen gelöschten Ordner an seiner Karte, ohne System-Dialog“. Das Kürzen von 377 und 3925 ist Ticket 56.
- Die Stufe `englisch` ist entfernt (`tests/e2e/sprache/englisch.e2e.mjs` gelöscht, Einträge in `run.mjs` und `playwright.config.mjs`, Tabellenzeile in `docs/electron-testing.md`). Das Menü im echten Electron bei `MINIMAP_LANGUAGE=en` und `window.minimap.language` über den Preload sind damit nicht mehr im E2E; „schaltet ohne Neustart auf Englisch und zurück“ prüft das Menü nach dem Wechsel weiter. Die Screenshots `ordner-fehlt` (`assetShot`) und `ordner-leer` entstehen nicht mehr aus Fall 6672; `ordner-leer` kommt weiter aus dem bleibenden Fall „sagt in einem leeren Ordner den nächsten Schritt …“.

**Koordinator (2026-12-08):** Das E2E-Kriterium ist für die entfernten Fälle abgehakt. Kürzen und Smoke-Fälle führt das Kriterium selbst an Ticket testarchitektur/50 weiter; dort stehen sie unter „Übrig gebliebene E2E-Fälle“.
Mit „zeigt einen gelöschten Ordner an seiner Karte“ ist auch `assetShot('ordner-fehlt')` weg: Das Bild unter `.scratch/technik/assets` lässt sich mit `MINIMAP_E2E_ASSETS` nicht mehr neu erzeugen.

- 2026-12-18, Prüfung gegen ADR 0022 (testarchitektur/74): Die Komponententests sind erledigt; eine Aussage des Tickets stimmt heute nicht mehr. Empfehlung: **schließen**, mit Hinweis an den Nutzer (unten).
  - Erledigt: `tests/unit/renderer/src/components/start/StartPage.test.ts`, `tests/unit/renderer/src/App.test.ts` und `tests/unit/shared/i18n/i18n.test.ts` bestehen. 377, 6985, 7006: die Startseite und das Raster stehen in `tests/e2e/jobs/02-sehen-wo-ich-gebraucht-werde/raster-ueberblicken.e2e.mjs` (mit `readmeShot('startseite')` und `'session-raster'`), das Entfernen aus der Liste und die Karte „Ordner nicht gefunden“ sind Unit (`StartPage.test.ts`, `open-environment.test.ts`), das Öffnen in `01-…/ordner-oeffnen.e2e.mjs`.
  - Abweichung: Das Kriterium „Stufe `englisch` entfernt“ war am 2026-12-08 erfüllt (Commit 68489fe), gilt heute nicht mehr. `tests/e2e/sprache/englisch.e2e.mjs` gibt es wieder, mit einem anderen Fall („schreibt deutsche Dateien, obwohl die App englisch ist“, setup-onboarding/05); `tests/e2e/run.mjs` (`minimumPassed.englisch`, `runStage('englisch')`), `tests/e2e/playwright.config.mjs` und `docs/electron-testing.md` führen die Stufe. Letzte Änderung der Datei: 6552044ca (app-rahmen/65). Ob das gewollt ist, ist keine Sache dieses Tickets; es berührt auch testing/99.
- 2026-12-18, Nutzer (über testarchitektur/74): Geschlossen wie empfohlen; dass die Stufe `englisch` wieder besteht, ist zur Kenntnis genommen und berührt dieses Ticket nicht.
