/**
 * Entscheidungen für den Entwurf einer Agenten-Session in der leeren rechten Seitenleiste,
 * ohne Vue: welcher Anbieter startet und in welchem Ordner.
 */
import { targets } from '../../../shared/provider-settings'
import type { ProviderTarget } from '../../../shared/sessions/provider-target'

const nativeTargets = [targets.claudeChat, targets.chat]

/** Der zuletzt gewählte native Anbieter; sonst Claude, außer es ist abgeschaltet. */
export function draftTarget(preferred: ProviderTarget | null | undefined, disabled: readonly string[]): ProviderTarget {
  const usable = nativeTargets.filter(({ instanceId }) => !disabled.includes(instanceId))
  if (preferred?.kind === 'native') {
    const remembered = usable.find(({ instanceId }) => instanceId === preferred.instanceId)
    if (remembered) return remembered
  }
  return usable[0] ?? targets.claudeChat
}

/** Der Ordner der Umgebung selbst; einen Worktree wählt erst die Session. */
export function rootFolder<T extends { key: string; path: string }>(folders: readonly T[], root: string | undefined) {
  return folders.find((folder) => folder.path === root) ?? folders[0]
}
