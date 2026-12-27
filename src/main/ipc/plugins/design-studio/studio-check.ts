/**
 * Anfragen des Prüftabs (design-studio/20): Stand, „Freigeben“ und
 * „Widerrufen“; jede gilt nur für den Prüftab des eigenen Fensters.
 */
import { studioCheck } from '../../../../shared/contract/studio-check'
import type { CheckApprovals } from '../../../studio'
import type { WindowRegistry } from '../../../ports/window-registry'
import type { AppRouter } from '../../sender'

/** `approvals` erst bei einer Anfrage gefragt; freigeben nur in der Umgebung des Fensters. */
export function routeStudioCheck(
  router: AppRouter,
  approvals: () => Pick<CheckApprovals, 'state' | 'approve' | 'revoke'>,
  registry: Pick<WindowRegistry, 'environmentOf'>
) {
  return router.area(studioCheck, {
    show: (_input, sender) => approvals().state(sender),
    approve: (input, sender) => approvals().approve(sender, input, registry.environmentOf(sender)?.path),
    revoke: (_input, sender) => approvals().revoke(sender)
  })
}
