# 112: Verbindung statt Seite

**Früher:** `architecture/112`

**What to build:** Führt den Port `Connection` (`id: ConnectionId`, `kind`, `send`, `isClosed`) als Absender jeder Route ein und macht `Page` zu `WindowConnection`; der Bereich je Fenster wird zum Bereich je Verbindung, ohne dass sich etwas am Verhalten ändert.

**Type:** task

**Blocked by:** terminal/77

**Status:** needs-triage — entschieden in ADR 0024; wird ready-for-agent, sobald PR #49 in main ist (Reihenfolge Q22)

Plan: [Kern und Client](../specs/kern-und-client.md), [ADR 0024](../../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md).

## Abnahmekriterien

- [ ] `src/main/ports/connection.ts` mit `Connection`, `WindowConnection` und der Marke `ConnectionId` (Text, vom Kern vergeben); `Page` ist ein Alias oder geht in `WindowConnection` auf.
- [ ] `Router` und `AreaHandlers` geben `Connection` weiter; Routen, die ein Fenster brauchen (Fokus, Kontextmenü, Dialog, Zwischenablage, Browser des Studios), nehmen `WindowConnection` und scheitern beim Übersetzen sonst.
- [ ] `WindowScope` heißt `ConnectionScope`, `reloading` nur bei Fenstern; Ereignisse von `WebContents` beenden ihn weiter über `track` im Zusammenbau. Besitz nach `ConnectionId` statt nach der Nummer der Seite.
- [ ] Bestehende Unit- und E2E-Kern-Tests grün ohne geänderte Erwartung; `npm run check` und `npm run quality:change` ohne neuen Befund.
- [ ] `docs/architecture.md` und `GLOSSARY.md` (*Verbindung*, *Bereich einer Verbindung*) nachgeführt.

## Comments

Risiko: breiter, mechanischer Diff in `src/main/ipc/routes/` (633 Stellen mit `sender`, 49 Dateien), Konflikte mit parallelen Branches, besonders mit erweiterungen/04–05 (Routen je Erweiterung). In kleinen Commits je Bereich bauen und zeitlich mit dem Spike erweiterungen/02 abstimmen. `eslint-suppressions.json` zählt je Datei: keine Datei mit Ausnahme verschieben.
