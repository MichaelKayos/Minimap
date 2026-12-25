# Lokale Prüfungen auf pr-369/stand

Geprüfte Stände: `e918549b2`, `8e1d56769` und `1780e4b0a` (25. Dezember 2026). **Behebung:** TYPEN-1 und TYPEN-2 behoben, STATIK-1 in Arbeit bei Umbau und Improvement

## TYPEN-1. P1 · Typprüfung des Hauptprozesses ist rot (geteilte-domaene/12 und E2E-Gerüst)

**Beleg:** `npm run check:fast -- origin/main`, Schritt „Typen: Hauptprozess und Skripte der Tests“, Exit 2, sechs Fehler in drei Dateien. Keine der drei gibt es auf `main`, die Fehler kommen also vom Umbau. Die Typprüfung ist das erste Tor der CI; so wird kein Paket `Entwurf grün`.

| Stelle | Fehler | Herkunft |
| --- | --- | --- |
| tests/unit/shared/pull-request-record.test.ts:1-4 | TS2307: vier Importe `@fixtures/pull-requests/….md?raw` ohne Typen | geteilte-domaene/12 (`118e194cd`) |
| tests/unit/scripts/pr-record-app.test.ts:22 | TS2352: Umwandlung von `ParsedRecord` in `ScriptRecord`, `meta` passt nicht | geteilte-domaene/12 (`118e194cd`) |
| tests/unit/scripts/e2e-logged-errors.test.ts:8 | TS7016: `tests/e2e/support/logged-errors.mjs` hat keine Typdatei | E2E-Gerüst (`a05c35a27`) |

**Vorschlag:** Typen nachliefern, wie es die übrigen Tests tun: die Fixtures auf dem Weg lesen, den andere Tests in `tests/unit/shared/` nutzen; `ScriptRecord` an den echten Rückgabetyp von `parseRecord` angleichen; `logged-errors.d.mts` neben das Modul legen, wie bei den Skripten unter `scripts/lib/`. Vitest prüft keine Typen, darum liefen die Tests trotzdem grün.

**Nachprüfung:** behoben mit `01813f234`. `tsc --noEmit -p tsconfig.node.json` endet auf `1780e4b0a` mit Exit 0.

## TYPEN-2. P1 · Typprüfung der Skripte ist rot (geteilte-domaene/17)

Auf `8e1d56769` 52 Fehler, auf `main` keiner. 50 davon stehen in unveränderten Dateien unter `tests/web/`: Das Kit zog über `@xmldom/xmldom` die Browser-Typen (`lib.dom`) in `tsconfig.scripts.json`.

**Nachprüfung:** behoben mit `b10edfa63`. `tsc --noEmit -p tsconfig.scripts.json` endet auf `1780e4b0a` mit Exit 0.

## STATIK-1. P1 · `quality:static` und `quality:change` sind rot

`quality:static` ist auf `main` (`bd8fa8bdc`) grün und meldet auf `1780e4b0a` 22 Punkte. `quality:change` nennt 26 neue Befunde.

| Art | Stellen |
| --- | --- |
| Ungenutzte Exporte (3) | `ECS_MODEL_ID` (operations/ecs.ts:27), `PREDICATE_KINDS` (agents/model.ts:17), `AGENT_STATUSES` (contract/minimap-agents.ts:18) |
| Ungenutzte Typen (11) | project-kit: `Area`, `BlockerInfo`, `Context`, `Output`; agents: `AgentThoughts`, `AgentRuntimeParts`, `ThoughtAccess`, `ThoughtRequest`, `ChatSession`; `AgentChatRefusal`; `WorktreePreparation` (nur `quality:static`) |
| Doppelte Exporte (4) | `ecsInspect`, `ecsList`, `ecsSimulate` in operations/ecs.ts und studio/ecs-operations.ts; `parseRecord` in pr-record.mjs und pull-request-record.ts (nur `quality:static`) |
| Grenzen in Tests (4) | loopback.platform.test.ts:11, loopback.test.ts:9, face-parity.test.ts:24, prompt-patterns.test.ts:2 |
| Komplexität, blockierend (3) | `collect` (agents/thought.ts:63), `apply` (agents/world.ts:224), `originOf` (tests/lint/core-glieder.test.ts:36) |
| Neue Einstiege in .fallowrc.jsonc (3) | project-kit-entry.ts, node-core/register.mjs, node-core/electron-stub.mjs; als Warnung gemeldet, fachlich begründet, weil sie als Programm starten |

## Ergebnisse der Läufe

- **`check:fast` auf `e918549b2`:** 34 515 Tests grün, 29 rot in 14 Dateien. Mit Git 2.56 bleiben 13 rote, auf `main` dieselben 13. Ursache ist die Prüfmaschine: Sie läuft als Root, und unter Linux fehlt `git.exe`. FilePreview.test.ts lief nur unter Last in die Frist. Kein Befund am Umbau.
- **`check:push -- --voll` auf `e918549b2`:** Format, Regeltests, ESLint, oxlint, vue-tsc, Build und Budget grün; rot nur TYPEN-1 und STATIK-1.
- **`test:kern` auf `1780e4b0a`:** grün, bereit nach 742 ms. Gebraucht wird Git 2.45 oder neuer unter `/usr/bin`; mit 2.43 endet der Kern mit Exit 3.
- **E2E auf `1780e4b0a`:** ordner-oeffnen und mcp-endpunkt-endet-mit-der-app, 3 von 3 Fällen grün.

## E2E auf `1780e4b0a` (Lauf der Umbau-Sitzung)

`--affected`: 247 von 254 grün, 7 rot. Laut Umbau-Sitzung geht keiner auf den Umbau zurück: Sechs kommen vom root-Konto der Maschine, ohne CAP_DAC_OVERRIDE und mit `ELECTRON_DISABLE_SANDBOX=1` sind alle 16 Fälle der sechs Dateien grün. `erweiterungen-vertrauen:61` wackelt auch auf `main` (je 1 von 3 rot). `abnahme-im-worktree`, Zeile 210, war 1 von 15 Mal rot; für `main` ist das nicht belegt. Diese Angaben habe ich nicht selbst nachgefahren.
