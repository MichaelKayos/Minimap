import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WorktreeTop from '@src/renderer/src/components/sessions/WorktreeTop.vue'
import type { WorktreeView } from '@src/shared/git/worktrees'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorktreeDetailsStore } from '@src/renderer/src/stores/worktree-details'
import { useWorktreeManagementStore } from '@src/renderer/src/stores/worktree-management'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { useWorktreePreparationStore } from '@src/renderer/src/stores/worktree-preparation'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewStore } from '@src/renderer/src/stores/view'
import { defaultConfig } from '@src/shared/workflow/config'
import type { Ticket } from '@src/shared/workflow/model'
import { snapshot, ticket } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'
import { fakeApi } from '@tests/unit/api-module'

// Kopf der Worktree-Ansicht: Zustand in Faktenwörtern und der eine Schritt (worktree-management/24, 28).

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const PATH = '/repo.worktrees/board-04'

const worktree = (fields: Partial<WorktreeView> = {}): WorktreeView => ({
  path: PATH,
  branch: 'minimap/board/04-karte',
  base: 'main',
  owner: { kind: 'ticket', feature: 'board', number: '04' },
  state: { kind: 'ahead', commits: 3 },
  since: 1,
  ...fields
})

const columns = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}

async function top(view: WorktreeView | undefined, fields: Partial<Ticket> = {}, path: string | null = PATH) {
  const { wrapper, api } = mountWithApp(WorktreeTop, {
    props: { path, environmentPath: '/repo' },
    api: { host: { id: 'win32' } }
  })
  mounted = wrapper
  useWorktreesStore().worktrees = view ? [view] : []
  useWorkflowStateStore().config = defaultConfig(columns, 'P', 'F', 'B')
  useWorkflowStateStore().snapshot = snapshot({
    tickets: [ticket({ feature: 'board', number: '04', ...fields, path: '.scratch/board/issues/04-karte.md' })]
  })
  await flushPromises()
  return { wrapper, api }
}

type Wrapper = Awaited<ReturnType<typeof top>>['wrapper']
const facts = (wrapper: Wrapper) => wrapper.findAll('.meta .state').map((fact) => fact.text())
const step = (wrapper: Wrapper) => wrapper.findAll('.button.primary').map((button) => button.text())
const tools = (wrapper: Wrapper) => wrapper.findAll('.tools button').map((button) => button.text())

describe('WorktreeTop: Zustand und Schritt (worktree-management/24, 28)', () => {
  it('Ticket erledigt: Faktenwörter in fester Reihenfolge, „Zusammenführen …“ ist der eine Primärknopf', async () => {
    const { wrapper } = await top(worktree({ behind: 2 }), { status: 'resolved' })
    expect(facts(wrapper)).toEqual(['3 Commits voraus', 'Ticket erledigt', '2 Commits zurück'])
    expect(wrapper.get('.meta').text()).toMatch(/board\s*#04/)
    expect(wrapper.get('.meta .branch').text()).toBe('minimap/board/04-karte')
    expect(wrapper.get('.meta .base').text()).toBe('main')
    expect(step(wrapper)).toEqual(['Zusammenführen …'])
    expect(tools(wrapper)).not.toContain('Zusammenführen …')
    await wrapper.get('.button.primary').trigger('click')
    expect(useWorktreesStore().merging).toBe(PATH)
  })

  it('Ticket in der Prüfspalte: „Ticket in Prüfung“ mit „Zusammenführen …“ (Q46)', async () => {
    const { wrapper } = await top(worktree(), { status: 'claimed', stage: 'verify' })
    expect(facts(wrapper)).toEqual(['3 Commits voraus', 'Ticket in Prüfung'])
    expect(step(wrapper)).toEqual(['Zusammenführen …'])
  })

  it('Ticket offen: nichts hervorgehoben, „Zusammenführen …“ steht leise bei den Werkzeugen (Q45)', async () => {
    const { wrapper } = await top(worktree())
    expect(facts(wrapper)).toEqual(['3 Commits voraus', 'Ticket offen'])
    expect(step(wrapper)).toEqual([])
    expect(tools(wrapper)).toEqual([
      'Im Explorer öffnen',
      'Im Terminal öffnen',
      'Pfad kopieren',
      'Zusammenführen …',
      'Worktree entfernen …'
    ])
    expect(wrapper.findAll('.tools button').every((button) => button.classes('quiet'))).toBe(true)
  })

  it('offene Änderungen verdecken die Commits voraus nicht', async () => {
    const { wrapper } = await top(worktree({ state: { kind: 'dirty', commits: 5 } }), { status: 'resolved' })
    expect(facts(wrapper)).toEqual(['5 Commits voraus', 'offene Änderungen', 'Ticket erledigt'])
    expect(step(wrapper)).toEqual([])
  })

  it('vor dem ersten Lesen und ohne lesbaren Zustand: „Zustand unbekannt“ statt eines Schritts', async () => {
    const { wrapper } = await top(undefined)
    expect(wrapper.get('.meta').text()).toBe('Zustand unbekannt')
    expect(step(wrapper)).toEqual([])
    expect(tools(wrapper)).toContain('Pfad kopieren')
    useWorktreesStore().worktrees = [worktree({ state: null })]
    await flushPromises()
    expect(facts(wrapper)).toEqual(['Zustand unbekannt'])
    expect(step(wrapper)).toEqual([])
  })

  it('„Pfad kopieren“ unter den Werkzeugen; die Fakten stehen in einer einzigen Zeile (Q52)', async () => {
    const { wrapper, api } = await top(worktree())
    const copy = wrapper.findAll('.tools button').find((button) => button.text() === 'Pfad kopieren')
    await copy!.trigger('click')
    expect(api.clipboard.writeText).toHaveBeenCalledWith(PATH)
    expect(wrapper.findAll('.meta')).toHaveLength(1)
  })

  it('fehlt: „Eintrag entfernen …“ öffnet die Rückfrage', async () => {
    const { wrapper } = await top(worktree({ state: { kind: 'missing' } }))
    expect(facts(wrapper)).toEqual(['fehlt'])
    expect(wrapper.get('.meta .state').classes()).toContain('missing')
    expect(step(wrapper)).toEqual(['Eintrag entfernen …'])
    expect(tools(wrapper)).toEqual(['Pfad kopieren'])
    await wrapper.get('.button.primary').trigger('click')
    expect(useWorktreeManagementStore().removingEntries).toBe(true)
  })

  it('fehlt mit fremder Sperre: „fremd gesperrt“, keine Aktion zum Entfernen', async () => {
    const { wrapper } = await top(worktree({ state: { kind: 'missing' }, lockedByOther: true }))
    expect(facts(wrapper)).toEqual(['fehlt', 'fremd gesperrt'])
    expect(step(wrapper)).toEqual([])
    expect(tools(wrapper)).toEqual(['Pfad kopieren'])
  })

  it('zusammengeführt: „Aufräumen“ und bei „neben der Basis“ „Worktree entfernen …“ öffnen ihre Rückfragen', async () => {
    const { wrapper } = await top(worktree({ state: { kind: 'merged' } }))
    expect(step(wrapper)).toEqual(['Aufräumen'])
    await wrapper.get('.button.primary').trigger('click')
    expect(useWorktreeManagementStore().cleaning).toBe(PATH)
    useWorktreesStore().worktrees = [worktree({ state: { kind: 'merged' }, offBase: { mainBranch: 'x' } })]
    await flushPromises()
    expect(step(wrapper)).toEqual(['Worktree entfernen …'])
    await wrapper.get('.button.primary').trigger('click')
    expect(useWorktreeManagementStore().removingWorktree).toBe(PATH)
  })

  it('gesperrt: sichtbar, fokussierbar, mit dem Grund im Namen; ein Klick tut nichts', async () => {
    const { wrapper } = await top(worktree({ state: { kind: 'merged' } }))
    useShellsStore().shells = [{ id: 'sh1', state: 'open', worktree: PATH } as never]
    await flushPromises()
    expect(step(wrapper)).toEqual(['Aufräumen · 1 Terminal offen'])
    const button = wrapper.get('.button.primary')
    expect(button.attributes('aria-disabled')).toBe('true')
    expect(button.attributes('disabled')).toBeUndefined()
    await button.trigger('click')
    expect(useWorktreeManagementStore().cleaning).toBeUndefined()
  })

  it('auch ein gesperrtes Werkzeug bleibt in der Tab-Folge und nennt den Grund (worktree-management/33)', async () => {
    const { wrapper } = await top(worktree())
    useShellsStore().shells = [{ id: 'sh1', state: 'open', worktree: PATH } as never]
    await flushPromises()
    const held = wrapper.findAll('.tools button').filter((button) => button.attributes('aria-disabled') === 'true')
    expect(held.map((button) => button.text())).toEqual(['Worktree entfernen … · 1 Terminal offen'])
    expect(held[0]!.attributes('disabled')).toBeUndefined()
    expect(held[0]!.attributes('tabindex')).toBeUndefined()
    await held[0]!.trigger('click')
    expect(useWorktreeManagementStore().removingWorktree).toBeUndefined()
  })

  it('der Rückweg ist eine benannte Navigation, auch beim Hauptordner (worktree-management/33)', async () => {
    for (const path of [PATH, null]) {
      const { wrapper } = await top(worktree(), {}, path)
      const nav = wrapper.get('nav')
      expect(nav.attributes('aria-label')).toBe('Rückweg')
      expect(nav.get('button').text()).toBe('Alle Sessions')
      wrapper.unmount()
    }
  })

  it('im Bereich Arbeitsstände führt der Rückweg zu den Arbeitsständen (M15, Ticket 74)', async () => {
    const { wrapper } = await top(worktree())
    useSidebarStore().setArea('/repo', 'workContexts')
    await flushPromises()
    const back = wrapper.get('nav button')
    expect(back.text()).toBe('Arbeitsstände')
    await back.trigger('click')
    await flushPromises()
    expect(useViewStore().view).toMatchObject({ kind: 'workContext' })
  })
})

describe('WorktreeTop: „nicht vorbereitet“ und „Vorbereiten“ (worktree-management/20)', () => {
  it('nennt den Zustand und bietet „Vorbereiten“; der Klick öffnet den Dialog', async () => {
    const { wrapper } = await top(worktree({ state: { kind: 'clean' }, unprepared: true }))
    expect(facts(wrapper)).toEqual(['sauber', 'Ticket offen', 'nicht vorbereitet'])
    expect(step(wrapper)).toEqual(['Vorbereiten'])
    fakeApi().git.prepareWorktree.mockReturnValue(new Promise(() => {}))
    await wrapper.get('.button.primary').trigger('click')
    expect(useWorktreePreparationStore().preparing?.path).toBe(PATH)
  })

  it('ein offenes Terminal darin sperrt es, mit dem Wort, warum', async () => {
    const { wrapper } = await top(worktree({ state: { kind: 'clean' }, unprepared: true }))
    useShellsStore().shells = [{ id: 'sh1', state: 'open', worktree: PATH } as never]
    await flushPromises()
    expect(step(wrapper)).toEqual(['Vorbereiten · 1 Terminal offen'])
    expect(wrapper.get('.button.primary').attributes('aria-disabled')).toBe('true')
  })

  it('vorbereitet: kein „Vorbereiten“', async () => {
    const { wrapper } = await top(worktree({ state: { kind: 'clean' } }))
    expect([...step(wrapper), ...tools(wrapper)]).not.toContain('Vorbereiten')
  })
})

describe('WorktreeTop: der Hauptordner als eigenes Objekt (worktree-management/31)', () => {
  /** Der Kopf des Hauptordners auf `branch`, mit so vielen offenen Änderungen; `null`: Git sagte nichts Lesbares. */
  async function mainTop(branch: string | null, bases: (string | null)[], changes?: number | null) {
    const { wrapper, api } = await top(undefined, {}, null)
    api.emit('git.branch', branch)
    useWorktreesStore().worktrees = bases.map((base, index) => worktree({ path: `/wt/${index}`, base }))
    const file = { path: 'a.txt', from: null, change: 'modified' as const, staging: 'unstaged' as const }
    const uncommitted = changes == null ? null : Array.from({ length: changes }, () => file)
    const read = { ahead: null, commits: null, files: null, fileCount: 0 }
    if (changes !== undefined)
      useWorktreeDetailsStore().shown = { path: null, read: { kind: 'read', details: { ...read, uncommitted } } }
    await flushPromises()
    return { wrapper, api }
  }
  const line = (wrapper: Wrapper) => wrapper.findAll('.meta > *').map((part) => part.text())

  it('Branch · „Basis von n Worktrees“ · „offene Änderungen“, gezählt nur mit seinem Branch als Basis', async () => {
    const { wrapper } = await mainTop('main', ['main', 'feature/x', 'main', null], 2)
    expect(wrapper.get('h1').text()).toBe('Hauptordner')
    expect(line(wrapper)).toEqual(['main', '·', 'Basis von 2 Worktrees', '·', 'offene Änderungen'])
  })

  it('ein Worktree in der Einzahl; ohne Änderungen „sauber“', async () => {
    const { wrapper } = await mainTop('main', ['main'], 0)
    expect(line(wrapper)).toEqual(['main', '·', 'Basis von 1 Worktree', '·', 'sauber'])
  })

  it('keine Basis: kein Wort dazu; ungelesen oder nicht lesbar nie „sauber“', async () => {
    const { wrapper } = await mainTop('main', ['feature/x'])
    expect(line(wrapper)).toEqual(['main'])
    const details = useWorktreeDetailsStore()
    details.shown = { path: null, read: { kind: 'failed', reason: 'git' } }
    await flushPromises()
    expect(line(wrapper)).toEqual(['main'])
    mounted?.unmount()
    expect(line((await mainTop('main', [], null)).wrapper)).toEqual(['main'])
  })

  it('ohne Branch ist er keine Basis, auch nicht von Worktrees ohne bekannte Basis', async () => {
    const { wrapper } = await mainTop(null, [null, 'main'], 1)
    expect(line(wrapper)).toEqual(['offene Änderungen'])
  })

  it('nur die Werkzeuge, für den Ordner der Umgebung; kein Schritt, eine einzige Faktenzeile', async () => {
    const { wrapper, api } = await mainTop('main', ['main'], 1)
    expect(step(wrapper)).toEqual([])
    expect(tools(wrapper)).toEqual(['Im Explorer öffnen', 'Im Terminal öffnen', 'Pfad kopieren'])
    expect(wrapper.findAll('.meta')).toHaveLength(1)
    api.worktrees.openFolder.mockResolvedValue({ ok: true })
    const openShell = vi.spyOn(useShellsStore(), 'openNew').mockReturnValue(undefined)
    for (const button of wrapper.findAll('.tools button')) await button.trigger('click')
    expect(api.worktrees.openFolder).toHaveBeenCalledWith({ path: '/repo' })
    expect(openShell).toHaveBeenCalledWith(undefined)
    expect(api.clipboard.writeText).toHaveBeenCalledWith('/repo')
  })
})
