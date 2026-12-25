/**
 * Die Kostenseiten für Feature, Ticket, Session, Epic und „Ohne Ticket“ (kosten/07) mit der
 * Fake-API: Tabellen mit Summe, Hinweise, Kennzahlen, Aktionen, Sortieren, CSV des Umfangs,
 * „nicht gefunden“, der Zurück-Link eine Ebene hinauf und der Fokus auf der Überschrift.
 */
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CostsPage from '@src/renderer/src/components/costs/CostsPage.vue'
import type { CostScope } from '@src/renderer/src/frame/pages'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { contract } from '@src/shared/contract'
import type { CostData } from '@src/shared/costs/cost-data'
import { scopeData } from '@tests/fakes/cost-scopes'
import { session } from '@tests/unit/builders'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const mounted: VueWrapper[] = []
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

const plain = (text: string) =>
  text
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

async function mountScope(scope: CostScope | undefined, data: CostData = scopeData(), language: 'de' | 'en' = 'de') {
  const api = createFakeApi()
  api.answer(contract.costs.watch, () => undefined)
  api.answer(contract.costs.snapshot, () => data)
  const result = mountWithApp(CostsPage, { api, attach: true, language })
  mounted.push(result.wrapper)
  const view = useViewStore()
  await view.navigate(scope ? { type: 'costs', scope } : { type: 'costs' })
  await flushPromises()
  return { ...result, view }
}

/** Die erste Zelle jeder Zeile unter `table`, ohne `table` in `within` selbst. */
type Found = { text(): string }
type Within = { findAll(selector: string): { find(selector: string): Found }[] }
const rowsOf = (within: Within, table: string) =>
  within.findAll(`${table} tbody tr`.trim()).map((row) => plain(row.find('td').text()))

describe('Kostenseite eines Features (kosten/07)', () => {
  it('zeigt die Tickets mit Summe des Features, Hinweis auf geteilte Sessions und Kennzahlen', async () => {
    const { wrapper } = await mountScope({ kind: 'feature', id: 'kosten' })
    expect(wrapper.get('h1').text()).toBe('Kosten und Analytics')
    expect(document.activeElement).toBe(wrapper.get('h1').element)
    expect(plain(wrapper.get('.meta').text())).toContain('.scratch/kosten/')
    expect(rowsOf(wrapper, '.cost-tickets')).toEqual([
      '#06 Übersicht Bau-Ticket2 geteilte Sessions',
      '#07 Seiten Bug2 geteilte Sessions'
    ])
    const foot = plain(wrapper.get('.cost-tickets tfoot').text())
    expect(foot).toContain('Feature, jede Session einmal4')
    expect(foot).toContain('12,49 $')
    expect(wrapper.get('[data-cost-shared-note]').text()).toContain('Darum ergeben die Zeilen mehr als die Summe.')
    const sum = plain(wrapper.get('.cost-sum').text())
    expect(sum).toContain('16 Werkzeugaufrufe davon 1 fehlgeschlagen')
    expect(sum).toContain('2 geänderte Dateien')
    expect(sum).toContain('+40 Zeilen hinzugefügt')
    expect(wrapper.find('[data-cost-prices]').exists()).toBe(false)
    expect(wrapper.get('[data-cost-csv]').text()).toBe('CSV des Features')
    expect(rowsOf(wrapper, '.cost-sessions')).toEqual(['g Transkript gelöscht'])
  })

  it('sortiert über einen Kopf mit aria-sort; der Fokus bleibt auf dem Knopf', async () => {
    const { wrapper } = await mountScope({ kind: 'feature', id: 'kosten' })
    const head = wrapper.get('.cost-tickets [data-sort-key="title"]')
    ;(head.element as HTMLElement).focus()
    await head.trigger('click')
    expect(head.element.closest('th')?.getAttribute('aria-sort')).toBe('ascending')
    await head.trigger('click')
    expect(rowsOf(wrapper, '.cost-tickets')[0]).toContain('#07')
    expect(document.activeElement).toBe(head.element)
    const week = wrapper.findAll('.cost-range button').at(0)!
    ;(week.element as HTMLElement).focus()
    await week.trigger('click')
    expect(document.activeElement).toBe(week.element)
  })

  it('führt aus einer Zeile zum Ticket und ohne Verlauf eine Ebene hinauf zum Epic', async () => {
    const { wrapper, view } = await mountScope({ kind: 'feature', id: 'kosten' })
    expect(wrapper.get('.back-link').text()).toBe('Analytics')
    await wrapper.get('.cost-tickets [data-cost-ticket="kosten/07.md"] [data-cost-scope="ticket"]').trigger('click')
    await flushPromises()
    expect(view.view).toEqual({ kind: 'costs', scope: { kind: 'ticket', id: 'kosten/07.md' } })
    expect(wrapper.get('h1').text()).toBe('#07 Seiten')
    expect(document.activeElement).toBe(wrapper.get('h1').element)
    await wrapper.get('.back-link').trigger('click')
    await flushPromises()
    expect(view.view).toEqual({ kind: 'costs', scope: { kind: 'feature', id: 'kosten' } })
  })
})

describe('Kostenseite eines Tickets (kosten/07)', () => {
  it('zeigt Typ, Feature, Sessions mit Status und Hinweisen und öffnet das Ticket', async () => {
    const { wrapper } = await mountScope({ kind: 'ticket', id: 'kosten/07.md' })
    expect(wrapper.get('[data-cost-ticket-type]').text()).toBe('Bug')
    expect(wrapper.get('.meta [data-cost-scope="feature"]').text()).toBe('Kosten und Analytics')
    const [a, e] = wrapper.findAll('.cost-sessions tbody tr')
    expect(a!.findAll('.cost-note').map((note) => note.text())).toEqual([
      'geteilt mit 2 Tickets',
      '2 Subagenten',
      'Betrag gemeldet'
    ])
    expect(plain(a!.text())).toContain('läuft')
    expect(a!.find('.status-dot').exists()).toBe(true)
    expect(plain(a!.text())).toContain('1 h')
    expect(plain(e!.text())).toContain('gestartet aus „Kosten bauen“')
    expect(plain(wrapper.get('.cost-sessions tfoot').text())).toContain('Ticket, jede Session einmal')
    expect(wrapper.get('[data-cost-csv]').text()).toBe('CSV des Tickets')
    const open = vi.spyOn(useWorkflowNavigationStore(), 'openTicket').mockImplementation(() => {})
    await wrapper.get('[data-cost-open-ticket]').trigger('click')
    expect(open).toHaveBeenCalledWith('kosten/07.md')
  })

  it('exportiert nur die Sessions des Tickets', async () => {
    const { wrapper, api } = await mountScope({ kind: 'ticket', id: 'kosten/07.md' })
    api.answer(contract.costs.exportCsv, () => ({ kind: 'saved' }))
    await wrapper.get('[data-cost-csv]').trigger('click')
    await flushPromises()
    const [request] = vi.mocked(api.costs.exportCsv).mock.calls[0]!
    const lines = request.text.split('\r\n').slice(1).filter(Boolean)
    expect(lines.map((line) => line.split(',')[0]).sort()).toEqual(['a', 'a', 'a', 'e'])
  })

  it('zeigt einen gelöschten Umfang als „nicht gefunden“, ohne Tabellen und CSV', async () => {
    const { wrapper } = await mountScope({ kind: 'ticket', id: 'weg.md' })
    expect(wrapper.get('h1').text()).toBe('Ticket nicht gefunden')
    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.find('[data-cost-csv]').exists()).toBe(false)
    expect(wrapper.get('.back-link').text()).toBe('Kosten')
  })
})

describe('„Ohne Ticket“ (kosten/07)', () => {
  it('kennzeichnet außerhalb gestartete Sessions und verknüpft je Zeile mit einem Ticket', async () => {
    const { wrapper } = await mountScope({ kind: 'without-ticket' })
    expect(wrapper.get('h1').text()).toBe('Ohne Ticket')
    const row = wrapper.get('.cost-sessions tbody tr')
    expect(row.attributes('data-cost-outside')).toBe('true')
    expect(row.get('[data-cost-note="outside"]').text()).toBe('außerhalb der App gestartet')
    const link = row.get('[data-cost-link-ticket]')
    // Schmal zeigt der Knopf nur das Zeichen: Name und Tooltip bleiben.
    expect(link.text()).toBe('Mit Ticket verknüpfen')
    expect(link.attributes('title')).toBe('Mit Ticket verknüpfen')
    expect(wrapper.get('.cost-sessions').classes()).toContain('linking')
    await link.trigger('click')
    expect(useDialogsStore().open).toEqual({ kind: 'link', sessionId: 'x' })
    expect(wrapper.get('[data-cost-csv]').text()).toBe('CSV dieser Liste')
  })
})

describe('Kostenseite einer Session (kosten/07)', () => {
  it('zeigt Kennung, Status, Orte, Summenzeile, Tabellen, Kennzahlen, Verlauf und gestartete Sessions', async () => {
    const { wrapper } = await mountScope({ kind: 'session', id: 'a' })
    expect(wrapper.get('h1').text()).toBe('Kosten bauen')
    const meta = plain(wrapper.get('.meta').text())
    expect(meta).toContain('a· läuft·#06 Übersicht·#07 Seiten·Kosten und Analytics·Analytics·')
    const sum = plain(wrapper.get('.cost-sum').text())
    expect(sum).toContain('12,00 $ gemeldet')
    expect(sum).toContain('Laufzeit')
    expect(sum).toContain('Modellzeit')
    const models = wrapper.get('[data-cost-breakdown="model"]')
    expect(rowsOf(models, '')).toEqual(['claude-opus-4-5', 'claude-haiku-4-5 Subagenten'])
    expect(rowsOf(wrapper.get('[data-cost-breakdown="tokenKind"]'), '')[0]).toBe('Eingabe')
    const metrics = plain(wrapper.get('.cost-metrics').text())
    for (const part of ['4 Turns', '1 Verdichtungen', '2 Skills', '2 Websuchen', '1 min Werkzeugzeit', 'im Worktree'])
      expect(metrics).toContain(part)
    expect(wrapper.get('[data-cost-metric="files"]').text()).toContain('src/b.ts')
    expect(plain(wrapper.get('[data-cost-metric="prs"]').text())).toBe('Pull Requests #118 team/minimap')
    expect(rowsOf(wrapper.get('[data-cost-metric="subagents"]'), '')).toEqual(['Explore'])
    expect(wrapper.findAll('.cost-history .day')).toHaveLength(2)
    expect(rowsOf(wrapper, '.cost-sessions')[0]).toContain('Nebenarbeit')
    expect(wrapper.get('[data-cost-csv]').text()).toBe('CSV der Session')
  })

  it('öffnet die Session wie ein Klick auf die Kachel, wenn die Session-Liste sie kennt', async () => {
    const { wrapper } = await mountScope({ kind: 'session', id: 'a' })
    expect(wrapper.find('[data-cost-open-session]').exists()).toBe(false)
    useSessionsStore().sessions = [session({ id: 'a', title: 'Kosten bauen' })]
    await flushPromises()
    const open = vi.spyOn(useSessionPanesStore(), 'openSession').mockResolvedValue()
    await wrapper.get('[data-cost-open-session]').trigger('click')
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }))
  })

  it('bietet „Preis eintragen“ für ein Modell ohne Preis an', async () => {
    const { wrapper } = await mountScope({ kind: 'session', id: 'c' })
    await wrapper.get('[data-cost-breakdown="model"] .enter-price').trigger('click')
    expect(useDialogsStore().open).toEqual({ kind: 'cost-prices', model: 'claude-neu-1' })
  })

  it('führt eine gestartete Session ohne Verlauf zur startenden hinauf', async () => {
    const { wrapper, view } = await mountScope({ kind: 'session', id: 'e' })
    expect(wrapper.get('.back-link').text()).toBe('Kosten bauen')
    await wrapper.get('.back-link').trigger('click')
    await flushPromises()
    expect(view.view).toEqual({ kind: 'costs', scope: { kind: 'session', id: 'a' } })
  })
})

describe('Kostenseite eines Epics und die Wege aus der Übersicht (kosten/07)', () => {
  it('zeigt die Features des Epics und die direkt verknüpften Sessions', async () => {
    const { wrapper } = await mountScope({ kind: 'epic', id: 'analytics' })
    expect(wrapper.get('h1').text()).toBe('Analytics')
    expect(plain(wrapper.get('.cost-row').text())).toContain('% des Epics')
    expect(rowsOf(wrapper, '.cost-sessions')).toEqual(['f'])
    expect(plain(wrapper.get('.cost-sum').text())).toContain('5 Sessions')
    expect(wrapper.get('.back-link').text()).toBe('Kosten')
    expect(wrapper.get('[data-cost-csv]').text()).toBe('CSV des Epics')
  })

  it('führt aus der Übersicht zum Feature, zu „Ohne Ticket“ und zur Session', async () => {
    const { wrapper, view } = await mountScope(undefined)
    await wrapper.get('.cost-features .cost-row[data-cost-scope="feature"]').trigger('click')
    await flushPromises()
    expect(view.view).toEqual({ kind: 'costs', scope: { kind: 'feature', id: 'kosten' } })
    await wrapper.get('.back-link').trigger('click')
    await flushPromises()
    expect(view.view).toEqual({ kind: 'costs', scope: { kind: 'epic', id: 'analytics' } })
    await view.navigate({ type: 'costs' })
    await flushPromises()
    await wrapper.get('.cost-top [data-cost-scope="session"]').trigger('click')
    await flushPromises()
    expect(view.view).toEqual({ kind: 'costs', scope: { kind: 'session', id: 'a' } })
  })

  it('spricht Englisch', async () => {
    const { wrapper } = await mountScope({ kind: 'feature', id: 'kosten' }, scopeData(), 'en')
    expect(wrapper.get('[data-cost-csv]').text()).toBe('CSV of the feature')
    expect(plain(wrapper.get('.cost-tickets tfoot').text())).toContain('Feature, each session once')
  })
})
