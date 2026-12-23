import { isSimplePage, type SimplePage } from '../frame/pages'

const page = 'pullRequests'

export function isRequestsPage(kind: string): boolean {
  return kind === page && isSimplePage(page)
}

/** Über die Seitenliste prüfen, bevor die Navigation die laufende Instanz prüft. */
export function openRequests(actions: { openPage(kind: SimplePage): Promise<boolean> }) {
  return isSimplePage(page) && actions.openPage(page)
}
