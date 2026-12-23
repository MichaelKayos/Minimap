/**
 * Bausteine der eigenen Werkzeuge: ein Werkzeug aus Name und Ablauf (Beschreibung und Schema aus
 * `shared/local-agent/tools.ts`), und eine Textdatei des Arbeitsordners lesen.
 */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import { catalogueTexts, fillPlaceholders } from '../../shared/prompts/text-of'
import type { PromptTextId } from '../../shared/prompts/texts/ids'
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

/**
 * Ein Hinweis des Katalogs (`ollama.result.*`, cli-aufrufe/42) in der Sprache des Aufrufs; die Werte gehen in einem
 * Durchgang hinein, ein `{{…}}` in einem Pfad bleibt stehen.
 */
export const said = (context: ToolContext, id: PromptTextId, values: Readonly<Record<string, string>> = {}): string =>
  fillPlaceholders((context.text ?? catalogueTexts('en'))(id), values)

/**
 * So groß darf eine Datei für `edit_file` sein: Bearbeiten braucht den ganzen Text, größer ist `too-large`.
 * `read_file` liest Ausschnitte und hat seine eigene Grenze (`readLines`).
 */
export const EDIT_MAX_BYTES = 10 * 1024 * 1024

/** Die Textdatei `path` des Arbeitsordners mit ihrem Eintrag, bis `EDIT_MAX_BYTES`, oder warum nicht. */
export async function readEntry(
  files: EnvironmentFiles,
  folder: AbsolutePath,
  path: string
): Promise<(TextVersion & { entry: EntryPath }) | Refused<ToolReason>> {
  const entry = entryOf(folder, path, false)
  if (typeof entry !== 'string') return entry
  const read = await files.readText(folder, entry, { maxBytes: EDIT_MAX_BYTES })
  return 'reason' in read ? read : { ...read, entry }
}
