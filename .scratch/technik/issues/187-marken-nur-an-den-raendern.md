# 187: Marken für Pfade nur an den Rändern

**What to build:** `entryPath()` und `absolutePath()` werden nur beim Lesen gespeicherter oder fremder Daten (Valibot-Schemas) und in Adaptern bzw. an Ports aufgerufen; eine Zeile in `allowedCalls` begrenzt die Aufrufe auf diese Orte.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 6.7, Größe M, Modell `opus`.

## Entwurf

Bezug: Entscheidung 13 im Gespräch nach Welle 5 (Marken nur an den Rändern, ohne Normalisieren); Spec-Review nach Welle 5 in [technik/185](185-marken-fuer-ids-und-pfade.md) (Comments).

**Heute** (auf `4a1d3d96`): 52 Aufrufe von `entryPath(` oder `absolutePath(` in 22 Dateien unter `src`, ohne `src/shared/brands.ts`. Beide Funktionen prüfen nichts (`brands.ts:25-32`). Bekannte Stellen mitten im Hauptprozess:
- `src/main/sessions/sessions.ts:189` (`info.cwd` aus dem Transkript) und `:262` (gespeicherte zuletzt geöffnete Umgebungen);
- `src/main/windows/layout-store.ts:109` (gespeicherte Anordnung);
- `src/main/setup/setup.ts:229` und `:367` (dazu `:118`, `:266`, `:371`, `:380`).

Die meisten übrigen Aufrufe setzen einen Eintrag aus einem schon vorhandenen zusammen, etwa `entryPath(feature.path, 'spec.md')` in `src/main/workflow/write-spec.ts:38` (je 5 in `write-spec.ts` und `write-feature.ts`, 4 in `workflow/read.ts`, 3 in `write-ticket.ts`). `feature.path` ist dort ein `string`.

**Was:**
- Die gespeicherten und fremden Daten an den genannten Stellen werden schon beim Lesen markiert: in den Schemas, mit denen sie gelesen werden (`v.brand` wie `entry` in `src/shared/contract/values.ts:79`), oder am Port, der sie liefert. Danach reicht der Hauptprozess den markierten Wert weiter.
- Eine Zeile in `allowedCalls` (`eslint.config.js`) erlaubt `entryPath(`/`absolutePath(` nur in `src/shared/brands.ts`, in Schemas für gespeicherte oder fremde Daten, in `src/main/adapters/**` und an den Rändern der Ports; ein Lint-Test unter `tests/lint/` belegt das.
- `AbsolutePath` normalisiert nichts; Vergleiche laufen über `containsPath`/`cwdMatches` (`src/shared/path-containment.ts:99`, `:115`). Das steht in `docs/architecture.md` beim Punkt „Pfade und IDs als Marken“.
- **Entschieden (Koordinator, 10.12.):** Markierte Felder im Modell des Boards (`Feature.path`, `Ticket.path` als `EntryPath`, gesetzt beim Lesen) und eine Form `childEntry(base: EntryPath, ...names: string[]): EntryPath`, die nur einen schon markierten Eintrag verlängert; ein Name mit `/`, `\\` oder `..` ist ein Fehler. `childEntry` ist überall erlaubt, `entryPath`/`absolutePath` aus einem `string` nur an den Rändern. Keine Ausnahme in der Regel.

## Abnahmekriterien

- [ ] `npm run lint` meldet `entryPath(`/`absolutePath(` außerhalb der erlaubten Orte (Lint-Test unter `tests/lint/` mit einem Fall mitten im Hauptprozess und einem im Adapter).
- [ ] An den fünf genannten Stellen (`sessions.ts` 2, `layout-store.ts` 1, `setup.ts` 2) entsteht die Marke beim Lesen oder am Port, nicht mehr dort; Zahl der Aufrufe vorher und nachher im Ticket.
- [ ] `docs/architecture.md` sagt, dass `AbsolutePath` nicht normalisiert und Vergleiche über `containsPath`/`cwdMatches` laufen.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
