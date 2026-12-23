// Gesamtreview S4: Warum die Rückfrage an einer Karte im nativen Chat nicht geht, steht als Wort, nicht nur als Titel.
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, provide, ref, type PropType } from 'vue'
import NativeInteractionCard from '@src/renderer/src/components/interactions/NativeInteractionCard.vue'
import { chatBridgeKey } from '@src/renderer/src/composables/use-chat-bridge'
import type { ChatState } from '@src/renderer/src/sessions/composer-intent'
import { useInteractionsStore } from '@src/renderer/src/stores/interactions'
import type { FrameItem } from '@src/shared/interactions/frame'
import { sid } from '@tests/fakes/session-id'
import { mountWithApp } from '@tests/unit/mount'

const base: FrameItem = {
  interactionId: 'i1',
  version: 1,
  sessionId: sid('s1'),
  state: 'pending',
  question: { id: 'layout', text: 'Welche Leiste?', options: [{ id: 'side', label: 'Seitenleiste' }] }
}

const InChat = defineComponent({
  props: {
    item: { type: Object as PropType<FrameItem>, required: true },
    state: { type: String as PropType<ChatState>, required: true }
  },
  setup(props) {
    provide(chatBridgeKey, {
      sessionId: sid('s1'),
      state: ref(props.state),
      begin: () => {},
      sendText: async () => true
    })
    return () => h(NativeInteractionCard, { item: props.item, kind: 'decision' })
  }
})

async function card(item: FrameItem, state: ChatState) {
  const { wrapper } = mountWithApp(InChat, { props: { item, state } })
  useInteractionsStore().items = [item]
  await flushPromises()
  return wrapper
}

const askButton = (wrapper: Awaited<ReturnType<typeof card>>) =>
  wrapper.findAll('.actions button').find((button) => button.text() === 'Rückfrage')!

describe('Gesperrte Rückfrage an der Karte im nativen Chat', () => {
  it('nennt den Grund als Wort, solange ein Auftrag läuft', async () => {
    const wrapper = await card({ ...base, state: 'answered' }, 'running')
    expect(askButton(wrapper).attributes('disabled')).toBeDefined()
    expect(askButton(wrapper).attributes('title')).toBeUndefined()
    const words = wrapper.findAll('[role="status"]').map((one) => one.text())
    expect(words).toEqual(['Rückfrage · Auftrag läuft'])
    wrapper.unmount()
  })

  it('nennt einen Grund, der Antwort und Rückfrage gleich sperrt, nur einmal', async () => {
    const wrapper = await card(base, 'observing')
    const words = wrapper.findAll('[role="status"]').map((one) => one.text())
    expect(words).toEqual(['Nur lesen'])
    wrapper.unmount()
  })

  it('nennt den Grund der Rückfrage, wenn an seiner Stelle ein Problem des Versands steht', async () => {
    const wrapper = await card(base, 'observing')
    useInteractionsStore().problems = { i1: 'unavailable' }
    await flushPromises()
    const words = wrapper.findAll('[role="status"]').map((one) => one.text())
    expect(words).toEqual(['Rückfrage · Nur lesen'])
    wrapper.unmount()
  })

  it('zeigt bei freier Session kein Wort', async () => {
    const wrapper = await card(base, 'free')
    expect(askButton(wrapper).attributes('disabled')).toBeUndefined()
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
    wrapper.unmount()
  })
})
