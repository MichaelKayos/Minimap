import type { AppFiles } from '../host'
import type { ClaudeProcess } from '../ports/claude-cli'
import type { HostPlatform, PlatformId } from '../ports/host-platform'
import {
  noEndpointVariables,
  withAgentEnvironment,
  withPrintSessionTokens,
  type SessionVariables
} from '../mcp-endpoint'
import { nativeClaudeProvider } from '../adapters/claude-native'
import { nodeClientTokenFile } from '../adapters/app-data/client-token-file'
import { serverCommand } from '../adapters/studio-tool/host'
import { agentDoorHost, agentDoorOptions } from '../adapters/agent-api-door/host'
import { electronWindowCapture } from '../adapters/electron/window-capture'
import { AGENT_DOOR_FILE } from '../../shared/agent-api/door-frames'
import type { AppParts } from './app-parts'
import { tokensWithServer } from './session-servers'
import { claudeAgentCli } from '../adapters/platform/agent-cli'
import { createCliCalls, type ReadBranches } from '../cli-calls'

/** Die Plattform mit Token je Session für `claude -p`, wenn der Zusammenbau Tokens vergibt (agenten-zugriff/15). */
function withSessionTokensOf<P extends Pick<ClaudeProcess, 'printClaude'>>(platform: P, tokens?: SessionVariables): P {
  return tokens ? withPrintSessionTokens(platform, tokens) : platform
}

/** Die Teile der Agenten-API auf dem echten System (agenten-zugriff/07, 11, 15): Tokens, Tür, Blick und Server. */
export function agentApiHostParts(
  system: PlatformId,
  mainEntry: string
): Pick<AppParts, 'clientTokenFile' | 'agentDoorHost' | 'windowCapture' | 'agentApiServer'> {
  return {
    // Die Client-Tokens fremder Clients (agenten-zugriff/15): nur Hashes, unter den Nutzerdaten.
    clientTokenFile: (appFiles: AppFiles) => nodeClientTokenFile(appFiles.file('agent-api', 'clients.json')),
    agentDoorHost: (appFiles, id) => agentDoorHost(agentDoorOptions(appFiles.file(...AGENT_DOOR_FILE), id)),
    windowCapture: electronWindowCapture(),
    // Der Server `minimap` für eigene Sessions (agenten-zugriff/11): das Programm der App über stdio, eigenes Profil.
    agentApiServer: (appFiles) =>
      serverCommand(
        {
          folder: appFiles.file('agent-api', 'server'),
          packaged: appFiles.info().packaged,
          system,
          execPath: process.execPath,
          entry: mainEntry
        },
        { kind: 'minimap' }
      )
  }
}

/**
 * Claude nativ: Ein Turn mit dem Server `minimap` bekommt dazu sein Token je Session (agenten-zugriff/15), sonst keins.
 * Den Aufruf der Turns setzt der Startdienst zusammen (cli-aufrufe/02); er startet über dieselbe Plattform.
 * `branches`: Branch und Basis für Vorlagenvariablen in den Zusätzen (cli-aufrufe/35).
 */
export function nativeClaudeOn(
  platform: HostPlatform,
  files: Parameters<typeof nativeClaudeProvider>[2],
  branches?: ReadBranches
): NonNullable<AppParts['native']['claude']> {
  return (owners, environment = noEndpointVariables, turns = {}) => {
    const { interactions, sessionTokens, agentApi, safeMode, promptText, stored } = turns
    const printing = withSessionTokensOf(
      withAgentEnvironment(platform, environment),
      sessionTokens && agentApi && tokensWithServer(sessionTokens, agentApi)
    )
    const calls = createCliCalls(claudeAgentCli(printing), stored, branches)
    return nativeClaudeProvider(printing, undefined, files, owners, interactions, agentApi, safeMode, calls, promptText)
  }
}
