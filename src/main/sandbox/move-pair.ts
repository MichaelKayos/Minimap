/** Eine Sandbox und den Ordner ihrer Worktrees zusammen umbenennen (ADR 0048). */
import { basename, dirname } from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import { deletedFolderName, worktreesFolderName } from '../../shared/sandbox/folder-name'
import { SANDBOX_MARKER_PATH } from '../../shared/sandbox/marker'
import type { SandboxFolders } from '../ports/sandbox-folders'
import { folderIn } from './folder-in'
import type { CheckedSandbox } from './guard'

export interface FolderPair {
  path: AbsolutePath
  /** Es muss ihn nicht geben. */
  worktrees: AbsolutePath
}

/** Wo beide jetzt liegen. `left`: Die Worktrees blieben am alten Ort, und auch zurück ging es nicht. */
export interface MovedPair {
  path: AbsolutePath
  worktrees: AbsolutePath | 'left' | undefined
}

type MoveRefusal = Extract<Awaited<ReturnType<SandboxFolders['move']>>, { reason: string }>

/** Beide Ordner bekommen ihren Platz unter `parent`, oder keiner. */
export async function movePair(
  { folders, report }: { folders: Pick<SandboxFolders, 'move' | 'kind'>; report: (what: string) => void },
  { path, worktrees }: FolderPair,
  parent: AbsolutePath,
  name: string,
  signal?: AbortSignal
): Promise<MovedPair | MoveRefusal> {
  const moved = await folders.move(path, parent, name, signal)
  if ('reason' in moved) return moved
  if ((await folders.kind(worktrees)) === 'missing') return { path: moved.path, worktrees: undefined }
  const second = await folders.move(worktrees, parent, worktreesFolderName(name), signal)
  if (!('reason' in second)) return { path: moved.path, worktrees: second.path }
  const back = await folders.move(moved.path, folderIn(dirname(path)), basename(path))
  if (!('reason' in back)) return second
  report(`${worktrees}: ${second.reason}, back: ${back.reason}`)
  return { path: moved.path, worktrees: 'left' }
}

/** Beide Ordner bekommen ihren Namen zum Löschen. Mit `left` räumt `finishRemainders` die Worktrees nach. */
export const setAside = (
  parts: Parameters<typeof movePair>[0],
  checked: CheckedSandbox,
  signal: AbortSignal
): Promise<MovedPair | MoveRefusal> => movePair(parts, checked, checked.root, deletedFolderName(checked.id), signal)

/**
 * Bringt eine beiseitegelegte Sandbox an ihren Platz zurück; ob sie dort vollständig liegt. Die Worktrees zuerst: Endet
 * die App dazwischen, heißt die Sandbox noch wie ein Rest, und der nächste Start versucht es wieder. Ohne Signal:
 * Zurück geht es auch nach einem Abbruch.
 */
export async function moveBack(
  { folders, report }: { folders: Pick<SandboxFolders, 'move' | 'kind' | 'has'>; report: (what: string) => void },
  { id, root, path, worktrees }: Pick<CheckedSandbox, 'id' | 'root' | 'path' | 'worktrees'>
): Promise<boolean> {
  const aside = folderIn(root, deletedFolderName(id))
  const besideName = worktreesFolderName(deletedFolderName(id))
  const beside = folderIn(root, besideName)
  const refused = (folder: AbsolutePath, { reason }: MoveRefusal) => {
    report(`${folder}: back: ${reason}`)
    return false
  }
  if (await folders.has(path)) return refused(aside, { reason: 'exists' })
  const hasWorktrees = (await folders.kind(beside)) !== 'missing'
  if (hasWorktrees) {
    const moved = await folders.move(beside, root, basename(worktrees))
    if ('reason' in moved) return refused(beside, moved)
  }
  const moved = await folders.move(aside, root, basename(path))
  if (!('reason' in moved)) return true
  if (hasWorktrees) await folders.move(worktrees, root, besideName)
  return refused(aside, moved)
}

/** Wie `moveBack` nach einem Löschen oder Kopieren, das nicht sein durfte. */
export async function restore(
  parts: { folders: Pick<SandboxFolders, 'move' | 'kind' | 'has' | 'discard'>; report: (what: string) => void },
  checked: CheckedSandbox,
  aside: MovedPair
): Promise<boolean> {
  if (await moveBack(parts, checked)) return true
  await unmark(parts, aside.path)
  return false
}

/** Ohne Markierung hält das Aufräumen den Ordner nicht für einen Rest: Was dort noch dazukam, geht so nie verloren. */
export async function unmark(
  { folders, report }: { folders: Pick<SandboxFolders, 'discard'>; report: (what: string) => void },
  folder: AbsolutePath
): Promise<void> {
  const marker = folderIn(folder, SANDBOX_MARKER_PATH)
  const unmarked = await folders.discard(marker, { signal: new AbortController().signal })
  report(`${folder}: could not be moved back, marker ${unmarked === 'removed' ? 'removed' : 'left'}`)
}

/** Windows meldet einen Ordner, den ein Programm hält, als gesperrt oder verweigert. */
export const isHeld = ({ reason }: MoveRefusal): boolean => reason === 'locked' || reason === 'denied'
