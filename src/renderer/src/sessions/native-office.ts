import { Unzip, UnzipInflate } from 'fflate'
import { maxContextBytes } from '../../../shared/sessions/native-context'

// Nur Text aus den ausdrücklich unterstützten Teilen. Externe Beziehungen, Makros,
// Anlagen und Formatierungen werden weder geladen noch ausgewertet.
function unpack(bytes: Uint8Array, workbook: boolean) {
  const parts = new Map<string, string>()
  const wanted = workbook
    ? /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/
    : /^word\/document\.xml$/
  let remaining = maxContextBytes
  let pending = 0
  let failed = false
  const archive = new Unzip((file) => {
    if (!wanted.test(file.name)) return
    if (parts.has(file.name) || parts.size >= 128) {
      failed = true
      return
    }
    parts.set(file.name, '')
    pending++
    const decoder = new TextDecoder('utf-8', { fatal: true })
    let xml = ''
    file.ondata = (error, data, final) => {
      if (error || (remaining -= data.length) < 0) {
        failed = true
        return
      }
      xml += decoder.decode(data, { stream: !final })
      if (final) {
        pending--
        parts.set(file.name, xml)
      }
    }
    file.start()
  })
  archive.register(UnzipInflate)
  for (let i = 0; i < bytes.length && !failed; i += 4096)
    archive.push(bytes.subarray(i, i + 4096), i + 4096 >= bytes.length)
  return failed || pending ? undefined : parts
}

function parse(parts: Map<string, string>, path: string) {
  const source = parts.get(path)
  if (!source || /<!DOCTYPE|<!ENTITY/i.test(source)) return
  const xml = new DOMParser().parseFromString(source, 'application/xml')
  if (!xml.getElementsByTagName('parsererror').length) return xml
}
function elements(root: Document | Element, tag: string) {
  return Array.from(root.querySelectorAll('*')).filter((node) => node.localName.split(':').at(-1) === tag)
}
function runs(element: Element) {
  return elements(element, 't')
    .map((node) => node.textContent)
    .join('')
}
function cellValue(cell: Element, strings: string[]) {
  const type = cell.getAttribute('t')
  if (type === 'inlineStr') return runs(cell)
  const raw = elements(cell, 'v')[0]?.textContent
  if (type === 's') return raw ? strings[Number(raw)] : undefined
  // Formeln können Pfade und Angaben aus ausgeblendeten Blättern enthalten.
  return raw ?? ''
}
function sheetText(sheet: Document, strings: string[], budget: number) {
  const cells: string[] = []
  let size = 0
  for (const cell of elements(sheet, 'c')) {
    const value = cellValue(cell, strings)
    if (value === undefined) return
    if (!value) continue
    const address = cell.getAttribute('r')
    if (!address || (size += address.length + value.length + 2) > budget) return
    cells.push(address + '=' + JSON.stringify(value))
  }
  return cells.join('\n')
}
function worksheet(parts: Map<string, string>, path: string | null | undefined) {
  if (!path) return
  const key = path.startsWith('/') ? path.slice(1) : 'xl/' + path
  if (/^xl\/worksheets\/sheet\d+\.xml$/.test(key)) return parse(parts, key)
}
function workbookText(parts: Map<string, string>) {
  const book = parse(parts, 'xl/workbook.xml')
  const rels = parse(parts, 'xl/_rels/workbook.xml.rels')
  if (!book || !rels) return
  const paths = new Map(
    elements(rels, 'Relationship').map((rel) => [rel.getAttribute('Id'), rel.getAttribute('Target')])
  )
  const shared = parse(parts, 'xl/sharedStrings.xml')
  const strings = shared ? elements(shared, 'si').map(runs) : []
  let result = ''
  for (const sheet of elements(book, 'sheet')) {
    const state = sheet.getAttribute('state')
    if (state && state !== 'visible') continue
    const xml = worksheet(parts, paths.get(sheet.getAttribute('r:id')))
    if (!xml) return
    const cells = sheetText(xml, strings, maxContextBytes - result.length)
    if (cells === undefined) return
    if (cells) result += '[' + sheet.getAttribute('name') + ']\n' + cells + '\n'
  }
  return result
}

export function officeText(bytes: Uint8Array, name: string) {
  const workbook = /\.xlsx$/i.test(name)
  const parts = unpack(bytes, workbook)
  if (!parts) return
  if (workbook) return workbookText(parts)
  const doc = parse(parts, 'word/document.xml')
  if (doc) return elements(doc, 'p').map(runs).join('\n')
}
