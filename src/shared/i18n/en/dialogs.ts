import type { DialogsMessages } from '../de/dialogs'

export const dialogs: DialogsMessages = {
  attention: {
    overlay: (count) => (count === 1 ? '1 session needs you' : `${count} sessions need you`)
  },
  diagnostics: {
    startFailed: 'Could not start the recording.',
    stopFailed: 'Could not save the whole recording.',
    traceExportPending: 'A Chromium recording is still being saved.',
    traceExportTimeout: 'Chromium did not finish saving the trace before the deadline.',
    folderFailed: 'Could not open the diagnostics folder.',
    crashFolderFailed: 'Could not open the crash reports folder.'
  },
  about: {
    message: 'Minimap',
    detail: (minimap, electron, claude) =>
      `Version ${minimap}\nElectron ${electron}\nClaude Code ${claude ?? 'not found'}`,
    logFolderFailed: 'Could not open the log folder.'
  },
  appStart: {
    failed: 'Minimap could not start.',
    detail: (reason, logFolder) => `${reason}\n\nLog: ${logFolder}`
  },
  quit: {
    nativeClosing: (count) =>
      count === 1 ? '1 agent task will be interrupted.' : count + ' agent tasks will be interrupted.',
    keepTerminals: 'Keep terminal sessions running',
    nativeDetail: 'Only terminal sessions can continue in the background. Agent session history will be saved.',
    inboxClosing: (count) => (count === 1 ? '1 inbox turn will stop.' : `${count} inbox turns will stop.`),
    inboxQuit: (count) =>
      count === 1 ? '1 inbox turn will stop. Quit Minimap?' : `${count} inbox turns will stop. Quit Minimap?`,
    stillRunning: (count) =>
      count === 1 ? 'Quit Minimap? 1 session is still working.' : `Quit Minimap? ${count} sessions are still working.`,
    stillRunningDetail: "Sessions you don't end keep running in the background. Minimap shows them again next time.",
    keep: 'Keep Running in Background',
    stopAll: (count) => (count === 1 ? 'End 1 Session' : `End ${count} Sessions`),
    stopping: (count) => (count === 1 ? 'Ending 1 session …' : `Ending ${count} sessions …`),
    cancel: 'Cancel',
    stopFailed: (count) => (count === 1 ? 'Could not end 1 session.' : `Could not end ${count} sessions.`),
    stopFailedItem: (title, reason) => `"${title}": ${reason}`,
    staysOpen: 'Minimap stays open.'
  },
  shells: {
    closing: (count) => (count === 1 ? '1 terminal will be closed.' : `${count} terminals will be closed.`),
    quit: (count) =>
      count === 1 ? 'Quit Minimap? 1 terminal will be closed.' : `Quit Minimap? ${count} terminals will be closed.`,
    quitButton: 'Quit Minimap',
    closeWindow: (count) =>
      count === 1 ? 'Close window? 1 terminal will be closed.' : `Close window? ${count} terminals will be closed.`,
    closeButton: 'Close window'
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
    notSaved: 'Could not save the list of folders.'
  },
  entryMenu: {
    insert: 'Insert into Session',
    insertInto: (title) => `Insert into “${title}”`,
    newSession: 'New Session with File…',
    newSessionFiles: (count) => `New Session with ${count} Files…`,
    terminalHere: 'Open Terminal Here',
    /** When the file already stands in a pane, this entry activates it and the two “beside” entries are off (app-rahmen/39). */
    activatePane: 'Activate Pane',
    reload: 'Reload',
    openBeside: 'Open to the Right',
    openBelow: 'Open Below',
    openDefault: 'Open in Default App',
    copyPath: 'Copy Path',
    showInFolder: { darwin: 'Show in Finder', win32: 'Show in File Explorer', linux: 'Show in File Manager' },
    gone: 'This entry no longer exists.',
    openFailed: (reason) => `Could not open: ${reason}`,
    delete: 'Delete …'
  },
  runProgram: {
    question: (name) => `"${name}" can run a program. Open it anyway?`,
    detail:
      'Programs and scripts from a project can do anything you can do. Only open them if you know where they come from.',
    showInFolder: { darwin: 'Show in Finder', win32: 'Show in File Explorer', linux: 'Show in File Manager' },
    open: 'Open',
    cancel: 'Cancel'
  },
  link: {
    title: 'Open link?',
    detail: 'The text in the terminal names a different target than the link. This address would open:',
    shown: 'Text in the terminal:',
    open: 'Open in Browser'
  },
  leaveUnanswered: {
    message: 'The window is not responding.',
    detail: 'Unsaved changes in it are lost if you close it.',
    leave: 'Close Anyway',
    stay: 'Keep Open'
  },
  crash: {
    message: 'The view crashed',
    detail: 'Your sessions keep running. “Reload” shows them again.',
    reload: 'Reload',
    close: 'Close Window'
  },
  unresponsive: {
    message: 'The view is not responding',
    detail: 'Your sessions keep running. “Reload” restarts the view, “Wait” gives it more time.',
    reload: 'Reload',
    wait: 'Wait'
  },
  loadFailed: {
    message: 'The view could not be loaded',
    detail: (logFolder) => `Your sessions keep running. The log says what happened:\n${logFolder}`,
    reload: 'Reload',
    close: 'Close Window'
  }
}
