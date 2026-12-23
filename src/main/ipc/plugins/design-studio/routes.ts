/**
 * Die Routen des Design-Studios an einer Stelle (design-studio, erweiterungen/36): Quellen, Notizen, Designsysteme,
 * Aufträge, die Prüftab-Freigaben und der Dev-Browser, je Bereich des Vertrags ein `Disposable`. Der Bereich `browser.*` bleibt Kern
 * (`routeBrowser` in `routeAll`), weil die Chat-Vorschau ihn ohne Studio nutzt.
 */
import type { GuestTabs } from '../../../chat-preview'
import {
  createAssignmentChanges,
  type CheckApprovals,
  type GuidanceOf,
  type HandoffsPending,
  type StudioTool
} from '../../../studio'
import type { Disposable } from '../../../ports/disposable'
import type { AppRouter } from '../../sender'
import { routeStudio } from './studio'
import { routeStudioNotes } from './studio-notes'
import { routeStudioHandoffs } from './studio-handoffs'
import { routeStudioCheck } from './studio-check'
import { routeStudioDev, type StudioDevParts } from './studio-dev'
import { routeStudioDesignSystems } from './studio-design-systems'

type HandoffParts = Parameters<typeof routeStudioHandoffs>[1]

/** Was die Studio-Routen brauchen. */
type Parts = Pick<
  HandoffParts,
  'files' | 'watcher' | 'studioProfile' | 'registry' | 'log' | 'sessions' | 'terminals' | 'platform'
> &
  Pick<Parameters<typeof routeStudio>[1], 'scopeOf' | 'studioInventory'> & {
    browser: GuestTabs
    dialog: Parameters<typeof routeStudioDesignSystems>[1]['dialog']
    /** Mit Prüftab (design-studio/20) und Dev-Browser (agent-driven-interactions/61). */
    studioTool: StudioTool & { checks: Pick<CheckApprovals, 'state' | 'approve' | 'revoke' | 'adopt'> } & StudioDevParts
    /** Was aussteht, geteilt mit dem Beitrag `running` des Haupt-Teils. */
    handoffs: HandoffsPending
    /** Der Hash der Leitlinien einer Fassung, angeboten von den Assistenten (`./guidance.ts`). */
    guidanceOf?: GuidanceOf
  }

export function routeStudioAreas(router: AppRouter, parts: Parts) {
  const { files, watcher, studioProfile, registry, log, scopeOf, sessions, browser } = parts
  const studioFiles = { files, watcher, studioProfile, registry, log }
  const studioParts = {
    ...studioFiles,
    ...(parts.studioInventory && { studioInventory: parts.studioInventory }),
    scopeOf,
    sessionsOf: (...args: Parameters<typeof sessions.environmentSessions>) => sessions.environmentSessions(...args),
    assignmentChanges: createAssignmentChanges(),
    handoffs: parts.handoffs,
    ...(parts.guidanceOf && { guidanceOf: parts.guidanceOf })
  }
  return {
    studio: routeStudio(router, studioParts),
    studioNotes: routeStudioNotes(router, { files, watcher, registry, scopeOf, log, captures: browser }),
    studioDesignSystems: routeStudioDesignSystems(router, {
      ...studioParts,
      sessions,
      terminals: parts.terminals,
      dialog: parts.dialog
    }),
    studioHandoffs: routeStudioHandoffs(router, {
      ...studioParts,
      sessions,
      terminals: parts.terminals,
      platform: parts.platform,
      tool: parts.studioTool
    }),
    studioCheck: routeStudioCheck(router, () => parts.studioTool.checks, registry),
    // Der Dev-Browser hängt wie der Prüftab am Server „studio“ (agent-driven-interactions/61).
    studioDev: routeStudioDev(router, () => parts.studioTool, registry)
  } satisfies Record<string, Disposable>
}
