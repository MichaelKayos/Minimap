/**
 * Die gesammelten Züge der Planungsfläche (D15, D16): was sie am Umfang der Releases ändern, ob ein Release eine Karte
 * nimmt, was nach einem neuen Stand der Dateien von ihnen bleibt (D8) und welche Dateien zu schreiben sind. Rein.
 *
 * Ein Zug hält den Unterschied zum gelesenen Stand fest, nicht den Weg dorthin: Wer eine Karte weiter- oder
 * zurückzieht, ändert den Zug, den es für sie schon gibt.
 */
import { writable, type ReleaseChange, type ReleaseFile, type WritableFile } from './change'
import { isOpenRelease, type Release, type ScopeEntry } from './model'
import { resolveEntries, scopeKey, type ReleaseBoard } from './scope'
import { isScopeEntry } from './values'

/** Ein Zug: Der Eintrag verlässt das Release `from` und kommt in das Release `to`; eins von beiden darf fehlen. */
export interface PlanMove {
  readonly entry: ScopeEntry
  /** Der Dateiname des Releases; `null`: Die Karte kommt aus dem Backlog oder bleibt auch im alten Release. */
  readonly from: string | null
  /** Der Dateiname des Releases; `null`: Der Eintrag fällt nur aus dem Umfang. */
  readonly to: string | null
}

/** Eine Seite eines Zugs nachtragen: Sie hebt ihr Gegenstück auf, ergänzt einen halben Zug oder beginnt einen neuen. */
function withSide(
  moves: readonly PlanMove[],
  entry: ScopeEntry,
  side: 'from' | 'to',
  fileName: string | null
): readonly PlanMove[] {
  if (fileName === null) return moves
  const other = side === 'from' ? 'to' : 'from'
  const key = scopeKey(entry)
  const find = (fits: (move: PlanMove) => boolean): number =>
    moves.findIndex((move) => scopeKey(move.entry) === key && fits(move))
  const undone = find((move) => move[other] === fileName)
  if (undone >= 0) {
    return moves
      .map((move, at) => (at === undone ? { ...move, [other]: null } : move))
      .filter(({ from, to }) => from !== null || to !== null)
  }
  const half = find((move) => move[side] === null)
  if (half >= 0) return moves.map((move, at) => (at === half ? { ...move, [side]: fileName } : move))
  return [...moves, { entry, from: null, to: null, [side]: fileName }]
}

/** Die Züge samt `step`. Ob das Ziel die Karte nimmt, prüft der Aufrufer vorher (`planTargets`). */
export const withMove = (moves: readonly PlanMove[], step: PlanMove): readonly PlanMove[] =>
  withSide(withSide(moves, step.entry, 'from', step.from), step.entry, 'to', step.to)

/** Die Datei, wenn sich der Umfang ihres Releases planen lässt: schreibbar und offen (Festlegung 2). */
export function plannable(file: ReleaseFile | undefined): WritableFile | undefined {
  const found = writable(file)
  return found && isOpenRelease(found.release) ? found : undefined
}

/** Ob das Release Einträge aufnimmt, jetzt oder sobald seine Datei wieder gültig ist. */
export const mayTake = (file: ReleaseFile): boolean => !writable(file) || !!plannable(file)

/** Eine Datei, an der Züge warten: Sie ist ungültig, oder das Release ist abgesagt und lässt sich wieder planen (D13). */
function isHeld(file: ReleaseFile): boolean {
  const found = writable(file)
  return !found || found.release.status === 'cancelled'
}

const contains = (release: Release, entry: ScopeEntry): boolean =>
  release.scope.some((one) => scopeKey(one) === scopeKey(entry))

/** Ob es das Ziel des Eintrags auf dem Board gibt und er sich schreiben lässt. */
const isPlannableEntry = (entry: ScopeEntry, board: ReleaseBoard): boolean =>
  isScopeEntry(entry) && resolveEntries([entry], board).every(({ found }) => found)

/**
 * Die Releases, die diesen Eintrag aufnehmen: offen, lesbar und noch ohne ihn (D15).
 * @param files - Der geplante Stand (`plannedFiles`).
 */
export const planTargets = (files: readonly ReleaseFile[], entry: ScopeEntry, board: ReleaseBoard): ReleaseFile[] =>
  isPlannableEntry(entry, board)
    ? files.filter((file) => {
        const target = plannable(file)
        return !!target && !contains(target.release, entry)
      })
    : []

/** Ob ein Zug die Datei berührt. */
export const touches = (moves: readonly PlanMove[], fileName: string): boolean =>
  moves.some(({ from, to }) => from === fileName || to === fileName)

/** Die Dateien der Züge, die sich gerade nicht schreiben lassen; solange es eine gibt, ist das Speichern gesperrt. */
export const heldFiles = (files: readonly ReleaseFile[], moves: readonly PlanMove[]): ReleaseFile[] =>
  files.filter((file) => isHeld(file) && touches(moves, file.fileName))

/**
 * Was von den Zügen gegen einen neuen Stand bleibt (D8). Ein Zug fällt weg, wenn der Stand ihn schon enthält, wenn es
 * seine Karte nicht mehr gibt (im Release, aus dem er sie nimmt, oder auf dem Board) oder wenn eines der beiden
 * Releases veröffentlicht oder weg ist. Lässt sich eine seiner Dateien nur gerade nicht schreiben (`heldFiles`), bleibt
 * er, wie er ist. Steht der Eintrag schon im Ziel und noch im alten Release, bleibt das Herausnehmen.
 */
export function settledMoves(
  moves: readonly PlanMove[],
  files: readonly ReleaseFile[],
  board: ReleaseBoard
): readonly PlanMove[] {
  const known = new Map(files.map((file) => [file.fileName, file]))
  const holds = (fileName: string, entry: ScopeEntry): boolean | undefined => {
    const target = plannable(known.get(fileName))
    return target && contains(target.release, entry)
  }
  const waits = ({ from, to }: PlanMove): boolean => {
    const sides = [from, to].filter((one) => one !== null).map((one) => known.get(one))
    return (
      sides.every((file) => file && (isHeld(file) || plannable(file))) && sides.some((file) => file && isHeld(file))
    )
  }
  return moves.flatMap((move): PlanMove[] => {
    if (waits(move)) return [move]
    const { entry, from, to } = move
    if (from !== null && !holds(from, entry)) return []
    if (to === null) return [move]
    const there = holds(to, entry)
    if (there === undefined || !isPlannableEntry(entry, board)) return []
    if (!there) return [move]
    return from === null ? [] : [{ entry, from, to: null }]
  })
}

/** Der Umfang nach den Zügen: Was bleibt, behält seine Folge; Neues steht am Ende. */
function plannedScope({ scope }: Release, fileName: string, moves: readonly PlanMove[]): ScopeEntry[] {
  const gone = new Set(moves.filter(({ from }) => from === fileName).map(({ entry }) => scopeKey(entry)))
  const added = moves.filter(({ to }) => to === fileName).map(({ entry }) => entry)
  return [...scope.filter((entry) => !gone.has(scopeKey(entry))), ...added]
}

/** Die Dateien mit dem geplanten Umfang; unberührte bleiben dieselben. */
export const plannedFiles = (files: readonly ReleaseFile[], moves: readonly PlanMove[]): ReleaseFile[] =>
  files.map((file) => {
    const { fileName, read } = file
    if (read.state === 'invalid' || !touches(moves, fileName)) return file
    return {
      ...file,
      read: { ...read, release: { ...read.release, scope: plannedScope(read.release, fileName, moves) } }
    }
  })

/** 0: Die Datei bekommt nur Einträge. 1: beides. 2: Sie gibt nur ab. */
function writeRank(moves: readonly PlanMove[], fileName: string): number {
  if (!moves.some(({ to }) => to === fileName)) return 2
  return moves.some(({ from }) => from === fileName) ? 1 : 0
}

/**
 * Je betroffener Datei die Änderung am gelesenen Stand, in der Folge zum Schreiben: erst die Releases, die nur
 * aufnehmen, zuletzt die, die nur abgeben. Bricht das Schreiben ab, steht ein Eintrag eher in zwei als in keinem
 * (Festlegung 8). Ein Zug an einer Datei aus `heldFiles` fehlt ganz, nie steht nur seine andere Hälfte da.
 */
export function releaseChanges(files: readonly ReleaseFile[], all: readonly PlanMove[]): ReleaseChange[] {
  const held = new Set(heldFiles(files, all).map(({ fileName }) => fileName))
  const moves = all.filter(({ from, to }) => ![from, to].some((one) => one !== null && held.has(one)))
  const changes = files.flatMap((file): ReleaseChange[] => {
    const target = plannable(file)
    if (!target || !touches(moves, file.fileName)) return []
    const { fileName, hash, release } = target
    return [{ fileName, hash, fields: { scope: plannedScope(release, fileName, moves) } }]
  })
  return changes.sort((a, b) => writeRank(moves, a.fileName) - writeRank(moves, b.fileName))
}
