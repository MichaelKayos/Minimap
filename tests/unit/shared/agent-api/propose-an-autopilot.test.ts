/** Der Anwendungsfall „Einen Autopiloten vorschlagen“ im Katalog (workflows/78): Keine Operation schaltet etwas ein. */
import { expect, it } from 'vitest'
import { KERNEL_OPERATIONS } from '@src/shared/agent-api/kernel-operations'
import { AUTOPILOT_REASONS } from '@src/shared/agent-api/operations/propose-an-autopilot'

const operations = KERNEL_OPERATIONS.flatMap((one) => (one.useCase === 'propose-an-autopilot' ? [one] : []))

it('hat genau diese Operationen, Stufen und Eingaben', () => {
  // Bewusst wörtlich: Eine Operation zum Einschalten, Ausschalten oder Veröffentlichen darf hier nie dazukommen.
  expect(operations.map(({ id, access, effect, input }) => [id, access, effect, Object.keys(input.entries)])).toEqual([
    ['autopilots.events', 'view', 'read', []],
    ['autopilots.list', 'view', 'read', []],
    [
      'autopilots.propose',
      'control',
      'write',
      ['name', 'template', 'workflow', 'trigger', 'parallel', 'startsPerDay', 'existing', 'proposal']
    ],
    ['autopilots.withdraw', 'control', 'write', ['proposal']]
  ])
})

it('erklärt jeden Grund in der Beschreibung, außer den gemeinsamen', () => {
  const text = operations.find(({ id }) => id === 'autopilots.propose')?.description ?? ''
  for (const reason of Object.keys(AUTOPILOT_REASONS))
    if (reason !== 'unavailable') expect(text).toContain(reason + ':')
})
