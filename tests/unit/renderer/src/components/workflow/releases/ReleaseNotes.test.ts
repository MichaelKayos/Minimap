/** Der Reiter „Release Notes“ auf der Seite eines Releases (releases/11): Anzeige, Diff, Schreiben, veröffentlicht. */
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Language } from '@src/shared/i18n'
import type { Release } from '@src/shared/releases/model'
import type { RenderReply, RenderRequest } from '@src/renderer/src/preview/render-job'
import { runJob } from '@src/renderer/src/preview/run-job'
import { numbered, readFile, releaseFile } from '@tests/unit/release-builders'
import { contract } from '@src/shared/contract'
import { lineDiff } from '@src/shared/util/line-diff'
import { answerSaves, boardTickets, openReleases, wordsOf } from './releases.testutil'

/** Rechnet wie der Arbeits-Thread der Vorschau, nur ohne eigenen Thread. */
class DirectWorker {
  onmessage: ((event: MessageEvent<RenderReply>) => void) | null = null
  async postMessage({ id, job }: RenderRequest): Promise<void> {
    const result = await runJob(job)
    this.onmessage?.({ data: { id, result } } as MessageEvent<RenderReply>)
  }
  terminate(): void {
    this.onmessage = null
  }
}
beforeEach(() => void vi.stubGlobal('Worker', DirectWorker))

const scope = [{ kind: 'epic', id: 'launch' }] as const
const BODY = '\n# Hof\n\nZiel von Hand.\n\n## Release Notes\n\n### Neu\n\n- **Alt**\n\n## Danach\n\nBleibt.\n'
const DRAFT = '### Neu\n\n- Updates suchen\n- Felder\n\n### Behoben\n\n- Zaun fehlt'

/** Öffnet die Seite von 0.2.0 und dort den Reiter „Release Notes“. */
async function openNotes(fields: Partial<Release> = {}, language: Language = 'de') {
  const view = await openReleases([releaseFile({ version: '0.2.0', scope, ...fields })], { language })
  await view.showTickets([
    ...boardTickets(),
    numbered('farm/04', { title: 'Zaun fehlt', type: 'bug', status: 'resolved' })
  ])
  const saved = answerSaves(view.api)
  await view.openPage(fields.status === 'released' || fields.status === 'cancelled')
  await view.wrapper.get('[role="tab"][data-tab="notes"]').trigger('click')
  const panel = () => view.wrapper.get('[role="tabpanel"]')
  const dialog = () => view.wrapper.get('.workflow-dialog')
  const openDiff = async (label: string): Promise<void> => {
    await view.button(label)!.trigger('click')
    await vi.dynamicImportSettled()
    await flushPromises()
  }
  const confirm = async (): Promise<void> => {
    await dialog().get('form').trigger('submit')
    await flushPromises()
  }
  return { ...view, saved, panel, dialog, openDiff, confirm }
}
const written = (releaseNotes = DRAFT) => [[{ fileName: '0.2.0.md', hash: 'h-0.2.0.md', fields: {}, releaseNotes }]]

describe('Anzeige', () => {
  it('zeigt nur den Abschnitt, als Markdown', async () => {
    const { panel } = await openNotes({ body: BODY })
    await vi.waitFor(() => expect(panel().find('.markdown-view').exists()).toBe(true))
    expect(panel().get('h3').text()).toBe('Neu')
    expect(panel().get('li strong').text()).toBe('Alt')
    expect(panel().text()).not.toMatch(/Ziel von Hand|Danach|Bleibt/)
    expect(panel().get('button').text()).toBe('Neu erzeugen …')
  })

  it('folgt einem neuen Stand der Datei', async () => {
    const { panel, send } = await openNotes({ body: BODY })
    await send([releaseFile({ version: '0.2.0', scope, body: '## Release Notes\n\n- Anders\n' })])
    await vi.waitFor(() => expect(panel().find('li').text()).toBe('Anders'))
  })

  it.each([
    ['de', 'Release Notes', 'Entwurf erzeugen'],
    ['en', 'Release notes', 'Create draft']
  ] as const)('%s: fehlt der Abschnitt, steht dort nur der Knopf', async (language, tab, label) => {
    const { panel, wrapper } = await openNotes({ body: '\n# Hof\n' }, language)
    expect(panel().text()).toBe(label)
    expect(wrapper.get('[data-tab="notes"]').text()).toBe(tab)
  })
})

describe('Erzeugen', () => {
  it.each([
    ['Entwurf erzeugen', { body: '' }],
    ['Neu erzeugen …', { body: BODY }]
  ])('%s: erst der Diff, dann genau ein Aufruf, der nur den Abschnitt ersetzt', async (label, fields) => {
    const { openDiff, dialog, confirm, saved, wrapper } = await openNotes(fields)
    await openDiff(label)
    expect(dialog().get('h1').text()).toBe('Release Notes')
    expect(dialog().get('.release-diff').text()).toContain('- Zaun fehlt')
    expect(saved).toEqual([])
    await confirm()
    expect(saved).toEqual(written())
    expect(wrapper.find('.workflow-dialog').exists()).toBe(false)
  })

  it('englisch schreibt es „New“ und „Fixed“', async () => {
    const { openDiff, confirm, saved } = await openNotes({}, 'en')
    await openDiff('Create draft')
    await confirm()
    expect(saved).toEqual(written(DRAFT.replace('Neu', 'New').replace('Behoben', 'Fixed')))
  })

  it('eine Eingabe auf der Seite bleibt ungespeichert stehen', async () => {
    const { wrapper, openDiff, confirm, saved, button } = await openNotes()
    await wrapper.get('.release-form input').setValue('Weide')
    await openDiff('Entwurf erzeugen')
    await confirm()
    expect(saved).toEqual(written())
    expect(button('Speichern …')).toBeDefined()
  })

  it('ohne erledigtes Ticket gibt es nichts zu speichern', async () => {
    const { openDiff, dialog, confirm, saved } = await openNotes({ scope: [{ kind: 'ticket', id: 'updates/02' }] })
    await openDiff('Entwurf erzeugen')
    expect(dialog().text()).toContain('Keine Änderung')
    expect(dialog().get('button[type="submit"]').attributes('disabled')).toBeDefined()
    await confirm()
    expect(saved).toEqual([])
  })

  it('faltet im Diff einer langen Datei, was vor dem Abschnitt gleich bleibt', async () => {
    const { api, openDiff, dialog } = await openNotes()
    const before = Array.from({ length: 40 }, (_, at) => `Zeile ${at + 1}\n`).join('')
    api.answer(contract.releases.preview, ([change]) => ({
      diffs: [{ fileName: '0.2.0.md', diff: lineDiff(before, `${before}${change?.releaseNotes ?? ''}\n`) }]
    }))
    await openDiff('Entwurf erzeugen')
    const text = dialog().get('.release-diff').text()
    expect(text).not.toContain('Zeile 20')
    expect(text).toContain('Zeile 40')
    expect(text).toContain('- Zaun fehlt')
  })

  it('nach dem Dialog hat der Knopf den Fokus wieder', async () => {
    const { button, openDiff, confirm } = await openNotes()
    const opener = button('Entwurf erzeugen')!.element as HTMLElement
    opener.focus()
    const closed = vi.spyOn(HTMLDialogElement.prototype, 'close')
    await openDiff('Entwurf erzeugen')
    await confirm()
    // Den Fokus gibt der Browser zurück, wenn der Dialog schließt, statt nur zu verschwinden.
    expect(closed).toHaveBeenCalledOnce()
    closed.mockRestore()
  })

  it('ein neuer Stand der Datei bei offenem Dialog: gespeichert wird gegen ihn', async () => {
    const { openDiff, send, confirm, saved } = await openNotes()
    await openDiff('Entwurf erzeugen')
    await send([{ ...releaseFile({ version: '0.2.0', scope }), hash: 'neu' }])
    await confirm()
    expect(saved).toEqual([[{ ...written()[0]![0], hash: 'neu' }]])
  })
})

describe('Stand des Releases', () => {
  it('veröffentlicht: geht auch, aus `shipped` (Festlegung 12)', async () => {
    const { openDiff, confirm, saved } = await openNotes({
      status: 'released',
      releaseDate: '2026-12-01',
      shipped: ['farm/04']
    })
    await openDiff('Entwurf erzeugen')
    await confirm()
    expect(saved).toEqual(written('### Behoben\n\n- Zaun fehlt'))
  })

  it.each([
    ['', 'Keine Release Notes'],
    [BODY, 'Neu Alt']
  ])('abgesagt: nur lesen, kein Knopf (%#)', async (body, shown) => {
    const { panel } = await openNotes({ status: 'cancelled', body })
    await vi.waitFor(() => expect(wordsOf(panel().element)).toBe(shown))
    expect(panel().find('button').exists()).toBe(false)
  })

  it('ungültig: kein Reiter und kein Knopf', async () => {
    const { send, wrapper, button } = await openNotes({ body: BODY })
    await send([readFile('0.2.0.md', 'version: "falsch"')])
    expect(wrapper.find('[role="tab"]').exists()).toBe(false)
    expect(button('Neu erzeugen …')).toBeUndefined()
    expect(button('Entwurf erzeugen')).toBeUndefined()
  })
})
