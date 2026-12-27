import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { NativeSnapshot } from '../../shared/sessions/native-session'
import type { NativeAgentProvider, NativeReply, SkillCatalog } from '../ports/native-agent-provider'
import { workspaceFiles, type ContextFiles } from './native-context'

type Access = (id: NativeSnapshot['providerId']) => (root: string, cwd: string) => boolean

/**
 * Dateien und Skills eines Ordners, bevor es eine Session gibt: für den Entwurf in der
 * rechten Seitenleiste. Liest nur, startet keinen Anbieter. Kennt der Anbieter selbst keine
 * Skills ohne Session, gelten die Skills des Projekts eines anderen Anbieters.
 */
export function nativeFolderCatalog(
  providerFor: (id: NativeSnapshot['providerId']) => NativeAgentProvider | undefined,
  all: () => NativeAgentProvider[],
  access: Access,
  files: ContextFiles | undefined
) {
  const permitted = (root: AbsolutePath, id: NativeSnapshot['providerId']) => access(id)(root, root)
  function folderFiles(root: AbsolutePath, id: NativeSnapshot['providerId']): Promise<NativeReply<EntryPath[]>> {
    if (!providerFor(id)) return Promise.resolve({ reason: 'unsupported' })
    if (!permitted(root, id)) return Promise.resolve({ reason: 'permission-required' })
    return workspaceFiles(root, files)
  }

  function folderSkills(root: AbsolutePath, id: NativeSnapshot['providerId']): Promise<SkillCatalog> {
    const provider = providerFor(id)
    if (!provider) return Promise.resolve({ reason: 'unsupported' })
    if (!permitted(root, id)) return Promise.resolve({ reason: 'permission-required' })
    const source = provider.projectSkills ? provider : all().find((item) => item.projectSkills)
    return source?.projectSkills?.(root) ?? Promise.resolve({ reason: 'unsupported' })
  }

  return { folderFiles, folderSkills }
}
