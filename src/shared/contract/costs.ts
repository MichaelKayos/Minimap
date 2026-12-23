/**
 * Vertrag der Ansicht „Kosten“ (kosten/06, 07). Die Seite meldet sich an
 * (`watch`), holt den Stand (`snapshot`) und folgt dann `changed`, höchstens
 * etwa einmal je Sekunde; geschlossen meldet sie sich ab (`unwatch`). Ohne Abo
 * liest der Hauptprozess nichts nach. Der Stand ist der Stoff (`CostData` in
 * `src/shared/costs/cost-data.ts`); Summen und Beträge rechnet die Oberfläche.
 *
 * „CSV exportieren“: Die Oberfläche baut den Text, `exportCsv` fragt mit dem
 * Speichern-Dialog des Systems nach dem Ort und schreibt die Datei.
 * „Preise konfigurieren“ (kosten/08): `prices` liest die eigenen Preise,
 * `setPrices` schreibt die geänderten nach `prices.json` (`editPrices` in
 * `src/shared/costs/price-edit.ts`); danach rechnen offene Seiten neu.
 * „Für das Team speichern“ (kosten/09): `saveTeamSnapshot` schreibt die Momentaufnahme dieses Rechners; die der
 * anderen stehen im Stand unter `team`. `machineLabel` und `renameMachine` lesen und ändern seine Bezeichnung.
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../brands'
import type { CostData } from '../costs/cost-data'
import {
  bucketSchema,
  count,
  counts,
  reportedMetricsSchema,
  reportedSchema,
  routeSchema,
  runtimeSchema,
  text,
  unlistedSchema
} from '../costs/cost-schema'
import { PRICE_EDIT_MAX } from '../costs/price-edit'
import { PRICE_PROVIDERS } from '../costs/prices'
import { sessionStatuses } from '../session'
import { event, message, none, nothing, request, schemaOf } from './define'

const ids = v.array(sessionIdSchema)
const strings = v.array(text)

const metrics = v.object({
  tools: counts,
  failedTools: counts,
  changedFiles: strings,
  outsideFiles: count,
  prompts: count,
  turns: count,
  turnMs: count,
  compactions: counts,
  skills: counts,
  webSearches: count,
  webFetches: count,
  prs: v.array(v.object({ number: count, url: text, repository: v.exactOptional(text) })),
  worktree: v.boolean(),
  subagents: count,
  subagentTypes: counts,
  reported: reportedMetricsSchema,
  unlisted: v.exactOptional(unlistedSchema)
})

const session = v.object({
  sessionId: sessionIdSchema,
  own: v.array(bucketSchema),
  subagents: v.array(bucketSchema),
  startedAt: v.exactOptional(text),
  endedAt: v.exactOptional(text),
  reported: reportedSchema,
  runtime: v.exactOptional(runtimeSchema),
  modelTime: v.exactOptional(count),
  route: routeSchema,
  forkOf: v.exactOptional(sessionIdSchema),
  transcriptMissing: v.boolean(),
  metrics
})

const assignment = v.object({
  folder: ids,
  tickets: v.record(text, v.object({ path: text, feature: text, type: text, sessions: ids })),
  features: v.record(
    text,
    v.object({ id: text, epic: v.exactOptional(text), tickets: strings, direct: ids, sessions: ids })
  ),
  epics: v.record(text, v.object({ id: text, features: strings, direct: ids, sessions: ids })),
  withoutEpic: v.object({ features: strings, sessions: ids }),
  types: v.record(text, ids),
  withoutTicket: ids,
  sessions: v.record(
    text,
    v.object({
      tickets: strings,
      features: strings,
      epics: strings,
      directFeatures: strings,
      directEpics: strings,
      startedFrom: v.exactOptional(sessionIdSchema),
      inheritedFrom: v.exactOptional(sessionIdSchema),
      started: ids
    })
  )
})

const titled = v.object({ title: text })

const names = v.object({
  features: v.record(text, titled),
  tickets: v.record(text, v.object({ title: text, number: text, status: text })),
  epics: v.record(text, titled),
  sessions: v.record(
    text,
    v.object({
      title: v.exactOptional(text),
      status: v.exactOptional(v.picklist(sessionStatuses)),
      origin: v.exactOptional(v.picklist(['app', 'vscode', 'cli'])),
      location: v.exactOptional(v.picklist(['app', 'terminal', 'background', 'nowhere'])),
      archived: v.exactOptional(v.literal(true))
    })
  )
})

const price = v.object({
  model: text,
  provider: v.exactOptional(v.picklist(PRICE_PROVIDERS)),
  prices: v.object({
    input: count,
    output: count,
    cacheWrite5m: count,
    cacheWrite1h: count,
    cacheRead: count,
    webSearchPer1k: count
  }),
  asOf: v.exactOptional(text),
  source: v.exactOptional(text),
  own: v.exactOptional(v.literal(true))
})

const ownPrices = v.object({ own: v.array(price), invalid: v.boolean(), builtInAsOf: text })

const team = v.object({
  machines: v.array(v.object({ name: text, writtenAt: text, sessions: count })),
  sessions: v.array(session),
  assignment,
  names
})

const data = schemaOf<CostData>()(
  v.object({
    revision: count,
    root: text,
    timeZone: text,
    today: text,
    book: v.object({ state: v.picklist(['stored', 'unavailable', 'newer']), rebuiltAt: v.exactOptional(text) }),
    prices: ownPrices,
    sessions: v.array(session),
    assignment,
    names,
    running: ids,
    team: v.exactOptional(team)
  })
)

/** So groß darf der Text einer CSV-Datei höchstens sein. */
const COST_CSV_MAX = 32 * 1024 * 1024

/** `denied`: keine Rechte am gewählten Ort; `io`: Schreiben scheiterte sonst. */
const COST_EXPORT_REASONS = ['denied', 'io'] as const

const exported = v.variant('kind', [
  v.object({ kind: v.literal('saved') }),
  v.object({ kind: v.literal('cancelled') }),
  v.object({ kind: v.literal('failed'), reason: v.picklist(COST_EXPORT_REASONS) })
])

const modelId = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const tokenPrice = v.exactOptional(v.pipe(v.number(), v.minValue(0)))

/** `invalid`: ein Eintrag wäre ungültig (etwa ein neues Modell ohne alle fünf Preise); `newer`: `prices.json` stammt von einer neueren Fassung; `io`: Lesen oder Schreiben scheiterte. */
export const PRICE_WRITE_REASONS = ['invalid', 'newer', 'io'] as const

const priceWrite = v.variant('kind', [
  v.object({ kind: v.literal('saved') }),
  v.object({ kind: v.literal('failed'), reason: v.picklist(PRICE_WRITE_REASONS) })
])

/**
 * Warum „Für das Team speichern“ nicht schrieb: `gone` ohne Ordner im Fenster; `denied`, `read-only`, `no-space`,
 * `locked` wie bei den Dateien der Umgebung; `io` sonst.
 */
export const TEAM_SAVE_REASONS = ['gone', 'denied', 'read-only', 'no-space', 'locked', 'io'] as const

const teamSaved = v.variant('kind', [
  v.object({ kind: v.literal('saved'), file: text }),
  v.object({ kind: v.literal('failed'), reason: v.picklist(TEAM_SAVE_REASONS) })
])

export const costs = {
  /** Ab jetzt liest der Hauptprozess für dieses Fenster nach, wenn sich Transkripte oder Board ändern. Ändert nichts. */
  watch: request('costs.watch', { in: none, out: nothing, reads: true }),
  /** Die Seite ist zu: nicht mehr nachlesen. */
  unwatch: message('costs.unwatch', { in: none, reads: true }),
  /** Der Stand für den Ordner des Fensters; liest, was seit dem letzten Mal dazukam. */
  snapshot: request('costs.snapshot', { in: none, out: data, reads: true }),
  /**
   * „CSV exportieren“: fragt mit dem Speichern-Dialog des Systems, Vorschlag
   * `suggestedName`, und schreibt `text` dorthin. Abbrechen ist kein Fehler.
   */
  exportCsv: request('costs.export-csv', {
    in: v.object({
      suggestedName: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)),
      text: v.pipe(v.string(), v.maxLength(COST_CSV_MAX))
    }),
    out: exported
  }),
  /** Die eigenen Preise aus `prices.json`, ob sie ungültig war, und der Stand der eingebauten Tabelle. */
  prices: request('costs.prices', { in: none, out: ownPrices, reads: true }),
  /**
   * „Übernehmen“ im Dialog „Preise konfigurieren“: nur die geänderten Preise je Modell (`set`) und
   * die Modelle, deren eigene Werte zurückgehen (`reset`). Gespeichert rechnen offene Seiten neu.
   */
  setPrices: request('costs.set-prices', {
    in: v.object({
      set: v.pipe(
        v.array(
          v.object({
            model: modelId,
            prices: v.object({
              input: tokenPrice,
              output: tokenPrice,
              cacheWrite5m: tokenPrice,
              cacheWrite1h: tokenPrice,
              cacheRead: tokenPrice
            })
          })
        ),
        v.maxLength(PRICE_EDIT_MAX)
      ),
      reset: v.pipe(v.array(modelId), v.maxLength(PRICE_EDIT_MAX))
    }),
    out: priceWrite
  }),
  /**
   * „Für das Team speichern“ (kosten/09): schreibt die Summen dieses Rechners nach `.minimap/usage/<Bezeichnung>.json`
   * (`file`, relativ zur Umgebung). Nur auf diesen Klick, nie im Hintergrund; danach lesen offene Seiten nach.
   */
  saveTeamSnapshot: request('costs.save-team-snapshot', { in: none, out: teamSaved }),
  /** Die Bezeichnung dieses Rechners in der Momentaufnahme; vorgegeben der Hostname. */
  machineLabel: request('costs.machine-label', { in: none, out: v.object({ label: text }), reads: true }),
  /** „Bezeichnung ändern“ neben „Für das Team speichern“; `invalid`: leer oder zu lang, `io`: nicht gespeichert. */
  renameMachine: request('costs.rename-machine', {
    in: v.object({ label: v.pipe(v.string(), v.maxLength(200)) }),
    out: v.variant('kind', [
      v.object({ kind: v.literal('saved'), label: text }),
      v.object({ kind: v.literal('failed'), reason: v.picklist(['invalid', 'io']) })
    ])
  }),
  /** Ein neuer Stand für ein Fenster mit Abo, nur wenn er sich geändert hat. */
  changed: event('costs.changed', data, { role: 'state' })
}
