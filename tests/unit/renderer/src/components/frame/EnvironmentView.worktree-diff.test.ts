import { flushPromises, type DOMWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { contract } from '@src/shared/contract'
import { defaultConfig } from '@src/shared/workflow/config'
import type { Environment } from '@src/shared/environment'
import type { WorktreeDiffTarget } from '@src/shared/git/worktree-diff'
import type { WorktreeView } from '@src/shared/git/worktrees'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
import EnvironmentView from '@src/renderer/src/components/frame/EnvironmentView.vue'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSessionFilters } from '@src/renderer/src/stores/session-filters'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useWorktreeFilesStore } from '@src/renderer/src/stores/worktree-files'

// Der Weg Liste → Diff → Liste in der ganzen Umgebung (worktree-management/30, Q49, Q53, Q54).

vi.mock('@src/renderer/src/composables/use-terminal-font', async () => ({
  terminalFontReady: (await import('vue')).ref(true),
  loadTerminalFont: async () => undefined
}))

const stubs = {
  // Echt: Das Feld zieht aus der verborgenen Anordnung in die Detailansicht, sonst nähme es keinen Fokus.
  teleport: false,
  ShellTerminal: true,
  TerminalPane: true,
  FileExplorer: true,
  FilePreview: true,
  WorkflowView: true,
  TemplateSplitButton: true,
  SessionPicker: true,
  NewSessionDialog: true,
  EdgeDropZones: true,
  SidePanel: true
}

const environment = { name: 'demo', path: '/demo' } as Environment
const titles = { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Prüfen', closed: 'Zu' }
const PATH = '/demo.worktrees/karte'
const karte: WorktreeView = {
  path: PATH,
  branch: 'minimap/karte',
  base: 'main',
  owner: { kind: 'none' },
  state: { kind: 'ahead', commits: 1 },
  since: 1
}
const files = Array.from({ length: 25 }, (_, index) => ({
  path: `src/f${index}.ts`,
  from: null,
  change: index === 1 ? ('deleted' as const) : ('modified' as const),
  added: 1,
  deleted: 1
}))

/** Zwölf Commits, der neueste zuerst; der letzte steht hinter „und n weitere“. */
const commits = Array.from({ length: 12 }, (_, index) => ({
  hash: index.toString(16).repeat(40),
  author: 'Ada',
  time: 1_796_904_000_000 - index,
  subject: `Karte ${index}`
}))

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function view() {
  const pinia = createPinia()
  setActivePinia(pinia)
  useEnvironmentStore().environment = environment
  const fake = createFakeApi({
    host: { id: 'linux' },
    worktrees: {
      worktreeCommit: async () => ({ ok: true, body: 'Warum', files: files.slice(0, 22), fileCount: 22 })
    },
    git: {
      worktreeDetails: async ({ path }: { path: string | null }) => ({
        ok: true,
        ahead: 1,
        commits: path === null ? null : commits,
        files: path === null ? null : files,
        fileCount: path === null ? 0 : files.length,
        uncommitted: [{ path: 'offen.md', from: null, change: 'modified', staging: 'unstaged' }]
      }),
      worktreeDiff: async ({ comparison }: WorktreeDiffTarget) => ({
        ok: true,
        patch: '@@ -1 +1 @@\n-alt\n+neu\n',
        truncated: false,
        change: 'modified',
        from: null,
        lines: null,
        range: comparison.kind === 'branch' ? { base: 'main', tip: 'minimap/karte' } : null
      })
    },
    sessions: { list: () => Promise.resolve({ revision: 1, sessions: [] }) },
    newSession: { choices: () => Promise.resolve({ folder: '' }) }
  } as never)
  // Das Board liest die Konfiguration beim Einhängen; ohne Antwort schrieb jeder Fall einen TypeError auf stderr.
  fake.answer(contract.workflow.config, () => ({ config: defaultConfig(titles, 'P', 'F', 'B'), source: 'local' }))
  const { wrapper, api } = mountWithApp(EnvironmentView, {
    props: { environment },
    api: fake,
    pinia,
    stubs,
    attach: true
  })
  mounted = wrapper
  api.emit('git.worktreeSupport', 'git')
  api.emit('git.worktrees', [karte])
  await flushPromises()
  const open = async (path: string | null) => {
    await useSidebarActions().openWorktree(path)
    await flushPromises()
  }
  /** Das ± der Datei. */
  const diffButton = (path: string) => wrapper.get(`button[aria-label="Diff von ${path}"]`)
  const click = async (element: Omit<DOMWrapper<Element>, 'exists'>) => {
    ;(element.element as HTMLElement).focus()
    await element.trigger('click')
    await vi.dynamicImportSettled()
    await flushPromises()
  }
  return { wrapper, api, open, diffButton, click }
}

const focused = () => document.activeElement?.textContent?.replace(/\s+/g, ' ').trim()

describe('EnvironmentView: Diff einer Datei aus der Ansicht eines Worktrees (worktree-management/30)', () => {
  it('± öffnet den Diff mit dem Fokus im Feld; „◀ karte“ führt zurück, der Fokus auf die Datei', async () => {
    const { wrapper, api, open, diffButton, click } = await view()
    await open(PATH)
    await click(diffButton('src/f2.ts'))
    expect(api.git.worktreeDiff).toHaveBeenCalledWith({
      worktree: PATH,
      comparison: { kind: 'branch' },
      path: 'src/f2.ts'
    })
    const diff = wrapper.get('.worktree-diff')
    expect(diff.get('tr.added .text').text()).toBe('neu')
    expect(document.activeElement?.contains(diff.element)).toBe(true)
    expect(document.activeElement).not.toBe(document.body)
    await click(diff.get('button.back'))
    expect(useViewStore().view).toEqual({ kind: 'worktree', path: PATH })
    expect(wrapper.find('.worktree-diff').exists()).toBe(false)
    expect(focused()).toBe('src/f2.ts')
  })

  it('auch Esc und ✕ führen zur Datei; Filter und aufgeklappte Liste bleiben', async () => {
    const { wrapper, open, diffButton, click } = await view()
    await open(PATH)
    const list = () => wrapper.get('.worktree-files')
    await click(list().get('button.more'))
    expect(list().findAll('.file-row')).toHaveLength(25)
    await click(diffButton('src/f24.ts'))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
    await flushPromises()
    expect(focused()).toBe('src/f24.ts')
    expect(list().findAll('.file-row')).toHaveLength(25)

    await list().get('input[type="search"]').setValue('F24')
    await click(diffButton('src/f24.ts'))
    await click(wrapper.get('.worktree-diff [data-closes-pane]'))
    expect(list().findAll('.file-row')).toHaveLength(1)
    expect(list().get('.count').text()).toBe('1 von 25')
    expect(focused()).toBe('src/f24.ts')
  })

  it('der Filter gilt nur bis zum Wechsel des Worktrees', async () => {
    const { wrapper, open } = await view()
    await open(PATH)
    await wrapper.get('.worktree-files input').setValue('f3')
    await open(null)
    await open(PATH)
    expect((wrapper.get('.worktree-files input').element as HTMLInputElement).value).toBe('')
  })

  it('Esc leert zuerst das Suchfeld, der Statusfilter der Sessions bleibt; im leeren Feld hebt Esc ihn auf', async () => {
    const { wrapper, open } = await view()
    const status = () => useSessionFilters().selection.status ?? []
    await open(PATH)
    useSessionFilters().pickStatus('free')
    const field = wrapper.get('.worktree-files input')
    await field.setValue('f3')
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    field.element.dispatchEvent(escape)
    await flushPromises()
    expect((field.element as HTMLInputElement).value).toBe('')
    expect(escape.defaultPrevented).toBe(true)
    expect(status()).toEqual(['free'])
    await field.trigger('keydown', { key: 'Escape' })
    expect(status()).toEqual([])
  })

  it('eine gelöschte Datei hat nur ±; dort steht danach der Fokus', async () => {
    const { open, diffButton, click, wrapper } = await view()
    await open(PATH)
    await click(diffButton('src/f1.ts'))
    await click(wrapper.get('button.back'))
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Diff von src/f1.ts')
  })

  it('auch aus einem Diff, der in der Anordnung steht, hat danach seine Datei den Fokus', async () => {
    const { wrapper, open, diffButton, click } = await view()
    await open(PATH)
    await click(diffButton('src/f2.ts'))
    const main = useViewStore()
    await main.navigate({ type: 'split', edge: 'right' })
    await flushPromises()
    expect(main.view.kind).toBe('open')
    await click(wrapper.get('.worktree-diff button.back'))
    expect(main.view).toEqual({ kind: 'worktree', path: PATH })
    // Das Feld bleibt in der behaltenen Anordnung stehen.
    expect(wrapper.find('.worktree-diff').exists()).toBe(true)
    expect(focused()).toBe('src/f2.ts')
    expect(useWorktreeFilesStore().returnTo).toBeUndefined()
  })

  it('führt ein anderes Feld zur Ansicht, bekommt die Datei des Diffs den Fokus nicht', async () => {
    const { wrapper, open, diffButton, click } = await view()
    await open(PATH)
    await click(diffButton('src/f2.ts'))
    const main = useViewStore()
    await main.navigate({ type: 'split', edge: 'right' })
    await flushPromises()
    expect(main.activePane).not.toBe(wrapper.get('[data-pane]:has(.worktree-diff)').attributes('data-pane'))
    ;(document.activeElement as HTMLElement).blur()
    await open(PATH)
    expect(useWorktreeFilesStore().returnTo).toBeUndefined()
    expect(focused()).not.toBe('src/f2.ts')
  })

  it('im Hauptordner vergleicht der Diff der offenen Änderung mit HEAD', async () => {
    const { wrapper, api, open, diffButton, click } = await view()
    await open(null)
    await click(diffButton('offen.md'))
    expect(api.git.worktreeDiff).toHaveBeenCalledWith({
      worktree: null,
      comparison: { kind: 'uncommitted' },
      path: 'offen.md'
    })
    expect(wrapper.get('button.back').text()).toContain('Hauptordner')
    await click(wrapper.get('button.back'))
    expect(useViewStore().view).toEqual({ kind: 'worktree', path: null })
    expect(focused()).toBe('offen.md')
  })

  it('± in einem Commit: zurück ist er noch offen und der Fokus auf seiner Datei (34)', async () => {
    const { wrapper, api, open, diffButton, click } = await view()
    await open(PATH)
    const commit = () => wrapper.findAll('.worktree-commits li .commit-row')[1]!
    await click(commit())
    await click(wrapper.get('.commit-body button.more'))
    await click(diffButton('src/f21.ts in 11111111'))
    expect(api.git.worktreeDiff).toHaveBeenCalledWith({
      worktree: PATH,
      comparison: { kind: 'commit', hash: '1'.repeat(40) },
      path: 'src/f21.ts'
    })
    expect(wrapper.get('.worktree-diff .facts').text()).toContain('Commit 11111111')
    await click(wrapper.get('.worktree-diff button.back'))
    expect(commit().attributes('aria-expanded')).toBe('true')
    expect(focused()).toBe('src/f21.ts')
    // Nicht auf derselben Datei in „Geänderte Dateien“.
    expect(document.activeElement?.closest('.commit-body')).not.toBeNull()
    expect(api.worktrees.worktreeCommit).toHaveBeenCalledTimes(1)
  })

  it('entsteht die Ansicht neu, klappen Liste und Dateien des Commits bis zu seiner Datei auf (34)', async () => {
    const { wrapper, open, diffButton, click } = await view()
    await open(PATH)
    await click(wrapper.get('.worktree-commits > .section-body > button.more'))
    await click(wrapper.findAll('.commit-row')[11]!)
    await click(wrapper.get('.commit-body button.more'))
    await click(diffButton('src/f21.ts in bbbbbbbb'))
    const main = useViewStore()
    const mainOpen = useViewOpenStore()
    const target = main.active!.content
    await main.navigate({ type: 'grid' })
    await flushPromises()
    expect(wrapper.find('.worktree-commits').exists()).toBe(false)
    await mainOpen.showOverlay(target as never)
    await vi.dynamicImportSettled()
    await flushPromises()
    await click(wrapper.get('button.back'))
    expect(wrapper.findAll('.commit-row')[11]!.attributes('aria-expanded')).toBe('true')
    expect(focused()).toBe('src/f21.ts')
    expect(document.activeElement?.closest('.commit-body')).not.toBeNull()
  })

  it('ist der Commit inzwischen zu, hat er selbst den Fokus (34)', async () => {
    const { wrapper, open, click } = await view()
    await open(PATH)
    await useViewOpenStore().showOverlay({
      kind: 'worktreeDiff',
      target: { worktree: PATH, comparison: { kind: 'commit', hash: 'b'.repeat(40) }, path: 'src/f1.ts' }
    })
    await vi.dynamicImportSettled()
    await flushPromises()
    await click(wrapper.get('button.back'))
    expect(document.activeElement).toBe(wrapper.findAll('.commit-row')[11]!.element)
  })

  it('steht die Datei nicht mehr in der Liste, holt sie den Fokus auch später nicht', async () => {
    const { wrapper, open, click } = await view()
    await open(PATH)
    await useViewOpenStore().showOverlay({
      kind: 'worktreeDiff',
      target: { worktree: PATH, comparison: { kind: 'branch' }, path: 'src/weg.ts' }
    })
    await vi.dynamicImportSettled()
    await flushPromises()
    await click(wrapper.get('button.back'))
    expect(useWorktreeFilesStore().returnTo).toBeUndefined()
  })

  it('verschwindet der Worktree hinter dem Diff, bleibt der Diff stehen; danach folgt das ganze Raster', async () => {
    const { wrapper, api, open, diffButton, click } = await view()
    await open(PATH)
    await click(diffButton('src/f2.ts'))
    api.emit('git.worktrees', [])
    await flushPromises()
    expect(wrapper.find('.worktree-diff').exists()).toBe(true)
    await click(wrapper.get('button.back'))
    expect(useViewStore().view).toEqual({ kind: 'grid' })
  })

  it('aus der Vorschau zurück: Die Liste entsteht neu, klappt auf und gibt der Datei den Fokus', async () => {
    const { wrapper, open, click } = await view()
    await open(PATH)
    const main = useViewStore()
    const mainOpen = useViewOpenStore()
    await main.navigate({ type: 'grid' })
    await flushPromises()
    expect(wrapper.find('.worktree-files').exists()).toBe(false)
    await mainOpen.showOverlay({
      kind: 'worktreeDiff',
      target: { worktree: PATH, comparison: { kind: 'branch' }, path: 'src/f24.ts' }
    })
    await vi.dynamicImportSettled()
    await flushPromises()
    await click(wrapper.get('button.back'))
    expect(focused()).toBe('src/f24.ts')
  })
})
