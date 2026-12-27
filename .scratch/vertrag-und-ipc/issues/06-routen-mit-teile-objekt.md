# 06: Routen einheitlich mit einem Teile-Objekt anmelden

**What to build:** Jede Route nimmt ihre Teile als ein Objekt statt nach Position, `routeAll` verliert die toten `?.` an Pflichtfeldern, und `setupPolicy` zieht in die Funktion `providers`.

**Type:** task

**Status:** needs-triage

## Befund

- `src/main/ipc/plugins/inbox/index.ts:195-208` (bis PR #49 in `all.ts`): `routeInbox` mit 13 Argumenten nach Position; die Signatur `src/main/ipc/routes/inbox.ts:62-76` baut im Standardwert sogar einen Schreiber (`:70`).
- Ebenso nach Position: `routeNative` (`all.ts:289`), `routeProviders` (`all.ts:299`), `routeGit` (`all.ts:322`), `routeSearch` (`all.ts:364`), `routeRecent` (`all.ts:401`), dazu `routeCanvas` in der Kern-Erweiterung (`src/main/ipc/plugins/canvas/index.ts:32`). Andere Routen nehmen ein Objekt; wer eine Route erweitert, zählt Reihenfolgen.
- `all.ts:237`, `:239`, `:307`, `:398`, `:411`, `:417`: `list?.holdBackground`, `parts.policy?.…`, `list?.invalidateSessionMetadata`, `sessions?.resume`, obwohl `policy` (`:181`), `list` (`:184`) und `sessions` (`:125`) Pflicht sind. Der Typ und der Code widersprechen sich.
- `all.ts:216-225`: `setupPolicy` entscheidet über Vertrauen und Provider in der Sammlung der Routen.
- `all.ts:182`: Typ-Import `import('../../providers')` mitten in `RouteDependencies`.
- PR #49 (gemergt in 94b02eb4a) hat `all.ts` umgebaut (444 Zeilen, Kern-Erweiterungen unter `src/main/ipc/plugins/`), das aber nicht gelöst.

## Abnahmekriterien

- [ ] Keine Route in `routeAll` bekommt mehr als `router` und ein Objekt mit Teilen.
  - Prüfung: standard · Typprüfung grün, Aufrufe in all.ts lesen sich ohne Positionen · manual
- [ ] Keine `?.` an Pflichtfeldern von `RouteDependencies`; was wirklich fehlen kann, ist im Typ optional.
  - Prüfung: standard · Typ und Code stimmen überein · manual
- [ ] `setupPolicy` liegt in `src/main/providers/` mit eigenem Unit-Test.
  - Prüfung: standard · Test grün · manual
- [ ] Verhalten unverändert.
  - Prüfung: standard · tests/unit/main/ipc/routes bleibt grün · manual

## Comments

- 2026-12-18: PR #49 ist gemergt (94b02eb4a), Ticket kann beginnen. `routeInbox` und `routeCanvas` werden jetzt in Kern-Erweiterungen unter `src/main/ipc/plugins/` angemeldet, nicht in `routeAll`; das erste Kriterium sollte sie mit umfassen.
