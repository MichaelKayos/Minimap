import { textDigest } from '../../util/text-digest'

/** Eine Datei eines Skills; der Pfad relativ zum Ordner des Skills. */
export interface SkillFile {
  path: string
  text: string
}

/** Was in eine `SKILL.md` und ihre Referenzen gehört, unabhängig davon, woraus der Skill entsteht. */
export interface SkillParts {
  name: string
  description: string
  /** Eigene Schlüssel unter `metadata`; den Fingerabdruck setzt `assembleSkill`. */
  metadata: Readonly<Record<string, string>>
  disableModelInvocation: boolean
  body: string
  references: readonly SkillFile[]
}

export const SKILL_FILE = 'SKILL.md'
const FINGERPRINT_KEY = 'minimap-fingerprint'
const DISABLE_KEY = 'disable-model-invocation'
const FINGERPRINT_LINE = new RegExp('^ {2}' + FINGERPRINT_KEY + ':')
const DISABLE_LINE = new RegExp('^' + DISABLE_KEY + ':')

/** Zeichen, die YAML 1.1 als Zeilenumbruch liest oder nicht druckbar nennt, und ein `!` neben einem Backtick. */
const NEEDS_ESCAPE = /[\u007f-\u009f\u2028\u2029\ufeff]|!(?=`)|(?<=`{3}|~{3})!/g
/** Was nur in doppelten Anführungszeichen geht: Steuerzeichen (auch Zeilenumbrüche) und `NEEDS_ESCAPE`. */
const DOUBLE_ONLY = new RegExp('\\p{Cc}|' + NEEDS_ESCAPE.source, 'u')

/**
 * Ein YAML-Wert in doppelten Anführungszeichen, immer eine Zeile. JSON ist dafür gültiges YAML; dazu
 * werden die Zeichen aus `NEEDS_ESCAPE` escaped, damit kein Befehlseinschub entsteht. Der gelesene Wert
 * bleibt derselbe.
 */
export function yamlDoubleQuoted(value: string): string {
  return JSON.stringify(value).replace(NEEDS_ESCAPE, (char) => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'))
}

/**
 * Ein YAML-Wert in einer Zeile. Mit `"` oder `\`, aber ohne Zeichen, die ein Escape brauchen, in
 * einfachen Anführungszeichen (`'` als `''`), damit ein Mensch `"E2E Review"` statt `\"E2E Review\"`
 * liest; sonst in doppelten (`yamlDoubleQuoted`).
 */
export function yamlString(value: string): string {
  const single = /["\\]/.test(value) && !DOUBLE_ONLY.test(value)
  return single ? "'" + value.replace(/'/g, "''") + "'" : yamlDoubleQuoted(value)
}

function frontmatter(parts: SkillParts, fingerprint: string): string {
  const lines = ['---', 'name: ' + yamlString(parts.name), 'description: ' + yamlString(parts.description)]
  if (parts.disableModelInvocation) lines.push(DISABLE_KEY + ': true')
  lines.push('metadata:')
  for (const [key, value] of Object.entries(parts.metadata)) lines.push('  ' + key + ': ' + yamlString(value))
  lines.push('  ' + FINGERPRINT_KEY + ': ' + yamlString(fingerprint), '---')
  return lines.join('\n') + '\n'
}

export const normalised = (text: string) => text.replace(/\r\n/g, '\n')

/** Die Zeilen der Frontmatter am Anfang (ohne die Trennlinien) und der Rest; ohne Frontmatter nichts. */
export function splitFrontmatter(text: string): { head: string[]; rest: string } | undefined {
  if (!text.startsWith('---\n')) return undefined
  const end = text.indexOf('\n---\n', 3)
  if (end < 0) return undefined
  return { head: text.slice(4, end).split('\n'), rest: text.slice(end + 5) }
}

/**
 * Der Fingerabdruck eines Skills (S4), so gerechnet, dass Minimap ihn aus den Dateien auf der Platte
 * nachrechnen kann:
 *
 * 1. Jede Datei mit LF statt CRLF, damit ein Checkout mit `autocrlf` nicht als geändert gilt.
 * 2. In `SKILL.md` fallen zwei Zeilen weg, und nur in der Frontmatter am Anfang: die Zeile mit
 *    `minimap-fingerprint` selbst und die Zeile `disable-model-invocation`. So haben die Kopie
 *    unter `.claude/skills/` (mit der Zeile) und die unter `.agents/skills/` (ohne) denselben
 *    Fingerabdruck. Ob die Zeile in eine Kopie gehört, prüft der Vergleich mit dem Ziel, nicht der
 *    Fingerabdruck.
 * 3. Die Dateien nach Pfad sortiert, je Pfad, Zeilenumbruch, Text, getrennt durch ein Nullzeichen;
 *    darüber `textDigest`. Eine geänderte, fehlende oder zusätzliche Datei ändert ihn.
 */
export function skillFingerprint(files: readonly SkillFile[]): string {
  const parts = [...files]
    .map((file) => ({ path: file.path, text: normalised(file.text) }))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
    .map((file) => file.path + '\n' + (file.path === SKILL_FILE ? withoutOwnLines(file.text) : file.text))
  return textDigest(parts.join('\0'))
}

function withoutOwnLines(text: string): string {
  const split = splitFrontmatter(text)
  if (!split) return text
  const head = split.head.filter((line) => !FINGERPRINT_LINE.test(line) && !DISABLE_LINE.test(line))
  return ['---', ...head, '---', ''].join('\n') + split.rest
}

/** Die Zeile `disable-model-invocation` in der Frontmatter einer `SKILL.md`, wie sie dasteht; sonst `undefined`. */
export function disableLine(skillMd: string): string | undefined {
  return splitFrontmatter(normalised(skillMd))?.head.find((line) => DISABLE_LINE.test(line))
}

/** Der Fingerabdruck, den eine `SKILL.md` in ihrer Frontmatter trägt. */
export function storedFingerprint(skillMd: string): string | undefined {
  const split = splitFrontmatter(normalised(skillMd))
  const line = split?.head.find((entry) => FINGERPRINT_LINE.test(entry))
  return line?.match(/^ {2}minimap-fingerprint: "?([0-9a-f]{16})"?$/)?.[1]
}

/** Passt der getragene Fingerabdruck zum Inhalt? Nein heißt: von Hand geändert (abweichend). */
export function verifySkill(files: readonly SkillFile[]): boolean {
  const skill = files.find((file) => file.path === SKILL_FILE)
  const stored = skill && storedFingerprint(skill.text)
  return stored !== undefined && stored === skillFingerprint(files)
}

/** `SKILL.md` und die Referenzen (nach Pfad sortiert) mit Frontmatter und Fingerabdruck. */
export function assembleSkill(parts: SkillParts): SkillFile[] {
  const references = [...parts.references].sort((a, b) => (a.path < b.path ? -1 : 1))
  const draft = [{ path: SKILL_FILE, text: frontmatter(parts, '') + '\n' + parts.body }, ...references]
  const fingerprint = skillFingerprint(draft)
  return [{ path: SKILL_FILE, text: frontmatter(parts, fingerprint) + '\n' + parts.body }, ...references]
}
