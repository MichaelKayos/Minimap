import * as v from 'valibot'
import { cleanMachineLabel } from '../../../shared/costs/team-snapshot'
import { readPriceFile } from '../../../shared/costs/price-file'
import { editPrices } from '../../../shared/costs/price-edit'
import type { PathPlatform } from '../../../shared/path-containment'
import { APP_FILES, type AppData, type AppFile } from '../../ports/app-data'
import type { CostProfile, PriceWrite } from '../../ports/cost-profile'
import { writeFailure, type StoredWrite } from '../../ports/stored-content'
import { costBookFile, readCostBookFile, costBookValue } from './cost-book-file'
import { createEpicSessions } from './epic-sessions'

type Data = Pick<AppData, 'read' | 'update'>
const idSchema = v.pipe(v.string(), v.nonEmpty(), v.maxLength(100))
function failureOf(write: StoredWrite) {
  const reason = writeFailure(write)
  return reason && (reason === 'unsupported-version' ? 'newer' : 'io')
}
const replace = (data: Data, file: AppFile, value: Record<string, unknown>) =>
  failureOf(data.update(file, () => value)) ?? 'stored'

export function jsonCosts(data: Data, platform: PathPlatform): CostProfile {
  return {
    epics: createEpicSessions(data, platform),
    readBook(environment) {
      const read = data.read(costBookFile(environment, platform))
      return read.ok ? { ok: true, value: readCostBookFile(read.value, environment, platform) } : read
    },
    saveBook: (environment, value) =>
      replace(data, costBookFile(environment, platform), costBookValue(environment, value)),
    readPrices() {
      const read = data.read(APP_FILES.prices)
      return read.ok ? { ok: true, value: readPriceFile(read.value) } : read
    },
    editPrices(edit) {
      let result: PriceWrite = { kind: 'saved' }
      const reason = failureOf(
        data.update(APP_FILES.prices, (current) => {
          const next = editPrices(current, edit)
          if ('reason' in next) result = { kind: 'failed', reason: next.reason }
          return 'content' in next ? next.content : undefined
        })
      )
      return reason ? { kind: 'failed', reason } : result
    },
    machine() {
      const stored = data.read(APP_FILES.machineLabel)
      if (!stored.ok) return stored
      const value = stored.value
      const label = typeof value?.['label'] === 'string' ? cleanMachineLabel(value['label']) : undefined
      const id = v.safeParse(idSchema, value?.['machineId'])
      return { ok: true, value: { ...(label && { label }), ...(id.success && { machineId: id.output }) } }
    },
    saveMachine: (value) => replace(data, APP_FILES.machineLabel, { ...value }) === 'stored'
  }
}
