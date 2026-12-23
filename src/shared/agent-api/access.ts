/**
 * Zugriff je Aufrufer (agenten-zugriff/07, Q2, Q3, Q9, Q10): Vor jedem Handler der Agenten-API fragt das Tor
 * (Ticket 14) diese reine Entscheidung, ob der Aufrufer die Stufe der Operation hat. Kein Handler prüft selbst.
 *
 * - Stufen in ihrer Ordnung: Aus, Ansicht (`view`), Sehen (`see`), Steuern (`control`). Eine höhere Stufe
 *   schließt die niedrigeren ein.
 * - Eigene Agenten haben „Ansicht“ ohne Erteilung, außer „Seite mitsenden“ ist im Fenster aus; dann liest kein
 *   eigener Agent dessen Ansicht, auch nicht mit erteiltem Zugriff (Q2). Fremde Aufrufer haben ohne Erteilung nichts.
 * - Ein Fenster einer anderen Umgebung ist `outside-scope`, gleich, was erteilt ist.
 * - Erteilte Zugriffe, offene Anfragen und beendete Zugriffe kommen als Liste `records` aus dem Register
 *   (`src/main/agent-api/access-register.ts`); ein Zugriff, dessen Frist um ist, gilt als abgelaufen, auch
 *   wenn das Register sie noch nicht beendet hat.
 *
 * Das Ergebnis ist erlaubt oder ein Grund aus `ACCESS_REASONS`; `askable` sagt dem Register, ob es dafür eine
 * offene Anfrage anlegt. Fälle: `fixtures/agenten-zugriff/cases.json`.
 */
import type { AbsolutePath } from '../brands'
import { sameFolder, type PathPlatform } from '../path-containment'
import { holderOf, sameHolder, type AccessHolder, type Caller } from './caller'

/** Die Stufen in ihrer Ordnung; jede schließt die vor ihr ein. */
export const ACCESS_LEVELS = ['off', 'view', 'see', 'control'] as const
export type AccessLevel = (typeof ACCESS_LEVELS)[number]

/** Was eine Operation verlangt, eine Erteilung gibt oder eine Anfrage erbittet: jede Stufe außer Aus. */
export const GRANT_LEVELS = ['view', 'see', 'control'] as const
export type GrantLevel = (typeof GRANT_LEVELS)[number]

/** Hat, wer `held` hat, auch `required`? */
export function covers(held: AccessLevel, required: AccessLevel): boolean {
  return ACCESS_LEVELS.indexOf(held) >= ACCESS_LEVELS.indexOf(required)
}

/** Die höhere von zwei Stufen. */
function higher(a: AccessLevel, b: AccessLevel): AccessLevel {
  return covers(a, b) ? a : b
}

/** Die Gründe, aus denen ein Aufruf nicht durchgeht; eine geschlossene Menge für CLI und MCP (Exitcode 3). */
export const ACCESS_REASONS = [
  'no-access',
  'access-pending',
  'access-expired',
  'access-revoked',
  'outside-scope',
  'user-active'
] as const
export type AccessReason = (typeof ACCESS_REASONS)[number]

/** Die Fristen eines Zugriffs (Q10): 15 Minuten, 1 Stunde, bis zum Ende der App. */
export const ACCESS_DURATIONS = ['15m', '1h', 'app'] as const
export type AccessDuration = (typeof ACCESS_DURATIONS)[number]
export const DEFAULT_ACCESS_DURATION: AccessDuration = '15m'

const MINUTE = 60_000
const DURATION_MS: Record<Exclude<AccessDuration, 'app'>, number> = { '15m': 15 * MINUTE, '1h': 60 * MINUTE }

/** Bis wann ein Zugriff ab `now` gilt; `'app'`: bis zum Ende der App. */
export function untilOf(duration: AccessDuration, now: number): number | 'app' {
  return duration === 'app' ? 'app' : now + DURATION_MS[duration]
}

/**
 * Warum ein Zugriff endete: Frist um, widerrufen, oder die Anfrage abgelehnt (agenten-zugriff/17). Abgelehnt gilt
 * wie widerrufen bis zum nächsten Erteilen, antwortet aber `no-access`: Ohne Ja bleibt es bei keinem Zugriff (Q9).
 */
export const ACCESS_ENDINGS = ['expired', 'revoked', 'declined'] as const
export type AccessEnding = (typeof ACCESS_ENDINGS)[number]

interface RecordBase {
  holder: AccessHolder
  environment: AbsolutePath
  level: GrantLevel
}

/** Ein Eintrag des Registers: laufender Zugriff, offene Anfrage oder beendeter Zugriff. */
export type AccessRecord =
  | (RecordBase & { state: 'granted'; until: number | 'app' })
  | (RecordBase & { state: 'pending' })
  | (RecordBase & { state: 'ended'; ending: AccessEnding })

export interface AccessQuestion {
  caller: Caller
  /** Die Stufe der Operation. */
  required: GrantLevel
  records: readonly AccessRecord[]
  /** Die Umgebung des Fensters, auf das die Operation zielt. */
  environment: AbsolutePath
  now: number
  /** Der Schalter „Seite mitsenden“ dieses Fensters (Q2, je Fenster). */
  pageIncluded: boolean
  /** Der Nutzer arbeitet gerade mit Eingabe im Fenster; nur Steuern wartet dann (Q8). */
  userActive?: boolean
  platform: PathPlatform
}

export type AccessVerdict =
  | { ok: true; level: AccessLevel }
  /** `askable`: Eine Erteilung könnte helfen, das Register legt eine offene Anfrage an. */
  | { reason: AccessReason; askable: boolean }

/** Läuft der Zugriff zu `now` noch? */
export function isRunning(record: AccessRecord, now: number): boolean {
  return record.state === 'granted' && (record.until === 'app' || record.until > now)
}

/** Die Stufe, die der Aufrufer in der Umgebung hält: aus laufenden Zugriffen, bei eigenen Agenten mindestens Ansicht. */
function heldLevel(caller: Caller, mine: readonly AccessRecord[], now: number): AccessLevel {
  const own: AccessLevel = caller.kind === 'minimap-agent' ? 'view' : 'off'
  return mine.filter((record) => isRunning(record, now)).reduce<AccessLevel>((held, r) => higher(held, r.level), own)
}

/** Ohne die Stufe: offen angefragt, beendet (das letzte Ende zählt) oder nie erteilt. */
function missing(mine: readonly AccessRecord[], required: GrantLevel): AccessVerdict {
  const relevant = mine.filter((record) => covers(record.level, required))
  if (relevant.some((record) => record.state === 'pending')) return { reason: 'access-pending', askable: false }
  const last = relevant.findLast((record) => record.state !== 'pending')
  if (last?.state === 'ended' && last.ending === 'revoked') return { reason: 'access-revoked', askable: false }
  if (last?.state === 'ended' && last.ending === 'declined') return { reason: 'no-access', askable: false }
  if (last) return { reason: 'access-expired', askable: true }
  return { reason: 'no-access', askable: true }
}

export function accessFor(question: AccessQuestion): AccessVerdict {
  const { caller, required, environment, now, platform } = question
  if (!sameFolder(caller.environment, environment, platform)) return { reason: 'outside-scope', askable: false }
  if (caller.kind === 'minimap-agent' && !question.pageIncluded) return { reason: 'no-access', askable: false }
  const holder = holderOf(caller)
  const mine = question.records.filter(
    (record) => sameHolder(record.holder, holder) && sameFolder(record.environment, environment, platform)
  )
  const held = heldLevel(caller, mine, now)
  if (!covers(held, required)) return missing(mine, required)
  if (required === 'control' && question.userActive) return { reason: 'user-active', askable: false }
  return { ok: true, level: held }
}
