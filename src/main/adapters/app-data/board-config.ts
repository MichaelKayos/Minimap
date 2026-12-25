import { normalizeConfig, withUnknownKeys } from '../../../shared/workflow/config'
import { asObject, isRecord } from '../../../shared/util/as-object'
import type { BoardConfig } from '../../ports/board-config'
import { APP_FILES, type AppData } from '../../ports/app-data'
import { usableContent } from '../../ports/stored-content'
import { saveFailure } from './save-failure'

export function jsonBoardConfig(data: AppData): BoardConfig {
  const file = APP_FILES.workflow
  const exportEntry: BoardConfig['exportEntry'] = (root) => {
    const read = usableContent(data.read(file))
    if (read.reason) return read
    const entry = read.value?.[root]
    return { value: isRecord(entry) ? entry : undefined }
  }
  return {
    exportEntry,
    read(root, defaults) {
      const read = exportEntry(root)
      if ('reason' in read) return read
      return { value: read.value === undefined ? defaults : normalizeConfig(read.value, defaults) }
    },
    save: (root, config) =>
      saveFailure(
        data.update(file, (raw) => {
          const all = asObject(raw)
          return { ...all, [root]: withUnknownKeys({ ...config }, all[root]) }
        })
      )
  }
}
