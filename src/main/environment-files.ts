/**
 * Der Datei-Port (`ports/environment-files.ts`), den `app/compose.ts` einmal
 * setzt, wie `system-host.ts`. Den Node-Adapter kennt nur der Zusammenbau
 * (`app/host-parts.ts`); im E2E-Einstieg ist es derselbe, in Unit-Tests ein Fake.
 */
import type { EnvironmentFiles } from './ports/environment-files'

let provided: EnvironmentFiles | undefined

export function provideEnvironmentFiles(files: EnvironmentFiles): void {
  provided = files
}

export function environmentFilesPort(): EnvironmentFiles {
  if (!provided) throw new Error('provideEnvironmentFiles fehlt.')
  return provided
}
