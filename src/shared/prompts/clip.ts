/**
 * Kürzen der Prompts (cli-aufrufe/14, ADR 0046): immer an Codepunkt-Grenzen, nie mitten in einem Ersatzpaar oder
 * einer UTF-8-Folge, immer Kopf und Ende mit der sichtbaren Marke `[…]` dazwischen. Vorbild ist `managed-context.ts`
 * der Inbox: Das Ende trägt bei Übergaben den nächsten Schritt, darum bleibt ein Viertel für das Ende.
 *
 * Grenzen gelten je Weg in UTF-16-Einheiten (`chars`, wie `MAX_PROMPT` und `.length`) oder in UTF-8-Bytes (`bytes`).
 * Kein `Buffer`: Der Renderer nutzt das Modul auch.
 */
export type PromptUnit = 'chars' | 'bytes'

export const CLIP_MARK = '\n[…]\n'

/** Größe eines Codepunkts; eine einzelne Hälfte eines Ersatzpaars kodiert UTF-8 als U+FFFD mit drei Bytes. */
function sizeOf(point: string, unit: PromptUnit): number {
  if (unit === 'chars') return point.length
  const code = point.codePointAt(0)!
  if (code < 0x80) return 1
  if (code < 0x800) return 2
  return code < 0x10000 ? 3 : 4
}

export function measure(text: string, unit: PromptUnit): number {
  if (unit === 'chars') return text.length
  let size = 0
  for (const point of text) size += sizeOf(point, unit)
  return size
}

/** Die ersten Codepunkte, die in `budget` passen. */
function head(points: readonly string[], budget: number, unit: PromptUnit): string {
  let used = 0
  let end = 0
  while (end < points.length && used + sizeOf(points[end]!, unit) <= budget) used += sizeOf(points[end++]!, unit)
  return points.slice(0, end).join('')
}

/** Die letzten Codepunkte, die in `budget` passen. */
function tail(points: readonly string[], budget: number, unit: PromptUnit): string {
  let used = 0
  let start = points.length
  while (start > 0 && used + sizeOf(points[start - 1]!, unit) <= budget) used += sizeOf(points[--start]!, unit)
  return points.slice(start).join('')
}

/**
 * `text`, wenn er in `limit` passt; sonst Kopf, Marke und Ende, zusammen höchstens `limit`. Ist die Grenze so klein,
 * dass neben der Marke kaum etwas bliebe, nur der Kopf.
 */
export function clip(text: string, limit: number, unit: PromptUnit): string {
  if (measure(text, unit) <= limit) return text
  const points = Array.from(text)
  const mark = measure(CLIP_MARK, unit)
  if (limit < mark + 2) return head(points, Math.max(0, limit), unit)
  const room = limit - mark
  const end = tail(points, Math.floor(room / 4), unit)
  const start = head(points, room - measure(end, unit), unit)
  return start + CLIP_MARK + end
}
