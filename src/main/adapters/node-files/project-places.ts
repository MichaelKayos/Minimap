/**
 * Adapter des Ports `ProjectPlaces`: liest `.git` und `commondir`, ohne `git` zu starten und ohne etwas zu schreiben.
 * Fehlt der Git-Ordner, auf den ein Worktree zeigt (beschädigt, Laufwerk nicht verbunden), ist sein Projekt unbekannt.
 */
import { readFileSync, realpathSync, statSync } from 'node:fs'
import path from 'node:path'
import { gitdirTarget } from '../../../shared/git/git-location'
import type { ProjectPlaces } from '../../ports/project-places'

type Kind = 'directory' | 'file' | 'missing' | 'unreadable'

function kindOf(file: string): Kind {
  try {
    return statSync(file).isDirectory() ? 'directory' : 'file'
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException
    return code === 'ENOENT' || code === 'ENOTDIR' ? 'missing' : 'unreadable'
  }
}

function textOf(file: string): string | undefined {
  try {
    return readFileSync(file, 'utf8')
  } catch {
    return undefined
  }
}

function real(file: string): string {
  try {
    return realpathSync.native(file)
  } catch {
    return file
  }
}

/** Der nächste Ordner mit `.git` von `start` aufwärts und was `.git` dort ist. */
function checkoutOf(start: string): { folder: string; kind: Exclude<Kind, 'missing'> } | undefined {
  for (let folder = start; ;) {
    const kind = kindOf(path.join(folder, '.git'))
    if (kind !== 'missing') return { folder, kind }
    const parent = path.dirname(folder)
    if (parent === folder) return undefined
    folder = parent
  }
}

/** Ein bloßes Repository oder der Git-Ordner eines Submoduls: Beide haben keinen Hauptordner, dem ein Worktree folgt. */
const standsAlone = (common: string) =>
  ['config', 'config.worktree'].some((name) =>
    /^\s*(bare\s*=\s*true|worktree\s*=.*)\s*$/im.test(textOf(path.join(common, name)) ?? '')
  )

/** Der Hauptordner zur `.git`-Datei in `folder`; `own`: kein Worktree oder einer ohne Hauptordner (bares Repository). */
function mainFolderOf(folder: string): { main: string } | 'own' | undefined {
  const target = gitdirTarget(textOf(path.join(folder, '.git')) ?? '')
  const gitDir = target && path.resolve(folder, target)
  if (!gitDir || kindOf(gitDir) !== 'directory') return undefined
  const link = path.join(gitDir, 'commondir')
  // Ohne `commondir` ist es ein Submodul oder ein ausgelagerter Git-Ordner, also ein eigenes Projekt.
  if (kindOf(link) === 'missing') return 'own'
  const shared = textOf(link)?.trim()
  const common = shared && path.resolve(gitDir, shared)
  if (!common || kindOf(common) !== 'directory') return undefined
  if (path.basename(common) === '.git') return { main: path.dirname(real(common)) }
  // Ein ausgelagerter Git-Ordner (`--separate-git-dir`) nennt sein Hauptprojekt nicht.
  return standsAlone(common) ? 'own' : undefined
}

export const projectPlaces: ProjectPlaces = {
  counterpart(start) {
    const from = real(start)
    const checkout = checkoutOf(from)
    if (!checkout || checkout.kind === 'directory') return start
    const found = checkout.kind === 'file' ? mainFolderOf(checkout.folder) : undefined
    if (found === 'own') return start
    return found && path.join(found.main, path.relative(checkout.folder, from))
  }
}
