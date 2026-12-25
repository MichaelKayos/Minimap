/**
 * Die Seite „Kosten“ (kosten/06) mit der Fake-API: Kopf, Summe mit Einordnung, Features,
 * „Ohne Ticket“, teuerste Sessions, Aufschlüsselungen, leerer Zeitraum, Preise und CSV.
 */
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CostsPage from '@src/renderer/src/components/costs/CostsPage.vue'
import { contract } from '@src/shared/contract'
import type { CostData } from '@src/shared/costs/cost-data'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useViewStore } from '@src/renderer/src/stores/view'
import { folderData, teamFolderData } from '@tests/fakes/cost-folder'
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

async function mountPage(data: CostData = folderData(), language: 'de' | 'en' = 'de') {
  const api = createFakeApi()
  api.answer(contract.costs.watch, () => undefined)
  api.answer(contract.costs.snapshot, () => data)
  const result = mountWithApp(CostsPage, { api, attach: true, language })
  mounted.push(result.wrapper)
  await flushPromises()
  return result
}

describe('Seite „Kosten“ (kosten/06)', () => {
  it('zeigt Kopf, Metazeile und Summe mit sichtbarer Einordnung', async () => {
    const { wrapper } = await mountPage()
    expect(wrapper.get('h1').text()).toBe('Kosten')
    expect(document.activeElement).toBe(wrapper.get('h1').element)
    expect(wrapper.get('.back-link').text()).toBe('Sessions')
    expect(wrapper.findAll('.meta > :not([aria-hidden])').map((one) => one.text())).toEqual([
      '.scratch/',
      'letzte 30 Tage',
      'Sessions dieses Rechners'
    ])
    const sum = plain(wrapper.get('.cost-sum').text())
    expect(sum).toContain('10,90 $ + unbekannt geschätzt')
    expect(sum).toContain('12,00 $ gemeldet')
    expect(sum).toContain('14 Werkzeugaufrufe davon 1 fehlgeschlagen')
    expect(sum).toContain('Geschätzt nach API-Preisen')
    expect(sum).toContain('Ohne 500.000 Tokens von claude-neu-1: Preis unbekannt. Preis eintragen')
    expect(sum).not.toContain('0,00 $')
  })

  it('zeigt Features mit Anteil, nach Epic gruppiert, und die teuersten Sessions', async () => {
    const { wrapper } = await mountPage()
    const features = wrapper.findAll('.cost-features .cost-row strong').map((one) => one.text())
    expect(features).toEqual(['Kosten und Analytics', 'Workflow-Board'])
    expect(plain(wrapper.get('.cost-features .cost-row').text())).toContain('100 % des Ordners')
    await wrapper.get('[data-cost-group-epics]').trigger('click')
    expect(wrapper.get('[data-cost-group-epics]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.findAll('.cost-features section.epic').map((one) => one.attributes('aria-label'))).toEqual([
      'Analytics',
      'Ohne Epic'
    ])
    const top = wrapper.findAll('.cost-top tbody tr').map((row) => row.find('td').text())
    expect(top).toEqual(['a', 'b', 'c'])
    const types = wrapper.get('[data-cost-breakdown="ticketType"]')
    expect(plain(types.text())).toContain('Bau-Ticket')
    expect(types.text()).toContain('Eine Session an Tickets mehrerer Typen zählt bei jedem Typ.')
    expect(wrapper.find('[data-cost-breakdown="tool"]').text()).toContain('Read')
  })

  it('zeigt „Ohne Ticket“ abgesetzt, wenn dort Sessions im Zeitraum liegen', async () => {
    const { wrapper } = await mountPage()
    expect(wrapper.find('.cost-features .apart').exists()).toBe(false)
    await wrapper.findAll('.cost-range button').at(2)!.trigger('click')
    expect(wrapper.get('.cost-features .apart strong').text()).toBe('Ohne Ticket')
  })

  it('zeigt einen leeren Zeitraum mit letztem aktiven Tag und „Alles anzeigen“; der Fokus bleibt', async () => {
    const data = folderData()
    data.today = '2027-03-01'
    const { wrapper } = await mountPage(data)
    const week = wrapper.findAll('.cost-range button').at(0)!
    ;(week.element as HTMLElement).focus()
    await week.trigger('click')
    const empty = wrapper.get('.cost-empty')
    expect(empty.get('strong').text()).toBe('Keine Tokens in den letzten 7 Tagen')
    expect(plain(empty.text())).toContain('Zuletzt aktiv am 18. Dezember 2026.')
    expect(empty.get('button').text()).toBe('Alles anzeigen')
    expect(document.activeElement).toBe(week.element)
    expect(wrapper.find('[data-cost-csv]').exists()).toBe(false)
    await wrapper.get('.cost-empty button').trigger('click')
    expect(wrapper.find('.cost-sum').exists()).toBe(true)
  })

  it('behält Fokus und Stand bei einem neuen Stand und meldet sich beim Verlassen ab', async () => {
    const { wrapper, api } = await mountPage()
    const toggle = wrapper.get('[data-cost-group-epics]')
    ;(toggle.element as HTMLElement).focus()
    api.emit('costs.changed', { ...folderData(), revision: 5 })
    await flushPromises()
    expect(document.activeElement).toBe(toggle.element)
    wrapper.unmount()
    mounted.splice(0)
    expect(api.costs.unwatch).toHaveBeenCalledTimes(1)
  })

  it('öffnet den Preisdialog aus 08, mit dem Modell über „Preis eintragen“', async () => {
    const { wrapper } = await mountPage()
    const dialogs = useDialogsStore()
    await wrapper.get('[data-cost-prices]').trigger('click')
    expect(dialogs.open).toEqual({ kind: 'cost-prices' })
    dialogs.close()
    await wrapper.get('.cost-basis .enter-price').trigger('click')
    expect(dialogs.open).toEqual({ kind: 'cost-prices', model: 'claude-neu-1' })
  })

  it('exportiert den Zeitraum als CSV und sagt ruhig, dass es gespeichert ist', async () => {
    const { wrapper, api } = await mountPage()
    api.answer(contract.costs.exportCsv, () => ({ kind: 'saved' }))
    await wrapper.get('[data-cost-csv]').trigger('click')
    await flushPromises()
    const [request] = vi.mocked(api.costs.exportCsv).mock.calls[0]!
    expect(request.suggestedName).toBe('kosten-2026-12-19.csv')
    expect(request.text.split('\r\n')).toHaveLength(5)
    expect(wrapper.get('[data-cost-status="export"]').text()).toBe('CSV gespeichert.')
  })

  it('öffnet eine Session, die die Session-Liste kennt', async () => {
    const { wrapper } = await mountPage()
    useSessionsStore().sessions = [session({ id: 'a', title: 'Kosten bauen' })]
    await flushPromises()
    const open = vi.spyOn(useSessionPanesStore(), 'openSession').mockResolvedValue()
    const buttons = wrapper.findAll('[data-cost-open-session]')
    expect(buttons).toHaveLength(1)
    await buttons[0]!.trigger('click')
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }))
  })

  it('zeigt ruhige Hinweise zum Kostenbuch und spricht Englisch', async () => {
    const { wrapper } = await mountPage(folderData({ book: { state: 'newer' } }), 'en')
    expect(wrapper.get('h1').text()).toBe('Costs')
    expect(wrapper.get('[data-cost-notice="bookNewer"]').text()).toContain('newer version of Minimap')
    expect(wrapper.get('[data-cost-csv]').text()).toBe('Export CSV')
  })

  it('speichert nur auf Klick für das Team und sagt ruhig, wo; ohne andere Rechner keine Wahl (kosten/09)', async () => {
    const { wrapper, api } = await mountPage()
    expect(wrapper.find('[data-cost-people]').exists()).toBe(false)
    expect(api.costs.saveTeamSnapshot).not.toHaveBeenCalled()
    await wrapper.get('[data-cost-share]').trigger('click')
    await flushPromises()
    expect(api.costs.saveTeamSnapshot).toHaveBeenCalledTimes(1)
    expect(wrapper.get('[data-cost-status="team"]').text()).toBe(
      'Für das Team gespeichert unter .minimap/usage/rechner.json. Mit Git teilen, damit andere es sehen.'
    )
    api.answer(contract.costs.saveTeamSnapshot, () => ({ kind: 'failed', reason: 'denied' }))
    await wrapper.get('[data-cost-share]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-cost-status="team"]').text()).toBe('Keine Rechte am Ordner .minimap/usage.')
  })

  it('nennt neben „Für das Team speichern“ die Bezeichnung und öffnet „Bezeichnung ändern“ (kosten/09)', async () => {
    const { wrapper } = await mountPage()
    const button = wrapper.get('[data-cost-machine]')
    expect(button.text()).toBe('Rechner')
    expect(button.attributes('aria-label')).toBe('Bezeichnung ändern, jetzt „Rechner“')
    await button.trigger('click')
    expect(useDialogsStore().open).toEqual({ kind: 'cost-machine' })
  })

  it('führt im Team die Sessions anderer Rechner mit, ohne doppelt zu zählen, auch auf der Ticketseite (kosten/09)', async () => {
    const { wrapper } = await mountPage(teamFolderData())
    const people = wrapper.get('[data-cost-people]')
    expect(people.findAll('button').map((one) => [one.text(), one.attributes('aria-pressed')])).toEqual([
      ['Nur ich', 'true'],
      ['Team', 'false']
    ])
    expect(plain(wrapper.get('.cost-sum').text())).toContain('10,90 $ + unbekannt geschätzt')
    await people.findAll('button')[1]!.trigger('click')
    expect(plain(wrapper.get('.cost-sum').text())).toContain('24,90 $ + unbekannt geschätzt')
    expect(plain(wrapper.get('.cost-sum').text())).toContain('6 geänderte Dateien')
    expect(wrapper.findAll('.cost-top tbody tr').map((row) => row.find('td').text())[0]).toBe('t')
    expect(wrapper.get('.meta').text()).toContain('Sessions des Teams (2 Rechner)')
    await useViewStore().navigate({ type: 'costs', scope: { kind: 'ticket', id: 'kosten/06.md' } })
    await flushPromises()
    expect(wrapper.get('[data-cost-people] [aria-pressed="true"]').text()).toBe('Team')
    expect(plain(wrapper.get('.cost-sum').text())).toContain('3 Sessions')
  })

  it('spricht im Team Englisch (kosten/09)', async () => {
    const { wrapper } = await mountPage(teamFolderData(), 'en')
    expect(wrapper.get('[data-cost-share]').text()).toBe('Save for the team')
    await wrapper.get('[data-cost-people]').findAll('button')[1]!.trigger('click')
    expect(wrapper.get('[data-cost-people]').text()).toContain('Only me')
    expect(wrapper.get('.meta').text()).toContain('Team sessions (2 computers)')
  })
})
