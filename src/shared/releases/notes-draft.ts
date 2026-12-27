/**
 * Der Entwurf der Release Notes (D20, Festlegung 11) aus den Titeln der erledigten Tickets und die Änderung, die ihn in
 * den Abschnitt `## Release Notes` schreibt. Rein; geschrieben wird mit `releases.save` nach dem Diff (D8).
 */
import { isDone } from '../workflow/board'
import { writable, type ReleaseChange, type ReleaseFile } from './change'
import type { Release } from './model'
import { releaseNotesOf } from './notes'
import { releaseEntries, ticketsOf, type ReleaseBoard } from './scope'

/** Die Überschriften der beiden Gruppen in der Sprache der App. */
interface NotesWords {
  readonly added: string
  readonly fixed: string
}

/**
 * Der Entwurf als Markdown, leer ohne erledigtes Ticket. Nach dem Veröffentlichen zählt jedes Ticket aus `shipped`,
 * auch eines, das inzwischen wieder offen ist: Es wurde ausgeliefert.
 */
export function releaseNotesDraft(
  release: Pick<Release, 'status' | 'scope' | 'shipped'>,
  board: ReleaseBoard,
  words: NotesWords
): string {
  const listed = ticketsOf(releaseEntries(release, board)).filter(
    (ticket) => release.status === 'released' || isDone(ticket)
  )
  const group = (heading: string, bugs: boolean): string[] => {
    const titles = listed.filter(({ type }) => (type === 'bug') === bugs).map(({ title }) => `- ${title}`)
    return titles.length ? [`### ${heading}\n\n${titles.join('\n')}`] : []
  }
  return [...group(words.added, false), ...group(words.fixed, true)].join('\n\n')
}

/**
 * Die Änderung an der Datei; keine, wenn sie ungültig ist, der Entwurf leer ist oder schon so dasteht. Ein leerer
 * Entwurf löscht also nie Text von Hand.
 */
export function releaseNotesChange(
  file: ReleaseFile | undefined,
  board: ReleaseBoard,
  words: NotesWords
): ReleaseChange[] {
  const found = writable(file)
  if (!found) return []
  const { fileName, hash, release } = found
  const releaseNotes = releaseNotesDraft(release, board, words)
  if (!releaseNotes || releaseNotes === releaseNotesOf(release.body)) return []
  return [{ fileName, hash, fields: {}, releaseNotes }]
}
