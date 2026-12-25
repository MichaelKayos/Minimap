/** „Speichern …“ auf der Planungsfläche (releases/07): Diffs, ein Aufruf für alle Dateien und `changed`. */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import type { ReleaseChange } from '@src/shared/releases/change'
import type { ScopeEntry } from '@src/shared/releases/model'
import { lineDiff } from '@src/shared/util/line-diff'
import { newer, readFile, releaseFile } from '@tests/unit/release-builders'
import { useReleasePlanningStore } from '@src/renderer/src/stores/release-planning'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { boardTickets } from './releases.testutil'
import { openPlanning } from './planning.testutil'

const farm: ScopeEntry = { kind: 'feature', id: 'farm' }
const updates: ScopeEntry = { kind: 'feature', id: 'updates' }
const ticket: ScopeEntry = { kind: 'ticket', id: 'farm/02' }

/** Eine Datei auf einem neueren Stand. */
const first = (...scope: ScopeEntry[]) => releaseFile({ version: '0.1.0', scope })
const second = (...scope: ScopeEntry[]) => releaseFile({ version: '0.2.0', scope })

/** Verschiebt „Farm“ von 0.1.0 nach 0.2.0, plant „Tiere“ in 0.1.0 ein und öffnet „Speichern …“. */
async function openDialog() {
  const view = await openPlanning([first(farm), second()])
  const { api, lane, row, expand, menuWords, choose, button } = view
  const [previewed, saved]: [ReleaseChange[][], ReleaseChange[][]] = [[], []]
  api.answer(contract.releases.preview, (changes) => {
    previewed.push(changes)
    const lines = (change: ReleaseChange): string =>
      (change.fields.scope ?? []).map(({ kind, id }) => `- ${kind}: "${id}"\n`).join('')
    return { diffs: changes.map((one) => ({ fileName: one.fileName, diff: lineDiff('scope\n', lines(one)) })) }
  })
  api.answer(contract.releases.save, (changes) => {
    saved.push(changes)
    return { ok: true }
  })
  await menuWords(lane(0).get('.scope-card'))
  await choose('Nach 0.2.0 verschieben')
  await expand('Launch')
  await expand('Farm')
  await menuWords(row('Tiere'))
  await choose('Einplanen in 0.1.0')
  await button('Speichern …')!.trigger('click')
  await flushPromises()
  const dialog = view.wrapper.get('.workflow-dialog')
  const submit = async (): Promise<void> => {
    await dialog.get('form').trigger('submit')
    await flushPromises()
  }
  const alert = (): string => dialog.find('[role="alert"]').text()
  const files = (): string[] => dialog.findAll('section').map((one) => one.attributes('aria-label') ?? '')
  const isOpen = (): boolean => useWorkflowDialogsStore().current?.kind === 'save-releases'
  const moves = () => useReleasePlanningStore().moves
  return { ...view, dialog, submit, alert, files, isOpen, moves, previewed, saved }
}

describe('Speichern …', () => {
  it('zeigt je betroffener Datei ihren Diff und schreibt erst nach dem Klick, beide in einem Aufruf', async () => {
    const { dialog, files, submit, saved, previewed, isOpen } = await openDialog()
    expect(files()).toEqual(['0.2.0.md', '0.1.0.md'])
    expect(dialog.findAll('.diff')[0]?.text()).toContain('- feature: "farm"')
    expect(dialog.findAll('.diff')[1]?.text()).toContain('- ticket: "farm/02"')
    expect(saved).toEqual([])
    await submit()
    expect(saved).toEqual([
      [
        { fileName: '0.2.0.md', hash: 'h-0.2.0.md', fields: { scope: [farm] } },
        { fileName: '0.1.0.md', hash: 'h-0.1.0.md', fields: { scope: [ticket] } }
      ]
    ])
    expect(saved[0]).toEqual(previewed.at(-1))
    expect(isOpen()).toBe(false)
  })

  it('zeigt nach dem Speichern weiter den geplanten Stand, bis der neue ihn enthält', async () => {
    const { submit, send, cards, moves } = await openDialog()
    await submit()
    expect(cards().map((one) => one.length)).toEqual([1, 1])
    await send([newer(first(ticket)), newer(second(farm))])
    expect(moves()).toEqual([])
    expect(cards()).toEqual([[expect.stringContaining('Tiere')], [expect.stringContaining('Farm')]])
  })

  it('bricht ab, ohne zu schreiben, und behält die Züge', async () => {
    const { button, saved, isOpen, moves } = await openDialog()
    await button('Abbrechen')!.trigger('click')
    expect([isOpen(), saved.length, moves().length]).toEqual([false, 0, 2])
  })
})

describe('Die Dateien haben sich geändert (D8)', () => {
  it('nennt bei `changed` den Grund, behält die Züge und speichert sie auf den neuen Stand', async () => {
    const { api, dialog, submit, alert, send, isOpen, moves, saved } = await openDialog()
    api.answer(contract.releases.save, () => ({ reason: 'changed', fileName: '0.2.0.md', written: [] }))
    await submit()
    expect(alert()).toBe('0.2.0.md: Datei inzwischen geändert')
    expect(isOpen()).toBe(true)
    expect(moves()).toHaveLength(2)

    // Der neue Stand kommt erst nach der Antwort.
    await send([first(farm), newer(second(updates))])
    expect(moves()).toHaveLength(2)
    expect(dialog.findAll('.diff')[0]?.text()).toContain('- feature: "updates"')
    api.answer(contract.releases.save, (changes) => {
      saved.push(changes)
      return { ok: true }
    })
    await submit()
    expect(saved.at(-1)?.[0]).toEqual({
      fileName: '0.2.0.md',
      hash: 'neu-0.2.0.md',
      fields: { scope: [updates, farm] }
    })
    expect(isOpen()).toBe(false)
  })

  it('lässt einen Zug weg, den der neue Stand schon enthält', async () => {
    const { send, files, moves } = await openDialog()
    await send([newer(first()), newer(second(farm))])
    expect(moves()).toEqual([{ entry: ticket, from: null, to: '0.1.0.md' }])
    expect(files()).toEqual(['0.1.0.md'])
  })

  it('lässt einen Zug weg, dessen Karte es nicht mehr gibt', async () => {
    const { showTickets, files, moves } = await openDialog()
    await showTickets(boardTickets().filter((one) => one.title !== 'Tiere'))
    expect(moves()).toEqual([{ entry: farm, from: '0.1.0.md', to: '0.2.0.md' }])
    expect(files()).toEqual(['0.2.0.md', '0.1.0.md'])
  })

  it('lässt sich ohne verbliebene Züge nicht mehr speichern', async () => {
    const { send, dialog, submit, saved } = await openDialog()
    await send([newer(first(ticket)), newer(second(farm))])
    expect(dialog.text()).toContain('Keine Änderung')
    expect(dialog.get('.button.primary').attributes('disabled')).toBeDefined()
    await submit()
    expect(saved).toEqual([])
  })

  it('speichert nicht, solange eine der Dateien ungültig ist', async () => {
    const { send, alert, submit, saved, dialog } = await openDialog()
    await send([first(farm), readFile('0.2.0.md', 'version: "0.2')])
    expect(alert()).toBe('0.2.0.md: Frontmatter nicht lesbar')
    expect(dialog.get('.button.primary').attributes('disabled')).toBeDefined()
    await submit()
    expect(saved).toEqual([])
  })

  it('nennt nach einem Abbruch die geschriebenen Dateien', async () => {
    const { api, submit, alert } = await openDialog()
    api.answer(contract.releases.save, () => ({ reason: 'failed', fileName: '0.1.0.md', written: ['0.2.0.md'] }))
    await submit()
    expect(alert()).toBe('0.1.0.md: Speichern fehlgeschlagen · Geschrieben: 0.2.0.md')
  })

  it('zeigt keinen Diff, wenn schon die Vorschau ablehnt', async () => {
    const { api, send, alert, dialog } = await openDialog()
    api.answer(contract.releases.preview, () => ({ reason: 'changed', fileName: '0.1.0.md' }))
    await send([newer(first(farm)), second()])
    expect(alert()).toBe('0.1.0.md: Datei inzwischen geändert')
    expect(dialog.find('.diff').exists()).toBe(false)
    expect(dialog.get('.button.primary').attributes('disabled')).toBeDefined()
  })
})
