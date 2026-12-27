import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { modelRules as de } from '@src/shared/i18n/de/model-rules'
import { modelRules as en } from '@src/shared/i18n/en/model-rules'
import { markingTable } from '@src/shared/studio/marking-definition'
import { compileMarking } from '@src/shared/studio/marking-rule'
import { markingFields, markingInputError, operatorVersion } from '@src/shared/studio/marking-contract'
import MarkingExplanation from '@src/renderer/src/components/studio/model/MarkingExplanation.vue'

// Eine neue Bedingung ändert ausschließlich die Daten der Testdefinition.
vi.mock('@src/shared/studio/marking-definition', async (original) => {
  const data = await original<typeof import('@src/shared/studio/marking-definition')>()
  const additional = { id: 'extra', when: [{ fact: 'second', op: 'gte', value: 'auto' }], result: 'ambiguous' }
  return { markingTable: { ...data.markingTable, rows: [additional, ...data.markingTable.rows] } }
})
const props = { gap: 30, variant: 'Version 1', activeGap: undefined }
it('leitet den zusätzlichen Vergleich aus der Tabelle für Formular und Regelzeile ab', async () => {
  const panel = mount(MarkingExplanation, { props })
  expect(panel.get('tbody tr').text()).toContain('≥ 90')
  const second = panel.findAll('input')[1]!
  expect(second.element.closest('label')?.textContent).toContain('≥ 90')
  expect(second.attributes('step')).toBe(String(markingFields.second.step))
  await second.setValue('91')
  expect(panel.get('tbody tr').attributes('aria-current')).toBe('true')
  panel.unmount()
})
it('sperrt unbekannte Operatorversionen und ungültige Parameter vor dem Vergleich', async () => {
  expect(compileMarking(markingTable, operatorVersion + 1)).toEqual({ reason: 'invalid-definition' })
  const panel = mount(MarkingExplanation, { props: { ...props, operators: operatorVersion + 1 } })
  expect(panel.get('[role=alert]').text()).toBe(de.explanation.unavailable)
  expect(panel.find('output').exists()).toBe(false)
  await panel.setProps({ operators: operatorVersion, gap: 101 })
  expect(panel.get('[role=alert]').text()).toBe(de.explanation.invalidGap)
  expect(panel.find('output').exists()).toBe(false)
  expect(en.explanation.invalidGap).toContain('100')
  expect(de.explanation.invalidGap).toContain('100')
  panel.unmount()
})
it('weist Text und falsche Wahrheitswerte gezielt am Feld zurück', () => {
  expect(markingInputError('9', undefined, true, 30)).toBe('top')
  expect(markingInputError(9, '8', true, 30)).toBe('second')
  expect(markingInputError(9, 8, 'true', 30)).toBe('keyed')
  expect(markingInputError(9, 8, true, 101)).toBe('gap')
  expect(markingInputError(9, 8, true, 100)).toBeUndefined()
  expect(markingInputError(9, undefined, true, 0)).toBeUndefined()
})
