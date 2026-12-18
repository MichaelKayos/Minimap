import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { Session } from '@src/shared/session'
import type { Feature, Ticket } from '@src/shared/workflow/model'
import { entryPath } from '@src/shared/brands'
import { sid, sids } from '@tests/fakes/session-id'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSessionFilters } from '@src/renderer/src/stores/session-filters'
import SessionTree from '@src/renderer/src/components/sessions/SessionTree.vue'

/** Tickets und Features kommen sonst aus dem Hauptprozess. */
const board = vi.hoisted(() => ({ tickets: [] as Partial<Ticket>[], features: [] as Partial<Feature>[] }))
vi.mock('@src/renderer/src/stores/workflow-state', async (importOriginal) => {
  const original = await importOriginal<typeof import('@src/renderer/src/stores/workflow-state')>()
  return { ...original, useWorkflowStateStore: () => board }
})

const NOW = Date.now()
const session = (id: string, extra: Partial<Session> = {}): Session =>
  ({
    id: sid(id),
    title: `Titel ${id}`,
    status: 'free',
    location: 'background',
    lastActivity: NOW,
    archived: false,
    ...extra
  }) as Session

let mounted: VueWrapper | undefined
beforeEach(() => {
  board.features = [{ id: 'baum', title: 'Baum' }]
  board.tickets = [
    { path: entryPath('issues/12.md'), feature: 'baum', number: '12', title: 'Ansicht', sessions: sids('a') }
  ]
})
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function flatTree(sessions: Session[]) {
  const { wrapper } = mountWithApp(SessionTree, { attach: true })
  mounted = wrapper
  useSessionFilters().grouping = 'flat'
  useSessionsStore().sessions = sessions
  await flushPromises()
  return wrapper
}
const keys = (wrapper: VueWrapper) =>
  wrapper.findAll('#session-tree [data-key]').map((row) => row.attributes('data-key'))
const row = (wrapper: VueWrapper, key: string) => wrapper.get(`[data-key="${key}"]`)

const mixed = [
  session('a', { status: 'free', lastActivity: NOW - 60_000 }),
  session('b', { status: 'needs-you', lastActivity: NOW - 120_000 }),
  session('c', { status: 'running', startedFrom: sid('a') }),
  session('d', { status: 'ended', location: 'nowhere' })
]

describe('Session-Baum ohne Gruppierung (app-rahmen/73)', () => {
  it('zeigt eine flache Liste ohne Feature- und Ticketzeilen, beendete gefaltet, Terminals am Ende', async () => {
    const wrapper = await flatTree(mixed)
    expect(keys(wrapper)).toEqual(['s:b', 's:c', 's:a', 'fold:flat', 'f:terminals'])
    expect(row(wrapper, 's:b').attributes('aria-level')).toBe('1')
  })

  it('Sessions stehen ohne leere Pfeilspalte auf der Linie; „n beendet“ und „Terminals“ behalten den Pfeil', async () => {
    const wrapper = await flatTree(mixed)
    expect(row(wrapper, 's:a').find('.chevron').exists()).toBe(false)
    expect(row(wrapper, 'fold:flat').find('.chevron svg').exists()).toBe(true)
    expect(row(wrapper, 'f:terminals').find('.chevron').exists()).toBe(true)
  })

  it('nennt leise hinter dem Titel „Feature › Ticketnummer“, auch bei gestarteten Sessions', async () => {
    const wrapper = await flatTree(mixed)
    expect(row(wrapper, 's:a').get('.where-hint').text()).toBe('· Baum › 12')
    expect(row(wrapper, 's:c').get('.where-hint').text()).toBe('· Baum › 12')
    expect(row(wrapper, 's:b').find('.where-hint').exists()).toBe(false)
    expect(row(wrapper, 's:a').attributes('aria-label')).toContain('Baum › 12')
  })

  it('lässt „Feature › Ticketnummer“ weg, wenn es nicht ganz in die Zeile passt', async () => {
    // Der Titel ist 30 breit; ein Inhalt länger als 30 Zeichen läuft über.
    const width = (get: (element: HTMLElement) => number) => ({
      configurable: true,
      get(this: HTMLElement) {
        return get(this)
      }
    })
    const visibleText = (element: HTMLElement): number =>
      [...element.childNodes]
        .filter((child) => !(child instanceof HTMLElement && child.hidden))
        .map((child) => child.textContent ?? '')
        .join('').length
    Object.defineProperty(HTMLElement.prototype, 'scrollWidth', width(visibleText))
    Object.defineProperty(
      HTMLElement.prototype,
      'clientWidth',
      width(() => 30)
    )
    try {
      board.tickets[0]!.sessions = sids('a', 'lang')
      const wrapper = await flatTree([
        session('a', { title: 'Kurz' }),
        session('lang', { title: 'Ein sehr langer Titel einer Session' })
      ])
      expect(row(wrapper, 's:a').get('.where-hint').attributes('hidden')).toBeUndefined()
      expect(row(wrapper, 's:lang').get('.where-hint').attributes()).toHaveProperty('hidden')
    } finally {
      delete (HTMLElement.prototype as { scrollWidth?: number }).scrollWidth
      delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth
    }
  })

  it('der Statusfilter aus 72 wirkt auch ohne Gruppierung', async () => {
    const wrapper = await flatTree(mixed)
    useSessionFilters().selection.status = ['needs-you', 'ended']
    await flushPromises()
    expect(keys(wrapper)).toEqual(['s:b', 's:d', 'f:terminals'])
  })

  it('Mod+Shift+A deckt eine beendete Session unter „n beendet“ auf', async () => {
    const wrapper = await flatTree(mixed)
    expect(keys(wrapper)).not.toContain('s:d')
    await (wrapper.vm as unknown as { reveal(id: string): Promise<void> }).reveal(sid('d'))
    await flushPromises()
    expect(keys(wrapper)).toContain('s:d')
    expect(row(wrapper, 'fold:flat').attributes('aria-expanded')).toBe('true')
  })

  it('Tastatur wie im Baum: Pfeile bewegen den Fokus, Pfeil rechts öffnet „n beendet“', async () => {
    const wrapper = await flatTree(mixed)
    ;(row(wrapper, 's:b').element as HTMLElement).focus()
    await row(wrapper, 's:b').trigger('keydown', { key: 'ArrowDown' })
    await flushPromises()
    expect(document.activeElement?.getAttribute('data-key')).toBe('s:c')
    await row(wrapper, 's:c').trigger('keydown', { key: 'End' })
    await flushPromises()
    expect(document.activeElement?.getAttribute('data-key')).toBe('f:terminals')
    ;(row(wrapper, 'fold:flat').element as HTMLElement).focus()
    await row(wrapper, 'fold:flat').trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(keys(wrapper)).toEqual(['s:b', 's:c', 's:a', 'fold:flat', 's:d', 'f:terminals'])
  })

  it('gruppiert wieder mit Feature- und Ticketzeilen, sobald „Gruppiert“ gewählt ist', async () => {
    const wrapper = await flatTree(mixed)
    useSessionFilters().grouping = 'grouped'
    await flushPromises()
    expect(keys(wrapper)[0]).toBe('t:issues/12.md')
    expect(wrapper.find('.where-hint').exists()).toBe(false)
  })
})
