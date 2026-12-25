/**
 * Das Produktmodell für die Operationen `ecs.*` (Port `EcsModel`, studio-ecs/33): derselbe Weg wie im Studio
 * (`productModel`), also dieselbe Prüfung der Revision und dieselbe Datei. Keine zweite Ablage, keine Aktivierung.
 */
import type { AbsolutePath } from '../../shared/brands'
import { markingTable } from '../../shared/studio/marking-definition'
import type { ProductCommand, ProductView } from '../../shared/studio/product-model'
import type { EcsModel } from '../ports/ecs-model'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { StudioProfile } from '../ports/studio-profile'
import { productModel } from './product-model'

type Expected = ProductView['expected']

const sameRevision = (a: Expected, b: Expected) => a?.version === b?.version && a?.revision === b?.revision

export function createEcsModel(
  files: EnvironmentFiles,
  profile: Pick<StudioProfile, 'activeRule' | 'selectRule'>
): EcsModel {
  const run = (environment: AbsolutePath, command: ProductCommand) =>
    productModel(files, profile, environment)(JSON.stringify(command))
  return {
    read: (environment) => run(environment, { action: 'load' }),
    async setGap(environment, { expected, gap }) {
      const current = await run(environment, { action: 'load' })
      if ('reason' in current) return current
      if (!sameRevision(current.expected, expected)) return { reason: 'conflict' }
      const { copy } = current.model
      const { major } = markingTable.version
      if (copy && copy.major !== major) return { reason: 'incompatible' }
      if (copy?.gap === gap) return { view: current, changed: false }
      const model = { ...current.model, copy: { major, base: copy?.base ?? markingTable.parameters.gap, gap } }
      // Zwischen Lesen und Schreiben prüft `save` den Stand noch einmal an der Datei.
      const saved = await run(environment, { action: 'save', origin: 'proposal', expected, model })
      return 'reason' in saved ? saved : { view: saved, changed: true }
    }
  }
}
