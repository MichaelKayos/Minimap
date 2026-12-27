/** Das fertige Bild: Titel, Stand, Zeichnung und Legende auf einer Fläche, als eigenständiges SVG. */
import type { DiagramProblem, DiagramWords } from './diagram-type'
import type { DiagramTarget } from './document'
import { strongIn, type Scene } from './scene'
import { arrowMarkers, ASSUMED_DASH, sceneSvg } from './scene-svg'
import { DIAGRAM_FONT, escapeXml, THEME_COLORS, type DiagramTheme } from './theme'
import { wrapText } from './wrap-text'

const PAD = 32
/** Der Rand ohne Überschrift, wenn das Bild in einer Seite steht, die ihren eigenen hat. */
const BARE_PAD = 2
const MIN_WIDTH = 720
const TITLE = { size: 28, line: 36 }
const ABOUT = { size: 15, line: 22 }
const TEXT = { size: 18, line: 26 }
const LEGEND = { size: 14, line: 26, mark: 29, gap: 26 }

export interface Picture {
  svg: string
  width: number
  height: number
  /** Die Zeile über das Bild: Sicht, ihr Titel und der Stand. */
  about: string
  /** Die hervorgehobenen Teile, ohne Fokus alle; bei fremden Zeichnern leer. */
  parts: readonly string[]
  /** Die Verbindungen als Sätze, für Leser ohne Bild. */
  links: readonly string[]
}

interface PictureOptions {
  words: DiagramWords
  theme: DiagramTheme
  revision: string
  /** Die Überschrift eines Schritts; ohne sie der Titel der Sicht. */
  title?: string
  /** Der Text eines Schritts, unter der Überschrift. */
  text?: string
  /** Nur Zeichnung und Legende: Überschrift und Stand nennt die Seite um das Bild. */
  bare?: boolean
}

/** Ein Zeichen und sein Wort für das, was im Bild nicht als Wort steht. */
function legendOf(scene: Scene, words: DiagramWords, theme: DiagramTheme): { mark: string; label: string }[] {
  const color = THEME_COLORS[theme]
  const swatch = (stroke: string, dash: string) =>
    `<rect y="-11" width="20" height="13" rx="3" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-dasharray="${dash}"/>`
  const arrow = (dash = '') =>
    `<line x1="0" y1="-5" x2="20" y2="-5" stroke="${color.line}" stroke-width="1.5"${dash} marker-end="url(#arrow)"/>`
  return [
    ...(scene.boxes.some(({ assumed }) => assumed)
      ? [{ mark: swatch(color.frame.system, ASSUMED_DASH), label: words.assumption }]
      : []),
    ...(scene.groups.some(({ kind }) => kind)
      ? [{ mark: swatch(color.boundary, '3 4'), label: words.legendBoundary }]
      : []),
    ...(scene.lines.some(({ label }) => label.protocol.length) ? [{ mark: arrow(), label: words.legendLink }] : []),
    ...(scene.lines.some(({ assumed }) => assumed)
      ? [{ mark: arrow(' stroke-dasharray="4 3"'), label: words.legendAssumedLink }]
      : [])
  ]
}

/** Ein Streifen des Bilds und die Höhe, die er braucht. */
interface Strip {
  svg: string
  height: number
}

/** Überschrift, Sicht mit Stand und der Text des Schritts. */
function headStrip(
  about: { title: string; line: string; text?: string | undefined },
  width: number,
  theme: DiagramTheme
): Strip {
  const color = THEME_COLORS[theme]
  const rows = [
    ...wrapText(about.title, width, TITLE.size, 3, true).map((body) => ({
      body,
      fill: color.text,
      ...TITLE,
      bold: true
    })),
    ...wrapText(about.line, width, ABOUT.size, 2).map((body) => ({ body, fill: color.muted, ...ABOUT, bold: false })),
    ...(about.text === undefined
      ? []
      : wrapText(about.text, Math.min(width, 860), TEXT.size, 16).map((body) => ({
          body,
          fill: color.text,
          ...TEXT,
          bold: false
        })))
  ]
  let y = 0
  const texts = rows.map(({ body, fill, size, line, bold }, index) => {
    // Etwas Luft vor der ersten Zeile des Textes.
    if (size === TEXT.size && rows[index - 1]?.size !== TEXT.size) y += 8
    const drawn = `<text y="${y + size}" fill="${fill}" font-size="${size}"${bold ? ' font-weight="600"' : ''}>${escapeXml(body)}</text>`
    y += line
    return drawn
  })
  return { svg: texts.join(''), height: y + 24 }
}

/** Die Legende, umgebrochen auf die Breite des Bilds. */
function legendStrip(scene: Scene, words: DiagramWords, width: number, theme: DiagramTheme): Strip {
  let [x, y] = [0, LEGEND.size]
  const entries = legendOf(scene, words, theme).map(({ mark, label }) => {
    const step = LEGEND.mark + label.length * LEGEND.size * 0.6 + LEGEND.gap
    if (x > 0 && x + step > width) {
      x = 0
      y += LEGEND.line
    }
    const word = `<text x="${LEGEND.mark}" fill="${THEME_COLORS[theme].muted}" font-size="${LEGEND.size}">${escapeXml(label)}</text>`
    const drawn = `<g transform="translate(${x} ${y})">${mark}${word}</g>`
    x += step
    return drawn
  })
  return { svg: entries.join(''), height: y + 4 }
}

/** Setzt Kopf, Zeichnung und Legende untereinander. */
function sheet(
  body: string,
  size: { width: number; height: number },
  frame: { width: number; pad: number; title: string; theme: DiagramTheme },
  { head, legend }: { head: Strip; legend: Strip | undefined }
): Pick<Picture, 'svg' | 'height'> {
  const { width, pad, title, theme } = frame
  const bodyY = pad + head.height
  const legendY = bodyY + size.height + 24
  const height = Math.ceil(legend ? legendY + legend.height + pad : bodyY + size.height + pad)
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" font-family="${DIAGRAM_FONT}">`,
    `<title>${escapeXml(title)}</title>`,
    `<defs>${arrowMarkers(theme)}</defs>`,
    `<rect width="${width}" height="${height}" fill="${THEME_COLORS[theme].page}"/>`,
    `<g transform="translate(${pad} ${pad})">${head.svg}</g>`,
    `<g transform="translate(${(width - size.width) / 2} ${bodyY})">${body}</g>`,
    legend ? `<g transform="translate(${pad} ${legendY})">${legend.svg}</g>` : '',
    '</svg>'
  ].join('')
  return { svg, height }
}

/** Die gezeigten Teile, die der Fokus nicht zurücknimmt, und die Verbindungen als Sätze. */
function contentOf(scene: Scene | undefined, focus: readonly string[]): Pick<Picture, 'parts' | 'links'> {
  if (!scene) return { parts: [], links: [] }
  const strong = strongIn(scene, focus)
  return {
    parts: [
      ...scene.boxes.filter(({ id }) => strong.box(id)).map(({ id }) => id),
      ...scene.lines.filter(strong.line).flatMap(({ ids }) => ids)
    ],
    links: scene.lines.map(({ title }) => title)
  }
}

/** Zeichnet eine Stelle eines Diagramms als Bild. */
export async function drawPicture(target: DiagramTarget, options: PictureOptions): Promise<Picture | DiagramProblem> {
  const { words, theme } = options
  const drawing = await target.diagram.draw(target.view.id, { words, theme })
  if ('reason' in drawing) return drawing
  const scene = 'scene' in drawing ? drawing.scene : undefined
  const size = 'scene' in drawing ? drawing.scene : drawing
  const body =
    'scene' in drawing
      ? sceneSvg(drawing.scene, { theme, focus: target.focus, assumption: words.assumption })
      : drawing.svg
  const pad = options.bare ? BARE_PAD : PAD
  const width = Math.ceil(Math.max(size.width + 2 * pad, options.bare ? 0 : MIN_WIDTH))
  const inner = width - 2 * pad

  const title = options.title ?? drawing.title
  const revision = words.revision(options.revision)
  const joined = (...parts: string[]) => parts.filter(Boolean).join(' · ')
  // Unter der Überschrift eines Schritts steht auch, welche Sicht er zeigt.
  const line = joined(drawing.subtitle, title === drawing.title ? '' : drawing.title, revision)
  const head = options.bare ? { svg: '', height: 0 } : headStrip({ title, line, text: options.text }, inner, theme)
  const legend = scene ? legendStrip(scene, words, inner, theme) : undefined
  return {
    ...sheet(body, size, { width, pad, title, theme }, { head, legend }),
    ...contentOf(scene, target.focus),
    width,
    about: joined(drawing.subtitle, drawing.title, revision)
  }
}
