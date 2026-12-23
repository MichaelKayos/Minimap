/**
 * Der Speicher der Entscheidungsläufe des Autopiloten (agent-driven-interactions/22, Q47): je Umgebung eine Liste in
 * `userData/autopilot-decisions.json` (`folderEntries`), gelesen mit Valibot. Ein ungültiger Eintrag fällt weg, eine
 * ungültige Datei gilt als leer. Jede Änderung läuft in einem Zug über `AppData.update`: Zwei Koordinatoren (zwei
 * Fenster, ein Neustart) schreiben darum nie beide, und `update` schreibt nur, wenn der Lauf noch genau dem erwarteten
 * gleicht, verglichen ohne Rücksicht auf die Reihenfolge der Schlüssel.
 */
import * as v from 'valibot'
import { sessionIdSchema, type AbsolutePath } from '../../../shared/brands'
import { attachIdFrom } from '../../../shared/claude/claude-cli'
import { sameJson } from '../../../shared/interactions/canonical-json'
import type { PathPlatform } from '../../../shared/path-containment'
import {
  finishedDecision,
  type AutopilotDecisionRegistration,
  type AutopilotDecisionRequest,
  type AutopilotDecisionRun,
  type AutopilotDecisionRuns
} from '../../ports/autopilot-decisions'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { Logger } from '../../ports/logger'
import { folderEntries } from './folder-entries'

/** So viele beendete Läufe behält der Speicher je Umgebung; offene bleiben immer. */
const MAX_FINISHED = 50

const text = (max: number) => v.pipe(v.string(), v.nonEmpty(), v.maxLength(max))
const pathSchema = v.pipe(text(4_096), v.brand('AbsolutePath'))
const attachSchema = v.pipe(
  v.string(),
  v.transform((value) => attachIdFrom(value)),
  v.check((value) => value !== undefined),
  v.transform((value) => value!)
)

const runSchema = v.object({
  ticket: text(1_000),
  startedAt: v.number(),
  checkout: v.nullable(v.string()),
  cwd: pathSchema,
  sessionId: sessionIdSchema,
  actor: text(200),
  interactionId: text(200),
  release: v.union([
    v.object({
      field: text(200),
      values: v.pipe(v.array(text(200)), v.minLength(1), v.maxLength(20)),
      version: v.exactOptional(v.number())
    }),
    v.object({ anyAnswer: v.literal(true), version: v.exactOptional(v.number()) })
  ]),
  phase: v.picklist(['active', 'holding', 'waiting', 'resuming', 'resumed', 'delivered', 'refused', 'uncertain']),
  stoppedId: v.optional(attachSchema),
  spent: v.optional(v.array(text(200))),
  released: v.optional(v.object({ eventId: text(200), version: v.number() })),
  refused: v.optional(text(200))
})

/** Die gültigen Läufe eines Eintrags; alles andere fällt weg. */
function readRuns(stored: unknown): AutopilotDecisionRun[] {
  if (!Array.isArray(stored)) return []
  return stored.flatMap((item) => {
    const parsed = v.safeParse(runSchema, item)
    return parsed.success ? [parsed.output] : []
  })
}

const sameRun = (left: AutopilotDecisionRequest, right: AutopilotDecisionRequest) =>
  left.sessionId === right.sessionId && left.interactionId === right.interactionId && left.startedAt === right.startedAt

/** Was frühere Läufe derselben Interaktion verbraucht haben: ihre Freigaben und deren eigene verbrauchte. */
function spentBy(runs: readonly AutopilotDecisionRun[], interactionId: string): string[] {
  const ids = runs
    .filter((run) => run.interactionId === interactionId)
    .flatMap((run) => [...(run.spent ?? []), ...(run.released ? [run.released.eventId] : [])])
  return [...new Set(ids)]
}

/** Höchstens `MAX_FINISHED` beendete Läufe, die ältesten fallen zuerst; offene bleiben. */
function trimmed(runs: readonly AutopilotDecisionRun[]): AutopilotDecisionRun[] {
  const finished = runs.filter((run) => finishedDecision(run))
  const drop = new Set(finished.slice(0, Math.max(0, finished.length - MAX_FINISHED)))
  return runs.filter((run) => !drop.has(run))
}

export function createAutopilotDecisionStore(
  appData: AppData,
  log: Pick<Logger, 'error'>,
  platform: PathPlatform
): AutopilotDecisionRuns {
  const entries = folderEntries(appData, APP_FILES.autopilotDecisions, { platform, log, name: 'autopilot.decisions' })

  /** Ändert die Läufe der Umgebung in einem Zug; `undefined` von `change` schreibt nichts. */
  function change<T>(
    root: AbsolutePath,
    step: (runs: AutopilotDecisionRun[]) => { runs?: AutopilotDecisionRun[]; result: T },
    fallback: T
  ) {
    let result = fallback
    entries.update(root, (stored) => {
      const runs = readRuns(stored)
      const next = step(runs)
      result = next.result
      return next.runs ?? stored
    })
    return result
  }

  return {
    list: async (root) => readRuns(entries.read(root)),
    async update(root, expected, patch) {
      return change(
        root,
        (runs) => {
          const index = runs.findIndex((run) => sameJson(run, expected))
          if (index < 0) return { result: false }
          // Über JSON: Ein Feld, das die Änderung auf `undefined` setzt, fällt weg, wie beim nächsten Lesen.
          const changed = v.safeParse(runSchema, JSON.parse(JSON.stringify({ ...runs[index], ...patch })))
          if (!changed.success) return { result: false }
          const next = runs.with(index, changed.output)
          return { runs: trimmed(next), result: true }
        },
        false
      )
    },
    async register(root, request) {
      return change<AutopilotDecisionRegistration>(
        root,
        (runs) => {
          if (runs.some((run) => sameRun(run, request))) return { result: 'known' }
          const spent = spentBy(runs, request.interactionId)
          const run: AutopilotDecisionRun = { ...request, phase: 'active', ...(spent.length > 0 && { spent }) }
          return { runs: trimmed([...runs, run]), result: 'registered' }
        },
        'unavailable'
      )
    }
  }
}
