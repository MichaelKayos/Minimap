// Ticket 18: Ein offener nativer Chat meldet seinen Sessionkanal für die Kommunikationsleiste an und beim Schließen
// wieder ab; ohne offenen Chat hat die Leiste keinen Kanal.
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref, shallowReactive } from 'vue'
import { useChatIntent } from '@src/renderer/src/composables/use-chat-intent'
import { useChatChannelsStore } from '@src/renderer/src/stores/chat-channels'
import { mountWithApp } from '@tests/unit/mount'
import type { SessionStatus } from '@src/shared/session'
import { sid } from '@tests/fakes/session-id'
import type { NativeRow } from '@src/renderer/src/sessions/native-timeline'

const sendText = vi.fn(async () => true)
const Chat = defineComponent({
  setup() {
    useChatIntent(
      sid('s1'),
      {
        observing: ref(false),
        disconnected: ref(false),
        status: ref<SessionStatus | undefined>('free'),
        busy: ref(false),
        rows: [],
        sendText
      },
      () => {}
    )
    return () => h('div')
  }
})

describe('Sessionkanal eines offenen Chats', () => {
  it('steht, solange der Chat steht, und schreibt über dessen Beitrag', async () => {
    const { wrapper } = mountWithApp(Chat)
    const channels = useChatChannelsStore()
    const channel = channels.of('s1')
    expect(channel?.state.value).toBe('free')
    await channel?.sendText('Hallo')
    expect(sendText).toHaveBeenCalledWith('Hallo')
    expect(channels.of('s2')).toBeUndefined()
    wrapper.unmount()
    expect(channels.of('s1')).toBeUndefined()
  })
})

describe('Interaktionsblöcke im Verlauf (native-agent-sessions/57)', () => {
  it('behält ihre Liste, wenn ein Textfragment die Antwortzeile ersetzt', () => {
    const rows = shallowReactive<NativeRow[]>([{ id: 'a1', kind: 'assistant', text: 'Erst', state: 'streaming' }])
    let anchored: { value: string[] } | undefined
    const Probe = defineComponent({
      setup() {
        const parts = { observing: ref(false), disconnected: ref(false), busy: ref(false), sendText }
        anchored = useChatIntent(
          sid('s3'),
          { ...parts, status: ref<SessionStatus | undefined>('free'), rows },
          () => {}
        ).anchored
        return () => h('div')
      }
    })
    const { wrapper } = mountWithApp(Probe)
    const before = anchored!.value
    rows[0] = { id: 'a1', kind: 'assistant', text: 'Erst dann', state: 'streaming' }
    expect(anchored!.value).toBe(before)
    wrapper.unmount()
  })
})
