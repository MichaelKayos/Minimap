---
stage: verify
---
# 07: Schutz für jede Seite an einer Stelle; Ladefehler und hängende Seite sichtbar

**Früher:** `technik/182`

**What to build:** Schutz für jede Seite an einer Stelle; Ladefehler und hängende Seite sichtbar.

**Type:** task

**Blocked by:** [06](06-app-schema-statt-file.md)

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 5.2, Größe S, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 4.2; Review 8.1. **Was:** Navigation, neue Fenster und `webview` werden in `web-contents-created` für jede Seite verboten. **Geprüft:** Heute stehen `will-navigate` und `setWindowOpenHandler` je Fenster in `adapters/electron/windows.ts`. Sie ziehen an die eine Stelle; `web-contents-created` hört schon der Fensterbereich (`page/window-scope.ts`). `did-fail-load` zeigt eine Meldung statt eines leeren Fensters. Bei `unresponsive` (heute nur protokolliert, `page/page-health.ts`) bietet die App Neuladen an, über die vorhandene Rückfrage. Rechtschreibprüfung im Fenster aus. Entwicklerwerkzeuge sind im ausgelieferten Paket aus; das Menü „Diagnose“ hat einen Weg, sie zu öffnen (entschieden am 10. Dezember 2026).

## Abnahmekriterien

- [x] Ein Test mit falscher Hülle: Eine Seite, die nicht über `createWindows` entstand, ist geschützt.
- [x] Ein Test: Scheitert das Laden, sieht der Nutzer eine Meldung mit dem Ordner der Protokolle.
- [x] Im ausgelieferten Paket öffnen sich die Entwicklerwerkzeuge nur über das Menü „Diagnose“ (Test an der Hülle).

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
- 2026-12-10, umgesetzt auf `pol/technik-182` (Paket 5.2). **Änderung:**
  - Schutz an einer Stelle: `src/main/adapters/electron/page-guards.ts` ist nach `src/main/page/page-guards.ts` gezogen und hat `guardEveryPage(app)`. Es hängt bei `web-contents-created` an jede Seite: `will-navigate` (nur Neuladen der eigenen Seite), `setWindowOpenHandler` (immer `deny`) und neu `will-attach-webview` (immer verhindert). `compose` meldet es neben `scopes.track(shell)` an; der Abbau nimmt es ab. `will-navigate` und `setWindowOpenHandler` je Fenster in `adapters/electron/windows.ts` sind gestrichen. Der Port `AppShell` (`CreatedPage`) kennt die drei Ereignisse und `getURL`/`setWindowOpenHandler`.
  - Gescheitertes Laden und hängende Seite: `page/page-health.ts` hört zusätzlich `did-fail-load` (nur Hauptrahmen, nicht `ERR_ABORTED` −3) und fragt bei `unresponsive` nach, beides über die vorhandene Rückfrage (`ask`, jetzt mit Anlass `crashed | unresponsive | load-failed`); höchstens eine Frage je Seite zugleich. `windows/windows.ts` baut die Rückfrage je Anlass: Absturz wie bisher („Neu laden“/„Fenster schließen“), hängend „Neu laden“/„Warten“, Laden gescheitert „Neu laden“/„Fenster schließen“ mit dem Ordner der Protokolle (`appFiles.logFolder()`) im Text. Texte in `dialogs.unresponsive` und `dialogs.loadFailed` (de, en).
  - Rechtschreibprüfung aus: `webPreferences.spellcheck: false`.
  - Entwicklerwerkzeuge: neuer Eintrag `diagnostics-devtools` („Hilfe“, Abschnitt Diagnose: „Entwicklerwerkzeuge öffnen“), ohne Kürzel, ausgeführt im Hauptprozess über `windows.openDevTools(page)` → Port `WindowHost.openDevTools`. Im Paket gibt es weiter keine Rolle `toggleDevTools` und kein Kürzel; beim Entwickeln bleibt die Rolle unter „Ansicht“.
  - `docs/architecture.md`: `page/page-guards.ts` und `page/page-health.ts` in der Zeile zu `src/main/page/`.
- **Kriterien:**
  - Seite außerhalb von `createWindows` geschützt: erfüllt. `tests/unit/main/page/page-guards.test.ts` „schützt eine Seite, die nicht über `createWindows` entstand“: falsche Hülle meldet `web-contents-created` mit einer nackten Seite; Wegnavigieren verhindert, Neuladen erlaubt, `window.open` abgelehnt, `webview` verhindert; nach dem Abbau kein Schutz mehr an neuen Seiten. `compose.test.ts` zählt die zweite Anmeldung an `web-contents-created` vor dem ersten Fenster.
  - Meldung mit Ordner der Protokolle: erfüllt. `tests/unit/main/windows/windows.test.ts` „scheitert das Laden, zeigt das Fenster eine Meldung mit dem Ordner der Protokolle“ (echtes `watchPageHealth` am nachgebauten Fenster, `did-fail-load` → Dialog über dem Fenster mit dem Ordner im `detail`, „Neu laden“ lädt neu); dazu `page-health.test.ts` (Protokoll, `ERR_ABORTED` und Unterrahmen übergangen).
  - Entwicklerwerkzeuge im Paket nur über „Diagnose“: erfüllt, so ausgelegt: Im Paket gibt es keinen anderen Weg (keine Rolle, kein Kürzel), der Eintrag unter Diagnose öffnet sie. Belege: `menu-template.test.ts` „öffnet paketiert die Entwicklerwerkzeuge nur über ‚Diagnose‘, ohne Kürzel“ (darwin, win32, linux), `menu.test.ts` (Befehl → `windows.openDevTools(page)`, ohne Fenster nichts), `windows.test.ts` (öffnet sie an der Seite des Fensters). `webPreferences.devTools` bleibt an, sonst ginge auch der Menüweg nicht.
- **Zahlen:** `max-lines`-Warnungen unter `src/main` und `tests/unit/main` vorher 5, nachher 5; `compose.test.ts` vorher 526, nachher 526 Zeilen (gezählt von ESLint). `windows.test.ts` und `page-health.test.ts` bleiben unter der Grenze. `quality:change -- --base feature/fundament`: keine Funde (eine Doppelung zwischen `page-health.ts` und dem Port behoben, `WatchedPage` leitet sich jetzt aus `WindowPage` ab).
- **Geprüft:** `npm run typecheck`, `npm run lint` (0 Fehler), `npm run check:fast` (390 Dateien, 4284 Tests grün), `npx vitest run --project node tests/unit/main tests/unit/shared` (219 Dateien grün), Lint-Tests `aliase-der-tests`, `grenzen`, `ordner-des-hauptprozesses`, `richtungen`, `feste-texte`, `kein-zustand-auf-modulebene`, `quality:change`. **Nicht geprüft:** `npm run check`, E2E, ein echter Ladefehler oder eine hängende Seite im laufenden Paket, Aussehen der Dialoge.
- **Abweichungen und Auslegung:** „Entwicklerwerkzeuge aus“ heißt hier: im Paket kein Weg außer dem Menü, nicht `devTools: false` (das sperrte auch den Menüweg). Der Eintrag steht im Abschnitt Diagnose des Menüs „Hilfe“, wo die übrigen Diagnose-Einträge stehen; ein eigenes Untermenü „Diagnose“ gibt es nicht. Bei einer hängenden Seite heißt der zweite Knopf „Warten“ (nicht „Fenster schließen“ wie beim Absturz): Die Seite kann sich erholen.
- 2026-12-10, Koordinator, Abschluss Welle 5: alle Kriterien erfüllt (Spec-Review). Auslegungen des Umsetzers (Eintrag unter „Hilfe“ im Abschnitt Diagnose, Knöpfe „Neu laden“/„Warten“) gehen ins Gespräch nach Welle 5. In die Prüfspalte.
