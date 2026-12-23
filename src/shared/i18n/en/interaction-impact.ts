import type { InteractionImpactMessages } from '../de/interaction-impact'

export const interactionImpact: InteractionImpactMessages = {
  graph: 'Dependencies',
  root: 'Change in',
  tests: 'Test areas',
  start: 'Starting point',
  direct: 'Possibly affected · direct',
  indirect: (steps) => `Possibly affected · indirect, ${steps} steps`,
  unreachable: 'Not reachable',
  uses: 'uses'
}
