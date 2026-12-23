/** Texts: see ../index.ts. Section `setup`: "Set Up Project …" (setup-onboarding/01). */
import type { Messages } from '../de'
import type { SetupAction, SetupFailure, SetupRootProblem } from '../../setup/model'

const failures: Record<Exclude<SetupFailure, 'error'>, string> = {
  outside: 'The path leads out of the folder through a link.',
  changed: 'The file has changed in the meantime.',
  exists: 'The file has been created in the meantime.'
}

const rootProblems: Record<SetupRootProblem, string> = {
  invalid: 'The path is not valid. Use a relative path in the folder, such as .scratch or docs/tickets.',
  outside: 'The path leads out of the folder.',
  unsupported: 'The path contains a name that Windows does not allow.',
  'not-folder': 'The path is a file, not a folder.',
  unreadable: 'The folder cannot be read.'
}

const actions: Record<SetupAction, string> = {
  create: 'will be created',
  section: 'gets the Minimap section',
  skip: 'exists, stays unchanged',
  done: 'already created (earlier attempt)'
}

const entries = (count: number): string => (count === 1 ? '1 entry' : `${count} entries`)

export const setup: Messages['setup'] = {
  hint: {
    text: 'This folder is not set up for agents.',
    action: 'Set Up Project …',
    dismiss: 'Hide this hint for this folder'
  },
  dialog: {
    title: 'Set Up Project',
    intro: (name: string) => `Minimap adds the files agents need to ${name}. Existing files stay unchanged.`,
    root: 'Ticket folder',
    rootHint: 'Relative path in the folder, such as .scratch. It is created if missing.',
    rootLocked: 'Set in .minimap/workflow.json.',
    rootProblem: (problem: SetupRootProblem) => rootProblems[problem],
    language: 'Language of the files',
    languageHint: 'Applies to everything that is created. The app language stays as it is.',
    files: 'What happens',
    groups: {
      agents: {
        title: 'Instructions for agents',
        hint: 'How agents work here: tickets, status words, terms and decisions.'
      },
      tickets: { title: 'Tickets', hint: 'The folder the board reads; if it is empty, a first feature as well.' },
      board: {
        title: 'Board and templates',
        hint: 'Columns, status mapping and session templates, shared in the repository.'
      }
    },
    groupCount: (created: number, extended: number) =>
      [created ? `${created} new` : '', extended ? `${extended} extended` : ''].filter(Boolean).join(' · '),
    templates: (count: number) => (count === 1 ? '1 session template' : `${count} session templates`),
    unchanged: (count: number) => `${entries(count)} already there, unchanged`,
    action: (action: SetupAction) => actions[action],
    checking: 'Checking …',
    configured: 'This folder is already set up: .minimap/setup.json exists.',
    newer: 'This folder was set up with a newer version of Minimap. Minimap leaves .minimap/setup.json unchanged.',
    submit: 'Set Up',
    submitAndStart: 'Set Up and Start Session',
    ticketsSkill: 'Add the minimap-tickets skill for agents',
    skillPresent: 'already there',
    skillAgent: { claude: 'Claude Code', agents: 'Codex · Gemini · others' },
    later: 'Later via "File" → "Set Up Project …" or the hint above.',
    running: 'Setting up …',
    cancel: 'Cancel',
    close: 'Close',
    done: (count: number) => `Set up. Created or extended: ${entries(count)}.`,
    failed: (path: string, reason: SetupFailure, message?: string) =>
      `Setup failed${path ? ` at ${path}` : ''}: ${reason === 'error' ? (message ?? 'unknown error') : failures[reason]}`,
    createdBefore: 'Created before it stopped:',
    nothingCreated: 'Nothing was created.',
    retry: 'Trying again continues without overwriting anything.',
    loadFailed: 'The folder could not be checked.',
    startSession: 'Start a setup session afterwards',
    startSessionHint:
      "Claude asks about the project's goal, commands and terms, fills in the created files and checks that everything fits the board.",
    sessionName: 'Setup',
    sessionFailed: (message: string) => `The folder is set up, but the setup session could not start: ${message}`
  }
}
