/**
 * Die Stände der Interaktionspakete (Port `InteractionPackages`) für Tests ohne
 * Dateien: Der Stand einer Fassung ist der Paketordner unter dem Arbeitsordner.
 * `refuse` lässt das nächste `snapshot` scheitern. Inline-HTML (Ticket 12) liegt unter `<Arbeitsordner>/.inline`.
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
      const folder = 'packagePath' in request ? request.packagePath : '.inline'
      return { root: join(request.workdir, ...folder.split('/')), digest: '0'.repeat(64) }
    }
  }
  return {
    ...packages,
    calls,
    refuse: (reason: PackageReason) => void (refusal = reason)
  }
}
