/**
 * Die schreibenden eigenen Werkzeuge (G14, G16): `edit_file` und `write_file`. Beide brauchen eine Freigabe: Der
 * Aufruf liest und rechnet nur und gibt den Diff als Vorschau; erst `apply` schreibt, über `update` des
 * Datei-Ports (temporäre Datei und Umbenennen, nie halb) und gegen den Stand der Vorschau. Hat sich die Datei
 * dazwischen geändert, kommt `changed` (bei `write_file` `exists`), und nichts wird geschrieben.
 */
import { toJsonSchema } from '@valibot/to-json-schema'
import * as v from 'valibot'
import { folderWriteDescriptions, folderWriteFileInput, ownToolInputs } from '../../shared/local-agent/tools'
import type { EnvironmentFiles } from '../ports/environment-files'
import { EDIT_MAX_BYTES, ownTool, readEntry, said } from './own-tool'
import { entryIn, parentEntry } from './paths'
import { isProtectedEntry } from './protected-entries'
import { refusedStep, resultStep, type LocalTool } from './registry'
import { approvalDiff, replaceOnce } from './text'

export const editFileTool = (files: EnvironmentFiles): LocalTool =>
  ownTool('edit_file', 'required', async ({ path, old, new: replacement }, context) => {
    const { folder } = context
    const read = await readEntry(files, context, path)
    if ('reason' in read) return refusedStep(read.reason)
    const { entry, text, version } = read
    const after = replaceOnce(text, old, replacement)
    if (typeof after !== 'string') return refusedStep(after.reason)
    return {
      kind: 'approval',
      preview: { entry, diff: approvalDiff(entry, text, after) },
      async apply() {
        const written = await files.update(folder, entry, () => after, {
          expect: { version },
          maxBytes: EDIT_MAX_BYTES
        })
        return 'reason' in written ? written : { text: said(context, 'ollama.result.edited', { path: entry }) }
      }
    }
  })

export const writeFileTool = (files: EnvironmentFiles): LocalTool =>
  ownTool('write_file', 'required', async ({ path, content }, context) => {
    const { folder } = context
    const entry = entryIn(context, path)
    if (typeof entry !== 'string') return refusedStep(entry.reason)
    const there = await files.kind(folder, entry, { follow: false })
    if (typeof there === 'string') return refusedStep('exists')
    if (there.reason !== 'missing') return refusedStep(there.reason)
    const parent = await files.kind(folder, parentEntry(entry))
    if (parent !== 'folder') return refusedStep(typeof parent === 'string' ? 'not-a-folder' : parent.reason)
    return {
      kind: 'approval',
      preview: { entry, diff: approvalDiff(entry, undefined, content) },
      async apply() {
        const written = await files.update(folder, entry, () => content, { expect: 'absent' })
        return 'reason' in written ? written : { text: said(context, 'ollama.result.created', { path: entry }) }
      }
    }
  })

const folderWriteFileSchema = toJsonSchema(folderWriteFileInput, { errorMode: 'ignore' })

/**
 * Die schreibenden Werkzeuge eines Agenten-Turns (agent-inbox/61): dieselben, aber ohne Rückfrage, denn das Profil hat
 * das Schreiben im Ordner schon erlaubt. Geschützte Einträge (`isProtectedEntry`) bleiben zu (`protected`),
 * auch in den Ordnern `hooks` aus `core.hooksPath`.
 */
export function folderWriteTools(files: EnvironmentFiles, hooks: readonly string[] = []): LocalTool[] {
  const straight = (name: 'edit_file' | 'write_file', tool: LocalTool): LocalTool => ({
    ...tool,
    source: 'own',
    approval: 'none',
    writes: true,
    description: folderWriteDescriptions[name],
    inputSchema: name === 'write_file' ? folderWriteFileSchema : tool.inputSchema,
    async call(input, context) {
      const read = v.safeParse(ownToolInputs[name], input)
      const { folder } = context
      const entry = read.success ? entryIn(context, read.output.path) : undefined
      if (typeof entry === 'string' && (await isProtectedEntry(files, folder, entry, hooks)))
        return refusedStep('protected')
      if (context.signal?.aborted) return refusedStep('aborted')
      if (name === 'write_file' && typeof entry === 'string' && entry.includes('/')) {
        // Wie bei anderen Agenten entsteht ein fehlender Ordner mit; der Port legt ihn nur drinnen an.
        const made = await files.makeFolder(folder, parentEntry(entry), { parents: true })
        if (typeof made !== 'string') return refusedStep(made.reason)
      }
      const step = await tool.call(input, context)
      if (step.kind === 'result') return step
      return context.signal?.aborted ? refusedStep('aborted') : resultStep(await step.apply())
    }
  })
  return [straight('edit_file', editFileTool(files)), straight('write_file', writeFileTool(files))]
}
