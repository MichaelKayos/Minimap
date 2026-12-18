/**
 * Der Werkzeugsatz „extensions“ beim ersten Start einer Session (erweiterungen/17, Q35): nur für eine Session, die
 * eine Erweiterung baut (`extension`, aus der Vorlage „Neue Erweiterung“ oder nach Freigabe des Nutzers), nie
 * zusammen mit dem Studio. Jede andere Session bekommt keine Datei für `--mcp-config`.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { ExtensionToolsStart } from '../../shared/extension-tools/tools'
import type { StartInput } from '../ports/claude-cli'

export async function extensionToolsFor(
  tools: ExtensionToolsStart | undefined,
  environment: AbsolutePath,
  input: Pick<StartInput, 'studio' | 'extension'>
): Promise<string | undefined> {
  if (input.studio || !input.extension || !tools) return undefined
  return (await tools.start(environment, input.extension))?.config
}
