/**
 * Die Stashes in der Git-Leiste (git-integration/10, I15, ADR 0022): die Liste
 * aus `git stash list` mit festem Format und die Dateien eines Stashes. Reine
 * Funktionen über die rohe Ausgabe; Fälle in `fixtures/git/stashes.json`.
 * Unlesbar heißt immer „nichts“ (`undefined`), nie „keine“.
 */
import type { GitAnswer } from './git-availability'
import { isFullHash } from './history'
import type { CommittedFile } from './worktree-details'

/** Das Format für `git stash list -z`: Stelle, Hash, Eltern, Zeit, Betreff des Reflogs (`git-bar-commands.ts`). */
export const STASH_LIST_FORMAT = '%gd%x00%H%x00%P%x00%ct%x00%gs'

/** Felder je Stash in `STASH_LIST_FORMAT`. */
const FIELDS = 5

/** So viele Dateien eines Stashes gehen höchstens an die Leiste; die Zahl aller kommt mit. */
export const MAX_STASH_FILES = 500

/**
 * Ein Stash. `index` seine Stelle (`stash@{n}`), `hash` sein Commit, dessen
 * Diff gegen den ersten Elter die verfolgten Dateien zeigt; `untracked` der
 * Commit der nicht verfolgten Dateien (`stash push -u`), sonst `null`.
 * `branch` `null` bei losgelöstem `HEAD`; `message` `null` ohne eigene
 * Nachricht („WIP on …“). `time` in Millisekunden.
 */
export interface Stash {
  proof?: string
  index: number
  hash: string
  untracked: string | null
  branch: string | null
  message: string | null
  time: number
}

/** Eine Datei eines Stashes: verfolgt (gegen den Stand beim Anlegen) oder nicht verfolgt (`-u`). */
export interface StashFile extends CommittedFile {
  untracked: boolean
}

/** Die Dateien eines Stashes, höchstens `MAX_STASH_FILES`; `fileCount` zählt alle. */
export interface StashFiles {
  files: StashFile[]
  fileCount: number
}

const INDEX = /^stash@\{(\d+)\}$/
const SECONDS = /^\d+$/
/** `On <branch>: <Nachricht>` oder `WIP on <branch>: <kurzer Hash> <Betreff>`; ein Branch-Name enthält kein `:`. */
const SUBJECT = /^(WIP on|On) ([^:]*): ([\s\S]*)$/
const DETACHED = '(no branch)'

/** Branch und Nachricht aus dem Betreff des Reflogs; was nicht passt, ist ganz Nachricht. */
export function stashSubjectOf(subject: string): Pick<Stash, 'branch' | 'message'> {
  const found = SUBJECT.exec(subject)
  if (!found) return { branch: null, message: subject }
  const [, kind = '', branch = '', rest = ''] = found
  return { branch: branch === DETACHED ? null : branch, message: kind === 'On' ? rest : null }
}

/** Ein Stash aus seinen Feldern; `undefined`, wenn Stelle, Hash, Eltern oder Zeit nicht passen. */
function stashOf([at, hash, parents, seconds, subject]: string[]): Stash | undefined {
  const index = INDEX.exec(at ?? '')?.[1]
  const parentList = (parents ?? '').split(' ')
  if (index === undefined || !isFullHash(hash ?? '') || !SECONDS.test(seconds ?? '')) return undefined
  if (parentList.length < 2 || parentList.length > 3 || !parentList.every(isFullHash)) return undefined
  return {
    index: Number(index),
    hash: hash!,
    untracked: parentList[2] ?? null,
    ...stashSubjectOf(subject ?? ''),
    time: Number(seconds) * 1000
  }
}

/** Liest `git stash list -z --format=<STASH_LIST_FORMAT>`: Felder und Stashes enden je mit `\0`. */
export function stashListOf(run: GitAnswer): Stash[] | undefined {
  if ('reason' in run || run.exitCode !== 0) return undefined
  if (run.stdout === '') return []
  const fields = run.stdout.split('\0')
  if (fields.at(-1) === '') fields.pop()
  if (fields.length % FIELDS !== 0) return undefined
  const stashes: Stash[] = []
  for (let at = 0; at < fields.length; at += FIELDS) {
    const stash = stashOf(fields.slice(at, at + FIELDS))
    if (!stash) return undefined
    stashes.push(stash)
  }
  return stashes
}

/** Verfolgte und nicht verfolgte Dateien zusammen, höchstens `MAX_STASH_FILES`. */
export function stashFilesOf(tracked: readonly CommittedFile[], untracked: readonly CommittedFile[]): StashFiles {
  const files = [
    ...tracked.map((file) => ({ ...file, untracked: false })),
    ...untracked.map((file) => ({ ...file, untracked: true }))
  ]
  return { files: files.slice(0, MAX_STASH_FILES), fileCount: files.length }
}
