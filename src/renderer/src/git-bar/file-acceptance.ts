import type { ReviewPosition } from '../../../shared/git/file-review'
import type { Ticket } from '../../../shared/workflow/model'
import type { ReviewFile } from './review-files'

type FileId = Pick<ReviewFile, 'path' | 'source'>
export const fileKey = (file: FileId) => file.source + ':' + file.path
export type FileStatus = 'open' | 'changed' | 'accepted'

/** Eine Datei erscheint genau einmal, bei der ersten Anforderung mit explizitem Pfad. */
export function criterionIndex(ticket: Ticket, file: ReviewFile) {
  return ticket.criteria.findIndex((item) => {
    const references = [item.label, ...(item.evidence ?? []).map((e) => e.text)].join(' ')
    return [file.path, file.from].some((path) => path && references.split(/[\s`"'(),;:<>[\]]+/).includes(path))
  })
}

export function matches(
  files: ReviewFile[],
  options: Pick<ReviewPosition, 'query' | 'filter' | 'group'>,
  status: (file: ReviewFile) => FileStatus,
  group: (file: ReviewFile) => number
) {
  const query = options.query.trim().toLowerCase()
  const found = files.filter((file) => {
    if (options.filter === 'open' && status(file) === 'accepted') return false
    if (options.filter === 'changed' && status(file) !== 'changed') return false
    return [file.path, file.from].some((name) => name?.toLowerCase().includes(query))
  })
  if (options.group === 'criterion') found.sort((a, b) => group(a) - group(b))
  return found
}

/** Auch wenn die Akzeptanz die aktuelle Zeile aus dem Filter nimmt, bleibt ihre Stelle maßgeblich. */
export function nextOpen(
  order: ReviewFile[],
  current: ReviewFile,
  status: (file: ReviewFile) => FileStatus,
  visible: ReviewFile[]
) {
  const at = order.indexOf(current)
  const allowed = new Set(visible)
  for (let step = 1; step <= order.length; step++) {
    const file = order[(at + step) % order.length]!
    if (file !== current && allowed.has(file) && status(file) !== 'accepted') return file
  }
  return undefined
}
