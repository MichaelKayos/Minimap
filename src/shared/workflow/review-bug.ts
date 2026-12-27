import * as v from 'valibot'
import { frontmatterField, scalar, setField, splitMarkdown, ticketLocation } from './markdown'
import type { Ticket } from './model'
import type { ReviewNote } from './review-notes'
import { relativePath } from './paths'

const value = (limit: number) => v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(limit))
const source = {
  requestId: v.pipe(v.string(), v.uuid()),
  path: value(4096),
  pointId: value(8192),
  revision: value(4096),
  pointTitle: value(4096),
  anchorKey: value(4096)
}
const originSchema = v.object({ ...source, assets: v.array(v.pipe(v.string(), v.regex(/^assets\/[\w.-]+$/))) })
export const bugRequest = v.object({
  ...source,
  hash: value(128),
  title: value(200),
  actual: value(5000),
  expected: v.pipe(v.string(), v.maxLength(50000)),
  steps: v.pipe(v.string(), v.maxLength(5000))
})
export const bugReply = v.union([
  v.object({ path: v.string() }),
  v.object({ reason: v.picklist(['changed', 'failed', 'invalid', 'asset']) })
])
export type BugRequest = v.InferOutput<typeof bugRequest>
export type BugOrigin = v.InferOutput<typeof originSchema>
export interface ReviewBug {
  ticket: Ticket
  origin: BugOrigin
}

export function bugMarkdown(markdown: string, origin: BugOrigin) {
  return setField(markdown, 'review_origin', JSON.stringify(origin), { quoted: true })
}

function originOf(ticket: Ticket) {
  if (ticket.type !== 'bug') return
  const value = frontmatterField(splitMarkdown(ticket.markdown).frontmatter, 'review_origin')
  if (!value) return
  try {
    const parsed = v.safeParse(originSchema, JSON.parse(scalar(value)))
    if (!parsed.success) return
    const { path } = parsed.output
    if (!ticketLocation(path) || relativePath(path) !== path || path === ticket.path) return
    if (path.slice(0, path.lastIndexOf('/')) !== ticket.path.slice(0, ticket.path.lastIndexOf('/'))) return
    return parsed.output
  } catch {
    return
  }
}

/** Der Rückverweis liegt am Bug. Eine zurückgenommene Beanstandung ändert ihn nicht. */
export function reviewBugs(tickets: readonly Ticket[], sourcePath?: string): ReviewBug[] {
  return tickets.flatMap((ticket) => {
    const origin = originOf(ticket)
    return origin && (!sourcePath || origin.path === sourcePath) ? [{ ticket, origin }] : []
  })
}
export function bugSelected({ origin }: ReviewBug, notes: readonly ReviewNote[]) {
  return notes.some(
    (note) =>
      note.kind === 'objection' &&
      note.status !== 'done' &&
      note.revision === origin.revision &&
      'key' in note.anchor &&
      note.anchor.key === origin.anchorKey
  )
}
