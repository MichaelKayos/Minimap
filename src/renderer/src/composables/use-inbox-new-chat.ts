import { computed, ref } from 'vue'
import type { ChatWriteResult, NewChatInput } from '../../../shared/agent-inbox/chat-writes'
import type { ConfirmQuestion } from '../stores/dialogs'
import { createBusy } from './use-busy'
import { useMessages } from './use-i18n'

interface NewChatState {
  draft: () => NewChatInput
  /** Der Schlüssel gegen doppeltes Anlegen; neu mit jeder Änderung am Entwurf. */
  key: () => string
  title: () => string
  /** Ob der gespeicherte Entwurf geladen ist. */
  ready: () => boolean
}

/** Was „Senden“ schreibt und fragt; die Komponente reicht Stores, Dialog und Ereignis herein. */
export interface NewChatServices {
  /** Ob es noch keinen Chat gibt; dann folgt die Frage nach dem Ignorieren. */
  first: () => boolean
  saveDraft: () => Promise<unknown>
  clearDraft: () => Promise<unknown>
  create: (input: NewChatInput) => Promise<ChatWriteResult>
  created: (id: string) => void
  ignoreOffered: () => Promise<boolean>
  confirm: (question: ConfirmQuestion) => Promise<boolean>
  ignore: () => Promise<unknown>
}

/**
 * „Senden“ im Dialog „Neuer Chat“ (infrastructure/24): sichert den Entwurf, legt den Chat an, leert
 * den Entwurf und meldet die ID. Belegt ist der Dialog nur, solange gesichert und angelegt wird.
 * Nach dem ersten Chat eines Ordners fragt er einmal, ob `.minimap/chats/` ins `.gitignore` soll.
 */
export function useInboxNewChat(state: NewChatState, services: NewChatServices) {
  const t = useMessages()
  const words = computed(() => t.value.inbox.chatWrites)
  const { busy, run } = createBusy()
  const failed = ref(false)
  const canSend = computed(
    () => state.ready() && !busy.value && !!state.draft().body.trim() && state.draft().to.length > 0
  )

  async function offerIgnore(first: boolean): Promise<void> {
    if (!first || !(await services.ignoreOffered())) return
    const confirmed = await services.confirm({
      title: words.value.ignoreTitle,
      action: words.value.ignoreAction,
      body: words.value.ignoreBody,
      name: 'chat-ignore-question'
    })
    if (confirmed) await services.ignore()
  }

  async function send(): Promise<void> {
    if (!canSend.value) return
    const first = services.first()
    const result = await run(async () => {
      failed.value = false
      await services.saveDraft()
      return services.create({
        ...state.draft(),
        idempotencyKey: state.key(),
        title: state.title().trim() || undefined
      })
    })
    if (!result) return
    if ('reason' in result) {
      failed.value = true
      return
    }
    await services.clearDraft()
    services.created(result.id)
    await offerIgnore(first)
  }

  return { busy, failed, canSend, send }
}
