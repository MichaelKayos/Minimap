/**
 * Der eine Stand von `userData/cli-calls.json` (cli-aufrufe/56): die gewählten Programme (`programs.ts`) und die
 * Abweichungen je Weg (`overrides.ts`). Beide bekommen denselben, damit die Datei einmal gelesen und einmal gemeldet
 * wird und eine Änderung des einen den gemerkten Stand des anderen nicht veralten lässt.
 */
import { readCliCallFile, type ChosenPrograms } from '../../shared/cli-calls/overrides'
import { readCliCallPaths, type StoredPaths } from '../../shared/cli-calls/stored'
import type { StoredFile } from '../ports/call-files'
import type { Logger } from '../ports/logger'
import { createStoredState, type StoredState } from '../stored-file'

export type CliCallStore = StoredState<{ programs: ChosenPrograms; paths: StoredPaths }>

export const createCliCallStore = (file: StoredFile, log: Pick<Logger, 'info' | 'warn'>): CliCallStore =>
  createStoredState({
    name: 'cli-calls',
    file,
    log,
    parse(content) {
      const { programs, invalid } = readCliCallFile(content)
      const read = readCliCallPaths(content)
      return { value: { programs, paths: read.paths }, invalid: [...invalid, ...read.invalid] }
    }
  })
