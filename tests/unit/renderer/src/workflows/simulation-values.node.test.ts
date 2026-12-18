import { expect, it } from 'vitest'
import { m } from '@src/renderer/src/composables/use-i18n'
import { libraryTemplates } from '@src/renderer/src/workflows/library'
import { beginSimulation, simulate } from '@src/renderer/src/workflows/simulation'
import { editSimulationValue } from '@src/renderer/src/workflows/simulation-values'

it('ändert nur bekannte, typgerechte Variablen in einer angehaltenen Simulation', () => {
  const template = libraryTemplates(m().workflows.library)[0]!
  const definition = {
    ...template,
    settings: {
      variables: [
        { name: 'anzahl', type: 'number' },
        { name: 'intern', type: 'string', secret: true }
      ]
    }
  }
  const run = beginSimulation(definition, 'success', { 'vars.anzahl': 3 })
  if ('reason' in run) throw Error(run.reason)
  expect(editSimulationValue(run, 'vars.anzahl', '7', false)).toBeUndefined()
  const paused = simulate(run, 'pause')
  expect(editSimulationValue(paused, 'vars.anzahl', 'x', false)).toBeUndefined()
  expect(editSimulationValue(paused, 'vars.intern', 'mein Wert', false)).toBeUndefined()
  expect(editSimulationValue(paused, 'unbekannt', 'x', false)).toBeUndefined()
  const next = editSimulationValue(paused, 'vars.anzahl', '7', false)
  if (!next) throw Error('Änderung abgewiesen')
  expect(next.state.values['vars.anzahl']).toBe(7)
  expect(next.state.initial['vars.anzahl']).toBe(3)
  expect(paused.state.values['vars.anzahl']).toBe(3)
  expect(simulate(next, 'resume').state.values['vars.anzahl']).toBe(7)
  expect(editSimulationValue(run, 'vars.anzahl', '0', true)?.state.values['vars.anzahl']).toBe(0)
})
