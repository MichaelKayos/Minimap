/**
 * Der Halt eines Laufs (workflows/84): Minimap hält ihn mitten in der Arbeit an und setzt ihn später selbst fort. Er
 * steht im Laufjournal an einem Prüfpunkt `pause` und übersteht so einen Neustart der App; ein von Hand pausierter Lauf
 * hat keinen und wird nie geweckt. Er gilt, bis der Lauf nicht mehr pausiert ist, auch wenn dazwischen noch ein Ergebnis
 * ankommt.
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../brands'

/** Wofür Minimap einen Lauf anhält. */
const haltReasonSchema = v.picklist(['fastlane'])
export type HaltReason = v.InferOutput<typeof haltReasonSchema>

const haltedSession = v.object({ sessionId: sessionIdSchema, invocationId: v.pipe(v.number(), v.safeInteger()) })
/** Eine Session, die der Halt beendet, mit dem Auftrag, auf dessen Ergebnis der Lauf wartet. */
export type HaltedSession = v.InferOutput<typeof haltedSession>

/**
 * `ending`: Die Sessions werden beendet. `halted`: Sie sind beendet. `waking`: Die erste von ihnen wird geweckt; endet
 * die App dabei, ist ungewiss, ob sie wieder arbeitet.
 */
export const haltSchema = v.object({
  reason: haltReasonSchema,
  phase: v.picklist(['ending', 'halted', 'waking']),
  sessions: v.array(haltedSession)
})
export type RunHalt = v.InferOutput<typeof haltSchema>

interface Halting {
  readonly checkpoints: readonly {
    readonly at: number
    readonly halt?: RunHalt | undefined
    readonly state: { readonly status: string }
  }[]
}
interface Span {
  from: number
  /** Ohne Wert dauert der Halt an. */
  to?: number | undefined
}

function spansOf({ checkpoints }: Halting): Span[] {
  const spans: Span[] = []
  let open: Span | undefined
  for (const { at, halt, state } of checkpoints) {
    if (state.status !== 'paused') {
      if (open) open.to = at
      open = undefined
    } else if (halt && !open) spans.push((open = { from: at }))
  }
  return spans
}

/** Der geltende Halt eines Laufs, auch wenn nach ihm noch ein Ergebnis ins Journal kam. */
export function haltOf({ checkpoints }: Halting): RunHalt | undefined {
  for (const { halt, state } of checkpoints.toReversed()) {
    if (state.status !== 'paused') return undefined
    if (halt) return halt
  }
  return undefined
}

/** Seit wann der Lauf angehalten ist. */
export function haltedAt(run: Halting): number | undefined {
  const last = spansOf(run).at(-1)
  return last && last.to === undefined ? last.from : undefined
}

/** So lange war der Lauf seit `since` angehalten; ein andauernder Halt zählt bis `now`. Fristen verschieben sich darum. */
export function haltedFor(run: Halting, since: number, now: number): number {
  return spansOf(run).reduce((sum, { from, to = now }) => sum + Math.max(0, to - Math.max(from, since)), 0)
}

/** Wann der letzte Halt endete: Was die Session davor tat, sagt nichts mehr. */
export function haltEndedAt(run: Halting): number | undefined {
  return spansOf(run).at(-1)?.to
}
