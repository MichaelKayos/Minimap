import * as v from 'valibot'
import { identifier, subject } from '../native-values'
import { blockText, defineBlock } from './envelope'

/**
 * Quelltext mit Sprache, Pfad und erster Zeile. Der Pfad ist nur eine Beschriftung, nie ein Ziel zum Öffnen; der
 * Renderer ordnet ihn höchstens einer schon geänderten Datei derselben Session zu (native-agent-sessions/48).
 */
export const codeBlock = defineBlock('code', {
  code: blockText(262144),
  language: v.optional(identifier),
  path: v.optional(subject),
  /** Die Zeile der Datei, an der der Ausschnitt beginnt. */
  line: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1)))
})
