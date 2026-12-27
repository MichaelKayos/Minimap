/**
 * „Veröffentlichen …“ (D9, Festlegung 8): welche Tickets im Umfang noch nicht erledigt sind, welche Releases sie
 * aufnehmen und welche Dateien danach zu schreiben sind. Rein; geschrieben wird mit `releases.save`.
 */
import { isDone } from '../workflow/board'
import type { Ticket } from '../workflow/model'
import type { ReleaseChange, ReleaseFile } from './change'
import type { Release } from './model'
import { plannable } from './planning'
import { countedTickets, resolveEntries, ticketEntry, ticketsOf, type ReleaseBoard } from './scope'

/** Was der Dialog wählt. */
interface Publication {
  /** Die Datei des Releases, das veröffentlicht wird. */
  readonly fileName: string
  /** `JJJJ-MM-TT`. */
  readonly releaseDate: string
  /** Je Ticket `<bereich>/NN` die Datei, in die es kommt; ein weggelassenes fehlt oder hat `null`. */
  readonly targets: ReadonlyMap<string, string | null>
}

const scopeTickets = ({ scope }: Pick<Release, 'scope'>, board: ReleaseBoard): Ticket[] =>
  ticketsOf(resolveEntries(scope, board))

/** Die nicht erledigten Tickets des lebendigen Umfangs, ohne die verworfenen: Über die ist schon entschieden (D12). */
export const unfinishedTickets = (release: Pick<Release, 'scope'>, board: ReleaseBoard): Ticket[] =>
  countedTickets(scopeTickets(release, board), board).filter((ticket) => !isDone(ticket))

/** Die anderen offenen Releases, die sich schreiben lassen, in der Folge der Dateien (Festlegung 2). */
export const publishTargets = (
  files: readonly ReleaseFile[],
  fileName: string
): { fileName: string; version: string }[] =>
  files.flatMap((file) => {
    const target = file.fileName === fileName ? undefined : plannable(file)
    return target ? [{ fileName: file.fileName, version: target.release.version }] : []
  })

/**
 * Je betroffener Datei die Änderung am gelesenen Stand, erst die Ziele, zuletzt das veröffentlichte Release: Bricht das
 * Schreiben ab, steht ein Ticket eher in zwei Releases als in keinem (Festlegung 8). Ein Ticket, das im Ziel schon
 * steht, auch über sein Feature oder Epic, bekommt dort keinen zweiten Eintrag (D10). Ist das Release nicht mehr offen,
 * gibt es nichts zu schreiben.
 */
export function publishChanges(
  files: readonly ReleaseFile[],
  { fileName, releaseDate, targets }: Publication,
  board: ReleaseBoard
): ReleaseChange[] {
  const published = plannable(files.find((one) => one.fileName === fileName))
  if (!published) return []
  const { hash, release } = published
  // Von Hand können zwei Dateien dieselbe Nummer tragen: ein Eintrag.
  const moved = [
    ...new Map(unfinishedTickets(release, board).map((one) => [ticketEntry(one).id, ticketEntry(one)])).values()
  ]

  const received = files.flatMap((file): ReleaseChange[] => {
    const target = file.fileName === fileName ? undefined : plannable(file)
    if (!target) return []
    const there = new Set(scopeTickets(target.release, board).map((ticket) => ticketEntry(ticket).id))
    const added = moved.filter(({ id }) => targets.get(id) === target.fileName && !there.has(id))
    if (!added.length) return []
    return [{ fileName: target.fileName, hash: target.hash, fields: { scope: [...target.release.scope, ...added] } }]
  })
  const shipped = scopeTickets(release, board)
    .filter(isDone)
    .map((ticket) => ticketEntry(ticket).id)
  return [...received, { fileName, hash, fields: { status: 'released', releaseDate, shipped: [...new Set(shipped)] } }]
}
