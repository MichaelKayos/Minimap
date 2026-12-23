/**
 * Der Prüfchat eines Tickets im Fenster: Gespräche der Prüfung über die Fähigkeit `review-threads` (erweiterungen/27).
 * Ohne Anbieter, oder wenn er `unavailable` antwortet, sind Liste und Gespräch nicht verfügbar, ohne Wurf; geht der
 * Anbieter aus, gilt das ohne Neustart.
 */
import { defineStore } from 'pinia'
import { computed, ref, shallowReactive, shallowRef, watch } from 'vue'
import type { ReviewNote } from '../../../shared/workflow/review-notes'
import { openQuestions, REVIEW_OWNER, type ReviewThread } from '../../../shared/workflow/review-thread'
import { useCapabilitiesStore } from './capabilities'
import { useDrawerStore } from './drawer'
import { useEnvironmentStore } from './environment'

export const useReviewChatStore = defineStore('review-chat', () => {
  const drawer = useDrawerStore()
  const capabilities = useCapabilitiesStore()
  const provider = () => capabilities.get('review-threads')
  const rows = shallowReactive(new Map<string, ReviewThread>())
  const selected = shallowRef<{ path: string; key?: string | undefined }>()
  const origin = shallowRef<{ path: string; note: ReviewNote; line: boolean }>()
  const environment = useEnvironmentStore()
  type Draft = { body: string; recipient: string }
  /**
   * Entwürfe je Projekt und Ticketpfad (M15, Ticket 77; D50): Derselbe relative Pfad in einem
   * anderen Projekt ist ein anderes Ticket und bekommt nie dessen Entwurf.
   */
  const draftsByFolder = new Map<string, Map<string, Draft>>()
  const drafts = computed(() => {
    const folder = environment.environment?.path ?? ''
    let found = draftsByFolder.get(folder)
    if (!found) draftsByFolder.set(folder, (found = shallowReactive(new Map<string, Draft>())))
    return found
  })
  const paused = ref(false)
  const failed = ref(new Set<string>())
  const busy = ref(new Set<string>())
  const unavailable = ref(false)
  const requests = new Map<string, number>()
  const sending = new Map<string, { body: string; recipient: string; requestId: string }>()
  const paths = computed(() => [...rows.keys()])
  let wasOpen = false
  function thread(path: string) {
    const row = rows.get(path)
    if (!row) return
    const read = row.chatId ? provider()?.chat({ chatId: row.chatId }) : undefined
    const chat = read && 'value' in read ? read.value : null
    return { ...row, messages: chat?.messages ?? [], participants: chat?.participants }
  }
  function waiting(path: string) {
    const list = thread(path)?.messages ?? []
    const agents = new Set(list.flatMap((item) => (item.from === REVIEW_OWNER ? item.to : [])))
    const open = new Set([...agents].flatMap((id) => openQuestions(list, id)))
    return list.filter((item) => item.from === REVIEW_OWNER && item.expectsResponse && open.has(item))
  }
  async function refresh(path: string) {
    const requested = (requests.get(path) ?? 0) + 1
    requests.set(path, requested)
    const result = (await provider()?.read({ path })) ?? { reason: 'unavailable' }
    if (requests.get(path) !== requested) return
    if ('reason' in result) {
      failed.value.add(path)
      return
    }
    failed.value.delete(path)
    if (result.value) rows.set(path, result.value)
    else rows.delete(path)
  }
  async function list() {
    const data = (await provider()?.list()) ?? { reason: 'unavailable' }
    if ('reason' in data) {
      unavailable.value = true
      return
    }
    unavailable.value = false
    rows.clear()
    for (const row of data.value) rows.set(row.reference.ticket, row)
  }
  function open(path: string, key?: string) {
    if (!selected.value) wasOpen = drawer.rightExpanded
    drawer.revealRight()
    selected.value = { path, key }
    void refresh(path)
  }
  function close() {
    if (!selected.value) return
    selected.value = undefined
    if (drawer.rightExpanded && (!wasOpen || drawer.narrow)) drawer.toggleRight()
  }
  // Ein anderes Projekt hat eigene Threads: Der offene Prüfchat des bisherigen bleibt nicht sendebereit.
  watch(
    () => environment.environment?.path,
    () => {
      selected.value = undefined
      origin.value = undefined
    }
  )
  watch(
    () => drawer.rightExpanded,
    (visible) => {
      if (!visible) selected.value = undefined
    }
  )
  function requestFor(path: string, recipient: string, body: string) {
    const last = sending.get(path)
    return last?.body === body && last.recipient === recipient ? last.requestId : crypto.randomUUID()
  }

  async function send(path: string, recipient: string, body: string) {
    if (!recipient || !body.trim() || busy.value.has(path)) return false
    const row = rows.get(path)
    const box = drafts.value
    const draft = box.get(path)
    const requestId = row?.pending?.requestId ?? requestFor(path, recipient, body)
    sending.set(path, { body, recipient, requestId })
    busy.value.add(path)
    try {
      const reply = await provider()?.ask({ path, recipient, body, reference: row?.reference, requestId })
      await refresh(path)
      if (!reply || 'reason' in reply) return false
      if (rows.get(path)?.chatId !== reply.value.id) return false
      sending.delete(path)
      if (box.get(path) === draft) box.delete(path)
      return true
    } catch {
      return false
    } finally {
      busy.value.delete(path)
    }
  }
  /** Eine Frage, deren Zustellung offen blieb, gibt den Prüfchat wieder frei. */
  async function discard(path: string) {
    const pending = rows.get(path)?.pending
    const requestId = pending?.requestId
    if (!pending || !requestId || busy.value.has(path)) return false
    busy.value.add(path)
    try {
      const reply = await provider()?.discard({ path, requestId })
      await refresh(path)
      if (!reply || 'reason' in reply) return false
      sending.delete(path)
      // Der Text bleibt zum Ändern oder erneuten Senden stehen.
      if (!drafts.value.has(path)) drafts.value.set(path, { body: pending.body, recipient: pending.recipient })
      return true
    } catch {
      return false
    } finally {
      busy.value.delete(path)
    }
  }
  return {
    paused,
    rows,
    paths,
    failed,
    unavailable,
    busy,
    selected,
    origin,
    drafts,
    thread,
    waiting,
    list,
    open,
    close,
    refresh,
    send,
    discard
  }
})
