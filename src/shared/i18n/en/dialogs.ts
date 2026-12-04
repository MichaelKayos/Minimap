import type { DialogsMessages } from '../de/dialogs'

export const dialogs: DialogsMessages = {
  diagnostics: {
    startFailed: 'Could not start the recording.',
    stopFailed: 'Could not save the whole recording.',
    folderFailed: 'Could not open the diagnostics folder.'
  },
  quit: {
    stillRunning: (count) =>
      count === 1 ? '1 session keeps running in the background.' : `${count} sessions keep running in the background.`,
    keep: 'Keep Running',
    stopAll: 'End All',
    cancel: 'Cancel',
    stopFailed: (count) => (count === 1 ? 'Could not end 1 session.' : `Could not end ${count} sessions.`),
    stopFailedItem: (title, reason) => `"${title}": ${reason}`,
    staysOpen: 'Minimap stays open.'
  },
  stop: {
    question: (title) => `End "${title}"?`,
    stillRunning: (title) => `"${title}" is still running. End it?`,
    canResume: 'The conversation is kept and can be resumed.',
    disconnects: 'The terminal will be disconnected.',
    failed: (title) => `Could not end "${title}".`
  },
  environment: {
    cannotOpen: 'This folder cannot be opened.',
    notAFolder: (path) => `Not a folder: ${path}`,
    notSaved: 'Could not save the list of environments.'
  },
  entryMenu: {
    insert: 'Insert into Session',
    openDefault: 'Open in Default App',
    copyPath: 'Copy Path',
    showInFinder: 'Show in Finder',
    showInExplorer: 'Show in File Explorer',
    gone: 'This entry no longer exists.',
    openFailed: (reason) => `Could not open: ${reason}`
  }
}
