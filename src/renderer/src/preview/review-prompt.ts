import { messagesFor, type Language } from '../../../shared/i18n'
import type { SavedReview } from '../../../shared/review-notes'
import { reviewLocations, type ReviewLocation } from './review-location'

interface PromptItem extends SavedReview {
  location: ReviewLocation
  headings: string[]
}

export interface ReviewPromptSnapshot {
  path: string
  source: string
  version: string
  items: PromptItem[]
}

export async function createPromptSnapshot(
  path: string,
  source: string,
  selected: SavedReview[]
): Promise<ReviewPromptSnapshot> {
  const rows = selected.filter(({ note }) => note.path === path && note.status === 'open')
  const index = await reviewLocations(source)
  const items = rows.map(({ note, version }) => {
    const location = index.find(note.anchor)
    const headings = 'target' in location ? index.headingsAt(location.target.startLine) : (note.anchor?.headings ?? [])
    return { note, version, location, headings }
  })
  return { path, source, version: index.version, items }
}

export function snapshotMatches(
  snapshot: ReviewPromptSnapshot,
  path: string,
  source: string | undefined,
  selected: SavedReview[]
) {
  if (
    snapshot.path !== path ||
    snapshot.source !== source ||
    !selected.length ||
    snapshot.items.length !== selected.length
  )
    return false
  return selected.every(({ note, version }, i) => {
    const original = snapshot.items[i]!
    return note.path === path && note.status === 'open' && note.id === original.note.id && version === original.version
  })
}

function literal(text: string) {
  let width = 3
  for (const run of text.matchAll(/~+/g)) width = Math.max(width, run[0].length + 1)
  const fence = '~'.repeat(width)
  return [fence, text, fence].join('\n')
}

function excerpt({ note, location, headings }: PromptItem, language: Language) {
  const words = messagesFor(language).reviewPrompt.instructions
  if (!note.anchor) return words.missing
  const matched = 'target' in location
  const target = matched ? location.target : note.anchor
  const lines = words.lines + ' ' + target.startLine + '–' + target.endLine
  const data = literal([headings.join(' › '), lines, '', target.quote].join('\n'))
  return matched ? data : words.uncertain + '\n' + data
}

export function reviewPromptParts(snapshot: ReviewPromptSnapshot, language: Language) {
  const words = messagesFor(language).reviewPrompt.instructions
  const request = [words.intro]
  const context = ['## ' + words.context, words.warning, words.file + '\n' + literal(snapshot.path)]
  const items = [...snapshot.items].sort(
    (a, b) => Number(b.note.kind === 'question') - Number(a.note.kind === 'question')
  )
  items.forEach((item, index) => {
    const key = '[' + (index + 1) + '] '
    request.push(key + words.kinds[item.note.kind] + '\n' + item.note.body)
    context.push(key.trim() + '\n' + excerpt(item, language))
  })
  return { request: request.join('\n\n'), context: context.join('\n\n') }
}

export function questionContext(
  path: string,
  selection: { startLine: number; endLine: number; markdown: string },
  language: Language
) {
  const words = messagesFor(language).reviewPrompt.instructions
  const lines = words.lines + ' ' + selection.startLine + '–' + selection.endLine
  return [words.warning, literal([path, lines, '', selection.markdown].join('\n'))].join('\n')
}

export function assemblePrompt(parts: { request: string; context: string }, extra: string, language: Language) {
  const supplement = extra.trim() ? '## ' + messagesFor(language).reviewPrompt.instructions.extra + '\n' + extra : ''
  return [parts.request, supplement, parts.context].filter(Boolean).join('\n\n')
}
