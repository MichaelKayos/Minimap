import * as v from 'valibot'
import { prompt } from '../contract/values'
import { nativePlan } from './native-plan'
import { nativeMessage } from './native-provider'
import { identifier, isUnattended, narrowerAccess, options, nativeSessionId, sequence } from './native-values'
import { markdownPath } from '../markdown-draft'
import { reviewReference } from '../review-notes'
import { mailTargets } from './native-mail'

// Keine Dateiinhalte oder Versandfreigaben. Die Auftragskennung schützt vor erneutem Senden.
const reviewDraft = v.strictObject({
  path: markdownPath,
  version: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/)),
  notes: v.array(reviewReference),
  expected: v.nullable(v.pipe(v.string(), v.uuid())),
  sequence,
  commandId: v.exactOptional(identifier)
})
const message = {
  quote: v.pipe(v.string(), v.maxLength(4096)),
  references: nativeMessage.references
}
const storedOptions = v.pipe(
  options,
  v.check((item) => !isUnattended(item.profile) && (!item.shell || item.profile === 'approval'))
)
const queued = v.strictObject({ ...message, id: identifier, text: nativeMessage.prompt, options: storedOptions })
export const savedDraft = v.strictObject({
  mail: v.optional(v.strictObject({ targets: mailTargets, council: v.boolean(), id: v.pipe(v.string(), v.uuid()) })),
  revision: identifier,
  review: v.exactOptional(reviewDraft),
  plan: v.optional(nativePlan),
  planning: v.optional(v.literal(true)),
  ...message,
  text: prompt,
  options: v.optional(storedOptions),
  items: v.pipe(
    v.array(queued),
    v.maxLength(50),
    v.check((rows) => new Set(rows.map((item) => item.id)).size === rows.length)
  )
})
export type SavedDraft = v.InferOutput<typeof savedDraft>

/** Ein Zugriff ohne Modell und Aufwand. */
export type Access = ReturnType<typeof narrowerAccess>
/**
 * Was der Nutzer im Chatfeld als Zugriff gewählt hat. `unclear`: Der Entwurf stammt aus einer Fassung, die das nicht
 * festhielt, und sein „Nur lesen“ kann auch der Ersatz für ein Profil ohne Einzelfreigabe sein.
 */
export type DraftAccess = Access | 'unclear'

const PRESET = 'preset'
const ACCESSES: ReadonlyMap<string, Access> = new Map<string, Access>([
  ['read-only', { profile: 'read-only' }],
  ['approval', { profile: 'approval' }],
  ['approval+shell', { profile: 'approval', shell: true }],
  ['workspace', { profile: 'workspace' }],
  ['full', { profile: 'full' }]
])
/** Ein Profil ohne Einzelfreigabe überdauert das Schließen nicht: Das Chatfeld liest dann nur. Gewählt bleibt es (`draftRevision`). */
export function savedOptions({ model, effort, profile, shell }: v.InferOutput<typeof options>) {
  if (isUnattended(profile)) return { model, effort, profile: 'read-only' as const }
  return { model, effort, profile, ...(shell && { shell }) }
}
/**
 * Die Kennung einer neuen Fassung. Davor steht die Wahl des Nutzers, denn `options` trägt für `workspace` und `full` nur den
 * Ersatz „Nur lesen“. Ohne `access` hat der Nutzer nichts gewählt.
 *
 * Nur hier entsteht dieser Vorsatz, nur `draftAccess` liest ihn. Ein eigenes Feld wäre sauberer (remote-control/551), doch
 * das Schema ist streng: Eine ältere App sieht dann keinen Entwurf, und was der Nutzer dort tippt, ersetzt seinen Text.
 * Mit dem Vorsatz liest sie ihn; schreibt sie selbst eine Fassung, fehlt die Angabe wieder.
 */
export function draftRevision(id: string, access: DraftAccess | undefined): string {
  if (access === 'unclear') return id
  return [access ? access.profile + (access.shell ? '+shell' : '') : PRESET, id].join(':')
}
/** Die Wahl des Nutzers in einem gespeicherten Entwurf; ohne Ergebnis hat er nichts gewählt. */
export function draftAccess({ revision, options }: Pick<SavedDraft, 'revision' | 'options'>): DraftAccess | undefined {
  const mark = revision.slice(0, Math.max(0, revision.indexOf(':')))
  if (!options || mark === PRESET) return undefined
  const chosen = ACCESSES.get(mark)
  if (chosen) return chosen
  return options.profile === 'read-only' ? 'unclear' : narrowerAccess(options, options)
}
/** Von zwei Wahlen die engere. Ist eine unklar, bleibt es unklar, außer die andere ist schon „Nur lesen“. */
export function narrowerChoice(one: DraftAccess | undefined, other: DraftAccess | undefined) {
  if (!one || !other) return one ?? other
  if (one !== 'unclear' && other !== 'unclear') return narrowerAccess(one, other)
  const known = one === 'unclear' ? other : one
  return known !== 'unclear' && known.profile === 'read-only' ? known : 'unclear'
}
export const nativeDraftWrite = v.strictObject({
  sessionId: nativeSessionId,
  previous: v.nullable(identifier),
  draft: savedDraft
})
export type NativeDraftWrite = v.InferOutput<typeof nativeDraftWrite>
