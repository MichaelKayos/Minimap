/**
 * Inhaltsarten der Felder aus Nutzer-Erweiterungen (erweiterungen/24): je Art aus `contributes.paneKinds` ein
 * Stellvertreter in derselben Form wie bei der Canvas (`PaneKindView`). Er steht aus dem Manifest da; das Bündel lädt
 * erst, wenn ein Feld eine passende Datei öffnet (`load`). Die Hülle um die Komponente des Bündels (Props `path`,
 * `pane`, `active`, dazu `context`; `mode` nur mit einem bekannten Wert) baut der Store: Ein reines Modul der
 * Oberfläche importiert Vue nicht. Lädt die Ansicht nicht, meldet die Hülle `unavailable`, und das Feld zeigt Text.
 *
 * Den Hinweis bringt das Bündel als Schlüssel des eigenen Katalogs (`notice`); der Text steht mit seiner Sprache da.
 */
import type { Language } from '../../../shared/i18n'
import type { ExtensionContext } from '../../../shared/extension-api/api'
import { nameIn } from '../../../shared/plugins/define'
import { textIn, type UserPlugin } from '../../../shared/plugins/manifest-to-plugin'
import type { PaneBanner, PaneKindView } from '../frame/plugin-slots'

/** Die Ansicht aus dem Bündel, mit dem Kontextobjekt der Erweiterung. */
export interface LoadedPaneKind {
  readonly component: object
  readonly notice: string
  readonly context: ExtensionContext
}

/** Was der Stellvertreter vom Store braucht. */
export interface PaneKindHost {
  /** Die Ansicht `art` aus dem Bündel von `id`; keine, wenn es nicht lädt oder sie nicht läuft. */
  readonly load: (id: string, art: string) => Promise<LoadedPaneKind | undefined>
  /** Die Hülle um die geladene Ansicht; ohne Ansicht eine, die `unavailable` meldet. */
  readonly wrap: (loaded: LoadedPaneKind | undefined) => object
  readonly language: () => Language
}

/** Je Inhaltsart der Erweiterung ihr Name im Register (`nameIn`) und ihr Stellvertreter. */
export function userPaneKinds(plugin: UserPlugin, host: PaneKindHost): (readonly [string, PaneKindView])[] {
  return Object.keys(plugin.paneKinds ?? {}).map((art) => {
    let notice: string | undefined
    const view: PaneKindView = {
      async load() {
        const loaded = await host.load(plugin.id, art)
        notice = loaded?.notice
        return { default: host.wrap(loaded) }
      },
      banner(): PaneBanner {
        const found = notice === undefined ? undefined : textIn(plugin.messages[host.language()], notice)
        return found ?? { text: notice ?? art, lang: 'en' }
      }
    }
    return [nameIn(plugin, art), view] as const
  })
}
