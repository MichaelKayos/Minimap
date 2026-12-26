/**
 * Was der Agent einer Idee ohne Rückfrage darf (remote-control/20, Entscheidung 2): Dateien schreiben, und nur in ihrem
 * eigenen Worktree. Befehle und Fragen gehen immer an den Nutzer, ebenso jede Datei außerhalb, auch über einen Verweis,
 * und was Git oder einen Agenten einstellt.
 */
import type { NativeSnapshot } from '../../shared/sessions/native-session'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { NativeEntry } from './native-store'

type Request = Extract<NativeSnapshot, { phase: 'active' }>['pending'][number]

const settings = /^(?:\.git|\.claude|\.claude\.json|\.codex|\.mcp\.json)$/i

export function ideaWrites(entry: NativeEntry, files: Partial<Pick<EnvironmentFiles, 'checkReference'>> | undefined) {
  async function inside(path: string): Promise<boolean> {
    if (path.split(/[\\/]/).some((part) => settings.test(part))) return false
    return (await files?.checkReference?.(entry.cwd, path)) !== undefined
  }
  return {
    /** Ob die Anfrage überhaupt in Frage kommt; der Hauptordner ist nie ein Ort für eine Idee. */
    concerns: ({ kind, files: changed }: Request): boolean =>
      kind === 'file' && !!changed && !!entry.idea && entry.cwd !== entry.environment,
    async allowed({ files: changed = [] }: Request): Promise<boolean> {
      const checked = await Promise.all(changed.map(inside))
      return checked.length > 0 && checked.every(Boolean)
    }
  }
}
