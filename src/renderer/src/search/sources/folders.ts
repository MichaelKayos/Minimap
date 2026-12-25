/**
 * Die Quelle „Ordner“ auf der Startseite (suche/05, Q26): die zuletzt geöffneten
 * Ordner, ohne Eingabe alle, mit Eingabe unscharf nach Namen. Öffnen wie ein
 * Klick auf der Startseite.
 */
import type { RecentEnvironment } from '../../../../shared/environment'
import { queryPieces } from '../../util/fuzzy'
import type { SearchHit, SearchSource } from '../app-search'
import { rankByMatch } from '../match'

interface FolderSourceInput {
  /** Die zuletzt geöffneten Ordner, das Neueste zuerst; erst beim Suchen gelesen. */
  folders(): readonly RecentEnvironment[]
  open(path: string): void
}

export function folderSource({ folders, open }: FolderSourceInput): Omit<SearchSource, 'search'> & {
  search(query: string, signal?: AbortSignal): SearchHit[]
} {
  const hitOf = (folder: RecentEnvironment, parts: SearchHit['parts']): SearchHit => ({
    id: folder.path,
    source: 'folders',
    parts,
    icon: 'folder',
    context: folder.path,
    faded: !!folder.missing
  })
  return {
    id: 'folders',
    search: (query) =>
      rankByMatch(folders(), ({ name }) => name, queryPieces(query)).map(({ item, match }) => hitOf(item, match.parts)),
    open: (hit) => open(hit.id)
  }
}
