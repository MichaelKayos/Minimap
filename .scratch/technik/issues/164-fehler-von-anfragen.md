# 164: Fehler von Anfragen: protokolliert, mit Grund als Daten, übersetzt an einer Stelle

**What to build:** Fehler von Anfragen: protokolliert, mit Grund als Daten, übersetzt an einer Stelle.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 1.5. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 3.5 und 5.4. **Was:** Der Router protokolliert Fehler ohne Art. Über IPC geht bei Dateifehlern `{ reason, entry }` statt eines Textes; die Oberfläche übersetzt in einer Tabelle (`saveProblemText` gibt es schon). Für unerwartete Fehler ein allgemeiner Satz, der rohe Text unter „Details“. `failureFrom(error)` in `shared/failure.ts` ersetzt die drei Stellen, die die Art verlieren. Der Abgleich von Fehlermeldungen des Systems per Regex in `shared/explorer-delete.ts` entfällt, soweit der Port den Grund liefert.

## Abnahmekriterien

- [ ] Ein Test: Wirft ein Handler einen `Error`, steht er im Protokoll, und die Oberfläche zeigt keinen absoluten Pfad.
- [ ] Kein Text der Form `"<grund>: <pfad>"` geht mehr über den Vertrag (Suche im Ticket).
- [ ] Ein E2E-Fall prüft, dass eine Art (`FailureKind`) über das echte IPC in der Oberfläche ankommt.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
