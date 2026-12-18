import type { AbsolutePath, SessionId } from '../../../shared/brands'
import type { NativeFolders } from '../../ports/native-folders'

export interface ManualCheckout {
  nativeSessions: Pick<NativeFolders, 'claimWriter'>
}

/**
 * Ein Start mit einem Menschen davor teilt einen belegten Ordner ohne Rückfrage
 * (ADR 0024). Auch danach muss dieselbe Umgebung noch dem Fenster gehören.
 */
export function manualReservation(
  checkout: ManualCheckout,
  root: AbsolutePath,
  current: () => boolean,
  label?: string,
  reuse?: SessionId
) {
  return async (cwd: AbsolutePath) => {
    if (!current()) return
    const result = await checkout.nativeSessions.claimWriter(root, cwd, {
      kind: 'terminal',
      label,
      ...(reuse && { reuse }),
      attended: true
    })
    if ('reason' in result) return
    if (current()) return result.value
    result.value.dispose()
    return undefined
  }
}
