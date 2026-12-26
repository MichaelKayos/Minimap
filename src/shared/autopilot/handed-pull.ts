/**
 * Ein übergebener Pull Request, den dieser Rechner beansprucht hat (remote-control/24): was der Autopilot sich je
 * Ordner dazu merkt, damit er nach einem Neustart weitermacht und nie einen zweiten Anspruch stellt.
 */
import * as v from 'valibot'
import { absolutePathSchema, sessionIdSchema } from '../brands'
import { orUndefined } from '../util/lenient'

const text = v.pipe(v.string(), v.minLength(1), v.maxLength(4096))
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))

const handedRun = v.object({
  ticket: text,
  at: v.number(),
  /** So viele Fragen standen vor dem Start schon im Ticket. */
  asked: count,
  sessionId: orUndefined(sessionIdSchema),
  /** Seit wann die Session nicht mehr arbeitet. */
  idleSince: orUndefined(v.number())
})
export type HandedRun = v.InferOutput<typeof handedRun>

const handedPull = v.object({
  number: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  /** Macht den Anspruch auf GitHub als den eigenen erkennbar. */
  claim: v.pipe(v.string(), v.uuid()),
  /** `claiming`: Ob der Anspruch ankam, ist offen. `closing`: Er wird gelöst. */
  phase: v.picklist(['claiming', 'working', 'question', 'closing']),
  branch: orUndefined(text),
  worktree: orUndefined(absolutePathSchema),
  tickets: orUndefined(v.array(text)),
  /** Dieses Ticket beginnt noch einmal, auch wenn es gebaut ist: Etwas davon fehlt auf GitHub. */
  again: orUndefined(text),
  /** Was GitHub zuletzt sicher zeigt. */
  shown: orUndefined(v.picklist(['running', 'question'])),
  /** Der Worktree ist vorbereitet. */
  prepared: orUndefined(v.literal(true)),
  /** Beim Lösen: Die Übergabe ist erledigt, nicht nur hier gescheitert. */
  finished: orUndefined(v.literal(true)),
  /** Fehlstarts in Folge. */
  failures: orUndefined(count),
  run: orUndefined(handedRun)
})
export type HandedPull = v.InferOutput<typeof handedPull>

/** `undefined`, wenn sich ein Eintrag nicht lesen lässt: Dann beginnt nichts Neues, statt einen Anspruch zu vergessen. */
export function readHandedPulls(stored: unknown): HandedPull[] | undefined {
  if (stored === undefined) return []
  const read = v.safeParse(v.array(handedPull), stored)
  return read.success ? read.output : undefined
}
