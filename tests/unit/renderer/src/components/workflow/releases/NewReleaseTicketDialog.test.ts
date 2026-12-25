/** „Neues Ticket …“ auf der Bahn eines Releases (releases/09): Dialog, Zug im Umfang und die Karte danach. */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { entryPath } from '@src/shared/brands'
import type { Language } from '@src/shared/i18n'
import type { ScopeEntry } from '@src/shared/releases/model'
import type { CreateResult, Feature, Ticket } from '@src/shared/workflow/model'
import { useReleasePlanningStore } from '@src/renderer/src/stores/release-planning'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { feature } from '@tests/unit/builders'
import { numbered, releaseFile } from '@tests/unit/release-builders'
import { openPlanning } from './planning.testutil'
import { boardTickets } from './releases.testutil'

const first = (...scope: ScopeEntry[]) => releaseFile({ version: '0.1.0', scope })
const second = releaseFile({ version: '0.2.0' })
const bucket = feature({
  id: 'ohne-feature',
  path: '.scratch/ohne-feature',
  title: 'Ohne Feature',
  withoutFeature: true
})

interface Options {
  scope?: ScopeEntry[]
  language?: Language
  result?: CreateResult
  /** Weitere Features des Boards. */
  features?: Feature[]
}

/** Öffnet den Dialog der ersten Bahn; `arrive` schickt danach den Stand des Boards mit `ticket`. */
async function openDialog({ scope = [], language = 'de', result, features = [] }: Options = {}) {
  const view = await openPlanning([first(...scope), second], { language })
  const { api, wrapper, lane } = view
  const board = useWorkflowStateStore()
  const show = async (more: Feature[], tickets: Ticket[]): Promise<void> => {
    const known = board.snapshot!.features.filter(({ id }) => !more.some((one) => one.id === id))
    board.snapshot = { ...board.snapshot!, features: [...known, ...more], tickets }
    await flushPromises()
  }
  if (features.length) await show(features, boardTickets())
  const create = vi.mocked(api.workflow.createTicket)
  if (result) create.mockResolvedValue(result)
  await lane(0).get('footer button').trigger('click')
  await vi.dynamicImportSettled()
  await flushPromises()
  const dialog = () => wrapper.get('dialog')
  const selects = () => dialog().findAll('select')
  return {
    ...view,
    create,
    dialog,
    path: () => dialog().get('.path').text(),
    typeField: () => selects()[0]!,
    featureField: () => selects()[1]!,
    submit: async (title: string): Promise<void> => {
      await dialog().get('input').setValue(title)
      await dialog().get('form').trigger('submit')
      await flushPromises()
    },
    arrive: (ticket: Ticket, more: Feature[] = []) => show(more, [...boardTickets(), ticket])
  }
}

const farmPath = '.scratch/farm/issues/04-zaun.md'
const fence = (): Ticket => ({
  ...numbered('farm/04', { title: 'Zaun', status: 'needs-triage' }),
  path: entryPath(farmPath)
})
const loosePath = '.scratch/ohne-feature/issues/01-x.md'
const looseTicket = (): Ticket => numbered('ohne-feature/01', { title: 'Lose Schraube', status: 'needs-triage' })

describe('Dialog', () => {
  it('fragt Titel, Typ und Feature und zeigt ohne Feature den Pfad im neuen Ordner', async () => {
    const { dialog, path, typeField, featureField } = await openDialog()
    expect(dialog().get('h1').text()).toBe('Neues Ticket in 0.1.0')
    expect(
      typeField()
        .findAll('option')
        .map((one) => one.attributes('value'))
    ).not.toContain('bug')
    expect(
      featureField()
        .findAll('option')
        .map((one) => one.text())
    ).toEqual(['Ohne Feature', 'Updates', 'Farm'])
    await dialog().get('input').setValue('Lose Schraube')
    expect(path()).toBe('.scratch/ohne-feature/issues/01-lose-schraube.md')
  })

  it('zeigt mit Feature den Pfad mit dessen nächster Nummer', async () => {
    const { dialog, path, featureField } = await openDialog()
    await dialog().get('input').setValue('Zaun')
    await featureField().setValue('farm')
    expect(path()).toBe(farmPath)
  })

  it('zeigt den Ordner „Ohne Feature“, den es schon gibt, und bietet ihn nicht als Feature an', async () => {
    const english = { ...bucket, id: 'without-feature', path: entryPath('.scratch/without-feature') }
    const { path, featureField } = await openDialog({ features: [english, feature({ id: 'alt', sunset: true })] })
    expect(path()).toBe('.scratch/without-feature/issues/01-ticket.md')
    expect(featureField().findAll('option')).toHaveLength(3)
  })

  it('bietet „Ohne Feature“ nicht an, wenn es eingestellt ist', async () => {
    const { path, featureField, submit, create } = await openDialog({ features: [{ ...bucket, sunset: true }] })
    expect(
      featureField()
        .findAll('option')
        .map((one) => one.text())
    ).toEqual(['Updates', 'Farm'])
    expect(path()).toBe('.scratch/updates/issues/04-ticket.md')
    await submit('Zaun')
    expect(create).toHaveBeenCalledWith({ feature: 'updates', title: 'Zaun', type: 'task', description: '' })
  })

  it('heißt auf Englisch „New ticket in 0.1.0“', async () => {
    const { dialog, path } = await openDialog({ language: 'en' })
    expect(dialog().get('h1').text()).toBe('New ticket in 0.1.0')
    expect(path()).toBe('.scratch/without-feature/issues/01-ticket.md')
  })

  it('legt ohne Titel nichts an', async () => {
    const { submit, create } = await openDialog()
    await submit('  ')
    expect(create).not.toHaveBeenCalled()
  })
})

describe('Umfang', () => {
  it('nimmt das Ticket als ungespeicherte Änderung auf, sobald das Board es gelesen hat', async () => {
    const { wrapper, submit, create, featureField, typeField, arrive, planned, cards } = await openDialog({
      result: { kind: 'created', path: farmPath }
    })
    await featureField().setValue('farm')
    await typeField().setValue('research')
    await submit(' Zaun ')
    expect(create).toHaveBeenCalledWith({ feature: 'farm', title: 'Zaun', type: 'research', description: '' })
    expect(wrapper.find('dialog').exists()).toBe(false)
    expect(planned()).toEqual([])
    await arrive(fence())
    expect(planned()).toEqual([
      { fileName: '0.1.0.md', hash: 'h-0.1.0.md', fields: { scope: [{ kind: 'ticket', id: 'farm/04' }] } }
    ])
    expect(cards()).toEqual([[expect.stringMatching(/farm #04.*Zaun.*ungespeichert/s)], []])
  })

  it('nimmt ein Ticket ohne Feature auf; die Karte nennt „ohne Feature“ statt des Ordners', async () => {
    const { submit, create, arrive, planned, lane } = await openDialog({
      result: { kind: 'created', path: loosePath }
    })
    await submit('Lose Schraube')
    expect(create).toHaveBeenCalledWith({ feature: null, title: 'Lose Schraube', type: 'task', description: '' })
    await arrive(looseTicket(), [bucket])
    expect(planned()).toMatchObject([{ fields: { scope: [{ kind: 'ticket', id: 'ohne-feature/01' }] } }])
    expect(lane(0).get('.scope-card .reference').text()).toBe('ohne Feature #01')
    expect(lane(0).get('.scope-card').text()).not.toContain('ohne-feature')
  })

  it.each([
    ['Feature', { kind: 'feature', id: 'farm' }],
    ['Epic', { kind: 'epic', id: 'launch' }]
  ] as [string, ScopeEntry][])('bekommt keinen Eintrag, wenn das %s schon im Umfang steht', async (_, entry) => {
    const { submit, featureField, arrive, planned } = await openDialog({
      scope: [entry],
      result: { kind: 'created', path: farmPath }
    })
    await featureField().setValue('farm')
    await submit('Zaun')
    await arrive(fence())
    expect(planned()).toEqual([])
  })

  it('zählt auch ein Feature, das nur geplant ist, und nur im selben Release', async () => {
    const { submit, featureField, arrive, planned } = await openDialog({ result: { kind: 'created', path: farmPath } })
    const farm: ScopeEntry = { kind: 'feature', id: 'farm' }
    useReleasePlanningStore().move({ entry: farm, from: null, to: '0.2.0.md' })
    await featureField().setValue('farm')
    await submit('Zaun')
    await arrive(fence())
    expect(planned()).toMatchObject([
      { fileName: '0.1.0.md', fields: { scope: [{ kind: 'ticket', id: 'farm/04' }] } },
      { fileName: '0.2.0.md', fields: { scope: [farm] } }
    ])
  })
})

describe('Fehler', () => {
  it.each([
    [{ kind: 'failed', reason: 'no-space', entry: '.scratch/farm/issues', created: [] }, 'Speicherplatz'],
    [{ kind: 'invalid', reason: 'sunset' }, 'eingestellt']
  ] as [CreateResult, string][])(
    'lässt bei %j den Dialog mit dem Grund offen, der Umfang bleibt',
    async (result, text) => {
      const { submit, dialog, planned, arrive } = await openDialog({ result })
      await submit('Zaun')
      expect(dialog().get('[role="alert"]').text()).toContain(text)
      expect((dialog().get('input').element as HTMLInputElement).value).toBe('Zaun')
      await arrive(fence())
      expect(planned()).toEqual([])
    }
  )
})
