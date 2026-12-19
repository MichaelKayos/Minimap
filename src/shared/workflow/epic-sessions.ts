/**
 * Sessions an einem Epic (kosten/13), der reine Teil: „Neue Session in diesem
 * Epic“ merkt sich die ID der neuen Session lokal beim Nutzer, in
 * `userData/epic-sessions.json`, nie im Repo. Die Datei hält je Umgebung (Pfad
 * des Ordners) und Epic-ID die Session-IDs, die älteste zuerst:
 * `{ "<Umgebung>": { "<Epic-ID>": ["<Session-ID>", …] } }`. Der Sessions-Reiter
 * zeigt das nicht (workflow-board, Entscheidung 14); die Liste dient den Kosten
 * und dem Board. Lesen und Schreiben der Datei stehen in
 * `src/main/workflow/epic-sessions.ts`.
 */
import * as v from 'valibot'
import { sessionIdFrom, type SessionId } from '../brands'
import { isRecord } from '../util/as-object'
import { isEpicId } from './config'

/** Je Epic-ID die verknüpften Sessions einer Umgebung, die älteste zuerst. */
export type EpicSessions = Record<string, SessionId[]>

/** So viele Sessions merkt sich die App je Epic höchstens; die ältesten fallen weg. */
const EPIC_SESSIONS_KEPT = 500

/** Die Liste eines Epics; was keine Liste ist, gilt als leer. */
const listSchema = v.fallback(v.array(v.unknown()), [])

/** Die Sessions der Umgebung `environment` je Epic. Ungültiges (Epic-ID, Liste, Session-ID) fällt weg. */
export function epicSessionsFrom(stored: unknown, environment: string): EpicSessions {
  const own = isRecord(stored) ? stored[environment] : undefined
  if (!isRecord(own)) return {}
  const out: EpicSessions = {}
  for (const [epic, list] of Object.entries(own)) {
    if (!isEpicId(epic)) continue
    const ids = [...new Set(v.parse(listSchema, list).flatMap((entry) => sessionIdFrom(entry) ?? []))]
    if (ids.length) out[epic] = ids
  }
  return out
}

/**
 * Der neue Inhalt der Datei, nachdem `sessionId` mit `epic` verknüpft ist:
 * die Session am Ende, höchstens `kept` je Epic. Andere Umgebungen bleiben,
 * wie sie sind. `undefined`, wenn nichts zu schreiben ist: Die Session hängt
 * schon dort, oder `epic` ist keine Epic-ID.
 */
export function withEpicSession(
  stored: unknown,
  environment: string,
  epic: string,
  sessionId: SessionId,
  kept = EPIC_SESSIONS_KEPT
): Record<string, unknown> | undefined {
  if (!isEpicId(epic)) return undefined
  const own = epicSessionsFrom(stored, environment)
  const known = own[epic] ?? []
  if (known.includes(sessionId)) return undefined
  const all = isRecord(stored) ? stored : {}
  return { ...all, [environment]: { ...own, [epic]: [...known, sessionId].slice(-kept) } }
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
