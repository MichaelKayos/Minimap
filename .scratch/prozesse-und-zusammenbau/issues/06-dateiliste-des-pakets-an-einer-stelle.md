# 06: Dateiliste des Pakets an einer Stelle pflegen

**What to build:** Die gemeinsamen Einträge der Dateilisten in `electron-builder.yml` stehen an einer Stelle, oder eine Prüfung schlägt an, wenn die Listen von macOS, Windows und Linux auseinanderlaufen.

**Type:** task

**Status:** needs-triage

## Befund

- `electron-builder.yml` führt dieselben Einträge viermal: allgemein (`:7-18`), `mac` (`:57-67`), `win` (`:78-90`), `linux` (`:126-136`). Laut Kommentar (`:45-47`) ersetzt jede Liste je System die allgemeine; die allgemeine gilt also für keinen Bau.
- Folge: Eine neue Datei im Paket muss an drei Stellen stehen, sonst fehlt sie auf einem System, und das zeigt erst der Paketbau dieses Systems. PR #49 hat `packages/extension-api/**` deshalb an vier Stellen ergänzt (`:12-13`, `:60-61`, `:81-82`, `:129-130`).
- Mögliche Wege: Konfiguration als Skript, das die Listen aus einem gemeinsamen Teil baut ([ADR 0013](../../../docs/adr/0013-electron-builder-27-alpha-im-paketweg.md) beachten), oder ein Unit-Test unter `tests/unit/scripts/` wie `fuses.test.ts`, der die gemeinsamen Einträge vergleicht.

## Abnahmekriterien

- [ ] Ein gemeinsamer Eintrag wird an einer Stelle geändert, oder ein Test scheitert, wenn er in einer Liste fehlt.
  - Prüfung: standard · Gegenprobe: Eintrag in einer Liste entfernt, Prüfung scheitert · manual
- [ ] Die allgemeine Liste ist entfernt oder als Quelle der anderen benutzt; kein toter Teil bleibt.
  - Prüfung: standard · Durchsicht von `electron-builder.yml` · manual
- [ ] Die Pakete enthalten dieselben Dateien wie vorher.
  - Prüfung: standard · `scripts/package/check-*-package.mjs` für das eigene System grün · manual

## Comments
