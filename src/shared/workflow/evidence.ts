import * as v from 'valibot'
import { imageTypeOfPath, TICKET_ASSETS } from './images'

/** Wie bei Bug-Tickets liegt das Bild direkt im Bilderordner neben dem Ticket. */
function isScreenshot(text: string): boolean {
  const path = /^!\[[^\]]*\]\(([^)]+)\)$/.exec(text)?.[1] ?? text
  const [folder, name, ...rest] = path.split('/')
  return (
    folder === TICKET_ASSETS &&
    !rest.length &&
    /^\d{2,}-[\w-]+-\d+\.\w+$/.test(name ?? '') &&
    imageTypeOfPath(path) !== undefined
  )
}

/** Auch manuelle Angaben aus Markdown sind nur Berichte der umsetzenden Session. */
export const reportedEvidence = v.pipe(
  v.object({
    source: v.literal('implementer'),
    kind: v.picklist(['test', 'befehl', 'screenshot', 'commit', 'manuell']),
    text: v.pipe(v.string(), v.nonEmpty()),
    commit: v.optional(v.pipe(v.string(), v.regex(/^[0-9a-fA-F]{4,64}$/)))
  }),
  v.check(({ kind, commit }) => kind === 'manuell' || commit !== undefined),
  v.check(({ kind, text }) => kind !== 'screenshot' || isScreenshot(text))
)

export function readEvidence(value: string): v.InferOutput<typeof reportedEvidence> | undefined {
  const [kind, text, commit, ...extra] = value.split('·').map((field) => field.trim())
  if (extra.length) return undefined
  const parsed = v.safeParse(reportedEvidence, {
    source: 'implementer',
    kind,
    text,
    ...(commit !== undefined && { commit })
  })
  return parsed.success ? parsed.output : undefined
}
