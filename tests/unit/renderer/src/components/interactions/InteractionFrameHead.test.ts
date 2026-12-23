// Ticket 12 (Q63): Der Kopf des Rahmens nennt eine neue Fassung in der Veröffentlichungsprüfung als eigenes Wort neben
// dem Statuswort; ohne neue Fassung steht dort nichts.
import { describe, expect, it } from 'vitest'
import InteractionFrameHead from '@src/renderer/src/components/interactions/InteractionFrameHead.vue'
import type { FrameItem } from '@src/shared/interactions/frame'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const item: FrameItem = {
  interactionId: 'i1',
  version: 1,
  title: 'Navigation vergleichen',
  sessionId: sid('s1'),
  state: 'pending',
  question: { id: 'layout', options: [{ id: 'top', label: 'Kopfleiste' }] }
}

describe('InteractionFrameHead', () => {
  it('zeigt Prüfung und Sperre einer neuen Fassung als Wort, sonst nichts', async () => {
    const { wrapper: plain } = mountWithApp(InteractionFrameHead, { props: { item, session: undefined } })
    expect(plain.find('[data-test="next-version"]').exists()).toBe(false)
    const { wrapper: checking } = mountWithApp(InteractionFrameHead, {
      props: { item: { ...item, nextVersion: 'checking' }, session: undefined }
    })
    expect(checking.get('[data-test="next-version"]').text()).toBe('Neue Fassung wird geprüft')
    expect(checking.get('[data-test="status-word"]').text()).toBe('Offen')
    const { wrapper: blocked } = mountWithApp(InteractionFrameHead, {
      props: { item: { ...item, nextVersion: 'blocked' }, session: undefined }
    })
    expect(blocked.get('[data-test="next-version"]').text()).toBe('Neue Fassung gesperrt')
  })
})
