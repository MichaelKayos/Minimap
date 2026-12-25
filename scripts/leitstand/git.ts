/**
 * Git für den Leitstand, nur lesend und ohne Netz. Namen von Branches und Dateien kommen aus Laufdateien fremder Rechner:
 * Sie werden nie zur Option, und ein Pfad verlässt das Repository nicht.
 */
import { execFileSync } from 'node:child_process'

export interface Repository {
  /** Ob dem Klon ältere Commits fehlen: Dann sind Merges und Abstände zwischen Branches nicht zu zählen. */
  isShallow(): boolean
  /** Der Text der Datei auf dem Branch; `undefined`, wenn es Branch oder Datei nicht gibt oder der Name nicht erlaubt ist. */
  read(ref: string, file: string): string | undefined
  /** Ob es den Branch hier gibt. */
  knows(ref: string): boolean
  /** Die Dateien unter `folder` auf dem Branch. */
  files(ref: string, folder: string): string[]
  /** Wie viele Commits von `main` dem Branch `stand` fehlen; `undefined`, wenn Git einen von beiden nicht kennt. */
  behind(stand: string, main: string): number | undefined
  /** Die Betreffzeilen der Merges, die der Branch selbst bekam, nicht die aus gemergten Branches. */
  merges(ref: string): string[]
  /** Die Betreffzeilen des Haupt-Branches bis zu dem Stand, den `stand` schon enthält. */
  arrived(stand: string, main: string): string[]
}

const REF = /^[\p{L}\p{N}_][\p{L}\p{N}_./+#@-]*$/u
const PATH = /^[\p{L}\p{N}_.][\p{L}\p{N}_ ./+#@-]*$/u
export const safeRef = (ref: string): boolean => REF.test(ref) && !ref.includes('..')
export const safePath = (path: string): boolean => PATH.test(path) && !path.split('/').includes('..')

const numberOf = (text: string | undefined): number | undefined => (text === undefined ? undefined : Number(text))

export function repositoryAt(folder: string): Repository {
  const git = (...args: string[]): string | undefined => {
    try {
      return execFileSync('git', args, {
        cwd: folder,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        maxBuffer: 2 ** 26,
        windowsHide: true
      })
    } catch {
      return undefined
    }
  }
  const lines = (...args: string[]): string[] => (git(...args) ?? '').split('\n').filter(Boolean)
  return {
    isShallow: () => git('rev-parse', '--is-shallow-repository')?.trim() === 'true',
    read: (ref, file) => (safeRef(ref) && safePath(file) ? git('cat-file', 'blob', `${ref}:${file}`) : undefined),
    knows: (ref) => safeRef(ref) && git('rev-parse', '--verify', '--quiet', `${ref}^{commit}`) !== undefined,
    files: (ref, path) =>
      safeRef(ref) && safePath(path)
        ? (git('ls-tree', '-r', '-z', '--name-only', '--full-tree', ref, '--', path) ?? '').split('\0').filter(Boolean)
        : [],
    behind: (stand, main) =>
      safeRef(stand) && safeRef(main) ? numberOf(git('rev-list', '--count', `${stand}..${main}`, '--')) : undefined,
    merges: (ref) => (safeRef(ref) ? lines('log', '--merges', '--first-parent', '--format=%s', ref, '--') : []),
    arrived(stand, main) {
      const shared = safeRef(stand) && safeRef(main) ? git('merge-base', stand, main)?.trim() : undefined
      return shared ? lines('log', '--first-parent', '--format=%s', shared, '--') : []
    }
  }
}
