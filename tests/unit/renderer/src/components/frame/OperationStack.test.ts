import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { NOTICE_TTL, useNoticesStore } from '@src/renderer/src/stores/notices'
import OperationStack from '@src/renderer/src/components/frame/OperationStack.vue'
import { sid } from '@tests/fakes/session-id'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('OperationStack: Hinweise unten rechts (Feinschliff 16)', () => {
  it('zeigt ein gescheitertes Beenden mit der Ausgabe von claude; „Schließen“ nimmt den Hinweis weg', async () => {
    const { wrapper } = mountWithApp(OperationStack)
    useNoticesStore().showNotice('„Beenden scheitert“ ließ sich nicht beenden.', 'Error: could not reach the session')
    await nextTick()
    const notice = wrapper.get('aside[aria-label="Session-Vorgänge"] [role="status"]')
    expect(notice.get('p').text()).toBe('„Beenden scheitert“ ließ sich nicht beenden.')
    expect(notice.get('.notice-detail').text()).toBe('Error: could not reach the session')
    await notice.get('button').trigger('click')
    expect(wrapper.find('aside').exists()).toBe(false)
  })

  it('hält „Session beendet“ mit „Fortsetzen“, solange die Maus darauf liegt, und lässt es danach ablaufen', async () => {
    const { wrapper } = mountWithApp(OperationStack)
    useNoticesStore().showStopped(sid('s1'), 'Rückgängig-Probe', true)
    await nextTick()
    await wrapper.get('aside').trigger('mouseenter')
    vi.advanceTimersByTime(NOTICE_TTL.stop + 600)
    await nextTick()
    expect(wrapper.get('button.undo-stop').text()).toBe('Fortsetzen')
    await wrapper.get('aside').trigger('mouseleave')
    vi.advanceTimersByTime(NOTICE_TTL.stop)
    await nextTick()
    expect(wrapper.find('aside').exists()).toBe(false)
  })
})
