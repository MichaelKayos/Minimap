/**
 * Konformität des Ersatzes im Speicher (`memoryFiles`) für die Methoden, die er
 * ausführt: dieselben Fälle aus `fixtures/files/` wie der Node-Adapter (architecture/90).
 */
import { MEMORY_FILES_METHODS, memoryFiles } from '@tests/fakes/memory-files'
import { memoryFilesConformance } from '@tests/files/conformance'

memoryFilesConformance('memoryFiles', MEMORY_FILES_METHODS, (entries, readOnly, folders) => {
  const files = memoryFiles(entries, readOnly, folders)
  return { files, contents: files.contents, folders: files.folders }
})
