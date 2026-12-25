/** „Veröffentlichen …“ auf der Seite eines Releases (releases/05): Auswahl, Datum, Diff, Schreiben und danach. */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { contract } from '@src/shared/contract'
import type { ReleaseChange, ReleaseFile } from '@src/shared/releases/change'
import type { Release, ReleaseCriterion, ScopeEntry } from '@src/shared/releases/model'
import type { Language } from '@src/shared/i18n'
import { en } from '@src/shared/i18n/en'
import { lineDiff } from '@src/shared/util/line-diff'
import { newer, numbered, releaseFile } from '@tests/unit/release-builders'
import { useReleasePlanningStore } from '@src/renderer/src/stores/release-planning'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { boardTickets, openReleases, wordsOf } from './releases.testutil'

const launch: ScopeEntry = { kind: 'epic', id: 'launch' }
const ticket = (id: string): ScopeEntry => ({ kind: 'ticket', id })
const first = (fields: Partial<Release> = {}): ReleaseFile =>
  releaseFile({ version: '0.1.0', name: 'Anfang', scope: [launch], ...fields })
const second = (...scope: ScopeEntry[]): ReleaseFile => releaseFile({ version: '0.2.0', scope })
const released = { status: 'released', releaseDate: '2026-12-24', shipped: ['updates/01', 'farm/01'] } as const

/** Alle Funktionen der API, die seit `vi.clearAllMocks` gerufen wurden: „releases.save“. */
const calledNames = (api: object): string[] =>
  Object.entries(api).flatMap(([section, entries]: [string, unknown]) =>
    Object.entries(typeof entries === 'object' && entries ? entries : {}).flatMap(([name, one]: [string, unknown]) =>
      vi.isMockFunction(one) && one.mock.calls.length ? [`${section}.${name}`] : []
    )
  )

/** Die Seite von 0.1.0; die Vorschau zeigt die geänderten Felder als neue Zeilen. */
async function openPublish(files: readonly ReleaseFile[] = [first(), second()], language?: Language) {
  const view = await openReleases(files, { language: language ?? 'de' })
  const { api, wrapper, button } = view
  const saved: ReleaseChange[][] = []
  api.answer(contract.releases.preview, (changes) => ({
    diffs: changes.map((one) => ({ fileName: one.fileName, diff: lineDiff('', `${JSON.stringify(one.fields)}\n`) }))
  }))
  const accept = (): void =>
    api.answer(contract.releases.save, (changes) => {
      saved.push(changes)
      return { ok: true }
    })
  accept()
  await view.openPage()
  await button(language === 'en' ? 'Release …' : 'Veröffentlichen …')!.trigger('click')
  await vi.dynamicImportSettled()
  await flushPromises()
  const dialog = () => wrapper.get('.workflow-dialog')
  const submit = async (): Promise<void> => {
    await dialog().get('form').trigger('submit')
    await flushPromises()
  }
  const inDialog = (text: string) =>
    dialog()
      .findAll('button')
      .find((one) => one.text().startsWith(text))!
  return {
    ...view,
    saved,
    accept,
    dialog,
    submit,
    inDialog,
    rows: () =>
      dialog()
        .findAll('li')
        .map((one) => one.text().replace(/\s+/g, ' ')),
    choice: (at: number) => dialog().findAll<HTMLSelectElement>('select')[at]!,
    date: () => dialog().get<HTMLInputElement>('input[type="date"]'),
    files: () =>
      dialog()
        .findAll('section')
        .map((one) => one.attributes('aria-label')),
    isOpen: () => useWorkflowDialogsStore().current !== undefined
  }
}

describe('Die Auswahl', () => {
  it('nennt nur die nicht erledigten Tickets, mit Status als Wort', async () => {
    const { rows, dialog } = await openPublish()
    expect(rows()).toHaveLength(2)
    expect(rows()[0]).toMatch(/^updates #02 ?Updates laden/)
    expect(rows()[1]).toMatch(/^farm #02 ?Tiere ?blockiert/)
    expect(dialog().findAll('li .plain')).toHaveLength(2)
    expect(dialog().text()).toContain('2 nicht erledigt')
    expect(dialog().text()).toContain('2 von 4 Tickets erledigt · 2 verworfen')
  })

  it('bietet je Ticket die anderen offenen Releases und „Weglassen“', async () => {
    const { choice, dialog } = await openPublish([
      first(),
      second(),
      releaseFile({ version: '0.3.0', status: 'cancelled' }),
      releaseFile({ version: '0.4.0', status: 'in-progress' })
    ])
    const words = choice(0)
      .findAll('option')
      .map((one) => one.text())
    expect(words).toEqual(['Nach 0.2.0 verschieben', 'Nach 0.4.0 verschieben', 'Weglassen'])
    expect(choice(0).attributes('aria-label')).toBe('updates #02 Updates laden')
    expect(dialog().get('h1').text()).toBe('0.1.0 veröffentlichen')
  })

  it('setzt mit „Alle“ jede Wahl; ohne anderes offenes Release bleibt nur „Weglassen“', async () => {
    const { choice, inDialog, send } = await openPublish()
    expect([choice(0).element.value, choice(1).element.value]).toEqual(['0.2.0.md', '0.2.0.md'])
    await inDialog('Weglassen').trigger('click')
    expect([choice(0).element.value, choice(1).element.value]).toEqual(['', ''])
    await inDialog('Nach 0.2.0').trigger('click')
    expect([choice(0).element.value, choice(1).element.value]).toEqual(['0.2.0.md', '0.2.0.md'])
    await send([first()])
    expect(choice(0).findAll('option')).toHaveLength(1)
    expect(choice(0).element.value).toBe('')
  })
})

describe('Die Freigabekriterien (D29)', () => {
  const met: ReleaseCriterion[] = [
    { title: 'Recht geprüft', done: true },
    { title: 'Suche fertig', ticket: 'updates/01' }
  ]
  const open: ReleaseCriterion[] = [
    { title: 'Doku gelesen', done: false },
    { title: 'Tiere fertig', ticket: 'farm/02' },
    { title: 'Lizenz', ticket: 'farm/99' }
  ]
  const criteria = [open[0]!, ...met, open[1]!, open[2]!]

  it('nennt die Summe und nur die nicht erfüllten, je mit Ticket und Stand als Wort, nur zu lesen', async () => {
    const { dialog } = await openPublish([first({ criteria }), second()])
    const section = dialog().get('.publish-criteria')
    expect(section.get('h2').text()).toBe('2 von 5 Kriterien erfüllt')
    expect(section.findAll('li').map((one) => wordsOf(one.element))).toEqual([
      'Doku gelesen offen',
      'farm #02 Tiere fertig blockiert',
      'farm #99 Lizenz nicht gefunden'
    ])
    expect(section.findAll('input, button')).toHaveLength(0)
  })

  it('nennt nur die Summe, wenn alle erfüllt sind', async () => {
    const { dialog } = await openPublish([first({ criteria: met }), second()])
    expect(dialog().get('.publish-criteria').text()).toBe('2 von 2 Kriterien erfüllt')
    expect(dialog().find('.publish-criteria ul').exists()).toBe(false)
  })

  it('schweigt ohne Kriterien', async () => {
    const { dialog } = await openPublish()
    expect(dialog().find('.publish-criteria').exists()).toBe(false)
    expect(dialog().text()).not.toMatch(/Kriteri/)
  })

  it('sperrt nicht: Mit offenen Kriterien wird genauso veröffentlicht', async () => {
    const { dialog, submit, saved, isOpen } = await openPublish([first({ criteria }), second()])
    expect(dialog().get('.button.primary').attributes('disabled')).toBeUndefined()
    await submit()
    await submit()
    expect(saved[0]?.at(-1)).toEqual({ fileName: '0.1.0.md', hash: 'h-0.1.0.md', fields: released })
    expect(isOpen()).toBe(false)
  })

  it('spricht Englisch, auch in der Einzahl', async () => {
    const { dialog } = await openPublish([first({ criteria: [open[0]!] }), second()], 'en')
    expect(dialog().get('.publish-criteria h2').text()).toBe('0 of 1 criterion met')
    expect(en.workflow.releases.publish.criteria(2, 5)).toBe('2 of 5 criteria met')
  })
})

describe('Das Datum (D4)', () => {
  it('steht auf heute; ohne Datum ist der Knopf aus, und es entsteht kein Diff', async () => {
    const { date, dialog, submit, files } = await openPublish()
    expect(date().element.value).toBe('2026-12-24')
    expect(dialog().get('.button.primary').attributes('disabled')).toBeUndefined()
    await date().setValue('')
    expect(dialog().get('.button.primary').attributes('disabled')).toBeDefined()
    expect(date().attributes('aria-invalid')).toBe('true')
    const problem = dialog().get('[role="alert"]')
    expect(problem.text()).toBe('Ungültig: Veröffentlicht am')
    expect(date().attributes('aria-describedby')).toBe(problem.attributes('id'))
    await submit()
    expect(files()).not.toContain('0.1.0.md')
  })

  it('schreibt das gewählte Datum', async () => {
    const { date, submit, saved } = await openPublish()
    await date().setValue('2026-12-20')
    await submit()
    await submit()
    expect(saved[0]?.at(-1)?.fields.releaseDate).toBe('2026-12-20')
  })
})

describe('Diff und Schreiben', () => {
  it('zeigt alle betroffenen Dateien und schreibt sie in einem Aufruf, das veröffentlichte zuletzt', async () => {
    const { choice, submit, files, dialog, saved, isOpen } = await openPublish()
    await choice(1).setValue('')
    await submit()
    expect(files()).toEqual(['0.2.0.md', '0.1.0.md'])
    expect(dialog().text()).toContain('"status":"released"')
    expect(saved).toEqual([])
    await submit()
    expect(saved).toEqual([
      [
        { fileName: '0.2.0.md', hash: 'h-0.2.0.md', fields: { scope: [ticket('updates/02')] } },
        { fileName: '0.1.0.md', hash: 'h-0.1.0.md', fields: released }
      ]
    ])
    expect(isOpen()).toBe(false)
  })

  it('„Zurück“ behält die Wahl', async () => {
    const { choice, submit, inDialog, saved } = await openPublish()
    await choice(1).setValue('')
    await submit()
    await inDialog('Zurück').trigger('click')
    await flushPromises()
    expect([choice(0).element.value, choice(1).element.value]).toEqual(['0.2.0.md', ''])
    expect(saved).toEqual([])
  })

  it('ruft im ganzen Ablauf nur `releases.*` auf (D25)', async () => {
    const { api, submit } = await openPublish()
    vi.clearAllMocks()
    await submit()
    await submit()
    expect(calledNames(api)).toEqual(['releases.preview', 'releases.save'])
  })
})

describe('Die Dateien haben sich geändert (D8)', () => {
  it('hat sich das Ziel geändert, ist nichts geschrieben; der neue Diff gilt dem neuen Stand', async () => {
    const { api, accept, submit, dialog, send, saved, isOpen } = await openPublish()
    api.answer(contract.releases.save, () => ({ reason: 'changed', fileName: '0.2.0.md', written: [] }))
    await submit()
    await submit()
    expect(dialog().get('[role="alert"]').text()).toBe('0.2.0.md: Datei inzwischen geändert')
    expect(isOpen()).toBe(true)

    await send([first(), newer(second(ticket('farm/02')))])
    accept()
    await submit()
    expect(saved).toEqual([
      [
        {
          fileName: '0.2.0.md',
          hash: 'neu-0.2.0.md',
          fields: { scope: [ticket('farm/02'), ticket('updates/02')] }
        },
        { fileName: '0.1.0.md', hash: 'h-0.1.0.md', fields: released }
      ]
    ])
  })

  it('ist das Ziel nicht mehr offen oder kommt ein offenes Ticket dazu, steht wieder die Auswahl da', async () => {
    const { submit, files, send, showTickets, choice, rows } = await openPublish()
    await submit()
    expect(files()).toEqual(['0.2.0.md', '0.1.0.md'])
    await send([first(), releaseFile({ version: '0.2.0', status: 'cancelled' })])
    expect(choice(0).element.value).toBe('')
    await submit()
    expect(files()).toEqual(['0.1.0.md'])
    await showTickets([...boardTickets(), numbered('farm/04', { title: 'Zäune' })])
    expect(rows()).toHaveLength(3)
  })

  it('lässt den Diff stehen, wenn das Board ohne Folgen neu gelesen wird', async () => {
    const { api, submit, showTickets } = await openPublish()
    await submit()
    vi.clearAllMocks()
    await showTickets(boardTickets())
    expect(calledNames(api)).toEqual([])
  })
})

describe('Nach dem Veröffentlichen', () => {
  const done = () => newer(first({ ...released, shipped: [...released.shipped] }))

  it('ist die Seite fest: kein Knopf, keine Felder, der Fokus auf der Überschrift', async () => {
    const { submit, send, button, wrapper, textOf } = await openPublish()
    await submit()
    await submit()
    await send([done(), second()])
    expect(button('Veröffentlichen …')).toBeUndefined()
    expect(wrapper.find('.release-page :is(input, select)').exists()).toBe(false)
    expect(textOf('.facts')).toContain('24. Dezember 2026')
    expect(document.activeElement?.id).toBe('features-title')
  })

  it('geht der Fokus auch auf die Überschrift, wenn der neue Stand vor dem Schließen des Dialogs kommt', async () => {
    const { submit, send, inDialog, isOpen } = await openPublish()
    await submit()
    await send([done(), second()])
    await inDialog('Zurück').trigger('click')
    await inDialog('Abbrechen').trigger('click')
    await flushPromises()
    expect(isOpen()).toBe(false)
    expect(document.activeElement?.id).toBe('features-title')
  })

  it('zählt ein neues Ticket im Feature nicht mehr mit; davor schon (D5)', async () => {
    const { submit, send, showTickets, textOf } = await openPublish()
    await submit()
    await submit()
    const more = [...boardTickets(), numbered('farm/04', { title: 'Zäune' })]
    await showTickets(more)
    expect(textOf('.release-page > header .release-progress .words')).toBe('2 von 5 Tickets erledigt · 2 verworfen')
    await send([done(), second()])
    expect(textOf('.release-page > header .release-progress .words')).toBe('2 Tickets ausgeliefert')
    expect(textOf('.scope')).not.toContain('Zäune')
  })

  it('steht das Release unter „Abgeschlossen“ und nicht mehr auf einer Bahn (D24)', async () => {
    const { submit, send, wrapper } = await openPublish()
    await submit()
    await submit()
    await send([done(), second()])
    useWorkflowNavigationStore().showReleases('open')
    await flushPromises()
    expect(wrapper.findAll('.release-lane .version').map((one) => one.text())).toEqual(['0.2.0'])
    useWorkflowNavigationStore().showReleases('closed')
    await flushPromises()
    expect(wrapper.get('.closed-releases tbody').text()).toContain('veröffentlicht')
    expect(wrapper.get('.closed-releases .version').text()).toBe('0.1.0')
  })
})

describe('Der Knopf auf der Seite', () => {
  it.each(['cancelled', 'released'] as const)('fehlt bei „%s“', async (status) => {
    const { button, openPage } = await openReleases([first({ status, releaseDate: '2026-12-01' })])
    await openPage(true)
    expect(button('Veröffentlichen …')).toBeUndefined()
  })

  it('ist aus, solange ein Zug das Release berührt; die Seite nennt ihn und lässt ihn verwerfen', async () => {
    const { button, openPage, textOf } = await openReleases([first(), second()])
    const planning = useReleasePlanningStore()
    const farm: ScopeEntry = { kind: 'feature', id: 'farm' }
    planning.move({ entry: farm, from: null, to: '0.2.0.md' })
    await openPage()
    expect(button('Veröffentlichen …')?.attributes('disabled')).toBeUndefined()
    expect(textOf('.pending-changes')).toBe('')
    planning.move({ entry: launch, from: '0.1.0.md', to: '0.2.0.md' })
    await flushPromises()
    expect(button('Veröffentlichen …')?.attributes('disabled')).toBeDefined()
    expect(textOf('.pending-changes')).toMatch(/^2 Änderungen ?2 Dateien/)
    await button('Verwerfen')!.trigger('click')
    expect(button('Veröffentlichen …')?.attributes('disabled')).toBeUndefined()
  })

  it('ist aus, solange ein eben angelegtes Ticket auf das Board wartet', async () => {
    const { button, openPage, textOf } = await openReleases([first({ scope: [] })])
    await openPage()
    useReleasePlanningStore().planCreated('.scratch/farm/issues/09-x.md', '0.1.0.md')
    await flushPromises()
    expect(button('Veröffentlichen …')?.attributes('disabled')).toBeDefined()
    expect(textOf('.pending-changes')).toMatch(/^1 Änderung ?1 Datei/)
    expect(button('Speichern …')?.attributes('disabled')).toBeDefined()
  })

  it('ist aus, solange Eingaben der Seite nicht gespeichert sind', async () => {
    const { button, openPage, wrapper } = await openReleases([first()])
    await openPage()
    expect(button('Veröffentlichen …')?.attributes('disabled')).toBeUndefined()
    await wrapper.get('.release-form input[type="text"]').setValue('Hof')
    expect(button('Veröffentlichen …')?.attributes('disabled')).toBeDefined()
  })
})
