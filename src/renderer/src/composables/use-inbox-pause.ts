import { computed, ref } from 'vue'
import type { DeliveryCommandResult } from '../../../shared/agent-inbox/delivery'
import { useMessages } from './use-i18n'
import { useDialogsStore } from '../stores/dialogs'
import { useInboxDelivery } from '../stores/inbox-delivery'

/**
 * Pausieren, Notstopp und Pause je Agent der Inbox (app-rahmen/88, Plan Entscheidung 12): Kopfzeile und
 * Agentenverzeichnis lösen dieselben Befehle aus. Solange einer läuft, sperrt `busy` die Knöpfe; scheitert er,
 * steht `failed`. Bis die Zustellungen geladen sind, sperrt `blocked` Pausieren und Notstopp: Pausieren schreibt die
 * ganzen Einstellungen und schriebe sonst die Platzhalter über die gespeicherten Grenzen.
 */
export function useInboxPause() {
  const delivery = useInboxDelivery()
  const dialogs = useDialogsStore()
  const t = useMessages()
  const busy = ref(false)
  const failed = ref(false)
  const paused = computed(() => delivery.snapshot.settings.paused)
  const blocked = computed(() => busy.value || !delivery.loaded)

  async function run(command: () => Promise<DeliveryCommandResult>): Promise<void> {
    if (busy.value) return
    busy.value = true
    try {
      failed.value = 'reason' in (await command())
    } finally {
      busy.value = false
    }
  }
  function agentPaused(id: string): boolean {
    return !!delivery.snapshot.pausedAgents?.includes(id)
  }
  async function toggle(): Promise<void> {
    if (blocked.value) return
    await run(() => delivery.configure({ ...delivery.snapshot.settings, paused: !paused.value }))
  }
  function toggleAgent(id: string): Promise<void> {
    return run(() => delivery.manage({ action: 'agent', recipient: id, paused: !agentPaused(id) }))
  }
  /** Der Notstopp wirkt erst nach der Rückfrage. */
  async function stop(): Promise<void> {
    if (blocked.value) return
    const labels = t.value.inbox.delivery.settings
    const confirmed = await dialogs.confirm({
      title: labels.emergency,
      body: labels.stopDetail,
      action: t.value.inbox.delivery.actions.stop,
      name: 'inbox-stop-all'
    })
    if (confirmed) await run(() => delivery.manage({ action: 'emergency' }))
  }
  return { busy, blocked, failed, paused, agentPaused, toggle, toggleAgent, stop }
}
