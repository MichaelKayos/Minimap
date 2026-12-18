import { describe, expect, it } from 'vitest'
import * as v from 'valibot'
import { entryPath } from '@src/shared/brands'
import { ticket } from '@src/shared/contract/workflow-values'
import { readTicket, setCriterion, setCriterionPlan } from '@src/shared/workflow/markdown'
import { newTicketText } from '@src/shared/workflow/apply-change'
import { checkPlan, type CheckPlan } from '@src/shared/workflow/check-plan'

const plan: CheckPlan = {
  kind: 'critical',
  expectation: 'Dialog öffnet sich',
  reference: { kind: 'workflow', id: 'open-dialog', version: '1.2' }
}
const read = (body: string) => readTicket(entryPath('.scratch/a/issues/03-dialog.md'), body, 'h')!
const body = '# 03: Dialog\r\n\r\n- [ ] Öffnen\r\n'
const planned = '  - Prüfung: critical · Dialog öffnet sich · workflow:open-dialog@1.2\r\n'
const report = '  - Beleg: test · OK · 123abc\r\n'

describe('Prüfplan je Kriterium', () => {
  it('bleibt beim Schreiben und Abhaken ein Vorschlag ohne Beleg oder Freigabe', () => {
    const text = newTicketText(
      { feature: 'a', title: 'Dialog', type: 'task', description: '', criteria: [{ label: 'Öffnen', plan }] },
      '03',
      [],
      'de'
    )
    const parsed = v.parse(ticket, read(setCriterion(text, 0, true)))
    expect(parsed.criteria).toEqual([{ checked: true, label: 'Öffnen', plan }])
    expect(v.safeParse(checkPlan, { ...plan, approved: true }).success).toBe(false)
    expect(v.safeParse(checkPlan, { ...plan, reference: { ...plan.reference, command: 'test' } }).success).toBe(false)
  })
  it('erhält bei geänderter Prüftiefe Beleg, Haken, Umbrüche und fremde Zeilen', () => {
    const raw = body + report + planned + '  - Notiz\r\n'
    const changed = setCriterionPlan(raw, 0, { ...plan, kind: 'review' })
    expect(changed).toBe(raw.replace('critical', 'review'))
    expect(read(changed).criteria[0]?.evidence).toHaveLength(1)
    expect(setCriterionPlan(changed, 0, null)).toBe(raw.replace(planned, ''))
    expect(setCriterionPlan(body, 0, plan)).toBe(body + planned)
  })
  it.each([
    'standard · OK',
    'critical · OK · workflow:id',
    'review · OK · workflow:run@1;start',
    'standard · OK · npm test',
    'review · · studio',
    'unknown · OK · manual',
    'critical · OK · studio · accepted'
  ])('übergeht ungültige Planung %s', (line) => {
    const parsed = read(body + '  - Prüfung: ' + line + '\r\n' + report)
    expect(parsed.criteria[0]?.plan).toBeUndefined()
    expect(parsed.criteria[0]?.evidence).toHaveLength(1)
  })
})
