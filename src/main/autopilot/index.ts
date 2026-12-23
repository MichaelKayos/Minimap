/** Einstieg von src/main/autopilot: nur, was andere Ordner brauchen (architecture/108). */
export { createUnattendedStart, type UnattendedStart } from './unattended-start'
export type { UnattendedStartDependencies } from './start-ticket'
export { cleanupOwned } from './cleanup'
export { ownedWorktrees } from './owned-worktrees'
export { createAutopilot, type Autopilot } from './watcher'
export { automaticLimit, readOptions, writeOptions } from './pr-options'
export { decidingSessions } from './deciding-sessions'
