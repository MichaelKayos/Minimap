import { callRefusals } from './call-refusals'
import { personaMessages } from './studio-personas'
import { insight } from './studio-insight'
import { interviewMessages } from './studio-interview'
import type { StudioAssistantsMessages } from '../de/studio-assistants'

export const studioAssistants: StudioAssistantsMessages = {
  title: 'Studio assistants',
  closing: (count) =>
    count === 1 ? '1 assistant turn will be cancelled.' : `${count} assistant turns will be cancelled.`,
  ...interviewMessages,
  insight,
  ideaConsent: {
    generate: 'Create a prototype?',
    both: 'Start prototyping and research?',
    detail:
      'The AI provider receives the idea and, for revisions, the selected draft and feedback. It can read project files. Each task starts a separate session. Charges may apply. Minimap saves the idea, feedback and HTML in .minimap/studio/ideas/ and opens the page in Studio.',
    allow: 'Allow once',
    cancel: 'Cancel'
  },
  ...personaMessages,
  pool: {
    missingPersona: 'Missing profile',
    entry: 'Research',
    heading: 'Research pool',
    back: 'Back',
    local: 'Notes stay on this device and belong only to this project folder.',
    empty: 'No notes yet',
    add: 'New note',
    kind: 'Type',
    kinds: { interview: 'Interview', observation: 'Observation' },
    source: 'Source or case ID',
    text: 'Exact wording',
    save: 'Save',
    cancel: 'Cancel',
    list: 'Back to list',
    filter: 'Assignment',
    all: 'All notes',
    unassigned: 'Without a persona',
    count: (n) => (n === 1 ? '1 note' : `${n} notes`),
    unassignedCount: (n) => `${n} without a persona`,
    identifier: 'ID',
    loading: 'Loading notes …',
    saving: 'Saving …',
    retry: 'Try again',
    readError: 'Could not read notes',
    writeError: 'Could not save note',
    error: {
      corrupt: 'The collection is damaged.',
      newer: 'The collection requires a newer version of Minimap.',
      unavailable: 'The research pool is unavailable.',
      failed: 'Please try again.'
    }
  },
  ideas: {
    heading: 'Try an idea',
    close: 'Back to prototypes',
    idea: 'Your idea',
    placeholder: 'What should someone be able to try?',
    feedback: 'What should change?',
    next: 'Create next version',
    create: 'Create prototype',
    fresh: 'New idea',
    retry: 'Try again',
    cancel: 'Cancel',
    running: 'Creating prototype…',
    waiting: 'Waiting for approval…',
    history: 'History',
    research: 'Research in parallel',
    sources: 'AI analysis of the idea, README.md and PRODUCT.md',
    off: 'Research off',
    add: 'Add to feedback',
    stop: 'Cancel research',
    status: {
      done: 'Research complete',
      running: 'Research in progress',
      cancelled: 'Research cancelled',
      failed: 'Research failed'
    },
    error: {
      auth: 'Sign-in required',
      denied: 'Approval declined',
      cancelled: 'Cancelled',
      failed: 'Generation failed',
      storage: 'Could not save',
      busy: 'Another prototype is in progress',
      missing: 'Original version missing',
      sensitive: 'Remove sensitive information',
      invalid: 'Invalid prototype or input',
      ...callRefusals,
      unavailable: 'Model unavailable',
      'design-system-too-large': 'Design system too large',
      'design-system-invalid': 'Design system: tokens invalid'
    },
    prototype: (n, idea) => `v${n} · ${idea.replace(/\s+/gu, ' ')}`,
    version: (n) => `Version ${n}`,
    change: (from, to) => `v${from} → v${to}`,
    historyFailed: 'History unavailable'
  }
}
