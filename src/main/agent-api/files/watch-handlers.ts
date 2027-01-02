/** Ordner, Dateien und Suchläufe am Tor (dateien/97). Jeder Strom hält seinen Dienst und ist ein eigener Abonnent. */
import { isOwner, type CallerInEnvironment } from '../../../shared/agent-api/caller'
import type { fileWatches } from '../../../shared/agent-api/operations/watch-files'
import type { AbsolutePath, EntryPath } from '../../../shared/brands'
import type { FileSearchChunk } from '../../../shared/explorer'
import type { TextSearchChunk } from '../../../shared/text-search'
import { untilAborted } from '../../../shared/util/until-aborted'
import { projectFileView } from '../../ports/data-folder'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { EnvironmentServices, KernelServices } from '../../ports/environment-services'
import type { FileWatching, FolderListing, PreviewRead } from '../../ports/file-watching'
import type { FollowFile, PreviewFields } from '../../ports/preview-fields'
import { callerScope, type OperationHandlers } from '../gate'
import { fileSource, searchSource } from './file-source'

export interface FileWatchHandlerParts {
  services: EnvironmentServices<Pick<KernelServices, 'fileWatching' | 'fileSearch' | 'textSearch'>>
  files: Pick<EnvironmentFiles, 'readBytes' | 'stat' | 'resolve' | 'guarded' | 'dataFolder'>
  previewFields?: PreviewFields | undefined
}

type Target = { caller: CallerInEnvironment; environment: AbsolutePath }

function windowOf(caller: CallerInEnvironment, requested: string | undefined) {
  return isOwner(caller) && 'window' in caller ? (caller.window ?? requested) : requested
}

function sameDocument(
  shown: { root: AbsolutePath; entry: EntryPath; ticketCopy: boolean } | undefined,
  environment: AbsolutePath,
  path: EntryPath
) {
  return shown?.root === environment && shown.entry === path && !shown.ticketCopy
}

/** Auch zum einmaligen Lesen gilt der erste Stand der Vorschau, einschließlich der Rücksicht auf laufendes Schreiben. */
async function readOnce(watching: FileWatching, path: EntryPath, signal: AbortSignal) {
  let stop = (): void => {}
  const first = new Promise<PreviewRead>((resolve) => {
    const following = watching.file(path, resolve)
    stop = () => following.dispose()
  })
  const active = watching.ended ? AbortSignal.any([signal, watching.ended]) : signal
  const value = await untilAborted(first, active, undefined)
  stop()
  if (watching.ended?.aborted) return { reason: 'environment-not-open' } as const
  return value ? ({ ok: true, value } as const) : ({ reason: 'operation-failed' } as const)
}

/** Ein Feld hält seinen eigenen Leser bis zum Wechsel der Vorschau, über die Antwort des Tors hinaus. */
function followInField(services: FileWatchHandlerParts['services'], target: Target): FollowFile {
  return (entry, on) => {
    const life = new AbortController()
    const watching = services.until(life.signal, 'fileWatching', target)
    if ('reason' in watching) return { dispose() {} }
    const reader = watching.file(entry, on)
    return {
      dispose() {
        reader.dispose()
        life.abort()
      }
    }
  }
}

export function fileWatchHandlers({
  services,
  files,
  previewFields
}: FileWatchHandlerParts): OperationHandlers<typeof fileWatches> {
  const fieldOf: PreviewFields['field'] = (...at) => previewFields?.field(...at) ?? { reason: 'no-window' }

  /**
   * Die Vorschau unterscheidet beim Anzeigen gesperrte Dateien nicht von fehlenden. Für den Aufrufer dagegen nennt das
   * Tor den Grund. Auch nach dieser Probe liest der Dienst jeden Stand über die Sicht des Aufrufers.
   */
  async function refused({ caller, environment }: Target, path: EntryPath) {
    const probe = isOwner(caller)
      ? await files.stat(environment, path)
      : await projectFileView(files, caller).readBytes(environment, path, 0, { mode: 'start' })
    if (!('reason' in probe)) return
    if (probe.reason === 'outside') return { reason: 'outside-scope' } as const
    if (probe.reason === 'credential-file') return { reason: probe.reason } as const
  }

  return {
    'files.read': {
      scope: callerScope,
      async run({ caller, signal, scope: { environment }, input: { path } }) {
        const target = { caller, environment }
        const blocked = await refused(target, path)
        return blocked ?? services.use('fileWatching', target, (watching) => readOnce(watching, path, signal))
      }
    },
    'files.watch': {
      scope: callerScope,
      async open({ caller, signal, scope: { environment }, input: { path } }) {
        const target = { caller, environment }
        const blocked = await refused(target, path)
        if (blocked) return blocked
        const watching = services.until(signal, 'fileWatching', target)
        return 'reason' in watching
          ? watching
          : fileSource<PreviewRead>((on) => watching.file(path, on), watching.ended)
      }
    },
    'files.watch-folder': {
      scope: callerScope,
      async open({ caller, signal, scope: { environment }, input: { path: folder } }) {
        const found = await projectFileView(files, caller).stat(environment, folder)
        if ('reason' in found && found.reason === 'outside') {
          // Das Fenster folgt dem Verweis in der Umgebung, nie seinem Ziel außerhalb. Der Dienst
          // prüft vor jeder Auflistung neu, ob hier inzwischen ein erreichbarer Ordner liegt.
          if (!isOwner(caller) || (await files.resolve(environment, folder)).kind !== 'link')
            return { reason: 'outside-scope' }
        }
        const watching = services.until(signal, 'fileWatching', { caller, environment })
        return 'reason' in watching
          ? watching
          : fileSource<FolderListing>((on) => watching.folder(folder, on), watching.ended)
      }
    },
    'files.search': {
      scope: callerScope,
      async open({ caller, signal, scope: { environment }, input: { searchId = 0 } }) {
        const search = services.until(signal, 'fileSearch', { caller, environment })
        return 'reason' in search
          ? search
          : searchSource<FileSearchChunk>((on, wait) => search.start({}, searchId, on, wait), search.ended)
      }
    },
    'files.search-text': {
      scope: callerScope,
      async open({ caller, signal, scope: { environment }, input: { searchId = 0, query } }) {
        const search = services.until(signal, 'textSearch', { caller, environment })
        return 'reason' in search
          ? search
          : searchSource<TextSearchChunk>((on) => search.start({}, { searchId, query }, on), search.ended)
      }
    },
    'files.show-preview': {
      async scope({ caller, input: { slot, window } }) {
        const { environment } = caller
        const field = fieldOf(environment, slot, windowOf(caller, window))
        return 'reason' in field ? field : { environment, pageIncluded: field.included }
      },
      async run({ caller, signal, scope: { environment }, input: { slot, window, path } }) {
        const field = fieldOf(environment, slot, windowOf(caller, window))
        if ('reason' in field) return field
        const target = { caller, environment }
        if (isOwner(caller)) {
          const follow = followInField(services, target)
          field.show(path === undefined ? undefined : { root: environment, entry: path, ticketCopy: false }, follow)
        } else {
          // Ein Editor würde fremden Inhalt unter dem bisherigen Namen speichern. Nur dasselbe Feld neu lesen,
          // ohne eine laufende Anfrage des Fensters zu verdrängen (wie bei git.show-worktree-file).
          if (path === undefined) return { reason: 'not-visible' }
          const blocked = await refused(target, path)
          if (blocked) return blocked
          if (signal.aborted || !sameDocument(field.shown(), environment, path)) return { reason: 'not-visible' }
          field.showAgain()
        }
        return { ok: true, value: {} }
      }
    }
  }
}
