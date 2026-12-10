/**
 * Konformität des Ersatzes im Speicher (`memoryFiles`) für die Methoden, die er
 * ausführt: dieselben Fälle aus `fixtures/files/` wie der Node-Adapter (technik/166).
 */
import { MEMORY_FILES_METHODS, memoryFiles } from '../../../../fakes/memory-files'
import { memoryFilesConformance } from '../../../../files/conformance'

memoryFilesConformance('memoryFiles', MEMORY_FILES_METHODS, (entries) => {
  const files = memoryFiles(entries)
  return { files, contents: files.contents }
})
