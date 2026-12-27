export type TableFormat = 'markdown' | 'csv' | 'tsv'

function delimited(value: string, separator: string) {
  return value.includes(separator) || /["\r\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value
}

function markdownCell(value: string) {
  return value
    .replace(/[\\|*_~]/g, '\\$&')
    .replaceAll('<', '&lt;')
    .replace(/\r\n?|\n/g, '<br>')
}

/** Die sichtbare Reihenfolge, leere Zellen eingeschlossen. */
export function exportTable(rows: string[][], format: TableFormat) {
  if (format === 'markdown') {
    const lines = rows.map((row) => '| ' + row.map(markdownCell).join(' | ') + ' |')
    if (rows[0]) lines.splice(1, 0, '| ' + rows[0].map(() => '---').join(' | ') + ' |')
    return lines.join('\n')
  }
  const separator = format === 'csv' ? ',' : '\t'
  return rows.map((row) => row.map((value) => delimited(value, separator)).join(separator)).join('\r\n')
}

/** Die Originalzellen erhalten keine Schaltflächentexte. Ein Bild zählt mit seinem Alternativtext. */
export function cellText(cell: HTMLTableCellElement) {
  if (!cell.querySelector('img,br,[data-image-source],.remote-controls')) return cell.textContent
  const copy = cell.cloneNode(true)
  if (!(copy instanceof Element)) return ''
  for (const image of copy.querySelectorAll<HTMLElement>('[data-image-source]'))
    image.replaceWith(image.dataset['alt'] ?? '')
  for (const controls of copy.querySelectorAll('.remote-controls')) controls.remove()
  for (const image of copy.querySelectorAll('img')) image.replaceWith(image.alt)
  for (const br of copy.querySelectorAll('br')) br.replaceWith('\n')
  return copy.textContent
}

export function tableRows(table: HTMLTableElement) {
  return Array.from(table.querySelectorAll('tr'), (row) => Array.from(row.cells, cellText))
}
