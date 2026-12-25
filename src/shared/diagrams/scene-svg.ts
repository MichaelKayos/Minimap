/**
 * Zeichnet eine Szene als SVG-Inhalt. Nur Attribute, kein CSS, kein Skript und kein Verweis nach außen, damit jeder
 * Betrachter und jeder Konverter dasselbe zeigt. Jeder Text ist maskiert.
 *
 * Der Fokus hebt Teile hervor, indem er die übrigen abblendet: Ihr Text bleibt ganz stehen und lesbar, verliert aber
 * Farbe und Abstufung. Die Anordnung bleibt gleich, damit der Leser einer Story sich nicht bei jedem Schritt neu zurechtfindet.
 */
import {
  boxTextHeight,
  labelType,
  hasKindRow,
  LINE,
  strongIn,
  TEXT,
  type Scene,
  type SceneBox,
  type SceneGroup,
  type SceneLabel,
  type SceneLine
} from './scene'
import { DIAGRAM_MONO, escapeXml, THEME_COLORS, type DiagramTheme } from './theme'
import { textWidth } from './wrap-text'

/** Zurückgenommenes: Text bleibt über 4,5 : 1, Rahmen und Linien treten weiter zurück. */
const FAINT = { text: 0.66, shape: 0.4 }

/** Was ohne Beleg ist, Kasten wie Linie, ist so gestrichelt. */
export const ASSUMED_DASH = '6 4'

const dimmed = (strength: number, content: string) => `<g opacity="${strength}">${content}</g>`

/** Die Grundlinie einer Zeile, die bei `top` beginnt. */
const baseline = (top: number, line: number, size: number) => Math.round(top + line / 2 + size * 0.35)

/** Die Pfeilspitzen; ein eigenständiges Bild braucht sie einmal in `<defs>`. */
export function arrowMarkers(theme: DiagramTheme): string {
  const { line, tone } = THEME_COLORS[theme]
  const marker = (id: string, fill: string, size: number) =>
    `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="${size}" markerHeight="${size}" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${fill}"/></marker>`
  return marker('arrow', line, 7) + marker('arrow-focus', tone.focus, 5)
}

/** Der Inhalt eines `<svg>` für `scene`; `assumption` ist das Wort für eine Angabe ohne Beleg. */
export function sceneSvg(
  scene: Scene,
  { theme, focus, assumption }: { theme: DiagramTheme; focus: readonly string[]; assumption: string }
): string {
  const color = THEME_COLORS[theme]
  const strong = strongIn(scene, focus)
  const text = (x: number, y: number, body: string, fill: string, size: number, more = '') =>
    `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}"${more}>${escapeXml(body)}</text>`

  function boxShape(box: SceneBox): string {
    const main = box.tone === 'focus'
    const dash = box.assumed ? ` stroke-dasharray="${ASSUMED_DASH}"` : ''
    return `<rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="${box.tone === 'person' ? 22 : 8}" fill="${main ? color.focusFill : color.box}" stroke="${color.frame[box.tone]}" stroke-width="${main ? 2 : 1.5}"${dash}/>`
  }

  function boxText(box: SceneBox, isStrong: boolean): string {
    const x = box.centered ? box.x + box.width / 2 : box.x + TEXT.padX
    const anchor = box.centered ? ' text-anchor="middle"' : ''
    const { size, line } = labelType(box.tone)
    // Oben bündig, damit Art und Name in einer Reihe auf gleicher Höhe stehen.
    let top = box.y + (box.centered ? (box.height - boxTextHeight(box)) / 2 : TEXT.padY)
    const row = (body: string, height: number, type: number, fill: string, more = '') => {
      const drawn = text(x, baseline(top, height, type), body, fill, type, more + anchor)
      top += height
      return drawn
    }
    const mark = box.assumed
      ? `<tspan fill="${isStrong ? color.assumption : color.text}">${box.kind && ' · '}${escapeXml(assumption)}</tspan>`
      : ''
    const kind = `<text x="${x}" y="${baseline(top, LINE.kind, TEXT.kind)}" fill="${isStrong ? color.tone[box.tone] : color.text}" font-size="${TEXT.kind}"${anchor}>${escapeXml(box.kind)}${mark}</text>`
    if (hasKindRow(box)) top += LINE.kind
    const name = box.label.map((body) => row(body, line, size, color.text, ' font-weight="600"'))
    // Abgeblendet wäre der leise Ton zu blass zum Lesen; die Deckkraft stuft ihn schon ab.
    const quiet = isStrong ? color.muted : color.text
    const note =
      box.note === undefined ? '' : row(box.note, LINE.note, TEXT.note, quiet, ` font-family="${DIAGRAM_MONO}"`)
    top += LINE.gap
    return [
      hasKindRow(box) ? kind : '',
      ...name,
      note,
      ...box.body.map((body) => row(body, LINE.body, TEXT.body, quiet))
    ].join('')
  }

  function drawBox(box: SceneBox): string {
    const title = `<title>${escapeXml(box.title)}</title>`
    if (strong.box(box.id)) return `<g>${title}${boxShape(box)}${boxText(box, true)}</g>`
    return dimmed(FAINT.text, title + boxShape(box) + boxText(box, false))
  }

  function drawLabel({ area, action, protocol, place }: SceneLabel, isStrong: boolean): string {
    const middle = area.y + area.height / 2
    const [x, anchor] =
      place === 'beside'
        ? [area.x, '']
        : place === 'before'
          ? [area.x + area.width, ' text-anchor="end"']
          : [area.x + area.width / 2, ' text-anchor="middle"']
    const rows = [
      ...action.map((body) => ({ body, fill: color.text })),
      ...protocol.map((body) => ({ body, fill: isStrong ? color.muted : color.text }))
    ]
    // Um die Linie herum: Die Aktion endet knapp über ihr, das Protokoll beginnt darunter.
    const first = baseline(middle - (rows.length * LINE.edge) / 2, LINE.edge, TEXT.body)
    const yOf = (index: number) => {
      if (place !== 'around') return first + index * LINE.edge
      return index < action.length ? middle - 9 - (action.length - 1 - index) * LINE.edge : middle + 20
    }
    const drawn = rows.map(({ body, fill }, index) => text(x, yOf(index), body, fill, TEXT.body, anchor))
    return isStrong ? drawn.join('') : dimmed(FAINT.text, drawn.join(''))
  }

  // Nur so breit wie der Text, damit von der Linie möglichst viel stehen bleibt; nie blass, sonst schiene sie durch.
  function drawBackdrop({ area, action, protocol, place, backdrop }: SceneLabel): string {
    if (!backdrop) return ''
    const rows = [...action, ...protocol]
    const width = Math.min(area.width, Math.max(...rows.map((row) => textWidth(row, TEXT.body))) + 8)
    const height = rows.length * LINE.edge + 2
    const slack = area.width - width
    const x = area.x + (place === 'beside' ? -4 : place === 'before' ? slack + 4 : slack / 2)
    return `<rect x="${x}" y="${area.y + (area.height - height) / 2}" width="${width}" height="${height}" fill="${color.page}"/>`
  }

  function drawLine(line: SceneLine): string {
    const points = line.points.map(([x, y]) => `${x},${y}`).join(' ')
    const [stroke, width, arrow] = strong.named(line)
      ? [color.tone.focus, 2.5, 'arrow-focus']
      : [color.line, 1.5, 'arrow']
    const dash = line.assumed ? ` stroke-dasharray="${ASSUMED_DASH}"` : ''
    const drawn = `<title>${escapeXml(line.title)}</title><polyline points="${points}" fill="none" stroke="${stroke}" stroke-width="${width}"${dash} stroke-linejoin="round" marker-end="url(#${arrow})"/>`
    return strong.line(line) ? `<g>${drawn}</g>` : dimmed(FAINT.shape, drawn)
  }

  /** Eine Grenze ist so stark wie das, was sie enthält. */
  const groupIsStrong = (group: SceneGroup) =>
    strong.box(group.id) ||
    scene.boxes.some(
      ({ id, x, y }) =>
        strong.box(id) && x > group.x && x < group.x + group.width && y > group.y && y < group.y + group.height
    )
  const groupFrame = (group: SceneGroup) => {
    const frame = `<rect x="${group.x}" y="${group.y}" width="${group.width}" height="${group.height}" rx="8" fill="none" stroke="${color.boundary}" stroke-width="1.5" stroke-dasharray="3 4"/>`
    return groupIsStrong(group) ? frame : dimmed(FAINT.shape, frame)
  }
  const groupHead = (group: SceneGroup) => {
    const head = `<text x="${group.headX}" y="${group.y + 22}" fill="${color.text}" font-size="${TEXT.body}" font-weight="600">${escapeXml(group.label)}${group.kind && `<tspan fill="${color.muted}" font-weight="400"> · ${escapeXml(group.kind)}</tspan>`}</text>`
    return groupIsStrong(group) ? head : dimmed(FAINT.text, head)
  }

  // Genannte Linien zuletzt, damit keine andere über ihnen liegt.
  const lines = [
    ...scene.lines.filter((line) => !strong.named(line)),
    ...scene.lines.filter((line) => strong.named(line))
  ].map(drawLine)
  return [
    ...scene.groups.map(groupFrame),
    ...scene.guides.map((guide) => {
      const drawn = `<line x1="${guide.x}" y1="${guide.top}" x2="${guide.x}" y2="${guide.bottom}" stroke="${color.boundary}" stroke-dasharray="3 5"/>`
      return strong.box(guide.id) ? drawn : dimmed(FAINT.shape, drawn)
    }),
    ...(scene.guides.length ? [] : lines),
    ...scene.lines.map(({ label }) => drawBackdrop(label)),
    ...scene.groups.map(groupHead),
    ...scene.lines.map((line) => drawLabel(line.label, strong.line(line))),
    // Im Ablauf liegt die Linie über dem Grund der Beschriftungen, sonst darunter.
    ...(scene.guides.length ? lines : []),
    ...scene.boxes.map(drawBox)
  ].join('')
}
