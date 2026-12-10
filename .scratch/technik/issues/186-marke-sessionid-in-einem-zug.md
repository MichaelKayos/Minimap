---
stage: verify
---
# 186: Marke `SessionId` in einem Zug

**What to build:** Die ID einer Session ist überall eine Marke `SessionId`, erzeugt über ein Schema; Sessions, Terminal und Board stellen gemeinsam in einem Paket um.

**Type:** task

**Blocked by:** [technik/187](187-marken-nur-an-den-raendern.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 6.2, Größe L, Modell `opus`.

## Entwurf

Bezug: Entscheidung 4 im Gespräch nach Welle 5 (`SessionId` als eigenes Paket, alles auf einmal); Kriterium 2 aus [technik/185](185-marken-fuer-ids-und-pfade.md) zieht hierher, samt Vorschlag dort (Comments).

**Heute** (gezählt auf `4a1d3d96`): `sessionId: string` steht 255-mal in 67 Dateien unter `src`. `SessionId` gibt es nur als Typ (`src/shared/claude/claude-cli.ts:13`), erzeugt mit `as` in `parseAgents` (Z. 82). `Session.id` ist `string` (`src/shared/session.ts:81`), das Schema `sessionId` im Vertrag ein einfacher String (`src/shared/contract/values.ts:26`). Ein Versuch in technik/185 ergab mit `Session.id` und dem Schema als Marke sofort 49 Typfehler im Hauptprozess und 118 in der Oberfläche: Sessions, Terminal und Board teilen die ID, ein Bereich allein geht nur mit Umwandlungen an seinen Grenzen.

**Was:**
- `SessionId` entsteht über ein Schema mit `v.brand('SessionId')` und eine erzeugende Funktion daneben (etwa `sessionIdFrom`, wie `attachIdFrom`); das `as` in `parseAgents` weicht ihr.
- `Session.id`, `sessionId` im Vertrag und die drei Bereiche Sessions, Terminal und Board stellen in einem Zug um, nach der Regel aus technik/187: Die Marke entsteht beim Lesen gespeicherter oder fremder Daten und an den Ports, nicht mitten im Hauptprozess.
- Für Tests ein Helfer unter `tests/fakes/`, der die ID über das Schema erzeugt statt mit `as`.
- `docs/architecture.md` (Abschnitt „Was wohin gehört“, Punkt „Pfade und IDs als Marken“) sagt danach, dass die Sessions ihre ID als Marke führen.

## Abnahmekriterien

- [x] `sessionId: string` kommt in `src` nicht mehr vor (heute 255 Stellen in 67 Dateien), außer an den Stellen, die eine Marke erzeugen.
- [x] Kein `as SessionId` in `src` außer in der erzeugenden Funktion; Tests erzeugen die ID über den Helfer unter `tests/fakes/`.
- [x] `npm run typecheck` grün, und eine Probe zeigt: Ein beliebiger `string` als `sessionId` an einem Port oder im Store scheitert beim Übersetzen.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
- 2026-12-10, Umsetzung (Paket 6.2, Branch `pol/technik-186`), Kriterien nicht abgehakt:
  - **Änderung:** `sessionIdSchema` (`v.brand('SessionId')`, nicht leer, höchstens 200 Zeichen), Typ `SessionId` und `sessionIdFrom` (prüft mit `v.safeParse`, sonst `undefined`, ohne `as`) in `src/shared/brands.ts`; der alte Typ in `claude-cli.ts` ist weg. `sessionId` im Vertrag ist das Schema selbst, damit tragen `Session.id`, `replaces`, `startedFrom`, `Ticket.sessions`, `Feature.sessions` und alle Ereignisse und Antworten die Marke. Sessions, Terminal (Lebenslauf, Zugriff, Store, Pane) und Board stellen zugleich um. Ränder, an denen die Marke aus Text entsteht: `claude agents` (`claude-cli.ts`), `continuedInSessionId` (`transcript-lines.ts`), Transkriptdateien, SDK-Liste, Jobs und `startedFrom` der Desktop-App (Adapter unter `src/main/adapters/claude-data/`), die gemerkten Paare in `src/main/sessions/started-from.ts`, `sessions:` im Frontmatter (`sessionIdsIn` in `src/shared/workflow/model.ts`), das gemerkte Layout (`storedLayout` liest jetzt mit `safeParse`). Test-Helfer `sid`/`sids` in `tests/fakes/session-id.ts` (über `v.parse` mit dem Schema), `tests/unit/builders.ts` nimmt weiter Text und markiert ihn damit. `docs/architecture.md`, Punkt „Pfade und IDs als Marken“, beschreibt den neuen Stand.
  - **Zahlen:** `sessionId: string` in `src` vorher 257 Stellen in 67 Dateien (gezählt auf `feature/fundament`, `eee0994c`; das Ticket nannte 255 auf `4a1d3d96`), nachher 1 in 1 Datei: `ListedSession` in `src/main/adapters/claude-data/index.ts`, der Rand, an dem die SDK-Liste markiert wird. `as SessionId` in `src`: vorher 1 (`parseAgents`), nachher 0, auch in `tests` 0. `max-lines`: vorher 14 der geänderten Dateien über der Grenze, nachher 13 (`new-session.test.ts` fiel darunter); keine dieser Dateien wuchs (gemessen mit ESLint auf `HEAD` und im Arbeitsbaum, z. B. `SessionTile.vue` 456/456, `stores/terminals.ts` 449/448, `terminal-lifecycle.ts` 415/411, `workflow.test.ts` 1200/1196); `session-access.ts` blieb unter 400 (397).
  - **Lint-Regel:** `sessionIdFrom` kommt nicht in `brandFromString`. Die Zeile fängt Umwandlungen ohne Prüfung (`entryPath`, `absolutePath` sind Casts mit Form-Check); `sessionIdFrom` prüft mit dem Schema und liefert bei ungültigem Text `undefined`, genau wie ein `v.safeParse` an derselben Stelle, und Schemas brauchen dort keinen Eintrag. Alle acht Aufrufe stehen heute an Rändern (Liste oben); `docs/architecture.md` nennt sie.
  - **Kriterium 1:** erfüllt bis auf den Rand oben (`grep -rn "sessionId: string" src` → 1 Treffer, `ListedSession`).
  - **Kriterium 2:** erfüllt; `grep -rn "as SessionId" src tests` → 0. Tests markieren über `sid`/`sids`.
  - **Kriterium 3:** `npm run typecheck` grün. Probe (danach gelöscht): `const text: string = 'beliebig'`; `port.summaryOf(text)` an `TranscriptIndex` (`src/main/ports/claude-data.ts`), `{ type: 'close', sessionId: text }` als `LifecycleEvent` und `useTerminalsStore().show(text)` scheitern jeweils mit `TS2345`/`TS2322: Type 'string' is not assignable to type 'string & Brand<"SessionId">'`.
  - **Geprüft:** `npm run typecheck`, `oxlint`, ESLint auf allen geänderten Dateien (nur `max-lines` wie oben), `npx vitest run --project node --changed feature/fundament` (138 Dateien, 1844 grün, 13 übersprungen nach Plattform), `--project dom --project ssr --changed feature/fundament` (290 Dateien, 3076 grün), `--project lint` (26 Dateien, 295 grün), `npm run quality:change -- --base feature/fundament` (keine neue Meldung, nichts schlechter als die Basis; Grenzen sauber). **Nicht geprüft:** `npm run check`, voller `npm test` (Coverage), E2E, Stryker.
  - **Abweichungen und offene Punkte:**
    - Die Anfragen im Vertrag sind mit `InferInput` getippt: Die Oberfläche kann `api.*` weiter einen einfachen `string` als `sessionId` geben, das Schema prüft ihn erst im Hauptprozess. Stores, Ports und Lebenslauf sind streng. Soll die Eingabeseite auch die Marke verlangen, braucht `define.ts` einen eigenen Schritt.
    - `sessions:` im Frontmatter: leere oder über 200 Zeichen lange Einträge fallen beim Lesen weg (vorher als Text übernommen); doppelte fallen weg wie zuvor.
    - Die startende Kachel hat keine ID: `TileSession` (`id: SessionId | ''`) mit `hasId` und `isSettled` in `src/renderer/src/sessions/raster-tiles.ts`. Die Go-Befehle der Übersicht sehen die startende Kachel nicht mehr (sie hatte ohnehin keine Session).
    - `Attached` (Terminal-Lebenslauf) und `Resume` (Session-Zugriff) tragen ihre `sessionId` zusätzlich im Wert, weil `Object.keys` nur `string` liefert.
    - `StoredLayout` und Verwandte sind generisch über die ID (`StoredLayout<string>` als Eingabe des Schemas).
    - Die Warteschlange beim Anhängen (`attach-queue.ts`) hält Schlüssel aus `turnKey`, keine Session-IDs; ihr Parameter heißt jetzt `key`.
    - `canOpen` nimmt nur noch `Pick<Session, 'location'>`.
    - Einige Tests sind kompakter gesetzt (Objekte auf einer Zeile, zwei `beforeEach` zusammengelegt), damit keine Datei über `max-lines` wächst.
- 2026-12-10, Entscheidung Koordinator (Welle 6): Dass Anfragen über den Vertrag (`InferInput`) auf der Seite der Oberfläche noch einen einfachen `string` als `sessionId` annehmen, bleibt so. Die Grenze IPC ist ein Rand: Der Hauptprozess prüft dort mit dem Schema. Die Oberfläche bekommt ihre IDs ohnehin markiert aus den Antworten; eine strenge Eingabeseite in `define.ts` lohnt den eigenen Schritt nicht.
- 2026-12-10, Abschluss Welle 6 (Koordinator): `npm run check` grün auf `a0e3dbe7` (6305 Tests bestanden, 3 erwartet gescheitert: die Windows-Lücken aus terminal/55, 19 übersprungen); `npm run test:e2e` grün auf `f4d0306e` (Stufe fake 143 bestanden, 7 übersprungen; Stufe real 3 bestanden, 1 übersprungen); `quality:change` gegen PR 20 ohne neuen Befund; Standards- und Spec-Review durch, Befunde behoben (`pol/review-6`); CI auf PR 20 grün (Stand `7d9a0ed8`, [Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48577649182), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48577648797), Windows und macOS). Kriterium 1 erfüllt: der eine Rest (`ListedSession` in `src/main/adapters/claude-data/index.ts`) ist ein Rand, an dem die Marke entsteht. Kriterien 2 und 3 wie oben belegt. Alle Kriterien abgehakt, in die Prüfspalte.
