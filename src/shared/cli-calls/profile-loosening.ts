/**
 * Die Folge einer Abweichung, die ein Profil lockert (cli-aufrufe/29, ADR 0045): Wo eine Änderung der Abbildung
 * Isolation lockert, steht eine Zeile mit der Folge daneben. Geschlossene Menge; im Zweifel gilt eine Änderung als
 * Lockerung (`other`), nie umgekehrt. Ob ein Profil `full` warnt, hängt nie davon ab.
 */
import { isRecord } from '../util/as-object'
import { profileRow, profileTable } from './profile-overrides'
import type { CallValue, ProfileId } from './types'

export const PROFILE_CONSEQUENCES = ['mode', 'tools', 'asks', 'folder', 'other'] as const
export type ProfileConsequence = (typeof PROFILE_CONSEQUENCES)[number]

/** Wie viel ein Freigabemodus ohne Rückfrage erlaubt (Claude und `agy`); ein unbekannter gilt als der freieste. */
const MODE_RANK: Readonly<Record<string, number>> = {
  plan: 0,
  default: 1,
  manual: 1,
  acceptEdits: 2,
  'accept-edits': 2,
  auto: 3,
  dontAsk: 3,
  bypassPermissions: 4
}

/** Listen von Werkzeugen: als Text mit Komma oder als JSON; `grows`: mehr Namen lockern, sonst weniger. */
const LISTS: Readonly<Record<string, { json: boolean; grows: boolean; consequence: ProfileConsequence }>> = {
  tools: { json: false, grows: true, consequence: 'tools' },
  'disallowed-tools': { json: false, grows: false, consequence: 'tools' },
  'permissions-deny': { json: true, grows: false, consequence: 'tools' },
  'permissions-allow': { json: true, grows: true, consequence: 'asks' },
  'permissions-ask': { json: true, grows: false, consequence: 'asks' }
}

const FOLDER_LIMITS = ['blockReadsOutsideWorkingDirectories', 'blockWritesOutsideWorkingDirectories']

const textOf = (value: CallValue): string | undefined =>
  typeof value === 'object' && typeof value.value === 'string' ? value.value : undefined

function parsed(value: CallValue): unknown {
  const text = textOf(value)
  if (text === undefined) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

const rank = (value: CallValue) => MODE_RANK[textOf(value) ?? ''] ?? Number.POSITIVE_INFINITY

/** Die Namen einer Liste; `absent` ist leer, `undefined`, wenn der Wert keine lesbare Liste ist. */
function names(value: CallValue, json: boolean): string[] | undefined {
  if (value === 'absent') return []
  if (!json) return textOf(value)?.split(',')
  const list = parsed(value)
  return Array.isArray(list) && list.every((item) => typeof item === 'string') ? list : undefined
}

function listLoosening(entry: string, base: CallValue, value: CallValue): ProfileConsequence | undefined {
  const { json, grows, consequence } = LISTS[entry]!
  // Ohne `--tools` bietet Claude alle Werkzeuge an.
  if (entry === 'tools' && value === 'absent') return consequence
  const before = names(base, json)
  const after = names(value, json)
  if (!before || !after) return 'other'
  const [wider, narrower] = grows ? [after, before] : [before, after]
  return wider.some((name) => !narrower.includes(name)) ? consequence : undefined
}

/** `permissions` des Agenten-Turns: fällt eine Ordnergrenze weg, `folder`; jede andere Änderung `other`. */
function folderLoosening(base: CallValue, value: CallValue): ProfileConsequence {
  const before = parsed(base)
  const after = parsed(value)
  const limited = (rules: unknown, key: string) => isRecord(rules) && rules[key] === true
  return FOLDER_LIMITS.some((key) => limited(before, key) && !limited(after, key)) ? 'folder' : 'other'
}

/**
 * Die Folge, wenn `value` als Wert von `entry` in der Zeile des Profils (mit oder ohne Shell, Q42) lockert, gemessen an
 * der Vorgabe dieser Zeile; `undefined`, wenn er gleich bleibt oder strafft.
 */
export function profileLoosening(
  id: string,
  profile: ProfileId,
  entry: string,
  value: CallValue,
  shell = false
): ProfileConsequence | undefined {
  const base = profileRow(profileTable(id).rows, profile, entry, shell)?.value
  if (base === undefined || JSON.stringify(base) === JSON.stringify(value)) return undefined
  if (typeof base === 'object' && 'source' in base) return 'other'
  if (entry === 'permission-mode' || entry === 'mode') return rank(value) > rank(base) ? 'mode' : undefined
  if (entry === 'allow-dangerously-skip-permissions') return value === 'present' ? 'mode' : undefined
  if (entry in LISTS) return listLoosening(entry, base, value)
  if (entry === 'permissions') return folderLoosening(base, value)
  return 'other'
}
