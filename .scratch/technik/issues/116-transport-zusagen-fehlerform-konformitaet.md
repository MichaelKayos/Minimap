# 116: Transport: Zusagen festschreiben, eine Fehlerform, Konformitätssuite

**What to build:** `Transport` in `src/shared/contract/client.ts` ist der Form nach neutral, verlässt sich aber auf drei Dinge, die nur Electron liefert: sofortiges Anmelden, eine geordnete Leitung und die Form eines abgelehnten Aufrufs. Sie werden Teil der Schnittstelle und getestet.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.4. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- Anmelden: `on` wird erst beim ersten Abonnenten gerufen und gibt `void` zurück (`client.ts:27,64`). Der Kopfkommentar (`:6-8`) sagt, eine Anmeldung gelte sofort; mit einem asynchronen `listen()` stimmt das für den ersten Abonnenten je Kanal nicht. `createApi` meldet alle Ereigniskanäle beim Aufbau an (es kennt sie) und bietet `ready`; `invoke` und `send` warten darauf.
- Reihenfolge: Als Zusage am Typ festhalten: `send` bleibt untereinander und gegenüber `invoke` geordnet. Ein Transport, der das nicht von sich aus kann, reiht ein.
- Fehlerform: Der Electron-Transport im Preload entfernt den Vorsatz von Electron selbst. Der Router markiert auch gewöhnliche Fehler als `unexpected` (heute nur Ablehnungen und `Failed`, `router.ts:81-92`). Danach entfallen die Regex in `readable-error.ts:21` und die Suche nach `": minimap-failure:"` mitten im Text (`failure.ts:101`). `failure.ts:83` prüft, dass `kind` eine bekannte Art ist.
- Fehler eines Abonnenten: heute über `queueMicrotask` neu geworfen (`client.ts:47-55`), in der isolierten Welt des Preload; ob `report-error.ts:54` sie sieht, ist fraglich. Stattdessen ein ausdrücklicher `onListenerError`, den die Oberfläche setzt.
- Eine Konformitätssuite für `Transport` (anmelden vor der ersten Anfrage, Reihenfolge, Fehlerform, Abmelden), ausgeführt gegen den Fake-Transport und, in einem Unit-Test mit nachgebautem `ipcRenderer`, gegen den Electron-Transport.

## Abnahmekriterien

- [ ] Test: Ein Ereignis, das der Hauptprozess direkt nach der ersten Anfrage sendet, kommt bei einem Transport mit asynchronem Anmelden an.
- [ ] `readable-error.ts` enthält keine Regex für den Vorsatz von Electron; `remoteFailure` sucht nicht mehr im Text.
- [ ] Die Suite läuft gegen beide Transporte.
- [ ] Die Zusagen stehen am Typ `Transport`.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.4.
