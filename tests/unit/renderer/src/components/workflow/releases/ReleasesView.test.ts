import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { sids } from '@tests/fakes/session-id'
import { session } from '@tests/unit/builders'
import { numbered, readFile, releaseFile } from '@tests/unit/release-builders'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { boardTickets, openReleases, wordsOf } from './releases.testutil'

const planned = releaseFile({
  version: '0.2.0',
  name: 'Bauernhof',
  plannedReleaseDate: '2027-01-15',
  scope: [
    { kind: 'epic', id: 'launch' },
    { kind: 'ticket', id: 'farm/02' },
    { kind: 'feature', id: 'weg' }
  ]
})
const released = releaseFile({
  version: '0.1.0',
  name: 'Anfang',
  status: 'released',
  plannedReleaseDate: '2026-11-30',
  releaseDate: '2026-12-01',
  shipped: ['updates/01', 'updates/03', 'farm/01']
})

describe('Umschalter Features | Releases', () => {
  it('führt hin und zurück, setzt den Fokus auf die Überschrift und lässt den Bereich gleich', async () => {
    const { wrapper, button } = await openReleases([planned])
    const area = useViewStore().workflowView
    expect(button('Releases')?.attributes('aria-pressed')).toBe('true')
    await button('Features')?.trigger('click')
    await flushPromises()
    expect(useViewStore().view).toEqual({ kind: 'features' })
    expect(useViewStore().workflowView).toBe(area)
    expect(document.activeElement?.id).toBe('features-title')
    expect(wrapper.find('.release-lane').exists()).toBe(false)
    await button('Releases')?.trigger('click')
    await flushPromises()
    expect(document.activeElement?.id).toBe('features-title')
    expect(button('Releases')?.attributes('aria-pressed')).toBe('true')
  })

  it('beobachtet, solange die Ansicht zu sehen ist, auch auf der Seite eines Releases', async () => {
    const { api, wrapper } = await openReleases([planned])
    const unwatch = vi.spyOn(api.releases, 'unwatch')
    await wrapper.get('.release-lane .version').trigger('click')
    await flushPromises()
    expect(unwatch).not.toHaveBeenCalled()
    useWorkflowNavigationStore().showFeatures()
    await flushPromises()
    expect(unwatch).toHaveBeenCalledOnce()
    expect(api.listeners('releases.state')).toBe(0)
  })
})

describe('Offen und Abgeschlossen', () => {
  it('nennt beide Zahlen; der Wechsel behält den Fokus auf dem Knopf', async () => {
    const { button, wrapper } = await openReleases([released, planned, releaseFile({ version: '0.3.0' })])
    expect(button('Offen')?.text()).toBe('Offen 2')
    const closed = button('Abgeschlossen')!
    expect(closed.text()).toBe('Abgeschlossen 1')
    ;(closed.element as HTMLElement).focus()
    await closed.trigger('click')
    await flushPromises()
    expect(wrapper.find('.closed-releases').exists()).toBe(true)
    expect(document.activeElement).toBe(closed.element)
  })

  it('zeigt ohne Release nur „Neues Release …“', async () => {
    const { wrapper } = await openReleases([])
    expect(wrapper.get('.body').text()).toBe('Neues Release …')
    expect(wrapper.find('.lists').exists()).toBe(false)
    expect(wrapper.findAll('button').filter((one) => one.text() === 'Neues Release …')).toHaveLength(1)
  })

  it('nennt einen Ordner, der sich nicht lesen lässt, statt „kein Release“', async () => {
    const { textOf, button } = await openReleases([planned], { problem: 'unreadable' })
    expect(textOf('.body')).toBe('Ordner der Releases nicht lesbar')
    expect(button('Neues Release')).toBeUndefined()
  })

  it('zeigt die gelesenen Releases, wenn es zu viele Dateien sind, und nennt das', async () => {
    const { textOf, button, wrapper, openPage } = await openReleases([planned], { problem: 'truncated' })
    expect(textOf('.body')).toContain('Zu viele Dateien: nur 500 gelesen')
    expect(button('Neues Release …')).toBeDefined()
    expect(wrapper.findAll('.release-lane')).toHaveLength(1)
    await openPage()
    expect(textOf('.release-page h1')).toBe('0.2.0 Bauernhof')
    expect(wrapper.text()).not.toContain('Zu viele Dateien')
  })

  it('liest noch, solange kein Stand gemeldet ist', async () => {
    const { textOf } = await openReleases()
    expect(textOf('.body')).toContain('Releases werden gelesen')
  })
})

describe('Bahnen', () => {
  it('zeigt Version, Name, Status, Zieldatum und Fortschritt als Wort mit Balken, in der Folge nach SemVer', async () => {
    const { wrapper, textOf } = await openReleases([releaseFile({ version: '0.10.0', status: 'in-progress' }), planned])
    expect(wrapper.findAll('.release-lane .version').map((one) => one.text())).toEqual(['0.2.0', '0.10.0'])
    const head = textOf('.release-lane header')
    for (const part of ['geplant', 'Bauernhof', '15. Januar 2027', '2 von 4 Tickets erledigt', '2 verworfen'])
      expect(head).toContain(part)
    expect(wrapper.get('.release-lane .bar .done').attributes('style')).toContain('50%')
    expect(wrapper.findAll('.release-lane header')[1]?.text()).toMatch(/in Arbeit.*ohne Datum.*Kein Umfang/s)
  })

  it('zeigt je Eintrag eine Karte mit Fortschritt oder Zustand, ein fehlendes Ziel als „nicht gefunden“', async () => {
    const { wrapper } = await openReleases([planned])
    const cards = wrapper.findAll('.scope-card').map((card) => card.text().replace(/\s+/g, ' '))
    expect(cards).toHaveLength(3)
    expect(cards[0]).toMatch(/Launch.*2 Features.*2 von 4 Tickets erledigt/)
    expect(cards[1]).toMatch(/farm #02.*Tiere.*blockiert/)
    expect(cards[2]).toMatch(/weg.*nicht gefunden/)
  })

  it('klappt ein Epic auf seine Features auf', async () => {
    const { wrapper } = await openReleases([planned])
    const fold = wrapper.get('.scope-card.epic button[aria-expanded]')
    expect(fold.attributes('aria-expanded')).toBe('false')
    await fold.trigger('click')
    expect(fold.attributes('aria-expanded')).toBe('true')
    expect(wrapper.findAll('.members li').map((one) => one.text())).toEqual([
      expect.stringMatching(/Updates.*1 von 2/),
      expect.stringMatching(/Farm.*1 von 2/)
    ])
  })

  it('der Titel eines Epics oder Features führt zu seinem Board, auch der eines Features im Epic', async () => {
    const both = releaseFile({
      scope: [
        { kind: 'epic', id: 'launch' },
        { kind: 'feature', id: 'farm' }
      ]
    })
    const { wrapper, send } = await openReleases([both])
    const follow = async (selector: string, at = 0): Promise<unknown> => {
      useWorkflowNavigationStore().showReleases('open')
      await flushPromises()
      await send([both])
      if (selector.includes('.members')) await wrapper.get('.scope-card.epic button[aria-expanded]').trigger('click')
      await wrapper.findAll(selector)[at]!.trigger('click')
      await flushPromises()
      return useViewStore().view
    }
    expect(await follow('.scope-card.epic .scope-title')).toMatchObject({ kind: 'features', epic: 'launch' })
    expect(await follow('.scope-card.feature .scope-title')).toMatchObject({ kind: 'board', feature: 'farm' })
    expect(await follow('.members .scope-title', 0)).toMatchObject({ kind: 'board', feature: 'updates' })
  })

  it('zeigt eine Änderung an Dateien und Tickets von außen ohne neues Öffnen', async () => {
    const { wrapper, send, showTickets, textOf } = await openReleases([planned])
    await showTickets(boardTickets().map((one) => (one.title === 'Tiere' ? { ...one, status: 'resolved' } : one)))
    expect(textOf('.release-lane header')).toContain('3 von 4 Tickets erledigt')
    await send([planned, releaseFile({ version: '0.4.0' })])
    expect(wrapper.findAll('.release-lane')).toHaveLength(2)
  })
})

describe('Was läuft, dich braucht und blockiert ist (UC4)', () => {
  const states = () => {
    useSessionsStore().sessions = [session({ id: 's1', status: 'running' }), session({ id: 's2', status: 'needs-you' })]
    return [
      ...boardTickets().map((one) => (one.title === 'Updates laden' ? { ...one, sessions: sids('s1') } : one)),
      { ...numbered('farm/04', { title: 'Zaun' }), sessions: sids('s2') }
    ]
  }

  it('nennt die Summen als Wort je Release, Epic und Feature, ohne eine Null', async () => {
    const { wrapper, showTickets, textOf, openPage } = await openReleases([
      releaseFile({ scope: [{ kind: 'epic', id: 'launch' }] })
    ])
    expect(textOf('.release-lane header')).not.toMatch(/läuft|braucht dich/)
    await showTickets(states())
    const all = '1 braucht dich 1 läuft 1 blockiert'
    const statesIn = (selector: string) => wrapper.findAll(`${selector} .states`).map((one) => wordsOf(one.element))
    expect(statesIn('.release-lane header')).toEqual([all])
    expect(statesIn('.scope-card')).toEqual([all])
    await wrapper.get('.scope-card.epic button[aria-expanded]').trigger('click')
    expect(statesIn('.members')).toEqual(['1 läuft', '1 braucht dich 1 blockiert'])
    await openPage()
    expect(statesIn('.release-page > header')).toEqual([all])
    expect(statesIn('.scope-rows')).toEqual([all])
  })
})

describe('Abgeschlossen', () => {
  it('listet Version, Name, Status, Datum und Fortschritt; veröffentlicht zählt „shipped“', async () => {
    const cancelled = releaseFile({ version: '0.1.5', status: 'cancelled', scope: [{ kind: 'feature', id: 'farm' }] })
    const { wrapper, button } = await openReleases([released, cancelled, planned])
    await button('Abgeschlossen')?.trigger('click')
    await flushPromises()
    const rows = wrapper.findAll('tbody tr').map((row) => row.findAll('td').map((cell) => cell.text()))
    expect(rows).toEqual([
      ['0.1.5', '', 'abgesagt', 'ohne Datum', '', '1 von 2 Tickets erledigt · 1 verworfen'],
      ['0.1.0', 'Anfang', 'veröffentlicht', '30. November 2026', '1. Dezember 2026', '3 Tickets ausgeliefert']
    ])
  })
})

describe('Zustand der Dateien', () => {
  const states: [string, string, string][] = [
    ['0.5.0.md', 'schema_version: 1\nversion: "0.6.0"', 'Version ungleich Dateiname'],
    ['0.5.0.md', 'version: "0.5', 'Frontmatter nicht lesbar'],
    ['0.5.0.md', 'schema_version: 99\nversion: "0.5.0"', 'Neueres Format'],
    ['neu.md', 'schema_version: 1\nversion: "neu"', 'Version ist kein SemVer']
  ]
  it.each(states)('ungültig: %s mit %j nennt „%s“ und lässt sich nur öffnen', async (fileName, head, reason) => {
    const { wrapper } = await openReleases([readFile(fileName, head)])
    const item = wrapper.get('.invalid-releases li')
    expect(item.text()).toContain(fileName)
    expect(item.text()).toContain(reason)
    expect(wrapper.find('.release-lane').exists()).toBe(false)
    expect(item.findAll('button')).toHaveLength(1)
    const open = vi.spyOn(useViewOpenStore(), 'showFile').mockResolvedValue(undefined as never)
    await item.get('button').trigger('click')
    expect(open.mock.calls[0]?.[0]).toBe(`.scratch/releases/plan/${fileName}`)
  })

  it('teilweise ungültig: steht als Bahn da und nennt seine Felder', async () => {
    const file = readFile(
      '0.5.0.md',
      'schema_version: 1\nversion: "0.5.0"\nplanned_release_date: "bald"\nstatus: planned'
    )
    const { textOf } = await openReleases([file])
    expect(textOf('.release-problems')).toBe('Ungültig: Zieldatum')
  })
})

describe('Seite eines Releases', () => {
  it('öffnet sich aus der Bahn und zeigt Felder, Fortschritt und die Tickets des Umfangs mit Zustand', async () => {
    const { wrapper, textOf } = await openReleases([planned])
    await wrapper.get('.release-lane .version').trigger('click')
    await flushPromises()
    expect(useViewStore().view).toEqual({ kind: 'features', releases: 'open', release: '0.2.0.md' })
    expect(document.activeElement?.id).toBe('features-title')
    expect(textOf('.release-page h1')).toBe('0.2.0 Bauernhof')
    const fields = wrapper
      .findAll('.release-form :is(input, select)')
      .map((one) => (one.element as HTMLInputElement).value)
    expect(fields).toEqual(['Bauernhof', 'planned', '2027-01-15'])
    expect(textOf('.release-page header')).toContain('2 von 4 Tickets erledigt · 2 verworfen')
    const scope = textOf('.scope-rows')
    expect(scope).toMatch(/updates #02 ?Updates laden.*bereit/)
    expect(scope).toMatch(/farm #02 ?Tiere.*blockiert/)
    expect(scope).toMatch(/weg.*nicht gefunden/)
    expect(wrapper.findAll('.scope-rows .tickets')).toHaveLength(2)
  })

  it('führt vom Titel eines Epics und Features im Umfang zu seinem Board; ein fehlendes Ziel hat keinen Weg', async () => {
    const { wrapper, openPage } = await openReleases([planned])
    await openPage()
    const titles = wrapper.findAll('.scope-rows .scope-title')
    expect(titles.map((one) => one.text())).toEqual(['Launch'])
    await titles[0]!.trigger('click')
    await flushPromises()
    expect(useViewStore().view).toMatchObject({ kind: 'features', epic: 'launch' })
  })

  it('zählt veröffentlicht die ausgelieferten Tickets, ohne Balken; zurück geht es in die Liste', async () => {
    const { wrapper, button, textOf } = await openReleases([released])
    await button('Abgeschlossen')?.trigger('click')
    await flushPromises()
    expect(wrapper.find('.closed-releases .bar').exists()).toBe(false)
    await wrapper.get('.closed-releases .version').trigger('click')
    await flushPromises()
    expect(textOf('.release-page header .release-progress')).toBe('3 Tickets ausgeliefert')
    expect(wrapper.find('.release-page .bar').exists()).toBe(false)
    expect(textOf('.facts')).toContain('1. Dezember 2026')
    expect(wrapper.findAll('.tickets .row')).toHaveLength(3)
    await wrapper.get('.back-link').trigger('click')
    await flushPromises()
    expect(wrapper.find('.closed-releases').exists()).toBe(true)
  })

  it('bleibt veröffentlicht fest, wenn ein ausgeliefertes Ticket wieder läuft oder seine Datei fehlt (D30)', async () => {
    const { wrapper, openPage, showTickets, textOf } = await openReleases([released])
    await openPage(true)
    const before = textOf('.release-page header')
    const rows = () => wrapper.findAll('.scope-rows .row').map((row) => wordsOf(row.element))
    expect(rows()).toEqual(['updates #01 Updates suchen', 'updates #03 Updates verwerfen', 'farm #01 Felder'])

    useSessionsStore().sessions = [session({ id: 's1', status: 'running' })]
    const reopened = boardTickets().map((one) =>
      one.title === 'Updates suchen' ? { ...one, status: 'ready-for-agent', sessions: sids('s1') } : one
    )
    await showTickets(reopened.filter(({ title }) => title !== 'Felder'))
    expect(textOf('.release-page header')).toBe(before)
    expect(rows()).toEqual([
      'updates #01 Updates suchen',
      'updates #03 Updates verwerfen',
      'farm/01 Ticket nicht gefunden'
    ])
  })

  it('nennt einen Ordner, der sich nicht lesen lässt, statt weiter zu laden, und zeigt danach wieder die Datei', async () => {
    const { send, textOf, openPage, wrapper } = await openReleases([planned])
    await openPage()
    await send([], 'unreadable')
    expect(textOf('.release-page .body')).toBe('Ordner der Releases nicht lesbar')
    expect(wrapper.find('.back-link').exists()).toBe(true)
    await send([planned])
    expect(textOf('.release-page h1')).toBe('0.2.0 Bauernhof')
    expect(textOf('.release-page .body')).not.toContain('nicht lesbar')
  })

  it('zeigt von einer Datei, die ungültig wird, nur Grund und „Datei öffnen“, und geht zurück, wenn sie verschwindet', async () => {
    const { wrapper, send, textOf } = await openReleases([planned])
    await wrapper.get('.release-lane .version').trigger('click')
    await send([readFile('0.2.0.md', 'version: "0.2')])
    expect(textOf('.release-page .body')).toBe('Frontmatter nicht lesbar Datei öffnen'.replace(' Datei', 'Datei'))
    expect(wrapper.find('.release-form').exists()).toBe(false)
    await send([])
    expect(useViewStore().view).toEqual({ kind: 'features', releases: 'open' })
  })
})

it('spricht Englisch', async () => {
  const { textOf } = await openReleases([planned], { language: 'en' })
  const head = textOf('.release-lane header')
  for (const part of ['planned', 'January 15, 2027', '2 of 4 tickets done', '2 discarded']) expect(head).toContain(part)
})

it('kennt ein Ticket, dessen Datei dazukommt', async () => {
  const file = releaseFile({ scope: [{ kind: 'ticket', id: 'farm/09' }] })
  const { textOf, showTickets } = await openReleases([file])
  expect(textOf('.scope-card')).toContain('nicht gefunden')
  await showTickets([...boardTickets(), numbered('farm/09', { title: 'Ernte' })])
  expect(textOf('.scope-card')).toContain('Ernte')
})
