import { it, expect, afterEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { workflow } from '@src/shared/contract/workflow'
import { ticket } from './workflow-fixture'
import PointEvidencePanel from '@src/renderer/src/components/workflow/PointEvidencePanel.vue'
import type { GuidePoint } from '@src/renderer/src/workflow/guide-points'
let close: () => void
afterEach(() => close?.())
const point: GuidePoint = {
  id: 'criterion:0',
  revision: 'v1',
  title: 'Kriterium',
  expected: 'Soll',
  observed: 'Ist',
  anchor: { kind: 'criterion', key: 'Eins' },
  reason: 'missing'
}
async function show() {
  const api = createFakeApi()
  api.answer(workflow.pointEvidence, () => ({ entries: [] }))
  api.answer(workflow.changePointEvidence, () => ({ reason: 'failed' }))
  const { wrapper } = mountWithApp(PointEvidencePanel, { api, props: { ticket: ticket('01'), point } })
  close = () => wrapper.unmount()
  await flushPromises()
  return { w: wrapper, api }
}
it('schreibt sofort beim Ablegen und Einfügen, meldet den Grund und gibt kein Urteil ab', async () => {
  const { w, api } = await show()
  const field = w.get('.point-evidence')
  const log = new File(['Inhalt'], 'test.log')
  await field.trigger('drop', { dataTransfer: { files: [log] } })
  await flushPromises()
  expect(api.workflow.changePointEvidence).toHaveBeenCalledWith(
    expect.objectContaining({ target: 'point', change: expect.objectContaining({ name: 'test.log', kind: 'add' }) })
  )
  expect(w.get('[role=alert]').text()).toContain('gespeichert')
  await field.trigger('paste', { clipboardData: { files: [log] } })
  await flushPromises()
  expect(api.workflow.changePointEvidence).toHaveBeenCalledTimes(2)
  expect(api.workflow.decide).not.toHaveBeenCalled()
  expect(api.workflow.changeReviewNotes).not.toHaveBeenCalled()
})
it('zeigt Text je Stand und nur geprüfte Bilder als Vorschau', async () => {
  const { w, api } = await show()
  const png = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10)
  const image = {
    id: crypto.randomUUID(),
    src: 'assets/01-proof-' + crypto.randomUUID() + '-1.png',
    name: 'bild.png',
    mime: 'image/png' as const,
    size: 8,
    hash: 'a'.repeat(64)
  }
  const log = {
    ...image,
    id: crypto.randomUUID(),
    src: 'assets/01-proof-' + crypto.randomUUID() + '-1.bin',
    name: 'test.log',
    mime: null
  }
  api.answer(workflow.pointEvidence, () => ({
    entries: [
      { pointId: point.id, revision: 'v2', anchorKey: 'Eins', target: 'point', text: 'Nur v2', files: [image, log] }
    ]
  }))
  api.answer(workflow.pointAsset, ({ id }) => ({ data: id === image.id ? png : Uint8Array.of(1, 2) }))
  await w.setProps({ point: { ...point, revision: 'v2' } })
  await flushPromises()
  expect(w.findAll('img')).toHaveLength(1)
  expect(w.get('a[download="test.log.bin"]').text()).toBe('test.log')
  expect(w.get<HTMLTextAreaElement>('textarea').element.value).toBe('Nur v2')
  await w.setProps({ point })
  await flushPromises()
  expect(w.findAll('img')).toHaveLength(0)
  expect(w.get<HTMLTextAreaElement>('textarea').element.value).toBe('')
})

it('speichert Text und Dateiauswahl separat an der Beanstandung und entfernt nur den Verweis', async () => {
  const { w, api } = await show()
  const file = {
    id: crypto.randomUUID(),
    src: 'assets/01-proof-' + crypto.randomUUID() + '-1.bin',
    name: 'test.log',
    mime: null,
    size: 2,
    hash: 'b'.repeat(64)
  }
  let text = ''
  let attached = false
  api.answer(workflow.pointAsset, () => ({ data: Uint8Array.of(1, 2) }))
  api.answer(workflow.changePointEvidence, ({ pointId, revision, target, anchorKey, change }) => {
    if (change.kind === 'text') text = change.text
    else attached = change.kind === 'add'
    return { entries: [{ pointId, revision, target, anchorKey, text, files: attached ? [file] : [] }] }
  })
  await w.findAll('.targets button')[1]!.trigger('click')
  await w.get('textarea').setValue('Log prüfen')
  await w.get('.save-evidence').trigger('click')
  await flushPromises()
  const picker = w.get('input[type=file]')
  Object.defineProperty(picker.element, 'files', { value: [new File(['ok'], 'test.log')] })
  await picker.trigger('change')
  await flushPromises()
  expect(w.get('a[download]').text()).toBe('test.log')
  expect(api.workflow.changePointEvidence).toHaveBeenLastCalledWith(
    expect.objectContaining({
      target: 'objection',
      revision: 'v1',
      anchorKey: 'Eins',
      change: expect.objectContaining({ kind: 'add' })
    })
  )
  await w.get('li button').trigger('click')
  await flushPromises()
  expect(w.find('a[download]').exists()).toBe(false)
  expect(w.get<HTMLTextAreaElement>('textarea').element.value).toBe('Log prüfen')
})
