import { cellText } from './table-export'

export interface TableOrder {
  column: number
  descending: boolean
}

/** sort ist stabil. Gleich große Werte behalten ihre Reihenfolge aus der Quelle. */
export function orderRows(
  table: HTMLTableElement,
  original: HTMLTableRowElement[],
  order: TableOrder | undefined,
  locale: string
) {
  const rows = original.slice()
  if (order) {
    const { column, descending } = order
    const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' })
    const values = new Map(rows.map((row) => [row, cellText(row.cells[column]!)]))
    rows.sort((a, b) => collator.compare(values.get(a)!, values.get(b)!) * (descending ? -1 : 1))
  }
  const body = table.querySelector('tbody')
  if (body) {
    for (const row of rows) body.append(row)
    // Beim Versetzen der Zeilen löst der Browser bestehende DOM-Ranges aus den Zellen.
    table.dispatchEvent(new Event('table-reordered', { bubbles: true }))
  }
  for (const header of table.querySelectorAll('th')) {
    if (order?.column === header.cellIndex)
      header.setAttribute('aria-sort', order.descending ? 'descending' : 'ascending')
    else header.removeAttribute('aria-sort')
  }
}

type Actions = {
  sort: (column: number) => void
  select: (cell: HTMLTableCellElement) => void
  copy: (cell: HTMLTableCellElement) => void
}

function navigate(event: KeyboardEvent, cell: HTMLTableCellElement, table: HTMLTableElement, actions: Actions) {
  if (event.target !== cell) return
  const row = cell.parentElement
  if (!(row instanceof HTMLTableRowElement)) return
  const index = cell.cellIndex
  switch (event.key) {
    case 'Enter':
    case ' ':
      if (cell.tagName === 'TH') actions.sort(index)
      else actions.copy(cell)
      break
    case 'ArrowDown':
      table.rows[row.rowIndex + 1]?.cells[index]?.focus()
      break
    case 'ArrowUp':
      table.rows[row.rowIndex - 1]?.cells[index]?.focus()
      break
    case 'ArrowRight':
      row.cells[index + 1]?.focus()
      break
    case 'ArrowLeft':
      row.cells[index - 1]?.focus()
      break
    case 'Home':
      row.cells[0]?.focus()
      break
    case 'End':
      row.cells[row.cells.length - 1]?.focus()
      break
    default:
      return
  }
  event.preventDefault()
  event.stopPropagation()
}

function cellOf(event: Event) {
  return event.target instanceof Element ? event.target.closest<HTMLTableCellElement>('th,td') : null
}

export function bindTable(table: HTMLTableElement, actions: Actions, sortLabel: string) {
  // Eine Tabstation, die übrigen Zellen erreicht die Tastatur mit Pfeilen.
  for (const cell of table.querySelectorAll('td')) cell.tabIndex = -1
  let current = table.querySelector('td')
  if (current) current.tabIndex = 0
  for (const header of table.querySelectorAll('th')) {
    header.tabIndex = 0
    header.title = sortLabel
  }
  function select(event: Event) {
    const cell = cellOf(event)
    if (!cell || cell.tagName !== 'TD') return
    if (current) current.tabIndex = -1
    cell.tabIndex = 0
    current = cell
    actions.select(cell)
  }
  function click(event: MouseEvent) {
    if (event.target instanceof Element && event.target.closest('a,button,input')) return
    const cell = cellOf(event)
    if (cell?.tagName === 'TH') actions.sort(cell.cellIndex)
    else cell?.focus()
  }
  function key(event: KeyboardEvent) {
    const cell = cellOf(event)
    if (cell) navigate(event, cell, table, actions)
  }
  table.addEventListener('keydown', key)
  table.addEventListener('click', click)
  table.addEventListener('focusin', select)
  return () => {
    table.removeEventListener('keydown', key)
    table.removeEventListener('click', click)
    table.removeEventListener('focusin', select)
  }
}
