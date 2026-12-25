/** Einstieg von src/main/agent-api (agenten-zugriff/07, 14, architecture/108): nur, was andere Ordner brauchen. */
export { createAccessRegister, type AccessRegister, type PreGrantedAccess } from './access-register'
export { callerOfTokens, createCallerOf, minimapAgentCaller, operationsOfRun, tokensFromEnvironment } from './callers'
export { createClientTokens, type ClientTokenEntry, type ClientTokens } from './callers-client-tokens'
export { clientNameOf, holderNameOf } from './client-token-names'
export { environmentOfRun, placesOf, type RunPlaces } from './environment-of'
export { createAgentDoor, type DoorCallerOf } from './door'
export { createSessionTokens, sessionVariables, type LiveRun, type SessionTokens } from './callers-session-tokens'
export { createContributedOperations, type ContributedOperations, type OperationOffer } from './contributed-operations'
export {
  callerScope,
  createAgentApiGate,
  type AgentApiGate,
  type CallerOf,
  type OperationHandler,
  type OperationHandlers
} from './gate'
export { agentApiHandlers, type AgentApiHandlerParts } from './handlers'
export { minimapMcpServer } from './mcp-server'
export { createSessionServerFiles } from './session-server-files'
export { createWindowAccess, holderId, type WindowAccessService } from './access-window'
export { ownWindowGlance, type OwnGlance, type OwnGlanceReason } from './view/capture'
