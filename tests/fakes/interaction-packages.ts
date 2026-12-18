/**
 * Die Stände der Interaktionspakete (Port `InteractionPackages`) für Tests ohne
 * Dateien: Der Stand einer Fassung ist der Paketordner unter dem Arbeitsordner.
 * `refuse` lässt das nächste `snapshot` scheitern.
 */
import { join } from 'node:path'
import type { InteractionPackages, PackageReason } from '../../src/main/ports/interaction-packages'

export function fakeInteractionPackages() {
  const calls: Parameters<InteractionPackages['snapshot']>[0][] = []
  let refusal: PackageReason | undefined
  const packages: Pick<InteractionPackages, 'snapshot'> = {
    snapshot: async (request) => {
      calls.push(request)
      const reason = refusal
      refusal = undefined
      if (reason) return { reason }
      return { root: join(request.workdir, ...request.packagePath.split('/')), digest: '0'.repeat(64) }
    }
  }
  return {
    ...packages,
    calls,
    refuse: (reason: PackageReason) => void (refusal = reason)
  }
}
