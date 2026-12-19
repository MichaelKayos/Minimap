/**
 * Was je Fenster Dateien, Vorschau, Suche und Checkout beobachtet: Der Zusammenbau reicht es an die Routen
 * (`ipc/routes/all.ts`). Jedes Teil hält seinen Zustand je Fenster und endet mit dessen Bereich.
 */
import { createExplorerWatch, createFileSearch, createPreviewWatch, createTextSearch } from '../explorer'
import { createBranchWatch, createCheckoutWatch } from '../git'
import type { TextSearch } from '../ports/text-search'

type PreviewParts = Parameters<typeof createPreviewWatch>[0]
type WatchParts = Parameters<typeof createExplorerWatch>[0] &
  Omit<PreviewParts, 'tickets'> & { previewTickets: PreviewParts['tickets']; textSearch: TextSearch }

export function explorerParts({ files, watcher, scopeOf, log, images, previewTickets, textSearch }: WatchParts) {
  const checkouts = createCheckoutWatch()
  return {
    explorers: createExplorerWatch({ files, watcher, scopeOf, log }),
    previews: createPreviewWatch({ files, images, scopeOf, log, tickets: previewTickets }),
    searches: createFileSearch(),
    texts: createTextSearch(textSearch),
    branches: createBranchWatch(checkouts),
    checkouts
  }
}
