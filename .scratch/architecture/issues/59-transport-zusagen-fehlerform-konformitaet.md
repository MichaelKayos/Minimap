---
stage: verify
---

# 59: Transport: Zusagen festschreiben, eine Fehlerform, Konformitätssuite

**Früher:** `technik/116`

**What to build:** `Transport` in `src/shared/contract/client.ts` ist der Form nach neutral, verlässt sich aber auf drei Dinge, die nur Electron liefert: sofortiges Anmelden, eine geordnete Leitung und die Form eines abgelehnten Aufrufs. Sie werden Teil der Schnittstelle und getestet.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.4. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- Anmelden: `on` wird erst beim ersten Abonnenten gerufen und gibt `void` zurück (`client.ts:27,64`). Der Kopfkommentar (`:6-8`) sagt, eine Anmeldung gelte sofort; mit einem asynchronen `listen()` stimmt das für den ersten Abonnenten je Kanal nicht. `createApi` meldet alle Ereigniskanäle beim Aufbau an (es kennt sie) und bietet `ready`; `invoke` und `send` warten darauf.
- Reihenfolge: Als Zusage am Typ festhalten: `send` bleibt untereinander und gegenüber `invoke` geordnet. Ein Transport, der das nicht von sich aus kann, reiht ein.
- Fehlerform: Der Electron-Transport im Preload entfernt den Vorsatz von Electron selbst. Der Router markiert auch gewöhnliche Fehler als `unexpected` (heute nur Ablehnungen und `Failed`, `router.ts:81-92`). Danach entfallen die Regex in `readable-error.ts:21` und die Suche nach `": minimap-failure:"` mitten im Text (`failure.ts:101`). `failure.ts:83` prüft, dass `kind` eine bekannte Art ist.
- Fehler eines Abonnenten: heute über `queueMicrotask` neu geworfen (`client.ts:47-55`), in der isolierten Welt des Preload; ob `report-error.ts:54` sie sieht, ist fraglich. Stattdessen ein ausdrücklicher `onListenerError`, den die Oberfläche setzt.
- Eine Konformitätssuite für `Transport` (anmelden vor der ersten Anfrage, Reihenfolge, Fehlerform, Abmelden), ausgeführt gegen den Fake-Transport und, in einem Unit-Test mit nachgebautem `ipcRenderer`, gegen den Electron-Transport.

## Abnahmekriterien

- [x] Test: Ein Ereignis, das der Hauptprozess direkt nach der ersten Anfrage sendet, kommt bei einem Transport mit asynchronem Anmelden an.
- [x] `readable-error.ts` enthält keine Regex für den Vorsatz von Electron; `remoteFailure` sucht nicht mehr im Text.
- [x] Die Suite läuft gegen beide Transporte.
- [x] Die Zusagen stehen am Typ `Transport`.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.4.
- 2026-12-09, umgesetzt:
  - `src/shared/contract/client.ts`: Die drei Zusagen (Anmelden, Reihenfolge, Fehlerform) stehen im Kommentar am Typ `Transport`; `on` darf `void | Promise<void>` zurückgeben. `eventHub` ist durch `connect(transport, kanäle)` ersetzt: meldet jeden Ereigniskanal beim Aufbau an (aus dem Vertrag plus `leaveRequested`, `terminalData`, `terminalReadScreen`), hält Anfragen und Nachrichten in einer Schlange, bis alle Anmeldungen gelten, und leert sie in einem Zug (Reihenfolge bleibt). Meldet der Transport synchron an (Electron), gibt es keine Schlange; dort ändert sich nichts am Zeitverhalten. `listen` auf einen nicht angemeldeten Kanal wirft.
  - `ready()` und `onListenerError(handler)` stehen in `MinimapApi` (`src/shared/contract/index.ts`), als Funktionen, weil `contextBridge` ein `Promise` in einem Objekt verwirft. `src/renderer/src/main.ts` setzt `onListenerError` auf `reportError`. Ohne Angabe geht der Fehler in die Konsole des Preload-Skripts; eine gescheiterte Anmeldung geht ebenfalls an `onListenerError`, und die Schlange wird trotzdem geleert.
  - Electron-Transport aus `src/preload/index.ts` nach `src/preload/electron-transport.ts` (`electronTransport(ipc, boot)`), damit der Unit-Test ihn mit nachgebautem `ipcRenderer` prüfen kann. Er nimmt „Error invoking remote method '<kanal>': “ (mit dem bekannten Kanal, ohne Regex) und „Error: “ weg. Ein Fehler von Electron selbst ohne Markierung (etwa „No handler registered“) kommt als markierter `unexpected`.
  - `src/shared/failure.ts`: `ipcError` markiert jetzt jeden Fehler (ohne Art als `unexpected`) und gibt `Error` zurück; `readFailure` ist in `remoteFailure` aufgegangen, das nur noch am Anfang sucht und nur bekannte Arten annimmt (`failureKinds`, `Record<FailureKind, true>`). Der Router ruft in beiden Fällen `ipcError(error)`.
  - `src/renderer/src/readable-error.ts`: beide Regex entfernt (auch `ERROR_TYPE` für „Error: “, das ebenfalls vom Vorsatz kam). Abweichung: Auch ein Fehler mit Art läuft jetzt durch die Kürzung auf die erste Zeile mit „Details“, weil gewöhnliche Fehler aus dem Hauptprozess nun als `unexpected` ankommen und sonst ungekürzt stünden. Ein solcher Fehler hat in `ReadableError` jetzt `kind: 'unexpected'` statt keiner Art.
  - Suite: `tests/unit/shared/contract/transport-conformance.ts` (Anmelden vor der Antwort, Ereignis direkt nach der ersten Anfrage über `connect`, Reihenfolge, Fehlerform, Abmelden). Läuft gegen den Fake-Transport synchron und mit asynchronem Anmelden (`tests/unit/shared/contract/transport.test.ts`) und gegen den Electron-Transport mit nachgebautem `ipcRenderer` (`tests/unit/preload/electron-transport.test.ts`). Abmelden prüft die Suite über `connect`, weil `Transport` kein Abmelden hat. `tests/support/fake-transport.ts` hat dafür `asyncListen` und lehnt markiert ab wie hinter dem Router. Der Test zum ersten Kriterium steht zusätzlich in `client.test.ts` über `createApi`; ohne die Schlange scheitern er und zwei weitere (geprüft).
  - `npm run check` (mit `VITEST_MAX_WORKERS=1`) grün, auch nach dem Rebase auf feature/fundament (06e32da): 427 Testdateien, 4624 Tests bestanden, 15 übersprungen. Der erste Lauf scheiterte an fallow dead-code („Unused type exports: src/shared/contract/client.ts :57 Connection“); `Connection` ist nicht mehr exportiert. `npm run quality:change -- --base feature/fundament`: „No issues in 18 changed files“ (nach dem Rebase), dead code 0, complexity 0, duplication 0.
  - Nicht geprüft: das echte Electron (Kopien über `contextBridge` von `ready`, `onListenerError` und Fehlern eines Abonnenten in der Hauptwelt), E2E und gestartete App; nur Linux. Ob Electron den Fehlertext genau als `String(error)` schickt, ist im Test nachgebaut, nicht gemessen.
  - Für 67 und architecture/60: `eventHub` gibt es nicht mehr, `apiOf` nimmt statt des Transports `Pick<Transport, 'invoke' | 'send'>`; der Fake-Transport muss die Suite weiter bestehen.
- 2026-12-09, Review: Alle Kriterien selbst geprüft. Die genannten Unit-Tests (27 Dateien, 162 Tests) grün; `npm run check` und E2E (auch die Stufe `real` mit dem echten Electron-Transport) am Wellenende 5b1443a grün, laut Koordinator. Die Suite läuft gegen den Fake-Transport (synchron und asynchron angemeldet) und gegen den Electron-Transport mit nachgebautem `ipcRenderer`. Mutationen, jeweils von Tests gefangen und zurückgenommen: `remoteFailure` sucht die Markierung mitten im Text (1 Test rot), keine Schlange vor `ready` (3 rot), der Electron-Transport lässt seinen Vorsatz stehen (2 rot), unbekannte Art angenommen (1 rot), Fehler eines Abonnenten still verschluckt (2 rot). Keine neuen eslint-disable, fallow-ignore oder Unterdrückungen, keine Änderungen außerhalb des Tickets. Hinweis, kein Mangel: Erfüllt sich das `Promise` einer Anmeldung nie, warten Anfragen ohne Zeitlimit. Eine Ablehnung ist abgedeckt (geht an `onListenerError`, die Schlange wird trotzdem geleert), und Electron meldet synchron an, ganz ohne Schlange. Ein Zeitlimit wäre erst für einen asynchronen Transport (Tauri) ein Thema.
