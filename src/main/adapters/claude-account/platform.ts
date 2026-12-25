import { CONFIG_FOLDER_VARIABLE } from '../../../shared/cli-calls/config-folder'
import type { HostPlatform } from '../../ports/host-platform'

/**
 * Die Plattform, wie ein weiteres Konto sie sieht (mehrere-konten/04): Wer Dateien von Claude Code liest, bekommt den
 * Ordner des Kontos, auch wenn die Shell ein eigenes `CLAUDE_CONFIG_DIR` setzt. Die Umgebung der Prozesse ändert sie
 * nicht; dort nennt `accountCalls` der Vorbereitung den Ordner.
 */
export function accountPlatform(platform: HostPlatform, folder: string): HostPlatform {
  return {
    ...platform,
    claudeDir: () => folder,
    async shellVariables(names) {
      const found = await platform.shellVariables(names)
      return names.some((name) => name === CONFIG_FOLDER_VARIABLE)
        ? { ...found, [CONFIG_FOLDER_VARIABLE]: folder }
        : found
    }
  }
}
