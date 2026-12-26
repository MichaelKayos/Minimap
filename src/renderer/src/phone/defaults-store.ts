/**
 * Was dieses Gerät sich merkt: das gewählte Projekt und womit ein neuer Chat auf diesem Gerät beginnt (remote-control/45). Im `localStorage` neben dem Zugang: Die Handyseite
 * hat keine App-Daten, und jedes Gerät hat seine eigenen Vorgaben. Es steht nur da, was der Nutzer selbst wählte.
 */
import * as v from 'valibot'
import { remoteProfile } from '../../../shared/remote'

const startDefaults = v.object({
  provider: v.exactOptional(v.string()),
  model: v.exactOptional(v.string()),
  /** `null`: Anbieterstandard. */
  effort: v.exactOptional(v.nullable(v.string())),
  profile: v.exactOptional(remoteProfile),
  folder: v.exactOptional(v.picklist(['main', 'worktree']))
})
export type StartDefaults = v.InferOutput<typeof startDefaults>

const KEY = 'minimap-start-defaults'

export function storedDefaults(): StartDefaults {
  try {
    const read = v.safeParse(startDefaults, JSON.parse(localStorage.getItem(KEY) ?? ''))
    return read.success ? read.output : {}
  } catch {
    return {}
  }
}

export function storeDefaults(value: StartDefaults): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    // Behält der Browser nichts, gelten sie bis zum Neuladen.
  }
}

/** Das gewählte Projekt (remote-control/83); mit dem Zugang verschwindet es. */
const PROJECT = 'minimap-project'

export function storedProject(): string {
  try {
    return localStorage.getItem(PROJECT) ?? ''
  } catch {
    return ''
  }
}

/** Leer: alle Projekte. */
export function storeProject(name: string): void {
  try {
    if (name) localStorage.setItem(PROJECT, name)
    else localStorage.removeItem(PROJECT)
  } catch {
    // Behält der Browser nichts, gilt die Wahl bis zum Neuladen.
  }
}
