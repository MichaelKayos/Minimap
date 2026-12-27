/**
 * Was vor dem Markdown-Export im Eintragstext erkannt wird (M15, Ticket 67.2; P0-06): Zugangsdaten
 * (Token-, Schlüssel- und Passwortmuster) und interne Pfade (Profil- und Nutzerdatenordner, absolute
 * Pfade außerhalb des Projekts). Betroffene Einträge verlassen den Bestand nicht; genannt werden nur
 * Kennung, Abschnitt und Grund aus einer geschlossenen Menge, nie der gefundene Wert. Reine Logik: Die
 * internen Ordner gibt der Hauptprozess mit.
 */
import { PROVIDER_KEYS } from '../util/credentials'
import type { ExchangeMaterial } from './exchange'

type Masked = NonNullable<ExchangeMaterial['masked']>
type MaskCause = Masked[number]['cause']

/** Das Projekt und die Ordner, die nie in eine Datei gehören (Profil, Nutzerdaten, Protokolle). */
export interface PathRules {
  root: string
  internal: readonly string[]
}

/**
 * Strenger als die Masken in `util/credentials.ts` (längere Tokens, ein ganzes JWT): Hier fällt der ganze Eintrag aus
 * dem Export, dort nur der Fund aus der Anzeige. Gemeinsam sind die Schlüssel mit fester Form (`PROVIDER_KEYS`).
 */
const CREDENTIALS: readonly RegExp[] = [
  /\bgh[pousr]_[A-Za-z0-9]{36,}/,
  /\bgithub_pat_[A-Za-z0-9_]{22,}/,
  /\bsk-[A-Za-z0-9_-]{20,}/,
  ...PROVIDER_KEYS.map((pattern) => new RegExp(pattern)),
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
  /\bBearer\s+[A-Za-z0-9._~+/-]{20,}/,
  /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@]+:[^\s/@]+@/i,
  /\b(?:password|passwort|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|client[_-]?secret)\s*[:=]\s*["']?[^\s"']{8,}/i
]

/** Absolute Pfade: Laufwerk, UNC, Heimatkürzel und die üblichen Wurzeln unter macOS und Linux. */
const POSIX_ROOTS = 'Users|home|root|var|tmp|private|etc|opt|Volumes|mnt|srv|usr|Library|System|proc|dev|run|media|snap'
const ABSOLUTE = new RegExp(
  [
    String.raw`(?<![\w])[A-Za-z]:[\\/][^\s"'\x60<>|]*`,
    String.raw`(?<![\w\\])\\\\[\w.$-]+\\[^\s"'\x60<>|]*`,
    String.raw`(?<![\w.:/~-])~[\\/][^\s"'\x60<>|]*`,
    String.raw`(?<![\w.:/~-])/(?:${POSIX_ROOTS})(?=/|$|[\s"'\x60),;])[^\s"'\x60<>|]*`
  ].join('|'),
  'g'
)

const windowsLike = (path: string) => /^[A-Za-z]:|^\\\\/.test(path)
/** Vergleichbar gemacht: Trenner `/`, ohne Satzzeichen am Ende, unter Windows ohne Groß/Klein. */
function comparable(path: string, fold: boolean): string {
  const plain = path
    .replace(/[\\/]+/g, '/')
    .replace(/[.,;:)]+$/, '')
    .replace(/\/$/, '')
  return fold ? plain.toLowerCase() : plain
}

const within = (path: string, folder: string) => path === folder || path.startsWith(folder + '/')

function pathCause(text: string, rules: PathRules): MaskCause | undefined {
  for (const match of text.matchAll(ABSOLUTE)) {
    const token = match[0]
    if (token.startsWith('~')) return 'internal-path'
    const fold = windowsLike(token)
    const path = comparable(token, fold)
    if (rules.internal.some((folder) => folder && within(path, comparable(folder, fold)))) return 'internal-path'
    if (!within(path, comparable(rules.root, fold))) return 'internal-path'
  }
  return undefined
}

/** Warum ein Text nicht in eine Datei darf; Zugangsdaten vor Pfaden. Ohne Fund `undefined`. */
export function sensitiveCause(text: string, rules: PathRules): MaskCause | undefined {
  if (CREDENTIALS.some((pattern) => pattern.test(text))) return 'credential'
  return pathCause(text, rules)
}

/**
 * Das Material ohne betroffene Einträge. Ein so geleerter Abschnitt bleibt zulässig (`empty`), damit der
 * Abgleich (Ticket 68) seine Kennung kennt; die Kennungen der Einträge hält er wie zurückgehaltene.
 */
export function maskSensitive(material: ExchangeMaterial, rules: PathRules): ExchangeMaterial {
  const masked: Masked = []
  const emptied: string[] = []
  const sections = material.sections.flatMap((section) => {
    const kept = section.entries.filter((entry) => {
      const cause = sensitiveCause(entry.text, rules)
      if (cause) masked.push({ id: entry.id, section: section.section, cause })
      return !cause
    })
    if (kept.length === section.entries.length) return [section]
    if (!kept.length) emptied.push(section.section)
    return kept.length ? [{ ...section, entries: kept }] : []
  })
  if (!masked.length) return material
  const empty = [...(material.empty ?? []), ...emptied]
  return { ...material, sections, masked, ...(empty.length && { empty }) }
}
