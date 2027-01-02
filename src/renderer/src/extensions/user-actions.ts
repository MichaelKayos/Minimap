import type { Language } from '../../../shared/i18n'
import { nameIn } from '../../../shared/plugins/define'
import { textIn } from '../../../shared/plugins/manifest-to-plugin'
import { ownerOf, pagesOf } from '../../../shared/plugins/registry'
import type { RunningUser } from './user-keys'

/** Ein Beitrag für die Suche: ein Befehl oder das Öffnen einer Seite. */
interface ExtensionAction {
  /** `<id>.<befehl>` bzw. `<id>.<seite>`: der Name im Register (`nameIn`). */
  id: string
  title: string
  kind: 'command' | 'page'
  /** Die `id` der Erweiterung. */
  plugin: string
  /** Der Name des Befehls bzw. der Seite in der Erweiterung. */
  own: string
}

/** Befehle (auch die des Menüs, erweiterungen/28) und Seiten der laufenden, für die Suche; Titel aus ihrem Katalog (Q19). */
export function userActions(running: readonly RunningUser[], language: Language): ExtensionAction[] {
  return running.flatMap(({ plugin, manifest }) => {
    const commands = Object.entries(manifest.contributes.commands).map(([own, spec]) => ({
      id: nameIn(plugin, own),
      own,
      plugin: plugin.id,
      kind: 'command' as const,
      title: textIn(plugin.messages[language], spec.title)?.text ?? own
    }))
    const pages = pagesOf([plugin]).flatMap((id) => {
      const own = ownerOf([plugin], 'pages', id)?.own
      if (own === undefined) return []
      const key = manifest.contributes.pages[own]?.title
      const title = key === undefined ? own : (textIn(plugin.messages[language], key)?.text ?? own)
      return [{ id, own, plugin: plugin.id, kind: 'page' as const, title }]
    })
    return [...commands, ...pages]
  })
}
