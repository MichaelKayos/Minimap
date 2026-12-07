/** Texts: see ../index.ts. Section `setup`: "Set Up Project …" (app-rahmen/22). */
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
  done: 'already created'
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
    intro: (name: string) => `Minimap creates in ${name} what agents need to work. Anything that already exists stays unchanged.`,
    root: 'Ticket folder',
    rootHint: 'Relative path in the folder, such as .scratch. It is created if missing.',
    rootLocked: 'Set in .minimap/workflow.json.',
    rootProblem: (problem: SetupRootProblem) => rootProblems[problem],
    files: 'What happens',
    action: (action: SetupAction) => actions[action],
    checking: 'Checking …',
    configured: 'This folder is already set up: .minimap/setup.json exists.',
    newer: 'This folder was set up with a newer version of Minimap. Minimap leaves .minimap/setup.json unchanged.',
    submit: 'Set Up',
    running: 'Setting up …',
    cancel: 'Cancel',
    close: 'Close',
    done: (count: number) => `Set up. Created or extended: ${entries(count)}.`,
    failed: (path: string, reason: SetupFailure, message?: string) => `Setup failed at ${path}: ${reason === 'error' ? message ?? 'unknown error' : failures[reason]}`,
    createdBefore: 'Created until then:',
    nothingCreated: 'Nothing was created until then.',
    retry: 'Trying again continues without overwriting anything.',
    loadFailed: 'The folder could not be checked.',
    startSession: 'Then start a setup session',
    startSessionHint: 'Claude interviews you about the project and checks that everything fits the app and its workflow.',
    sessionName: 'Setup',
    sessionFailed: (message: string) => `The folder is set up, but the setup session could not start: ${message}`
  }
}
