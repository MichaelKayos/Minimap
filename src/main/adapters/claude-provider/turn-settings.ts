import { lstat, readFile } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import { safeParse, array, object, optional, pipe, string, maxLength, union, literal, boolean } from 'valibot'
import { parsedJson } from '../../../shared/workflow/repo-config'
import type { HostPlatform } from '../../ports/host-platform'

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

type Places = Pick<HostPlatform, 'claudeDir' | 'managedSettingsDir'> & Partial<Pick<HostPlatform, 'shellVariables'>>

export interface ClaudeTurnSettings {
  available(): Promise<boolean>
  permissions(): Promise<object | undefined>
}

async function absent(file: string): Promise<boolean> {
  try {
    await lstat(file)
    return false
  } catch (error) {
    return safeParse(object({ code: union([literal('ENOENT'), literal('ENOTDIR')]) }), error).success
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
    async available() {
      const user = await configDir()
      if (!user) return false
      const managed = platform.managedSettingsDir()
      const checks = await Promise.all([
        ...['managed-settings.json', 'managed-settings.d', 'managed-mcp.json'].map((name) =>
          absent(join(managed, name))
        ),
        absent(join(user, 'remote-settings.json'))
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
