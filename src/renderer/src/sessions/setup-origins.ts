/**
 * Die Beschriftung über den Befehlen der Rückfrage zur Vorbereitung (Q34,
 * worktree-management/19): woher sie kommen, `.minimap/worktree.json` oder
 * `package-lock.json → npm ci`, mehrere mit Komma.
 */
import type { SetupOrigin } from '../../../shared/git/worktree-setup'
import { m } from '../composables/use-i18n'

export function setupOriginLine(origins: readonly SetupOrigin[] | undefined): string {
  return (origins ?? [])
    .map(({ file, command }) => (command === undefined ? file : m().start.steps.setupFrom(file, command)))
    .join(', ')
}
