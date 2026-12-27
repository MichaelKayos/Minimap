/** Der Reiter „Meldungen“ eines veröffentlichten Releases (releases/12): Liste, Zuordnen, Entfernen, wann es ihn gibt. */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { Language } from '@src/shared/i18n'
import type { Release } from '@src/shared/releases/model'
import { numbered, releaseFile } from '@tests/unit/release-builders'
import { answerSaves, boardTickets, keepsFocus, openReleases, wordsOf } from './releases.testutil'

const RELEASED = { version: '0.2.0', name: 'Hof', status: 'released', releaseDate: '2026-12-01' } as const
const fileWith = (followUps: string[], fields: Partial<Release> = {}) =>
  releaseFile({ ...RELEASED, followUps, ...fields })
const reports = () => [
  ...boardTickets(),
  numbered('farm/04', { title: 'Zaun fehlt', type: 'bug' }),
  numbered('farm/05', { title: 'Tor klemmt', type: 'bug', status: 'resolved' })
]

/** Öffnet die Seite des veröffentlichten Releases 0.2.0 und dort den Reiter „Meldungen“. */
async function openFollowUps(followUps: string[], language: Language = 'de') {
  const view = await openReleases([fileWith(followUps)], { language })
  const { wrapper } = view
  await view.showTickets(reports())
  const saved = answerSaves(view.api)
  if (language === 'en') await view.button('Closed')!.trigger('click')
  await view.openPage(true)
  const tab = (key: string) => wrapper.find(`[role="tab"][data-tab="${key}"]`)
  await tab('followUps').trigger('click')
  const panel = () => wrapper.get('[role="tabpanel"]')
  const rows = (): string[] =>
    panel()
      .findAll('.rows > li')
      .map((row) => wordsOf(row.element))
  const dialog = () => wrapper.get('.workflow-dialog')
  const settled = async (): Promise<void> => {
    await vi.dynamicImportSettled()
    await flushPromises()
  }
  const submit = async (): Promise<void> => {
    await dialog().get('form').trigger('submit')
    await flushPromises()
  }
  /** Öffnet „Meldung zuordnen …“ und tippt die Suche. */
  const search = async (query: string) => {
    await view.button('Meldung zuordnen …')!.trigger('click')
    await settled()
    const field = dialog().get('[role="combobox"]')
    await field.trigger('focus')
    await field.setValue(query)
    return field
  }
  const remove = async (label: string): Promise<void> => {
    await panel().get(`button[aria-label="${label} entfernen"]`).trigger('click')
    await settled()
  }
  return { ...view, saved, tab, panel, rows, dialog, submit, search, remove }
}
const written = (followUps: string[]) => [[{ fileName: '0.2.0.md', hash: 'h-0.2.0.md', fields: { followUps } }]]

describe('Liste', () => {
  it('nennt je Meldung Titel, Typ und Stand als Wort und die Zahl der offenen, auch am Reiter', async () => {
    const { rows, panel, tab } = await openFollowUps(['farm/04', 'farm/05', 'farm/02', 'farm/03', 'farm/99'])
    expect(rows()).toEqual([
      'farm #04 Zaun fehlt Bug bereit für Agent',
      'farm #05 Tor klemmt Bug erledigt',
      'farm #02 Tiere Bau-Ticket blockiert',
      'farm #03 Wetter Bau-Ticket verworfen',
      'farm #99 nicht gefunden'
    ])
    // Offen ist nur, was noch zu tun ist: weder das verworfene noch das fehlende Ticket.
    expect(panel().get('.sum').text()).toBe('2 von 5 offen')
    expect(wordsOf(tab('followUps').element)).toBe('Meldungen 2 offen')
  })

  it('zeigt ein Ticket, das von Hand zweimal dasteht, einmal', async () => {
    const { rows, panel } = await openFollowUps(['farm/04', 'farm/04'])
    expect(rows()).toHaveLength(1)
    expect(panel().get('.sum').text()).toBe('1 von 1 offen')
  })

  it.each([
    ['de', 'Meldungen', 'Keine Meldungen', 'Meldung zuordnen …'],
    ['en', 'Reports', 'No reports', 'Assign report …']
  ] as const)('%s: ohne Meldung steht das da, und der Reiter trägt keine Zahl', async (language, name, none, label) => {
    const { panel, tab } = await openFollowUps([], language)
    expect(tab('followUps').text()).toBe(name)
    expect(wordsOf(panel().element)).toBe(`${none} ${label}`)
  })
})

describe('Zuordnen', () => {
  it('sucht das Ticket, zeigt den Diff und schreibt dann mit einem Aufruf nur `followUps`', async () => {
    const { search, submit, dialog, saved, wrapper, send, rows } = await openFollowUps(['farm/05'])
    await search('zaun')
    await submit()
    expect(dialog().get('h1').text()).toBe('Meldung zuordnen')
    expect(dialog().get('.release-diff').text()).toContain('followUps: ["farm/05","farm/04"]')
    expect(saved).toEqual([])
    await submit()
    expect(saved).toEqual(written(['farm/05', 'farm/04']))
    expect(wrapper.find('.workflow-dialog').exists()).toBe(false)
    await send([fileWith(['farm/05', 'farm/04'])])
    expect(rows()).toHaveLength(2)
  })

  it('bietet ein schon zugeordnetes Ticket nicht noch einmal an; der Stand der übrigen bleibt richtig', async () => {
    const { search, wrapper, submit, dialog, saved } = await openFollowUps(['updates/02'])
    const field = await search('farm tiere')
    // Blockiert durch updates/02, das selbst nicht zur Wahl steht.
    expect(wrapper.findAll('[role="option"]').map((one) => wordsOf(one.element))).toEqual(['farm #02 Tiere blockiert'])
    await field.setValue('updates #02')
    expect(wrapper.findAll('[role="option"]')).toHaveLength(0)
    await submit()
    expect(dialog().find('.release-diff').exists()).toBe(false)
    expect(field.attributes('aria-invalid')).toBe('true')
    expect(saved).toEqual([])
  })

  it('der Klick auf einen Knopf nimmt dem Feld nicht den Fokus, sonst rückte der Knopf unter ihm weg', async () => {
    const { search, dialog } = await openFollowUps([])
    await search('zaun')
    expect(keepsFocus(dialog().findAll('button'))).toEqual([true, true, true])
    expect(dialog().find('[role="listbox"]').exists()).toBe(true)
  })

  it('geht ohne Wahl nicht weiter; „Zurück“ führt vom Diff zur Suche mit der Wahl', async () => {
    const { search, submit, dialog, button, saved } = await openFollowUps([])
    await search('')
    await submit()
    expect(dialog().find('.release-diff').exists()).toBe(false)
    await dialog().get('[role="combobox"]').setValue('zaun')
    await submit()
    await button('Zurück')!.trigger('click')
    await flushPromises()
    expect((dialog().get('[role="combobox"]').element as HTMLInputElement).value).toBe('farm #04 Zaun fehlt')
    expect(saved).toEqual([])
  })
})

describe('Entfernen', () => {
  it('schreibt nach dem Diff die Liste ohne die Meldung; der Fokus geht auf die nächste, zuletzt auf „Meldung zuordnen …“', async () => {
    const { remove, dialog, submit, saved, send, panel, button } = await openFollowUps(['farm/04', 'farm/99'])
    await remove('farm #04 Zaun fehlt')
    expect(dialog().get('h1').text()).toBe('farm #04 Zaun fehlt entfernen')
    expect(dialog().get('.release-diff').text()).toContain('followUps: ["farm/99"]')
    expect(saved).toEqual([])
    await submit()
    expect(saved).toEqual(written(['farm/99']))
    await send([fileWith(['farm/99'])])
    expect(document.activeElement).toBe(panel().get('button[aria-label="farm #99 entfernen"]').element)
    await remove('farm #99')
    expect(dialog().get('h1').text()).toBe('farm #99 entfernen')
    // Diesmal kommt der neue Stand, bevor der Dialog zu ist.
    await send([fileWith([])])
    await dialog().get('button.quiet:not(.close)').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(button('Meldung zuordnen …')!.element)
  })

  it('„Abbrechen“ lässt die Meldung stehen', async () => {
    const { remove, button, rows, saved } = await openFollowUps(['farm/04'])
    await remove('farm #04 Zaun fehlt')
    await button('Abbrechen')!.trigger('click')
    expect(rows()).toHaveLength(1)
    expect(saved).toEqual([])
  })
})

describe('Stand des Releases (D9)', () => {
  it.each(['planned', 'in-progress', 'cancelled'] as const)('%s: kein Reiter „Meldungen“', async (status) => {
    const { openPage, wrapper } = await openReleases([fileWith(['farm/04'], { status })])
    await openPage(status === 'cancelled')
    expect(wrapper.findAll('[role="tab"]').map((one) => one.attributes('data-tab'))).toEqual([
      'scope',
      'criteria',
      'notes'
    ])
    expect(wrapper.text()).not.toContain('Meldung')
  })

  it('veröffentlicht: nur die Meldungen lassen sich ändern, nicht Kopf, Umfang und Freigabe', async () => {
    const { wrapper, tab, panel, button } = await openFollowUps(['farm/04'])
    expect(wrapper.find('.release-form').exists()).toBe(false)
    expect(button('Veröffentlichen …')).toBeUndefined()
    for (const key of ['scope', 'criteria']) {
      await tab(key).trigger('click')
      expect(panel().findAll('input, button')).toHaveLength(0)
    }
  })

  it('wird das Release von Hand wieder geöffnet, verschwindet der Reiter, und „Umfang“ steht da', async () => {
    const { send, tab, panel } = await openFollowUps(['farm/04'])
    await send([fileWith(['farm/04'], { status: 'planned' })])
    expect(tab('followUps').exists()).toBe(false)
    expect(tab('scope').attributes()).toMatchObject({ 'aria-selected': 'true', tabindex: '0' })
    expect(panel().attributes('aria-labelledby')).toBe('release-tab-scope')
    expect(panel().find('.release-follow-ups').exists()).toBe(false)
  })
})
