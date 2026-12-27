---
stage: verify
---
# 28: Kanalnamen einheitlich in kebab-case

**Früher:** `technik/60`

**What to build:** Drei Kanäle heißen in camelCase (`setup.dismissHint`, `setup.markOffered`, `setup.statusChanged`), alle anderen in kebab-case. Sie werden angeglichen, und ein Test prüft das Muster für alle Kanäle.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt A7. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Umbenennen in `src/shared/contract/setup.ts:25,27,31`. Die Schlüssel der API (`api.setup.dismissHint`) bleiben, nur der Kanalname ändert sich.

## Dateien

- `src/shared/contract/setup.ts`
- ein Vertragstest
- Tests und E2E, die die Namen als Text nennen (`grep` über `tests/` und `src/`)

## Abnahmekriterien

- [x] Ein Vertragstest prüft für jeden Kanal das Muster `^[a-z]+(\.[a-z0-9-]+)+$` und dass kein Name doppelt vorkommt.
- [x] `npm run check` grün.

## Comments

- Abweichung vom Muster im Ticket: `^[a-z]+(\.[a-z0-9-]+)+$` lässt den Bereich `new-session` nicht zu. Der Test nutzt `^[a-z]+(-[a-z]+)*(\.[a-z0-9-]+)+$` (Bereich darf Bindestriche haben). Er prüft auch `app.leave-requested`, das außerhalb von `contract` liegt.
- Keine festen Kanalnamen in Preload, Tests oder E2E gefunden; die Namen kommen überall aus den Vertragsobjekten. Die Test-Aufrufe `api.emit('setup.statusChanged', …)` nutzen den API-Schlüssel, nicht den Kanal, und bleiben.
