# 78: Der Umweg des Rahmens über `src/shared` wird gemeldet

**What to build:** Holt der App-Rahmen über ein neutrales Modul unter `src/shared` Werte aus einem Bereich, meldet das ein Test. Was es davon heute gibt, steht auf einer Ausgangsliste, die nur kürzer wird.

**Type:** task

**Status:** needs-triage

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md)

**Anforderungen:** A13

## Heute

Der Rahmen importiert keinen Bereich, und eine neutrale Datei der Oberfläche auch nicht (`tests/lint/rahmen-liste.test.ts`). Für die Module aus `neutralShared` in `scripts/quality/app-frame/classes.json` prüft das niemand. Sieben davon, die der Rahmen direkt importiert, holen Werte aus Bereichen:

| Neutrales Modul | Werte unter anderem aus |
|---|---|
| `src/shared/settings.ts` | 11 Module: `agent-api/`, `sessions/`, `workflow/`, `mcp/endpoint.ts`, `local-agent/mcp-servers.ts` … |
| `src/shared/contract/app.ts` | `markdown-draft.ts`, `agent-provider.ts`, `sandbox/quitting.ts` |
| `src/shared/contract/values.ts` | `git/history.ts` |
| `src/shared/extension-api/manifest.ts` | `diagnostics/extension.ts`, `contract/events/` |
| `src/shared/extension-api/client.ts` | `contract/extension-api.ts`, `contract/events/`, `git/checkout-ids.ts` |
| `src/shared/key-overview.ts` | `git-commit-commands.ts` |
| `src/shared/plugins/user-keys.ts` | `git-commit-commands.ts` |

## Abnahmekriterien

- [ ] Ein neuer Import eines Werts aus einem Bereich in ein neutrales Modul unter `src/shared`, das der Rahmen importiert, ist rot; die Meldung nennt beide Dateien.
  - Prüfung: standard · Probe im Test und Probe-Import in einem Wegwerf-Commit · test
- [ ] Der Bestand steht je Modul auf einer Ausgangsliste nach dem Muster der Listen aus Ticket 17; eine Zeile ohne Import und eine neue Zeile sind rot.
  - Prüfung: standard · Proben im Test · test
- [ ] Reine Typimporte und die Stellen, die die App zusammensetzen (Verträge der Kern-Erweiterungen unter `plugins/`), sind entschieden: geprüft oder mit Grund ausgenommen, in `docs/architecture.md`.
  - Prüfung: standard · Abschnitt „Rahmen, gemeinsam, Bereich“ nennt beides · manual

## Comments

- 2026-12-25, aus dem Review von REL-62 (TICKET-8, P2, hält nicht auf). Nachgezählt auf dem Stand mit `771c7c65b`: Importe je Modul mit dem Parser von TypeScript gelesen, reine Typimporte getrennt. Gezählt sind nur Module, die der Rahmen direkt importiert; weitere Zwischenschritte sind nicht verfolgt.
- Einige Ziele sind vielleicht nur falsch eingeordnet: Was `neutralShared` nicht nennt, gilt als Bereich, etwa `contract/events/define.ts`. Zuerst die Einordnung prüfen, dann die Liste anlegen.
