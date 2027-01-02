/** „Alles erlauben“ am gespeicherten Chat (remote-control/57); jeder Chat hat seine eigene Wahl, kein Zweig erbt sie. */
import { resolve } from 'node:path'
import type { NativeSnapshot } from '../../shared/sessions/native-session'
import { credentialsAsked, requestFiles } from '../../shared/sessions/request-files'
import { RECIPIENT } from '../ports/data-folder'
import type { NativeReply } from '../ports/native-agent-provider'
import type { ContextFiles } from './native-context'
import type { NativeEntry } from './native-store'
import { unaskedActions } from './native-unasked'

function lastingAllowance(entry: Pick<NativeEntry, 'allowsAll' | 'allowedBy'>, save: () => NativeReply<true>) {
  return {
    on: () => !!entry.allowsAll,
    /** Das Gerät, das es einschaltete; am Rechner keines. */
    by: () => entry.allowedBy,
    /** Scheitert das Speichern beim Einschalten, bleibt es, wie es war; ausgeschaltet ist es in jedem Fall. */
    set(on: boolean, by?: string): NativeReply<true> {
      const { allowsAll, allowedBy } = entry
      delete entry.allowedBy
      if (on) entry.allowsAll = true
      else delete entry.allowsAll
      if (on && by !== undefined) entry.allowedBy = by
      const saved = save()
      if (on && 'reason' in saved) {
        if (!allowsAll) delete entry.allowsAll
        if (allowedBy === undefined) delete entry.allowedBy
        else entry.allowedBy = allowedBy
      }
      return saved
    }
  }
}

type Request = Extract<NativeSnapshot, { phase: 'active' }>['pending'][number]

/**
 * Was keine gemerkte Erlaubnis deckt: eine Änderung an einer Datei mit Zugangsdaten oder eine, bei der nicht feststeht,
 * welche Dateien sie betrifft (remote-control/370). Jede davon fragt Minimap einzeln, gleich welches Gerät die Erlaubnis gab.
 */
function singlyAsked({ cwd, environment }: Pick<NativeEntry, 'cwd' | 'environment'>, files: ContextFiles | undefined) {
  const rule = files?.dataFolder
  const isCredential = async (path: string) =>
    (await rule?.credentials(resolve(cwd, path), RECIPIENT, { projects: [cwd, environment] })) === true
  return {
    /** Ob sie Dateien betrifft und darum nachzusehen ist. */
    concerns: (request: Request): boolean => !!rule && requestFiles(request) !== undefined,
    async needed(request: Request): Promise<boolean> {
      const found = await credentialsAsked(request, isCredential)
      return found === 'unclear' || found.length > 0
    }
  }
}

/** Was in diesem Chat ohne Rückfrage geht: das Erlaubte des Nutzers und das, was Minimap selbst prüft; dazu, was unbeantwortet blieb. */
export const nativeAllowances = (
  entry: NativeEntry,
  save: () => NativeReply<true>,
  files: ContextFiles | undefined
) => ({
  lasting: lastingAllowance(entry, save),
  unasked: unaskedActions(entry, files),
  singly: singlyAsked(entry, files),
  unanswered(run: string) {
    entry.unanswered = run
    save()
  }
})
