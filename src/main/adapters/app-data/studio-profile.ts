import * as v from 'valibot'
import { sessionIdSchema, type SessionId } from '../../../shared/brands'
import { isRecord } from '../../../shared/util/as-object'
import { APP_FILES, type AppData } from '../../ports/app-data'
import { toolSessionSchema, type StudioProfile, type ToolSession } from '../../ports/studio-profile'
import { createStudioAssignments } from './assignments'
import { createHandoffJournal } from './handoff-journal'

const MAX_SESSIONS = 500
export function jsonStudio(appData: AppData): StudioProfile {
  function sessions(): Record<string, ToolSession> {
    try {
      const all = appData.read(APP_FILES.studioTool)
      if (!isRecord(all)) return {}
      const out: Record<string, ToolSession> = {}
      for (const [id, entry] of Object.entries(all).slice(-MAX_SESSIONS)) {
        const parsed = v.safeParse(toolSessionSchema, entry)
        if (v.is(sessionIdSchema, id) && parsed.success) out[id] = parsed.output
      }
      return out
    } catch {
      return {}
    }
  }

  function remember(session: SessionId, entry: ToolSession): boolean {
    try {
      let written = false
      appData.update(APP_FILES.studioTool, (now) => {
        written = true
        const kept = Object.entries(isRecord(now) ? now : {}).filter(([id]) => id !== session)
        return Object.fromEntries([...kept.slice(-(MAX_SESSIONS - 1)), [session, entry]])
      })
      return written
    } catch {
      return false
    }
  }

  const parameters = {
    revision: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
    gap: v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(100))
  }
  const choice = v.variant('version', [
    v.strictObject({ version: v.literal(1), ...parameters }),
    v.strictObject({ version: v.literal(2), ...parameters, definition: v.pipe(v.string(), v.regex(/^[0-9a-f]{64}$/)) })
  ])
  return {
    journal: createHandoffJournal(appData),
    assignments: createStudioAssignments(appData),
    sessions,
    remember,
    activeRule(environment) {
      try {
        const all = appData.read(APP_FILES.studioRules)
        const stored = v.safeParse(choice, isRecord(all) ? all[environment] : undefined)
        if (stored.success) {
          const { gap, revision } = stored.output
          return stored.output.version === 1
            ? { gap, revision }
            : { gap, revision, definition: stored.output.definition }
        }
      } catch {
        // Ohne lesbare Auswahl gilt die mitgelieferte Regel.
      }
      return undefined
    },
    selectRule(environment, rule) {
      try {
        let changed = false
        appData.update(APP_FILES.studioRules, (now) => {
          const next = Object.fromEntries(
            Object.entries(isRecord(now) ? now : {}).filter(([key]) => key !== environment)
          )
          if (rule) next[environment] = { version: 2, ...rule }
          changed = true
          return next
        })
        return changed
      } catch {
        return false
      }
    }
  }
}
