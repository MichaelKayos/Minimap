/**
 * Was die Speicher der wartenden Autopilot-Läufe teilen (`decision-store.ts`, `question-store.ts`): je Umgebung eine
 * Liste, gelesen mit Valibot. Ein ungültiger Eintrag fällt weg. Jede Änderung läuft in einem Zug über
 * `AppData.update`, und `update` schreibt nur, wenn der Lauf noch genau dem erwarteten gleicht, verglichen ohne
 * Rücksicht auf die Reihenfolge der Schlüssel.
 */
import * as v from 'valibot'
import { sessionIdSchema, type AbsolutePath } from '../../../shared/brands'
import { attachIdFrom } from '../../../shared/claude/claude-cli'
import { RUN_REFUSALS } from '../../../shared/cli-calls/types'
import { sameJson } from '../../../shared/interactions/canonical-json'
import { orUndefined } from '../../../shared/util/lenient'
import type { folderEntries } from './folder-entries'

/** So viele beendete Läufe behält der Speicher je Umgebung; offene bleiben immer. */
const MAX_FINISHED = 50

export const text = (max: number) => v.pipe(v.string(), v.nonEmpty(), v.maxLength(max))
const attachSchema = v.pipe(
  v.string(),
  v.transform((value) => attachIdFrom(value)),
  v.check((value) => value !== undefined),
  v.transform((value) => value!)
)

/** Die Felder jedes wartenden Laufs. */
export const waitingRunFields = {
  ticket: text(1_000),
  startedAt: v.number(),
  checkout: v.nullable(v.string()),
  cwd: v.pipe(text(4_096), v.brand('AbsolutePath')),
  sessionId: sessionIdSchema,
  actor: text(200),
  stoppedId: v.optional(attachSchema),
  resumedAt: orUndefined(v.number()),
  failure: orUndefined(v.picklist(RUN_REFUSALS))
}

type Registration = 'registered' | 'known' | 'unavailable'

export function waitingRuns<Run extends object>(
  entries: ReturnType<typeof folderEntries>,
  schema: v.GenericSchema<unknown, Run>,
  finished: (run: Run) => boolean
) {
  /** Die gültigen Läufe eines Eintrags; alles andere fällt weg. */
  function readRuns(stored: unknown): Run[] {
    if (!Array.isArray(stored)) return []
    return stored.flatMap((item) => {
      const parsed = v.safeParse(schema, item)
      return parsed.success ? [parsed.output] : []
    })
  }

  /** Höchstens `MAX_FINISHED` beendete Läufe, die ältesten fallen zuerst; offene bleiben. */
  function trimmed(runs: readonly Run[]): Run[] {
    const done = runs.filter((run) => finished(run))
    const drop = new Set(done.slice(0, Math.max(0, done.length - MAX_FINISHED)))
    return runs.filter((run) => !drop.has(run))
  }

  /** Ändert die Läufe der Umgebung in einem Zug; `undefined` von `change` schreibt nichts. */
  function change<T>(root: AbsolutePath, step: (runs: Run[]) => { runs?: Run[]; result: T }, fallback: T): T {
    let result = fallback
    const failed = entries.update(root, (stored) => {
      const next = step(readRuns(stored))
      result = next.result
      return next.runs ? trimmed(next.runs) : stored
    })
    // Nicht geschrieben heißt nicht geschehen: Sonst gälte ein Lauf als vergeben, den die Datei nicht kennt.
    return failed ? fallback : result
  }

  return {
    list: async (root: AbsolutePath): Promise<Run[]> => readRuns(entries.read(root)),
    async update(root: AbsolutePath, expected: Run, patch: Partial<Run>): Promise<boolean> {
      return change(
        root,
        (runs) => {
          const index = runs.findIndex((run) => sameJson(run, expected))
          if (index < 0) return { result: false }
          // Über JSON: Ein Feld, das die Änderung auf `undefined` setzt, fällt weg, wie beim nächsten Lesen.
          const changed = v.safeParse(schema, JSON.parse(JSON.stringify({ ...runs[index], ...patch })))
          return changed.success ? { runs: runs.with(index, changed.output), result: true } : { result: false }
        },
        false
      )
    },
    /** Meldet einen Lauf an, außer `known` findet ihn schon; `created` baut ihn aus den bisherigen. */
    async register(
      root: AbsolutePath,
      known: (run: Run) => boolean,
      created: (runs: readonly Run[]) => Run
    ): Promise<Registration> {
      return change<Registration>(
        root,
        (runs) => (runs.some(known) ? { result: 'known' } : { runs: [...runs, created(runs)], result: 'registered' }),
        'unavailable'
      )
    }
  }
}
