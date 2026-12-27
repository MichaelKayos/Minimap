import { computed, ref } from 'vue'
import type { ChangeChat, ChatWriteResult } from '../../../shared/agent-inbox/chat-writes'
import type { Delivery, DeliveryCommandResult } from '../../../shared/agent-inbox/delivery'
import { chatMenu, type ChatMenuAction } from '../agent-inbox/chat-menu'
import { pendingForChat } from '../agent-inbox/delivery-state'
import type { InboxThread } from '../agent-inbox/threads'
import type { ConfirmQuestion } from '../stores/dialogs'
import { createBusy } from './use-busy'
import { useMessages } from './use-i18n'

interface ChatState {
  thread: () => InboxThread
  paused: () => boolean
  muted: () => boolean
  /** Ob es eine eingehende Nachricht gibt, die „Als ungelesen markieren“ treffen kann. */
  incoming: () => boolean
  openQuestions: () => number
}

/** Was die Aktionen schreiben und fragen; die Komponente reicht Stores und Popover herein. */
export interface ChatActionServices {
  change: (input: ChangeChat) => Promise<ChatWriteResult>
  pause: (threadId: string, paused: boolean) => Promise<DeliveryCommandResult>
  deliveries: () => Promise<{ deliveries: Delivery[] } | undefined>
  confirm: (question: ConfirmQuestion) => Promise<boolean>
  /** Schließt das Menü. */
  close: () => void
  unread: () => void
  toggleMute: () => void
  reveal: () => void
}

/**
 * Aktionen am Chat im Menü und in der Fußzeile eines archivierten Chats: umbenennen, pausieren,
 * archivieren, wieder öffnen, löschen. Ändern und Pausieren teilen sich einen Riegel; Archivieren
 * und Löschen fragen erst und ändern dann.
 */
export function useInboxChatActions(state: ChatState, services: ChatActionServices) {
  const t = useMessages()
  const words = computed(() => t.value.inbox.chatWrites)
  const { busy, run } = createBusy()
  const renaming = ref(false)
  const title = ref('')
  const failed = ref(false)

  async function change(change: ChangeChat['change']): Promise<void> {
    await run(async () => {
      const threadId = state.thread().id
      failed.value = false
      services.close()
      const result = await services.change({ threadId, change })
      failed.value = 'reason' in result
      if (!failed.value) renaming.value = false
    })
  }

  async function togglePaused(): Promise<void> {
    await run(async () => {
      services.close()
      const result = await services.pause(state.thread().id, !state.paused())
      failed.value = 'reason' in result
    })
  }

  function rename(): void {
    title.value = state.thread().title
    services.close()
    failed.value = false
    renaming.value = true
  }

  async function archive(): Promise<void> {
    services.close()
    const saved = await services.deliveries()
    const pending = pendingForChat(saved?.deliveries ?? [], state.thread().id)
    const confirmed = await services.confirm({
      title: words.value.archiveTitle,
      action: words.value.archiveAction,
      body: words.value.archiveOpen(state.openQuestions(), pending),
      name: 'chat-archive-question'
    })
    if (confirmed) await change({ kind: 'archive' })
  }

  async function remove(): Promise<void> {
    services.close()
    const confirmed = await services.confirm({
      title: words.value.deleteTitle,
      action: words.value.deleteAction,
      body: state.thread().title,
      name: 'chat-delete-question',
      destructive: true
    })
    if (confirmed) await change({ kind: 'delete' })
  }

  const runs: Record<ChatMenuAction, () => void | Promise<void>> = {
    reopen: () => change({ kind: 'reopen' }),
    reveal: () => services.reveal(),
    remove,
    unread: () => services.unread(),
    toggleMute: () => services.toggleMute(),
    rename,
    togglePaused,
    archive
  }
  const menu = computed(() =>
    chatMenu({
      open: state.thread().lifecycle === 'open',
      incoming: state.incoming(),
      muted: state.muted(),
      paused: state.paused(),
      busy: busy.value
    }).map((entry) => ({ ...entry, run: runs[entry.action] }))
  )
  const menuFailed = computed(() => failed.value && !renaming.value)
  const renameDisabled = computed(() => !title.value.trim() || busy.value)

  return { busy, renaming, title, failed, menu, menuFailed, renameDisabled, change, remove }
}
