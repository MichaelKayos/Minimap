import type { diagramStory as de } from '../de/diagram-story'

export const diagramStory: typeof de = {
  step: (step: number, count: number) => `Step ${step} of ${count}`,
  steps: 'Steps',
  previous: 'Back',
  next: 'Next',
  sources: 'Sources',
  connections: 'Connections'
}
