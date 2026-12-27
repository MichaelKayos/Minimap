/** Die Liste auf der Seite „Azure DevOps“ (azure-devops/05): Baum, Tastatur, Filter, Öffnen und ihre Zustände. */
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import AzureDevOpsPage from '@src/renderer/src/components/azure-devops/AzureDevOpsPage.vue'
import { providePageHeading } from '@src/renderer/src/composables/use-page-heading'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import type { BacklogItem } from '@src/shared/azure-devops/backlog'
import type { ConnectionState } from '@src/shared/azure-devops/state'
import type { TeamsState } from '@src/shared/azure-devops/teams'
import { azureDevOps } from '@src/shared/contract/azure-devops'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const nord = { organization: 'nordlicht', project: 'Nordlicht App' }
const connected: ConnectionState = { kind: 'connected', connection: nord }
const unconfirmed: ConnectionState = { kind: 'unconfirmed', connection: nord }
const fetched = { at: new Date(2026, 11, 23, 9, 5).getTime(), incomplete: false }
const backlog: BacklogItem[] = [
  { id: 1, title: 'Rechnungen', type: 'Epic', state: 'Active', edited: false },
  { id: 2, title: 'Export <b>CSV</b>', type: 'Bug', state: 'New', parent: 1, assigned: 'Kim Beispiel', edited: true },
  { id: 3, title: 'Vorschau', type: 'Task', state: 'New', parent: 2, edited: false },
  { id: 4, title: 'Suche', type: 'Bug', state: 'Active', parent: 1100, edited: false }
]

/** Wie `MainPages.vue`: Steht der Fokus schon auf der Seite, bekommt ihn die Überschrift nicht. */
const Frame = defineComponent({
  setup() {
    providePageHeading((heading) => {
      if (!heading.closest('section')?.contains(document.activeElement)) heading.focus()
    })
    return () => h(AzureDevOpsPage)
  }
})

async function page(state: ConnectionState = connected, items = backlog, language: 'de' | 'en' = 'de') {
  const service: { state: ConnectionState; items: BacklogItem[]; fetched: boolean; teams: TeamsState } = {
    ...{ state, items, fetched: true, teams: { teams: [] } }
  }
  const api = createFakeApi()
  api.answer(azureDevOps.state, () => service.state)
  api.answer(azureDevOps.items, () => service.items)
  api.answer(azureDevOps.teams, () => service.teams)
  api.answer(azureDevOps.disconnect, () => ({ value: { kind: 'none' } }))
  api.answer(azureDevOps.backlog, () => ({
    items: service.items.length,
    edited: 0,
    ...(service.fetched && { fetched })
  }))
  const mounted = mountWithApp(Frame, { api, attach: true, language })
  await flushPromises()
  const { wrapper } = mounted
  const showFile = vi.spyOn(useViewOpenStore(), 'showFile').mockResolvedValue(true)
  const openInNewTab = vi.spyOn(useViewTabsStore(), 'openInNewTab').mockResolvedValue(true)
  const rows = () => wrapper.findAll('[role="treeitem"]')
  const ids = () => rows().map((row) => Number(row.attributes('data-key')))
  const row = (id: number) => wrapper.get(`[data-key="${id}"]`)
  const focused = () => Number(document.activeElement?.getAttribute('data-key'))
  const press = async (key: string) => {
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    await flushPromises()
  }
  const button = (name: string) => wrapper.findAll('button').find((one) => one.text() === name)
  const changed = async () => {
    api.emit('azureDevOps.backlogChanged', { items: service.items.length, edited: 0, fetched })
    await flushPromises()
  }
  return { ...mounted, api, service, showFile, openInNewTab, rows, ids, row, focused, press, button, changed }
}

describe('Baum', () => {
  it('stellt Work Items unter ihr Elternteil; Typ, Status, Zuständige und „Von Hand geändert“ stehen als Wort da', async () => {
    const { rows, ids, row, wrapper } = await page()
    expect(ids()).toEqual([1, 2, 3, 4])
    expect(rows().map((one) => one.attributes('aria-level'))).toEqual(['1', '2', '3', '1'])
    expect(row(1).attributes()).toMatchObject({ 'aria-expanded': 'true', 'aria-posinset': '1', 'aria-setsize': '2' })
    expect(row(3).attributes()).not.toHaveProperty('aria-expanded')
    expect(row(2).text().replace(/\s+/g, ' ')).toBe('Bug2 Export <b>CSV</b> Von Hand geändertKim BeispielNew')
    expect(wrapper.find('[role="tree"] b').exists()).toBe(false)
  })

  it('auf Englisch', async () => {
    const { wrapper, row } = await page(connected, backlog, 'en')
    expect(wrapper.findAll('option').map((one) => one.text())).toContain('Type · All')
    expect(wrapper.get('[type="search"]').attributes('placeholder')).toBe('Title or number')
    expect(row(2).text()).toContain('Edited by hand')
  })

  it('hat einen Tabstopp; Pfeile, Pos1 und Ende bewegen ihn, Links und Rechts klappen, Enter öffnet', async () => {
    const { rows, ids, row, focused, press, showFile } = await page()
    expect(rows().map((one) => one.attributes('tabindex'))).toEqual(['0', '-1', '-1', '-1'])
    ;(row(1).element as HTMLElement).focus()
    const steps = [
      ['ArrowDown', 2],
      ['ArrowRight', 3],
      ['ArrowLeft', 2],
      ['End', 4],
      ['ArrowUp', 3],
      ['Home', 1]
    ] as const
    for (const [key, id] of steps) {
      await press(key)
      expect([key, focused()]).toEqual([key, id])
    }
    await press('ArrowLeft')
    expect(ids()).toEqual([1, 4])
    expect(row(1).text()).toMatch(/Rechnungen 1/)
    expect(focused()).toBe(1)
    await press('ArrowRight')
    expect(ids()).toEqual([1, 2, 3, 4])
    await press('ArrowDown')
    expect(rows().map((one) => one.attributes('tabindex'))).toEqual(['-1', '0', '-1', '-1'])
    await press('Enter')
    expect(showFile).toHaveBeenCalledWith('.minimap/azure-devops/backlog/2.md', undefined)
  })

  it('„Alle zuklappen“ und der Pfeil einer Zeile klappen, ohne etwas zu öffnen', async () => {
    const { ids, row, button, showFile } = await page()
    await button('Alle zuklappen')?.trigger('click')
    expect(ids()).toEqual([1, 4])
    await row(1).get('.toggle').trigger('click')
    expect(ids()).toEqual([1, 2, 4])
    await button('Alle aufklappen')?.trigger('click')
    expect(ids()).toEqual([1, 2, 3, 4])
    expect(showFile).not.toHaveBeenCalled()
  })
})

describe('Öffnen', () => {
  it('ein Klick öffnet die Datei; zurück auf der Seite stehen Filter und Fokus wie zuvor, danach nicht mehr', async () => {
    const { wrapper, api, pinia, row, showFile, focused } = await page()
    await wrapper.findAll('select')[0]?.setValue('Bug')
    await row(4).trigger('click')
    expect(showFile).toHaveBeenCalledWith('.minimap/azure-devops/backlog/4.md', undefined)
    wrapper.unmount()
    const again = () => mountWithApp(Frame, { api, pinia, attach: true }).wrapper
    const back = again()
    await flushPromises()
    expect(focused()).toBe(4)
    expect(back.findAll('[role="treeitem"]')).toHaveLength(3)
    back.unmount()
    const later = again()
    await flushPromises()
    expect(document.activeElement).toBe(later.get('h1').element)
  })

  it('Mittelklick und Strg+Klick öffnen in einem neuen Tab, die Seite bleibt', async () => {
    const { row, showFile, openInNewTab } = await page()
    await row(3).trigger('auxclick', { button: 1 })
    await row(4).trigger('click', { ctrlKey: true, metaKey: true })
    expect(openInNewTab.mock.calls.map(([target]) => target)).toEqual(
      [3, 4].map((id) => ({ content: { kind: 'file', path: `.minimap/azure-devops/backlog/${id}.md` } }))
    )
    expect(showFile).not.toHaveBeenCalled()
  })
})

describe('Filter', () => {
  it('Treffer behalten ihre Eltern; „Links“ führt zum Elternteil, statt zuzuklappen', async () => {
    const { wrapper, ids, row, button, press, focused } = await page()
    await wrapper.get('[type="search"]').setValue('vorschau')
    expect(ids()).toEqual([1, 2, 3])
    expect([1, 2, 3].map((id) => row(id).classes('context'))).toEqual([true, true, false])
    expect(button('Alle zuklappen')?.attributes('disabled')).toBeDefined()
    ;(row(2).element as HTMLElement).focus()
    await press('ArrowLeft')
    expect(focused()).toBe(1)
    expect(ids()).toEqual([1, 2, 3])
    await press('/')
    expect(document.activeElement).toBe(wrapper.get('[type="search"]').element)
  })

  it('ohne Treffer führt „Filter zurücksetzen“ zur ganzen Liste', async () => {
    const { wrapper, ids, button } = await page()
    const [type, state] = wrapper.findAll('select')
    expect(type?.findAll('option').map((one) => one.text())).toEqual(['Typ · Alle', 'Bug', 'Epic', 'Task'])
    await type?.setValue('Epic')
    await state?.setValue('New')
    expect(wrapper.get('[role="status"]').text()).toBe('Keine Treffer')
    await button('Filter zurücksetzen')?.trigger('click')
    expect(ids()).toEqual([1, 2, 3, 4])
  })
})

describe('Umschalter der Teams (azure-devops/14)', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((end) => `7f0c1a52-93a5-4c7e-8d5e-0b8f7a1c2d3${end}`) as [
    string,
    string,
    string
  ]
  const area = (path: string) => ({ areas: [{ path, children: true }], iteration: '' })
  const teams = [
    { id: a, name: 'Abrechnung', scope: area('Nord\\Abrechnung') },
    { id: b, name: 'Portal', scope: area('Nord\\Portal') },
    { id: c, name: 'Vertrieb' }
  ]
  const items = backlog.map((one) => ({
    ...one,
    iteration: 'Nord',
    area: one.id === 1 ? 'Nord\\Abrechnung' : 'Nord\\Portal'
  }))
  const withTeams = async (state: TeamsState, language: 'de' | 'en' = 'de') => {
    const mounted = await page(connected, items, language)
    mounted.service.teams = state
    await mounted.changed()
    const select = () => mounted.wrapper.find('select[aria-label="Team"]')
    const stand = () => mounted.wrapper.get('.stand').text()
    return { ...mounted, select, stand }
  }

  it.each([[[]], [teams.slice(0, 1)]])('fehlt ohne mehrere Teams: %o', async (some) => {
    expect((await withTeams({ teams: some })).select().exists()).toBe(false)
  })

  it('steht vor Typ und Status; ein Team zeigt sein Backlog, Eltern anderer Teams als „Nicht im Team“', async () => {
    const { select, stand, wrapper, ids, row, api } = await withTeams({ teams })
    expect(wrapper.findAll('select').map((one) => one.attributes('aria-label'))).toEqual(['Team', 'Typ', 'Status'])
    const options = select().findAll('option')
    expect(options.map((one) => one.text())).toEqual(['Team · Alle', 'Abrechnung', 'Portal', 'Vertrieb · nicht lesbar'])
    expect(options.map((one) => one.attributes('disabled') !== undefined)).toEqual([false, false, false, true])
    expect(stand()).toContain('4 offen')
    await select().setValue(b)
    expect(ids()).toEqual([1, 2, 3, 4])
    expect([1, 2].map((id) => row(id).text().includes('Nicht im Team'))).toEqual([true, false])
    expect(stand()).toContain('3 offen')
    expect(stand()).toContain('1 von Hand geändert')
    expect(wrapper.findAll('select')[1]?.findAll('option')).toHaveLength(3)
    await select().setValue(a)
    expect(ids()).toEqual([1])
    expect(stand()).not.toContain('von Hand geändert')
    expect(api.azureDevOps.fetch).not.toHaveBeenCalled()
    await select().setValue('')
    expect(stand()).toContain('4 offen')
  })

  it('ein Team ohne offene Work Items sagt das; der Umschalter bleibt', async () => {
    const none = { id: c, name: 'Vertrieb', scope: area('Nord\\Vertrieb') }
    const { wrapper, select, button } = await withTeams({ teams: [...teams.slice(0, 2), none], chosen: c })
    expect(wrapper.get('.body [role="status"]').text()).toBe('Keine offenen Work Items')
    expect(button('Filter zurücksetzen')).toBeUndefined()
    expect(select().exists()).toBe(true)
  })

  it.each([
    [{ teams: [], reason: 'timeout' as const }, 'Teams nicht abgerufen · Zeitüberschreitung'],
    [{ teams: [], reason: 'too-many-teams' as const }, 'Teams nicht abgerufen · Zu viele Teams · höchstens 50'],
    [{ teams: teams.slice(0, 2), chosen: c }, 'Gewähltes Team nicht mehr vorhanden'],
    [{ teams, chosen: c }, 'Vertrieb · nicht lesbar']
  ])('gilt die Wahl nicht, stehen alle da und der Grund als Wort: %o', async (state, text) => {
    const { wrapper, ids } = await withTeams(state)
    expect(wrapper.get('.body [role="status"]').text()).toBe(text)
    expect(ids()).toEqual([1, 2, 3, 4])
  })

  it('auf Englisch', async () => {
    const { select, row } = await withTeams({ teams, chosen: b }, 'en')
    expect(select().findAll('option')[3]?.text()).toBe('Vertrieb · not readable')
    expect(row(1).text()).toContain('Not in team')
  })
})

describe('Zustände', () => {
  it.each([unconfirmed, { ...unconfirmed, before: { ...nord, organization: 'suedwind' } }])(
    'unter einer unbestätigten Verbindung steht, was im Projekt liegt; nichts geht an den Dienst: %o',
    async (state) => {
      const { wrapper, api, ids } = await page(state)
      expect(wrapper.find('.attention').exists()).toBe(true)
      expect(ids()).toEqual([1, 2, 3, 4])
      expect(api.azureDevOps.connect).not.toHaveBeenCalled()
      expect(api.azureDevOps.fetch).not.toHaveBeenCalled()
    }
  )

  it('bestätigt ohne Abruf nennt der Stand das; die Liste steht da', async () => {
    const { wrapper, service, ids } = await page()
    service.fetched = false
    window.dispatchEvent(new Event('focus'))
    await flushPromises()
    expect(wrapper.get('.stand').text()).toContain('Auf diesem Rechner noch nicht abgerufen')
    expect(ids()).toHaveLength(4)
  })

  it('abgerufen und leer steht „Keine offenen Work Items“ da, ohne Filter', async () => {
    const { wrapper } = await page(connected, [])
    expect(wrapper.get('.body [role="status"]').text()).toBe('Keine offenen Work Items')
    expect(wrapper.find('[type="search"]').exists()).toBe(false)
  })

  it('nach dem Trennen steht keine Liste mehr da', async () => {
    const { wrapper, button } = await page()
    await button('Trennen')?.trigger('click')
    const confirm = wrapper.findAll('[role="alertdialog"] button').find((one) => one.text().startsWith('Trennen'))
    await confirm?.trigger('click')
    await flushPromises()
    expect(wrapper.find('form').exists()).toBe(true)
    expect(wrapper.find('[role="tree"]').exists()).toBe(false)
  })

  it('folgt den Dateien, auch der Verbindung; der Fokus geht nicht verloren, wenn seine Zeile verschwindet', async () => {
    const { wrapper, service, ids, row, focused, changed } = await page()
    ;(row(4).element as HTMLElement).focus()
    service.items = backlog.slice(0, 2)
    await changed()
    expect(ids()).toEqual([1, 2])
    expect(focused()).toBe(1)
    service.state = { kind: 'unconfirmed', connection: { ...nord, organization: 'suedwind' }, before: nord }
    service.items = backlog.slice(0, 1)
    await changed()
    expect(wrapper.find('.attention').text()).toBe('Verbindung geändert · nicht bestätigt')
    expect(ids()).toEqual([1])
  })
})
