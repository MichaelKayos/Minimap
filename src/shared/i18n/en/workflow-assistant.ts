import { callRefusals } from './call-refusals'

export const workflowAssistant = {
  title: 'Workflow assistant',
  instructions: 'Instructions',
  allow: 'Allow once',
  cancel: 'Cancel',
  approve: 'Start a read-only AI session?',
  disclosure:
    'The provider receives your instructions and diagram structure. It can read project files. Charges may apply.',
  action: 'Action',
  draft: 'Create draft',
  edit: 'Suggest changes',
  analysis: 'AI analysis',
  model: 'Entire model',
  selection: 'Selection',
  submit: 'Ask AI',
  waiting: 'Generating response…',
  local: 'Local review',
  ok: 'No additional findings.',
  issues: {
    rights: 'Review full access.',
    cycle: 'Check the loop for a termination condition.',
    effort: 'High effort or retries may increase cost.',
    recovery: 'No error path or compensation.'
  },
  errors: {
    unavailable: 'No provider available.',
    denied: 'This request was not approved.',
    auth: 'Sign in to the provider first.',
    sensitive: 'Sensitive information detected.',
    invalid: 'Invalid request or response.',
    ...callRefusals,
    failed: 'AI request failed.',
    cancelled: 'AI request cancelled.'
  },
  changes: 'Proposed changes',
  unknown: 'Unknown mapping',
  apply: 'Apply',
  discard: 'Discard',
  preview: 'Preview',
  before: 'Before',
  after: 'After',
  done: 'All changes reviewed.',
  invalid: 'This suggestion no longer fits the model.',
  open: 'Show element',
  actions: {
    task: 'Insert task',
    rename: 'Rename',
    instruction: 'Change instruction',
    condition: 'Change condition'
  }
}
