import { normalizeConfig, withUnknownKeys } from '../../../shared/workflow/config'
import { asObject, isRecord } from '../../../shared/util/as-object'
import type { BoardConfig } from '../../ports/board-config'
import { APP_FILES, type AppData } from '../../ports/app-data'

export function jsonBoardConfig(data: AppData): BoardConfig {
  const file = APP_FILES.workflow
  const exportEntry: BoardConfig['exportEntry'] = (root) => {
    try {
      const entry = asObject(data.read(file))[root]
      return { value: isRecord(entry) ? entry : undefined }
    } catch {
      return { reason: 'io' }
    }
  }
  return {
    exportEntry,
    read(root, defaults) {
      const read = exportEntry(root)
      if ('reason' in read) return read
      return { value: read.value === undefined ? defaults : normalizeConfig(read.value, defaults) }
    },
    save(root, config) {
      try {
        let written = false
        data.update(file, (raw) => {
          const all = asObject(raw)
          written = true
          return { ...all, [root]: withUnknownKeys({ ...config }, all[root]) }
        })
        return written ? undefined : { reason: 'unsupported-version' }
      } catch {
        return { reason: 'io' }
      }
    }
  }
}
