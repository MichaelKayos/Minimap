/**
 * Die Meldungen eines veröffentlichten Releases (D27, Festlegung 12): die Änderung, die ein Ticket in `follow_ups`
 * einträgt oder herausnimmt. Rein; geschrieben wird mit `releases.save` nach dem Diff (D8).
 */
import { writable, type ReleaseChange, type ReleaseFile } from './change'

/** Was mit dem Ticket `ticket` (`<bereich>/NN`) geschieht. */
interface FollowUpStep {
  readonly ticket: string
  readonly action: 'assign' | 'remove'
}

/**
 * Die Änderung an der Datei; keine, wenn sie ungültig oder nicht veröffentlicht ist, das Ticket schon dasteht oder
 * schon fehlt. Entfernen nimmt jede Nennung: Von Hand kann ein Ticket zweimal dastehen.
 */
export function followUpChange(file: ReleaseFile | undefined, { ticket, action }: FollowUpStep): ReleaseChange[] {
  const found = writable(file)
  if (found?.release.status !== 'released') return []
  const { fileName, hash, release } = found
  const now = release.followUps
  if (now.includes(ticket) === (action === 'assign')) return []
  const followUps = action === 'assign' ? [...now, ticket] : now.filter((id) => id !== ticket)
  return [{ fileName, hash, fields: { followUps } }]
}
