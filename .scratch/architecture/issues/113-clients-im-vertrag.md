# 113: Arten von Clients im Vertrag, geprüft im Router

**Früher:** `architecture/113`

**What to build:** Gibt Einträgen des Vertrags ein optionales `clients` (Vorgabe nur `window`) und lässt den Router vor jedem Handler die Art der Verbindung prüfen; eine fremde Art bekommt `refused` mit Art, kein Handler läuft.

**Type:** task

**Blocked by:** 112

**Status:** needs-triage — entschieden in ADR 0024; wird ready-for-agent, sobald PR #49 in main ist (Reihenfolge Q22)

Plan: [Kern und Client](../specs/kern-und-client.md), [ADR 0024](../../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md).

## Abnahmekriterien

- [ ] `clients` in `src/shared/contract/define.ts`; ohne Angabe nur `window`. Der Typ von `AreaHandlers` gibt Handlern ohne `extension-host`/`local` eine `WindowConnection`.
- [ ] Tabelle über den ganzen Vertrag (Unit-Test): Jeder Eintrag ohne `clients` ist für `extension-host` und `local` verweigert; `terminal.*` und `shell.*` sind nie freigeschaltet.
- [ ] Die Prüfung steht im Router vor der Prüfung der Eingabe; die Ablehnung hat eine Art aus `FailureKind` und steht ohne Eingabe im Protokoll.
- [ ] Noch kein Eintrag ist freigeschaltet: Die Freigaben für API v1 kommen mit erweiterungen/09.

## Comments

Risiko: gering. Offene Frage: ob `clients` je Eintrag oder je Bereich reicht; je Eintrag ist feiner und für API v1 (nur lesen plus `update` mit `expect`) nötig.
