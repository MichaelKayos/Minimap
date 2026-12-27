/** Eingaben und Entwurf auf der Seite eines Releases, bis in den Text der Datei geschrieben (releases/10 und 11). */
import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { contract } from '@src/shared/contract'
import type { ReleaseFile } from '@src/shared/releases/change'
import { readRelease } from '@src/shared/releases/read'
import { changedRelease } from '@src/shared/releases/write'
import { lineDiff } from '@src/shared/util/line-diff'
import { releaseFile } from '@tests/unit/release-builders'
import { openReleases } from './releases.testutil'

const FILE = '0.2.0.md'
const START = `---
version: "0.2.0"
status: "planned"
scope:
  - feature: "updates"
criteria:
  - title: "Doku geprüft"
    done: false
---

# Notizen
`

/** Schreibt wie der Hauptprozess: nur gegen den gelesenen Stand, danach meldet er die Datei neu. */
async function openWithDisk() {
  let [text, round] = [START, 1]
  const read = (): ReleaseFile => ({
    ...releaseFile({ version: '0.2.0' }),
    hash: `h${round}`,
    read: readRelease(FILE, text)
  })
  const view = await openReleases([read()])
  view.api.answer(contract.releases.preview, ([change]) => {
    const next = changedRelease(text, change!)
    return 'reason' in next
      ? { reason: next.reason, fileName: FILE }
      : { diffs: [{ fileName: FILE, diff: lineDiff(text, next.text) }] }
  })
  view.api.answer(contract.releases.save, ([change]) => {
    const next = changedRelease(text, change!)
    if (change!.hash !== `h${round}`) return { reason: 'changed', fileName: FILE, written: [] }
    if ('reason' in next) return { reason: next.reason, fileName: FILE, written: [] }
    text = next.text
    round++
    return { ok: true }
  })
  const confirm = async (): Promise<void> => {
    // Die Dialoge lädt `ReleaseDialogs` erst beim Öffnen.
    await vi.dynamicImportSettled()
    await flushPromises()
    await view.wrapper.get('.workflow-dialog form').trigger('submit')
    await flushPromises()
    await view.send([read()])
  }
  await view.openPage()
  return { ...view, confirm, text: () => text }
}

it('ein abgehaktes Kriterium und ein erzeugter Entwurf stehen nach „Speichern …“ beide in der Datei', async () => {
  const { wrapper, button, confirm, text } = await openWithDisk()
  await wrapper.get('[data-tab="criteria"]').trigger('click')
  await wrapper.get('.release-criteria input[type="checkbox"]').setValue(true)
  await wrapper.get('[data-tab="notes"]').trigger('click')
  await button('Entwurf erzeugen')!.trigger('click')
  await confirm()
  expect(text()).toContain('Updates suchen')
  expect(text()).toContain('done: false')

  await button('Speichern …')!.trigger('submit')
  await confirm()
  expect(text()).toContain('done: true')
  expect(text()).toMatch(/## Release Notes[\s\S]*Updates suchen/)
  expect(text()).toContain('# Notizen')
  expect(button('Speichern …')).toBeUndefined()
})
