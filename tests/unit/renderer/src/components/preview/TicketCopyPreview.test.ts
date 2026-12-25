import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import type { FilePreview as Preview } from '@src/shared/explorer'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import TicketCopyPreview from '@src/renderer/src/components/preview/TicketCopyPreview.vue'
import { worker } from './file-preview-worker.testutil'

// Der Arbeits-Thread färbt nur ein (`file-preview-worker.testutil.ts`).
vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)

const PATH = '.scratch/alpha/issues/23-t.md'
const text = (value: string): Preview => ({ kind: 'text', text: value, truncated: false, hash: 'h1' })

const views: VueWrapper[] = []
afterEach(() => {
  for (const view of views.splice(0)) view.unmount()
  worker.html = undefined
})

type Answer = Awaited<ReturnType<ReturnType<typeof createFakeApi>['workflow']['showTicketCopy']>>

async function open(answer: Answer | Error = { kind: 'shown', worktree: '/repo.worktrees/alpha' }) {
  const api = createFakeApi()
  if (answer instanceof Error) api.workflow.showTicketCopy.mockRejectedValue(answer)
  else api.workflow.showTicketCopy.mockResolvedValue(answer)
  const mounted = mountWithApp(TicketCopyPreview, {
    props: { path: PATH, worktree: '/repo.worktrees/alpha', pane: 'p2' },
    stubs: { MarkdownView: { props: ['html'], template: '<div class="markdown" v-html="html" />' } },
    api
  })
  views.push(mounted.wrapper)
  await flushPromises()
  const send = async (preview: Preview, slot = 'p2') => {
    mounted.api.emit('preview.update', { slot, path: PATH, preview })
    await flushPromises()
  }
  return { ...mounted, send }
}

describe('TicketCopyPreview: die Worktree-Kopie eines Tickets in der Vorschau (worktree-management/23)', () => {
  it('fragt den Hauptprozess nach der Kopie für sein Feld und zeigt sie dargestellt, nur lesend', async () => {
    worker.html = () => '<h1>Kopie</h1>'
    const { wrapper, api, send } = await open()
    expect(api.workflow.showTicketCopy).toHaveBeenCalledWith({ slot: 'p2', path: PATH })
    expect(api.preview.show).not.toHaveBeenCalled()
    await send(text('# Kopie'))
    expect(wrapper.get('.markdown').html()).toContain('<h1>Kopie</h1>')
    expect(wrapper.find('textarea').exists()).toBe(false)
  })

  it('nennt im Titel Namen und Worktree', async () => {
    const { wrapper } = await open()
    expect(wrapper.get('h1.name').text()).toBe('23-t.md')
    expect(wrapper.get('.bar .in-worktree .worktree-name').text()).toBe('alpha')
  })

  it('beachtet Stände eines anderen Feldes nicht', async () => {
    worker.html = () => '<p>fremd</p>'
    const { wrapper, send } = await open()
    await send(text('fremd'), 'p1')
    expect(wrapper.find('.markdown').exists()).toBe(false)
  })

  it('gilt keine Kopie mehr, sagt es das, statt die Datei im Hauptordner zu zeigen', async () => {
    const { wrapper } = await open({ kind: 'main' })
    expect(wrapper.text()).toContain('Diese Datei gibt es nicht (mehr).')
  })

  it('scheitert die Anfrage, bleibt es nicht beim Lesen, sondern sagt den Grund', async () => {
    const { wrapper } = await open(new Error('weg'))
    expect(wrapper.find('.nothing').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Wird gelesen')
  })

  it('nennt den Worktree, aus dem der Hauptprozess liest, nicht den aus der Seite', async () => {
    const { wrapper } = await open({ kind: 'shown', worktree: '/repo.worktrees/beta' })
    expect(wrapper.get('.bar .in-worktree .worktree-name').text()).toBe('beta')
  })

  it('Esc führt zurück; ein vergrößertes Feld stellt zuerst die Anordnung wieder her', async () => {
    const { wrapper } = await open()
    const restore = vi.spyOn(useViewPanesStore(), 'restore').mockReturnValueOnce(true)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
    expect(restore).toHaveBeenCalled()
    expect(wrapper.emitted('back')).toBeUndefined()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
    expect(wrapper.emitted('back')).toHaveLength(1)
  })

  it('räumt beim Schließen den Slot seines Feldes', async () => {
    const { wrapper, api } = await open()
    expect(api.listeners('preview.update')).toBe(1)
    wrapper.unmount()
    views.splice(0)
    expect(api.listeners('preview.update')).toBe(0)
    expect(api.preview.show).toHaveBeenLastCalledWith({ slot: 'p2' })
  })

  it('„Im Standardprogramm öffnen“ öffnet die Kopie über den Hauptprozess; scheitert es, sagt es ein Hinweis', async () => {
    const { wrapper, api, send } = await open()
    await send({ kind: 'none' })
    const notice = vi.spyOn(useNoticesStore(), 'showNotice').mockImplementation(() => undefined)
    api.workflow.openTicketFile.mockResolvedValue({ kind: 'failed' })
    await wrapper.get('.nothing button').trigger('click')
    await flushPromises()
    expect(api.workflow.openTicketFile).toHaveBeenCalledWith({ path: PATH })
    expect(notice).toHaveBeenCalledWith('Die Ticketdatei ließ sich nicht öffnen.')
  })
})

describe('TicketCopyPreview mit `worktreeFile`: Programmcode eines Worktrees neben dem Ordner (worktree-management/16)', () => {
  async function openFile(answer: 'shown' | 'unknown' = 'shown') {
    const api = createFakeApi()
    api.git.showWorktreeFile.mockResolvedValue({ kind: answer })
    const mounted = mountWithApp(TicketCopyPreview, {
      props: { path: 'src/main.ts', worktree: '/repo.worktrees/alpha', pane: 'p2', worktreeFile: true },
      api
    })
    views.push(mounted.wrapper)
    await flushPromises()
    return mounted
  }

  it('nennt den Worktree selbst, ohne Hinweise an Tickets der Erweiterungen (erweiterungen/26, Offen 2a)', async () => {
    const { wrapper } = await openFile()
    expect(wrapper.findAll('.bar .in-worktree')).toHaveLength(1)
    expect(wrapper.get('.bar .in-worktree .worktree-name').text()).toBe('alpha')
  })

  it('fragt nach der Datei des Worktrees, nicht nach einer Kopie, und zeigt sie nur lesend', async () => {
    const { wrapper, api } = await openFile()
    expect(api.git.showWorktreeFile).toHaveBeenCalledWith({
      slot: 'p2',
      path: '/repo.worktrees/alpha',
      file: 'src/main.ts'
    })
    expect(api.workflow.showTicketCopy).not.toHaveBeenCalled()
    api.emit('preview.update', { slot: 'p2', path: 'src/main.ts', preview: text('export {}') })
    await flushPromises()
    expect(wrapper.text()).toContain('export {}')
    expect(wrapper.find('textarea').exists()).toBe(false)
  })

  it('ohne Vorschau bietet es kein „Im Standardprogramm öffnen“: Das System öffnet Programmcode nie', async () => {
    const { wrapper, api } = await openFile()
    api.emit('preview.update', { slot: 'p2', path: 'src/main.ts', preview: { kind: 'none' } })
    await flushPromises()
    expect(wrapper.find('.nothing').exists()).toBe(true)
    expect(wrapper.find('.nothing button').exists()).toBe(false)
  })

  it('kennt der Hauptprozess sie nicht, sagt es das', async () => {
    const { wrapper } = await openFile('unknown')
    expect(wrapper.text()).toContain('Diese Datei gibt es nicht (mehr).')
  })
})
