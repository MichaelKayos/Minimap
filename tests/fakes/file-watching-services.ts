/** Der Dienst `fileWatching` über echten oder nachgebauten Dateien (dateien/95), für Tests von Explorer und Vorschau. */
import { createFileWatchings, type FileWatchingOf, type FileWatchingParts } from '../../src/main/explorer'
import { absolutePath, type AbsolutePath } from '../../src/shared/brands'
import { servicesOf } from './agent-board'
import { fakeFileWatcher } from './file-watcher'

export const fileWatchingServices = (
  {
    files,
    watcher = fakeFileWatcher(),
    log = { error: () => {} }
  }: Pick<FileWatchingParts, 'files'> & Partial<FileWatchingParts>,
  open?: () => readonly AbsolutePath[]
) => servicesOf({ fileWatching: { create: createFileWatchings({ files, watcher, log }) } }, open)

/** Der Dienst für ein Fenster, wie ihn die Fensterroute gibt: Dort fragt der Besitzer, und es zählt seine Umgebung. */
export function watchingOf(
  parts: Parameters<typeof fileWatchingServices>[0],
  environmentOf: () => AbsolutePath = () => absolutePath('/fenster')
): FileWatchingOf {
  const services = fileWatchingServices(parts)
  return (_page, signal) => {
    const target = { caller: { kind: 'owner' }, environment: environmentOf() } as const
    const service = services.until(signal, 'fileWatching', target)
    return 'reason' in service ? undefined : service
  }
}
