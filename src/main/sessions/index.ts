/** Einstieg von src/main/sessions: nur, was andere Ordner brauchen (architecture/108). */
export { sessionActions } from './actions'
export { archiveSession, type ArchiveDependencies } from './archive'
export { forgetChoices, rememberChoices, startChoices, toChoices } from './new-session-choices'
export {
  startNewSession,
  provisionChatWorktree,
  type NewSessionDependencies,
  type RunInTerminal,
  type StartInput
} from './new-session'
export { sessionToolsWaker, wakeSessionTools, type SessionToolsRegister } from './start-tools'
export { resumeSession, resumeWithPrompt, type ResumeDependencies } from './resume'
export { historyInEnvironment } from './session-history'
export { sessionHandover } from './session-handover'
export { endNative } from './end-native'
export { chosenAccess, ownerOptions } from './native-store'
export { startNative } from './start-native'
export { archiveTree, inheritedTalks, knownTalks, originsOf, type KnownTalk } from './native-branches'
export { provisionShown, type ChatWorktreeParts } from './chat-worktree'
export { createSessions, type Sessions } from './sessions'
export type { SessionEventSource } from './session-events'
export { createHandoffs, type LaunchHandoff } from './native-handoff'
export { createNativeSessions, type NativeSessions } from './native-sessions'
export { fileEvidence } from './native-review'
export { prune, retentionPlan } from './log-retention'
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
export { lookupSession, nativeHistory, terminalHistory } from './catalog-lookup'
export { createSessionRegister, type SessionRegister } from './session-register'
export { commitTurns } from './harness-commit'
export { isolatedAssistants } from './harness-review'
export { singleRun } from './single-run'
