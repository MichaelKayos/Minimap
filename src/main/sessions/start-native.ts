/**
 * Der eine Weg, einen nativen Auftrag zu starten: mit dem Grundkontext aus den Arbeitsständen und einer letzten Prüfung
 * unmittelbar vor der Übergabe an den Anbieter. Das Fenster und das Handy (remote-control/10) nehmen beide ihn.
 */
import type { NativeDraft } from '../../shared/contract/native'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import { withoutContext, type ContextGate } from '../work-contexts'
import type { NativeSessions } from './native-sessions'

type Item = Extract<ReturnType<NativeSessions['find']>, { value: unknown }>['value']
/** Der Blick des eigenen Fensters für den Turn (agenten-zugriff/11), wie `item.start` ihn nimmt. */
type GlanceSource = NonNullable<Parameters<Item['start']>[5]>

interface NativeStartOptions {
  /** Der Grundkontext der Arbeitsstände; ohne geht der Auftrag, wie er ist. */
  gate?: ContextGate | undefined
  /** Ob der Auftrag noch gelten soll, zuletzt unmittelbar vor der Übergabe gefragt. */
  current: () => boolean
  permission?: (() => boolean) | undefined
  /** Der Blick des eigenen Fensters für einen Verweis „Bild“ im vorbereiteten Auftrag (agenten-zugriff/11). */
  glanceOf?: ((draft: NativeDraft) => GlanceSource | undefined) | undefined
  /** Ob ein Mensch die Belegung des Ordners sah; nur er teilt ihn mit anderen Schreibern (ADR 0024). */
  attended?: boolean
  /** Die Texte des Katalogs: Die erste Nachricht eines Chats im Gesprächsbaum sagt dem Agenten, was dieses Gespräch ist. */
  promptText?: PromptTextOf | undefined
}

export async function startNative(
  item: Item,
  input: NativeDraft,
  { gate, current, permission, glanceOf, attended = !input.after, promptText }: NativeStartOptions
) {
  // Der Grundkontext (M15, Ticket 58) entsteht im selben Schritt wie der Auftrag und wird dort geprüft.
  const prepared = gate ? await gate.prepare(item, input) : withoutContext(input)
  if ('reason' in prepared) return prepared
  const { branch, idea, conversation } = item.entry
  const opens = branch && !idea && conversation.history.length === 0
  const draft = { ...prepared.draft, ...(opens && { frame: promptText?.('main.frame') }) }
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
    reply = await item.start(draft, alive, attended, permission, handover, glanceOf?.(prepared.draft))
    if (locked && 'reason' in reply && reply.reason === 'permission-required') reply = { reason: 'wrong-request' }
    return reply
  } finally {
    await prepared.settle(reply, handedOver)
  }
}
