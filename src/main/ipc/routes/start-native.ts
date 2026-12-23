import type { NativeDraft } from '../../../shared/contract/native'
import type { NativeSessions } from '../../sessions'
import { withoutContext, type ContextGate } from '../../work-contexts'
type Item = Extract<ReturnType<NativeSessions['find']>, { value: unknown }>['value']
/** Der Blick des eigenen Fensters für den Turn (agenten-zugriff/11), wie `item.start` ihn nimmt. */
type GlanceSource = NonNullable<Parameters<Item['start']>[5]>

export async function startNative(
  item: Item,
  input: NativeDraft,
  gate: ContextGate | undefined,
  current: () => boolean,
  permission?: () => boolean,
  /** Der Blick des eigenen Fensters für einen Verweis „Bild“ im vorbereiteten Auftrag (agenten-zugriff/11). */
  glanceOf?: (draft: NativeDraft) => GlanceSource | undefined
) {
  // Der Grundkontext (M15, Ticket 58) entsteht im selben Schritt wie der Auftrag und wird dort geprüft.
  const prepared = gate ? await gate.prepare(item, input) : withoutContext(input)
  if ('reason' in prepared) return prepared
  // Sperrt erst der Arbeitsstand unmittelbar vor der Übergabe, ist das keine Frage des Rechteprofils.
  let locked = false
  const alive = async () => {
    if (!current()) return false
    locked = !(await prepared.allowed())
    return !locked
  }
  // Wirft der Start, bleibt offen, ob der Auftrag hinausging: ungewiss, nie erneut (D22).
  let reply: Awaited<ReturnType<typeof item.start>> | { reason: 'unclear' } = { reason: 'unclear' }
  // Ein Speicherfehler vor `provider.start` ist eine Ablehnung, danach ungewiss (D22).
  let handedOver = false
  try {
    const handover = () => {
      handedOver = true
    }
    reply = await item.start(prepared.draft, alive, !input.after, permission, handover, glanceOf?.(prepared.draft))
    if (locked && 'reason' in reply && reply.reason === 'permission-required') reply = { reason: 'wrong-request' }
    return reply
  } finally {
    await prepared.settle(reply, handedOver)
  }
}
