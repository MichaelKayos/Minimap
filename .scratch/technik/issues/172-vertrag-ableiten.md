# 172: Vertrag: ableiten statt von Hand schreiben

**What to build:** Vertrag: ableiten statt von Hand schreiben.

**Type:** task

**Blocked by:** [technik/171](171-vertrag-wirklich-pruefen.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 2.10, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.4, 6. **Was:** Ereignisse je Session tragen ihren Schlüssel im Eintrag (`event(kanal, schema, { key: 'sessionId' })`); `createApi`, `MinimapApi` und die Fake-API entstehen in einer Schleife über den Vertrag. `router.area(contract.git, { … })` als abgebildeter Typ: Ein fehlender Handler ist ein Fehler des Übersetzers. Einträge sind als lesend oder ändernd markiert; die Lint-Regel für Komponenten und ihr Test lesen diese eine Angabe. `schemaOf` an den acht verbliebenen Stellen, mit einer Fehlermeldung, die das Feld nennt. `FailureKind` einmal. Der Test des Manifests prüft, dass sich alles umwandeln lässt, ohne feste Zahl. `ready()` verlässt `MinimapApi`.

## Abnahmekriterien

- [ ] Eine neue Anfrage braucht drei bis fünf Dateien; ein neues Ereignis je Session eine Änderung im Vertrag und eine beim Verbraucher (im Rezept nachgezählt).
- [ ] Probe: Ein Eintrag ohne Handler lässt `npm run typecheck` scheitern.
- [ ] Keine Liste von Vertragseinträgen steht zweimal im Repo.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
