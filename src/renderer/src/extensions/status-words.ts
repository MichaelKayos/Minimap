/**
 * Die Statuswörter der Nutzer-Erweiterungen in der Statusleiste (erweiterungen/28, Entscheidung 6): höchstens eins je
 * laufender Erweiterung, in der Folge des Registers, Text aus ihrem Katalog in der Sprache des Fensters mit Rückfall
 * Englisch und der Sprache, in der er steht (`lang`). Es gilt das zuletzt gesetzte, vom Renderer- oder Haupt-Teil.
 * Ohne Vue.
 */
import type { Language } from '../../../shared/i18n'
import { textIn, type UserPlugin } from '../../../shared/plugins/manifest-to-plugin'

interface StatusWord {
  readonly id: string
  readonly text: string
  readonly lang: Language
  /** Der Name der Erweiterung, für den Hinweis des Knopfs. */
  readonly name: string
}

/** Je Erweiterung ihr letztes Wort (`id` → Schlüssel des Katalogs); nur laufende zählen. */
export function statusWords(
  running: readonly UserPlugin[],
  words: ReadonlyMap<string, string>,
  language: Language
): StatusWord[] {
  return running.flatMap((plugin) => {
    const key = words.get(plugin.id)
    const found = key === undefined ? undefined : textIn(plugin.messages[language], key)
    if (!found) return []
    return [
      {
        id: plugin.id,
        text: found.text,
        lang: found.lang,
        name: plugin.title?.(plugin.messages[language]) ?? plugin.id
      }
    ]
  })
}
