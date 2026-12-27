import * as v from 'valibot'
import { filledEntry, name, MAX_PROMPT, sessionId } from '../contract/values'
import { providerId, accountId, nativeSessionId, cwd, identifier, sequence } from './native-values'
import { relativePath } from '../workflow/paths'
import { attachedSchema } from '../work-contexts/session-links'

const id = v.pipe(v.string(), v.uuid())
const target = v.picklist(['native', 'terminal'])
const path = v.pipe(
  filledEntry,
  v.check((value) => relativePath(value) === value && !/[\r\n\0]/.test(value))
)
export const handoffFolder = v.strictObject({ key: identifier, path: cwd })
export const handoffDraft = v.strictObject({
  id,
  sessionId: nativeSessionId,
  sequence,
  providerId,
  kind: target,
  folder: handoffFolder,
  text: v.pipe(
    v.string(),
    v.maxLength(MAX_PROMPT),
    v.check((value) => !!value.trim() && !value.includes('\0'))
  ),
  files: v.pipe(
    v.array(path),
    v.maxLength(49),
    v.check((items) => new Set(items).size === items.length)
  ),
  name,
  /**
   * Der geprüfte Arbeitsstand (Ticket 59): Fassung und Prüfsumme des Grundkontexts, wie die Vorschau
   * sie zeigte. Er bleibt mit dem Entwurf über einen Neustart erhalten; angehängt wird er erst nach
   * der Übergabe an den neuen Chat, übermittelt erst mit dessen erstem ausdrücklichem Auftrag.
   */
  workContext: v.optional(v.strictObject({ id, ...attachedSchema.entries }))
})
export type HandoffDraft = v.InferOutput<typeof handoffDraft>
export const handoffRequest = v.strictObject({
  ...handoffDraft.entries,
  accountId: v.optional(accountId),
  confirmed: v.literal(true)
})
export type HandoffRequest = v.InferOutput<typeof handoffRequest>
export const destination = v.strictObject({ id, kind: target, providerId, sessionId, cwd, name })
export type Destination = v.InferOutput<typeof destination>
// Ein Start ohne bestätigte CLI-Kennung wird nie automatisch wiederholt.
export const transferState = v.strictObject({
  pending: v.optional(v.strictObject({ request: handoffDraft, unclear: v.boolean() })),
  terminals: v.array(destination)
})
export const handoffInfo = v.strictObject({
  links: v.array(destination),
  pending: transferState.entries.pending
})
export type HandoffInfo = v.InferOutput<typeof handoffInfo>
export function terminalPrompt(text: string, files: readonly string[]) {
  return [text, ...files.map((file) => '@' + file)].join('\n')
}
