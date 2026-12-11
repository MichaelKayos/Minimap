import { lstat, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { safeParse, array, object, optional, pipe, string, maxLength, union, literal } from 'valibot'
import { parsedJson } from '../../../shared/workflow/repo-config'
import type { HostPlatform } from '../../ports/host-platform'

const rules = optional(array(pipe(string(), maxLength(2048))))
const userPolicy = object({
  permissions: optional(object({ allow: rules, ask: rules, deny: rules }))
})

type Places = Pick<HostPlatform, 'claudeDir' | 'managedSettingsDir'>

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
  return {
    async available() {
      const managed = platform.managedSettingsDir()
      const checks = await Promise.all([
        ...['managed-settings.json', 'managed-settings.d', 'managed-mcp.json'].map((name) =>
          absent(join(managed, name))
        ),
        absent(join(platform.claudeDir(), 'remote-settings.json'))
      ])
      return checks.every(Boolean)
    },
    async permissions() {
      const file = join(platform.claudeDir(), 'settings.json')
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
