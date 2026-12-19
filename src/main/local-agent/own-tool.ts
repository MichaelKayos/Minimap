/**
 * Bausteine der eigenen Werkzeuge: ein Werkzeug aus Name und Ablauf (Beschreibung und Schema aus
 * `shared/local-agent/tools.ts`), und eine Textdatei des Arbeitsordners lesen.
 */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import {
  ownToolDescriptions,
  ownToolInputs,
  type OwnToolInput,
  type OwnToolName,
  type ToolApproval,
  type ToolReason
} from '../../shared/local-agent/tools'
import type { EnvironmentFiles, TextVersion } from '../ports/environment-files'
import { entryOf } from './paths'
import { defineTool, type LocalTool, type ToolContext, type ToolStep } from './registry'

/** Ein eigenes Werkzeug (Quelle `own`) mit Beschreibung und Eingabe aus der Tabelle. */
export function ownTool<N extends OwnToolName>(
  name: N,
  approval: ToolApproval,
  run: (input: OwnToolInput<N>, context: ToolContext) => Promise<ToolStep>
): LocalTool {
  return defineTool<OwnToolInput<N>>({
    name,
    description: ownToolDescriptions[name],
    input: ownToolInputs[name],
    source: 'own',
    approval,
    run
  })
}

/** Die Textdatei `path` des Arbeitsordners mit ihrem Eintrag, oder warum nicht. */
export async function readEntry(
  files: EnvironmentFiles,
  folder: AbsolutePath,
  path: string
): Promise<(TextVersion & { entry: EntryPath }) | Refused<ToolReason>> {
  const entry = entryOf(folder, path, false)
  if (typeof entry !== 'string') return entry
  const read = await files.readText(folder, entry)
  return 'reason' in read ? read : { ...read, entry }
}
