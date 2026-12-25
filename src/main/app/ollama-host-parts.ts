/**
 * Ollama im Zusammenbau (ollama-integration/05, 09, 10, 11, agent-inbox/61): als Chat und für Aufträge der Inbox, mit Minimaps eigenen Werkzeugen und den
 * selbst eingetragenen MCP-Servern. Aus `host-parts.ts` gelöst, damit dort nur die Wahl der Adapter steht.
 */
import { ollamaOn } from '../adapters/ollama'
import { mcpClients } from '../adapters/mcp-client'
import { hooksFoldersOn } from '../adapters/git-cli/hooks-folders'
import { realFolder } from '../adapters/node-files/real-folder'
import { environmentFiles } from '../adapters/node-files/text-files'
import { inboxProgram } from '../adapters/inbox-program'
import { ripgrepFolderSearch } from '../adapters/ripgrep/folder-search'
import { ripgrepTextSearch } from '../adapters/ripgrep/text-search'
import { createToolRegistry, minimapTools, ownTools, turnTools, type ForeignServers } from '../local-agent'
import type { Disposable } from '../ports/disposable'
import type { HostPlatform } from '../ports/host-platform'
import type { LocalToolSources, ToolRun } from '../ports/local-tools'
import { childEntry, ROOT_ENTRY, type AbsolutePath, type SessionId } from '../../shared/brands'
import type { PromptTextOf } from '../../shared/prompts/text-of'
import { ollamaSettings } from '../settings'

/**
 * Das Ende der Schleife von Ollama mit der App: erst die Gespräche (ein Lauf endet, sein Werkzeug läuft zu Ende), dann
 * die MCP-Server, die ihre Werkzeuge noch brauchten (ollama-integration/11).
 */
export function localAgentEnd(
  ollama: { dispose(): Promise<void> },
  foreign: Pick<ForeignServers, 'dispose'>
): Disposable {
  return { dispose: () => void ollama.dispose().then(async () => foreign.dispose()) }
}

/**
 * Der MCP-Client der eigenen Server (ollama-integration/11): Unter macOS und Linux bekommen sie je Start den PATH der
 * Login-Shell, denn eine aus dem Finder gestartete App kennt nur den des Systems. Unter Windows stimmt der des Prozesses.
 */
export function mcpClientsOn(platform: Pick<HostPlatform, 'id' | 'shellVariables'>) {
  if (platform.id === 'win32') return mcpClients({})
  return mcpClients({ loginPath: () => platform.shellVariables(['PATH']).then((found) => found.PATH) })
}

/** Ollama als Chat (G1, ADR 0029) und für die Inbox (agent-inbox/61); Port und `num_ctx` je Modell aus den Einstellungen (ollama-integration/09). */
export function ollamaParts(
  platform: Pick<HostPlatform, 'id' | 'runGit'>,
  appFiles: { file(...parts: string[]): string } | undefined,
  settings: Parameters<typeof ollamaSettings>[0] | undefined,
  localTools: (() => LocalToolSources) | undefined,
  foreign: ForeignServers,
  /** Die Prompttexte in der Sprache der App (cli-aufrufe/21); fehlt, gelten die englischen Vorgaben. */
  promptText?: PromptTextOf
) {
  const stored = settings && ollamaSettings(settings)
  const chat = appFiles && {
    ...ollamaChatParts(appFiles, localTools, foreign),
    turns: ollamaTurnParts(platform, appFiles),
    contextLength: stored?.contextLength,
    promptText
  }
  return ollamaOn(platform.id, stored?.port, chat)
}

/**
 * Kontextdateien, `AGENTS.md` und die Werkzeuge der Schleife von Ollama: die eigenen (ollama-integration/05, /06),
 * Minimaps eigene MCP-Werkzeuge, die die Session gerade darf (ollama-integration/10, G12, G28), und zuletzt die
 * selbst eingetragener MCP-Server (ollama-integration/11); deren Server enden mit der Session (`ended`).
 */
function ollamaChatParts(
  appFiles: { file(...parts: string[]): string },
  localTools: (() => LocalToolSources) | undefined,
  foreign: ForeignServers
) {
  const own = ownTools({ files: environmentFiles, search: ripgrepTextSearch })
  const tools = async (run: ToolRun) =>
    createToolRegistry([...own, ...(await minimapTools(localTools?.() ?? {}, run)), ...(await foreign.tools(run))])
  const ended = (sessionId: SessionId) => void foreign.end(sessionId)
  return { folder: appFiles.file('ollama'), files: environmentFiles, tools, ended }
}

/** Ob ein Gespräch der Inbox noch da ist; fehlt schon das Projekt (ein Laufwerk ist weg), bleibt der Verlauf. */
async function conversationExists(cwd: AbsolutePath, threadId: string): Promise<boolean> {
  const chats = childEntry(ROOT_ENTRY, '.minimap', 'chats')
  const chat = childEntry(chats, threadId)
  if (!chat || (await environmentFiles.kind(cwd, chats)) !== 'folder') return true
  const found = await environmentFiles.kind(cwd, chat)
  return typeof found === 'string' || found.reason !== 'missing'
}

/** Die Agenten-Turns: nur Ordner und Inbox, nie die selbst eingetragenen MCP-Server, denn die fragen bei jedem Aufruf. */
function ollamaTurnParts(
  platform: Pick<HostPlatform, 'id' | 'runGit'>,
  appFiles: { file(...parts: string[]): string }
) {
  const tools = turnTools({
    files: environmentFiles,
    search: ripgrepFolderSearch,
    realFolder,
    hooksFolders: hooksFoldersOn(platform),
    clients: mcpClients({}),
    inboxProgram: () => inboxProgram(platform.id)
  })
  return { folder: appFiles.file('ollama-turns'), conversation: conversationExists, tools }
}
