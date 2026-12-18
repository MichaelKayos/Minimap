# 114: Router über Rahmen, mit Konformitätssuite der Serverseite

**Früher:** `architecture/114`

**What to build:** Legt die Rahmen `hello`/`welcome`/`req`/`res`/`err`/`msg`/`evt` als Schemas in `src/shared/contract/frames.ts` fest und gibt dem Router eine zweite Naht `ConnectionIpc`, über die ein Adapter Verbindungen mit einem geordneten Strom anmeldet.

**Type:** task

**Blocked by:** 113

**Status:** needs-triage — entschieden in ADR 0024; wird ready-for-agent, sobald PR #49 in main ist (Reihenfolge Q22)

Plan: [Kern und Client](../specs/kern-und-client.md), [ADR 0024](../../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md).

## Abnahmekriterien

- [ ] Rahmen als Valibot-Schemas; ein Rahmen, der nicht passt, schließt die Verbindung mit Grund aus geschlossener Menge. Vor `welcome` läuft keine Anfrage. `build` ungleich dem Kern: Verbindung abgelehnt.
- [ ] Clientseite: ein `Transport` über einen Strom von Rahmen in `src/shared/contract/`, ohne Node und Electron; er besteht `tests/unit/shared/contract/transport-conformance.ts`.
- [ ] Serverseite: neue Konformitätssuite für `ConnectionIpc` (Reihenfolge, Ereignis vor Antwort, markierte Fehler, unbekannter Kanal, Schließen beendet den Bereich).
- [ ] Rundlauf über `MessageChannel` von Node mit echtem Router und echtem `createApi`, `checkOutgoing` für jedes Ergebnis.
- [ ] Der Weg über `ipcMain` bleibt unverändert; die App hat noch keinen Client über Rahmen.

## Comments

Risiko: die Reihenfolge. Der Kern muss Ereignisse und Antworten in den Strom schreiben, in der Reihenfolge, in der sie entstehen; ein Puffer je Art bräche die Zusage aus `client.ts`. Die Suite prüft das ausdrücklich.
