/**
 * Der Aufbau des Textes eines Tickets (`markdown.ts`): welche Teile das Board
 * liest und welche nur Text sind (Code-Blöcke, „Comments“), die Kriterien als
 * Checklisten-Zeilen und die `##`-Abschnitte davor.
 */
import type { Criterion, TicketSection } from './model'
import { readCheckPlan, planLine, type CheckPlan } from './check-plan'
import { readEvidence } from './evidence'

/** Ein Abschnitt für Kommentare: Was darin steht, gehört nicht zu den Angaben des Tickets. */
export const COMMENTS_HEADING = /^##[ \t]+(?:Comments|Kommentare)[ \t]*$/i

/**
 * Der Text ohne Code-Blöcke und ohne den Abschnitt „Comments“: Diese Teile
 * werden zu Leerzeichen, Zeilen und Stellen bleiben gleich. Nur im Rest
 * stehen Status, Abhängigkeiten und Kriterien; dieselben Zeilen in einem
 * Kommentar oder Beispiel sind Text.
 */
export function ticketPart(body: string): string {
  let masked = ''
  let at = 0
  // Ein Code-Block kann in „Comments“ liegen: Nach dem Anfang sortiert, zählt von ihm nur, was noch nicht ausgeblendet ist.
  for (const [from, to] of skippedRanges(body).sort(([a], [b]) => a - b)) {
    if (to <= at) continue
    const start = Math.max(from, at)
    masked += body.slice(at, start) + body.slice(start, to).replace(/[^\n]/g, ' ')
    at = to
  }
  return masked + body.slice(at)
}

/** Wo ein offener Code-Block und ein offener Abschnitt „Comments“ beginnen, beim Lesen Zeile für Zeile. */
interface SkipScan {
  skipped: [number, number][]
  fence?: number | undefined
  comments?: number | undefined
}

/** Eine Zaun-Zeile öffnet einen Code-Block oder schließt den offenen samt dieser Zeile. */
function onFence(scan: SkipScan, offset: number, end: number): void {
  if (scan.fence === undefined) scan.fence = offset
  else {
    scan.skipped.push([scan.fence, end])
    scan.fence = undefined
  }
}

/** Eine Überschrift (`#` oder `##`) schließt einen offenen Abschnitt „Comments“ und öffnet vielleicht einen neuen. */
function onHeading(scan: SkipScan, line: string, offset: number): void {
  if (scan.comments !== undefined) scan.skipped.push([scan.comments, offset])
  scan.comments = COMMENTS_HEADING.test(line) ? offset : undefined
}

/** Die Bereiche, die `ticketPart` ausblendet: Code-Blöcke und Abschnitte „Comments“, beide bis zum Ende, wenn nichts sie schließt. */
function skippedRanges(body: string): [number, number][] {
  const scan: SkipScan = { skipped: [] }
  let offset = 0
  for (const line of body.split('\n')) {
    if (/^[ \t]*(?:```|~~~)/.test(line)) onFence(scan, offset, offset + line.length)
    else if (scan.fence === undefined && /^#{1,2}[ \t]/.test(line)) onHeading(scan, line, offset)
    offset += line.length + 1
  }
  if (scan.fence !== undefined) scan.skipped.push([scan.fence, body.length])
  if (scan.comments !== undefined) scan.skipped.push([scan.comments, body.length])
  return scan.skipped
}

/** Checklisten-Zeilen, in der Reihenfolge der Datei. */
const CRITERION = /^([ \t]*[-*] \[)([ xX])(\] )(.*)$/gm
/** Die Checklisten-Zeilen, die Kriterien sind (siehe `ticketPart`), mit ihrer Stelle im Text. */
export function criterionMatches(body: string): RegExpMatchArray[] {
  return [...ticketPart(body).matchAll(CRITERION)]
}

/** Leser und Schreiber behandeln die unmittelbar folgenden Angaben als Teil
 * des Kriteriums. Auch ein ungültiger Beleg darf beim Löschen nicht zum
 * vorherigen Kriterium wandern. Fremde Zeilen bleiben unangetastet. */
export function criterionBlock(body: string, match: RegExpMatchArray) {
  let end = match.index! + match[0].length
  const indent = /^[ \t]*/.exec(match[0])![0] + '  - '
  const evidence: NonNullable<Criterion['evidence']> = []
  const plans: { start: number; end: number; value: CheckPlan | undefined }[] = []
  while (body.startsWith('\n' + indent, end)) {
    const start = end + 1 + indent.length
    const newline = body.indexOf('\n', start)
    const until = newline < 0 ? body.length : newline
    const line = body.slice(start, until)
    if (line.startsWith('Beleg:')) {
      const report = readEvidence(line.slice('Beleg:'.length))
      if (report) evidence.push(report)
    } else if (line.startsWith('Prüfung:'))
      plans.push({ start: end, end: until, value: readCheckPlan(line.slice('Prüfung:'.length)) })
    else break
    end = until
  }
  return { end, evidence, indent, plans }
}

export function criteriaOf(body: string): Criterion[] {
  return criterionMatches(body).map((match) => {
    const { evidence, plans } = criterionBlock(body, match)
    const plan = plans.length === 1 ? plans[0]?.value : undefined
    return {
      checked: match[2] !== ' ',
      label: (match[4] ?? '').trim(),
      ...(evidence.length && { evidence }),
      ...(plan && { plan })
    }
  })
}

/** Ersetzt nur die Planzeile. Mehrdeutige Altstände werden erst beim ausdrücklichen Speichern bereinigt. */
export function replacePlan(body: string, index: number, plan: CheckPlan | null): string {
  const match = criterionMatches(body)[index]
  if (match?.index === undefined) return body
  const { indent, plans } = criterionBlock(body, match)
  const at = plans[0]?.start ?? match.index + match[0].length
  for (const { start, end } of plans.reverse()) body = body.slice(0, start) + body.slice(end)
  return plan ? body.slice(0, at) + '\n' + indent + planLine(plan) + body.slice(at) : body
}

/** Ersetzt die Zeile des Kriteriums `index`; `line` bekommt die gefundene Zeile. */
export function replaceCriterion(body: string, index: number, line: (match: RegExpMatchArray) => string): string {
  const match = criterionMatches(body)[index]
  if (match?.index === undefined) return body
  return body.slice(0, match.index) + line(match) + body.slice(match.index + match[0].length)
}

/** Eine Überschrift `## …` außerhalb von Code-Blöcken, mit ihrer Zeile. */
interface Heading {
  level: number
  text: string
  /** Stelle des Zeilenanfangs und des Endes der Zeile im Text. */
  start: number
  end: number
}

/**
 * Ebene und Text einer Überschrift, ohne Rauten und Leerraum am Ende; mindestens ein Zeichen hinter dem Leerraum
 * zählt als Text (`## #`). In Schritten statt mit einem Ausdruck, der bei vielen Rauten quadratisch läuft.
 */
function headingLine(line: string): Pick<Heading, 'level' | 'text'> | undefined {
  const [open, marks, space] = /^(#{1,6})([ \t]+)/.exec(line) ?? []
  if (!open || !marks || !space || /[\r\u2028\u2029]/.test(line)) return undefined
  const rest = line.slice(open.length)
  if (!rest && space.length < 2) return undefined
  let end = rest.length
  while (end > 1 && ' \t#'.includes(rest.charAt(end - 1))) end--
  return { level: marks.length, text: rest.slice(0, end).trim() }
}

function headingsOf(body: string): Heading[] {
  const found: Heading[] = []
  let fence = false
  let offset = 0
  for (const line of body.split('\n')) {
    if (/^[ \t]*(?:```|~~~)/.test(line)) fence = !fence
    else if (!fence) {
      const heading = headingLine(line)
      if (heading) found.push({ ...heading, start: offset, end: offset + line.length })
    }
    offset += line.length + 1
  }
  return found
}

/**
 * Die `##`-Abschnitte vor den Kriterien und der Text unter „Comments“. Ein
 * Abschnitt endet an der nächsten Überschrift der Ebene 1 oder 2. Die Kriterien
 * beginnen mit dem ersten Abschnitt, der eine Checkliste enthält; ohne ihn
 * zählen alle Abschnitte vor „Comments“.
 */
export function sectionsOf(body: string): { sections: TicketSection[]; comments: string } {
  const headings = headingsOf(body).filter(({ level }) => level <= 2)
  const criteriaAt = criterionMatches(body)[0]?.index ?? Infinity
  const sections: TicketSection[] = []
  let comments = ''
  let criteriaReached = false
  headings.forEach((heading, index) => {
    const next = headings[index + 1]?.start ?? body.length
    const text = body.slice(heading.end, next).replace(/^\n+/, '').trimEnd()
    if (COMMENTS_HEADING.test(body.slice(heading.start, heading.end))) {
      if (!comments) comments = text
      criteriaReached = true
      return
    }
    if (heading.level !== 2 || criteriaReached) return
    if (criteriaAt >= heading.start && criteriaAt < next) {
      criteriaReached = true
      return
    }
    sections.push({ heading: heading.text, body: text })
  })
  return { sections, comments }
}
