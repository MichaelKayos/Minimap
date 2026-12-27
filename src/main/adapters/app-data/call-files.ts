import { APP_FILES, type AppData, type AppFile } from '../../ports/app-data'
import type { CallFiles, StoredFile } from '../../ports/call-files'
import { contentOf } from '../../ports/stored-content'
import { asObject } from '../../../shared/util/as-object'

type Data = Pick<AppData, 'read' | 'update'>

export function storedFile(data: Data, file: AppFile): StoredFile {
  return { read: () => data.read(file), update: (change) => data.update(file, change) }
}

export function jsonCallFiles(data: Data): CallFiles {
  return {
    cliCalls: storedFile(data, APP_FILES.cliCalls),
    prompts: storedFile(data, APP_FILES.prompts),
    legacyCodex: {
      read() {
        return contentOf(data.read(APP_FILES.providerSettings))?.['file']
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
