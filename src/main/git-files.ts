/**
 * Der Zugriff auf Git-Dateien (Port `ports/git-files.ts`), den `app/compose.ts`
 * einmal setzt, wie `environment-files.ts`. Die echten kommen aus
 * `app/host-parts.ts`, der E2E-Einstieg nimmt dieselben.
 */
import type { GitFiles } from './ports/git-files'

let provided: GitFiles | undefined

export function provideGitFiles(files: GitFiles): void {
  provided = files
}

export function gitFilesPort(): GitFiles {
  if (!provided) throw new Error('provideGitFiles fehlt.')
  return provided
}
