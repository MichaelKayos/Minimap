import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import { nativeChangesResult } from '@src/shared/sessions/native-changes'
import type { WorktreeView } from '@src/shared/git/worktrees'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useGitBranchStore } from '@src/renderer/src/stores/git-branch'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { useExplorerStore } from '@src/renderer/src/stores/explorer'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import NativeEnvironment from '@src/renderer/src/components/sessions/NativeEnvironment.vue'

// Die Fake-API meldet Windows.
const root = 'C:/p/Minimap'
const snapshotOf = (providerId: string, sequence = 1) =>
  parse(nativeSnapshot, {
    sessionId: '027b2e9a-bffc-4d8c-89e2-10665685212b',
    providerId,
    accountId: 'user',
    threadId: 'demo',
    phase: 'free',
    sequence,
    lastRun: null
  })
const tree = (path: string, branch: string) =>
  ({ path, branch, base: null, owner: 'user', state: null, since: 0 }) as unknown as WorktreeView
const changed = (entry: string, state: string, added: string[] = ['neu'], removed: string[] = []) => ({
  entry,
  state,
  sequence: 1,
  origin: 'agent',
  version: 'v',
  before: null,
  after: null,
  hunks: [{ start: 1, added, removed }],
  actions: []
})

const repository = { name: 'MichaelKayos/Minimap', url: 'https://github.com/MichaelKayos/Minimap' }
const trees = ['a', 'b', 'c', 'd', 'e'].map((name) => tree(root + '/.wt/' + name, 'feature/' + name))
const defaults = {
  cwd: root,
  providerId: 'claude',
  files: [] as object[],
  instructions: [null, null] as (string | null)[],
  memory: true,
  git: true
}
async function setup(options: Partial<typeof defaults> & { active?: boolean } = {}) {
  const { cwd, providerId, files, instructions, memory, git } = { ...defaults, ...options }
  const folderFacts = vi.fn().mockResolvedValue({ value: { ...(git && { repository }), memory } })
  const changes = vi.fn().mockResolvedValue({
    value: parse(nativeChangesResult, { cwd, partial: false, turns: [], files })
  })
  const existingFiles = vi.fn().mockResolvedValue(instructions)
  const openMemory = vi.fn().mockResolvedValue({ value: true })
  const openExternal = vi.fn()
  const ctx = mountWithApp(NativeEnvironment, {
    props: { snapshot: snapshotOf(providerId), cwd, ...(options.active !== undefined && { active: options.active }) },
    api: { native: { folderFacts, changes, openMemory }, explorer: { existingFiles }, app: { openExternal } }
  })
  useEnvironmentStore().environment = { name: 'Minimap', path: root }
  useGitBranchStore().branch = git ? 'main' : null
  useWorktreesStore().worktrees = git ? trees : []
  await flushPromises()
  const rows = (name: string) => ctx.wrapper.findAll(`[data-row=${name}]`)
  return { ...ctx, folderFacts, changes, existingFiles, openMemory, openExternal, rows }
}
const mounted: { unmount(): void }[] = []
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount()
})

it('mit Git: Lokal, Ordner mit übergeordnetem Pfad, Branch, Repository, vier Worktrees und der Rest dahinter', async () => {
  const { wrapper, rows } = await setup({ instructions: ['AGENTS.md', null] })
  mounted.push(wrapper)
  const text = wrapper.text()
  expect(text).toContain('Lokal')
  expect(rows('folder')[0]!.text()).toBe('Minimap · C:/p')
  expect(rows('branch')[0]!.text()).toBe('main')
  expect(rows('repository')[0]!.text()).toBe('MichaelKayos/Minimap')
  expect(rows('worktree').map((row) => row.text())).toEqual(['afeature/a', 'bfeature/b', 'cfeature/c', 'dfeature/d'])
  await wrapper.get('.more').trigger('click')
  expect(rows('worktree')).toHaveLength(5)
  expect(wrapper.get('.more').text()).toBe('Weniger anzeigen')
  expect(rows('instructions')[0]!.text()).toBe('AnweisungenAGENTS.md')
  expect(rows('memory')[0]!.text()).toBe('Gedächtnis')
})

it('ohne Git: weder Branch noch Repository noch Worktrees', async () => {
  const { wrapper, rows } = await setup({ git: false })
  mounted.push(wrapper)
  expect(rows('folder')).toHaveLength(1)
  expect(rows('branch')).toHaveLength(0)
  expect(rows('repository')).toHaveLength(0)
  expect(rows('worktree')).toHaveLength(0)
})

it('im Worktree: dessen Ordner und Branch oben, der Hauptordner in der Liste', async () => {
  const { wrapper, rows } = await setup({ cwd: root + '/.wt/b' })
  mounted.push(wrapper)
  expect(rows('folder')[0]!.text()).toBe('b · C:/p/Minimap/.wt')
  expect(rows('branch')[0]!.text()).toBe('feature/b')
  expect(rows('worktree')[0]!.text()).toBe('Minimapmain')
  expect(rows('worktree').map((row) => row.text())).not.toContain('bfeature/b')
})

it('Anweisungen: CLAUDE.md, wenn AGENTS.md fehlt, im Ordner der Session', async () => {
  const { wrapper, rows, existingFiles } = await setup({
    cwd: root + '/.wt/a',
    instructions: [null, '.wt/a/CLAUDE.md']
  })
  mounted.push(wrapper)
  expect(existingFiles).toHaveBeenLastCalledWith(['.wt/a/AGENTS.md', '.wt/a/CLAUDE.md'])
  expect(rows('instructions')[0]!.text()).toBe('AnweisungenCLAUDE.md')
  const show = vi.spyOn(useViewOpenStore(), 'showFile').mockResolvedValue(true)
  await rows('instructions')[0]!.trigger('click')
  await flushPromises()
  expect(show).toHaveBeenCalledWith('.wt/a/CLAUDE.md', undefined)
})

it('Hinzufügen öffnet eine neue AGENTS.md, ohne etwas zu schreiben', async () => {
  const { wrapper, api } = await setup({ cwd: root + '/.wt/a' })
  mounted.push(wrapper)
  const show = vi.spyOn(useViewOpenStore(), 'showFile').mockResolvedValue(true)
  vi.spyOn(useViewTabsStore(), 'paneOfFile').mockReturnValue('p1')
  await wrapper.get('[data-action=add]').trigger('click')
  await flushPromises()
  expect(useEditingStore().isNewFile('.wt/a/AGENTS.md')).toBe(true)
  expect(show).toHaveBeenCalledWith('.wt/a/AGENTS.md', undefined)
  expect(api.preview.save).not.toHaveBeenCalled()
})

it('Codex: keine Zeile Gedächtnis', async () => {
  const { wrapper, rows, folderFacts } = await setup({ providerId: 'codex', memory: false })
  mounted.push(wrapper)
  expect(folderFacts).toHaveBeenCalled()
  expect(rows('memory')).toHaveLength(0)
})

it('Zeilen öffnen ihr Ziel: Ordner im Dateibaum, Branch in der Git-Leiste, Repository im Browser, Gedächtnis', async () => {
  const { wrapper, rows, openExternal, openMemory } = await setup({ cwd: root + '/.wt/b' })
  mounted.push(wrapper)
  const reveal = vi.spyOn(useExplorerStore(), 'showEntry').mockImplementation(() => {})
  await rows('folder')[0]!.trigger('click')
  expect(reveal).toHaveBeenLastCalledWith('.wt/b', true)
  await rows('worktree')[0]!.trigger('click')
  expect(reveal).toHaveBeenLastCalledWith('', true)
  await rows('branch')[0]!.trigger('click')
  await flushPromises()
  expect(useDrawerStore().rightContent).toBe('git')
  await rows('repository')[0]!.trigger('click')
  expect(openExternal).toHaveBeenCalledWith({ url: 'https://github.com/MichaelKayos/Minimap' })
  openMemory.mockResolvedValueOnce({ reason: 'unavailable' })
  await rows('memory')[0]!.trigger('click')
  await flushPromises()
  expect(openMemory).toHaveBeenCalledWith('027b2e9a-bffc-4d8c-89e2-10665685212b')
  expect(rows('memory')[0]!.text()).toContain('Nicht geöffnet')
})

it('Dateien: aus dem Umfang „Session“, mit Statuswort und Zeilen; gelöschte öffnen nicht', async () => {
  const { wrapper, changes } = await setup({
    files: [
      changed('src/alt.ts', 'deleted', [], ['a', 'b']),
      changed('src/neu.ts', 'added', ['x', 'y', 'z']),
      changed('README.md', 'modified', ['b'], ['a'])
    ]
  })
  mounted.push(wrapper)
  expect(changes).toHaveBeenCalledWith({ sessionId: '027b2e9a-bffc-4d8c-89e2-10665685212b', scope: 'session' })
  const files = wrapper.findAll('.file')
  expect(files.map((row) => row.text())).toEqual([
    'neu.ts · srcHinzugefügt+3 −0',
    'README.mdGeändert+1 −1',
    'alt.ts · srcGelöscht+0 −2'
  ])
  expect(files[2]!.attributes('disabled')).toBeDefined()
  const show = vi.spyOn(useViewOpenStore(), 'showFile').mockResolvedValue(true)
  await files[0]!.trigger('click')
  await flushPromises()
  expect(show).toHaveBeenCalledWith('src/neu.ts', undefined)
})

it('ohne Dateien kein Abschnitt Dateien', async () => {
  const { wrapper } = await setup()
  mounted.push(wrapper)
  expect(wrapper.find('[data-section=files]').exists()).toBe(false)
  expect(wrapper.find('.file').exists()).toBe(false)
})

it('ein gestreamter Stand derselben Phase lädt nicht neu, eine neue Phase schon', async () => {
  const { wrapper, folderFacts, changes, existingFiles } = await setup()
  mounted.push(wrapper)
  for (const mock of [folderFacts, changes, existingFiles]) mock.mockClear()
  for (let sequence = 2; sequence < 12; sequence++) await wrapper.setProps({ snapshot: snapshotOf('claude', sequence) })
  await flushPromises()
  expect(folderFacts).not.toHaveBeenCalled()
  expect(changes).not.toHaveBeenCalled()
  expect(existingFiles).not.toHaveBeenCalled()
  await wrapper.setProps({ cwd: root + '/.wt/a' })
  await flushPromises()
  expect(folderFacts).toHaveBeenCalledTimes(1)
})

it('eine späte Antwort überschreibt keine neuere', async () => {
  const { wrapper, folderFacts, rows } = await setup()
  mounted.push(wrapper)
  let first: (value: unknown) => void = () => undefined
  folderFacts.mockReturnValueOnce(new Promise((resolve) => (first = resolve)))
  folderFacts.mockResolvedValueOnce({
    value: { repository: { name: 'neu/neu', url: 'https://github.com/neu/neu' }, memory: true }
  })
  await wrapper.setProps({ cwd: root + '/.wt/a' })
  await wrapper.setProps({ cwd: root + '/.wt/b' })
  await flushPromises()
  first({ value: { repository: { name: 'alt/alt', url: 'https://github.com/alt/alt' }, memory: true } })
  await flushPromises()
  expect(rows('repository')[0]!.text()).toBe('neu/neu')
})

it('liest neu, wenn der Reiter wieder zu sehen ist', async () => {
  const { wrapper, changes } = await setup({ active: true })
  mounted.push(wrapper)
  changes.mockClear()
  await wrapper.setProps({ active: false })
  await flushPromises()
  expect(changes).not.toHaveBeenCalled()
  await wrapper.setProps({ active: true })
  await flushPromises()
  expect(changes).toHaveBeenCalledTimes(1)
})

it('verborgen liest der Reiter nichts, auch nicht nach einem neuen Ordner; beim Zeigen einmal alles', async () => {
  const { wrapper, folderFacts, changes, existingFiles } = await setup({ active: false })
  mounted.push(wrapper)
  await wrapper.setProps({ cwd: root + '/.wt/a' })
  await flushPromises()
  for (const mock of [folderFacts, changes, existingFiles]) expect(mock).not.toHaveBeenCalled()
  await wrapper.setProps({ active: true })
  await flushPromises()
  for (const mock of [folderFacts, changes, existingFiles]) expect(mock).toHaveBeenCalledTimes(1)
})

it('nach dem ersten Speichern der neuen AGENTS.md zeigt die Zeile die Datei statt „Hinzufügen“', async () => {
  const { wrapper, existingFiles, folderFacts, changes, rows } = await setup({ cwd: root + '/.wt/a' })
  mounted.push(wrapper)
  vi.spyOn(useViewOpenStore(), 'showFile').mockResolvedValue(true)
  vi.spyOn(useViewTabsStore(), 'paneOfFile').mockReturnValue('p1')
  await wrapper.get('[data-action=add]').trigger('click')
  await flushPromises()
  expect(useEditingStore().isNewFile('.wt/a/AGENTS.md')).toBe(true)
  existingFiles.mockResolvedValue(['.wt/a/AGENTS.md', null])
  folderFacts.mockClear()
  changes.mockClear()
  // So meldet das Feld das erste Speichern (`use-edit-model.ts`).
  useEditingStore().forgetNewFile('.wt/a/AGENTS.md')
  await flushPromises()
  expect(wrapper.find('[data-action=add]').exists()).toBe(false)
  expect(rows('instructions')[0]!.text()).toBe('AnweisungenAGENTS.md')
  // Nur die Anweisungen können sich geändert haben.
  expect(folderFacts).not.toHaveBeenCalled()
  expect(changes).not.toHaveBeenCalled()
})

it('ohne Feld für die neue Datei bleibt sie nicht „neu“', async () => {
  const { wrapper } = await setup({ cwd: root + '/.wt/a' })
  mounted.push(wrapper)
  vi.spyOn(useViewOpenStore(), 'showFile').mockResolvedValue(true)
  vi.spyOn(useViewTabsStore(), 'paneOfFile').mockReturnValue(undefined)
  await wrapper.get('[data-action=add]').trigger('click')
  await flushPromises()
  expect(useEditingStore().isNewFile('.wt/a/AGENTS.md')).toBe(false)
})

it('scheitert die Abfrage der Anweisungen, bietet die Zeile kein „Hinzufügen“ an', async () => {
  const existing = vi.fn().mockRejectedValue(Error('weg'))
  const ctx = mountWithApp(NativeEnvironment, {
    props: { snapshot: snapshotOf('claude'), cwd: root },
    api: {
      native: {
        folderFacts: vi.fn().mockResolvedValue({ value: { memory: false } }),
        changes: vi.fn().mockResolvedValue({ reason: 'missing' })
      },
      explorer: { existingFiles: existing }
    }
  })
  mounted.push(ctx.wrapper)
  useEnvironmentStore().environment = { name: 'Minimap', path: root }
  await flushPromises()
  expect(existing).toHaveBeenCalled()
  expect(ctx.wrapper.find('[data-action=add]').exists()).toBe(false)
})

it('Ordner außerhalb der Umgebung: die Zeile Anweisungen steht da, gesperrt, ohne „Hinzufügen“', async () => {
  const { wrapper, rows, existingFiles } = await setup({ cwd: 'D:/anders/notizen' })
  mounted.push(wrapper)
  expect(existingFiles).not.toHaveBeenCalled()
  expect(rows('instructions')).toHaveLength(1)
  expect(rows('instructions')[0]!.attributes('disabled')).toBeDefined()
  expect(wrapper.find('[data-action=add]').exists()).toBe(false)
})

it('mehrere Sessions: jede Überschrift hat ihre eigene Kennung', async () => {
  const files = [changed('a.ts', 'added')]
  const two = defineComponent(() => () => [
    h(NativeEnvironment, { snapshot: snapshotOf('claude'), cwd: root }),
    h(NativeEnvironment, { snapshot: snapshotOf('codex'), cwd: root })
  ])
  const { wrapper } = mountWithApp(two, {
    api: {
      native: {
        folderFacts: vi.fn().mockResolvedValue({ value: { memory: false } }),
        changes: vi
          .fn()
          .mockResolvedValue({ value: parse(nativeChangesResult, { cwd: root, partial: false, turns: [], files }) })
      },
      explorer: { existingFiles: vi.fn().mockResolvedValue([null, null]) }
    }
  })
  mounted.push(wrapper)
  useEnvironmentStore().environment = { name: 'Minimap', path: root }
  await flushPromises()
  const ids = wrapper.findAll('h3').map((heading) => heading.attributes('id'))
  expect(ids).toHaveLength(4)
  expect(new Set(ids).size).toBe(4)
  for (const section of wrapper.findAll('section'))
    expect(section.attributes('aria-labelledby')).toBe(section.get('h3').attributes('id'))
})
