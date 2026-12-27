/**
 * Der Hinweis der Worktrees an einem Ticket liest den Worktree selbst aus `TicketRef` (erweiterungen/26,
 * Entscheidung 7): Ist die Wurzel der gezeigten Fassung nicht der Ordner des Fensters, „im Worktree <Name>“.
 */
import { describe, expect, it } from 'vitest'
import type { HostInfo } from '@src/shared/host'
import { mountWithApp } from '@tests/unit/mount'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { ticketRef } from '@src/shared/workflow/ticket-ref'
import TicketWorktreeHint from '@src/renderer/src/components/worktrees/TicketWorktreeHint.vue'

const PATH = '.scratch/alpha/issues/23-t.md'

function mount(root: string, place: 'board' | 'details' | 'copy' = 'board') {
  const mounted = mountWithApp(TicketWorktreeHint, {
    props: { ticket: ticketRef(PATH, root, place) },
    api: { host: { id: 'linux' } as HostInfo }
  })
  useEnvironmentStore().environment = { name: 'repo', path: '/repo' } as never
  return mounted.wrapper
}

describe('TicketWorktreeHint mit TicketRef (erweiterungen/26)', () => {
  it('aus einem Worktree: „im Worktree alpha“', async () => {
    const wrapper = mount('/repo.worktrees/alpha')
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.in-worktree .worktree-name').text()).toBe('alpha')
  })

  it('aus dem Ordner des Fensters, auch mit Trennzeichen am Ende: nichts', async () => {
    for (const root of ['/repo', '/repo/']) {
      const wrapper = mount(root)
      await wrapper.vm.$nextTick()
      expect(wrapper.find('.in-worktree').exists()).toBe(false)
    }
  })
  it.each(['board', 'details', 'copy'] as const)(
    'an jedem Ort gleich (%s): Worktree ja, Ordner des Fensters nein',
    async (place) => {
      const inWorktree = mount('/repo.worktrees/alpha', place)
      const here = mount('/repo', place)
      await inWorktree.vm.$nextTick()
      expect(inWorktree.get('.in-worktree .worktree-name').text()).toBe('alpha')
      expect(here.find('.in-worktree').exists()).toBe(false)
    }
  )
})
