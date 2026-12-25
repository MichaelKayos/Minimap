/** Was zwischen einem lokalen PR und seiner Plattform hin- und hergeht: koppeln, kommentieren, Beschreibung übertragen. */
import * as v from 'valibot'

const number = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const short = v.pipe(v.string(), v.nonEmpty(), v.maxLength(512))
const description = v.pipe(v.string(), v.maxLength(65536))
const target = { repository: short, number }
const version = {
  ...target,
  login: short,
  /** Die Kennung des Kontos, wo `login` nur ein Anzeigename ist (Azure DevOps); GitHub nennt keine. */
  account: v.exactOptional(short),
  head: short
}

export const prDiscussionSchema = v.object({
  ...version,
  description,
  threads: v.array(v.object({ id: number, title: short }))
})
export type PrDiscussion = v.InferOutput<typeof prDiscussionSchema>

export const prRemoteSchema = v.union([
  v.object({ op: v.literal('pair'), ...target, head: short, base: short }),
  v.object({ op: v.literal('unpair'), ...target }),
  v.object({
    op: v.literal('comment'),
    ...version,
    body: v.pipe(v.string(), v.nonEmpty(), v.maxLength(10000)),
    reply: v.nullable(number)
  }),
  v.object({ op: v.picklist(['pull', 'push']), ...version, previous: description, local: description })
])
export type PrRemote = v.InferOutput<typeof prRemoteSchema>
export type PrPairing = Extract<PrRemote, { op: 'pair' }>
export type PrInteraction = Exclude<PrRemote, { op: 'pair' | 'unpair' }>

/** Was die Rückfrage beim Veröffentlichen und beim Merge bestätigt hat, wie es eine Erweiterung braucht (azure-devops/11). */
interface PrConfirmed {
  repository: string
  head: string
  base: string
  branch: string
  target: string
  account: string
}
export interface PrPublishing extends PrConfirmed {
  title: string
  description: string
}
export interface PrMerging extends PrConfirmed {
  number: number
  strategy: 'squash' | 'merge'
}

/** Ob die Anfrage bei der Plattform schreibt: Bleibt dann die Antwort aus, ist der Ausgang unbekannt. */
export const writesRemote = ({ op }: PrRemote): boolean => op === 'comment' || op === 'push'

const unix = (text: string): string => text.replaceAll('\r\n', '\n')
/** Derselbe Text bis auf die Zeilenenden: So gilt ein Kommentar beim Dienst als schon zugestellt. */
export const sameText = (one: string, other: string): boolean => unix(one) === unix(other)
