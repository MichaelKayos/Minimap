import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorktreeGroupStore } from '@src/renderer/src/stores/worktree-group'
import SessionWorktree from '@src/renderer/src/components/sessions/SessionWorktree.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const path = '/projekte/demo.worktrees/karte'

describe('Worktree im Kopf einer Session (worktree-management/22, M15 74)', () => {
  it('der Name öffnet die Ansicht und links die Gruppe unter Arbeitsstände mit seiner Zeile', async () => {
    const { wrapper } = mountWithApp(SessionWorktree, {
      props: { worktree: { name: 'karte', state: '2 Commits voraus', branch: 'minimap/karte' }, path }
    })
    mounted = wrapper
    const focusRow = vi.spyOn(useWorktreeGroupStore(), 'focusRow').mockImplementation(() => {})
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(useViewStore().worktree).toEqual({ path })
    expect(focusRow).toHaveBeenCalledExactlyOnceWith(path)
  })

  it('ohne bekannten Worktree bleibt der Name Text', async () => {
    const { wrapper } = mountWithApp(SessionWorktree, {
      props: { worktree: { name: 'karte', state: '', branch: '' } }
    })
    mounted = wrapper
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
