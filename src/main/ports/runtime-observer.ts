import type { AbsolutePath } from '../../shared/brands'
import type { LimitReport } from '../../shared/provider-quota'
/** Je bestätigtem Start ein eigener Abschluss, mit dem, was der Turn über das Limit meldete. Keine Befehle oder Ausgaben. */
export type RuntimeObserver = (
  id: string,
  environment?: AbsolutePath,
  owner?: string
) => (outcome: 'ended' | 'unknown', limit?: LimitReport) => void
