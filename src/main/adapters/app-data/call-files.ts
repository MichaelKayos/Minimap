import { APP_FILES, type AppData, type AppFile } from '../../ports/app-data'
import type { CallFiles, StoredFile } from '../../ports/call-files'
import { asObject } from '../../../shared/util/as-object'

type Data = Pick<AppData, 'readChecked' | 'update'>

function storedFile(data: Data, file: AppFile): StoredFile {
  return { read: () => data.readChecked(file), update: (change) => data.update(file, change) }
}

export function jsonCallFiles(data: Data): CallFiles {
  return {
    cliCalls: storedFile(data, APP_FILES.cliCalls),
    prompts: storedFile(data, APP_FILES.prompts),
    legacyCodex: {
      read() {
        const stored = data.readChecked(APP_FILES.providerSettings)
        return stored.ok ? stored.value?.['file'] : undefined
      },
      clear: () =>
        data.update(
          APP_FILES.providerSettings,
          (current) => {
            const { file: _file, ...rest } = asObject(current)
            return rest
          },
          { onCorrupt: 'preserve' }
        )
    }
  }
}
