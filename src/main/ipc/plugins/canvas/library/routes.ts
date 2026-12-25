/**
 * Anfragen der Whiteboard-Bibliothek (whiteboards/06). Der Bereich „Projekt“ ist
 * die Umgebung des Fensters (ohne Umgebung scheitert die Anfrage), „Persönlich“
 * der Ordner `whiteboards/` im Profil.
 */
import type { AbsolutePath, EntryPath } from '../../../../../shared/brands'
import type { WhiteboardScope } from '../../../../../shared/contract/whiteboard-library'
import { whiteboardLibrary } from '../../../../../shared/contract/whiteboard-library'
import type { AppFiles } from '../../../../host'
import type { Disposable } from '../../../../ports/disposable'
import type { EnvironmentFiles } from '../../../../ports/environment-files'
import type { Connection } from '../../../../ports/connection'
import type { WhiteboardProfile } from '../../../../ports/whiteboard-profile'
import type { WindowRegistry } from '../../../../ports/window-registry'
import { createWhiteboardLibrary, PERSONAL_FOLDER, type WhiteboardPlace, type WhiteboardWatch } from './index'
import type { AppRouter } from '../../../sender'
import { environmentPathIn } from '../../../routes/window'

interface WhiteboardParts {
  files: EnvironmentFiles
  stored: WhiteboardProfile
  appFiles: Pick<AppFiles, 'file'>
  registry: Pick<WindowRegistry, 'environmentOf'>
  /** Der Wächter des Boards, das der Editor eines Fensters zeigt (whiteboard-canvas/01). */
  watch: WhiteboardWatch
  /** Ein Board des Projekts steht in seiner Datei (`canvas.saved`). */
  saved(environment: AbsolutePath, canvas: EntryPath): void
}

export function routeWhiteboardLibrary(router: AppRouter, parts: WhiteboardParts): Disposable {
  const { files, stored, appFiles, registry, watch, saved } = parts
  const environmentPathOf = environmentPathIn(registry)
  const library = createWhiteboardLibrary({
    files,
    stored,
    profile: { folder: appFiles.file(), boards: appFiles.file(PERSONAL_FOLDER) }
  })
  const placeOf = (scope: WhiteboardScope, sender: Pick<Connection, 'id'>): WhiteboardPlace =>
    scope === 'project' ? { scope, environment: environmentPathOf(sender) } : { scope }

  return router.area(whiteboardLibrary, {
    library: ({ scope }, sender) => library.library(placeOf(scope, sender)),
    read: ({ scope, path }, sender) => library.read(placeOf(scope, sender), path),
    save: async ({ scope, path, baseHash, text, create }, sender) => {
      const place = placeOf(scope, sender)
      const result = await library.save(place, { path, baseHash, text, create: create ?? false })
      // Ein persönliches Board meldet nichts: Sein Pfad im Profil geht das Projekt nichts an.
      if (result.kind === 'saved' && place.scope === 'project') saved(place.environment, path)
      return result
    },
    create: ({ scope, name }, sender) =>
      library.create(placeOf(scope, sender), name, registry.environmentOf(sender)?.path),
    previewFromTemplate: ({ scope, id }, sender) =>
      library.previewFromTemplate(placeOf(scope, sender), { id, environment: registry.environmentOf(sender)?.path }),
    createFromTemplate: ({ scope, name, id, hash }, sender) =>
      library.createFromTemplate(placeOf(scope, sender), name, {
        id,
        hash,
        environment: registry.environmentOf(sender)?.path
      }),
    setArchived: ({ scope, id, path, archived }, sender) =>
      library.setArchived(placeOf(scope, sender), { id, path }, archived),
    createGroup: ({ scope, name, parent }, sender) => library.createGroup(placeOf(scope, sender), { name, parent }),
    updateGroup: ({ scope, id, name, parent }, sender) =>
      library.updateGroup(placeOf(scope, sender), id, { name, parent }),
    dissolveGroup: ({ scope, id }, sender) => library.dissolveGroup(placeOf(scope, sender), id),
    setBoardGroup: ({ scope, id, path, group }, sender) =>
      library.setBoardGroup(placeOf(scope, sender), { id, path }, group),
    transferPreview: ({ from, path, to }, sender) =>
      library.transferPreview({ from: placeOf(from, sender), to: placeOf(to, sender), source: { id: path, path } }),
    transfer: ({ from, path, to, name, id, hash, group, move }, sender) =>
      library.transfer(
        { from: placeOf(from, sender), to: placeOf(to, sender), source: { id, path } },
        { name, hash, group, move }
      ),
    previewTemplate: ({ scope, path }, sender) =>
      library.previewTemplate(placeOf(scope, sender), {
        source: path,
        environment: registry.environmentOf(sender)?.path
      }),
    saveTemplate: ({ scope, path, name }, sender) =>
      library.saveTemplate(placeOf(scope, sender), {
        source: path,
        name,
        environment: registry.environmentOf(sender)?.path
      }),
    renameTemplate: ({ scope, id, name }, sender) => library.renameTemplate(placeOf(scope, sender), id, name),
    removeTemplate: ({ scope, id }, sender) => library.removeTemplate(placeOf(scope, sender), id),
    setView: ({ scope, view, pinned, order }, sender) =>
      library.setView(placeOf(scope, sender), view, { pinned, order }),
    show: ({ scope, path }, sender) => {
      // Ohne Umgebung gibt es kein Projekt; das persönliche Board liegt immer im Profil.
      const root = scope === 'project' ? registry.environmentOf(sender)?.path : appFiles.file(PERSONAL_FOLDER)
      if (root) watch.show(root, scope, path, sender)
    },
    watchFiles: ({ scope, path, files: paths }, sender) => {
      // Dateiknoten liegen in der Umgebung, auch auf einem persönlichen Board.
      const environment = registry.environmentOf(sender)?.path
      if (environment) watch.watchFiles(environment, scope, path, paths, sender)
    }
  })
}
