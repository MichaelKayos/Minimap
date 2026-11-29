/**
 * Das Ziehen einer Datei aus dem Baum aufs Terminal. In den gezogenen Daten
 * liegt nur eine zufällige Marke. Was eingefügt wird, merkt sich das Fenster
 * selbst: Daten von außen kann jedes Programm beliebig füllen.
 */
const DRAG_TYPE = 'application/x-minimap-file'

/** Der neueste Zug. Er darf stehen bleiben: Seine Marke trägt nichts anderes. */
let latest: { token: string; mention: string } | undefined

export function startFileDrag(data: DataTransfer, mention: string): void {
  latest = { token: crypto.randomUUID(), mention }
  data.setData(DRAG_TYPE, latest.token)
  data.effectAllowed = 'copy'
}

/** Schon beim Darüberziehen: Die Daten selbst sind erst beim Loslassen lesbar. */
export function isFileDrag(data: DataTransfer | null): boolean {
  return !!data?.types.includes(DRAG_TYPE)
}

/** Beim Loslassen. `undefined`: Das kommt nicht aus dem Baum dieses Fensters. */
export function droppedMention(data: DataTransfer | null): string | undefined {
  const token = data?.getData(DRAG_TYPE)
  return token && token === latest?.token ? latest.mention : undefined
}
