import type { ImportItem, ImportDecision } from '../../../shared/outside-import'
type Choice = ImportDecision['choice']
export interface PlanRow {
  item: ImportItem
  selected: boolean
  choice: Choice
  approved: boolean
}
export function createRows(items: ImportItem[], choice: Choice): PlanRow[] {
  return items.map((item) => ({
    item,
    selected:
      !item.deselected &&
      !item.sensitive &&
      (item.status === 'pending' || (item.directory && item.conflict === 'none')),
    choice: item.conflict === 'none' ? 'ask' : choice,
    approved: false
  }))
}
export function changeSelection(rows: PlanRow[], index: number, selected: boolean) {
  const row = rows[index]
  if (!row) return
  row.selected = selected
  row.approved = false
  if (!row.item.directory) return
  for (const child of rows.slice(index + 1)) {
    if (!child.item.target.startsWith(row.item.target + '/')) break
    child.selected = selected && !child.item.sensitive && (child.item.status === 'pending' || child.item.directory)
    child.approved = false
  }
}
export function visibleRows(rows: PlanRow[], collapsed: Set<string>) {
  let hidden: string | undefined
  const visible: number[] = []
  rows.forEach(({ item }, index) => {
    if (hidden && item.target.startsWith(hidden)) return
    hidden = item.directory && collapsed.has(item.target) ? item.target + '/' : undefined
    visible.push(index)
  })
  return visible
}
export function applyChoice(rows: PlanRow[], choice: Choice) {
  for (const row of rows) {
    if (row.item.conflict === 'none' || row.item.status !== 'pending') continue
    row.choice = choice
    row.approved = false
  }
}
export function localOverwrite(row: PlanRow) {
  return row.item.conflict === 'local' && row.choice === 'overwrite'
}
export function decisions(rows: PlanRow[]): ImportDecision[] | undefined {
  const entries: ImportDecision[] = []
  for (const [index, row] of rows.entries()) {
    if (!row.selected || row.item.status !== 'pending') continue
    if (row.item.conflict !== 'none' && row.choice === 'ask') return undefined
    if (localOverwrite(row) && !row.approved) return undefined
    entries.push({ index, choice: row.choice, confirmed: row.item.sensitive || row.approved })
  }
  return entries
}
export function totals(rows: PlanRow[]) {
  let bytes = 0,
    files = 0,
    conflicts = 0
  for (const row of rows) {
    if (!row.selected || row.item.status !== 'pending' || row.choice === 'skip') continue
    if (row.item.conflict !== 'none') conflicts++
    if (!row.item.directory) {
      files++
      bytes += row.item.size
    }
  }
  return { files, bytes, conflicts }
}
export function patterns(value: string) {
  return value
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
}
export function bytesLabel(value: number) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const index = Math.min(units.length - 1, Math.floor(Math.log10(Math.max(1, value)) / 3))
  return (
    new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value / 1000 ** index) + ' ' + units[index]
  )
}
