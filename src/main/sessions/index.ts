/** Einstieg von src/main/sessions: nur, was andere Ordner brauchen (architecture/108). */
export { sessionActions } from './actions'
export { archiveSession, type ArchiveDependencies } from './archive'
export { forgetChoices, rememberChoices, startChoices, toChoices } from './new-session-choices'
export {
  provisionChatWorktree,
  startNewSession,
  type NewSessionDependencies,
  type RunInTerminal,
  type StartInput
} from './new-session'
export { resumeSession, type ResumeDependencies } from './resume'
export { historyInEnvironment } from './session-history'
export { createSessions, type Sessions } from './sessions'
export { createHandoffs, type LaunchHandoff } from './native-handoff'
export { createNativeSessions, type NativeSessions } from './native-sessions'
export { createNativeAutomations, type NativeAutomations } from './native-automations'
export { createNativeTeam } from './native-team'
export { createNativeMail } from './native-mail'
export { migrationPlan } from './migration-plan'

export { verifyPreview } from './native-verification'
export { lendWriter } from './background-writer'
