/**
 * Kurztyp `failure`: Ausfallstrategien lokal durchspielen (agent-driven-interactions/56, E11, komponenten.md
 * „failure“). Der Agent nennt den Dienst, die Dauer eines Versuchs und ab wann der Dienst wieder antwortet, alles
 * synthetisch. Der Nutzer wählt eine Strategie: wiederholen (mit Anzahl der Wiederholungen und Pause), abbrechen oder
 * eine möglicherweise veraltete lokale Kopie. Der Baustein rechnet daraus die Zeitachse (`failure-timeline.ts`).
 *
 * Die Antwort ist `{strategy:"retry",retries,pauseMs}` oder `{strategy:"abort"|"cache"}`: Nur retry trägt
 * Wiederholungen und Pause, auch wenn der Entwurf nach einem Wechsel noch Werte dafür hält. Es gibt keine Vorauswahl
 * und keine stille Vorgabe: retry braucht beide Werte. Die Antwort ist eine Absicht; nichts wartet, nichts verbindet
 * sich mit dem Dienst, nichts stört ihn.
 *
 * Im App-Rahmen ist failure ein Compose-Baum aus dem Blatt `strategy` (`compose-failure.ts`, trägt Dienst, Versuch
 * und Erholung) und den optionalen Slidern `retries` und `pauseMs`; die Blatt-IDs sind die Felder der Antwort.
 */
import * as v from 'valibot'
import { isRecord } from '../../util/as-object'
import { breach, inputBreach, type Refusal } from '../reasons'
import {
  FAILURE_LIMITS,
  attemptMsSchema,
  failureFits,
  failureServiceSchema,
  pauseMsSchema,
  recoveryMsSchema,
  retriesSchema
} from './compose-failure'
import { composePayloadOf, type ComposeNode, type ComposeValues } from './compose-tree'
import type { FailurePlan } from './failure-timeline'
import type { QuickType } from './quick-type'

const failureContent = v.strictObject({
  type: v.literal('failure'),
  service: failureServiceSchema,
  attemptMs: attemptMsSchema,
  recoveryMs: recoveryMsSchema
})

type FailureContent = v.InferOutput<typeof failureContent>

const failureAnswer = v.variant('strategy', [
  v.strictObject({ strategy: v.literal('retry'), retries: retriesSchema, pauseMs: pauseMsSchema }),
  v.strictObject({ strategy: v.literal('abort') }),
  v.strictObject({ strategy: v.literal('cache') })
])

/** Die Blatt-IDs des Baums, zugleich die Felder der Antwort. */
export const FAILURE_FIELDS = { strategy: 'strategy', retries: 'retries', pauseMs: 'pauseMs' } as const

/** So lang ist ein Titel höchstens (`createFrameSchema`); ein längerer Dienstname kürzt der Titel. */
const TITLE_MAX = 200

/** Der Baum, den der Baustein zeigt: die Strategie mit den Werten des Dienstes, darunter Wiederholungen und Pause. */
const failureTreeOf = (content: Pick<FailureContent, 'service' | 'attemptMs' | 'recoveryMs'>): ComposeNode[] => [
  {
    kind: 'failure',
    id: FAILURE_FIELDS.strategy,
    label: FAILURE_FIELDS.strategy,
    service: content.service,
    attemptMs: content.attemptMs,
    recoveryMs: content.recoveryMs
  },
  {
    kind: 'slider',
    id: FAILURE_FIELDS.retries,
    label: FAILURE_FIELDS.retries,
    min: FAILURE_LIMITS.retries.min,
    max: FAILURE_LIMITS.retries.max,
    optional: true
  },
  {
    kind: 'slider',
    id: FAILURE_FIELDS.pauseMs,
    label: FAILURE_FIELDS.pauseMs,
    min: FAILURE_LIMITS.pauseMs.min,
    max: FAILURE_LIMITS.pauseMs.max,
    step: FAILURE_LIMITS.pauseMs.step,
    optional: true
  }
]

/**
 * Die Antwort zu einem Entwurf: die Strategie, bei retry mit Wiederholungen und Pause; Werte, die zu einer anderen
 * Strategie gehören, fallen weg. `undefined` ohne Strategie oder bei retry ohne beide Werte. Dieselbe Rechnung im
 * Host, im Rahmen und in der Vorschau.
 */
export function failurePayloadOf(nodes: readonly ComposeNode[], values: unknown): FailurePlan | undefined {
  const payload = composePayloadOf(nodes, values)
  const strategy = payload?.[FAILURE_FIELDS.strategy]
  if (!payload || !failureFits(strategy)) return undefined
  if (strategy !== 'retry') return { strategy }
  const retries = payload[FAILURE_FIELDS.retries]
  const pauseMs = payload[FAILURE_FIELDS.pauseMs]
  return typeof retries === 'number' && typeof pauseMs === 'number' ? { strategy, retries, pauseMs } : undefined
}

/** Was eine Antwort falsch macht, mit Pfad und Regel relativ zu `base`; die Pause außerhalb des Rasters ist `invalid_value`. */
function answerProblem(payload: unknown, base: string): Refusal<'invalid_input'> | undefined {
  if (isRecord(payload) && !Object.hasOwn(payload, FAILURE_FIELDS.strategy))
    return breach(`${base}/${FAILURE_FIELDS.strategy}`, 'required')
  const read = v.safeParse(failureAnswer, payload)
  return read.success ? undefined : inputBreach(read.issues, base)
}

export const failureType: QuickType<'failure', FailureContent> = {
  type: 'failure',
  content: failureContent,
  rules: () => undefined,
  title: (content) => content.service.trim().slice(0, TITLE_MAX),
  checkAnswer: (_content, payload, base) => answerProblem(payload, base),
  fitsSchema: () => false,
  frame: (content) => ({ question: { id: 'values', options: [] }, compose: failureTreeOf(content) }),
  answer: (content, selection) =>
    isRecord(selection) ? failurePayloadOf(failureTreeOf(content), selection['values']) : undefined,
  valuesOf(_content, payload): ComposeValues | undefined {
    const read = v.safeParse(failureAnswer, payload)
    return read.success ? { ...read.output } : undefined
  }
}
