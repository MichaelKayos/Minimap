import * as v from 'valibot'
import type { ChangeFile } from './native-changes'
import { maskText } from '../util/mask-secrets'
import { identifier, sequence } from './native-values'

export const diffLimit = 64000
export const diffPreview = v.object({
  path: v.string(),
  verified: v.boolean(),
  sequence: v.nullable(sequence),
  patch: v.pipe(v.string(), v.maxLength(diffLimit)),
  clipped: v.boolean(),
  added: sequence,
  removed: sequence
})
export const savedDiff = v.strictObject({
  commandId: identifier,
  files: v.pipe(
    v.array(v.strictObject({ ...diffPreview.entries, verified: v.literal(true), sequence })),
    v.maxLength(64),
    v.check((files) => files.reduce((size, file) => size + file.patch.length, 0) <= diffLimit)
  )
})
export type SavedDiff = v.InferOutput<typeof savedDiff>
/** Nur geänderte Zeilen, keine vollständigen Prüfstände, Versionen oder Schreibaktionen. */
export function previewDiff(file: ChangeFile, remaining: number) {
  const verified = file.origin === 'agent'
  const hunks = verified ? file.hunks : []
  const patch = maskText(
    hunks
      .map((h) =>
        ['@@ ' + h.start + ' @@', ...h.removed.map((line) => '- ' + line), ...h.added.map((line) => '+ ' + line)].join(
          '\n'
        )
      )
      .join('\n')
  )
  return {
    path: maskText(file.entry),
    verified,
    sequence: file.sequence,
    patch: patch.slice(0, remaining),
    clipped: patch.length > remaining,
    added: hunks.reduce((n, h) => n + h.added.length, 0),
    removed: hunks.reduce((n, h) => n + h.removed.length, 0)
  }
}
