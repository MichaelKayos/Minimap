import { drawingAttribute, staticSvg, type DrawingPart } from '../../../shared/diagram-file'
import { fileReasonText } from '../../../shared/file-problem'
import { m } from '../composables/use-i18n'
import type { DocumentImage } from './document-image'

/**
 * Warum das Speichern eines Diagramms scheiterte (infrastructure/27, aus `use-diagram-export.ts`): ein
 * Bild, das sich nicht zeichnen ließ, oder der Grund der Datei.
 */
export function exportProblem(reason: 'invalid' | Parameters<typeof fileReasonText>[0]): string {
  const words = m()
  return reason === 'invalid' ? words.diagrams.failed : fileReasonText(reason, words.failures.file)
}

/** CSS-Variablen im Dokument auflösen, damit die eigenständige Zeichnung ihr Theme behält. */
function attributesOf(element: Element) {
  const values: Record<string, string> = {}
  for (const attr of element.attributes) {
    if (drawingAttribute.test(attr.name)) values[attr.name] = attr.value
  }
  const styles = getComputedStyle(element)
  for (const name of [
    'fill',
    'stroke',
    'color',
    'font-size',
    'font-family',
    'font-style',
    'font-weight',
    'stop-color'
  ]) {
    const value = styles.getPropertyValue(name)
    if (value && !value.includes('var(')) values[name] = value
  }
  return values
}

function collect(node: Node, parts: DrawingPart[]) {
  if (node.nodeType === Node.TEXT_NODE && node.textContent) parts.push(node.textContent)
  if (!(node instanceof Element)) return
  parts.push({ tag: node.localName, attributes: attributesOf(node) })
  for (const child of node.childNodes) collect(child, parts)
  parts.push(null)
}

export function diagramParts(svg: SVGSVGElement): DrawingPart[] {
  const attributes = attributesOf(svg)
  const parts: DrawingPart[] = [{ tag: 'svg', attributes }]
  const fill = getComputedStyle(svg).getPropertyValue('--pele-bg').trim()
  if (fill) parts.push({ tag: 'rect', attributes: { fill, width: '100%', height: '100%' } }, null)
  for (const child of svg.childNodes) collect(child, parts)
  parts.push(null)
  return parts
}

/** Nur die selbst erzeugte, passive Fassung wird als Bild geöffnet. */
export async function diagramPicture(svg: SVGSVGElement, title: string): Promise<DocumentImage | undefined> {
  const source = staticSvg(diagramParts(svg))
  if (!source) return undefined
  const blob = new Blob([source], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  const element = new Image()
  element.src = url
  try {
    await element.decode()
    return { element, url, blob, alt: title, title: '' }
  } catch {
    URL.revokeObjectURL(url)
    return undefined
  }
}
