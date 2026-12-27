import { afterEach, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { message } from '@tests/fakes/inbox-snapshot'
import InboxMessageBody from '@src/renderer/src/components/agent-inbox/InboxMessageBody.vue'
import source from '@src/renderer/src/components/agent-inbox/InboxMessageBody.vue?raw'
import { applyScopedStyle } from '../scoped-style.testutil'

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

it('gestaltet das dargestellte Markdown, in einer Nachricht wie in einer Übergabe (remote-control/04)', () => {
  cleanups.push(applyScopedStyle(InboxMessageBody, source))
  for (const entry of [message(1, { body: 'Eins' }), message(2, { kind: 'handoff', body: '# Ziel\n\nZwei' })]) {
    const { wrapper } = mountWithApp(InboxMessageBody, { props: { message: entry }, attach: true })
    cleanups.push(() => wrapper.unmount())
    const body = wrapper.get('.message-body')
    expect(getComputedStyle(body.element).marginTop).toBe('4px')
    expect(getComputedStyle(body.get('p').element).marginBottom).toBe('0px')
  }
})
