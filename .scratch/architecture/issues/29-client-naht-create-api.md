---
stage: verify
---
# 29: Client-Naht `createApi(transport)`

**Früher:** `technik/63`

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
- Typisierte Fehler werden hier nicht gebaut: `contextBridge` kopiert Fehler und verwirft die Klasse (Ticket 30).

## Dateien

- `src/shared/contract/client.ts` (neu), `src/shared/contract/index.ts`
- `src/preload/index.ts`, `contract.ts`, `by-session.ts`, `leave.ts` und ihre Tests
- `tests/unit/fake-api.ts` nur, wenn nötig

## Risiken

- Valibot im Preload-Bundle (`electron.vite.config.ts`): Größe und Startzeit des Preloads vorher und nachher unter „Comments“.
- Reihenfolge der Listener. E2E beobachten: Terminal-Ausgabe, Verlassen mit ungespeicherten Änderungen, Beenden.

## Abnahmekriterien

- [x] Test: 30 Abonnenten eines Kanals führen zu genau einem `transport.on`.
- [x] Test: Abmelden während der Verteilung ist sicher; ein Abonnent, der wirft, hält die anderen nicht auf.
- [x] Test: `invoke` und `send` geben den Kanal und genau ein Argument weiter.
- [x] Die Typtests zu `ApiOf` laufen unverändert.
- [x] `src/shared` importiert kein `electron` (Grenzen bleiben grün).
- [x] `npm run check` grün.

## Comments

- Umgesetzt (2026-12-08): `createApi(transport)`, `eventHub` und `apiOf` in `src/shared/contract/client.ts`; `by-session.ts`, `leave.ts` mit Tests nach `src/shared/contract/`. Sie hängen jetzt an der Verteilung des Clients (`Listen`), nicht mehr an `ipcRenderer`. Das Preload baut nur `electronTransport` und `pathOfFile` und stellt wie bisher das typisierte Objekt bereit, kein allgemeines `invoke`. Die Oberfläche (`window.minimap`, `src/renderer/src/app/api.ts`, `tests/unit/fake-api.ts`) bleibt unverändert.
- Der Auftrag an die Umsetzung sprach davon, dass die Oberfläche `createApi` selbst aufruft. Umgesetzt ist der Entwurf dieses Tickets: `createApi` läuft im Preload, weil die Oberfläche sonst ein allgemeines `invoke` bekäme. Für einen Wechsel des Transports ändert das nichts: `createApi` liegt in `src/shared`.
- Verhalten, das sich ändert: (1) Anfragen und Nachrichten geben genau ein Argument weiter, ohne Eingabe `undefined` statt keines. Der Router nimmt beides an; zusätzliche Argumente kommen gar nicht mehr an (bisher lehnte der Router sie ab), die typisierte API kennt aber keine. (2) Ein Abonnent, der wirft, hält die anderen nicht mehr auf; der Fehler wird in einem Microtask neu geworfen und landet so wie bisher als ungefangener Fehler im Fenster. (3) Je Ereigniskanal gibt es genau einen Listener an `ipcRenderer`; abgemeldet wird nur noch in der lokalen Menge.
- Grenze: Der Listener am Transport wird beim ersten Abonnenten eines Kanals angemeldet (so der Entwurf). Unter einem asynchronen Transport (Tauri `listen()`) ist damit jedes weitere Abonnement sofort gültig, das allererste je Kanal aber erst, wenn der Transport registriert hat. Das muss der künftige Tauri-Transport abdecken (etwa alle Kanäle beim Start anmelden).
- Preload-Bundle (`out/preload/index.cjs`, `electron-vite build`): vorher 66 965 Byte, nachher 68 091 Byte. Valibot war schon vorher im Bundle (der Vertrag wurde schon importiert). Startzeit nicht gemessen (kein Start der App in dieser Umgebung).
- Außerhalb der genannten Dateien: `tests/lint/grenzen.test.ts` prüft jetzt `src/preload/index.ts` statt der verschobenen `src/preload/contract.ts`; in `tests/unit/fake-api.ts` nur der Verweis im Kommentar.
- Nicht geprüft (E2E nicht gelaufen): Terminal-Ausgabe beim Anhängen, Verlassen mit ungespeicherten Änderungen, Beenden, Canvas `show` → `watchFiles`, `explorer.showFolders`, Seitenleistenbreite.
