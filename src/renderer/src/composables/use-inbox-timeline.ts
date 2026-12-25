import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { isIncoming, type InboxRow } from '../agent-inbox/threads'
import { awayFromEnd } from '../sessions/reading'
import { useInboxAgents } from '../stores/inbox-agents'
import { useInboxDelivery } from '../stores/inbox-delivery'
import { useInboxViewStore } from '../stores/inbox-view'
import { observeInboxMessages } from './use-inbox-visibility'

/** Beim Zurücklesen verschieben neue Nachrichten weder Leseposition noch Fokus. */
export function useInboxTimeline(timeline: Ref<HTMLElement | null>, row: () => InboxRow) {
  const memory = useInboxViewStore()
  const agents = useInboxAgents()
  const delivery = useInboxDelivery()
  const away = ref(false)
  const tail = ref<string>()
  const thread = computed(() => row().thread)
  const unread = computed(() =>
    thread.value.messages.filter((message) => isIncoming(message) && !memory.seen.has(message.id))
  )
  const firstNew = computed(() => unread.value[0]?.id)
  const last = computed(() => thread.value.messages.at(-1)?.id)
  const messageElements = () => Array.from(timeline.value?.querySelectorAll<HTMLElement>('[data-inbox-message]') ?? [])
  let timer: ReturnType<typeof setTimeout> | undefined
  let stop: (() => void) | undefined
  let pending: { id: string; value: number } | undefined

  function flush() {
    clearTimeout(timer)
    if (pending) memory.update({ kind: 'position', ...pending })
    pending = undefined
  }
  function scroll() {
    const box = timeline.value
    if (!box?.clientHeight) return
    const reading = awayFromEnd(box)
    if (reading && !away.value) tail.value = last.value
    away.value = reading
    pending = { id: thread.value.id, value: Math.max(0, box.scrollTop) }
    clearTimeout(timer)
    timer = setTimeout(flush, 250)
  }
  function end() {
    const box = timeline.value
    if (box) box.scrollTop = box.scrollHeight
    away.value = false
  }
  function jump(id: string, focus = false) {
    const element = messageElements().find((el) => el.dataset['inboxMessage'] === id)
    const fold = element?.closest('details')
    if (fold) fold.open = true
    element?.scrollIntoView?.({ block: 'center' })
    if (focus) element?.focus({ preventScroll: true })
    scroll()
  }
  function initial() {
    const box = timeline.value
    if (!box?.clientHeight) return
    if (firstNew.value) {
      jump(firstNew.value)
      return
    }
    const position = memory.state.positions[thread.value.id]
    if (position === undefined) end()
    else {
      box.scrollTop = position
      scroll()
    }
  }
  function observe() {
    stop?.()
    if (!timeline.value) return
    const incoming = new Set(thread.value.messages.filter(isIncoming).map((m) => m.id))
    stop = observeInboxMessages(
      timeline.value,
      messageElements().filter((el) => incoming.has(el.dataset['inboxMessage'] ?? '')),
      (id) => {
        if (!memory.seen.has(id)) memory.mark([id], true)
      }
    )
  }
  watch([() => thread.value.id, last], async ([id], [previous]) => {
    const changed = id !== previous
    if (changed) flush()
    const follow = !away.value
    await nextTick()
    if (changed) {
      away.value = false
      initial()
    } else if (follow) end()
    observe()
  })
  // Der Stand unter den Nachrichten macht den Verlauf höher, ohne dass eine Nachricht kommt. Gemessen wird vor dem
  // Zeichnen: Wer eben erst hochgescrollt hat, dessen Ereignis steht vielleicht noch aus.
  watch([() => agents.agents, () => delivery.snapshot], async () => {
    const box = timeline.value
    if (!box?.clientHeight || away.value || awayFromEnd(box)) return
    const height = box.scrollHeight
    await nextTick()
    if (box.scrollHeight > height) end()
  })
  let resize: ResizeObserver | undefined
  onMounted(() => {
    initial()
    observe()
    let hidden = !timeline.value?.clientHeight
    if (typeof ResizeObserver === 'undefined' || !timeline.value) return
    resize = new ResizeObserver(() => {
      const visible = !!timeline.value?.clientHeight
      if (visible && hidden) initial()
      hidden = !visible
    })
    resize.observe(timeline.value)
  })
  onBeforeUnmount(() => {
    flush()
    stop?.()
    resize?.disconnect()
  })
  async function focusMessage(id: string) {
    await nextTick()
    jump(id, true)
  }
  const arrivals = computed(() => {
    if (!away.value) return []
    const cutoff = thread.value.messages.findIndex((m) => m.id === tail.value)
    return thread.value.messages.slice(cutoff + 1).filter((m) => isIncoming(m) && !memory.seen.has(m.id))
  })
  return { end, scroll, focusMessage, firstNew, arrivals }
}
