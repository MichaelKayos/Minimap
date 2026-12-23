---
stage: verify
---
# 34: Aufräumen: eine Startfunktion, Gründe im Plan, Reichweite des Typenpakets

**What to build:** Den Rest aus Befund 7 beheben: `startMainPlugins` fällt weg, Architektur §4 nennt die Gründe des Abschaltens, die der Code hat, und das Typenpaket trägt nur Typen der API v1 weiter. Abgespalten aus [23](23-aufraeumen-nach-dem-review.md), Review der Erweiterungs-Architektur vom 18. Dezember 2026 (Befund 7).

**Type:** task

**Status:** ready-for-agent

Plan: [spec.md](../spec.md) (Q15, Q23, Q27), [Architektur](../specs/architektur.md) §4, `docs/breaking-changes.md` §Erweiterungs-API.

## Entscheidungen

Vom Nutzer am 2026-12-18 abgenommen. Befunde am Code tragen Pfad und Zeile.

1. **`startMainPlugins`** (`src/main/ipc/plugins/define.ts:210`) rufen nur Tests: `tests/unit/main/ipc/plugins/define.test.ts`, `probe.test.ts` und `uses.test.ts:6, 49, 60`. Die App startet über `switchMainPlugins` (`src/main/ipc/routes/all.ts:268`). Die Funktion fällt weg; die Tests nutzen den Schalter mit leerem `disabledPlugins`. Kommentare, die sie nennen (`define.ts:88`), zeigen danach auf `switchMainPlugins`.
2. **Gründe des Abschaltens:** Architektur §4 nennt `crashed`, `load-failed`, `needs-dependency`, `untrusted`, `incompatible-version`. Der Code hat `crashed`, `load-failed`, `incompatible-version`, `invalid-manifest`, `reserved-id`, `too-slow` (`src/shared/plugins/failure.ts:9-16`). „braucht X“ ist ein Zustand (`needs` in `src/shared/plugins/order.ts`), „nicht vertraut“ einer der Vertrauensfrage. Der Plan folgt dem Code. (Die Gründe stehen in `src/shared/plugins/failure.ts`, nicht in `src/shared/failure.ts`; das ist der `FailureKind` der Session-Aktionen.)
3. **Typenpaket:** `packages/extension-api/index.d.ts:13-17` importiert aus `../../src/shared/`. Das ist Absicht: `scaffold_extension` schreibt die Pfade auf `./types/shared/` um (`src/main/adapters/extension-tools/vendor.ts:37-38`). Das Problem ist die Reichweite. Die erzeugten Deklarationen (`packages/extension-api/types/shared/`, 29 Dateien) tragen Typen des Kerns weiter, die nicht zur API v1 gehören: `api.d.ts` holt `TicketChange` aus `workflow/model.d.ts` (mit `check-plan` und `evidence`), `contract/client.d.ts` holt `HostInfo` und `Language`. Dazu liegen dort Dateien, die von `index.d.ts` aus nicht erreichbar sind: `session.d.ts`, `commands.d.ts`, `git/*.d.ts` und `setup/model.d.ts` (Grep am 18. Dezember 2026). Die API bekommt eigene, schmale Typen an diesen Stellen, und der Erzeuger (`scripts/lib/extension-api-types.mjs`) schreibt nur, was `index.d.ts` erreicht.
4. Die Zuordnung der Teile nach `id` statt nach Index (drei Listen in gleicher Folge) ist nach [19](19-kern-erweiterungen-auf-api-v1-und-start-beim-ersten-gebrauch.md) gewandert: Mit dem Ende von `parts` entfällt sie dort vielleicht ganz.
5. **`TicketChange` der API v1:** **Entschieden (Nutzer, 2026-12-18):** schmal, Typ und Schema (Variante (a) im Plan, „Entschiedene Frage“), mit Eintrag in `docs/breaking-changes.md`.
   **Entschieden (Nutzer, 2026-12-18, nach der Umsetzung):** Ein `plan` an `addCriterion` wird still verworfen statt abgewiesen (ADR 0014: `v.object`, nie `strictObject`); `criterionPlan`, `linkSession` und `unlinkSession` weist der Vertrag ab.

## Abnahmekriterien

- [x] `startMainPlugins` ist entfernt; `define.test.ts`, `probe.test.ts` und `uses.test.ts` laufen über `switchMainPlugins`, nach der Testregel „In Testdateien, die es auf der Basis schon gibt, wird keine `expect(`-Zeile entfernt oder geändert; neue Fälle und Dateien liegen, wo `src/` sie spiegelt.“ Prüfweg: Grep nach `startMainPlugins` in `src/`, `tests/` und `docs/howto/` ohne Treffer (die alten Einträge in `docs/breaking-changes.md` bleiben); `git diff <base> -U0 --diff-filter=MD -- tests/unit/main/ipc/plugins/define.test.ts tests/unit/main/ipc/plugins/probe.test.ts tests/unit/main/ipc/plugins/uses.test.ts | grep -E '^-[^-].*\bexpect\('` ohne Treffer.
- [x] Architektur §4 nennt genau die Gründe aus `FAILURE_REASONS` und trennt sie von den Zuständen „braucht X“ und „nicht vertraut“. Prüfweg: einmaliger Grep nach `needs-dependency` und `untrusted` in `.scratch/erweiterungen/specs/architektur.md` ohne Treffer und nach jedem Wert aus `FAILURE_REASONS` mit Treffer; Ergebnis im Kommentar.
- [x] Unter `packages/extension-api/types/shared/` stehen nur Deklarationen, die `index.d.ts` erreicht und die die API v1 braucht. `session.d.ts`, `commands.d.ts`, `git/` und `setup/` fehlen; `TicketChange` und `HostInfo` sind schmale Typen der API oder Platzhalter (`unknown`). Prüfweg: `tests/lint/typenpaket.test.ts` bekommt eine Erlaubnisliste der Dateien und scheitert bei jeder weiteren.
- [x] `docs/breaking-changes.md` nennt die Änderungen am Typenpaket mit Datum und Weg für bestehende Erweiterungen (Q27). Prüfweg: Grep nach „erweiterungen/34“ in `docs/breaking-changes.md`.

## Plan

Stand 18. Dezember 2026, am Code geprüft. Kein „Blocked by“.

**Befund zum Typenpaket (ergänzt Entscheidung 3):** Der Erzeuger folgt den Importen des *echten* Katalogs `i18n/de/index` und ersetzt erst danach dessen Text durch den Platzhalter (`CATALOG_STUB`). Darum stehen `session.d.ts`, `commands.d.ts`, `failure.d.ts`, `git/*` und `setup/model.d.ts` im Paket, obwohl keine Datei des Pakets sie importiert. Der Weg in den Katalog geht über `file-problem.d.ts` (aus `workflow/model.d.ts`) und `contract/client.d.ts` → `i18n`. `client.d.ts` hängt nur an `Listen` (`contract/events/subscribe.ts:14`); daran hängen `HostInfo`, `Language` und der Platzhalter `contract/index.d.ts` (`MinimapApi`). `workflow/model.d.ts` hängt nur an `TicketChange` (`extension-api/api.ts:20`). Schneidet man beide Kanten, bleiben 12 statt 29 Dateien.

**Dateien**
- Geändert: `src/main/ipc/plugins/define.ts`: `startMainPlugins` und der Import `startOrder` fallen weg, die Kommentare in Z. 5 und 88 nennen `switchMainPlugins`.
- Geändert, nur Kommentare: `src/main/ipc/plugins/contributions.ts` (Z. 6) und `src/main/app/contribution-parts.ts` (Z. 4).
- Neu: `src/shared/contract/listen.ts` mit `export type Listen = …`, aus `client.ts` verschoben.
- Geändert: `src/shared/contract/client.ts` (importiert `Listen` aus `./listen`), `src/shared/contract/by-key.ts`, `src/shared/contract/leave.ts` und `src/shared/contract/events/subscribe.ts` (importieren aus `./listen` bzw. `../listen`).
- Geändert: `src/shared/extension-api/api.ts`: ein eigener, schmaler `export type TicketChange` (Entscheidung 5, Variante (a)); der Import aus `../workflow/model` fällt weg.
- Geändert: `src/shared/contract/extension-api.ts`: Das Schema `change` der Anfrage `write-ticket` wird ebenso schmal (`v.variant` aus denselben Teilen wie `ticketChange` in `contract/workflow.ts`, ohne Kopie; Entscheidung 5 (a)).
- Geändert: `scripts/lib/extension-api-types.mjs`: `CATALOG` und `CATALOG_STUB` fallen weg, weil nichts den Katalog mehr erreicht. `stubsFor` bleibt als Rückfall für Module ohne Deklaration. Kommentar oben: Der Erzeuger schreibt nur, was `index.d.ts` erreicht.
- Neu geschrieben: `packages/extension-api/types/shared/**`. Gelöscht werden 17 Dateien: `commands`, `contract/client`, `contract/index`, `failure`, `file-problem`, `git/*` (5), `host`, `i18n/index`, `i18n/de/index`, `session`, `setup/model` und `workflow/*` (3). Neu ist `contract/listen.d.ts`.
- Neu: `tests/support/switched-plugins.ts` (Testhelfer, siehe Schritt 1).
- Geändert: `tests/unit/main/ipc/plugins/define.test.ts`, `probe.test.ts`, `uses.test.ts`, `tests/lint/typenpaket.test.ts`.
- Doku: `.scratch/erweiterungen/specs/architektur.md` §4, `docs/breaking-changes.md`, `docs/erweiterungs-api.md`.

**Schritte**
1. **Testhelfer** `tests/support/switched-plugins.ts`: `startSwitched(list, router, parts: PartsOf<L>, log, options?: StartOptions): ReadonlyMap<string, { dispose(): void }>`.
   - Er legt Einstellungen wie in `switch.test.ts` an (`createSettings` mit `fakeAppData`, `disabledPlugins: []`) und ruft `switchMainPlugins(list, router, parts, log, { ...options, settings })`.
   - Er liefert je laufender Erweiterung einen Eintrag in der Folge der Liste. Laufend heißt: `switchedOrder(list.map(({ plugin }) => plugin), [...switched.failures().keys()])` meldet den Zustand `ready`. Das ist dieselbe reine Funktion, mit der der Schalter rechnet, ohne neue Fläche im Code der App.
   - `dispose()` eines Eintrags schaltet die Erweiterung über `disabledPlugins` ab, so wie die App es tut.
   - Generisch über `L`, damit `PartsOf<L>` am Aufruf geprüft bleibt.
   - Rückfall, falls die Ableitung hakt: `Switched` bekommt `running(): readonly string[]`.
2. **Tests umstellen** (Kriterium 1):
   - In `define.test.ts`, `probe.test.ts` und `uses.test.ts` wird `startMainPlugins(…)` zu `startSwitched(…)`. Typ-Annotationen von `scopes` dürfen sich ändern, `expect`-Zeilen nicht.
   - Die Zeilen unter `// @ts-expect-error` (`define.test.ts:104`, `probe.test.ts:108`) rufen `startSwitched` ohne fünftes Argument. So scheitert nur `prefix` bzw. `gauge`, nicht ein fehlendes `settings`; die Kommentarzeile selbst bleibt.
   - Testregel: „In Testdateien, die es auf der Basis schon gibt, wird keine `expect(`-Zeile entfernt oder geändert; neue Fälle und Dateien liegen, wo `src/` sie spiegelt.“ Prüfweg: `git diff <base> -U0 --diff-filter=MD -- tests/unit/main/ipc/plugins/define.test.ts tests/unit/main/ipc/plugins/probe.test.ts tests/unit/main/ipc/plugins/uses.test.ts | grep -E '^-[^-].*\bexpect\('` ohne Treffer.
3. **`startMainPlugins` entfernen** (Kriterium 1): in `define.ts` samt dem Import `startOrder`; Kommentare in `define.ts`, `contributions.ts` und `contribution-parts.ts` nennen `switchMainPlugins`. Danach der Grep nach `startMainPlugins` in `src/`, `tests/` und `docs/howto/`.
4. **`Listen` herauslösen** (Kriterium 3): `src/shared/contract/listen.ts` anlegen und die vier Importe umstellen. Kein Re-Export aus `client.ts` (fallow: doppelte Exporte).
5. **`TicketChange` der API** (Kriterium 3), schmal nach Entscheidung 5 (a):
   - In `api.ts` steht eine eigene Union mit `stage`, `criterion`, `addCriterion` (nur `label`), `removeCriterion`, `resolve`, `reopen`, `archive`, `restore`, `addReference`, `removeReference` und `status`, ohne Prüfpläne (`criterionPlan`, `plan`) und ohne `linkSession`/`unlinkSession`, mit `ManualStatus` als Literal-Union, ohne Import aus `workflow/`.
   - Das Schema von `extension-api.write-ticket` wird gleich schmal: Typ und Laufzeit sagen dasselbe. Eine Erweiterung, die `criterionPlan`, `plan` oder eine Session-Verknüpfung schickt, bekommt die Abweisung des Vertrags (ungültige Anfrage), nicht mehr eine Wirkung. Das ist ein Bruch und steht mit Weg in `docs/breaking-changes.md` (Doku).
   - `client.ts` reicht `change` an `area.writeTicket`. Das prüft ohne Cast, dass der schmale Typ in `TicketChange` des Boards passt. Dazu kommt in `client.test.ts` ein `expectTypeOf<ApiChange>().toExtend<BoardChange>()` als ausdrückliche Wache gegen Auseinanderlaufen.
6. **Erzeuger und Paket** (Kriterium 3):
   - `CATALOG*` aus `extension-api-types.mjs` entfernen.
   - Die Dateien neu schreiben mit `$env:MINIMAP_API_TYPES='write'; npx vitest run --project lint tests/lint/typenpaket.test.ts; Remove-Item Env:MINIMAP_API_TYPES` (Bash: `MINIMAP_API_TYPES=write npx vitest …`).
   - Erwartet sind genau diese 12 Dateien unter `shared/`: `brands`, `contract/define`, `contract/events/{define,extension,index,since,subscribe}`, `contract/extension-events`, `contract/listen`, `extension-api/{api,guards,own-contract}` (je `.d.ts`). Weicht das Ergebnis ab, die Kante suchen, nicht die Liste erweitern.
7. **Erlaubnisliste** (Kriterium 3): In `tests/lint/typenpaket.test.ts` kommt ein neuer Fall mit einer *wörtlichen* Liste `ALLOWED` der 12 Pfade. `expect([...types.keys()].sort()).toEqual(ALLOWED)` scheitert bei jeder weiteren Datei, und der Name des Falls sagt das. Die Liste wird nicht aus dem Erzeuger abgeleitet.
8. **Architektur §4** (Kriterium 2): Der Punkt „Fehler (Q23)“ nennt die Gründe aus `FAILURE_REASONS` (`src/shared/plugins/failure.ts`): `crashed`, `load-failed`, `incompatible-version`, `invalid-manifest`, `reserved-id` und `too-slow`, mit Verweis auf die Datei als Quelle. Ein eigener Satz trennt davon die Zustände „braucht X“ (`needs` in `src/shared/plugins/order.ts`, auch „aus“ und Kreis) und „nicht vertraut“ (Vertrauensfrage, Q7). Die Literale `needs-dependency` und `untrusted` kommen im Text nicht vor. „Vorschlag“ fällt weg. Den Grep-Nachweis unter `## Comments` eintragen.
9. **Doku** (Kriterium 4), siehe unten.

**Tests**
- `tests/unit/main/ipc/plugins/define.test.ts`, `probe.test.ts`, `uses.test.ts` (Projekt `node`): auf `startSwitched` umgestellt.
- `tests/support/switched-plugins.ts`: neuer Helfer, kein eigener Test. `switch.test.ts` deckt den Schalter ab.
- `tests/lint/typenpaket.test.ts` (Projekt `lint`): neuer Fall „nur die Deklarationen der Erlaubnisliste“.
- `tests/unit/shared/extension-api/client.test.ts` (Projekt `node`): Typwache für `TicketChange`, dazu ein Fall: `criterionPlan` an `write-ticket` wird abgewiesen (Schema schmal, Entscheidung 5 (a)).
- `tests/unit/main/ipc/routes/extension-api.test.ts`: bleibt (`resolve` gehört zu jeder Option).
- `tests/unit/main/adapters/extension-tools/vendor.test.ts`: bleibt; übersetzt das Gerüst mit dem neuen Paket.

**Prüfbefehle für den Umsetzer**
- `npx tsc --noEmit -p tsconfig.node.json`
- `npx vue-tsc --noEmit -p tsconfig.web.json` (bei Speichermangel `node --max-old-space-size=4096 node_modules/vue-tsc/bin/vue-tsc.js --noEmit -p tsconfig.web.json`)
- `npx tsc --noEmit -p tests/e2e/tsconfig.e2e.json`
- `npx tsc --noEmit -p tsconfig.scripts.json` (Erzeuger)
- `npx vitest run --project node tests/unit/main/ipc/plugins tests/unit/shared/extension-api tests/unit/main/ipc/routes/extension-api.test.ts tests/unit/main/adapters/extension-tools/vendor.test.ts tests/unit/shared/contract`
- `npx vitest run --project lint tests/lint/typenpaket.test.ts`
- Greps: `startMainPlugins` in `src tests docs/howto` (leer); `needs-dependency|untrusted` in `architektur.md` (leer); jeder Wert aus `FAILURE_REASONS` in `architektur.md` (Treffer); `git diff <base> -U0 --diff-filter=MD -- tests/unit/main/ipc/plugins/define.test.ts tests/unit/main/ipc/plugins/probe.test.ts tests/unit/main/ipc/plugins/uses.test.ts | grep -E '^-[^-].*\bexpect\('` ohne Treffer (Testregel).

**Doku**
- `docs/breaking-changes.md`, §Erweiterungs-API, neuer Absatz am Ende, Skizze: „**Typenpaket nur mit Typen der API v1; `startMainPlugins` entfällt** (erweiterungen/34, Stand <Datum>): `@minimap/extension-api` bringt unter `types/shared/` nur noch die Deklarationen mit, die `index.d.ts` erreicht (12 Dateien). Weg fallen `session`, `commands`, `failure`, `file-problem`, `host`, `i18n/`, `git/`, `setup/`, `workflow/` und `contract/client`; `Listen` steht jetzt in `contract/listen`. `tickets.writeTicket` nimmt als `change` den eigenen Typ `TicketChange` der API mit den Arten `stage`, `criterion`, `addCriterion`, `removeCriterion`, `resolve`, `reopen`, `archive`, `restore`, `addReference`, `removeReference` und `status`; `criterionPlan` und `plan` gehören nicht zur API v1. Für Kern-Erweiterungen: `startMainPlugins` ist entfernt, Haupt-Teile startet `switchMainPlugins`. Weg für bestehende Erweiterungen: Wer Typen aus `types/shared/…` direkt importierte, nimmt sie aus `@minimap/extension-api`; ein Gerüst holt das Paket mit `scaffold_extension` neu oder kopiert `packages/extension-api/`. Wer `criterionPlan`, `plan`, `linkSession` oder `unlinkSession` schrieb, bekommt jetzt die Abweisung der Anfrage; Prüfpläne bleiben Werkzeug der Prüfspalte, Verknüpfungen mit Sessions setzt das Board.“ Die alten Einträge zu `startMainPlugins` bleiben.
- `docs/erweiterungs-api.md` Z. 44 (`tickets`): die Arten von `change` nennen. Z. 172: nur `types/` mit den Typen der API v1; die Erlaubnisliste in `tests/lint/typenpaket.test.ts` wächst nur mit einem Eintrag in `breaking-changes.md`.
- `.scratch/erweiterungen/specs/architektur.md` §4: wie in Schritt 8.
- `docs/howto/neue-kern-erweiterung.md` und `GLOSSARY.md`: keine Änderung (kein Treffer für `startMainPlugins` oder die Gründe).

**Gemeinsame Dateien**
- `src/main/ipc/plugins/contributions.ts`: eine Kommentarzeile.
- Nicht angefasst: `routes/all.ts`, `compose.ts`, `plugin-slots.ts`, `corePlugins`, `mainPlugins`, `rendererPlugins`.
- Faktisch geteilt mit 19, 20 und 23–35:
  - `packages/extension-api/types/**` und `tests/lint/typenpaket.test.ts`: Jede Änderung an einem Typ der API schreibt die Dateien neu; deshalb am Ende neu erzeugen.
  - `src/shared/extension-api/api.ts`, `docs/breaking-changes.md`, `docs/erweiterungs-api.md`.
  - `src/main/ipc/plugins/define.ts`: 19 und 25 ändern den Haupt-Teil.
- 34 ist klein und landet früh (Stufe 8, vor 25, 37, 19 und 30). Spätere Tickets erweitern dann nur die Erlaubnisliste.
- Die Erlaubnisliste `ALLOWED` in `tests/lint/typenpaket.test.ts` ist das Muster für die Erlaubnisliste der Glieder von `core` in `tests/lint/core-glieder.test.ts` (19).

**Risiken**
- Ticket 25 bringt den Grund `name-conflict` nach `FAILURE_REASONS`; wer später landet, ergänzt §4. Ticket [37](37-schalter-mit-vorgabe-pluginswitches.md) ersetzt `disabledPlugins` durch `pluginSwitches`/`switchedOff`; dann passt sich nur der Testhelfer an (34 landet vorher und nutzt `disabledPlugins` zu Recht).
- Ein künftiger Import aus dem Katalog oder aus `workflow/` in eine Datei der API holt viele Dateien zurück. Die Erlaubnisliste fängt das ab; der Umsetzer schneidet dann die Kante.
- Es fällt mehr weg als Kriterium 3 nennt: auch `host`, `i18n`, `workflow/*`, `file-problem` und `failure`. `HostInfo` und `Language` werden kein Platzhalter, sie verschwinden ganz. Damit ist das Kriterium strenger erfüllt.

**Entschiedene Frage (Nutzer, 2026-12-18):**
1. **Umfang von `TicketChange` in der API v1.** Heute nimmt `writeTicket` jede Art des Boards, auch `criterionPlan` und `plan` (Prüfpläne mit `check-plan`/`evidence`) sowie `linkSession`/`unlinkSession` (Marke `SessionId`). **Entschieden (Nutzer, 2026-12-18):** (a) ein schmaler Typ mit `stage`, `criterion`, `addCriterion` (nur `label`), `removeCriterion`, `resolve`, `reopen`, `archive`, `restore`, `addReference`, `removeReference` und `status`, ohne Prüfpläne und ohne Session-Verknüpfung. Das Schema von `extension-api.write-ticket` wird ebenso schmal (`v.variant` aus denselben Teilen wie `ticketChange` in `contract/workflow.ts`, ohne Kopie); Typ und Laufzeit sagen dasselbe. Das ist ein Bruch mit Eintrag und Weg in `docs/breaking-changes.md` (Kriterium 4). Begründung: Eine Erweiterung kann über `sessions.start` keine Session-ID erfahren, die Verknüpfung nützt ihr also nicht; Prüfpläne sind Werkzeug der Prüfspalte, nicht der API (Q21). Verworfen: (b) schmaler Typ, breite Laufzeit; (c) `unknown`.

## Comments

2026-12-18: Review der Pläne eingearbeitet (Entscheidungen des Nutzers, siehe spec.md Nachtrag). `TicketChange` schmal (a) mit Eintrag in `breaking-changes.md`; Testregel statt `git diff -G expect`; `disabledPlugins` ersetzt 37, nicht 32.

2026-12-18 (Umsetzung, Branch `erweiterungen/34-aufraeumen`): Umgesetzt nach Plan, Schritte 1–9.
- Kriterium 1: `startMainPlugins` und der Import `startOrder` aus `define.ts` entfernt; Tests über `startSwitched` (`tests/support/switched-plugins.ts`, rechnet „laufend“ mit `switchedOrder`). Grep `startMainPlugins` in `src tests docs/howto`: kein Treffer. Testregel-Diff gegen `685435b00`: kein entferntes `expect(`.
- Kriterium 2: Grep in `architektur.md`: `needs-dependency|untrusted` 0 Treffer; `crashed`, `load-failed`, `incompatible-version`, `invalid-manifest`, `reserved-id`, `too-slow` je 1 Treffer.
- Kriterium 3: Unter `types/shared/` genau die 12 Dateien des Plans; Erlaubnisliste `ALLOWED` in `tests/lint/typenpaket.test.ts`.
- Kriterium 4: Absatz „erweiterungen/34“ in `docs/breaking-changes.md`; `docs/erweiterungs-api.md` Z. 44 und 172 angepasst.
- Abweichungen: `TicketChange` der API ohne `readonly` (`schemaOf` sieht `readonly` als Unterschied). Das schmale Schema `extensionTicketChange` steht in `contract/workflow.ts` neben `ticketChange` (gemeinsame Arme `sharedChanges`), `contract/extension-api.ts` prüft es mit `schemaOf<TicketChange>`. Ein `plan` an `addCriterion` wird nicht abgewiesen, sondern fällt weg (Vertrag nimmt `v.object`, nie `strictObject`, `src/shared/contract/CLAUDE.md`, ADR 0014); Test und `breaking-changes.md` sagen das so. `by-key.test.ts` und `leave.test.ts` importieren `Listen` aus `contract/listen`.
- `tsconfig.web.json` schließt `tests/support/switched-plugins.ts` aus (wie `extension-tools-server.ts`): Der Helfer importiert `src/main`.
- Prüfungen: `tsc` node, scripts, e2e und `vue-tsc` web grün; Vitest `node` für `tests/unit/main/ipc/plugins`, `shared/contract`, `shared/extension-api/client`, `routes/extension-api`, `routes/workflow`, `contract-clients`, `vendor`, `packages/extension-api` grün; Lint `typenpaket.test.ts` grün; oxlint auf geänderten Dateien ohne Befund. Nicht gelaufen: `npm run check`, `quality:change`, E2E, ESLint-`max-lines` (siehe Rückmeldung).

2026-12-21 (Abhaken auf `fa5c27469`, CI-Lauf 50871030690 (Versuch 2, Teil 3/3 nach Zeitüberschreitung in `native-office.test.ts` wiederholt und grün; „CI grün“ grün)): alle vier Kriterien abgehakt, Ticket in die Prüfspalte.
- 1: Grep `startMainPlugins` in `src/`, `tests/`, `docs/howto/` ohne Treffer. Der Commit von 34 (`10b57da14`) entfernt in `define.test.ts`, `probe.test.ts`, `uses.test.ts` keine `expect(`-Zeile; gegen die Merge-Base mit `main` fehlen sechs `expect(`-Zeilen in `define.test.ts`, die kommen aus 19 und 26 (Form von `contributes`, `agentDelivery`), nicht aus 34. Für den Review vermerkt.
- 2: `architektur.md`: `needs-dependency`/`untrusted` 0 Treffer; `crashed`, `load-failed`, `incompatible-version`, `invalid-manifest`, `reserved-id`, `too-slow`, `name-conflict` je 1 Treffer.
- 3: `tests/lint/typenpaket.test.ts` mit `ALLOWED` (15 Dateien, ohne `session.d.ts`, `commands.d.ts`, `git/`, `setup/`; `TicketChange` schmal, `HostInfo` nicht im Paket).
- 4: „erweiterungen/34“ in `docs/breaking-changes.md`.
