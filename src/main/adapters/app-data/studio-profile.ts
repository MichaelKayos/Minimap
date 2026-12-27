import * as v from 'valibot'
import { sessionIdSchema, type SessionId } from '../../../shared/brands'
import { isRecord } from '../../../shared/util/as-object'
import { APP_FILES, type AppData } from '../../ports/app-data'
import { contentOf } from '../../ports/stored-content'
import { toolSessionSchema, type StudioProfile, type ToolSession } from '../../ports/studio-profile'
import { createStudioAssignments } from './assignments'
import { createHandoffJournal } from './handoff-journal'

const MAX_SESSIONS = 500
export function jsonStudio(appData: AppData): StudioProfile {
  function sessions(): Record<string, ToolSession> {
    const all = contentOf(appData.read(APP_FILES.studioTool)) ?? {}
    const out: Record<string, ToolSession> = {}
    for (const [id, entry] of Object.entries(all).slice(-MAX_SESSIONS)) {
      const parsed = v.safeParse(toolSessionSchema, entry)
      if (v.is(sessionIdSchema, id) && parsed.success) out[id] = parsed.output
    }
    return out
  }

  function remember(session: SessionId, entry: ToolSession): boolean {
    return appData.update(APP_FILES.studioTool, (now) => {
      const kept = Object.entries(isRecord(now) ? now : {}).filter(([id]) => id !== session)
      return Object.fromEntries([...kept.slice(-(MAX_SESSIONS - 1)), [session, entry]])
    }).ok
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
      const stored = v.safeParse(choice, contentOf(appData.read(APP_FILES.studioRules))?.[environment])
      // Ohne lesbare Auswahl gilt die mitgelieferte Regel.
      if (!stored.success) return undefined
      const { gap, revision } = stored.output
      return stored.output.version === 1 ? { gap, revision } : { gap, revision, definition: stored.output.definition }
    },
    selectRule(environment, rule) {
      return appData.update(APP_FILES.studioRules, (now) => {
        const next = Object.fromEntries(Object.entries(isRecord(now) ? now : {}).filter(([key]) => key !== environment))
        if (rule) next[environment] = { version: 2, ...rule }
        return next
      }).ok
    }
  }
}
