import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import type { NewRelease } from '@src/shared/releases/change'
import { releaseFileName } from '@src/shared/releases/version'
import { newRelease } from '@src/shared/releases/write'
import { lineDiff } from '@src/shared/util/line-diff'
import { releaseFile } from '@tests/unit/release-builders'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { openReleases } from './releases.testutil'

async function openDialog() {
  const view = await openReleases([releaseFile({ version: '0.1.0' })])
  const asked: NewRelease[] = []
  view.api.answer(contract.releases.previewCreate, (release) => {
    asked.push(release)
    const written = newRelease(release)
    if ('reason' in written) return written
    return { fileName: releaseFileName(release.version), diff: lineDiff('', written.text) }
  })
  await view.button('Neues Release')?.trigger('click')
  await flushPromises()
  // Eingaben und Diff sind zwei Dialoge nacheinander: Der jetzige zählt.
  const dialog = () => view.wrapper.get('.workflow-dialog')
  const [version, name, planned] = dialog().findAll('input')
  const submit = async (): Promise<void> => {
    await dialog().get('form').trigger('submit')
    await flushPromises()
  }
  const alert = (): string | undefined =>
    dialog().find('[role="alert"]').exists() ? dialog().get('[role="alert"]').text() : undefined
  return { ...view, dialog, version: version!, name: name!, planned: planned!, submit, alert, asked }
}

describe('Neues Release …', () => {
  it('zeigt erst den Diff und legt nach „Release anlegen“ genau das Gezeigte an', async () => {
    const { api, dialog, version, name, planned, submit, asked } = await openDialog()
    const created: NewRelease[] = []
    api.answer(contract.releases.create, (release) => {
      created.push(release)
      return { ok: true, fileName: '0.2.0.md' }
    })
    await version.setValue('0.2.0')
    await name.setValue(' Bauernhof ')
    await planned.setValue('2027-01-15')
    expect(dialog().text()).toContain('.scratch/releases/plan/0.2.0.md')
    await submit()
    expect(created).toEqual([])
    expect(dialog().get('.diff').text()).toContain('planned_release_date: "2027-01-15"')
    expect(document.activeElement?.textContent).toContain('Zurück')
    expect(dialog().get('.button.primary').text()).toContain('Release anlegen')

    await submit()
    expect(created).toEqual(asked)
    expect(created).toEqual([{ version: '0.2.0', name: 'Bauernhof', plannedReleaseDate: '2027-01-15' }])
    expect(useWorkflowDialogsStore().current).toBeUndefined()
    expect(useViewStore().releasePlace?.list).toBe('open')
  })

  it.each([
    ['v0.2', 'Version ist kein SemVer'],
    ['0.1.0', 'Version gibt es schon']
  ])('lehnt %s ab, ohne nachzufragen', async (typed, words) => {
    const { dialog, version, submit, alert, asked } = await openDialog()
    await version.setValue(typed)
    expect(alert()).toBe(words)
    expect(version.attributes('aria-invalid')).toBe('true')
    expect(dialog().get('.button.primary').attributes('disabled')).toBeDefined()
    await submit()
    expect(asked).toEqual([])
  })

  it('nimmt ein halb getipptes Zieldatum nicht als leeres', async () => {
    const { dialog, version, planned, submit, alert, asked } = await openDialog()
    await version.setValue('0.2.0')
    Object.defineProperty(planned.element, 'validity', { value: { badInput: true }, configurable: true })
    await planned.trigger('input')
    expect(alert()).toBe('Ungültig: Zieldatum')
    expect(dialog().get('.button.primary').attributes('disabled')).toBeDefined()
    await submit()
    expect(asked).toEqual([])
  })

  it('nennt `exists` nach dem Diff und behält die Eingabe für „Zurück“', async () => {
    const { api, dialog, version, name, submit, alert, button } = await openDialog()
    api.answer(contract.releases.create, () => ({ reason: 'exists' }))
    await version.setValue('0.2.0')
    await name.setValue('Bauernhof')
    await submit()
    await submit()
    expect(alert()).toBe('Version gibt es schon')
    await button('Zurück')?.trigger('click')
    await flushPromises()
    const inputs = dialog().findAll('input')
    expect(inputs.map((one) => one.element.value)).toEqual(['0.2.0', 'Bauernhof', ''])
    expect(alert()).toBeUndefined()
  })

  it('nennt einen Grund schon aus der Vorschau und zeigt dann keinen Diff', async () => {
    const { api, dialog, version, submit, alert } = await openDialog()
    api.answer(contract.releases.previewCreate, () => ({ reason: 'refused' }))
    await version.setValue('0.2.0')
    await submit()
    expect(alert()).toBe('Ordner liegt außerhalb der Umgebung')
    expect(dialog().find('.diff').exists()).toBe(false)
  })

  it('führt vom Diff mit „Zurück“ zu den Feldern', async () => {
    const { dialog, version, submit, button } = await openDialog()
    await version.setValue('0.2.0')
    await submit()
    await button('Zurück')?.trigger('click')
    await flushPromises()
    expect(dialog().get('input').element.value).toBe('0.2.0')
    expect(document.activeElement).toBe(dialog().get('input').element)
  })
})
