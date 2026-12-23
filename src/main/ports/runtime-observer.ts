import type { AbsolutePath } from '../../shared/brands'
/** Je bestätigtem Start ein eigener Abschluss. Keine Befehle oder Ausgaben. */
export type RuntimeObserver = (
  id: string,
  environment?: AbsolutePath,
  owner?: string
) => (outcome: 'ended' | 'unknown') => void
