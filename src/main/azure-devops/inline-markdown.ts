/** Fließtext eines Blocks als Markdown (azure-devops/03): Stücke mit Format und Link zu Zeilen und Absätzen. */
import { hasAddress, safeInline } from './outside-text'

/** Ein Link gilt einmal: Nach einem Umbruch darin steht der Rest als Text, sonst wüchse die Datei mit jeder Zeile. */
export interface RunLink {
  href: string
}

interface TextRun {
  text: string
  bold: boolean
  italic: boolean
  code: boolean
  link?: RunLink
}
export type InlineRun = TextRun | 'break'

/** Ein Zaun, den der Code darin nicht beendet. Als Schleife: Ein Feld kann mehr Backticks haben als Argumente erlaubt sind. */
export function fenceFor(code: string, atLeast: number): string {
  let length = atLeast
  for (const [ticks] of code.matchAll(/`+/g)) length = Math.max(length, ticks.length + 1)
  return '`'.repeat(length)
}

function codeSpan(text: string): string {
  const fence = fenceFor(text, 1)
  const space = /^`|`$/.test(text) ? ' ' : ''
  return fence + space + text + space + fence
}

/** Leerzeichen stehen außerhalb der Zeichen: `** fett**` wäre kein fetter Text. */
function styled({ text, bold, italic, code }: TextRun): string {
  const core = text.trim()
  if (!core) return text
  const start = text.slice(0, text.indexOf(core))
  const end = text.slice(start.length + core.length)
  const marker = (bold ? '**' : '') + (italic ? '*' : '')
  if (code) return start + codeSpan(core) + end
  return marker ? start + marker + safeInline(core) + marker + end : safeInline(text)
}

const sameStyle = (one: TextRun, other: TextRun): boolean =>
  one.bold === other.bold && one.italic === other.italic && one.code === other.code && one.link === other.link

/** Leerraum zu einem Leerzeichen, auch über Stücke hinweg, und gleiche Stücke zu einem. */
function joined(runs: readonly TextRun[]): TextRun[] {
  const list: TextRun[] = []
  let space = true
  for (const run of runs) {
    const collapsed = run.text.replace(/\s+/g, ' ')
    const text: string = space ? collapsed.replace(/^ /, '') : collapsed
    if (!text) continue
    space = text.endsWith(' ')
    const last = list.at(-1)
    if (last && sameStyle(last, run)) last.text += text
    else list.push({ ...run, text })
  }
  return list
}

/** Endet der Text mit einer Adresse? Ein Renderer, der sie von selbst verlinkt, nähme das nächste Zeichen mit. */
const endsInAddress = (text: string): boolean => hasAddress(text.slice(text.lastIndexOf(' ') + 1))

function lineOf(runs: readonly TextRun[], used: Set<RunLink>): string {
  let line = ''
  let open: { link: RunLink; text: string } | undefined
  /** Ob davor eine Adresse als Text steht: Dann gehört ein Leerzeichen vor das nächste Stück, sonst gälte seine Maske nicht. */
  let address = false
  const close = (): void => {
    if (!open) return
    const core = open.text.trim()
    const asText = used.has(open.link) || !core
    line += asText ? open.text : `[${core}](${open.link.href})${/\s$/.test(open.text) ? ' ' : ''}`
    address &&= asText
    if (core) used.add(open.link)
    open = undefined
  }
  for (const run of joined(runs)) {
    if (open && open.link !== run.link) close()
    const gap = address && !run.text.startsWith(' ') ? ' ' : ''
    if (open) open.text += gap + styled(run)
    else {
      line += gap
      if (run.link) open = { link: run.link, text: styled(run) }
      else line += styled(run)
    }
    address = endsInAddress(run.text)
  }
  close()
  return line.trim()
}

/**
 * Die Absätze eines Blocks, jeder mit seinen Zeilen: Ein Umbruch trennt Zeilen, zwei trennen Absätze. `used` sind die
 * Links, die das Feld schon nennt.
 */
export function inlineMarkdown(runs: readonly InlineRun[], used: Set<RunLink>): string[][] {
  const lines: TextRun[][] = [[]]
  for (const run of runs) {
    if (run === 'break') lines.push([])
    else lines.at(-1)?.push(run)
  }
  const paragraphs: string[][] = [[]]
  for (const line of lines.map((parts) => lineOf(parts, used))) {
    if (line) paragraphs.at(-1)?.push(line)
    else if (paragraphs.at(-1)?.length) paragraphs.push([])
  }
  return paragraphs.filter((paragraph) => paragraph.length > 0)
}
