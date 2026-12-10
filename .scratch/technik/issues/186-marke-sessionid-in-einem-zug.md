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

- [ ] `sessionId: string` kommt in `src` nicht mehr vor (heute 255 Stellen in 67 Dateien), außer an den Stellen, die eine Marke erzeugen.
- [ ] Kein `as SessionId` in `src` außer in der erzeugenden Funktion; Tests erzeugen die ID über den Helfer unter `tests/fakes/`.
- [ ] `npm run typecheck` grün, und eine Probe zeigt: Ein beliebiger `string` als `sessionId` an einem Port oder im Store scheitert beim Übersetzen.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
