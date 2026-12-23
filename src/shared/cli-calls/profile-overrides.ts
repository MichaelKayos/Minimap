/**
 * Abweichungen der Profilabbildung (cli-aufrufe/29, ADR 0045, Q16): was ein Profil je Weg setzt, lässt sich in
 * `cli-calls.json` unter `paths.<weg>.profiles.<profil>` ändern oder entfernen. Einstellbar ist nur ein Wert, den das
 * Profil selbst setzt und der `policy` ist: `read-only` nie (Inbox, Studio, Antwort nur lesend und die Regel
 * `readOnly` der Umgebung verlassen sich darauf), Codex-RPC, das Werkzeugangebot von Ollama und der Modus auf `--bg`
 * (Q28) auch nicht (fest in der Abbildung). Speichern, Lesen und Zusammensetzen prüfen mit derselben Regel. Eine
 * Abweichung gilt je Zeile (Q42): die Zeilen mit `shell: true` stehen unter `<profil>+shell` (`profileKey`).
 */
import { cliCallPath } from './catalog'
import { OLLAMA_PROFILES, profileValues } from './profiles'
import { valueProblem } from './values'
import type {
  CallEntry,
  CallValue,
  CallValues,
  ChosenProfile,
  CliCallReason,
  PathOverrides,
  ProfileEntry,
  ProfileId,
  ProfileKey
} from './types'

/** Die Abbildung von Ollama hat keinen Weg mit Prozess; unter dieser Kennung ist sie nur lesend erreichbar. */
export const OLLAMA_TABLE = 'ollama'

interface ProfileTable {
  readonly rows: readonly ProfileEntry[]
  readonly entries: readonly CallEntry[]
}

/** Die Abbildung eines Wegs (oder von Ollama) mit den Einträgen des Wegs; leer ohne Abbildung. */
export function profileTable(id: string): ProfileTable {
  if (id === OLLAMA_TABLE) return { rows: OLLAMA_PROFILES, entries: [] }
  const path = cliCallPath(id)
  return { rows: path?.profiles ?? [], entries: path?.entries ?? [] }
}

/** Der Weg, dessen Abbildung mit Abweichungen die Werte des Profils gibt (Q44): `profilesFrom` oder er selbst. */
export const profileSource = (id: string): string => cliCallPath(id)?.profilesFrom ?? id

/**
 * Die gespeicherten Abweichungen, wie ein Start oder die Vorschau eines Wegs sie nimmt: die Abweichungen der Profile
 * vom Weg in `profilesFrom` (Q44), die übrigen vom Weg selbst. Eigene Abweichungen der Profile dort wirken nicht.
 */
export function withProfileSource(id: string, of: (path: string) => PathOverrides): PathOverrides {
  const source = profileSource(id)
  if (source === id) return of(id)
  const { profiles: _own, ...rest } = of(id)
  const { profiles } = of(source)
  return { ...rest, ...(profiles && { profiles }) }
}

/** Wo die Abweichungen der Zeilen mit oder ohne Shell eines Profils stehen (Q42). */
export const profileKey = (profile: ProfileId, shell = false): ProfileKey => (shell ? `${profile}+shell` : profile)

/** Die Zeile eines Eintrags im Profil, mit oder ohne Shell; fehlt, wenn das Profil sie nicht setzt. */
export const profileRow = (rows: readonly ProfileEntry[], profile: ProfileId, entry: string, shell = false) =>
  rows.find((row) => row.profile === profile && row.entry === entry && !!row.shell === shell)

/** Die Form eines Werts: die Vorgabe der Zeile, ohne Wert die der Zeile ohne Shell (`disallowed-tools`), Nutzerregeln als Text. */
function formOf(rows: readonly ProfileEntry[], row: ProfileEntry): CallValue {
  const value =
    row.value === 'absent' && row.shell ? (profileRow(rows, row.profile, row.entry)?.value ?? 'absent') : row.value
  return typeof value === 'object' && 'source' in value ? { value: '' } : value
}

/**
 * Der Grund gegen eine Abweichung eines Werts der Abbildung: `unknown` für einen Weg ohne Abbildung, ein Profil, das
 * er nicht anbietet, oder einen Eintrag, den die Zeile (mit oder ohne Shell) nicht setzt; `flag-locked` für
 * `read-only` und feste Werte; sonst die Prüfung der Form gegen den Wert der Abbildung (Nutzerregeln sind JSON-Text).
 */
export function profileEntryProblem(
  id: string,
  profile: ProfileId,
  entry: string,
  value: CallValues[string],
  shell = false
): CliCallReason | 'unknown' | undefined {
  const { rows, entries } = profileTable(id)
  if (!rows.some((row) => row.profile === profile)) return 'unknown'
  if (profile === 'read-only') return 'flag-locked'
  const row = profileRow(rows, profile, entry, shell)
  if (!row) return 'unknown'
  if (row.role === 'protocol') return 'flag-locked'
  return valueProblem(entries.find((candidate) => candidate.id === entry)?.kind, formOf(rows, row), value)
}

/** Die Abweichungen einer Zeile, die wirken: ohne die, die die Prüfung abweist. */
function usable(id: string, profile: ProfileId, changed: CallValues | undefined, shell: boolean): CallValues {
  const kept = Object.entries(changed ?? {}).filter(
    ([entry, value]) => profileEntryProblem(id, profile, entry, value, shell) === undefined
  )
  return Object.fromEntries(kept)
}

/**
 * Der Grund, mit dem die Zusammensetzung die Abweichungen eines Profils abweist: `flag-locked` oder `value-invalid`.
 * Eine Abweichung für einen Eintrag, den die Zeile nicht mehr setzt, wirkt nicht und ist kein Grund.
 */
export function profileOverridesProblem(
  id: string,
  profile: ProfileId,
  overrides: Pick<PathOverrides, 'profiles'>
): CliCallReason | undefined {
  const source = profileSource(id)
  for (const shell of [false, true])
    for (const [entry, value] of Object.entries(overrides.profiles?.[profileKey(profile, shell)] ?? {})) {
      const problem = profileEntryProblem(source, profile, entry, value, shell)
      if (problem && problem !== 'unknown') return problem
    }
  return undefined
}

/**
 * Die wirksamen Werte des gewählten Profils eines Wegs: die Abbildung, darüber die gültigen Abweichungen je Zeile. Für
 * die Zusammensetzung und für die Prüfungen der Adapter (Modus und Werkzeuge im `init` von Claude), damit beide
 * denselben Wert nehmen; mit `profilesFrom` die Abbildung jenes Wegs (Q44). `undefined` wie bei `profileValues`.
 */
export function effectiveProfile(
  id: string,
  chosen: ChosenProfile,
  overrides: Pick<PathOverrides, 'profiles'>
): CallValues | undefined {
  const source = profileSource(id)
  const own = (shell: boolean) => usable(source, chosen.id, overrides.profiles?.[profileKey(chosen.id, shell)], shell)
  return profileValues(profileTable(source).rows, chosen, own(false), own(true))
}
