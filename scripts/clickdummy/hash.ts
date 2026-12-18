/**
 * Die Adresse eines Clickdummys (user-interface/15): Teile, getrennt durch `&`, in beliebiger Reihenfolge. Ein angemeldeter
 * Zustand (`#dialog`), angemeldete Randfälle (`#leer`), `last` für die Lastdaten und `panel` für das Panel „Prototyp“,
 * etwa `#dialog&leer&panel`. Dazu System und Sprache der App (user-interface/17): `host=darwin|win32|linux`, `lang=de|en`.
 * Unbekannte Teile zählen nicht.
 */
import type { HostInfo } from '@src/shared/host'
import type { Language } from '@src/shared/i18n'

export type HostId = HostInfo['id']

const hosts: readonly HostId[] = ['darwin', 'win32', 'linux']
const languages: readonly Language[] = ['de', 'en']

/** Was der Hash festhält. `state` fehlt, wenn er keinen angemeldeten Zustand nennt. */
export interface HashView {
  state: string | undefined
  edgeCases: string[]
  load: boolean
  panel: boolean
  /** Das System, für das die App zeichnet; fehlt ohne `host=`. */
  host?: HostId | undefined
  /** Die Sprache der App; fehlt ohne `lang=`. */
  language?: Language | undefined
}

/** Die Namen, die ein Clickdummy angemeldet hat. */
interface KnownNames {
  states: readonly string[]
  edgeCases: readonly string[]
}

const decoded = (part: string): string => {
  try {
    return decodeURIComponent(part)
  } catch {
    return part
  }
}

/** Der Wert hinter `<key>=`, wenn er zu den bekannten gehört. */
function valueOf<T extends string>(parts: Set<string>, key: string, known: readonly T[]): T | undefined {
  return known.find((value) => parts.has(`${key}=${value}`))
}

export function readHash(hash: string, names: KnownNames): HashView {
  const parts = new Set(hash.replace(/^#/, '').split('&').filter(Boolean).map(decoded))
  return {
    state: [...parts].find((part) => names.states.includes(part)),
    // In der Reihenfolge der Anmeldung, damit gleiche Randfälle gleich verglichen und geschrieben werden.
    edgeCases: names.edgeCases.filter((name) => parts.has(name)),
    load: parts.has('last'),
    panel: parts.has('panel'),
    host: valueOf(parts, 'host', hosts),
    language: valueOf(parts, 'lang', languages)
  }
}

export function writeHash(view: HashView): string {
  const parts = [
    ...[...(view.state ? [view.state] : []), ...view.edgeCases].map(encodeURIComponent),
    ...(view.host ? [`host=${view.host}`] : []),
    ...(view.language ? [`lang=${view.language}`] : []),
    ...(view.load ? ['last'] : []),
    ...(view.panel ? ['panel'] : [])
  ]
  return parts.length ? `#${parts.join('&')}` : ''
}
