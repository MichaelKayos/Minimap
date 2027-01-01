/**
 * Die Abweichungen je Weg in `userData/cli-calls.json` (cli-aufrufe/08, ADR 0045), rein: lesen, ändern, zurücksetzen.
 *
 * Form: `paths.<weg>` mit `entries` (Richtlinieneinträge: geändert oder `absent`), `extra` (Zusatzargumente) und `env`
 * (Zusatzvariablen, optional `secret`) und `profiles` (Abweichungen der Profilabbildung je Profil, cli-aufrufe/29,
 * geprüft in `profile-overrides.ts`; die Zeilen mit Shell unter `<profil>+shell`, Q42). Jeder Teil wird für sich gelesen
 * (Valibot) und mit denselben Regeln geprüft wie beim Speichern: Ein ungültiger Teil fällt weg und steht in `invalid`,
 * der Rest wirkt. Eine Abweichung für einen Weg oder Eintrag, den der Katalog nicht kennt oder der jetzt fest ist,
 * wirkt nicht und fällt beim nächsten Schreiben weg. Geschrieben wird nur `paths`; `programs` (cli-aufrufe/07) und
 * Unbekanntes bleiben.
 */
import * as v from 'valibot'
import { asObject, isRecord } from '../util/as-object'
import { CLI_CALL_PATHS, cliCallPath } from './catalog'
import { entryProblem, extraProblems, storedVariableProblem } from './compose'
import { profileEntryProblem, profileKey, profileRow, profileTable } from './profile-overrides'
import {
  PROFILE_IDS,
  type CallPath,
  type CallValue,
  type CallValues,
  type CliCallReason,
  type ExtraVariable,
  type PathOverrides,
  type ProfileId,
  type ProfileKey,
  type ProfileOverrides
} from './types'
import { sameValue } from './values'

export type StoredPaths = Readonly<Record<string, PathOverrides>>

/** Ein Teil, der nicht wirkt; ohne Werte, das Protokoll nennt nur Weg, Teil und Grund. */
interface InvalidPathPart {
  path?: string
  part?: 'entries' | 'extra' | 'env' | 'profiles'
  /** Nur eine Kennung aus `PROFILE_IDS`; ein unbekanntes Profil steht ohne Namen da. */
  profile?: ProfileId
  /** Die Zeile mit Shell (`<profil>+shell`, Q42). */
  shell?: true
  entry?: string
  reason: 'shape' | 'unknown-path' | 'unknown-profile' | 'unknown-entry' | CliCallReason
}

const callValue = v.union([
  v.literal('present'),
  v.literal('absent'),
  v.object({ value: v.string() }),
  v.object({ value: v.array(v.string()) })
])
const extraList = v.array(v.string())
const variable = v.object({ name: v.string(), value: v.string(), secret: v.optional(v.literal(true)) })

type Invalid = InvalidPathPart[]

function readEntries(pathId: string, stored: unknown, invalid: Invalid): CallValues | undefined {
  if (stored === undefined) return undefined
  if (!isRecord(stored)) return void invalid.push({ path: pathId, part: 'entries', reason: 'shape' })
  const entries: Record<string, CallValue> = {}
  for (const [id, value] of Object.entries(stored)) {
    if (!v.is(callValue, value)) {
      invalid.push({ path: pathId, part: 'entries', entry: id, reason: 'shape' })
      continue
    }
    const problem = entryProblem(pathId, id, value)
    if (problem) invalid.push({ path: pathId, part: 'entries', entry: id, reason: unknownEntry(problem) })
    else entries[id] = value
  }
  return Object.keys(entries).length ? entries : undefined
}

const unknownEntry = (problem: CliCallReason | 'unknown') => (problem === 'unknown' ? 'unknown-entry' : problem)

/** Zusatzargumente sind ein Teil: Ist eines ungültig, fällt die Liste weg, damit kein Wert ohne sein Flag bleibt. */
function readExtra(pathId: string, stored: unknown, invalid: Invalid): readonly string[] | undefined {
  if (stored === undefined) return undefined
  if (!v.is(extraList, stored)) return void invalid.push({ path: pathId, part: 'extra', reason: 'shape' })
  const problem = extraProblems(pathId, stored).find((reason) => reason !== undefined)
  if (problem) return void invalid.push({ path: pathId, part: 'extra', reason: problem })
  return stored.length ? stored : undefined
}

function readEnv(pathId: string, stored: unknown, invalid: Invalid): readonly ExtraVariable[] | undefined {
  if (stored === undefined) return undefined
  if (!Array.isArray(stored)) return void invalid.push({ path: pathId, part: 'env', reason: 'shape' })
  const kept: ExtraVariable[] = []
  const entries: readonly unknown[] = stored
  for (const item of entries) {
    const known = v.is(variable, item) ? item : undefined
    const problem = known ? storedVariableProblem(known) : 'shape'
    if (problem) invalid.push({ path: pathId, part: 'env', reason: problem })
    else if (known) kept.push(known)
  }
  return kept.length ? kept : undefined
}

/** Das Profil und die Zeile eines Schlüssels unter `profiles` (`<profil>` oder `<profil>+shell`); fehlt, wenn unbekannt. */
function parseKey(key: string): { profile: ProfileId; shell: boolean } | undefined {
  const shell = key.endsWith('+shell')
  const profile = shell ? key.slice(0, -'+shell'.length) : key
  return (PROFILE_IDS as readonly string[]).includes(profile) ? { profile: profile as ProfileId, shell } : undefined
}

function readProfile(pathId: string, key: { profile: ProfileId; shell: boolean }, stored: unknown, invalid: Invalid) {
  const { profile, shell } = key
  const where = { path: pathId, part: 'profiles', profile, ...(shell && { shell }) } as const
  if (!isRecord(stored)) return void invalid.push({ ...where, reason: 'shape' })
  const values: Record<string, CallValue> = {}
  for (const [entry, value] of Object.entries(stored)) {
    if (!v.is(callValue, value)) {
      invalid.push({ ...where, entry, reason: 'shape' })
      continue
    }
    const problem = profileEntryProblem(pathId, profile, entry, value, shell)
    if (problem) invalid.push({ ...where, entry, reason: unknownEntry(problem) })
    else values[entry] = value
  }
  return values
}

/** Die Einträge, die das Profil eines Wegs in einer Zeile mit Shell setzt. */
const shellEntries = (pathId: string, profile: ProfileId) =>
  profileTable(pathId)
    .rows.filter((row) => row.profile === profile && row.shell)
    .map((row) => row.entry)

/**
 * Vor Q42 galt eine Abweichung für beide Zeilen: Fehlt `<profil>+shell`, stehen die Abweichungen der Einträge mit
 * einer Zeile mit Shell gelesen auch dort, soweit die Zeile sie nimmt.
 */
function legacyShell(pathId: string, profile: ProfileId, base: CallValues): CallValues {
  const kept = Object.entries(base).filter(
    ([entry, value]) =>
      shellEntries(pathId, profile).includes(entry) &&
      profileEntryProblem(pathId, profile, entry, value, true) === undefined
  )
  return Object.fromEntries(kept)
}

function readProfiles(pathId: string, stored: unknown, invalid: Invalid): ProfileOverrides | undefined {
  if (stored === undefined) return undefined
  if (!isRecord(stored)) return void invalid.push({ path: pathId, part: 'profiles', reason: 'shape' })
  const profiles: Partial<Record<ProfileKey, CallValues>> = {}
  for (const [key, values] of Object.entries(stored)) {
    const parsed = parseKey(key)
    if (!parsed) invalid.push({ path: pathId, part: 'profiles', reason: 'unknown-profile' })
    else {
      const read = readProfile(pathId, parsed, values, invalid)
      if (read) profiles[profileKey(parsed.profile, parsed.shell)] = read
    }
  }
  for (const profile of PROFILE_IDS) {
    const base = profiles[profile]
    if (base && !(profileKey(profile, true) in stored))
      profiles[profileKey(profile, true)] = legacyShell(pathId, profile, base)
  }
  return compactProfiles(pathId, profiles)
}

function readPath(pathId: string, stored: unknown, invalid: Invalid): PathOverrides | undefined {
  if (!cliCallPath(pathId)) return void invalid.push({ path: pathId, reason: 'unknown-path' })
  if (!isRecord(stored)) return void invalid.push({ path: pathId, reason: 'shape' })
  const entries = readEntries(pathId, stored['entries'], invalid)
  const extra = readExtra(pathId, stored['extra'], invalid)
  const env = readEnv(pathId, stored['env'], invalid)
  const profiles = readProfiles(pathId, stored['profiles'], invalid)
  const read = {
    ...(entries && { entries }),
    ...(extra && { extra }),
    ...(env && { env }),
    ...(profiles && { profiles })
  }
  return Object.keys(read).length ? read : undefined
}

/** Liest `paths` aus dem Inhalt der Datei (ohne `version`); `undefined` heißt: keine Datei. */
export function readCliCallPaths(value: unknown): { paths: StoredPaths; invalid: InvalidPathPart[] } {
  const invalid: InvalidPathPart[] = []
  const stored = asObject(value)['paths']
  if (stored === undefined) return { paths: {}, invalid }
  if (!isRecord(stored)) return { paths: {}, invalid: [{ reason: 'shape' }] }
  const paths: Record<string, PathOverrides> = {}
  for (const [pathId, overrides] of Object.entries(stored)) {
    const read = readPath(pathId, overrides, invalid)
    if (read) paths[pathId] = read
  }
  return { paths, invalid }
}

/**
 * Ohne leere Profile; `undefined`, wenn keines bleibt. Ein leeres `<profil>+shell` bleibt, solange `<profil>` einen
 * Eintrag mit einer Zeile mit Shell ändert: Es zeigt, dass die Abweichung nur für die Zeile ohne Shell gilt (Q42).
 */
function compactProfiles(pathId: string, profiles: ProfileOverrides | undefined): ProfileOverrides | undefined {
  if (!profiles) return undefined
  const kept = PROFILE_IDS.flatMap((profile) => keptProfile(pathId, profile, profiles))
  return kept.length ? Object.fromEntries(kept) : undefined
}

const filled = (values: CallValues | undefined): values is CallValues => !!values && Object.keys(values).length > 0

/** Die Teile eines Profils, die bleiben: `<profil>` mit Werten, `<profil>+shell` mit Werten oder als Zeichen. */
function keptProfile(pathId: string, profile: ProfileId, profiles: ProfileOverrides): [ProfileKey, CallValues][] {
  const base = profiles[profile]
  const shell = profiles[profileKey(profile, true)]
  const kept: [ProfileKey, CallValues][] = filled(base) ? [[profile, base]] : []
  const marks = filled(base) && Object.keys(base).some((entry) => shellEntries(pathId, profile).includes(entry))
  return filled(shell) || marks ? [...kept, [profileKey(profile, true), shell ?? {}]] : kept
}

/** Ohne leere Teile; ein Weg ohne Abweichung ist keiner. */
function compact(pathId: string, overrides: PathOverrides): PathOverrides | undefined {
  const { entries, extra, env } = overrides
  const profiles = compactProfiles(pathId, overrides.profiles)
  const read = {
    ...(entries && Object.keys(entries).length && { entries }),
    ...(extra?.length && { extra }),
    ...(env?.length && { env }),
    ...(profiles && { profiles })
  }
  return Object.keys(read).length ? read : undefined
}

/**
 * Der Inhalt mit neuen Abweichungen der Wege, die `change` nennt (`undefined`: zurück zur Vorgabe). Die übrigen Wege
 * stehen danach so, wie sie gelesen wirken: Was nicht wirkt, fällt dabei weg.
 */
export function withPaths(
  content: unknown,
  change: (paths: StoredPaths) => Readonly<Record<string, PathOverrides | undefined>>
): Record<string, unknown> {
  const { paths: _old, ...rest } = asObject(content)
  const current = readCliCallPaths(content).paths
  const merged: Record<string, PathOverrides> = {}
  for (const [pathId, overrides] of Object.entries({ ...current, ...change(current) })) {
    const kept = overrides && compact(pathId, overrides)
    if (kept) merged[pathId] = kept
  }
  return Object.keys(merged).length ? { ...rest, paths: merged } : rest
}

/** Eine Abweichung eines Eintrags ändern (`value`) oder zurücksetzen (`undefined`). */
export function withEntry(overrides: PathOverrides | undefined, id: string, value: CallValue | undefined) {
  const { [id]: _old, ...others } = overrides?.entries ?? {}
  return { ...overrides, entries: value === undefined ? others : { ...others, [id]: value } }
}

/** Eine Abweichung der Profilabbildung in der Zeile mit oder ohne Shell ändern (`value`) oder zurücksetzen (`undefined`). */
export function withProfileEntry(
  overrides: PathOverrides | undefined,
  profile: ProfileId,
  entry: string,
  value: CallValue | undefined,
  shell = false
): PathOverrides {
  const key = profileKey(profile, shell)
  const { [key]: current, ...profiles } = overrides?.profiles ?? {}
  const { [entry]: _old, ...others } = current ?? {}
  const next = value === undefined ? others : { ...others, [entry]: value }
  return { ...overrides, profiles: Object.keys(next).length ? { ...profiles, [key]: next } : profiles }
}

/** Ein neuer Wert: der eines Richtlinieneintrags oder einer Zeile der Profilabbildung. */
export type ValueChange =
  | { part: 'entry'; entry: string; value: CallValue }
  | { part: 'profile'; profile: ProfileId; entry: string; value: CallValue; shell?: boolean | undefined }

/**
 * Ändert einen Wert eines Wegs. Gleich der Vorgabe heißt zurücksetzen, für Werte und Profile nur hier (cli-aufrufe/55):
 * Gespeichert wird nie eine Abweichung, die keine ist.
 */
export function withValue(pathId: string, overrides: PathOverrides | undefined, change: ValueChange): PathOverrides {
  const { rows, entries } = profileTable(pathId)
  const fallback =
    change.part === 'entry'
      ? entries.find((entry) => entry.id === change.entry)?.default
      : profileRow(rows, change.profile, change.entry, change.shell)?.value
  const value = fallback !== undefined && sameValue(change.value, fallback) ? undefined : change.value
  return change.part === 'entry'
    ? withEntry(overrides, change.entry, value)
    : withProfileEntry(overrides, change.profile, change.entry, value, change.shell)
}

/** Setzt ein Profil zurück, beide Zeilen (Q42). */
export function withoutProfile(overrides: PathOverrides | undefined, profile: ProfileId): PathOverrides {
  const { [profile]: _old, [profileKey(profile, true)]: _shell, ...others } = overrides?.profiles ?? {}
  return { ...overrides, profiles: others }
}

/** Die Wege eines Anbieters, für „Alle zurücksetzen“. */
export const pathsOf = (provider: CallPath['provider']): string[] =>
  CLI_CALL_PATHS.filter((path) => path.provider === provider).map((path) => path.id)
