import * as v from 'valibot'
import { cleanMachineLabel } from '../../../shared/costs/team-snapshot'
import { readPriceFile } from '../../../shared/costs/price-file'
import { editPrices } from '../../../shared/costs/price-edit'
import type { PathPlatform } from '../../../shared/path-containment'
import { APP_FILES, type AppData, type AppFile } from '../../ports/app-data'
import type { CostProfile, PriceWrite } from '../../ports/cost-profile'
import { costBookFile, readCostBookFile, costBookValue } from './cost-book-file'
import { createEpicSessions } from './epic-sessions'

type Data = Pick<AppData, 'readChecked' | 'update'>
const idSchema = v.pipe(v.string(), v.nonEmpty(), v.maxLength(100))
function replace(data: Data, file: AppFile, value: Record<string, unknown>) {
  let written = false
  try {
    data.update(file, () => {
      written = true
      return value
    })
    return written ? ('stored' as const) : ('newer' as const)
  } catch {
    return 'io' as const
  }
}

export function jsonCosts(data: Data, platform: PathPlatform): CostProfile {
  return {
    epics: createEpicSessions(data, platform),
    readBook(environment) {
      const read = data.readChecked(costBookFile(environment, platform))
      return read.ok ? { ok: true, value: readCostBookFile(read.value, environment, platform) } : read
    },
    saveBook: (environment, value) =>
      replace(data, costBookFile(environment, platform), costBookValue(environment, value)),
    readPrices() {
      const read = data.readChecked(APP_FILES.prices)
      return read.ok ? { ok: true, value: readPriceFile(read.value) } : read
    },
    editPrices(edit) {
      let written: PriceWrite = { kind: 'failed', reason: 'newer' }
      try {
        data.update(APP_FILES.prices, (current) => {
          const next = editPrices(current, edit)
          written = 'reason' in next ? { kind: 'failed', reason: next.reason } : { kind: 'saved' }
          return 'content' in next ? next.content : undefined
        })
      } catch {
        return { kind: 'failed', reason: 'io' }
      }
      return written
    },
    machine() {
      const stored = data.readChecked(APP_FILES.machineLabel)
      if (!stored.ok) return stored
      const value = stored.value
      const label = typeof value?.['label'] === 'string' ? cleanMachineLabel(value['label']) : undefined
      const id = v.safeParse(idSchema, value?.['machineId'])
      return { ok: true, value: { ...(label && { label }), ...(id.success && { machineId: id.output }) } }
    },
    saveMachine: (value) => replace(data, APP_FILES.machineLabel, { ...value }) === 'stored'
  }
}
