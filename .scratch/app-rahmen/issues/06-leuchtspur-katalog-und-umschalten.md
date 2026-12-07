# 06: Leuchtspur: Katalog, Sprache wählen, live umschalten

**Früher:** `i18n/01`

**What to build:** Der ganze Weg einmal von vorn bis hinten, an einer Stelle sichtbar: Katalog, Sprache bestimmen und merken, Menü „Sprache“, Umschalten ohne Neustart, die Startseite in beiden Sprachen. Bezug: [Plan](../specs/i18n.md), Abschnitte 4.1 bis 4.3 und 5.

1. **Katalog** in `src/shared/i18n/`: `de.ts` (Quelle, exportiert den Typ `Messages`), `en.ts` (`satisfies Messages`), `index.ts` mit `Language`, `LanguageSetting`, `messagesFor(language)` und `resolveLanguage(setting, systemLanguages, override)`. Einträge sind Text oder Funktion mit Parametern.
2. **Hauptprozess** `src/main/language.ts`: liest `userData/settings.json` über `json-file.ts`, beachtet `MINIMAP_LANGUAGE`, kennt die Systemsprache (`app.getPreferredSystemLanguages()`), meldet Änderungen an Zuhörer.
3. **Vertrag** in `shared/contract/app.ts`: Anfrage `app.language`, Ereignis `app.languageChanged`. Beim Wechsel geht das Ereignis an alle Fenster.
4. **Erstes Bild:** `windows.ts` gibt `--minimap-language=<de|en>` über `additionalArguments` mit; das Preload-Skript legt die Sprache auf `window.minimap`.
5. **Menü** „Darstellung → Sprache“ mit „Wie das System“, „Deutsch“, „English“ (Radio). Der Wechsel speichert, baut das App-Menü neu (Zustand über `id` bleibt) und meldet ihn. Nur dieser Eintrag ist in diesem Ticket übersetzt; der Rest des Menüs folgt in 02.
6. **Oberfläche:** `useMessages()` (reaktiv, folgt dem Ereignis), `<html lang>` folgt. `StartPage.vue` und `StartSteps.vue` sind vollständig über den Katalog.
7. **ADR 0005** „Eigener Katalog statt vue-i18n“, **Glossar**: `_English_:` für die Begriffe aus spec Abschnitt 5.
8. **Tests festnageln:** `MINIMAP_LANGUAGE=de` in `tests/e2e/run.mjs` und im Screenshot-Lauf.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] `en.ts` ohne einen Schlüssel aus `de.ts` lässt `npm run typecheck` scheitern
- [x] Unit-Tests für `resolveLanguage`: System `de-AT` → `de`, `fr-FR` → `en`, Wahl schlägt System, `MINIMAP_LANGUAGE` schlägt alles, unlesbare Datei → `system`
- [x] Die Wahl im Menü bleibt nach einem Neustart erhalten
- [x] Umschalten ändert Startseite und offene Fenster ohne Neustart und ohne Aufblitzen der alten Sprache beim Öffnen eines neuen Fensters
- [x] Eine laufende Diagnose-Aufzeichnung bleibt nach dem Umschalten im Menü als laufend markiert
- [x] ADR 0005 und die englischen Begriffe im Glossar sind da
- [x] `npm run test:e2e` läuft mit `MINIMAP_LANGUAGE=de` unverändert grün

## Comments
- Umgesetzt 4. Dezember 2026. Katalog in `src/shared/i18n/` mit einem Abschnitt je Datei (`de/<abschnitt>.ts`, `en/<abschnitt>.ts`), damit 02 bis 07 nebeneinander arbeiten konnten; `en/<abschnitt>.ts` hat den Typ von `de/<abschnitt>.ts`, `en/index.ts` den Typ `Messages`. `src/shared/i18n/i18n.test.ts` prüft außerdem, dass beide Kataloge dieselben Einträge haben.
- Hauptprozess: `language.ts` (Wahl, `settings.json`, `MINIMAP_LANGUAGE`, System) und `messages.ts` (ohne Electron, für Unit-Tests; dort gilt Deutsch, bis ein Test `useLanguage('en')` ruft). `initLanguage()` läuft in `app.whenReady`.
- Oberfläche: `src/renderer/src/i18n.ts` mit `useMessages()` und `m()`; `followLanguage` in `main.ts` setzt die Sprache aus `window.minimap.language` (über `additionalArguments`), hört auf `app.languageChanged` und fragt einmal `app.language`, falls das Fenster neu geladen wurde. `<html lang>` folgt.
- `status.ts` ist mit diesem Ticket auf Funktionen umgestellt (`statusWord`, `subagentLabel`, `stopPhaseLabel`), weil die Startseite die Status-Wörter zeigt.
- „Unlesbare Datei → `system`“: `toLanguageSetting` ist getestet; `readJsonFile` liefert für kaputtes JSON `undefined`, eine nicht lesbare Datei landet über `logError` bei `system`. Das Lesen selbst ist nicht als Unit-Test abgedeckt (braucht Electron).
- Offen bis zum e2e-Lauf aus 09: „bleibt nach Neustart“, „ändert offene Fenster ohne Neustart“, „laufende Aufzeichnung bleibt markiert“ (letzteres ist im Unit-Test von `menuTemplate` mit `recording: true` geprüft) und „e2e mit `MINIMAP_LANGUAGE=de` unverändert grün“.
- Nachtrag 4. Dezember 2026: e2e unter Windows grün (59 Tests, nach dem Nachziehen von Windows-Terminal 07 bis 09), darunter „schaltet ohne Neustart auf Englisch und zurück“: offenes Umgebungs-Fenster folgt ohne Neuladen, die Startseite öffnet danach gleich auf Englisch. Die Aufzeichnung: Unit-Test `menuTemplate` mit `recording: true`; `changeDiagnostics` holt die Einträge nach dem Warten neu, falls das Menü inzwischen neu gebaut wurde.
- **Offen:** „Wahl bleibt nach Neustart“ ist nicht geprüft. Gespeichert wird sie in `userData/settings.json`; einen Test mit Neustart der App gibt es nicht, und von Hand ist es nicht ausprobiert.
- ADR ist Nummer 0005 (`docs/adr/0005-eigener-katalog-statt-vue-i18n.md`): 0003 und 0004 kamen inzwischen mit Windows-Terminal 09.
- Nachtrag 4. Dezember 2026 (Feinschliff 21): „Wahl bleibt nach Neustart“ geprüft. E2E-Stufe `sprache` läuft ohne `MINIMAP_LANGUAGE`: Menü → English, `settings.json` hat `language: "en"`, die App startet mit demselben Profil neu und zeigt „Home“ mit `lang="en"`. Unit-Tests in `src/main/language.test.ts` (merken, wieder lesen, unlesbare Datei → `system`). Damit sind alle Kriterien belegt.
