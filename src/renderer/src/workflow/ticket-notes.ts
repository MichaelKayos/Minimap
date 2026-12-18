import type { ReviewNote } from '../../../shared/workflow/review-notes'
import type { ReviewLine } from '../git-bar/review-files'
import { m } from '../composables/use-i18n'

type Anchor = ReviewNote['anchor']
export function anchorName(anchor: Anchor) {
  const words = m().workflow.ticketNotes
  if (anchor.kind === 'ticket') return words.ticket
  if (anchor.kind !== 'lines') return words[anchor.kind] + ' · ' + anchor.key
  const range = anchor.start === anchor.end ? String(anchor.start) : anchor.start + '–' + anchor.end
  return anchor.path + ':' + range + ' (' + words[anchor.side] + ')'
}

export function lineAnchor(
  path: string,
  lines: ReviewLine[],
  side: 'old' | 'new'
): Extract<Anchor, { kind: 'lines' }> | undefined {
  const rows = lines.filter((line) => line[side] !== null)
  const start = rows[0]?.[side]
  const end = rows.at(-1)?.[side]
  if (!start || !end || end - start + 1 !== rows.length) return
  return { kind: 'lines', path, side, start, end, text: rows.map((line) => line.text).join('\n') }
}

export function draftKey(anchor: Anchor, revision: string) {
  return JSON.stringify([revision, anchor])
}

export function noteGroups(notes: ReviewNote[]) {
  const groups = new Map<string, ReviewNote[]>()
  for (const note of notes) {
    const key = note.anchor.kind === 'lines' ? note.anchor.path : ''
    const entries = groups.get(key) ?? []
    entries.push(note)
    groups.set(key, entries)
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b))
}
