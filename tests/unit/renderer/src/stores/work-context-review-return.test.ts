import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import { defaultConfig } from '@src/shared/workflow/config'
import { useDrawerStore } from '@src/renderer/src/stores/drawer'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useReviewReturnStore } from '@src/renderer/src/stores/work-context-review-return'
import { useWorkContextsStore } from '@src/renderer/src/stores/work-contexts'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { feature, snapshot, ticket } from '../../../builders'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

// Prüfung aus dem Reiter „Reviews“ öffnen und zurückkehren (M15, Ticket 76).

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const first = ticket({ path: '.scratch/git/issues/84-leiste.md', feature: 'git', number: '84', stage: 'verify' })
const second = ticket({ path: '.scratch/git/issues/85-status.md', feature: 'git', number: '85', stage: 'verify' })
const titles = { inbox: '', clarify: '', ready: '', build: '', verify: '', closed: '' }

beforeEach(() => {
  fakeApi()
  setActivePinia(createPinia())
  useEnvironmentStore().environment = { name: 'repo', path: '/repo' }
  const board = useWorkflowStateStore()
  board.config = defaultConfig(titles, '', '', '')
  board.snapshot = snapshot({ features: [feature({ id: 'git', path: '.scratch/git' })], tickets: [first, second] })
  const contexts = useWorkContextsStore()
  contexts.loaded = true
  contexts.contexts = [{ id, title: 'Git-Leiste' } as never]
})

async function openFromTab() {
  const view = useViewStore()
  await view.navigate({ type: 'workContext', id })
  const returning = useReviewReturnStore()
  returning.open(id, first.path, 140)
  await vi.waitFor(() => expect(view.view).toEqual({ kind: 'review', path: first.path }))
  return { view, returning }
}

describe('Rückweg von der Prüfseite zum Arbeitsstand', () => {
  it('öffnet die vorhandene Prüfseite und zeigt links deren Ticketliste', async () => {
    const { returning } = await openFromTab()
    expect(returning.origin).toMatchObject({ contextId: id, focus: first.path, entered: true })
    expect(useSidebarStore().areaOf('/repo')).toBe('features')
  })

  it('kehrt zum Reiter mit Fokuszeile und Scrollposition zurück, links wieder die Arbeitsstände', async () => {
    const { view, returning } = await openFromTab()
    await returning.back()
    expect(view.view).toEqual({ kind: 'workContext', id })
    expect(returning.restore).toEqual({ contextId: id, focus: first.path, scroll: 140 })
    expect(useSidebarStore().areaOf('/repo')).toBe('workContexts')
    expect(returning.take('anderer')).toBeUndefined()
    expect(returning.take(id)).toEqual({ contextId: id, focus: first.path, scroll: 140 })
    expect(returning.restore).toBeUndefined()
  })

  it('schließt im schmalen Fenster die rechte Schublade beim Rückweg, der Entwurf bleibt gemeldet (D53)', async () => {
    const { returning } = await openFromTab()
    const drawer = useDrawerStore()
    drawer.narrow = true
    drawer.rightDraft = true
    drawer.revealRight()
    expect(drawer.rightDrawerVisible).toBe(true)
    await returning.back()
    expect(drawer.rightDrawerVisible).toBe(false)
    expect(drawer.rightDraft).toBe(true)
  })

  it('verwirft eine nicht eingelöste Wiederherstellung beim nächsten Wechsel', async () => {
    const { view, returning } = await openFromTab()
    await returning.back()
    expect(returning.restore).toBeDefined()
    await view.navigate({ type: 'grid' })
    expect(returning.restore).toBeUndefined()
  })

  it('wählt die Seitenleiste nicht, wenn die Prüfseite nicht erreicht wird', async () => {
    const view = useViewStore()
    await view.navigate({ type: 'workContext', id })
    useReviewReturnStore().open(id, '.scratch/git/issues/99-weg.md', 0)
    await Promise.resolve()
    expect(view.view).toEqual({ kind: 'workContext', id })
    expect(useSidebarStore().areaOf('/repo')).not.toBe('features')
  })

  it('behält den Ursprung beim Wechsel zum nächsten Ticket auf der Prüfseite', async () => {
    const { returning } = await openFromTab()
    useWorkflowNavigationStore().openReview(second.path)
    await vi.waitFor(() => expect(useViewStore().view).toEqual({ kind: 'review', path: second.path }))
    expect(returning.origin?.contextId).toBe(id)
  })

  it('lässt dem Backlog seinen Rückweg: eine Prüfung von dort hat keinen Ursprung', async () => {
    const { returning } = await openFromTab()
    useWorkflowNavigationStore().showFeatures()
    await vi.waitFor(() => expect(useViewStore().view.kind).toBe('features'))
    useWorkflowNavigationStore().openReview(first.path)
    await vi.waitFor(() => expect(useViewStore().view.kind).toBe('review'))
    expect(returning.origin).toBeUndefined()
    expect(await returning.back()).toBe(false)
  })

  it('kehrt bei gelöschtem Arbeitsstand sicher zur Übersicht zurück, mit Hinweis', async () => {
    const { view, returning } = await openFromTab()
    useWorkContextsStore().contexts = []
    await returning.back()
    expect(view.view).toEqual({ kind: 'workContext' })
    expect(returning.lost).toBe(true)
    expect(returning.restore).toBeUndefined()
  })

  it('zur Prüfliste im Backlog ohne Ursprung', async () => {
    const returning = useReviewReturnStore()
    returning.backlog()
    await vi.waitFor(() => expect(useViewStore().view.kind).toBe('features'))
    expect(useSidebarStore().areaOf('/repo')).toBe('features')
    expect(returning.origin).toBeUndefined()
  })
})
