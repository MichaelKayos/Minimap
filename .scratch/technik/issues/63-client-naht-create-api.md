# 63: Client-Naht `createApi(transport)`

**What to build:** `createApi(transport): MinimapApi` in `src/shared/contract/client.ts` baut die typisierte API aus einem schmalen `Transport`. Das Preload liefert nur noch den Electron-Transport. Jeder Ereigniskanal hat genau einen Listener am Transport, der synchron verteilt.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt A1, A2. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `interface Transport { invoke(channel, input): Promise<unknown>; send(channel, input): void; on(channel, listener: (value: unknown) => void): void; boot: { host; language } }`.
- `createApi` registriert je Ereigniskanal genau ein `transport.on`, beim ersten Abonnement. `on*` trägt den Abonnenten synchron in eine lokale Menge ein und gibt das Abmelden zurück. Damit hängt „erst abonnieren, dann anfragen“ nicht mehr daran, dass der Transport synchron registriert (unter Tauri ist `listen()` asynchron).
- `apiOf`, `bySession` und `leaveListener` ziehen aus `src/preload` nach `src/shared/contract/`, mit ihren Tests.
- `host` und `language` kommen aus `transport.boot` und bleiben in der Oberfläche synchron lesbar (22 Stellen lesen sie beim Laden).
- Das Preload baut `electronTransport` und stellt weiter das typisierte Objekt bereit, kein allgemeines `invoke`. `pathOfFile` bleibt als Sonderfall im Preload.
- Typisierte Fehler werden hier nicht gebaut: `contextBridge` kopiert Fehler und verwirft die Klasse (Ticket 64).

## Dateien

- `src/shared/contract/client.ts` (neu), `src/shared/contract/index.ts`
- `src/preload/index.ts`, `contract.ts`, `by-session.ts`, `leave.ts` und ihre Tests
- `tests/unit/fake-api.ts` nur, wenn nötig

## Risiken

- Valibot im Preload-Bundle (`electron.vite.config.ts`): Größe und Startzeit des Preloads vorher und nachher unter „Comments“.
- Reihenfolge der Listener. E2E beobachten: Terminal-Ausgabe, Verlassen mit ungespeicherten Änderungen, Beenden.

## Abnahmekriterien

- [ ] Test: 30 Abonnenten eines Kanals führen zu genau einem `transport.on`.
- [ ] Test: Abmelden während der Verteilung ist sicher; ein Abonnent, der wirft, hält die anderen nicht auf.
- [ ] Test: `invoke` und `send` geben den Kanal und genau ein Argument weiter.
- [ ] Die Typtests zu `ApiOf` laufen unverändert.
- [ ] `src/shared` importiert kein `electron` (Grenzen bleiben grün).
- [ ] `npm run check` grün.

## Comments
