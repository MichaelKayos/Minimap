/** Was Minimap ohne Rückfrage selbst erlaubt: Dateien im Worktree einer Idee und Befehle, die nur lesen (remote-control/66). */
import { listedPaths, onlyReads } from '../../shared/sessions/reading-command'
import type { NativeSnapshot } from '../../shared/sessions/native-session'
import { ideaWrites } from './native-idea'

type Request = Extract<NativeSnapshot, { phase: 'active' }>['pending'][number]

const reads = ({ kind, subject }: Request): boolean => kind === 'command' && onlyReads(subject)

export function unaskedActions(...[entry, files]: Parameters<typeof ideaWrites>) {
  const writes = ideaWrites(entry, files)
  /** Kein genannter Pfad führt über einen Verweis aus dem Arbeitsordner. */
  async function staysInside({ subject }: Request): Promise<boolean> {
    const found = await Promise.all(listedPaths(subject).map((path) => files?.checkReference?.(entry.cwd, path)))
    return found.every((path) => path !== undefined)
  }
  return {
    concerns: (request: Request): boolean => reads(request) || writes.concerns(request),
    allowed: async (request: Request): Promise<boolean> =>
      reads(request) ? staysInside(request) : writes.allowed(request)
  }
}
