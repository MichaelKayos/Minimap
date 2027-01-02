/**
 * Die eine Worttabelle der Gründe der Agenten-API (agenten-zugriff/24), für die CLI und Einstellungen › MCP-Server:
 * die Wörter des Kerns aus dem Katalog (`agentReasons`), dazu die der Kern-Erweiterungen aus ihrem eigenen Katalog
 * (`reasonWords` in `definePlugin`).
 */
import type { Messages } from '../i18n'
import { corePlugins } from '../plugins'
import type { Plugin } from '../plugins/define'

export function reasonWords(
  messages: Messages,
  plugins: readonly Pick<Plugin, 'reasonWords'>[] = corePlugins
): Readonly<Record<string, string>> {
  const words: Record<string, string> = {}
  for (const plugin of plugins) Object.assign(words, plugin.reasonWords?.(messages))
  return Object.assign(words, messages.agentReasons)
}
