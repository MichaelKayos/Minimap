import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WorkContextReviews from '@src/renderer/src/components/work-contexts/WorkContextReviews.vue'
import WorkContextPage from '@src/renderer/src/components/work-contexts/WorkContextPage.vue'
import { defaultConfig } from '@src/shared/workflow/config'
import type { LinkView } from '@src/shared/work-contexts/links'
import { useCheckoutSelectionStore } from '@src/renderer/src/stores/checkout-selection'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useReviewReturnStore } from '@src/renderer/src/stores/work-context-review-return'
import { useReviewSeriesStore } from '@src/renderer/src/stores/review-series'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { feature, snapshot, ticket } from '@tests/unit/builders'
import { mountWithApp } from '@tests/unit/mount'

// Reiter „Reviews“ im Detail eines Arbeitsstands (M15, Ticket 76; D49).

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const waiting = ticket({
  path: '.scratch/git/issues/84-leiste.md',
  feature: 'git',
  number: '84',
  title: 'Git-Leiste',
  stage: 'verify'
})
const sameNumber = ticket({
  path: '.scratch/rahmen/issues/84-fokus.md',
  feature: 'rahmen',
  number: '84',
  title: 'Fokus',
  stage: 'verify'
})
const done = ticket({
  path: '.scratch/git/issues/90-fertig.md',
  feature: 'git',
  number: '90',
  title: 'Fertig',
  status: 'resolved'
})
const context = {
  id,
  projectId: 'p',
  title: 'Git-Leiste',
  revision: 1,
  created: 1,
  updated: 1,
  entries: [],
  conflicts: []
}
const titles = { inbox: '', clarify: '', ready: '', build: '', verify: '', closed: '' }
const link = (ref: string, extra: Partial<LinkView> = {}): LinkView => ({
  id: crypto.randomUUID(),
  kind: 'ticket',
  ref,
  created: 1,
  status: 'current',
  here: true,
  ...extra
})

async function mountTab(
  links: LinkView[],
  available = true,
  prepare = () => {},
  component: typeof WorkContextReviews | typeof WorkContextPage = WorkContextReviews
) {
  const pinia = createPinia()
  setActivePinia(pinia)
  prepare()
  useEnvironmentStore().environment = { name: 'repo', path: '/repo' }
  const board = useWorkflowStateStore()
  board.config = defaultConfig(titles, '', '', '')
  if (!available) board.config = { ...board.config, columns: board.config.columns.filter((c) => c.id !== 'verify') }
  board.snapshot = snapshot({
    features: [
      feature({ id: 'git', path: '.scratch/git', title: 'Git' }),
      feature({ id: 'rahmen', path: '.scratch/rahmen', title: 'Rahmen' })
    ],
    tickets: [waiting, sameNumber, done]
  })
  const { wrapper, api } = mountWithApp(component, {
    pinia,
    attach: true,
    props: { id },
    api: {
      workContexts: {
        links: () => Promise.resolve({ value: links }),
        read: (input: { id: string }) => Promise.resolve({ value: { ...context, id: input.id } }),
        drafts: () => Promise.resolve({ value: [] }),
        structure: () => Promise.resolve({ value: [] }),
        access: () => Promise.resolve({ value: { sections: [], grants: [] } })
      }
    }
  })
  mounted = wrapper
  await flushPromises()
  return { wrapper, api }
}

describe('Reiter Reviews', () => {
  it('zeigt offene Prüftickets mit den Zeilen der Prüfliste und Entschiedenes getrennt', async () => {
    const { wrapper } = await mountTab([link(waiting.path), link(done.path), link(waiting.path, { here: false })])
    expect(wrapper.get('h3').text()).toBe('Zu prüfen 1')
    expect(wrapper.findAll('.review-row')).toHaveLength(1)
    expect(wrapper.get('.review-row').text()).toContain('Git-Leiste')
    expect(wrapper.get('h4').text()).toBe('Entschieden')
    expect(wrapper.get('.row').text()).toContain('Fertig')
    expect(wrapper.get('.row').text()).toContain('Abgenommen')
    expect(wrapper.text()).not.toContain('Fokus')
  })

  it('unterscheidet leeren Zustand, fehlenden Prüfstand und fehlende Quelle', async () => {
    expect((await mountTab([])).wrapper.get('[role="status"]').text()).toBe('Keine Tickets zugeordnet')
    mounted?.unmount()
    expect((await mountTab([link(waiting.path)], false)).wrapper.get('[role="status"]').text()).toBe(
      'Kein Prüfstand in diesem Ordner'
    )
    mounted?.unmount()
    const { wrapper } = await mountTab([link(waiting.path, { status: 'missing' })])
    expect(wrapper.get('[role="status"]').text()).toBe('Nichts zu prüfen')
    expect(wrapper.text()).toContain('Quelle fehlt')
    expect(wrapper.text()).not.toContain('Git-Leiste')
  })

  it('öffnet die vorhandene Prüfseite, ohne Arbeitsstand, Arbeitskopie oder Prüfstatus zu ändern', async () => {
    const { wrapper, api } = await mountTab([link(waiting.path)])
    const before = { ...useCheckoutSelectionStore().$state }
    await wrapper.get('.review-row').trigger('click')
    await vi.waitFor(() => expect(useViewStore().view).toEqual({ kind: 'review', path: waiting.path }))
    expect(useReviewReturnStore().origin).toMatchObject({ contextId: id, focus: waiting.path })
    expect(useSidebarStore().areaOf('/repo')).toBe('features')
    expect({ ...useCheckoutSelectionStore().$state }).toEqual(before)
    for (const write of [
      api.workContexts.link,
      api.workContexts.unlink,
      api.workContexts.update,
      api.workContexts.setState
    ])
      expect(write).not.toHaveBeenCalled()
  })

  it('setzt beim Zurückkommen den sichtbaren Fokus auf die vorherige Zeile', async () => {
    const { wrapper } = await mountTab([link(waiting.path)], true, () => {
      useReviewReturnStore().restore = { contextId: id, focus: waiting.path, scroll: 0 }
    })
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('.review-row').element)
  })

  it('öffnet beim Wechsel zu einem anderen Stand dessen Standardreiter, nicht den offenen des vorigen', async () => {
    const { wrapper } = await mountTab([], true, () => {}, WorkContextPage)
    await flushPromises()
    const views = () => wrapper.findAll('.views button')
    expect(views().length).toBeGreaterThan(1)
    await views()[1]!.trigger('click')
    expect(views()[1]!.attributes('aria-pressed')).toBe('true')
    await wrapper.setProps({ id: crypto.randomUUID() })
    await flushPromises()
    expect(views()[0]!.attributes('aria-pressed')).toBe('true')
    expect(views()[1]!.attributes('aria-pressed')).toBe('false')
  })

  it('öffnet den Editor beim Zurückkommen im Reiter Reviews, Fokus auf der Zeile statt der Überschrift', async () => {
    const { wrapper } = await mountTab(
      [link(waiting.path)],
      true,
      () => {
        useReviewReturnStore().restore = { contextId: id, focus: waiting.path, scroll: 0 }
      },
      WorkContextPage
    )
    await flushPromises()
    const pressed = wrapper.findAll('.views button').filter((button) => button.attributes('aria-pressed') === 'true')
    expect(pressed.map((button) => button.text())).toEqual(['Reviews 1'])
    expect(document.activeElement).toBe(wrapper.get('.review-row').element)
    expect(useReviewReturnStore().restore).toBeUndefined()
  })

  it('ordnet einen Vorschlag aus einem verknüpften Feature nur auf ausdrücklichen Klick zu', async () => {
    const { wrapper, api } = await mountTab([link('.scratch/rahmen', { kind: 'feature' })])
    expect(wrapper.text()).toContain('Vorschläge aus verknüpften Features')
    expect(api.workContexts.link).not.toHaveBeenCalled()
    await wrapper.get('button[aria-label="Fokus zuordnen"]').trigger('click')
    expect(api.workContexts.link).toHaveBeenCalledWith(
      expect.objectContaining({ id, link: { kind: 'ticket', ref: sameNumber.path } })
    )
  })
})

describe('Prüfserie aus dem Reiter Reviews (Ticket 77)', () => {
  const choices = () => [...document.querySelectorAll<HTMLInputElement>('dialog input[name="ticket"]')]

  it('startet eine Serie nur über die ausdrückliche Auswahl der offenen Tickets dieses Arbeitsstands', async () => {
    const { wrapper } = await mountTab([
      link(waiting.path),
      link(done.path),
      link('.scratch/rahmen', { kind: 'feature' })
    ])
    const series = useReviewSeriesStore()
    expect(series.current).toBeUndefined()
    await wrapper.get('.series-start').trigger('click')
    await flushPromises()
    expect(choices().map((input) => input.value)).toEqual([waiting.path])
    expect(series.current).toBeUndefined()
    document.querySelector<HTMLButtonElement>('dialog [type=submit]')!.click()
    await vi.waitFor(() => expect(useViewStore().view).toEqual({ kind: 'review', path: waiting.path }))
    expect(series.current?.path).toBe(waiting.path)
    expect(series.running).toBe(true)
    expect(useReviewReturnStore().origin).toMatchObject({ contextId: id, focus: waiting.path, entered: true })
  })

  it('startet ohne Auswahl nichts', async () => {
    const { wrapper } = await mountTab([link(waiting.path)])
    await wrapper.get('.series-start').trigger('click')
    await flushPromises()
    choices()[0]!.click()
    await flushPromises()
    expect(document.querySelector('dialog [type=submit]:disabled')).toBeTruthy()
    expect(useReviewSeriesStore().current).toBeUndefined()
  })

  it('setzt eine bestehende Serie fort, statt sie zu ersetzen', async () => {
    const { wrapper } = await mountTab([link(waiting.path)], true, () => {})
    const series = useReviewSeriesStore()
    series.start([sameNumber])
    await vi.waitFor(() => expect(useViewStore().view).toEqual({ kind: 'review', path: sameNumber.path }))
    await useViewStore().navigate({ type: 'workContext', id })
    await flushPromises()
    expect(wrapper.find('.series-start').exists()).toBe(false)
    await wrapper.get('.series-resume').trigger('click')
    await vi.waitFor(() => expect(useViewStore().view).toEqual({ kind: 'review', path: sameNumber.path }))
    expect(series.current?.path).toBe(sameNumber.path)
    expect(series.count).toBe(1)
    expect(useReviewReturnStore().origin).toMatchObject({ contextId: id, focus: sameNumber.path })
  })
})
