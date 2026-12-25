import { realpathSync } from 'node:fs'
import { realpath } from 'node:fs/promises'
import { FIRST_ACCOUNT } from '../../shared/accounts/account'
import type { AppFiles } from '../host'
import type { CliCalls } from '../ports/agent-cli'
import type { ClaudeProcess } from '../ports/claude-cli'
import type { HostPlatform, PlatformId } from '../ports/host-platform'
import {
  noEndpointVariables,
  withAgentEnvironment,
  withPrintSessionTokens,
  type SessionVariables
} from '../mcp-endpoint'
import { accountPlatform } from '../adapters/claude-account'
import { nativeClaudeProvider } from '../adapters/claude-native'
import { nodeClientTokenFile } from '../adapters/app-data/client-token-file'
import { serverCommand, toolConfigFiles } from '../adapters/studio-tool/host'
import { agentDoorHost, agentDoorOptions } from '../adapters/agent-api-door/host'
import { electronWindowCapture } from '../adapters/electron/window-capture'
import { AGENT_DOOR_FILE } from '../../shared/agent-api/door-frames'
import type { AppParts, ClaudeTurnParts } from './app-parts'
import { tokensWithServer } from './session-servers'
import { claudeAgentCli } from '../adapters/platform/agent-cli'
import { createCliCalls, type ReadBranches } from '../cli-calls'

/** Die Plattform mit Token je Session für `claude -p`, wenn der Zusammenbau Tokens vergibt (agenten-zugriff/15). */
function withSessionTokensOf<P extends Pick<ClaudeProcess, 'printClaude'>>(platform: P, tokens?: SessionVariables): P {
  return tokens ? withPrintSessionTokens(platform, tokens) : platform
}

function canonicalPathNow(path: string): string | undefined {
  try {
    return realpathSync.native(path)
  } catch {
    return undefined
  }
}

/** Die Teile der Agenten-API auf dem echten System (agenten-zugriff/07, 11, 15): Tokens, Tür, Blick und Server. */
export function agentApiHostParts(
  system: PlatformId,
  mainEntry: string
): Pick<
  AppParts,
  | 'canonicalPath'
  | 'canonicalPathNow'
  | 'clientTokenFile'
  | 'agentDoorHost'
  | 'windowCapture'
  | 'agentApiServer'
  | 'sessionServerFiles'
> {
  return {
    canonicalPath: (path) => realpath(path).catch(() => undefined),
    canonicalPathNow,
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
      ),
    // Der Ordner heißt wie bei `minimap-interactions`: Deren Sessions nennen Pfade darin (agenten-zugriff/28).
    sessionServerFiles: (appFiles) => toolConfigFiles(appFiles.file('interactions-tool'))
  }
}

/** Die Plattform eines weiteren Kontos mit seinem Ordner; ohne Konto die der App. */
const placeOf = (platform: HostPlatform, account: ClaudeTurnParts['account']) =>
  account ? { ...accountPlatform(platform, account.folder), instanceId: account.id } : platform

/** Der Startdienst des Kontos (mehrere-konten/04); ohne Angabe der des ersten. */
const boundTo = (plain: CliCalls, accounts: ClaudeTurnParts['accounts'], account: ClaudeTurnParts['account']) =>
  accounts ? accounts.calls(plain, account ? account.id : FIRST_ACCOUNT.id) : plain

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
    const { sessionTokens, agentApi, promptText, stored, programs, accounts, account } = turns
    const printing = withSessionTokensOf(
      withAgentEnvironment(placeOf(platform, account), environment),
      sessionTokens && agentApi && tokensWithServer(sessionTokens, agentApi)
    )
    const plain = createCliCalls(claudeAgentCli(printing), stored, branches, programs)
    const calls = boundTo(plain, accounts, account)
    return nativeClaudeProvider(printing, undefined, files, owners, agentApi, calls, promptText)
  }
}
