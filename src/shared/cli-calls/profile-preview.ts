/**
 * Die Abbildung der Profile eines Wegs für die Vorschau (cli-aufrufe/29): je Profil seine Werte mit Vorgabe, wirksamem
 * Wert und Zustand (`default`, `changed`, `locked`), die Folge einer Lockerung und die Warnung bei `full`. Die Warnung
 * hängt nur am Profil, nie an einer Abweichung (Q11, Q16). Ollama steht unter `OLLAMA_TABLE`, nur lesend.
 */
import { profileLoosening, type ProfileConsequence } from './profile-loosening'
import { profileEntryProblem, profileKey, profileSource, profileTable } from './profile-overrides'
import { offeredProfiles } from './profiles'
import type { CallEntry, CallValue, PathOverrides, ProfileEntry, ProfileId, ProfileSource } from './types'

interface ProfileRowPreview {
  readonly entry: string
  /** Der Name des Eintrags im Katalog der Texte; fehlt ohne Weg (Ollama). */
  readonly label?: CallEntry['label']
  /** Gilt nur mit der Unterwahl `shell`; eigene Abweichung unter `<profil>+shell` (Q42). */
  readonly shell: boolean
  readonly default: CallValue | ProfileSource
  readonly value: CallValue | ProfileSource
  readonly state: 'default' | 'changed' | 'locked'
  readonly loosens?: ProfileConsequence
}

export interface ProfilePreview {
  readonly profile: ProfileId
  /** `full` warnt immer, gleich welche Abweichung. */
  readonly warns: boolean
  /** Kein Wert einstellbar (`read-only`, Codex-RPC, Ollama, `claude.background`). */
  readonly locked: boolean
  /** Der Weg, aus dessen Profil die Werte kommen (Q44, `profilesFrom`); fehlt, wenn es der eigene ist. */
  readonly from?: string
  readonly rows: readonly ProfileRowPreview[]
}

/** Die gespeicherte Abweichung einer Zeile, wenn sie wirkt. */
function usableOverride(id: string, row: ProfileEntry, overrides: PathOverrides): CallValue | undefined {
  const changed = overrides.profiles?.[profileKey(row.profile, row.shell)]?.[row.entry]
  if (changed === undefined) return undefined
  return profileEntryProblem(id, row.profile, row.entry, changed, row.shell) === undefined ? changed : undefined
}

function stateOf(row: ProfileEntry, changed: CallValue | undefined): ProfileRowPreview['state'] {
  if (row.role === 'protocol' || row.profile === 'read-only') return 'locked'
  return changed === undefined ? 'default' : 'changed'
}

function rowPreview(id: string, row: ProfileEntry, entries: readonly CallEntry[], overrides: PathOverrides) {
  const label = entries.find((entry) => entry.id === row.entry)?.label
  const changed = usableOverride(id, row, overrides)
  // Jede Zeile an ihrer eigenen Vorgabe gemessen (Q42).
  const loosens = changed && profileLoosening(id, row.profile, row.entry, changed, row.shell)
  return {
    entry: row.entry,
    ...(label && { label }),
    shell: !!row.shell,
    default: row.value,
    value: changed ?? row.value,
    state: stateOf(row, changed),
    ...(loosens && { loosens })
  } satisfies ProfileRowPreview
}

/** Ein Profil, dessen Werte aus `from` kommen: hier nicht einstellbar, ohne Folge einer Lockerung. */
function inherited(item: ProfilePreview, from: string): ProfilePreview {
  const rows = item.rows.map(({ loosens: _loosens, ...row }) => ({ ...row, state: 'locked' as const }))
  return { ...item, locked: true, from, rows }
}

/**
 * Die Profile eines Wegs (oder von Ollama) mit ihren gespeicherten Abweichungen; leer ohne Abbildung. Nimmt der Weg die
 * Werte aus einem anderen (`profilesFrom`, Q44), zeigt er dessen wirksame Werte gesperrt, mit `from`; `overrides`
 * sind dann die jenes Wegs (`withProfileSource`).
 */
export function previewProfiles(id: string, overrides: PathOverrides): ProfilePreview[] {
  const source = profileSource(id)
  if (source !== id) return previewProfiles(source, overrides).map((item) => inherited(item, source))
  const { rows, entries } = profileTable(id)
  return offeredProfiles(rows).map((profile) => {
    const own = rows.filter((row) => row.profile === profile).map((row) => rowPreview(id, row, entries, overrides))
    return {
      profile,
      warns: profile === 'full',
      locked: own.every((row) => row.state === 'locked'),
      rows: own
    }
  })
}
