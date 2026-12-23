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
export { sessionToolsWaker, wakeSessionTools, type SessionToolsRegister } from './start-tools'
export { resumeSession, type ResumeDependencies } from './resume'
export { historyInEnvironment } from './session-history'
export { createSessions, type Sessions } from './sessions'
export type { SessionEventSource } from './session-events'
export { createHandoffs, type LaunchHandoff } from './native-handoff'
export { createNativeSessions, type NativeSessions } from './native-sessions'
// Mithören der technischen Ereignisse (M15, Ticket 62).
export type { NativeObserver } from './native-observer'
export { createNativeAutomations, type NativeAutomations } from './native-automations'
export { createNativeTeam } from './native-team'
export { createNativeMail } from './native-mail'
export { migrationPlan } from './migration-plan'

export { verifyPreview } from './native-verification'
export { lendWriter } from './background-writer'
export { readBranchAndBase } from './branch-and-base'
export { readTemplateExample } from './template-example'
