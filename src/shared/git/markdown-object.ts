import * as v from 'valibot'
import { PREVIEW_TEXT_BYTES } from '../explorer'
import { markdownPath } from '../markdown-draft'

export const markdownHead = v.union([
  v.object({ path: markdownPath, revision: v.string(), text: v.pipe(v.string(), v.maxLength(PREVIEW_TEXT_BYTES)) }),
  v.object({ reason: v.picklist(['noRepository', 'noGit', 'untracked', 'tooLarge', 'notText', 'unavailable']) })
])
export type MarkdownHead = v.InferOutput<typeof markdownHead>

/** Nur eine reguläre Datei am exakt angeforderten Pfad. Git nennt die Länge in Bytes. */
export function markdownObject(
  output: string,
  path: string
): { id: string; size: number } | { reason: 'untracked' | 'unavailable' | 'tooLarge' } {
  if (!output) return { reason: 'untracked' } as const
  const match = /^100(?:644|755) blob ([a-f0-9]{40}(?:[a-f0-9]{24})?) +(\d+)\t([^\0]+)\0$/.exec(output)
  if (!match || match[3] !== path) return { reason: 'unavailable' } as const
  const size = Number(match[2])
  if (size > PREVIEW_TEXT_BYTES) return { reason: 'tooLarge' } as const
  return { id: match[1]!, size }
}
