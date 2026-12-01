/**
 * Das Ziehen einer Datei aus dem Baum aufs Terminal. In den gezogenen Daten
 * liegt nur eine zufällige Marke. Was eingefügt wird, merkt sich das Fenster
 * selbst: Daten von außen kann jedes Programm beliebig füllen.
 */
const DRAG_TYPE = 'application/x-minimap-file'

/** Der neueste Zug. Er darf stehen bleiben: Seine Marke trägt nichts anderes. */
let latest: { token: string; mention: string; path: string } | undefined

/** `path`: relativ zur Umgebung, für die Vorschau. */
export function startFileDrag(data: DataTransfer, mention: string, path: string): void {
  latest = { token: crypto.randomUUID(), mention, path }
  data.setData(DRAG_TYPE, latest.token)
  data.effectAllowed = 'copy'
}

/** Schon beim Darüberziehen: Die Daten selbst sind erst beim Loslassen lesbar. */
export function isFileDrag(data: DataTransfer | null): boolean {
  return !!data?.types.includes(DRAG_TYPE)
}

/** Der Zug aus dem Baum dieses Fensters, dessen Marke `data` trägt. */
function ownDrag(data: DataTransfer | null): typeof latest {
  const token = data?.getData(DRAG_TYPE)
  return token && token === latest?.token ? latest : undefined
}

/** Beim Loslassen. `undefined`: Das kommt nicht aus dem Baum dieses Fensters. */
export function droppedMention(data: DataTransfer | null): string | undefined {
  return ownDrag(data)?.mention
}

/** Beim Loslassen am Rand. `undefined`: Das kommt nicht aus dem Baum dieses Fensters. */
export function droppedPath(data: DataTransfer | null): string | undefined {
  return ownDrag(data)?.path
}
