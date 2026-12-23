/**
 * Der Zähler eines Ribbon-Bereichs einer Nutzer-Erweiterung (erweiterungen/29, Entscheidung 5, Q6, Q19): Was das
 * Bündel gibt (`ribbonCount.<bereich>`), ist fremd und wird mit Valibot gelesen: ganze Zahlen ab 0, `word` ein
 * Schlüssel des eigenen Katalogs. Den Text liefert der Katalog in der Sprache des Fensters, mit der Sprache, in der er
 * steht (`lang`). Passt etwas nicht, gibt es keinen Zähler.
 */
import * as v from 'valibot'
import type { Language } from '../../../shared/i18n'
import { textIn, type UserPlugin } from '../../../shared/plugins/manifest-to-plugin'
import type { PluginAreaCount } from '../frame/ribbon-counts'

const amount = v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(1_000_000)))
const countSchema = v.object({ needs: amount, count: amount, word: v.optional(v.pipe(v.string(), v.maxLength(64))) })

/** Der Zähler aus dem, was das Bündel gab; `undefined`, wenn es nicht passt (auch ein Wort außerhalb des Katalogs). */
export function readCount(plugin: UserPlugin, raw: unknown, language: Language): PluginAreaCount | undefined {
  const read = v.safeParse(countSchema, raw)
  if (!read.success) return undefined
  const { needs, count, word } = read.output
  const text = word === undefined ? undefined : textIn(plugin.messages[language], word)
  if (word !== undefined && !text) return undefined
  return {
    ...(needs !== undefined && { needs }),
    ...(count !== undefined && { count }),
    ...(text && { word: text.text, lang: text.lang })
  }
}
