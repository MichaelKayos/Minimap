/**
 * Die Folge einer Abweichung, die ein Profil lockert (cli-aufrufe/29, ADR 0045): Wo eine Änderung der Abbildung
 * Isolation lockert, steht eine Zeile mit der Folge daneben. Geschlossene Menge; im Zweifel gilt eine Änderung als
 * Lockerung (`other`), nie umgekehrt. Ob ein Profil `full` warnt, hängt nie davon ab.
 */
import { isRecord } from '../util/as-object'
import { cliCallPath } from './catalog'
import { profileRow, profileTable } from './profile-overrides'
import { CLI_PROVIDERS, type CliProvider } from './providers'
import type { CallValue, ProfileId } from './types'
import { sameValue, textValue } from './values'

export const PROFILE_CONSEQUENCES = ['mode', 'tools', 'asks', 'folder', 'other'] as const
export type ProfileConsequence = (typeof PROFILE_CONSEQUENCES)[number]

type Modes = NonNullable<CliProvider['modes']>
type List = NonNullable<CliProvider['lists']>[string]
type Folders = NonNullable<CliProvider['folders']>

/** Was der Anbieter eines Wegs in der Tabelle über Modi, Listen und Ordnergrenzen sagt; leer ohne Weg (Ollama). */
function providerOf(pathId: string): CliProvider {
  const path = cliCallPath(pathId)
  return path ? CLI_PROVIDERS[path.provider] : {}
}

function parsed(value: CallValue): unknown {
  const text = textValue(value)
  if (text === undefined) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** Wie viel ein Modus erlaubt, nach der Tabelle des Anbieters; ein unbekannter gilt als der freieste. */
const freedomOf = ({ freedom }: Modes, value: CallValue) => freedom[textValue(value) ?? ''] ?? Number.POSITIVE_INFINITY

/** Die Namen einer Liste; `absent` ist leer, `undefined`, wenn der Wert keine lesbare Liste ist. */
function names(value: CallValue, json: boolean): string[] | undefined {
  if (value === 'absent') return []
  if (!json) return textValue(value)?.split(',')
  const list = parsed(value)
  return Array.isArray(list) && list.every((item) => typeof item === 'string') ? list : undefined
}

function listLoosening(
  { json, grows, absentIsAll, consequence }: List,
  base: CallValue,
  value: CallValue
): ProfileConsequence | undefined {
  if (absentIsAll && value === 'absent') return consequence
  const before = names(base, json)
  const after = names(value, json)
  if (!before || !after) return 'other'
  const [wider, narrower] = grows ? [after, before] : [before, after]
  return wider.some((name) => !narrower.includes(name)) ? consequence : undefined
}

/** Die Regeln als Objekt: fällt eine Ordnergrenze weg, `folder`; jede andere Änderung `other`. */
function folderLoosening({ limits }: Folders, base: CallValue, value: CallValue): ProfileConsequence {
  const before = parsed(base)
  const after = parsed(value)
  const limited = (rules: unknown, key: string) => isRecord(rules) && rules[key] === true
  return limits.some((key) => limited(before, key) && !limited(after, key)) ? 'folder' : 'other'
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
  if (base === undefined || sameValue(base, value)) return undefined
  if (typeof base === 'object' && 'source' in base) return 'other'
  const { modes, lists, folders } = providerOf(id)
  if (modes?.entry === entry) return freedomOf(modes, value) > freedomOf(modes, base) ? 'mode' : undefined
  if (modes?.unlock === entry) return value === 'present' ? 'mode' : undefined
  const list = lists?.[entry]
  if (list) return listLoosening(list, base, value)
  return folders?.entry === entry ? folderLoosening(folders, base, value) : 'other'
}
