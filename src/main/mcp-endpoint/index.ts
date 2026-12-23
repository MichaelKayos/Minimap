/** Einstieg von src/main/mcp-endpoint: nur, was andere Ordner brauchen (architecture/108). */
export { createMcpEndpoint, type McpEndpoint, type McpEndpointParts } from './endpoint'
export {
  noEndpointVariables,
  withAgentEnvironment,
  withEnvironment,
  withPrintSessionTokens,
  withSessionTokens,
  type EndpointVariables,
  type SessionVariables
} from './environment'
export { mountWhileOn } from './switch'
export { createProjectSetup } from './project/setup'
