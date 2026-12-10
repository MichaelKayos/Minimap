/**
 * Liest und ändert Ticket- und Feature-Dateien. Bestehende Tickets ohne
 * Frontmatter (`**Status:** …`, `**Blocked by:** …`) bleiben lesbar;
 * optionales Frontmatter ergänzt sie (.scratch/workflow-board/specs/ai-workflow.md, Abschnitt
 * „Markdown als Arbeitsstand“). Beim Schreiben bleiben Zeilenenden, unbekannte
 * Felder und der übrige Text erhalten.
 */
import { splitHead } from '../frontmatter'
import { markdownShape, stripBom, toLf } from '../text-shape'
import { sessionIdsIn, type Criterion, type Feature, type Ticket, type TicketSection } from './model'

/** `NN-slug.md` im Ordner `issues/`. */
export const ISSUE_FILE = /^(\d+)-[^/\\]+\.md$/i

/** Ohne BOM und mit LF: die Form, in der der Text gelesen und bearbeitet wird. */
export function normalize(text: string): string {
  return toLf(stripBom(text))
}

/** Ändert den Text in normalisierter Form und gibt ihn in der Form der Datei zurück. */
function edit(markdown: string, change: (text: string) => string): string {
  return markdownShape.reshape(change(normalize(markdown)), markdownShape.shapeOf(markdown))
}

export function splitMarkdown(markdown: string): { frontmatter: string | undefined; body: string } {
  const head = splitHead(markdown)
  return head ? { frontmatter: head.yaml, body: head.body } : { frontmatter: undefined, body: markdown }
}

/** Ein einfacher YAML-Wert: mit Anführungszeichen oder ohne. */
export function scalar(value: unknown): string {
  if (typeof value !== 'string' || !value) return ''
  if (value.startsWith('"')) {
    try {
      return String(JSON.parse(value))
    } catch {
      return value
    }
  }
  if (value.startsWith("'") && value.endsWith("'") && value.length > 1) return value.slice(1, -1).replace(/''/g, "'")
  return value
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Wert eines Felds: Text, eine Liste aus `- …`-Zeilen oder `undefined`, wenn es fehlt. */
export function frontmatterField(frontmatter: string | undefined, key: string): string | string[] | undefined {
  if (frontmatter === undefined) return undefined
  const start = new RegExp(`^${escapeRegExp(key)}:[ \\t]*(.*)$`, 'm').exec(frontmatter)
  if (!start) return undefined
  const inline = (start[1] ?? '').trim()
  if (inline) return inline
  const rest = frontmatter.slice(start.index + start[0].length)
  const list = /^(?:\n[ \t]*-[ \t]+[^\n]+)+/.exec(rest)?.[0]
  return list ? [...list.matchAll(/^[ \t]*-[ \t]+(.+)$/gm)].map((item) => scalar((item[1] ?? '').trim())) : ''
}

function fieldText(frontmatter: string | undefined, key: string): string {
  const value = frontmatterField(frontmatter, key)
  return Array.isArray(value) ? '' : scalar(value)
}

/** Eine Liste aus dem Frontmatter: `[a, b]`, JSON oder `- …`-Zeilen. */
export function readList(value: string | string[] | undefined): string[] {
  if (Array.isArray(value)) return value.filter(Boolean)
  if (!value) return []
  try {
    const parsed: unknown = JSON.parse(value)
    if (Array.isArray(parsed)) {
      return parsed
        .filter((item): item is string | number => typeof item === 'string' || typeof item === 'number')
        .map(String)
        .filter(Boolean)
    }
  } catch {
    // Auch eine YAML-Liste ohne Anführungszeichen.
  }
  return value
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map((item) => item.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean)
}

/** `**Label:** Wert` oder `Label: Wert` im Text eines Tickets. */
function legacyField(body: string, label: string): string | undefined {
  return new RegExp(`^(?:\\*\\*)?${escapeRegExp(label)}:(?:\\*\\*)?[ \\t]*([^\\n]+)`, 'mi')
    .exec(ticketPart(body))?.[1]
    ?.trim()
}

/** Ein Abschnitt für Kommentare: Was darin steht, gehört nicht zu den Angaben des Tickets. */
const COMMENTS_HEADING = /^##[ \t]+(?:Comments|Kommentare)[ \t]*$/i

/**
 * Der Text ohne Code-Blöcke und ohne den Abschnitt „Comments“: Diese Teile
 * werden zu Leerzeichen, Zeilen und Stellen bleiben gleich. Nur im Rest
 * stehen Status, Abhängigkeiten und Kriterien; dieselben Zeilen in einem
 * Kommentar oder Beispiel sind Text.
 */
function ticketPart(body: string): string {
  let masked = body
  for (const [from, to] of skippedRanges(body)) {
    masked = masked.slice(0, from) + masked.slice(from, to).replace(/[^\n]/g, ' ') + masked.slice(to)
  }
  return masked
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

/** Höchstens so viele Nummern ergibt ein Bereich. */
const MAX_RANGE = 200

const pad = (number: string | number): string => String(number).padStart(2, '0')

/** Ein Feature-Ordner vor der Nummer, wie in `sessions/28`. */
const FEATURE_PREFIX = String.raw`[a-z0-9][a-z0-9._-]*`
const BLOCKER = new RegExp(String.raw`^#?(?:(${FEATURE_PREFIX})\/#?)?(\d+)$`, 'i')

/**
 * Eine Abhängigkeit als ID: `04` im selben Feature, `sessions/28` in einem anderen.
 * `undefined`, wenn der Text keine ist.
 */
function blockerId(raw: string): string | undefined {
  const match = BLOCKER.exec(raw.trim())
  if (!match?.[2]) return undefined
  return match[1] ? `${match[1]}/${pad(match[2])}` : pad(match[2])
}

/** Zerlegt eine ID aus `blockerId` in Feature (fehlt im selben Feature) und Nummer. */
export function splitBlockerId(id: string): { feature?: string | undefined; number: string } {
  const slash = id.lastIndexOf('/')
  return slash < 0 ? { number: id } : { feature: id.slice(0, slash), number: id.slice(slash + 1) }
}

/**
 * Die Abhängigkeiten aus `**Blocked by:** 02, 03` und ähnlichem: auch Links wie
 * `[02](…)`, Kommentare in Klammern oder hinter `;`, Bereiche wie `05 bis 09`
 * und Tickets anderer Features als `sessions/28` (auch verlinkt oder in Backticks).
 */
export function legacyBlockers(line = ''): string[] {
  const ids = new Set<string>()
  const plain =
    line
      .replace(new RegExp(String.raw`\[(#?(?:${FEATURE_PREFIX}\/#?)?\d+)\]\([^)]*\)`, 'gi'), '$1')
      .replace(/\([^)]*\)/g, '')
      .split(';')[0] ?? ''
  const range = /^\s*#?(\d+)\s*(?:bis|to|-|–)\s*#?(\d+)\s*$/i.exec(plain)
  if (range) {
    const first = Number(range[1])
    const last = Number(range[2])
    if (last >= first && last - first < MAX_RANGE) {
      for (let id = first; id <= last; id++) ids.add(pad(id))
    }
    return [...ids]
  }
  for (const token of plain.split(',')) {
    const id = blockerId(token.replace(/`/g, ''))
    if (id) ids.add(id)
  }
  return [...ids]
}

/** Checklisten-Zeilen, in der Reihenfolge der Datei. */
const CRITERION = /^([ \t]*[-*] \[)([ xX])(\] )(.*)$/gm
/** Die Checklisten-Zeilen, die Kriterien sind (siehe `ticketPart`), mit ihrer Stelle im Text. */
function criterionMatches(body: string): RegExpMatchArray[] {
  return [...ticketPart(body).matchAll(CRITERION)]
}

function criteriaOf(body: string): Criterion[] {
  return criterionMatches(body).map((match) => ({ checked: match[2] !== ' ', label: (match[4] ?? '').trim() }))
}

/** Ersetzt die Zeile des Kriteriums `index`; `line` bekommt die gefundene Zeile. */
function replaceCriterion(body: string, index: number, line: (match: RegExpMatchArray) => string): string {
  const match = criterionMatches(body)[index]
  if (match?.index === undefined) return body
  return body.slice(0, match.index) + line(match) + body.slice(match.index + match[0].length)
}

/** Das Statuswort vorn, ohne Formatierung: „resolved — siehe unten“ ergibt `resolved`. */
export function statusLineWord(text: string): string {
  return /^[`*_]*([\w-]+)/.exec(text)?.[1]?.toLowerCase() ?? ''
}

/** Der Teil eines Pfads nach `<root>/<feature>/issues/`. */
export function ticketLocation(path: string): { feature: string; file: string; number: string } | undefined {
  const parts = path.split('/')
  const file = parts.at(-1) ?? ''
  const issues = parts.at(-2)
  const feature = parts.at(-3)
  const number = ISSUE_FILE.exec(file)?.[1]
  if (!feature || issues !== 'issues' || number === undefined) return undefined
  return { feature, file, number: pad(number) }
}

/** Eine Überschrift `## …` außerhalb von Code-Blöcken, mit ihrer Zeile. */
interface Heading {
  level: number
  text: string
  /** Stelle des Zeilenanfangs und des Endes der Zeile im Text. */
  start: number
  end: number
}

function headingsOf(body: string): Heading[] {
  const found: Heading[] = []
  let fence = false
  let offset = 0
  for (const line of body.split('\n')) {
    if (/^[ \t]*(?:```|~~~)/.test(line)) fence = !fence
    else if (!fence) {
      const match = /^(#{1,6})[ \t]+(.+?)[ \t#]*$/.exec(line)
      if (match)
        found.push({ level: match[1]!.length, text: match[2]!.trim(), start: offset, end: offset + line.length })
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
function sectionsOf(body: string): { sections: TicketSection[]; comments: string } {
  const headings = headingsOf(body).filter(({ level }) => level <= 2)
  const criteriaAt = criterionMatches(body)[0]?.index ?? Infinity
  const sections: TicketSection[] = []
  let comments = ''
  let criteriaReached = false
  headings.forEach((heading, index) => {
    const next = headings[index + 1]?.start ?? body.length
    const text = body.slice(heading.end, next).replace(/^\n+|\s+$/g, '')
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

/** Liest ein Ticket. `path` relativ zur Umgebung, `hash` vom Leser. */
export function readTicket(path: Ticket['path'], text: string, hash: string): Ticket | undefined {
  const location = ticketLocation(path)
  if (!location) return undefined
  const markdown = normalize(text)
  const { frontmatter, body } = splitMarkdown(markdown)
  const field = (key: string): string => fieldText(frontmatter, key)
  const statusText = field('status') || legacyField(body, 'Status') || ''
  const blockedByField = frontmatterField(frontmatter, 'blocked_by')
  return {
    path,
    feature: location.feature,
    number: location.number,
    title: field('title') || /^#[ \t]+(?:#?\d+:[ \t]*)?(.+)$/m.exec(body)?.[1]?.trim() || location.file.slice(0, -3),
    description: field('description') || legacyField(body, 'What to build') || '',
    type: (field('type') || legacyField(body, 'Type') || 'task').toLowerCase(),
    status: statusLineWord(statusText),
    statusText,
    stage: field('stage'),
    blockedBy:
      blockedByField === undefined
        ? legacyBlockers(legacyField(body, 'Blocked by'))
        : readList(blockedByField).map((value) => blockerId(value) ?? pad(value.replace(/^#/, ''))),
    criteria: criteriaOf(body),
    references: [...new Set(readList(frontmatterField(frontmatter, 'references')))],
    sessions: sessionIdsIn(readList(frontmatterField(frontmatter, 'sessions'))),
    archivedFrom: field('archived_from'),
    resolvedFrom: field('resolved_from'),
    sunsetFrom: field('sunset_from'),
    ...sectionsOf(body),
    markdown,
    hash
  }
}

/**
 * Titel, Beschreibung, ob es eingestellt ist und sein Epic: aus `spec.md`,
 * der Titel ersatzweise aus dem Ordnernamen.
 */
export function featureInfo(
  id: string,
  spec: string | undefined
): Pick<Feature, 'title' | 'description' | 'sunset' | 'sunsetReason' | 'epic' | 'sessions'> {
  const { frontmatter, body } = splitMarkdown(normalize(spec ?? ''))
  const sunset = statusLineWord(fieldText(frontmatter, 'status') || legacyField(body, 'Status') || '') === 'sunset'
  const sunsetReason = sunset ? fieldText(frontmatter, 'sunset_reason') || legacyField(body, 'Sunset reason') || '' : ''
  const title = fieldText(frontmatter, 'title') || /^#[ \t]+(.+)$/m.exec(body)?.[1]?.trim()
  const fallback = id.replace(/[-_]+/g, ' ').replace(/^./u, (letter) => letter.toUpperCase())
  // Die Beschreibung steht nur im Frontmatter, nie im Text.
  const description = fieldText(frontmatter, 'description')
  // Das Epic steht nur im Frontmatter (workflow-board/48).
  const epic = fieldText(frontmatter, 'epic').trim()
  // Sessions am Feature selbst (sessions/54), wie `sessions:` im Ticket.
  const sessions = sessionIdsIn(readList(frontmatterField(frontmatter, 'sessions')))
  return { title: title || fallback, description, sunset, sunsetReason, epic, sessions }
}

/** Ein Wert fürs Frontmatter: Listen und Text mit Sonderzeichen als JSON, das YAML ebenso liest. */
function yamlValue(value: string | readonly string[]): string {
  if (typeof value !== 'string') return JSON.stringify(value)
  return /^[\w./-]+$/.test(value) && !/^(true|false|null|yes|no|on|off|~)$/i.test(value) && !/^[\d.]+$/.test(value)
    ? value
    : JSON.stringify(value)
}

/**
 * Setzt ein Feld im Frontmatter oder legt es an. Andere Felder bleiben, wie sie sind.
 * `quoted`: Text immer in Anführungszeichen, etwa `epic: "farm"`.
 */
export function setField(
  markdown: string,
  name: string,
  value: string | readonly string[],
  options: { quoted?: boolean } = {}
): string {
  return edit(markdown, (text) => {
    const { frontmatter, body } = splitMarkdown(text)
    const line = `${name}: ${options.quoted ? JSON.stringify(value) : yamlValue(value)}`
    if (frontmatter === undefined) return `---\n${line}\n---\n\n${body}`
    // Auch die `- …`-Zeilen einer Liste darunter.
    const pattern = new RegExp(`^${escapeRegExp(name)}:[^\\n]*(?:\\n[ \\t]*-[ \\t]+[^\\n]*)*`, 'm')
    const changed = pattern.test(frontmatter)
      ? frontmatter.replace(pattern, () => line)
      : [frontmatter, line].filter(Boolean).join('\n')
    return `---\n${changed}\n---\n${body}`
  })
}

/** Entfernt ein Feld aus dem Frontmatter. Bleibt keins übrig, entfällt das Frontmatter. */
export function removeField(markdown: string, name: string): string {
  return edit(markdown, (text) => {
    const { frontmatter, body } = splitMarkdown(text)
    if (frontmatter === undefined) return text
    const pattern = new RegExp(`^${escapeRegExp(name)}:[^\\n]*(?:\\n[ \\t]*-[ \\t]+[^\\n]*)*\\n?`, 'm')
    const lines = `${frontmatter}\n`
    if (!pattern.test(lines)) return text
    const changed = lines.replace(pattern, '').replace(/\n$/, '')
    // `setField` hat vor ein Ticket ohne Frontmatter eine Leerzeile gesetzt.
    return changed.trim() ? `---\n${changed}\n---\n${body}` : body.replace(/^\n/, '')
  })
}

/** Hakt das Kriterium an der Stelle `index` an oder ab. */
export function setCriterion(markdown: string, index: number, checked: boolean): string {
  return edit(markdown, (text) => {
    const { body } = splitMarkdown(text)
    const changed = replaceCriterion(body, index, (match) => `${match[1]}${checked ? 'x' : ' '}${match[3]}${match[4]}`)
    return text.slice(0, text.length - body.length) + changed
  })
}

/** Entfernt das Kriterium an der Stelle `index`. */
export function removeCriterion(markdown: string, index: number): string {
  return edit(markdown, (text) => {
    const { body } = splitMarkdown(text)
    const match = criterionMatches(body)[index]
    if (match?.index === undefined) return text
    // Mit dem Zeilenende dahinter.
    const end = match.index + match[0].length + (body[match.index + match[0].length] === '\n' ? 1 : 0)
    return text.slice(0, text.length - body.length) + body.slice(0, match.index) + body.slice(end)
  })
}

/** Wie `edit`, aber die Änderung bekommt den Text nach dem Frontmatter und davor `head` (Frontmatter samt Zeilenende). */
function editBody(markdown: string, change: (body: string, head: string) => string): string {
  return edit(markdown, (text) => {
    const { body } = splitMarkdown(text)
    return change(body, text.slice(0, text.length - body.length))
  })
}

/** Die Überschrift „Comments“ im Text, wenn es sie gibt. */
function commentsHeading(body: string): RegExpExecArray | null {
  return new RegExp(COMMENTS_HEADING.source, 'mi').exec(body)
}

/**
 * Hängt ein Kriterium an die letzte Checkliste an. Ohne Checkliste entsteht
 * der Abschnitt `heading` vor „## Comments“ oder am Ende.
 */
export function addCriterion(markdown: string, label: string, heading: string): string {
  const line = `- [ ] ${label.replace(/\s+/g, ' ').trim()}`
  return editBody(markdown, (body, head) => {
    const last = criterionMatches(body).at(-1)
    if (last?.index !== undefined) {
      const end = last.index + last[0].length
      return head + body.slice(0, end) + `\n${line}` + body.slice(end)
    }
    const section = `## ${heading}\n\n${line}\n\n`
    const comments = commentsHeading(body)
    if (comments) return head + body.slice(0, comments.index) + section + body.slice(comments.index)
    return head + body.replace(/\n*$/, '\n\n') + section.replace(/\n+$/, '\n')
  })
}

const LEGACY_STATUS = /^((?:\*\*)?Status:(?:\*\*)?[ \t]*)([^\n]*)$/im

/**
 * Setzt den Tracker-Status dort, wo er steht: im Frontmatter oder in der
 * Zeile `**Status:**`. Ein Kommentar hinter dem alten Statuswort entfällt.
 * Ohne beides kommt die Zeile unter die Überschrift.
 */
export function setStatus(markdown: string, status: string): string {
  const { frontmatter } = splitMarkdown(normalize(markdown))
  if (frontmatterField(frontmatter, 'status') !== undefined) return setField(markdown, 'status', status)
  return edit(markdown, (text) => {
    const parts = splitMarkdown(text)
    const head = text.slice(0, text.length - parts.body.length)
    const found = LEGACY_STATUS.exec(ticketPart(parts.body))
    if (found) {
      const end = found.index + found[0].length
      return head + parts.body.slice(0, found.index) + `${found[1]}${status}` + parts.body.slice(end)
    }
    const heading = /^#[ \t]+[^\n]*\n/m.exec(parts.body)
    const at = heading ? heading.index + heading[0].length : 0
    return head + parts.body.slice(0, at) + `\n**Status:** ${status}\n` + (heading ? '' : '\n') + parts.body.slice(at)
  })
}

/**
 * Setzt den Status von Hand (workflow-board/43): Nur das Statuswort wechselt, ein
 * Kommentar dahinter bleibt („ready-for-human — wartet auf einen Mac“).
 * `current`: die bisherige Statuszeile. `stage` entfällt, damit die Karte
 * dem neuen Status in seine Spalte folgt.
 */
export function changeStatus(markdown: string, current: string, status: string): string {
  const rest = /^[`*_]*[\w-]+[`*_]*(.*)$/s.exec(current.trim())?.[1] ?? ''
  const line = `${status}${rest.trimEnd()}`
  return removeField(setStatus(markdown, line), 'stage')
}

/** Archiviert ein Ticket. `previous`: die bisherige Statuszeile, für `restoreTicket`. */
export function archiveTicket(markdown: string, previous: string): string {
  const next = setStatus(markdown, 'archived')
  return previous ? setField(next, 'archived_from', previous) : next
}

/** Holt ein Ticket aus dem Archiv: mit dem gemerkten Status, sonst `needs-triage`. */
export function restoreTicket(markdown: string, previous: string): string {
  return removeField(setStatus(markdown, previous || 'needs-triage'), 'archived_from')
}

/** Schließt ein Ticket. `previous`: die bisherige Statuszeile, für `reopenTicket`. */
export function resolveTicket(markdown: string, previous: string): string {
  const next = setStatus(markdown, 'resolved')
  return previous && statusLineWord(previous) !== 'resolved' ? setField(next, 'resolved_from', previous) : next
}

/**
 * Öffnet ein geschlossenes Ticket wieder: mit dem gemerkten Status, sonst
 * `needs-triage`. Ohne Erinnerung entscheidet so wieder ein Mensch, was mit
 * dem Ticket geschieht, statt dass ein Agent es ungeprüft umsetzt.
 */
export function reopenTicket(markdown: string, previous: string): string {
  return removeField(setStatus(markdown, previous || 'needs-triage'), 'resolved_from')
}

/** Setzt ein Ticket beim Einstellen des Features auf `wontfix`, mit Vermerk und dem bisherigen Status in `sunset_from`. */
export function sunsetTicket(markdown: string, previous: string, note: string): string {
  const next = appendComment(setStatus(markdown, 'wontfix'), note)
  return previous ? setField(next, 'sunset_from', previous) : next
}

/** Holt ein Ticket beim Wiederbeleben zurück: Status aus `sunset_from`, mit Vermerk. */
export function reviveTicket(markdown: string, previous: string, note: string): string {
  return appendComment(removeField(setStatus(markdown, previous), 'sunset_from'), note)
}

const LEGACY_SUNSET_REASON = /^(?:\*\*)?Sunset reason:(?:\*\*)?[^\n]*\n?/im

/**
 * Stellt ein Feature ein (`reason` gesetzt, auch leer) oder belebt es wieder
 * (`undefined`): Status `sunset` oder `active` in `spec.md`, der Grund daneben.
 */
export function setSunset(markdown: string, reason: string | undefined): string {
  const text = reason?.replace(/\s+/g, ' ').trim()
  const next = setStatus(markdown, reason === undefined ? 'active' : 'sunset')
  if (frontmatterField(splitMarkdown(normalize(next)).frontmatter, 'status') !== undefined) {
    return text ? setField(next, 'sunset_reason', text) : removeField(next, 'sunset_reason')
  }
  return edit(next, (whole) => {
    const parts = splitMarkdown(whole)
    const head = whole.slice(0, whole.length - parts.body.length)
    let body = parts.body
    const old = LEGACY_SUNSET_REASON.exec(ticketPart(body))
    if (old) body = body.slice(0, old.index) + body.slice(old.index + old[0].length)
    const status = text ? LEGACY_STATUS.exec(ticketPart(body)) : undefined
    if (status) {
      const end = status.index + status[0].length
      body = body.slice(0, end) + `\n**Sunset reason:** ${text}` + body.slice(end)
    }
    return head + body
  })
}

/**
 * Neuer Name und neue Beschreibung eines Features in `spec.md`. Beide stehen
 * im Frontmatter, die Beschreibung nur dort. Die Überschrift ändert sich mit,
 * solange sie noch den alten Namen zeigt; der übrige Text bleibt.
 */
export function editFeatureSpec(
  markdown: string,
  before: { title: string },
  after: { title: string; description: string }
): string {
  const title = after.title.replace(/\s+/g, ' ').trim()
  const description = after.description.trim()
  const same = (a: string, b: string): boolean => a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim()
  let next = edit(markdown, (text) => {
    const parts = splitMarkdown(text)
    const head = text.slice(0, text.length - parts.body.length)
    const heading = /^#[ \t]+(.+)$/m.exec(parts.body)
    const shown = heading?.[1]?.replace(/\\([\\`*_[\]<>!#])/g, '$1') ?? ''
    if (!heading || !same(shown, before.title)) return text
    return (
      head +
      parts.body.slice(0, heading.index) +
      `# ${headingText(title)}` +
      parts.body.slice(heading.index + heading[0].length)
    )
  })
  // Unverändertes bleibt, wie es geschrieben steht.
  const frontmatter = splitMarkdown(normalize(next)).frontmatter
  if (fieldText(frontmatter, 'title') !== title) next = setField(next, 'title', title)
  if (!description) return removeField(next, 'description')
  return fieldText(frontmatter, 'description') === description ? next : setField(next, 'description', description)
}

/** Hängt eine Zeile an den Abschnitt „Comments“ an; ohne ihn entsteht er am Ende. */
export function appendComment(markdown: string, note: string): string {
  const line = `- ${note.replace(/\s+/g, ' ').trim()}`
  return editBody(markdown, (body, head) => {
    const comments = commentsHeading(body)
    if (!comments) return head + body.replace(/\n*$/, '\n\n') + `## Comments\n\n${line}\n`
    const start = comments.index + comments[0].length
    const following = /\n#{1,2}[ \t]/.exec(body.slice(start))
    const end = following ? start + following.index : body.length
    const before = body.slice(0, end).replace(/\s*$/, '')
    const after = body.slice(end).replace(/^\n+/, '')
    const gap = before.length === start ? '\n\n' : '\n'
    return head + before + gap + line + '\n' + (after ? `\n${after}` : '')
  })
}

/** Eine Überschrift, die Markdown-Zeichen im Namen nicht auswertet. */
function headingText(title: string): string {
  return title
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\\`*_[\]<>!#]/g, '\\$&')
}

/** Der Text einer neuen `spec.md`. */
export function featureMarkdown(title: string, description: string, ticketsHeading: string): string {
  title = title.replace(/\s+/g, ' ').trim()
  const header = [
    '---',
    `title: ${JSON.stringify(title)}`,
    ...(description ? [`description: ${JSON.stringify(description)}`] : []),
    '---',
    ''
  ]
  // Die Beschreibung nur im Frontmatter.
  return [...header, `# ${headingText(title)}`, '', `## ${ticketsHeading}`, '', '[issues/](issues/)', ''].join('\n')
}

/**
 * Freier Text für einen Abschnitt eines neuen Tickets. Zeilen, die das Board
 * als Kriterium, Status oder Überschrift lesen würde, werden entschärft.
 */
function sectionBody(text: string): string {
  return toLf(text)
    .split('\n')
    .map((line) =>
      line
        .trimEnd()
        .replace(/^(\s*[-*+]\s+)\[([ xX])\]/, '$1\\[$2]')
        .replace(/^(\s*)(#{1,6}\s)/, '$1\\$2')
        .replace(/^(\s*)(\*\*)?(Status|Type|Blocked by|What to build):/i, '$1\\$2$3:')
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Der Text eines neuen Tickets im Format des Trackers. */
export function ticketMarkdown(input: {
  number: string
  title: string
  type: string
  description: string
  status: string
  criteriaHeading: string
  criteria?: readonly string[] | undefined
  /** Abschnitte vor den Kriterien, etwa die eines Bugs. Leere fallen weg. */
  sections?: readonly { heading: string; body: string }[] | undefined
}): string {
  const description = input.description.replace(/\s*\n\s*/g, ' ').trim()
  const sections = (input.sections ?? [])
    .map(({ heading, body }) => ({ heading, body: sectionBody(body) }))
    .filter(({ body }) => body)
  return [
    `# ${input.number}: ${headingText(input.title.trim())}`,
    '',
    `**What to build:** ${description}`,
    '',
    `**Type:** ${input.type}`,
    '',
    `**Status:** ${input.status}`,
    '',
    ...sections.flatMap(({ heading, body }) => [`## ${heading}`, '', body, '']),
    `## ${input.criteriaHeading}`,
    '',
    ...(input.criteria?.length
      ? [...input.criteria.map((label) => `- [ ] ${label.replace(/\s+/g, ' ').trim()}`), '']
      : []),
    '## Comments',
    ''
  ].join('\n')
}

/** Ein Ordnername aus einem Namen: klein, ohne Umlaute und Sonderzeichen. */
export function folderSlug(title: string, length = 40): string {
  return title
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, length)
    .replace(/^-+|-+$/g, '')
}

/** Ein Bild im Markdown: `![alt](src)`. */
interface MarkdownImage {
  alt: string
  src: string
}

/**
 * Die Bilder in einem Stück Markdown, etwa im Abschnitt „Was passiert“
 * (workflow-board/42), in ihrer Folge. Ohne Bilder in Code-Blöcken.
 */
export function markdownImages(text: string): MarkdownImage[] {
  const found: MarkdownImage[] = []
  let fence = false
  for (const line of normalize(text).split('\n')) {
    if (/^[ \t]*(?:```|~~~)/.test(line)) {
      fence = !fence
      continue
    }
    if (fence) continue
    for (const match of line.matchAll(/!\[([^\]]*)\]\(\s*(?:<([^>]+)>|([^\s)]+))(?:\s+"[^"]*")?\s*\)/g)) {
      found.push({ alt: match[1]!.trim(), src: (match[2] ?? match[3])!.trim() })
    }
  }
  return found
}

/**
 * Der Pfad eines Bildes aus einem Ticket, relativ zur Umgebung: `src` gilt
 * relativ zum Ordner des Tickets (`assets/03-x-1.png` → `<root>/<feature>/issues/assets/03-x-1.png`).
 * `undefined` für Adressen (`https:`, `data:`), absolute Pfade und Wege aus
 * der Umgebung hinaus.
 */
export function ticketAssetPath(ticketPath: string, src: string): string | undefined {
  let value = src.trim().replace(/[?#].*$/, '')
  try {
    value = decodeURI(value)
  } catch {
    return undefined
  }
  if (!value || /^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('/') || value.startsWith('\\')) return undefined
  const parts = ticketPath.split('/').slice(0, -1)
  for (const part of value.replace(/\\/g, '/').split('/')) {
    if (!part || part === '.') continue
    if (part === '..') {
      if (!parts.length) return undefined
      parts.pop()
    } else parts.push(part)
  }
  return parts.length ? parts.join('/') : undefined
}
