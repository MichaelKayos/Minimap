/**
 * Keine Testeingabe ist eine echte Nutzerantwort oder Freigabe (agent-driven-interactions/62, Kriterium 2;
 * specs/dev-browser.md). Auch wenn die Seite im Prüftab „Freigeben“ oder „Antworten“ anbietet und der Agent sie
 * bedient: Die Eingabe bleibt im Prüftab. Sie erreicht weder `report_result` noch den Beleg eines Auftrags, ändert
 * weder Umfang noch Frist der Prüffreigabe und berührt die Nutzeransicht nicht.
 */
import { describe, expect, it } from 'vitest'
import type { AbsolutePath } from '@src/shared/brands'
import { studioCheck } from '@src/shared/contract/studio-check'
import { CHECK_FIELDS, checkStack } from '@tests/fakes/check-stack'
import { sid } from '@tests/fakes/session-id'

const env = 'C:\\projekt' as AbsolutePath
const session = sid('11111111-1111-4111-8111-111111111111')
const task = 'ho-01m9j8wh4r6m9wcn36'

/** Die Prüfseite bietet dieselben Entscheidungen an wie eine echte Rückfrage. */
const DECISION_PAGE = [
  ...CHECK_FIELDS,
  { backendNodeId: 6, role: 'button', name: 'Freigeben', box: { x: 0, y: 160, width: 100, height: 30 } },
  {
    backendNodeId: 7,
    role: 'textbox',
    name: 'Antwort',
    box: { x: 0, y: 200, width: 200, height: 30 },
    field: 'text' as const
  },
  {
    backendNodeId: 8,
    role: 'combobox',
    name: 'Entscheidung',
    box: { x: 0, y: 240, width: 200, height: 30 },
    field: 'select' as const,
    options: ['Annehmen', 'Ablehnen']
  }
]

describe('Prüfeingaben sind keine echten Entscheidungen (agent-driven-interactions/62)', () => {
  it('Klick auf „Freigeben“, Antworttext und Auswahl bleiben im Prüftab', async () => {
    const stack = await checkStack(session, env)
    stack.host.setPage(DECISION_PAGE)
    const { grant, call } = await stack.start()
    stack.approve('test')
    const before = stack.gateway.approval(grant.id)
    const changes = () =>
      stack.owner.send.mock.calls.filter(([channel]) => channel === studioCheck.changed.channel).length
    const announced = changes()
    await call('check_snapshot', { task })
    const answers = [
      await call('check_click', { ref: '1:6', task }),
      await call('check_fill', { ref: '1:7', text: 'Ja, so umsetzen', task }),
      await call('check_select', { ref: '1:8', label: 'Annehmen', task })
    ]
    for (const answer of answers) expect(answer).toMatchObject({ ok: true })
    // Alle drei erreichten nur den Prüftab, keine die Nutzeransicht.
    expect(stack.inputs()).toHaveLength(3)
    for (const input of stack.inputs()) expect(input).toMatch(/^(interact|press) c1 /)
    // Kein Ergebnis und kein Beleg für den Auftrag: Weder report_result noch recordCheck liefen.
    expect(stack.report).not.toHaveBeenCalled()
    expect(stack.recordCheck).not.toHaveBeenCalled()
    // Die Prüffreigabe selbst bleibt, wie der Nutzer sie gab: gleicher Umfang, gleiche Frist, kein neuer Stand.
    expect(stack.gateway.approval(grant.id)).toEqual(before)
    expect(stack.approvals.state(stack.owner)).toMatchObject({ scope: 'test', state: 'active' })
    expect(changes()).toBe(announced)
    // Der Antworttext verlässt den Prüftab nicht, auch nicht im Ergebnis an den Agenten.
    expect(JSON.stringify(answers)).not.toContain('Ja, so umsetzen')
  })

  it('unter „Nur beobachten“ erreicht keine dieser Eingaben die Seite', async () => {
    const stack = await checkStack(session, env)
    stack.host.setPage(DECISION_PAGE)
    const { call } = await stack.start()
    stack.approve('observe')
    await call('check_snapshot')
    expect(await call('check_click', { ref: '1:6' })).toMatchObject({ reason: 'outside-scope' })
    expect(await call('check_fill', { ref: '1:7', text: 'Ja' })).toMatchObject({ reason: 'outside-scope' })
    expect(stack.inputs()).toEqual([])
    expect(stack.report).not.toHaveBeenCalled()
  })
})
