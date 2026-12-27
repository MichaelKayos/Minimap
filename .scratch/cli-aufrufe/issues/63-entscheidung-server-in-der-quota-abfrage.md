---
stage: verify
---

# 63: Entscheidung: eigene Server in der Quota-Abfrage von Claude

**What to build:** Klären, ob `--mcp-config` auf `claude.quota` als Lockerung gilt, und die Angabe im Katalog danach setzen.

**Type:** task

**Status:** ready-for-agent

Aus der Prüfung von 55. Trägt der Nutzer dort eigene Server ein, bekommt die Abfrage sie; die Einstellungen zeigen dafür keine Folge, denn der Eintrag sagt `loosens: false`. Beim benachbarten `--strict-mcp-config` steht die Folge `own-servers`.

## Einstiegspunkte (Stand 8937986f4)

- `src/shared/cli-calls/claude-runs.ts`: Weg `claude.quota`, Einträge `strict-mcp-config` und `mcp-config`

## Abnahmekriterien

- [x] Die Antwort des Nutzers steht unter `## Comments`: (a) `mcp-config` zeigt bei anderem Wert die Folge `own-servers`, oder (b) es bleibt ohne Folge, mit Begründung im Kommentar am Eintrag.
  - Prüfung: review · manual
  - Beleg: manuell · Antwort (a) vom 2026-12-23 steht unter `## Comments`
- [x] Katalog und Test entsprechen der Antwort.
  - Prüfung: standard · `catalog.test.ts` · manual
  - Beleg: test · `catalog.test.ts`: `mcp-config` von `claude.quota` ergibt `own-servers`, auch entfernt; grün in der CI · 08114607d

## Comments

- 2026-12-23 (Nutzerentscheidung): (a) `mcp-config` zeigt bei einem anderen Wert als der Vorgabe die Folge `own-servers`; der Wert bleibt einstellbar.

- 2026-12-24 (PR #348, `08114607d`): `CI grün` (https://github.com/MichaelKayos/Minimap/actions/runs/51477096964), `npm run check:push` und `npm run quality:change` ohne Befund.
