import { workflowInspector } from './workflow-inspector'

import { workflowSimulation } from './workflow-simulation'

import { workflowAssistant } from './workflow-assistant'

export const workflowCanvas = {
  assistant: workflowAssistant,
  simulation: workflowSimulation,
  fields: workflowInspector,
  close: 'Close',
  elements: 'Elements',
  kinds: {
    start: 'Start',
    human: 'Human',
    agent: 'Agent',
    prompt: 'Prompt',
    service: 'Service',
    exclusive: 'Exclusive gateway',
    parallel: 'Parallel gateway',
    call: 'Call activity',
    subprocess: 'Subprocess',
    end: 'End',
    lane: 'Lane'
  },
  undo: 'Undo',
  redo: 'Redo',
  layout: 'Layout',
  validate: 'Validate',
  valid: 'No issues found.',
  inspector: 'Inspector',
  connect: 'Connect',
  target: 'Choose target',
  append: 'Append element',
  sequence: 'Sequence flow',
  condition: 'Condition',
  to: 'Target',
  from: 'Source',
  remove: 'Delete',
  lane: 'Lane',
  none: 'None',
  open: 'Open subprocess',
  copy: 'Copy',
  paste: 'Paste',
  fit: 'Fit',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  select: 'Select element',
  invalid: 'This change is not possible.',
  assigned: 'Assigned agent',
  suggestion: 'Suggested agent',
  findings: {
    shape: 'Invalid format',
    duplicateId: 'Duplicate ID',
    invalidReference: 'Invalid reference',
    missingName: 'Missing name',
    multipleStarts: 'Only one start event is allowed per process',
    unsupportedCompletion: 'Prompt tasks require explicit confirmation as their sole completion rule',
    missingStart: 'Missing start',
    missingEnd: 'Missing end',
    unreachable: 'Unreachable',
    openPath: 'No path to end',
    dependencyCycle: 'Circular dependency',
    invalidSettings: 'Invalid settings',
    missingCompletion: 'Missing completion rule',
    invalidCondition: 'Invalid condition',
    typeMismatch: 'Type mismatch'
  }
}
