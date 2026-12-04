import type { HostApp } from '../../session'
import type { FailuresMessages } from '../de/failures'

const hostApps: Record<HostApp, string> = {
  desktop: 'in the Claude desktop app',
  vscode: 'in VS Code'
}

export const failures: FailuresMessages = {
  common: {
    unknown: 'Unknown error.',
    details: 'Details',
    unexpectedId: (id) => `Unexpected ID: ${id}`,
    notInBackground: 'The session is not running in the background.',
    noEnvironment: 'This window shows no folder.',
    commandFailed: (command, exitCode) => `"${command}" failed (exit code ${exitCode}).`,
    exitCode: (exitCode) => `Exit code ${exitCode}.`,
    agentsNoList: '"claude agents --json" did not return a list.'
  },
  renameBlock: {
    notFree: 'Possible once the session is ready.',
    notAttached: 'Possible once the app is attached.',
    unknownLocation: 'The location of the session is not known yet.',
    inHostApp: (hostApp) => `Runs ${hostApps[hostApp]}, rename it there.`,
    inTerminal: 'Type /rename in the terminal.'
  },
  rename: {
    gone: 'The session no longer runs in this terminal. Try again.',
    changing: 'The session is being resumed or ended. Try again.',
    notReady:
      'The input of the session is not empty, or the terminal is showing something else. ' +
      'Clear the input in full screen or return to the session, then rename again. ' +
      'If both are already so, for example after emojis in the name: resize the window so that claude redraws.',
    notSent:
      'The command was not sent because the input does not show it as typed. ' +
      'Please check and clear the input in full screen.',
    unconfirmed: 'Could not see whether the command arrived. Please check in full screen.',
    runsNow: 'The session is running by now.',
    emptyName: 'The name must not be empty.',
    sessionGone: 'The session no longer exists in this folder.',
    renaming: 'The session is being renamed.'
  },
  newSession: {
    workspaceTrust: 'Claude Code asks for a confirmation for this folder.',
    bypassDisclaimer: 'Claude Code asks for a confirmation before it works without any prompts.',
    endedInTerminal: (command, exitCode) =>
      `"${command}" exited without a new session (exit code ${exitCode}).`,
    notAFolder: (folder) => `The start folder "${folder}" is not a folder in the environment.`,
    listFailed: (attachId) => `The session ${attachId} has started, but "claude agents --json" failed.`,
    notListed: (attachId) => `The session ${attachId} has started, but "claude agents --json" does not list it.`
  },
  resume: {
    noHistory: 'This session has no history in this folder.',
    folderMissing: (folder) => `The working folder "${folder}" is missing.`,
    inTerminal: 'The session is running in a terminal by now.',
    elsewhere: 'The session is running elsewhere by now.',
    newId: 'The session continues under a new ID by now.',
    listFailed: (attachId, error) =>
      `The session ${attachId} is running in the background, but "claude agents --json" failed (${error}). ` +
      'Could not check whether it is a copy.',
    notListed: (attachId) =>
      `The session ${attachId} is running in the background, but "claude agents --json" does not list it. ` +
      'Could not check whether it is a copy.',
    copy: (attachId, removed) =>
      'The session is already running, "claude" started a copy. ' +
      (removed ? 'The app ended and removed the copy.' : `The copy ${attachId} could not be removed.`)
  },
  claudeCheck: {
    notFound: 'The command "claude" was not found.',
    noList: (command) => `"${command}" does not return a list of sessions.`,
    noAttach: '"claude attach" is not supported.',
    couldNotRun: (command) => `Minimap could not run "${command}".`
  },
  stop: {
    detachIncomplete: 'The terminal connection could not be fully closed.'
  },
  terminal: {
    connectTimeout: 'Timed out while connecting the terminal.',
    openFailed: (error) => `Could not open: ${error}`,
    startFailed: (code) => `The terminal could not be started (code ${code}).`,
    connectionLost: 'The terminal connection was lost.'
  },
  platform: {
    claudeExeMissing: 'Neither claude.exe nor claude.cmd was found in the PATH or in the user folder.',
    claudeTimeout: 'Claude Code timed out.',
    claudeEnded: 'Claude Code ended early.',
    workerEnded: (code) => `The CLI worker thread ended (code ${code}).`,
    loginShellTimeout: 'The login shell timed out.',
    loginShellFailed: 'The login shell did not run the command.'
  },
  explorer: {
    outside: 'The target is missing or lies outside the folder.'
  },
  router: {
    invalidInput: (channel, issue) => `Invalid input for ${channel}: ${issue}`,
    tooManyArguments: 'more than one argument',
    expected: (path, expected) => `${path ?? 'input'}: expected ${expected}`,
    unknownSender: (channel) => `Unknown sender for ${channel}.`
  }
}
