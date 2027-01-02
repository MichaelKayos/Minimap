/**
 * Sessions an einem Epic (kosten/13), der reine Teil: „Neue Session in diesem
 * Epic“ merkt sich die ID der neuen Session lokal beim Nutzer, in
 * `userData/epic-sessions.json`, nie im Repo. Die Datei hält je Umgebung (Pfad
 * des Ordners) und Epic-ID die Session-IDs, die älteste zuerst:
 * `{ "<Umgebung>": { "<Epic-ID>": ["<Session-ID>", …] } }`. Unter Windows gilt
 * jede Schreibweise des Ordners (`folderKey`): `C:\Work\App` und `c:\work\app`
 * teilen ihre Sessions. Der Sessions-Reiter
 * zeigt das nicht (workflow-board, Entscheidung 14); die Liste dient den Kosten
 * und dem Board. Lesen und Schreiben der Datei stehen in
 * `src/main/workflow/epic-sessions.ts`.
 */
import * as v from 'valibot'
import { sessionIdFrom, type SessionId } from '../brands'
import { folderKey, type PathPlatform } from '../path-containment'
import { asObject, isRecord } from '../util/as-object'
import { isEpicId } from './config'

/** Je Epic-ID die verknüpften Sessions einer Umgebung, die älteste zuerst. */
export type EpicSessions = Record<string, SessionId[]>

/** So viele Sessions merkt sich die App je Epic höchstens; die ältesten fallen weg. */
const EPIC_SESSIONS_KEPT = 500

/** Die Liste eines Epics; was keine Liste ist, gilt als leer. */
const listSchema = v.fallback(v.array(v.unknown()), [])

/** Die Schlüssel der Datei, die `environment` meinen, in ihrer Reihenfolge. */
function keysOf(stored: Record<string, unknown>, environment: string, platform: PathPlatform): string[] {
  const wanted = folderKey(environment, platform)
  return Object.keys(stored).filter((key) => folderKey(key, platform) === wanted)
}

/** Die Sessions der Umgebung `environment` je Epic, aus jeder Schreibweise. Ungültiges (Epic-ID, Liste, Session-ID) fällt weg. */
export function epicSessionsFrom(stored: unknown, environment: string, platform: PathPlatform): EpicSessions {
  if (!isRecord(stored)) return {}
  const out: EpicSessions = {}
  for (const key of keysOf(stored, environment, platform)) {
    const own = stored[key]
    if (!isRecord(own)) continue
    for (const [epic, list] of Object.entries(own)) {
      if (!isEpicId(epic)) continue
      const ids = v.parse(listSchema, list).flatMap((entry) => sessionIdFrom(entry) ?? [])
      const all = [...new Set([...(out[epic] ?? []), ...ids])]
      if (all.length) out[epic] = all
    }
  }
  return out
}

/** Was unter `own` steht und diese Fassung nicht liest: Epics und Einträge einer anderen (sessions/102). Es bleibt stehen. */
function foreignIn(own: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [epic, list] of Object.entries(asObject(own))) {
    if (!isEpicId(epic) || !Array.isArray(list)) out[epic] = list
    else if (list.some((entry) => sessionIdFrom(entry) === undefined))
      out[epic] = list.filter((entry) => sessionIdFrom(entry) === undefined)
  }
  return out
}

/**
 * Der neue Inhalt der Datei, nachdem `sessionId` mit `epic` verknüpft ist:
 * die Session am Ende, höchstens `kept` je Epic, unter der ersten Schreibweise
 * des Ordners, die es schon gibt (die übrigen gehen darin auf). Andere
 * Umgebungen bleiben, wie sie sind. `undefined`, wenn nichts zu schreiben ist: Die Session hängt
 * schon dort, oder `epic` ist keine Epic-ID.
 */
export function withEpicSession(
  stored: unknown,
  environment: string,
  epic: string,
  sessionId: SessionId,
  platform: PathPlatform,
  kept = EPIC_SESSIONS_KEPT
): Record<string, unknown> | undefined {
  if (!isEpicId(epic)) return undefined
  const own = epicSessionsFrom(stored, environment, platform)
  const known = own[epic] ?? []
  if (known.includes(sessionId)) return undefined
  return written(stored, environment, epic, { ...own, [epic]: [...known, sessionId].slice(-kept) }, platform)
}

/** Dasselbe ohne diese Sessions am Epic (remote-control/238); `undefined`, wenn dort keine von ihnen hängt. */
export function withoutEpicSessions(
  stored: unknown,
  environment: string,
  epic: string,
  sessionIds: readonly SessionId[],
  platform: PathPlatform
): Record<string, unknown> | undefined {
  const { [epic]: known = [], ...others } = epicSessionsFrom(stored, environment, platform)
  const rest = known.filter((id) => !sessionIds.includes(id))
  if (rest.length === known.length) return undefined
  return written(stored, environment, epic, rest.length ? { ...others, [epic]: rest } : others, platform)
}

/**
 * Der Inhalt der Datei mit `own` für diese Umgebung, unter der ersten Schreibweise ihres Ordners. Was eine andere
 * Fassung dort ablegte, bleibt stehen. `undefined`: Die Liste von `epic` hat eine unbekannte Form.
 */
function written(
  stored: unknown,
  environment: string,
  epic: string,
  own: EpicSessions,
  platform: PathPlatform
): Record<string, unknown> | undefined {
  const all = isRecord(stored) ? stored : {}
  const [first = environment, ...others] = keysOf(all, environment, platform)
  // Eine Liste in unbekannter Form gehört einer anderen Fassung: lieber ohne Verknüpfung als überschrieben.
  if ([first, ...others].some((key) => !Array.isArray(asObject(all[key])[epic] ?? []))) return undefined
  const rest = Object.fromEntries(Object.entries(all).filter(([key]) => !others.includes(key)))
  const foreign = Object.fromEntries([...others, first].flatMap((key) => Object.entries(foreignIn(all[key]))))
  const next = Object.entries(own).map(([name, ids]): [string, readonly unknown[]] => {
    const old: unknown = foreign[name]
    const kept: readonly unknown[] = Array.isArray(old) ? old : []
    return [name, [...kept, ...ids]]
  })
  return { ...rest, [first]: { ...foreign, ...Object.fromEntries(next) } }
}

/**
 * Nur die Epics, die es gibt (`epics`: in `workflow.json` eingetragen oder an
 * einem Feature genannt). Ein gelöschtes Epic gibt so seine Sessions an
 * „Ohne Ticket“ zurück, ohne dass das Löschen die Datei anfasst; entsteht es
 * neu unter derselben ID, gehören sie ihm wieder.
 */
export function knownEpicSessions(links: EpicSessions, epics: ReadonlySet<string>): EpicSessions {
  return Object.fromEntries(Object.entries(links).filter(([epic]) => epics.has(epic)))
}
