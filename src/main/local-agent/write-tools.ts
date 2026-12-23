/**
 * Die schreibenden eigenen Werkzeuge (G14, G16): `edit_file` und `write_file`. Beide brauchen eine Freigabe: Der
 * Aufruf liest und rechnet nur und gibt den Diff als Vorschau; erst `apply` schreibt, über `update` des
 * Datei-Ports (temporäre Datei und Umbenennen, nie halb) und gegen den Stand der Vorschau. Hat sich die Datei
 * dazwischen geändert, kommt `changed` (bei `write_file` `exists`), und nichts wird geschrieben.
 */
import type { EnvironmentFiles } from '../ports/environment-files'
import { EDIT_MAX_BYTES, ownTool, readEntry, said } from './own-tool'
import { entryOf, parentEntry } from './paths'
import { refusedStep, type LocalTool } from './registry'
import { approvalDiff, replaceOnce } from './text'

export const editFileTool = (files: EnvironmentFiles): LocalTool =>
  ownTool('edit_file', 'required', async ({ path, old, new: replacement }, context) => {
    const { folder } = context
    const read = await readEntry(files, folder, path)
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
    const entry = entryOf(folder, path, false)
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
