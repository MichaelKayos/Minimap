/**
 * `.worktreeinclude` (worktree-management/06): welche ignorierten Dateien des
 * Hauptordners in einen neuen Worktree kommen. Format wie bei Claude Code, Codex,
 * Conductor und worktrunk: Syntax von `.gitignore`, kopiert wird nur, was ein
 * Muster trifft und ignoriert ist; Getracktes nie.
 *
 * Welche Dateien ignoriert sind, sagt Git (`ls-files --others --ignored
 * --exclude-standard --directory -z`, ADR 0016): einzelne Dateien und ganz
 * ignorierte Ordner (`name/`). In einen solchen Ordner greift ein Muster nur,
 * wenn es den Ordner selbst trifft, wenn sein Anfang den Ordner nennt (etwa
 * `vendor` vor `**` und `config.json`) oder, bei Mustern mit `**` vorn und
 * Mustern ohne `/`, wenn der erste Name nach `**` einer der Namen im Pfad des
 * Ordners ist (Claude Code ab 2.1.239). So durchsucht `.env` nicht ganz
 * `node_modules`. Grenze wie dort: Git nennt auch einen Ordner ohne getrackte
 * Datei, in dem alles ignoriert ist, als Ganzes; ein Muster ohne `/` greift
 * dann nicht hinein, ein Muster mit dem Ordner vorn schon.
 *
 * Reine Funktionen; Pfade relativ zum Hauptordner, mit `/`.
 */
import { isRelativeInside } from '../path-containment'

/** Ein Muster aus der Datei. */
interface IncludeRule {
  /** `!muster`: nimmt wieder heraus. */
  negate: boolean
  /** `muster/`: trifft nur Ordner. */
  dirOnly: boolean
  /** Die Teile des Musters zwischen `/`; ein Muster ohne `/` beginnt mit `**`. */
  segments: string[]
}

/** Was aus der Liste der ignorierten Einträge zu kopieren ist. */
interface IncludePlan {
  /** Einzelne Dateien. */
  files: string[]
  /** Ganze Ordner, die ein Muster trifft: alles darin. */
  folders: string[]
  /** Ganz ignorierte Ordner, in die ein Muster greift: darin nach `includedIn` filtern. */
  search: string[]
}

/** Entfernt Leerzeichen am Ende, außer einem mit `\` davor. */
function trimEnd(line: string): string {
  let end = line.length
  while (end > 0 && line[end - 1] === ' ' && line[end - 2] !== '\\') end--
  return line.slice(0, end)
}

/** Eine Zeile als Muster; nichts bei Leerzeile und Kommentar. */
function ruleOf(raw: string): IncludeRule | undefined {
  let line = trimEnd(raw.replace(/\r$/, ''))
  if (line === '' || line.startsWith('#')) return undefined
  const negate = line.startsWith('!')
  if (negate) line = line.slice(1)
  else if (line.startsWith('\\!') || line.startsWith('\\#')) line = line.slice(1)
  const dirOnly = line.endsWith('/')
  if (dirOnly) line = line.replace(/\/+$/, '')
  if (line === '') return undefined
  const anchored = line.includes('/')
  // Ohne leere Teile: auch ohne das führende `/`. Es bleibt immer einer, die Zeile ist nicht leer.
  const segments = line.split('/').filter((part) => part !== '')
  return { negate, dirOnly, segments: anchored ? segments : ['**', ...segments] }
}

/** Liest `.worktreeinclude`; ungültige Zeilen fallen weg. */
export function parseWorktreeInclude(text: string): IncludeRule[] {
  return text.split('\n').flatMap((line) => {
    const rule = ruleOf(line)
    return rule ? [rule] : []
  })
}

/** Zeichen, die im regulären Ausdruck etwas bedeuten; als Text stehen sie mit `\`. */
const SPECIAL = /[.+^${}()|\\*?[\]]/

/** Ein Zeichen, das für sich selbst steht. */
const literal = (char: string): string => (SPECIAL.test(char) ? `\\${char}` : char)

/** `[…]` ab `at`: der Ausdruck und wo er endet; ohne `]` danach nur das Zeichen `[`. */
function bracketAt(segment: string, at: number): [source: string, end: number] {
  const close = segment.indexOf(']', at + 2)
  if (close < 0) return ['\\[', at]
  const body = segment.slice(at + 1, close)
  const negated = body.startsWith('!')
  return [`[${negated ? '^' : ''}${(negated ? body.slice(1) : body).replace(/[\\\]^]/g, '\\$&')}]`, close]
}

/** Ein Teil eines Musters (ohne `/`) als regulärer Ausdruck: `*`, `?`, `[…]`, `\x`. */
function segmentSource(segment: string): string {
  let source = ''
  for (let at = 0; at < segment.length; at++) {
    const char = segment[at]!
    if (char === '\\' && at + 1 < segment.length) source += literal(segment[++at]!)
    else if (char === '*') source += '[^/]*'
    else if (char === '?') source += '[^/]'
    else if (char === '[') {
      const [bracket, end] = bracketAt(segment, at)
      source += bracket
      at = end
    } else source += literal(char)
  }
  return source
}

const expressions = new WeakMap<IncludeRule, RegExp>()

/** Das ganze Muster über einen Pfad. `**` steht für null oder mehr Ordner. */
function expressionOf(rule: IncludeRule): RegExp {
  const known = expressions.get(rule)
  if (known) return known
  const { segments } = rule
  let source = ''
  segments.forEach((segment, index) => {
    const last = index === segments.length - 1
    if (segment === '**') source += last ? (index === 0 ? '.*' : '/.*') : index === 0 ? '(?:.*/)?' : '/(?:.*/)?'
    else source += (index === 0 || segments[index - 1] === '**' ? '' : '/') + segmentSource(segment)
  })
  const expression = new RegExp(`^${source}$`)
  expressions.set(rule, expression)
  return expression
}

const segmentMatches = (pattern: string, name: string): boolean => new RegExp(`^${segmentSource(pattern)}$`).test(name)

/** Das letzte Muster, das `path` trifft, entscheidet; `undefined`: keines. */
function verdict(rules: readonly IncludeRule[], path: string, isDir: boolean): boolean | undefined {
  let result: boolean | undefined
  for (const rule of rules) {
    if (rule.dirOnly && !isDir) continue
    if (expressionOf(rule).test(path)) result = !rule.negate
  }
  return result
}

/**
 * Trifft die Datei ein Muster? Wie bei `.gitignore`: Trifft ein Muster einen
 * Ordner darüber, gilt alles darin.
 */
export function matchesInclude(rules: readonly IncludeRule[], path: string, isDir = false): boolean {
  const parts = path.split('/')
  for (let length = 1; length < parts.length; length++) {
    if (verdict(rules, parts.slice(0, length).join('/'), true) === true) return true
  }
  return verdict(rules, path, isDir) === true
}

/**
 * Greift das Muster in den ganz ignorierten Ordner `folder` (ohne `/` am Ende)?
 * Mit `**` vorn: nur, wenn der erste Name danach einer der Namen des Ordners ist.
 * Sonst, wenn sein Anfang Teil für Teil zum Ordner passt und danach noch etwas folgt.
 */
function reachesInto(rule: IncludeRule, folder: string): boolean {
  if (rule.negate) return false
  const names = folder.split('/')
  const { segments } = rule
  if (segments[0] === '**') {
    const first = segments.find((segment) => segment !== '**')
    return first !== undefined && names.some((name) => segmentMatches(first, name))
  }
  for (let index = 0; index < names.length; index++) {
    const segment = segments[index]
    if (segment === undefined) return false
    if (segment === '**') return true
    if (!segmentMatches(segment, names[index]!)) return false
  }
  return segments.length > names.length
}

/**
 * Liest `git ls-files --others --ignored --exclude-standard --directory -z`:
 * Dateien und, mit `/` am Ende, ganz ignorierte Ordner. Pfade, die den Ordner
 * verlassen, fallen weg. Der eine Leser dieser Ausgabe, für die Vorbereitung
 * wie für die Rückfrage beim Aufräumen (`ignoredFilesOf`).
 */
export function parseIgnoredEntries(output: string): { path: string; folder: boolean }[] {
  return output
    .split('\0')
    .filter((entry) => entry !== '')
    .map((entry) => ({ path: entry.replace(/\/$/, ''), folder: entry.endsWith('/') }))
    .filter(({ path }) => isRelativeInside(path))
}

/** Was aus den ignorierten Einträgen zu kopieren oder zu durchsuchen ist. */
export function includePlan(
  rules: readonly IncludeRule[],
  entries: readonly { path: string; folder: boolean }[]
): IncludePlan {
  const plan: IncludePlan = { files: [], folders: [], search: [] }
  if (rules.length === 0) return plan
  for (const { path, folder } of entries) {
    if (!folder) {
      if (matchesInclude(rules, path)) plan.files.push(path)
    } else if (matchesInclude(rules, path, true)) plan.folders.push(path)
    else if (rules.some((rule) => reachesInto(rule, path))) plan.search.push(path)
  }
  return plan
}

/**
 * Für eine Datei `file` (relativ zum Hauptordner) im durchsuchten Ordner
 * `folder`: Nur Muster, die in diesen Ordner greifen, zählen, dazu alle
 * Ausnahmen mit `!`.
 */
export function includedIn(rules: readonly IncludeRule[], folder: string, file: string): boolean {
  return matchesInclude(
    rules.filter((rule) => rule.negate || reachesInto(rule, folder)),
    file
  )
}
