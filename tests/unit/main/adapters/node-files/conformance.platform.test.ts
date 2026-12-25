/**
 * Konformität des Node-Adapters zum Port `EnvironmentFiles`, gegen echte
 * Ordner. Die Fälle stehen in `fixtures/files/` und der Läufer in
 * `tests/files/conformance.ts` (architecture/55).
 */
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { environmentFilesConformance } from '@tests/files/conformance'

environmentFilesConformance('node:fs', () => environmentFiles)
