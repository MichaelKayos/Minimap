/**
 * Die Definitionen eigener Komponenten je Umgebung (agent-driven-interactions/59; E12, komponenten.md „save prüft
 * immer und speichert eine unveränderliche Definition im berechtigten lokalen Bereich“, vertrag.md „Der Host ermittelt
 * den erlaubten Katalogbereich aus der Verbindung“).
 *
 * - Bereich ist die Umgebung der Verbindung, in den App-Daten (`interaction-components.json`), nur auf diesem Rechner;
 *   die Herkunft heißt `own` (Q95), nicht `project` wie die Projektvorlagen aus 23. Ins Repository schreibt dieser Weg nie:
 *   Teilen mit dem Team ist eine eigene Freigabe des Nutzers, keine des Agenten.
 * - Eine Version ist unveränderlich: dieselbe Definition unter derselben ID und Version ergibt denselben Eintrag
 *   (Wiederholung), eine andere `conflict`. Ein requestKey gehört je Principal und Session zu genau einer ID und
 *   Version.
 * - Jedes Lesen prüft jeden Eintrag neu (`readDefinition`); was die Prüfung nicht besteht, ist unsichtbar.
 */
import { sameJson } from '../../shared/interactions/canonical-json'
import { readDefinition, type ComponentDefinition } from '../../shared/interactions/components/definition'
import type { Owner } from '../../shared/interactions/interaction'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import { isRecord } from '../../shared/util/as-object'
import type { ProfileDocument } from '../ports/interaction-profile'

/** Höchstens so viele Definitionen (alle Versionen zusammen) je Umgebung. */
export const MAX_COMPONENTS = 200

/**
 * Woher eine Definition kommt (Q95): `own`, die eigene Herkunft der vom Agenten gespeicherten Definitionen im lokalen
 * Bereich der Umgebung. Die Datei trägt die Herkunft nicht, darum braucht der Wechsel von `project` keine Migration.
 */
export const COMPONENT_ORIGIN = 'own'

/**
 * Ein gespeicherter Eintrag: die geprüfte Definition und der Schlüssel des Schreibaufrufs, der sie anlegte. Der
 * Schlüssel ist schon nach Principal und Session getrennt (`writeKeyOf`): Idempotenz gilt je Umgebung, Principal,
 * Session und Werkzeug wie bei den übrigen Schreibaufrufen.
 */
interface Entry {
  requestKey: string
  definition: ComponentDefinition
}

/** Wie gespeichert: je Umgebung die rohen Einträge, ungeprüft. */
type Stored = Record<string, unknown[]>

function readStored(raw: unknown): Stored {
  const environments = isRecord(raw) && isRecord(raw['environments']) ? raw['environments'] : {}
  return Object.fromEntries(Object.entries(environments).map(([key, list]) => [key, Array.isArray(list) ? list : []]))
}

/** Nur Einträge, deren Definition die Prüfung besteht. */
const checkedOf = (raw: readonly unknown[]): Entry[] =>
  raw.flatMap((entry) => {
    if (!isRecord(entry) || typeof entry['requestKey'] !== 'string') return []
    const read = readDefinition(entry['definition'])
    return 'definition' in read ? [{ requestKey: entry['requestKey'], definition: read.definition }] : []
  })

/** Was eine Definition gegen den Bestand heißt: neu, schon gleich gespeichert oder ein Widerspruch. */
type Standing = 'new' | 'same' | Refusal<'conflict'>

function standingOf(entries: readonly Entry[], definition: ComponentDefinition, requestKey?: string): Standing {
  const known = entries.find(
    (entry) => entry.definition.id === definition.id && entry.definition.version === definition.version
  )
  if (known) return sameJson(known.definition, definition) ? 'same' : refuse('conflict', '/definition/version')
  if (requestKey !== undefined && entries.some((entry) => entry.requestKey === requestKey))
    return refuse('conflict', '/requestKey')
  return 'new'
}

/** Der Schlüssel eines Schreibaufrufs, getrennt nach Principal und Session des Aufrufers. */
export const writeKeyOf = (caller: Pick<Owner, 'principal' | 'sessionId'>, requestKey: string): string =>
  JSON.stringify([caller.principal, caller.sessionId, requestKey])

interface ComponentLibraryParts {
  stored: ProfileDocument
  /** Ob zwei Schreibweisen dieselbe Umgebung meinen. */
  sameEnvironment(stored: string, asked: string): boolean
}

export function createComponentLibrary(parts: ComponentLibraryParts) {
  /** Wer erfahren will, dass eine neue Definition gespeichert ist (Katalog „Komponenten“, Ticket 60). */
  const listeners = new Set<() => void>()
  const keyOf = (all: Stored, environment: string): string =>
    Object.keys(all).find((key) => parts.sameEnvironment(key, environment)) ?? environment

  function stored(): Stored {
    try {
      return readStored(parts.stored.read())
    } catch {
      return {}
    }
  }

  /** Alle geprüften Definitionen der Umgebung, jede Version. */
  function entriesOf(environment: string): Entry[] {
    const all = stored()
    return checkedOf(all[keyOf(all, environment)] ?? [])
  }

  /** Alle Definitionen der Umgebung, in der Reihenfolge ihres Speicherns. */
  const definitionsOf = (environment: string): ComponentDefinition[] =>
    entriesOf(environment).map((entry) => entry.definition)

  /** Prüft gegen den Bestand, ohne zu schreiben: gleiche ID und Version mit anderem Inhalt ist `conflict`. */
  function check(environment: string, definition: ComponentDefinition): true | Refusal<'conflict'> {
    const standing = standingOf(entriesOf(environment), definition)
    return typeof standing === 'string' ? true : standing
  }

  /** Speichert eine geprüfte Definition; eine Wiederholung schreibt nichts. */
  function save(
    environment: string,
    requestKey: string,
    definition: ComponentDefinition
  ): true | Refusal<'conflict' | 'limit_exceeded' | 'unavailable'> {
    let result: true | Refusal<'conflict' | 'limit_exceeded'> = true
    let written = false
    try {
      parts.stored.update((current) => {
        const all = readStored(current)
        const key = keyOf(all, environment)
        const raw = all[key] ?? []
        const standing = standingOf(checkedOf(raw), definition, requestKey)
        if (standing !== 'new') {
          if (standing !== 'same') result = standing
          return undefined
        }
        if (raw.length >= MAX_COMPONENTS) {
          result = refuse('limit_exceeded')
          return undefined
        }
        written = true
        return { environments: { ...all, [key]: [...raw, { requestKey, definition }] } }
      })
    } catch {
      return refuse('unavailable')
    }
    if (written) for (const listener of listeners) listener()
    return result
  }

  /** Meldet jede neu gespeicherte Definition; eine Wiederholung meldet nichts. */
  function onSaved(listener: () => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  return { definitionsOf, check, save, onSaved }
}

export type ComponentLibrary = ReturnType<typeof createComponentLibrary>
