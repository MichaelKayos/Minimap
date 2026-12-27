import { mount } from '@vue/test-utils'
import { it, expect, vi } from 'vitest'
import RulePlayback from '@src/renderer/src/components/studio/model/RulePlayback.vue'
import { simulateWorkflow } from '@src/shared/studio/ecs-simulation'
import { simulationPlan } from '@src/shared/studio/ecs-simulation-plan'

it('springt bei abgeschalteter Bewegung zu denselben Schritten ohne die Simulation zu verändern', async () => {
  const run = simulateWorkflow(
    simulationPlan(['a', 'b'], '1'),
    ['a', 'b'].map((node) => ({ at: 0, node, name: 'step', data: {} }))
  )
  run.run()
  const snapshot = run.read()
  const listener = vi.fn()
  const wrapper = mount(RulePlayback, { props: { snapshot, names: { a: 'A', b: 'B' }, onSelect: listener } })
  await wrapper.get('input').setValue('1')
  expect(listener).toHaveBeenLastCalledWith('a')
  expect(wrapper.get('output').text()).toContain('A')
  await wrapper.get('select').setValue('2')
  await wrapper.get('input').setValue('2')
  expect(listener).toHaveBeenLastCalledWith('b')
  expect(run.read()).toEqual(snapshot)
  wrapper.unmount()
})
