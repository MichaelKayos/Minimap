/**
 * Nach dem Versand eines Auftrags (M15, Tickets 58, 63, 70): Jede Abrechnung erreicht alle
 * Umgebungs-Fenster, damit ein offenes Quellen-Popover, die Sessions eines Stands und die Übergabe
 * des neuen Chats die verbrauchte Fassung zeigen; dazu die Rechteansicht der genannten Stände, deren
 * vorläufige Freigabe entstand oder entfiel.
 */
import { workContextContinuations } from '../../../shared/contract/work-context-continuations'
import { workContextSources } from '../../../shared/contract/work-context-sources'
import { workContexts as entries } from '../../../shared/contract/work-contexts'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import { publish } from '../../page/publish'
import type { WorkContexts } from '../../work-contexts'

export function announceSettled(
  contexts: Pick<WorkContexts, 'onSettled'>,
  registry: Pick<WindowRegistry, 'environmentPages'>
): Disposable {
  return contexts.onSettled(({ area, session, contexts: ids }) => {
    for (const { page } of registry.environmentPages()) {
      if (area === 'context') publish(page, entries.sessionsChanged, { at: Date.now() })
      if (area === 'sources') publish(page, workContextSources.changed, { session, at: Date.now() })
      if (area === 'continuation') publish(page, workContextContinuations.changed, { session, at: Date.now() })
      for (const id of ids) publish(page, entries.accessChanged, { id, at: Date.now() })
    }
  })
}
