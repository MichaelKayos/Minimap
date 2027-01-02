import { callRefusals, sessionRefusals } from './call-refusals'
import type { HostApp } from '../../session'
import type { FailuresMessages } from '../de/failures'

const hostApps: Record<HostApp, string> = {
  desktop: 'in the Claude desktop app',
  vscode: 'in VS Code'
}

export const failures: FailuresMessages = {
  refusals: { ...callRefusals, ...sessionRefusals },
  profileFileType: 'Unexpected file type in the profile.',
  providerRegistry: {
    chat: 'The chat instance is missing.',
    background: 'The background instance is missing.',
    invalid: 'A provider instance is invalid or registered twice.'
  },
  common: {
    launchDenied: 'Launch approval is no longer valid.',
    signedOut: 'Signed out. Sign in to the account under Settings → Accounts.',
    accountUnread: 'The sessions of this account cannot be read right now.',
    removingWorktree: 'This worktree is reserved for removal. The session cannot start here.',
    unknown: 'Unknown error.',
    unexpected: 'That did not work. The log has details.',
    details: 'Details',
    unexpectedId: (id) => `Unexpected ID: ${id}`,
    notInBackground: 'The session is not running in the background.',
    executionDenied: 'Local rules for this folder prevent this action.',
    noEnvironment: 'This window shows no folder.',
    commandFailed: (command, exitCode) => `"${command}" failed (exit code ${exitCode}).`,
    exitCode: (exitCode) => `Exit code ${exitCode}.`,
    agentsNoList: 'Claude Code did not return a list of sessions.'
  },
  renameBlock: {
    notFree: 'Available once the session is ready.',
    notAttached: 'Available once the session is open in Minimap.',
    unknownLocation: 'The location of the session is not known yet.',
    inHostApp: (hostApp) => `Running ${hostApps[hostApp]}. Rename it there.`,
    inTerminal: 'Type /rename in the terminal.'
  },
  rename: {
    gone: 'The session is no longer running in this terminal. Try again.',
    changing: 'The session is being resumed or ended right now. Try again in a moment.',
    notReady:
      "The session's input is not empty, or the terminal is showing something else. " +
      'Clear the input in full screen or go back to the session, then rename it again. ' +
      'If both look fine (this can happen after emojis in the name), resize the window so Claude Code redraws the screen.',
    notSent:
      'The command was not sent because the input does not show what was typed. ' +
      'Check the input in full screen and clear it.',
    unconfirmed: 'Could not tell whether the command arrived. Check in full screen.',
    runsNow: 'The session is running again.',
    emptyName: 'The name must not be empty.',
    sessionGone: 'The session no longer exists in this folder.',
    renaming: 'The session is being renamed.'
  },
  newSession: {
    storage: 'Session not saved. Check free space and write permissions, then try again.',
    workspaceTrust: 'Claude Code wants you to confirm that you trust this folder.',
    unclear:
      'Claude Code did not report a unique launch ID. Check running sessions. The working directory stays reserved as a precaution.',
    bypassDisclaimer: 'Claude Code wants you to confirm before it works without asking.',
    bypassDeclined:
      'The bypassPermissions notice was not accepted. Without it, Claude Code does not start a session that works without asking.',
    promptTooLong: 'The start prompt is too long. Shorten it and start again.',
    endedInTerminal: (command, exitCode) => `"${command}" exited without a new session (exit code ${exitCode}).`,
    notAFolder: (folder) => `The start folder "${folder}" is not inside this folder.`,
    listFailed: (attachId) => `The session ${attachId} has started, but Claude Code could not list the sessions.`,
    notListed: (attachId) => `The session ${attachId} has started, but Claude Code does not list it.`,
    worktreeFailed: (reason) => `The worktree was not created: ${reason}.`,
    worktreeReasons: {
      unavailable: 'Git cannot be used in this folder',
      exists: 'no free name',
      exit: 'Git refused',
      missing: 'Git is missing',
      timeout: 'timed out',
      failed: 'Git did not finish',
      refused: 'name refused',
      cancelled: 'cancelled'
    },
    worktreeCancelled: 'Worktree creation cancelled. The worktree was removed.',
    preparationCancelled: 'Preparation cancelled. The worktree stays, not prepared.',
    worktreeIncomplete: 'Git did not finish creating the worktree.',
    notAWorktree: 'This worktree does not belong to the open folder.',
    ignoredUnknown: 'Git did not list the ignored files. Nothing from .worktreeinclude was copied.',
    copyFailed: (files) => `Not copied: ${files}.`,
    setupExit: (command, exitCode) => `“${command}” exited with code ${exitCode}.`,
    setupStopped: (command, reason) => `“${command}”: ${reason}.`,
    setupReasons: {
      missing: 'the shell did not start',
      timeout: 'timed out',
      cancelled: 'cancelled',
      failed: 'did not finish'
    }
  },
  resume: {
    noHistory: 'This session has no history in this folder.',
    folderMissing: (folder) => `The working folder "${folder}" is missing.`,
    inTerminal: 'The session is now running in a terminal.',
    elsewhere: 'The session is now running somewhere else.',
    worktreeRemoved: "This session's worktree was cleaned up. It can only be read now.",
    newId: 'The session now continues under a new ID.',
    listFailed: (attachId, error) =>
      `The session ${attachId} is running in the background, but Claude Code could not list the sessions (${error}). ` +
      'Minimap could not check whether it is a copy.',
    notListed: (attachId) =>
      `The session ${attachId} is running in the background, but Claude Code does not list it. ` +
      'Minimap could not check whether it is a copy.',
    copy: (attachId, removed) =>
      'The session was already running, so Claude Code started a copy. ' +
      (removed ? 'Minimap ended and removed the copy.' : `Minimap could not remove the copy ${attachId}.`)
  },
  claudeCheck: {
    notFound: 'The command "claude" was not found.',
    noList: (command) => `"${command}" does not return a list of sessions.`,
    noAttach: 'This version of Claude Code does not support "claude attach".',
    couldNotRun: (command) => `Minimap could not run "${command}".`
  },
  stop: {
    register:
      'Could not save your confirmation. Check free space and permissions, then restart Minimap. If the problem persists, back up session-register.json. Report the problem without attaching the file at github.com/MichaelKayos/Minimap/issues.',
    unresponsive: 'Chat not responding.',
    detached: 'Detached processes may keep running and change files. Check them before resuming.',
    force: 'Force quit? Unsaved work may be lost.',
    unclear: 'The previous process could not be verified.',
    verify:
      'Only resume if the previous run has ended. Otherwise, two agents could write to this chat at the same time.',
    verifyTicket: 'Release only if the previous run has ended. Autopilot can then start the ticket again.',
    releaseTicket: 'Release ticket',
    resumeAction: 'Resume',
    forceAction: 'Force quit',
    running: 'The chat is still running. Stop it in the original window first.',
    previous: 'The earlier process is still running. Stop it?',
    notSent: 'Minimap could not safely request a stop. The chat remains locked.',
    detachIncomplete: 'Minimap could not fully close the terminal connection.'
  },
  terminal: {
    connectTimeout: 'Connecting the terminal took too long.',
    openFailed: (error) => `Could not open: ${error}`,
    startFailed: (code) => `The terminal could not be started (code ${code}).`,
    connectionLost: 'The terminal connection was lost.'
  },
  platform: {
    claudeExeMissing:
      'Claude Code was not found: there is no claude.exe or claude.cmd in the PATH or in your user folder.',
    claudeTimeout: 'Claude Code did not respond in time.',
    claudeEnded: 'Claude Code stopped before it finished.',
    gitTimeout: 'git did not respond in time.',
    gitEnded: 'git stopped before it finished.',
    workerEnded: (code) => `Minimap lost its connection to Claude Code (code ${code}).`,
    workerNoMemory: (detail) =>
      `Minimap could not start a worker thread for Claude Code (${detail}). Usually the computer is out of memory; close some programs or sessions.`,
    loginShellTimeout: 'The login shell did not respond in time.',
    loginShellFailed: 'The login shell did not run the command.'
  },
  explorer: {
    outside: 'The target is missing or outside the folder.'
  },
  save: {
    outside: 'The path is not inside the folder.',
    linkOutside: 'The link points to a target outside the folder.',
    linkMissing: 'The target of the link does not exist.',
    folderGone: 'The folder of this file no longer exists.',
    noPermission: 'You do not have permission to do this.',
    readOnly: 'The file or the drive is read-only.',
    diskFull: 'There is no free space left.',
    notSaved: 'The file could not be saved.',
    isFolder: 'This is a folder.',
    existsNow: 'The file exists now.',
    invalidInput: 'The input is not valid.',
    notAFile: 'This is not a regular file.',
    changed: 'The file was changed outside the app.',
    tooLarge: 'The file would be larger than 1 MB. The app does not edit files that large.'
  },
  file: {
    missing: 'The entry or its folder does not exist.',
    notAFile: 'Something else is there, such as a folder instead of a file.',
    outside: 'The path is not inside the folder.',
    tooLarge: 'The file is too large.',
    notText: 'The file is not text.',
    locked: 'Another program is holding the file.',
    changed: 'The file has changed in the meantime.',
    exists: 'Something already exists there.',
    denied: 'You do not have permission to do this.',
    noSpace: 'There is no free space left.',
    readOnly: 'The drive is read-only.',
    credentialFile: 'The file is on the list “Files with credentials”.',
    failed: 'That did not work.',
    at: (entry, problem) => `${entry}: ${problem}`,
    leftAs: (problem, name) => `${problem} It is now named "${name}".`
  },
  router: {
    invalidInput: (channel, issue) => `Invalid input for ${channel}: ${issue}`,
    tooManyArguments: 'more than one argument',
    expected: (path, expected) => `${path ?? 'input'}: expected ${expected}`,
    unknownSender: (channel) => `Unknown sender for ${channel}.`,
    refusedClient: (channel, kind) => `${channel} is not available to a ${kind} connection.`,
    unknownChannel: (channel) => `No handler for ${channel}.`,
    connectionClosed: 'The connection to the core is closed.',
    messageFailed: 'That did not work. The log has details.'
  }
}
