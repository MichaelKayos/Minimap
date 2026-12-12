import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WorktreeDetails from '@src/renderer/src/components/sessions/WorktreeDetails.vue'
import WorktreeFacts from '@src/renderer/src/components/sessions/WorktreeFacts.vue'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { git } from '@src/shared/contract/git'
import type { WorktreeDetails as Details } from '@src/shared/git/worktree-details'
import type { WorktreeView } from '@src/shared/git/worktrees'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const PATH = '/repo.worktrees/karte'
const HEAD = 'f7bf1b0b61470349f2b79768c434b663fef501f8'

const view = (changes: Partial<WorktreeView> = {}): WorktreeView => ({
  path: PATH,
  branch: 'minimap/feat/01-a',
  base: 'main',
  owner: { kind: 'none' },
  state: { kind: 'ahead', commits: 2 },
  since: 0,
  ...changes
})

const details = (changes: Partial<Details> = {}): Details => ({
  head: HEAD,
  locked: false,
  ahead: 2,
  behind: 1,
  commits: [
    { hash: HEAD, author: 'Ada Lovelace', time: Date.now() - 120_000, subject: 'Karte: zweite Fassung' },
    { hash: 'd'.repeat(40), author: 'Ada Lovelace', time: Date.now() - 3_600_000, subject: 'Karte: erste Fassung' }
  ],
  files: [
    { path: 'src/karte.ts', from: null, change: 'modified', added: 12, deleted: 3 },
    { path: 'weg.txt', from: null, change: 'deleted', added: 0, deleted: 1 }
  ],
  fileCount: 2,
  uncommitted: [{ path: 'neu.txt', from: null, change: 'untracked', staging: 'unstaged' }],
  ...changes
})

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

/** Die Ansicht des Worktrees `path`; `answer` beantwortet das Lesen. */
async function open(
  answer: (path: string | null) => Details | { reason: 'unknown' | 'git' } | Promise<never>,
  { path = PATH as string | null, hidden = false, views = [view()] } = {}
) {
  const api = createFakeApi()
  api.answer(git.worktreeDetails, ({ path: asked }) => {
    const result = answer(asked)
    if (result instanceof Promise) return result
    return 'reason' in result ? { ok: false, reason: result.reason } : { ok: true, ...result }
  })
  api.answer(git.openWorktreeFile, () => ({ ok: true }))
  const pinia = createPinia()
  setActivePinia(pinia)
  useWorktreesStore().worktrees = views
  const { wrapper } = mountWithApp(WorktreeDetails, {
    props: { path, environmentPath: '/repo', hidden },
    api,
    pinia
  })
  mounted = wrapper
  await flushPromises()
  return { wrapper, api, pinia }
}

const texts = (wrapper: { findAll(selector: string): { text(): string }[] }, selector: string) =>
  wrapper.findAll(selector).map((one) => one.text().replace(/\s+/g, ' '))

describe('Ansicht eines Worktrees: was passiert ist (worktree-management/16)', () => {
  it('zeigt Commits, geänderte Dateien und offene Änderungen mit Zahl und Wort', async () => {
    const { wrapper } = await open(() => details())
    expect(texts(wrapper, 'h2')).toEqual(['Commits2', 'Geänderte Dateien2', 'Offene Änderungen1'])
    expect(texts(wrapper, '.commit-row .subject')).toEqual(['Karte: zweite Fassung', 'Karte: erste Fassung'])
    expect(texts(wrapper, '.commit-row .hash')).toEqual(['f7bf1b0b', 'dddddddd'])
    expect(wrapper.get('.commit-row .author').text()).toBe('Ada Lovelace')
    expect(wrapper.get('.commit-row .when').text()).toBe('vor 2 Min.')
    expect(texts(wrapper, '.worktree-files .word')).toEqual(['geändert', 'gelöscht', 'nicht verfolgt'])
    expect(wrapper.get('.lines').attributes('aria-label')).toBe('12 hinzugefügt, 3 entfernt')
  })

  it('liest erst mit „Wird gelesen …“ und Kreis als Status', async () => {
    const { wrapper } = await open(() => new Promise<never>(() => {}))
    const reading = wrapper.get('.reading')
    expect(reading.attributes('role')).toBe('status')
    expect(reading.text()).toBe('Wird gelesen …')
    expect(reading.find('.spinner').exists()).toBe(true)
  })

  it('nennt einen Grund als Wort', async () => {
    const { wrapper } = await open(() => ({ reason: 'git' }))
    expect(wrapper.get('[role="alert"]').text()).toBe('Git nicht lesbar')
  })

  it('leer sagt es kurz; was Git nicht lesbar sagte, als Wort', async () => {
    const { wrapper } = await open(() => details({ commits: [], ahead: 0, files: [], fileCount: 0, uncommitted: null }))
    expect(texts(wrapper, '.empty')).toEqual(['Keine Commits', 'Keine Änderungen', 'nicht lesbar'])
  })

  it('der Hauptordner zeigt nur die offenen Änderungen', async () => {
    const { wrapper, api } = await open(() => details({ commits: null, files: null }), { path: null, views: [] })
    expect(texts(wrapper, 'h2')).toEqual(['Offene Änderungen1'])
    expect(api.git.worktreeDetails).toHaveBeenCalledWith({ path: null })
  })

  it('fehlt der Ordner, entfallen die offenen Änderungen', async () => {
    const { wrapper } = await open(() => details({ uncommitted: null }), {
      views: [view({ state: { kind: 'missing' } })]
    })
    expect(texts(wrapper, 'h2')).toEqual(['Commits2', 'Geänderte Dateien2'])
  })

  it('Programmcode neben dem Ordner öffnet nur lesend in einem Feld, nie mit dem System; eine gelöschte ist kein Knopf', async () => {
    const { wrapper, api } = await open(() => details())
    const rows = wrapper.findAll('.file-row')
    expect(rows.map((row) => row.element.tagName)).toEqual(['BUTTON', 'SPAN', 'BUTTON'])
    const opened = vi.spyOn(useViewStore(), 'open').mockResolvedValue(true)
    await rows[0]!.trigger('click')
    await flushPromises()
    expect(opened).toHaveBeenCalledWith({ kind: 'worktreeFile', path: 'src/karte.ts', worktree: PATH })
    expect(api.git.openWorktreeFile).not.toHaveBeenCalled()
  })

  it('im Hauptordner öffnet ein Klick die Vorschau', async () => {
    const { wrapper } = await open(() => details(), { path: null, views: [] })
    const showFile = vi.spyOn(useViewStore(), 'showFile').mockResolvedValue()
    await wrapper.get('button.file-row').trigger('click')
    expect(showFile).toHaveBeenCalledWith('neu.txt')
  })

  it('lange Listen zeigen „und n weitere“, ein Klick klappt sie auf', async () => {
    const many = Array.from({ length: 25 }, (_, index) => ({
      path: `f${index}.txt`,
      from: null,
      change: 'added' as const,
      added: 1,
      deleted: 0
    }))
    const { wrapper } = await open(() => details({ files: many, fileCount: 25 }))
    const files = () => wrapper.findAll('.worktree-files')[0]!
    expect(files().findAll('.file-row')).toHaveLength(20)
    await files().get('button.more').trigger('click')
    expect(files().findAll('.file-row')).toHaveLength(25)
    expect(files().find('.more').exists()).toBe(false)
  })

  it('liest neu, wenn der Beobachter meldet, aber nicht, solange die Übersicht verborgen ist', async () => {
    const { wrapper, api } = await open(() => details(), { hidden: true })
    expect(api.git.worktreeDetails).not.toHaveBeenCalled()
    await wrapper.setProps({ hidden: false })
    await flushPromises()
    expect(api.git.worktreeDetails).toHaveBeenCalledTimes(1)
    // Wie die Meldung des Beobachters: eine neue Liste, hier mit einem neuen Commit.
    useWorktreesStore().worktrees = [view({ head: 'e'.repeat(40) })]
    await flushPromises()
    expect(api.git.worktreeDetails).toHaveBeenCalledTimes(2)
  })
})

describe('Kopf der Ansicht: Commit, Zeit, zurück, Ordner (worktree-management/16)', () => {
  it('zeigt die Angaben aus derselben Lesung und kopiert den Pfad', async () => {
    const { api, pinia } = await open(() => details({ locked: true }))
    const { wrapper } = mountWithApp(WorktreeFacts, { props: { path: PATH, folder: PATH }, api, pinia })
    const parts = wrapper.findAll('.worktree-facts > :not(.separator, .place), .place > *').map((one) => one.text())
    expect(parts).toEqual(['f7bf1b0b', 'vor 2 Min.', '1 Commit zurück', 'gesperrt', PATH, 'Pfad kopieren'])
    await wrapper.get('button.copy').trigger('click')
    expect(api.clipboard.writeText).toHaveBeenCalledWith(PATH)
    wrapper.unmount()
  })
})
