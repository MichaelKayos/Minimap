/**
 * Die schreibenden Befehle des Ports `GitCli` (ADR 0022) für `fakeGitCli`:
 * Jeder Name genau einmal; fehlt einer, scheitert das Übersetzen.
 */
import type { GitWriteCommands } from '../../src/main/ports/git-write'

export const WRITE_COMMANDS = {
  interactiveRebase: true,
  applySelection: true,
  editRevision: true,
  stage: true,
  unstage: true,
  switchBranch: true,
  createBranch: true,
  trackBranch: true,
  deleteLocalBranch: true,
  restoreFiles: true,
  stashPush: true,
  stashApply: true,
  stashDrop: true,
  abortOperation: true,
  continueOperation: true
} satisfies Record<keyof GitWriteCommands, true>
