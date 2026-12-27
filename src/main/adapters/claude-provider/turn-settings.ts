import { inboxProgram } from '../inbox-program'
import { lstat, open, readFile } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import {
  safeParse,
  array,
  object,
  optional,
  pipe,
  string,
  maxLength,
  union,
  literal,
  boolean,
  strictObject
} from 'valibot'
import { parsedJson } from '../../../shared/workflow/repo-config'
import type { HostPlatform } from '../../ports/host-platform'
import type { ClaudeDefaults } from '../../../shared/new-session'
import { savedBackgroundOptions, type BackgroundJob, type SavedOptions } from './background-options'
import type { HooksFolders } from '../../ports/local-tools'
import { hooksFoldersOn } from '../git-cli/hooks-folders'

const rules = optional(array(pipe(string(), maxLength(2048))))
const userPolicy = object({
  // Eine aktive Sandbox darf durch das Auslassen der übrigen Einstellungen nicht entfallen.
  sandbox: optional(object({ enabled: literal(false) })),
  permissions: optional(
    object({
      allow: rules,
      ask: rules,
      deny: rules,
      blockReadsOutsideWorkingDirectories: optional(boolean()),
      blockWritesOutsideWorkingDirectories: optional(boolean())
    })
  )
})

type Places = Pick<HostPlatform, 'claudeDir' | 'managedSettingsDir'> &
  Partial<Pick<HostPlatform, 'shellVariables' | 'id' | 'runGit'>>

/** Was in `folder` nach den Einstellungen von Claude Code gilt (`SessionPreferences.claudeDefaults`). */
export type ClaudeDefaultsOf = (
  folder: string,
  variables: { CLAUDE_CONFIG_DIR: string }
) => Promise<Pick<ClaudeDefaults, 'permissionMode'>>

export interface ClaudeTurnSettings {
  available(): Promise<boolean>
  /** Das mitgelieferte Programm für verwaltete MCP-Werkzeuge eines Zugs (`managedMcp`, heute das der Inbox). */
  managedMcpCommand?(): Promise<string | undefined>
  permissions(): Promise<object | undefined>
  /** Ob sich die Hintergrund-Session mit ihren gespeicherten Startoptionen fortsetzen ließe (agent-inbox/62). */
  savedBackgroundOptions?(job: BackgroundJob, defaults?: ClaudeDefaultsOf): Promise<SavedOptions>
  /** Die Ordner aus `core.hooksPath` im Arbeitsordner; dort schreibt kein Turn mit `workspace`. */
  hooksFolders?: HooksFolders
}

async function absent(file: string): Promise<boolean> {
  try {
    await lstat(file)
    return false
  } catch (error) {
    return safeParse(object({ code: union([literal('ENOENT'), literal('ENOTDIR')]) }), error).success
  }
}

const emptyPolicy = strictObject({})

async function noRemotePolicy(file: string): Promise<boolean> {
  if (await absent(file)) return true
  try {
    if (!(await lstat(file)).isFile()) return false
    const handle = await open(file, 'r')
    try {
      // Claude legt den Cache auch ohne Richtlinie als leeres JSON-Objekt an.
      const buffer = Buffer.alloc(256)
      const { bytesRead } = await handle.read(buffer)
      return (
        bytesRead < buffer.length && safeParse(emptyPolicy, parsedJson(buffer.toString('utf8', 0, bytesRead))).success
      )
    } finally {
      await handle.close()
    }
  } catch {
    return false
  }
}

/** Verwaltete Einstellungen können Hooks, Anmeldedaten oder Freigaberegeln erzwingen. */
export function claudeTurnSettings(platform: Places): ClaudeTurnSettings {
  async function configDir(): Promise<string | undefined> {
    const shell = await platform.shellVariables?.(['CLAUDE_CONFIG_DIR'])
    const folder = shell?.CLAUDE_CONFIG_DIR ?? platform.claudeDir()
    return isAbsolute(folder) ? folder : undefined
  }

  return {
    ...(platform.runGit && { hooksFolders: hooksFoldersOn({ runGit: platform.runGit }) }),
    managedMcpCommand: () => inboxProgram(platform.id),
    async savedBackgroundOptions(job, defaults) {
      const folder = await configDir()
      if (folder === undefined) return { reason: 'session-options-unreadable' }
      const defaultMode = async () => (await defaults?.(job.cwd, { CLAUDE_CONFIG_DIR: folder }))?.permissionMode
      return savedBackgroundOptions(folder, job, defaultMode)
    },
    async available() {
      const user = await configDir()
      if (!user) return false
      const managed = platform.managedSettingsDir()
      const checks = await Promise.all([
        ...['managed-settings.json', 'managed-settings.d', 'managed-mcp.json'].map((name) =>
          absent(join(managed, name))
        ),
        noRemotePolicy(join(user, 'remote-settings.json'))
      ])
      return checks.every(Boolean)
    },
    async permissions() {
      const user = await configDir()
      if (!user) return undefined
      const file = join(user, 'settings.json')
      if (await absent(file)) return {}
      try {
        const info = await lstat(file)
        if (!info.isFile() || info.size > 2 * 1024 * 1024) return undefined
        return permissionRules(await readFile(file, 'utf8'))
      } catch {
        return undefined
      }
    }
  }
}

// Nur Freigaberegeln verlassen den Leser. Kein env, keine Helper und keine Anmelde-Dateien.
function permissionRules(text: string): object | undefined {
  const policy = safeParse(userPolicy, parsedJson(text))
  if (!policy.success) return undefined
  const permissions = policy.output.permissions ?? {}
  const all = [...(permissions.allow ?? []), ...(permissions.ask ?? []), ...(permissions.deny ?? [])]
  // Ein Pfad mit einem Schrägstrich beginnt je nach Einstellungsquelle in einem anderen Ordner.
  if (permissions.allow?.includes('*') || all.some((rule) => /\(\s*\/(?!\/)/.test(rule))) return undefined
  return permissions
}
