/** Flache Folge von öffnenden Elementen, Text und Abschlüssen (null). Keine freien XML-Fragmente. */
export type DrawingPart = { tag: string; attributes: Record<string, string> } | string | null

const tags =
  /^(svg|defs|g|title|desc|path|circle|ellipse|line|polygon|polyline|rect|text|tspan|clipPath|marker|linearGradient|radialGradient|stop|pattern|mask)$/
export const drawingAttribute =
  /^(id|viewBox|preserveAspectRatio|x|y|x1|y1|x2|y2|cx|cy|dx|dy|r|rx|ry|width|height|d|transform|points|fill|fill-rule|fill-opacity|stroke|stroke-width|stroke-linecap|stroke-linejoin|stroke-dasharray|stroke-dashoffset|stroke-opacity|opacity|text-anchor|dominant-baseline|alignment-baseline|font-family|font-size|font-weight|font-style|text-decoration|color|offset|stop-color|stop-opacity|markerWidth|markerHeight|refX|refY|orient|marker-start|marker-end|clip-path|mask|patternUnits|gradientUnits)$/

const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

function openingTag(tag: string, attributes: Record<string, string>) {
  if (!tags.test(tag)) return undefined
  let value = tag === 'svg' ? '<svg xmlns="http://www.w3.org/2000/svg"' : '<' + tag
  for (const [key, content] of Object.entries(attributes)) {
    if (!drawingAttribute.test(key) || /[\\{};@]/.test(content)) return undefined
    if (/url|\/\*/i.test(content) && !/^url\(#[\w.-]+\)$/.test(content)) return undefined
    value += ' ' + key + '="' + escape(content) + '"'
  }
  return value + '>'
}

function element(part: DrawingPart, stack: string[]) {
  if (part === null) {
    const tag = stack.pop()
    return tag ? '</' + tag + '>' : undefined
  }
  if (typeof part === 'string') return escape(part)
  if ((part.tag === 'svg') !== (stack.length === 0)) return undefined
  stack.push(part.tag)
  return openingTag(part.tag, part.attributes)
}

export function staticSvg(parts: DrawingPart[]): string | undefined {
  const stack: string[] = []
  let output = ''
  for (const part of parts) {
    if (output && !stack.length) return undefined
    const value = element(part, stack)
    if (!value || stack.length > 128) return undefined
    output += value
    if (output.length > 4_000_000) return undefined
  }
  return output.startsWith('<svg ') && !stack.length ? output : undefined
}
